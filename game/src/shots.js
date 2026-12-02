// Senja Ridge Rally — shots.js
// One clear job: the staged moments the screenshots are taken from. Each
// shot puts the real game into a real, playable state — a countdown, a
// mid-race fight, a last-lap chase, a finish — and freezes it, so the frame
// the browser captures is stable and exactly what the game itself renders.

import { TOTAL_LAPS } from './config.js';

function placeRacer(game, carIndex, fraction, lateral, speed) {
  const car = game.cars[carIndex];
  car.placeOnTrack(fraction, lateral, speed);
  car.totalProgress = (car.lap - 1) + fraction;
  return car;
}

function setRaceClock(game, elapsed, lap, lapStart, lapTimes, bestLap) {
  const race = game.race;
  race.elapsed = elapsed;
  race.lap = lap;
  race.lapStart = lapStart;
  race.lapTimes = lapTimes;
  race.bestLap = bestLap;
}

function freezeOnPlayer(game, zoom) {
  const player = game.playerCar();
  game.camera.x = player.x;
  game.camera.y = player.y;
  game.camera.zoom = zoom;
  game.titleTime = 1.2;
  game.frozen = true;
}

// The cover: lap 2, flat out on the mountain climb, P2, the field in sight.
function stageRace(game) {
  game.state = 'racing';
  game.cars.forEach((car) => { car.lap = 2; car.checkpointsPassed = 2; });
  placeRacer(game, 0, 0.34, -18, 430);
  placeRacer(game, 1, 0.347, 22, 438);
  placeRacer(game, 2, 0.331, -30, 415);
  placeRacer(game, 3, 0.318, 26, 402);
  setRaceClock(game, 118.4, 2, 62.1, [56.3], 56.3);
  game.race.nextCheckpoint = 2;
  game.setBanner('SEKTOR 2 ✓', '#ffb020');
  game.banner.age = 0.8;
  game.playerCar().skid = 0.4;
  game.particles.spawnDust(game.playerCar().x - 30, game.playerCar().y + 10, game.playerCar().heading, 1.2);
  freezeOnPlayer(game, 0.8);
}

// The start: cars on the grid, second light lit, engines waiting.
function stageStart(game) {
  game.state = 'countdown';
  game.countdownStep = 2;
  game.countdownTimer = 1.05;
  game.buildField();
  game.race = game.freshRace();
  game.camera.x = game.playerCar().x;
  game.camera.y = game.playerCar().y;
  game.camera.zoom = 0.85;
  game.titleTime = 0.4;
  game.frozen = true;
}

// The chase: last lap, a hairpin, the player drifting with the pack on its tail.
function stageChase(game) {
  game.state = 'racing';
  game.cars.forEach((car) => { car.lap = 3; car.checkpointsPassed = 3; });
  const player = placeRacer(game, 0, 0.30, -8, 372);
  player.drifting = true;
  player.skid = 1;
  player.steer = -0.8;
  placeRacer(game, 1, 0.303, 24, 366);
  placeRacer(game, 2, 0.297, -32, 358);
  placeRacer(game, 3, 0.291, 18, 344);
  setRaceClock(game, 212.7, 3, 168.9, [56.3, 54.8], 54.8);
  game.race.nextCheckpoint = 3;
  game.setBanner('LAP TERAKHIR!', '#ff5a3c');
  game.banner.age = 0.6;
  for (let i = 0; i < 3; i++) {
    game.particles.spawnDust(player.x - Math.cos(player.heading) * (20 + i * 14), player.y - Math.sin(player.heading) * (20 + i * 14), player.heading, 1.5);
  }
  game.particles.addSkidMark(player.x - 40, player.y + 6, player.heading);
  game.particles.addSkidMark(player.x - 60, player.y + 10, player.heading);
  freezeOnPlayer(game, 0.85);
}

// The finish: across the line, P1, the results table on screen.
function stageFinish(game) {
  game.state = 'finished';
  game.cars.forEach((car) => { car.lap = 3; car.checkpointsPassed = 0; });
  placeRacer(game, 0, 0.006, -10, 260);
  placeRacer(game, 1, 0.997, 20, 210);
  placeRacer(game, 2, 0.991, -26, 190);
  placeRacer(game, 3, 0.985, 24, 175);
  const lapTimes = [56.3, 54.8, 53.9];
  setRaceClock(game, 165.0, TOTAL_LAPS, 111.1, lapTimes, 53.9);
  game.race.totalTime = 165.0;
  game.race.finished = true;
  game.playerCar().finishedRace = true;
  freezeOnPlayer(game, 0.8);
}

export function stageShot(game, name) {
  if (name === 'race') stageRace(game);
  else if (name === 'start') stageStart(game);
  else if (name === 'chase') stageChase(game);
  else if (name === 'finish') stageFinish(game);
}
