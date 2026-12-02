// Senja Ridge Rally — random.js
// One clear job: deterministic randomness. A tiny mulberry32 generator so the
// trees, rocks and clouds sit in the same place on every run and every render.

export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

export function randomChoice(random, list) {
  return list[Math.floor(random() * list.length)];
}

export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

export function randomSign(random) {
  return random() < 0.5 ? -1 : 1;
}
