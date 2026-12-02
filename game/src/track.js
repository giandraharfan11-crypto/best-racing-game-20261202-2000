// Senja Ridge Rally — track.js
// One clear job: the mountain circuit itself. It samples the control points
// into a smooth closed loop, measures distance along it, and answers the two
// questions the race needs: where on the track is this car, and is it still
// on the asphalt?

import { TRACK_CONTROL_POINTS, TRACK_WIDTH, WORLD_WIDTH, WORLD_HEIGHT } from './config.js';

// Number of samples around the loop. Dense enough that the nearest-sample
// lookup is smooth, sparse enough to stay cheap every frame.
const SAMPLE_COUNT = 720;

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function sampleCenterline() {
  const points = TRACK_CONTROL_POINTS;
  const count = points.length;
  const samples = [];
  const perSegment = SAMPLE_COUNT / count;
  for (let i = 0; i < count; i++) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let j = 0; j < perSegment; j++) {
      samples.push(catmullRomPoint(p0, p1, p2, p3, j / perSegment));
    }
  }
  return samples;
}

function buildTrack() {
  const center = sampleCenterline();
  const n = center.length;
  const cumulative = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    const a = center[i - 1];
    const b = center[i % n];
    cumulative[i] = cumulative[i - 1] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const totalLength = cumulative[n];
  const headings = center.map((_, i) => {
    const a = center[(i - 1 + n) % n];
    const b = center[(i + 1) % n];
    return Math.atan2(b.y - a.y, b.x - a.x);
  });
  return { center, cumulative, totalLength, headings };
}

const TRACK = buildTrack();

export function trackTotalLength() {
  return TRACK.totalLength;
}

// The centerline as `count` evenly spaced points, for the renderer.
export function trackSamples(count) {
  const samples = [];
  for (let i = 0; i < count; i++) samples.push(trackPointAt(i / count));
  return samples;
}

export function trackPointAt(fraction) {
  const wrapped = ((fraction % 1) + 1) % 1;
  const target = wrapped * TRACK.totalLength;
  const { center, cumulative } = TRACK;
  let low = 0;
  let high = cumulative.length - 1;
  while (low < high - 1) {
    const mid = (low + high) >> 1;
    if (cumulative[mid] <= target) low = mid;
    else high = mid;
  }
  const segment = cumulative[low + 1] - cumulative[low] || 1;
  const t = (target - cumulative[low]) / segment;
  const a = center[low % center.length];
  const b = center[(low + 1) % center.length];
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    heading: TRACK.headings[low % center.length],
    index: low,
  };
}

// Nearest centerline sample to a world position, with a local search that
// starts from the previous index so a car never snaps across the loop.
export function nearestTrackSample(x, y, hintIndex = 0) {
  const { center } = TRACK;
  const n = center.length;
  let bestIndex = hintIndex % n;
  let bestDistance = Infinity;
  // Coarse sweep over the whole loop first, then refine around the winner.
  for (let i = 0; i < n; i += 4) {
    const dx = center[i].x - x;
    const dy = center[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDistance) {
      bestDistance = d;
      bestIndex = i;
    }
  }
  for (let k = -6; k <= 6; k++) {
    const i = (bestIndex + k + n) % n;
    const dx = center[i].x - x;
    const dy = center[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDistance) {
      bestDistance = d;
      bestIndex = i;
    }
  }
  const point = center[bestIndex];
  const distance = Math.sqrt(bestDistance);
  const heading = TRACK.headings[bestIndex];
  // Signed lateral offset: positive means left of the driving direction.
  const nx = Math.cos(heading + Math.PI / 2);
  const ny = Math.sin(heading + Math.PI / 2);
  const lateral = (x - point.x) * nx + (y - point.y) * ny;
  const fraction = TRACK.cumulative[bestIndex] / TRACK.totalLength;
  return { index: bestIndex, distance, lateral, fraction, heading, x: point.x, y: point.y };
}

export function isOnTrack(x, y, hintIndex = 0) {
  return nearestTrackSample(x, y, hintIndex).distance <= TRACK_WIDTH / 2;
}

export function trackHalfWidth() {
  return TRACK_WIDTH / 2;
}

export function worldBounds() {
  return { width: WORLD_WIDTH, height: WORLD_HEIGHT };
}

// Corner sharpness at a fraction, used by the renderer to paint kerbs and by
// rivals to brake early: 0 on a straight, up to ~1 in a hairpin.
export function cornerSharpnessAt(fraction) {
  const a = trackPointAt(fraction - 0.004);
  const b = trackPointAt(fraction + 0.004);
  let turn = b.heading - a.heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  return Math.min(1, Math.abs(turn) / 0.09);
}

// A point on the racing line: the centerline pulled toward the inside of the
// next corner, so rivals cut a smooth line instead of hugging the middle.
export function racingLinePointAt(fraction, lookAhead = 0.012) {
  const here = trackPointAt(fraction);
  const ahead = trackPointAt(fraction + lookAhead);
  let turn = ahead.heading - here.heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  const pull = Math.max(-1, Math.min(1, turn * 14)) * TRACK_WIDTH * 0.26;
  const nx = Math.cos(here.heading + Math.PI / 2);
  const ny = Math.sin(here.heading + Math.PI / 2);
  return { x: here.x + nx * pull, y: here.y + ny * pull, heading: here.heading };
}
