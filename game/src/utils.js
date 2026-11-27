// utils.js — small pure helpers. No DOM, no game state, no side effects.
// Every function here is safe to call from Node tests and from the browser.

// Deterministic seeded RNG (mulberry32) so runs and screenshots are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Coerce any seed-like value into a usable unsigned integer seed.
export function normalizeSeed(seed) {
  const n = Number(seed);
  if (!Number.isFinite(n)) return 20261127;
  return Math.abs(Math.floor(n)) % 2147483647 || 20261127;
}

export function createRng(seed) {
  return mulberry32(normalizeSeed(seed));
}

export function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

export function randomInt(rng, min, max) {
  return Math.floor(randomRange(rng, min, max + 1));
}

export function pickFrom(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Add score with an explicit overflow clamp: never Infinity, never NaN.
export function addScoreClamped(current, delta) {
  const base = Number.isFinite(current) ? current : 0;
  const add = Number.isFinite(delta) ? delta : 0;
  const sum = base + add;
  if (!Number.isFinite(sum)) return Number.MAX_SAFE_INTEGER;
  return Math.min(sum, Number.MAX_SAFE_INTEGER);
}

export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}
