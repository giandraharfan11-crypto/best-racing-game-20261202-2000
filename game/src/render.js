// Senja Ridge Rally — render.js
// One clear job: everything the eye sees. The dusk mountainside, the asphalt
// ribbon with its kerbs and checkered start, the four cars, the particles,
// and the whole interface — lap counter, speed, times, minimap, countdown,
// title and results — drawn on one canvas.

import { CARS, CHECKPOINT_FRACTIONS, GAME_TAGLINE, GAME_TITLE, PALETTE, TOTAL_LAPS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { nearestTrackSample, trackPointAt } from './track.js';
import { createSeededRandom, randomRange } from './random.js';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 246, 224, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export class WorldRenderer {
  constructor() {
    this.decorations = this.buildDecorations();
    this.clouds = this.buildClouds();
  }

  // Trees and rocks, placed once from a fixed seed and kept off the asphalt.
  buildDecorations() {
    const random = createSeededRandom(20261202);
    const items = [];
    let guard = 0;
    while (items.length < 420 && guard < 6000) {
      guard++;
      const x = randomRange(random, 60, WORLD_WIDTH - 60);
      const y = randomRange(random, 60, WORLD_HEIGHT - 60);
      const near = nearestTrackSample(x, y, 0);
      if (near.distance < 130) continue;
      const kind = random() < 0.62 ? 'pine' : 'rock';
      items.push({
        kind,
        x,
        y,
        size: kind === 'pine' ? randomRange(random, 16, 30) : randomRange(random, 10, 26),
        shade: random(),
      });
    }
    return items;
  }

  buildClouds() {
    const random = createSeededRandom(77003);
    const clouds = [];
    for (let i = 0; i < 14; i++) {
      clouds.push({
        x: randomRange(random, 0, WORLD_WIDTH),
        y: randomRange(random, 0, WORLD_HEIGHT),
        rx: randomRange(random, 90, 220),
        ry: randomRange(random, 26, 60),
        speed: randomRange(random, 4, 12),
      });
    }
    return clouds;
  }

  draw(ctx, game, viewWidth, viewHeight, time) {
    const player = game.playerCar();
    const camera = game.camera;
    ctx.clearRect(0, 0, viewWidth, viewHeight);
    this.drawSky(ctx, viewWidth, viewHeight);
    ctx.save();
    const zoom = camera.zoom;
    ctx.translate(viewWidth / 2, viewHeight / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y);
    this.drawTerrain(ctx);
    this.drawTrack(ctx, game);
    game.particles.draw(ctx);
    this.drawCars(ctx, game, time);
    this.drawCloudShadows(ctx, time);
    ctx.restore();
    game.particles.drawSpeedLines(ctx, viewWidth, viewHeight, Math.abs(player.speed), player.spec.topSpeed);
    this.drawSunsetVignette(ctx, viewWidth, viewHeight);
    if (game.state === 'title') this.drawTitle(ctx, viewWidth, viewHeight, game);
    else if (game.state === 'finished') this.drawResults(ctx, viewWidth, viewHeight, game);
    else {
      this.drawHud(ctx, viewWidth, viewHeight, game);
      if (game.state === 'countdown') this.drawCountdown(ctx, viewWidth, viewHeight, game);
      if (game.state === 'paused') this.drawPaused(ctx, viewWidth, viewHeight);
    }
    if (game.banner) this.drawBanner(ctx, viewWidth, viewHeight, game);
  }

  drawSky(ctx, w, h) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    // The low sun, setting behind the ridge.
    const sunX = w * 0.82;
    const sunY = h * 0.2;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 180);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 154, 61, 0.55)');
    glow.addColorStop(1, 'rgba(255, 122, 61, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 190, sunY - 190, 380, 380);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, TAU);
    ctx.fill();
  }

  drawTerrain(ctx) {
    // Dusk meadow with a warm wash on the sun side and cool shade opposite.
    const gradient = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    gradient.addColorStop(0, PALETTE.grassLight);
    gradient.addColorStop(0.5, PALETTE.grassDark);
    gradient.addColorStop(1, PALETTE.grassDusk);
    ctx.fillStyle = gradient;
    ctx.fillRect(-260, -260, WORLD_WIDTH + 520, WORLD_HEIGHT + 520);
    // Mountain ridge ringing the world.
    ctx.fillStyle = PALETTE.rockDark;
    this.ridgeLine(ctx, -260, -260, WORLD_WIDTH + 520, 150, 20261202);
    this.ridgeLine(ctx, -260, WORLD_HEIGHT + 110, WORLD_WIDTH + 520, 150, 99031);
    ctx.fillStyle = PALETTE.rock;
    this.ridgeLine(ctx, -260, -260, 150, WORLD_HEIGHT + 520, 4451);
    this.ridgeLine(ctx, WORLD_WIDTH + 110, -260, 150, WORLD_HEIGHT + 520, 7712);
    // Pines and rocks.
    for (const item of this.decorations) {
      if (item.kind === 'pine') this.drawPine(ctx, item);
      else this.drawRock(ctx, item);
    }
  }

  ridgeLine(ctx, x, y, w, h, seed) {
    const random = createSeededRandom(seed);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    let cx = x;
    while (cx < x + w) {
      const peak = randomRange(random, h * 0.35, h);
      const step = randomRange(random, 90, 220);
      ctx.lineTo(cx + step / 2, y + h - peak);
      ctx.lineTo(cx + step, y + h);
      cx += step;
    }
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
  }

  drawPine(ctx, item) {
    const s = item.size;
    ctx.fillStyle = item.shade > 0.5 ? PALETTE.pine : PALETTE.pineDark;
    ctx.beginPath();
    ctx.moveTo(item.x, item.y - s);
    ctx.lineTo(item.x - s * 0.62, item.y + s * 0.7);
    ctx.lineTo(item.x + s * 0.62, item.y + s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(item.x - 2, item.y + s * 0.55, 4, s * 0.4);
    if (item.shade > 0.82) {
      ctx.fillStyle = PALETTE.pineSnow;
      ctx.beginPath();
      ctx.moveTo(item.x, item.y - s);
      ctx.lineTo(item.x - s * 0.3, item.y - s * 0.25);
      ctx.lineTo(item.x + s * 0.3, item.y - s * 0.25);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawRock(ctx, item) {
    ctx.fillStyle = item.shade > 0.5 ? PALETTE.rock : PALETTE.rockDark;
    ctx.beginPath();
    ctx.ellipse(item.x, item.y, item.size, item.size * 0.7, item.shade * 2, 0, TAU);
    ctx.fill();
  }

  drawTrack(ctx, game) {
    const half = 62;
    const samples = game.trackSamples;
    // Asphalt ribbon.
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i++) {
      const p = samples[i % samples.length];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = half * 2 + 14;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = half * 2;
    ctx.stroke();
    // Kerbs on the sharp corners only: red-and-white dashes along both
    // edges of the asphalt, following the curve.
    const redKerb = new Path2D();
    const whiteKerb = new Path2D();
    let kerbDash = 0;
    for (const corner of game.cornerSegments) {
      const span = corner.endFraction - corner.startFraction;
      const steps = Math.max(2, Math.round(span / 0.002));
      for (let s = 0; s < steps; s++) {
        const f = corner.startFraction + (s / steps) * span;
        const p = trackPointAt(f);
        const q = trackPointAt(f + 0.0018);
        const nx = Math.cos(p.heading + Math.PI / 2);
        const ny = Math.sin(p.heading + Math.PI / 2);
        const path = kerbDash % 2 === 0 ? redKerb : whiteKerb;
        for (const side of [-1, 1]) {
          path.moveTo(p.x + nx * side * 58, p.y + ny * side * 58);
          path.lineTo(q.x + nx * side * 58, q.y + ny * side * 58);
        }
        kerbDash++;
      }
    }
    ctx.lineCap = 'butt';
    ctx.lineWidth = 8;
    ctx.strokeStyle = PALETTE.kerbRed;
    ctx.stroke(redKerb);
    ctx.strokeStyle = PALETTE.kerbWhite;
    ctx.stroke(whiteKerb);
    // Centre dashes.
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i += 2) {
      const p = samples[i % samples.length];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.setLineDash([26, 34]);
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.75)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);
    this.drawStartLine(ctx, game);
    this.drawCheckpoints(ctx);
  }

  drawStartLine(ctx, game) {
    const start = trackPointAt(0);
    const nx = Math.cos(start.heading + Math.PI / 2);
    const ny = Math.sin(start.heading + Math.PI / 2);
    const half = 62;
    const squares = 8;
    const square = (half * 2) / squares;
    for (let i = 0; i < squares; i++) {
      const offset = -half + i * square;
      ctx.fillStyle = i % 2 === 0 ? '#f5f0e0' : '#16161c';
      ctx.save();
      ctx.translate(start.x + nx * (offset + square / 2), start.y + ny * (offset + square / 2));
      ctx.rotate(start.heading);
      ctx.fillRect(-6, -square / 2, 12, square);
      ctx.restore();
    }
    // Finish gantry posts.
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ffb020';
      ctx.beginPath();
      ctx.arc(start.x + nx * side * (half + 12), start.y + ny * side * (half + 12), 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#16161c';
      ctx.beginPath();
      ctx.arc(start.x + nx * side * (half + 12), start.y + ny * side * (half + 12), 3, 0, TAU);
      ctx.fill();
    }
  }

  drawCheckpoints(ctx) {
    for (const fraction of CHECKPOINT_FRACTIONS) {
      const point = trackPointAt(fraction);
      const nx = Math.cos(point.heading + Math.PI / 2);
      const ny = Math.sin(point.heading + Math.PI / 2);
      ctx.strokeStyle = 'rgba(255, 176, 32, 0.85)';
      ctx.lineWidth = 5;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.moveTo(point.x - nx * 58, point.y - ny * 58);
      ctx.lineTo(point.x + nx * 58, point.y + ny * 58);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  drawCars(ctx, game, time) {
    const ordered = [...game.cars].sort((a, b) => a.y - b.y);
    for (const car of ordered) {
      this.drawCarShadow(ctx, car);
      this.drawCar(ctx, game, car, car.spec.isPlayer, time);
    }
  }

  drawCarShadow(ctx, car) {
    ctx.save();
    ctx.translate(car.x + 7, car.y + 9);
    ctx.rotate(car.heading);
    ctx.fillStyle = 'rgba(10, 8, 20, 0.35)';
    roundRect(ctx, -26, -17, 52, 34, 9);
    ctx.fill();
    ctx.restore();
  }

  drawCar(ctx, game, car, isPlayer, time) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    // Wheels, turned with the steering.
    ctx.fillStyle = '#101014';
    const wheelTurn = car.steer * 0.35;
    for (const [wx, wy, front] of [[-16, -19, true], [16, -19, true], [-16, 19, false], [16, 19, false]]) {
      ctx.save();
      ctx.translate(wx, wy);
      if (front) ctx.rotate(wheelTurn);
      roundRect(ctx, -7, -4, 14, 8, 2);
      ctx.fill();
      ctx.restore();
    }
    // Body: a long nose, a cabin, a tail — each car reads as its own shape.
    ctx.fillStyle = car.spec.body;
    roundRect(ctx, -27, -16, 54, 32, 9);
    ctx.fill();
    ctx.fillStyle = car.spec.stripe;
    ctx.fillRect(-6, -16, 7, 32);
    // Cabin and windshield.
    ctx.fillStyle = car.spec.roof;
    roundRect(ctx, -8, -12, 20, 24, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(190, 225, 255, 0.85)';
    ctx.fillRect(8, -10, 5, 20);
    // Headlights and tail lights.
    ctx.fillStyle = '#fff6c8';
    ctx.fillRect(25, -13, 3, 6);
    ctx.fillRect(25, 7, 3, 6);
    ctx.fillStyle = '#ff3b30';
    ctx.fillRect(-28, -13, 3, 6);
    ctx.fillRect(-28, 7, 3, 6);
    // Number roundel on the roof.
    ctx.fillStyle = 'rgba(255, 246, 224, 0.92)';
    ctx.beginPath();
    ctx.arc(2, 0, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#16161c';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), 2, 0.5);
    ctx.restore();
    // Player marker: a floating chevron so the eye finds its own car.
    if (isPlayer) {
      const bob = Math.sin(time * 4) * 3;
      ctx.save();
      ctx.translate(car.x, car.y - 42 + bob);
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(-9, -4);
      ctx.lineTo(9, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Drift smoke from the rear wheels. Frozen frames (screenshots) keep
    // the dust they were staged with instead of spawning more every frame.
    if (!game.frozen && car.drifting && Math.abs(car.speed) > 120) {
      game.particles.spawnDust(car.x - Math.cos(car.heading) * 24, car.y - Math.sin(car.heading) * 24, car.heading, 1.4);
    }
  }

  drawCloudShadows(ctx, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(30, 16, 60, 0.10)';
    for (const cloud of this.clouds) {
      const cx = ((cloud.x + time * cloud.speed) % (WORLD_WIDTH + 400)) - 200;
      ctx.beginPath();
      ctx.ellipse(cx, cloud.y, cloud.rx, cloud.ry, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSunsetVignette(ctx, w, h) {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75);
    gradient.addColorStop(0, 'rgba(255, 122, 61, 0)');
    gradient.addColorStop(1, 'rgba(43, 30, 79, 0.38)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }

  drawHud(ctx, w, h, game) {
    const player = game.playerCar();
    const race = game.race;
    ctx.textBaseline = 'alphabetic';
    // Lap counter, top left.
    panel(ctx, 16, 14, 196, 66);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.min(race.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 46);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.fillText(`SEKTOR ${race.nextCheckpoint + 1}/4`, 30, 66);
    // Position badge, top centre.
    const position = game.positionOf(player);
    panel(ctx, w / 2 - 74, 14, 148, 66);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`P${position}`, w / 2, 50);
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.font = '12px sans-serif';
    ctx.fillText(`DARI ${game.cars.length}`, w / 2, 68);
    // Speed, top right: big number, unit, and a bar.
    panel(ctx, w - 216, 14, 200, 66);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(player.speedKmh())), w - 80, 50);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.fillText('km/jam', w - 30, 50);
    const ratio = Math.min(1, Math.abs(player.speed) / player.spec.topSpeed);
    ctx.fillStyle = 'rgba(255, 246, 224, 0.22)';
    roundRect(ctx, w - 200, 62, 168, 7, 3);
    ctx.fill();
    ctx.fillStyle = ratio > 0.92 ? '#ff5a3c' : PALETTE.hudAccent;
    roundRect(ctx, w - 200, 62, 168 * ratio, 7, 3);
    ctx.fill();
    // Times, bottom left.
    panel(ctx, 16, h - 108, 268, 92);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.font = '12px sans-serif';
    ctx.fillText('WAKTU BALAPAN', 30, h - 84);
    ctx.fillText('PUTARAN INI', 30, h - 58);
    ctx.fillText('TERBAIK', 30, h - 32);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(formatTime(race.elapsed), 150, h - 84);
    ctx.fillText(formatTime(race.elapsed - race.lapStart), 150, h - 58);
    ctx.fillText(formatTime(race.bestLap), 150, h - 32);
    // Minimap, bottom right.
    this.drawMinimap(ctx, w - 216, h - 148, 200, 132, game);
    // Controls hint, bottom centre.
    ctx.fillStyle = 'rgba(255, 246, 224, 0.6)';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / panah mengemudi   •   SPASI drift   •   P jeda   •   M suara', w / 2, h - 12);
  }

  drawMinimap(ctx, x, y, w, h, game) {
    panel(ctx, x, y, w, h);
    const samples = game.trackSamples;
    const scale = Math.min(w / (WORLD_WIDTH + 200), h / (WORLD_HEIGHT + 200));
    const ox = x + (w - WORLD_WIDTH * scale) / 2;
    const oy = y + (h - WORLD_HEIGHT * scale) / 2;
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i++) {
      const p = samples[i % samples.length];
      const px = ox + p.x * scale;
      const py = oy + p.y * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 246, 224, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const car of game.cars) {
      ctx.fillStyle = car.spec.body;
      ctx.beginPath();
      ctx.arc(ox + car.x * scale, oy + car.y * scale, car.spec.isPlayer ? 5 : 3.5, 0, TAU);
      ctx.fill();
      if (car.spec.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SENJA RIDGE', x + 10, y + 14);
  }

  drawCountdown(ctx, w, h, game) {
    const step = game.countdownStep;
    const label = step > 0 ? String(step) : 'GO!';
    ctx.fillStyle = 'rgba(16, 12, 32, 0.55)';
    ctx.fillRect(0, 0, w, h);
    // Light gantry.
    const cx = w / 2;
    const cy = h * 0.32;
    panel(ctx, cx - 130, cy - 44, 260, 88);
    for (let i = 0; i < 3; i++) {
      const lit = step <= 3 - i;
      ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255, 246, 224, 0.25)';
      ctx.beginPath();
      ctx.arc(cx - 64 + i * 64, cy, 22, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 130);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(255, 246, 224, 0.8)';
    ctx.fillText('Tahan gas… lampu hijau berarti jalan!', cx, cy + 158);
  }

  drawPaused(ctx, w, h) {
    ctx.fillStyle = 'rgba(16, 12, 32, 0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JEDA', w / 2, h / 2 - 8);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = 'rgba(255, 246, 224, 0.8)';
    ctx.fillText('Tekan P untuk lanjut, R untuk mulai ulang', w / 2, h / 2 + 28);
  }

  drawBanner(ctx, w, h, game) {
    const banner = game.banner;
    const alpha = Math.min(1, banner.age < 0.15 ? banner.age / 0.15 : banner.age > 1.4 ? Math.max(0, (2 - banner.age) / 0.6) : 1);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    const textWidth = ctx.measureText(banner.text).width;
    panel(ctx, w / 2 - textWidth / 2 - 28, 96, textWidth + 56, 52);
    ctx.fillStyle = banner.color || PALETTE.hudAccent;
    ctx.fillText(banner.text, w / 2, 131);
    ctx.restore();
  }

  drawTitle(ctx, w, h, game) {
    ctx.fillStyle = 'rgba(16, 12, 32, 0.45)';
    ctx.fillRect(0, 0, w, h);
    // Track preview behind the title.
    this.drawTrackPreview(ctx, w, h, game);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(GAME_TITLE, w / 2, 108);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = '19px sans-serif';
    ctx.fillText(GAME_TAGLINE, w / 2, 140);
    // The field.
    panel(ctx, w / 2 - 330, 168, 660, 118);
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.font = '13px sans-serif';
    ctx.fillText('PEMBALAP', w / 2, 192);
    for (let i = 0; i < CARS.length; i++) {
      const car = CARS[i];
      const cx = w / 2 - 264 + i * 176;
      ctx.fillStyle = car.body;
      roundRect(ctx, cx - 34, 206, 68, 34, 9);
      ctx.fill();
      ctx.fillStyle = '#16161c';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(car.name.toUpperCase(), cx, 228);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = '12px sans-serif';
      ctx.fillText(car.driver === 'Kamu' ? 'Kamu • Komet' : `Rival • ${car.name}`, cx, 262);
    }
    // How to play.
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('3 LAP MENGELILINGI PEGUNUNGAN — LEWATI SEMUA GERBANG SEKTOR', w / 2, 322);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(255, 246, 224, 0.85)';
    ctx.fillText('W / ↑ gas    S / ↓ rem    A D / ← → belok    SPASI drift    P jeda    M suara', w / 2, 350);
    ctx.fillText('Rem lebih awal sebelum tikungan tajam — keluar tikungan dengan gas penuh.', w / 2, 374);
    const pulse = 0.65 + Math.sin(game.titleTime * 3) * 0.35;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('TEKAN ENTER ATAU KLIK UNTUK BALAPAN', w / 2, 424);
    ctx.restore();
    ctx.fillStyle = 'rgba(255, 246, 224, 0.55)';
    ctx.font = '12px sans-serif';
    ctx.fillText('Gim orisinal — dimainkan offline di browser, tanpa jaringan.', w / 2, h - 18);
  }

  drawTrackPreview(ctx, w, h, game) {
    const samples = game.trackSamples;
    const scale = Math.min((w * 0.62) / WORLD_WIDTH, (h * 0.52) / WORLD_HEIGHT);
    const ox = (w - WORLD_WIDTH * scale) / 2;
    const oy = h * 0.42 - (WORLD_HEIGHT * scale) / 2;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i++) {
      const p = samples[i % samples.length];
      const px = ox + p.x * scale;
      const py = oy + p.y * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 246, 224, 0.9)';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  }

  drawResults(ctx, w, h, game) {
    const race = game.race;
    const player = game.playerCar();
    const position = game.positionOf(player);
    ctx.fillStyle = 'rgba(16, 12, 32, 0.55)';
    ctx.fillRect(0, 0, w, h);
    panel(ctx, w / 2 - 320, 56, 640, h - 112);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(position === 1 ? 'JUARA!' : 'FINISH!', w / 2, 116);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px sans-serif';
    ctx.fillText(`Kamu finis P${position} dari ${game.cars.length} — ${formatTime(race.totalTime)}`, w / 2, 150);
    // Lap table.
    const rows = race.lapTimes;
    const tableTop = 178;
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.fillText('PUTARAN', w / 2 - 260, tableTop);
    ctx.fillText('WAKTU', w / 2 - 40, tableTop);
    ctx.fillText('SELISIH', w / 2 + 140, tableTop);
    ctx.strokeStyle = 'rgba(255, 246, 224, 0.25)';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 260, tableTop + 10);
    ctx.lineTo(w / 2 + 260, tableTop + 10);
    ctx.stroke();
    ctx.font = '17px sans-serif';
    rows.forEach((lapTime, i) => {
      const y = tableTop + 42 + i * 32;
      const best = lapTime === race.bestLap;
      ctx.fillStyle = best ? PALETTE.hudAccent : PALETTE.hudText;
      ctx.fillText(`Lap ${i + 1}`, w / 2 - 260, y);
      ctx.fillText(formatTime(lapTime), w / 2 - 40, y);
      ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
      ctx.fillText(best ? 'TERBAIK' : `+${formatTime(lapTime - race.bestLap)}`, w / 2 + 140, y);
    });
    const below = tableTop + 42 + rows.length * 32 + 18;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Putaran terbaik: ${formatTime(race.bestLap)}`, w / 2, below);
    const pulse = 0.65 + Math.sin(game.titleTime * 3) * 0.35;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('TEKAN R ATAU KLIK UNTUK BALAPAN LAGI', w / 2, below + 44);
    ctx.restore();
  }
}

export { formatTime };
