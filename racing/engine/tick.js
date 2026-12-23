// The clock. One car tick is 1 ms; the half tick is its middle. 420 ticks make one beat of the living world.
export const TICK = 0.001, BEAT = 420;

/** Moves a state one tick. rate(state, out) fills out with how fast each number is changing.
 *  The rate used is the one at the middle of the tick, so motion follows an arc and not a chord. */
export function halfTick(state, rate, work) {
  const { a, mid, b } = work, n = state.length;
  rate(state, a);
  for (let i = 0; i < n; i++) mid[i] = state[i] + a[i] * TICK / 2;
  rate(mid, b);
  for (let i = 0; i < n; i++) state[i] += b[i] * TICK;
}
export const workFor = n => ({ a: new Float64Array(n), mid: new Float64Array(n), b: new Float64Array(n) });
