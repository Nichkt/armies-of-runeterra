import { moveCost } from '../data/terrain';
import { unitMoveCost, unitStats } from './stats';
import { idx, inBounds, isEnemy, structureAt, terrainAt, unitAt } from './queries';
import { footprint, sizeOf } from './footprint';
import type { GameState, MoveType, Point, Unit } from './types';

export interface ReachNode {
  cost: number;
  prev: number;
  teleport?: boolean;
}

export type ReachMap = Map<number, ReachNode>;

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Dijkstra within the unit's move budget. Enemy units block; allies can be passed through. */
function explore(state: GameState, unit: Unit): ReachMap {
  const st = unitStats(state, unit);
  const big = sizeOf(unit) > 1;
  const start = idx(state, unit.x, unit.y);
  const best: ReachMap = new Map([[start, { cost: 0, prev: -1 }]]);
  const open: number[] = [start];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (best.get(open[i])!.cost < best.get(open[bi])!.cost) bi = i;
    const cur = open.splice(bi, 1)[0];
    const c = best.get(cur)!.cost;
    const cx = cur % state.width;
    const cy = Math.floor(cur / state.width);
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inBounds(state, nx, ny)) continue;
      let step = 0;
      let blocked = false;
      // A big unit's whole footprint must fit: it pays for its worst tile and can't squeeze past enemies.
      for (const p of big ? footprint({ x: nx, y: ny, defId: unit.defId }) : [{ x: nx, y: ny }]) {
        if (!inBounds(state, p.x, p.y)) {
          blocked = true;
          break;
        }
        step = Math.max(step, unitMoveCost(st.region, st.moveType, terrainAt(state, p.x, p.y)));
        const occ = unitAt(state, p.x, p.y);
        if (step === Infinity || (occ && isEnemy(state, occ.owner, unit.owner))) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      const nc = c + step;
      if (nc > st.move) continue;
      const k = idx(state, nx, ny);
      const prior = best.get(k);
      if (!prior || nc < prior.cost) {
        best.set(k, { cost: nc, prev: cur });
        open.push(k);
      }
    }
  }
  return best;
}

/**
 * Tiles the unit may end its move on. A unit starting on an owned Hexgate may also
 * teleport to any other free Hexgate its owner controls.
 */
export function reachable(state: GameState, unit: Unit): ReachMap {
  const best = explore(state, unit);
  const move = unitStats(state, unit).move;
  const start = idx(state, unit.x, unit.y);
  const here = structureAt(state, unit.x, unit.y);
  if (here && here.kind === 'hexgate' && here.owner === unit.owner) {
    for (const s of state.structures) {
      if (s.kind !== 'hexgate' || s.owner !== unit.owner || (s.x === unit.x && s.y === unit.y)) continue;
      const k = idx(state, s.x, s.y);
      if (!best.has(k)) best.set(k, { cost: move, prev: start, teleport: true });
    }
  }
  const st = unitStats(state, unit);
  for (const k of [...best.keys()]) {
    const x = k % state.width;
    const y = Math.floor(k / state.width);
    if (footprint({ x, y, defId: unit.defId }).some((p) => !inBounds(state, p.x, p.y) || (unitAt(state, p.x, p.y) ?? unit).id !== unit.id || unitMoveCost(st.region, st.moveType, terrainAt(state, p.x, p.y)) === Infinity)) best.delete(k);
  }
  return best;
}

/** Path from the unit's tile to dest (inclusive), or null if the unit cannot end there. */
export function pathTo(state: GameState, unit: Unit, dest: Point): { path: Point[]; teleport: boolean } | null {
  const reach = reachable(state, unit);
  const k = idx(state, dest.x, dest.y);
  const node = reach.get(k);
  if (!node) return null;
  if (node.teleport) return { path: [{ x: unit.x, y: unit.y }, dest], teleport: true };
  const full = explore(state, unit);
  const path: Point[] = [];
  let cur = k;
  while (cur !== -1) {
    path.push({ x: cur % state.width, y: Math.floor(cur / state.width) });
    cur = full.get(cur)!.prev;
  }
  path.reverse();
  return { path, teleport: false };
}

/** Movement-cost distance field from one or more points, ignoring units (used by the AI). */
export function distanceField(state: GameState, from: Point | Point[], moveType: MoveType): Float64Array {
  const d = new Float64Array(state.width * state.height).fill(Infinity);
  const buckets: number[][] = [[]];
  for (const p of Array.isArray(from) ? from : [from]) {
    const k = idx(state, p.x, p.y);
    d[k] = 0;
    buckets[0].push(k);
  }
  for (let c = 0; c < buckets.length; c++) {
    const b = buckets[c];
    if (!b) continue;
    for (const cur of b) {
      if (d[cur] !== c) continue;
      const cx = cur % state.width;
      const cy = Math.floor(cur / state.width);
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!inBounds(state, nx, ny)) continue;
        const step = moveCost(terrainAt(state, nx, ny), moveType);
        if (step === Infinity) continue;
        const k = idx(state, nx, ny);
        const nc = c + step;
        if (nc < d[k]) {
          d[k] = nc;
          (buckets[nc] ??= []).push(k);
        }
      }
    }
  }
  return d;
}
