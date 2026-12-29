import type { GameState } from './types';

/** Mulberry32 PRNG; state lives in GameState.rng so saves replay deterministically. */
export function random(state: GameState): number {
  let a = (state.rng + 0x6d2b79f5) | 0;
  state.rng = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomSeed(): number {
  return (Math.random() * 0xffffffff) | 0;
}
