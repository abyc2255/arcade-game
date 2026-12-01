// Seeded randomness for Reef Runner. One tiny generator (xorshift32) so a
// screenshot scene built from a seed always plays out the same way, while a
// normal game just seeds it from the clock.

// Turn any integer seed into a non-zero 32-bit state.
export function seedState(seed) {
  let s = (seed | 0) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return s;
}

// Returns a function that yields a new number in [0, 1) on every call.
export function makeRng(seed) {
  let s = seedState(seed);
  return function next() {
    s ^= (s << 13) >>> 0;
    s ^= s >>> 17;
    s ^= (s << 5) >>> 0;
    s >>>= 0;
    return s / 4294967296;
  };
}

// Pick an integer in [min, max] from the generator.
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick a float in [min, max) from the generator.
export function rangeFloat(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one element of an array from the generator.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
