// Senja Ridge Rally — particles.js
// One clear job: everything that flies, fades or stains — tyre dust, wall
// sparks, skid marks on the asphalt, and the speed lines at full throttle.

import { createSeededRandom } from './random.js';

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.skidMarks = [];
    this.random = createSeededRandom(20261202);
  }

  // A puff of dust behind a sliding or off-track wheel.
  spawnDust(x, y, heading, strength) {
    const count = Math.max(1, Math.round(strength * 3));
    for (let i = 0; i < count; i++) {
      const spread = (this.random() - 0.5) * 1.2;
      const speed = 20 + this.random() * 60;
      this.particles.push({
        kind: 'dust',
        x: x + (this.random() - 0.5) * 14,
        y: y + (this.random() - 0.5) * 14,
        vx: Math.cos(heading + Math.PI + spread) * speed,
        vy: Math.sin(heading + Math.PI + spread) * speed,
        life: 0.55 + this.random() * 0.45,
        maxLife: 1,
        size: 7 + this.random() * 10,
      });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  // Bright sparks where a car scrapes the mountain wall.
  spawnSparks(x, y, heading) {
    for (let i = 0; i < 7; i++) {
      const angle = heading + Math.PI + (this.random() - 0.5) * 1.6;
      const speed = 120 + this.random() * 260;
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.18 + this.random() * 0.22,
        maxLife: 0.4,
        size: 2 + this.random() * 2.5,
      });
    }
  }

  // A short dark streak where a tyre slid. Skid marks persist on the track
  // and fade slowly, so a hard race leaves its own evidence behind.
  addSkidMark(x, y, heading) {
    this.skidMarks.push({ x, y, heading, life: 1 });
    if (this.skidMarks.length > 900) this.skidMarks.splice(0, this.skidMarks.length - 900);
  }

  step(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.4 * dt;
      p.vy *= 1 - 2.4 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const mark of this.skidMarks) mark.life -= dt * 0.02;
    this.skidMarks = this.skidMarks.filter((mark) => mark.life > 0);
  }

  draw(ctx) {
    for (const mark of this.skidMarks) {
      ctx.save();
      ctx.translate(mark.x, mark.y);
      ctx.rotate(mark.heading);
      ctx.globalAlpha = 0.32 * mark.life;
      ctx.fillStyle = '#14141a';
      ctx.fillRect(-14, -3, 28, 6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const p of this.particles) {
      const fade = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'dust') {
        ctx.globalAlpha = 0.34 * fade;
        ctx.fillStyle = '#cbb98f';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - fade * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Speed lines at the screen edges when the player is flat out.
  drawSpeedLines(ctx, viewWidth, viewHeight, speed, topSpeed) {
    const ratio = Math.max(0, (speed - topSpeed * 0.72) / (topSpeed * 0.28));
    if (ratio <= 0) return;
    const count = Math.floor(ratio * 14);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 246, 224, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i++) {
      const edge = i % 4;
      const t = this.random();
      let x1;
      let y1;
      let x2;
      let y2;
      const len = 40 + ratio * 90;
      if (edge === 0) { x1 = t * viewWidth; y1 = -10; x2 = x1; y2 = len; }
      else if (edge === 1) { x1 = t * viewWidth; y1 = viewHeight + 10; x2 = x1; y2 = viewHeight - len; }
      else if (edge === 2) { x1 = -10; y1 = t * viewHeight; x2 = len; y2 = y1; }
      else { x1 = viewWidth + 10; y1 = t * viewHeight; x2 = viewWidth - len; y2 = y1; }
      ctx.globalAlpha = 0.12 + ratio * 0.3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
