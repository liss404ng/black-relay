/** Small deterministic PRNG so encounters can be replayed from a seed. */
export function makeRng(seed = Date.now(), state = null) {
  let a = Number(state ?? seed) >>> 0;
  if (state == null && !a) a = 0x9e3779b9;
  const rng = function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.getState = () => a >>> 0;
  rng.setState = (nextState) => {
    if (!Number.isInteger(nextState) || nextState < 0 || nextState > 0xffffffff) {
      throw new RangeError('RNG state must be an unsigned 32-bit integer');
    }
    a = nextState | 0;
  };
  return rng;
}

export function freshSeed() {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (cryptoApi?.getRandomValues) {
    const values = new Uint32Array(2);
    cryptoApi.getRandomValues(values);
    return (values[0] ^ values[1]) >>> 0;
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
