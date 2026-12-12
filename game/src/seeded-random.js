// A tiny deterministic random source. Every maze is grown from a seed, so a
// chart can be replayed, shared, or posed exactly for a screenshot.

export function hashSeedText(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createSeededRandom(seed) {
  let state = (typeof seed === 'string' ? hashSeedText(seed) : seed >>> 0) || 2654435769;
  function nextFloat() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }
  return {
    nextFloat,
    nextInt(below) {
      return Math.floor(nextFloat() * below);
    },
    chance(probability) {
      return nextFloat() < probability;
    },
    pick(items) {
      return items[Math.floor(nextFloat() * items.length)];
    },
    shuffled(items) {
      const copy = items.slice();
      for (let index = copy.length - 1; index > 0; index -= 1) {
        const swapWith = Math.floor(nextFloat() * (index + 1));
        [copy[index], copy[swapWith]] = [copy[swapWith], copy[index]];
      }
      return copy;
    },
  };
}
