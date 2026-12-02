// Senja Ridge Rally — car.js
// One clear job: one car's physics. Arcade handling with a real drift: the
// car steers, grips, slides, scrapes the mountain wall and slows off the
// asphalt. The same class drives the player and the rivals.

import { PHYSICS, SPEED_DISPLAY_FACTOR } from './config.js';
import { nearestTrackSample, trackHalfWidth, trackPointAt } from './track.js';

export class RaceCar {
  constructor(spec, startX, startY, startHeading) {
    this.spec = spec;
    this.x = startX;
    this.y = startY;
    this.heading = startHeading;
    this.speed = 0;
    this.steer = 0;
    this.drifting = false;
    this.offTrack = false;
    this.scraping = false;
    this.trackIndex = 0;
    this.trackFraction = 0;
    this.lateral = 0;
    this.skid = 0;
    this.width = 34;
    this.length = 52;
  }

  // One fixed step. `drive` carries throttle (-1..1), steer (-1..1) and
  // handbrake, so player input and rival AI speak the same language.
  step(drive, dt) {
    const spec = this.spec;
    const wasDrifting = this.drifting;
    this.drifting = drive.handbrake && Math.abs(this.speed) > 120;

    // Longitudinal: throttle pulls forward, brake and drag pull back.
    if (drive.throttle > 0) {
      this.speed += spec.acceleration * drive.throttle * dt;
    } else if (drive.throttle < 0) {
      if (this.speed > 12) this.speed -= spec.braking * dt;
      else this.speed -= spec.acceleration * 0.45 * dt;
    }
    const drag = 0.14 + Math.abs(this.speed) * 0.00042;
    this.speed -= this.speed * drag * dt;
    if (this.drifting) this.speed -= this.speed * PHYSICS.driftSpeedLoss * dt;
    if (this.speed > spec.topSpeed) this.speed = spec.topSpeed;
    if (this.speed < -PHYSICS.reverseSpeed) this.speed = -PHYSICS.reverseSpeed;
    if (Math.abs(this.speed) < 4 && drive.throttle === 0) this.speed = 0;

    // Lateral: steering turns the heading, more at speed, less while sliding.
    const grip = this.offTrack ? PHYSICS.offTrackGrip : this.drifting ? spec.driftGrip : spec.grip;
    const steerTarget = drive.steer * (this.drifting ? PHYSICS.driftTurnBoost : 1);
    this.steer += (steerTarget - this.steer) * Math.min(1, dt * 9);
    const speedFactor = Math.min(1, Math.abs(this.speed) / 260);
    const turnRate = this.steer * grip * speedFactor * Math.sign(this.speed || 1);
    this.heading += turnRate * dt;

    // Move, then resolve the mountain wall: the track edge pushes the car
    // back in, costs speed, and raises a scrape the renderer can see.
    const nextX = this.x + Math.cos(this.heading) * this.speed * dt;
    const nextY = this.y + Math.sin(this.heading) * this.speed * dt;
    this.x = nextX;
    this.y = nextY;
    const sample = nearestTrackSample(this.x, this.y, this.trackIndex);
    this.trackIndex = sample.index;
    this.trackFraction = sample.fraction;
    this.lateral = sample.lateral;
    this.offTrack = sample.distance > trackHalfWidth();
    this.scraping = false;
    const limit = trackHalfWidth() + 6;
    if (sample.distance > limit) {
      const nx = (this.x - sample.x) / sample.distance;
      const ny = (this.y - sample.y) / sample.distance;
      const push = sample.distance - limit;
      this.x -= nx * push;
      this.y -= ny * push;
      // Kill the velocity component that points into the wall.
      const intoWall = Math.cos(this.heading) * nx + Math.sin(this.heading) * ny;
      if (intoWall > 0) {
        this.speed *= 1 - PHYSICS.wallSpeedLoss * Math.min(1, intoWall);
        this.heading += (Math.random() - 0.5) * 0.02;
      }
      this.scraping = true;
    }
    if (this.offTrack) {
      this.speed -= this.speed * PHYSICS.offTrackDrag * dt;
    }

    // Skid amount for sound and marks: high when sliding sideways at speed.
    const sliding = Math.abs(this.steer) * Math.min(1, Math.abs(this.speed) / 320);
    this.skid = this.drifting ? 1 : Math.max(0, sliding - 0.55) * 1.6;
    if (this.drifting && !wasDrifting) this.skid = 1;
    return this;
  }

  speedKmh() {
    return Math.abs(this.speed) * SPEED_DISPLAY_FACTOR;
  }

  // Place the car exactly on the track at a fraction, facing along it.
  placeOnTrack(fraction, lateralOffset, speed) {
    const sample = nearestTrackSampleAtFraction(fraction);
    const nx = Math.cos(sample.heading + Math.PI / 2);
    const ny = Math.sin(sample.heading + Math.PI / 2);
    this.x = sample.x + nx * lateralOffset;
    this.y = sample.y + ny * lateralOffset;
    this.heading = sample.heading;
    this.speed = speed;
    this.trackIndex = sample.index;
    this.trackFraction = fraction;
    this.lateral = lateralOffset;
    this.offTrack = false;
    this.scraping = false;
    return this;
  }
}

// Nearest sample near a known fraction, without scanning the whole loop.
function nearestTrackSampleAtFraction(fraction) {
  const point = trackPointAt(fraction);
  const sample = nearestTrackSample(point.x, point.y, 0);
  return { ...point, index: sample.index };
}
