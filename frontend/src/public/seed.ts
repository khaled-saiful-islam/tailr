/**
 * Repeatable randomness for generated artwork: the same name always draws the same
 * tile or block, so a person's page looks the same on every visit and every device.
 */

/** A 32-bit FNV-1a hash of the text. */
export function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

/** Numbers in [0, 1), the same sequence for the same seed (mulberry32). */
export function random(seed: string): () => number {
  let state = hash(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One item of `items`, chosen by `next`. */
export function pick<T>(next: () => number, items: readonly T[]): T {
  return items[Math.floor(next() * items.length) % items.length] as T;
}

/** A number between `low` and `high`, rounded to two decimals for compact SVG. */
export function between(next: () => number, low: number, high: number): number {
  return Math.round((low + next() * (high - low)) * 100) / 100;
}
