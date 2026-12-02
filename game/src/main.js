// Senja Ridge Rally — main.js
// One clear job: the game itself. It owns the loop, the states (title,
// countdown, racing, paused, finished), the laps and the standings, and it
// hands the renderer and the sound engine one frame at a time.

import { CAMERA, CARS, CHECKPOINT_FRACTIONS, COUNTDOWN_SECONDS, TOTAL_LAPS } from './config.js';
import { RaceCar } from './car.js';
import { RivalDriver, gridStartPoint } from './rivals.js';
import { ParticleSystem } from './particles.js';
import { SoundEngine } from './audio.js';
import { InputState } from './input.js';
import { WorldRenderer } from './render.js';
import { nearestTrackSample, trackPointAt, trackSamples } from './track.js';
import { stageShot } from './shots.js';

const FIXED_DT = 1 / 60;

// Track samples for the renderer, sampled once and shared.
function buildTrackSamples() {
  return trackSamples(360);
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new InputState();
    this.input.attach(canvas);
    this.sound = new SoundEngine();
    this.particles = new ParticleSystem();
    this.renderer = new WorldRenderer();
    this.trackSamples = buildTrackSamples();
    this.cornerSegments = this.buildCornerSegments();
    this.state = 'title';
    this.titleTime = 0;
    this.countdownStep = 3;
    this.countdownTimer = 0;
    this.banner = null;
    this.frozen = false;
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.race = this.freshRace();
    this.cars = [];
    this.drivers = [];
    this.lastTime = 0;
    this.accumulator = 0;
    this.debug = new URLSearchParams(window.location.search).has('debug');
    this.autoplay = new URLSearchParams(window.location.search).has('autoplay');
    this.buildField();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    const shot = new URLSearchParams(window.location.search).get('shot');
    if (shot) stageShot(this, shot);
  }

  freshRace() {
    return {
      lap: 1,
      lapStart: 0,
      elapsed: 0,
      lapTimes: [],
      bestLap: 0,
      totalTime: 0,
      nextCheckpoint: 0,
      finished: false,
    };
  }

  // The field: the player first, then the three rivals, each on its grid slot.
  buildField() {
    this.cars = [];
    this.drivers = [];
    CARS.forEach((spec, index) => {
      const slot = gridStartPoint(index);
      const point = trackPointAt(slot.fraction);
      const nx = Math.cos(point.heading + Math.PI / 2);
      const ny = Math.sin(point.heading + Math.PI / 2);
      const car = new RaceCar(spec, point.x + nx * slot.lateral, point.y + ny * slot.lateral, point.heading);
      car.number = index + 1;
      car.totalProgress = index === 0 ? 0 : -index * 0.002;
      car.lap = 1;
      car.finishedRace = false;
      car.checkpointsPassed = 0;
      this.cars.push(car);
      if (!spec.isPlayer) this.drivers.push(new RivalDriver(car, 0.62 + index * 0.1));
    });
    this.player = this.cars[0];
    // Autopilot for smoke tests (?autoplay=1): the player drives itself.
    this.autoDriver = new RivalDriver(this.player, 0.85);
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
  }

  playerCar() {
    return this.player;
  }

  buildCornerSegments() {
    const segments = [];
    const count = 360;
    let open = null;
    for (let i = 0; i < count; i++) {
      const fraction = i / count;
      const a = trackPointAt(fraction - 0.002);
      const b = trackPointAt(fraction + 0.002);
      let turn = b.heading - a.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      const sharp = Math.abs(turn) > 0.045;
      if (sharp && !open) open = { startFraction: fraction };
      if (!sharp && open) {
        open.endFraction = fraction;
        segments.push(open);
        open = null;
      }
    }
    if (open) {
      open.endFraction = 1;
      segments.push(open);
    }
    return segments;
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * ratio);
    this.canvas.height = Math.floor(h * ratio);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.viewWidth = w;
    this.viewHeight = h;
  }

  start() {
    this.lastTime = performance.now();
    const loop = (now) => {
      const frameDt = Math.min(0.1, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (!this.frozen) {
        this.accumulator += frameDt;
        while (this.accumulator >= FIXED_DT) {
          this.update(FIXED_DT);
          this.accumulator -= FIXED_DT;
        }
      }
      this.render(now / 1000);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  update(dt) {
    this.titleTime += dt;
    if (this.banner) {
      this.banner.age += dt;
      if (this.banner.age > 2) this.banner = null;
    }
    if (this.state === 'title') {
      this.updateTitle(dt);
      return;
    }
    if (this.state === 'countdown') {
      this.updateCountdown(dt);
      return;
    }
    if (this.state === 'paused') {
      this.updatePaused();
      return;
    }
    if (this.state === 'finished') {
      this.updateFinished();
      return;
    }
    this.updateRace(dt);
  }

  updateTitle(dt) {
    if (this.autoplay) {
      this.beginCountdown();
      return;
    }
    if (this.input.consumeKey('enter') || this.input.consumeClick()) {
      this.sound.unlock();
      this.beginCountdown();
    }
    // Idle camera: slow drift above the start straight.
    const start = trackPointAt(0.02);
    this.camera.x += (start.x - this.camera.x) * Math.min(1, dt * 0.6);
    this.camera.y += (start.y - this.camera.y) * Math.min(1, dt * 0.6);
    this.camera.zoom += (CAMERA.titleZoom - this.camera.zoom) * Math.min(1, dt * 1.2);
  }

  beginCountdown() {
    this.race = this.freshRace();
    this.buildField();
    this.state = 'countdown';
    this.countdownStep = COUNTDOWN_SECONDS;
    this.countdownTimer = 0;
    this.sound.countdownBeep(false);
  }

  updateCountdown(dt) {
    this.countdownTimer += dt;
    const step = COUNTDOWN_SECONDS - Math.floor(this.countdownTimer);
    if (step !== this.countdownStep && step >= 0) {
      this.countdownStep = step;
      this.sound.countdownBeep(step === 0);
    }
    if (this.countdownTimer >= COUNTDOWN_SECONDS + 0.7) {
      this.state = 'racing';
      this.race.lapStart = 0;
      this.setBanner('GO!', '#7ac74f');
    }
    // Keep the cars on the grid and the camera on the player.
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    this.camera.zoom = CAMERA.countdownZoom;
  }

  updateRace(dt) {
    const race = this.race;
    race.elapsed += dt;
    // Remember every car's fraction before it moves: the lap logic compares
    // before and after, so a start-line crossing is never missed.
    for (const car of this.cars) car.prevFraction = car.trackFraction;
    // Player: real input, or the autopilot in a smoke test.
    const command = this.autoplay
      ? this.autoDriver.drive(dt, this.totalProgress(this.player), this.totalProgress(this.player))
      : this.input.driveCommand();
    this.player.step(command, dt);
    this.emitCarEffects(this.player, dt);
    // Rivals.
    const playerProgress = this.totalProgress(this.player);
    for (const driver of this.drivers) {
      const drive = driver.drive(dt, playerProgress, this.totalProgress(driver.car));
      driver.car.step(drive, dt);
      this.emitCarEffects(driver.car, dt);
    }
    // Lap and checkpoint bookkeeping for every car.
    for (const car of this.cars) this.updateCarProgress(car, dt);
    // Camera follows the player, easing out with speed.
    const targetZoom = CAMERA.baseZoom - Math.min(CAMERA.speedZoomOut, Math.abs(this.player.speed) / this.player.spec.topSpeed * CAMERA.speedZoomOut);
    this.camera.x += (this.player.x - this.camera.x) * Math.min(1, dt * CAMERA.followRate);
    this.camera.y += (this.player.y - this.camera.y) * Math.min(1, dt * CAMERA.followRate);
    this.camera.zoom += (targetZoom - this.camera.zoom) * Math.min(1, dt * 2);
    // Sound follows the player.
    this.sound.update(
      Math.abs(this.player.speed) / this.player.spec.topSpeed,
      this.player.skid,
      true,
    );
    this.particles.step(dt);
    // Pause, mute, restart.
    if (this.input.consumeKey('p')) {
      this.state = 'paused';
      this.sound.update(0, 0, false);
    }
    if (this.input.consumeKey('m')) this.sound.toggleMute();
    if (this.input.consumeKey('r')) this.beginCountdown();
    this.writeDebug();
  }

  emitCarEffects(car, dt) {
    if (car.skid > 0.25 && Math.abs(car.speed) > 200) {
      const rearX = car.x - Math.cos(car.heading) * 22;
      const rearY = car.y - Math.sin(car.heading) * 22;
      this.particles.addSkidMark(rearX, rearY, car.heading);
      if (car.spec.isPlayer) this.particles.spawnDust(rearX, rearY, car.heading, 0.7);
    }
    if (car.offTrack && Math.abs(car.speed) > 140) {
      this.particles.spawnDust(car.x, car.y, car.heading, 0.9);
    }
    if (car.scraping) {
      const sample = nearestTrackSample(car.x, car.y, car.trackIndex);
      const nx = (car.x - sample.x) / Math.max(1, sample.distance);
      const ny = (car.y - sample.y) / Math.max(1, sample.distance);
      this.particles.spawnSparks(car.x + nx * 18, car.y + ny * 18, car.heading);
    }
  }

  updateCarProgress(car, dt) {
    const race = this.race;
    const previousFraction = car.prevFraction ?? car.trackFraction;
    const fraction = car.trackFraction;
    // Checkpoint gates, in order, before the lap can count.
    if (car.checkpointsPassed < CHECKPOINT_FRACTIONS.length) {
      const gate = CHECKPOINT_FRACTIONS[car.checkpointsPassed];
      if (previousFraction < gate && fraction >= gate) {
        car.checkpointsPassed++;
        if (car.spec.isPlayer) {
          race.nextCheckpoint = car.checkpointsPassed;
          this.sound.checkpointChime();
          this.setBanner(`SEKTOR ${car.checkpointsPassed} ✓`, '#ffb020');
        }
      }
    }
    // Start-line crossing with all gates passed: a lap is complete.
    if (previousFraction > 0.9 && fraction < 0.1 && car.checkpointsPassed >= CHECKPOINT_FRACTIONS.length) {
      car.lap += 1;
      car.checkpointsPassed = 0;
      if (car.lap > TOTAL_LAPS) car.finishedRace = true;
      if (car.spec.isPlayer) {
        const lapTime = race.elapsed - race.lapStart;
        race.lapTimes.push(lapTime);
        if (race.bestLap === 0 || lapTime < race.bestLap) race.bestLap = lapTime;
        race.lap = car.lap;
        race.lapStart = race.elapsed;
        race.nextCheckpoint = 0;
        if (car.lap > TOTAL_LAPS) {
          this.finishRace();
        } else {
          this.sound.checkpointChime();
          this.setBanner(`LAP ${car.lap}/${TOTAL_LAPS}`, '#7ac74f');
        }
      }
    }
    car.totalProgress = (car.lap - 1) + fraction;
  }

  totalProgress(car) {
    return (car.lap - 1) + car.trackFraction;
  }

  positionOf(car) {
    const mine = this.totalProgress(car);
    let position = 1;
    for (const other of this.cars) {
      if (other === car) continue;
      // A car that already finished the race ranks ahead of one still racing.
      if (other.finishedRace && !car.finishedRace) position++;
      else if (other.finishedRace === car.finishedRace && this.totalProgress(other) > mine) position++;
    }
    return position;
  }

  finishRace() {
    const race = this.race;
    race.finished = true;
    race.totalTime = race.elapsed;
    race.lap = TOTAL_LAPS;
    this.player.finishedRace = true;
    this.state = 'finished';
    this.sound.finishJingle();
    this.sound.update(0, 0, false);
    this.writeDebug();
  }

  updatePaused() {
    if (this.input.consumeKey('p')) this.state = 'racing';
    if (this.input.consumeKey('r')) this.beginCountdown();
    if (this.input.consumeKey('m')) this.sound.toggleMute();
  }

  updateFinished() {
    if (this.input.consumeKey('r') || this.input.consumeClick()) this.beginCountdown();
  }

  setBanner(text, color) {
    this.banner = { text, color, age: 0 };
  }

  render(time) {
    this.renderer.draw(this.ctx, this, this.viewWidth, this.viewHeight, time);
  }

  writeDebug() {
    if (!this.debug) return;
    const player = this.player;
    const data = {
      state: this.state,
      lap: this.race.lap,
      position: this.positionOf(player),
      speedKmh: Math.round(player.speedKmh()),
      progress: Number(this.totalProgress(player).toFixed(3)),
      elapsed: Number(this.race.elapsed.toFixed(2)),
      cars: this.cars.length,
    };
    let node = document.getElementById('debug');
    if (!node) {
      node = document.createElement('div');
      node.id = 'debug';
      document.body.appendChild(node);
    }
    node.textContent = JSON.stringify(data);
  }
}

// Boot: the page holds one canvas; the game takes it from there.
const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__senjaRidgeRally = game;
game.start();
