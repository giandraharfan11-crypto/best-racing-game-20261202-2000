// Senja Ridge Rally — rivals.js
// One clear job: the three rival drivers. Each one follows the racing line,
// brakes early for the corners it can see coming, and is gently rubber-banded
// so the field stays close for the whole race.

import { RUBBER_BAND } from './config.js';
import { cornerSharpnessAt, racingLinePointAt, trackPointAt } from './track.js';

export class RivalDriver {
  constructor(car, skill) {
    this.car = car;
    // skill: 0..1, higher is faster and braver. Each rival gets its own.
    this.skill = skill;
    this.targetSpeed = car.spec.topSpeed;
    this.steerMemory = 0;
  }

  // Drive one fixed step. `playerProgress` is the player's total race
  // progress (laps + fraction) so the field can be kept close.
  drive(dt, playerProgress, ownProgress) {
    const car = this.car;
    const ahead = 0.016 + 0.010 * (car.speed / car.spec.topSpeed);
    const target = racingLinePointAt(car.trackFraction + ahead);
    const corner = cornerSharpnessAt(car.trackFraction + 0.03);

    // Steer toward the racing line point ahead of the car.
    const desired = Math.atan2(target.y - car.y, target.x - car.x);
    let angleDiff = desired - car.heading;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    let steer = Math.max(-1, Math.min(1, angleDiff * 2.4));
    steer = this.steerMemory + (steer - this.steerMemory) * Math.min(1, dt * 7);
    this.steerMemory = steer;

    // Brake early for corners: the sharper the corner ahead, the slower the
    // target speed. A brave rival brakes later than a cautious one.
    const bravery = 0.55 + this.skill * 0.45;
    let targetSpeed = car.spec.topSpeed * (1 - corner * 0.62 * (1.15 - bravery * 0.35));
    if (car.offTrack) targetSpeed = Math.min(targetSpeed, 200);
    // A rival scraping the wall lifts off instead of grinding along it.
    if (car.scraping) targetSpeed = Math.min(targetSpeed, car.speed * 0.85);

    // Rubber band: a rival far ahead eases off, one far behind pushes on.
    const gap = ownProgress - playerProgress;
    if (gap > RUBBER_BAND.maxLead) targetSpeed -= RUBBER_BAND.fallBack;
    if (gap < -RUBBER_BAND.maxTrail) targetSpeed += RUBBER_BAND.catchUp;
    targetSpeed = Math.max(140, Math.min(car.spec.topSpeed + 40, targetSpeed));

    let throttle = 0;
    if (car.speed < targetSpeed) throttle = 0.85 + this.skill * 0.15;
    else if (car.speed > targetSpeed + 26) throttle = -0.9;
    else throttle = 0.25;

    // Handbrake through a hairpin when carrying too much speed.
    const handbrake = corner > 0.8 && car.speed > 380 && Math.abs(steer) > 0.55;
    return { throttle, steer, handbrake };
  }
}

// Grid slot for a car index: staggered two-by-two behind the start line,
// a full car length between rows so the field never piles up.
export function gridSlot(index) {
  const row = Math.floor(index / 2);
  const side = index % 2 === 0 ? -1 : 1;
  return { fraction: 0.992 - row * 0.012, lateral: side * 30 };
}

// Where a car starts the race: on the grid, facing the first straight.
export function gridStartPoint(index) {
  const slot = gridSlot(index);
  return { fraction: slot.fraction, lateral: slot.lateral };
}

export function startLinePoint() {
  return trackPointAt(0);
}
