import { getDef } from '../data/units';
import { hasAbility } from './stats';
import { footprint, gridDist, nearestTile, type Placed } from './footprint';
import type { GameState, Point, Unit } from './types';

/** Tiles a Turret can shoot at the start of its owner's turn. */
export const TURRET_RANGE = 2;
export const TURRET_DAMAGE = 3;

const STRUCTURE_SIGHT = { nexus: 3, village: 3, hexgate: 2 } as const;

const manhattan = gridDist;

/** Tiles crossed by the straight line between two tile centres, excluding both ends. */
export function lineTiles(a: Point, b: Point): Point[] {
  const out: Point[] = [];
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 4;
  const seen = new Set<string>();
  for (let i = 1; i < n; i++) {
    const t = i / n;
    // Nudge off exact corners so diagonal lines pick one side consistently.
    const x = Math.round(a.x + (b.x - a.x) * t + 1e-6);
    const y = Math.round(a.y + (b.y - a.y) * t - 1e-6);
    if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue;
    const k = `${x},${y}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push({ x, y });
    }
  }
  return out;
}

/** Mountains block ranged attacks for anything that isn't flying. Adjacent attacks always connect. */
export function hasLineOfSight(state: GameState, from: Placed, to: Placed, flying = false): boolean {
  if (flying || manhattan(from, to) <= 1) return true;
  // Big units: sight runs between the closest tiles of the two footprints.
  const b = nearestTile(to, from);
  const a = nearestTile(from, b);
  return !lineTiles(a, b).some((p) => state.terrain[p.y * state.width + p.x] === 'mountain');
}

export function teamOf(state: GameState, player: number): number {
  return state.players[player]?.team ?? -99;
}

export function visionRadius(state: GameState, unit: Unit, at: Point = unit): number {
  const def = getDef(unit.defId);
  let r = def.archetype === 'scout' || def.moveType === 'flying' ? 3 : 2;
  const t = state.terrain[at.y * state.width + at.x];
  if (def.moveType !== 'flying' && (t === 'hills' || t === 'mountain')) r += 1;
  return r;
}

/** 1 for every tile a team can currently see. With fog off, everything. */
export function visibleTiles(state: GameState, team: number): Uint8Array {
  const n = state.width * state.height;
  const vis = new Uint8Array(n);
  if (!state.fog) return vis.fill(1);
  const mark = (c: Point, r: number) => {
    for (let y = Math.max(0, c.y - r); y <= Math.min(state.height - 1, c.y + r); y++) {
      const span = r - Math.abs(y - c.y);
      for (let x = Math.max(0, c.x - span); x <= Math.min(state.width - 1, c.x + span); x++) vis[y * state.width + x] = 1;
    }
  };
  for (const u of state.units) if (teamOf(state, u.owner) === team) for (const p of footprint(u)) mark(p, visionRadius(state, u));
  for (const s of state.structures) if (s.owner !== null && teamOf(state, s.owner) === team) mark(s, STRUCTURE_SIGHT[s.kind]);
  for (const w of state.wards ?? []) if (w.team === team && w.until >= state.round) mark(w, 4);
  return vis;
}

/** Stealthed units, and (with fog) units in brush, are only seen from an adjacent tile. */
export function isConcealed(state: GameState, u: Unit): boolean {
  if (hasAbility(state, u, 'stealth')) return true;
  return !!state.fog && state.terrain[u.y * state.width + u.x] === 'forest';
}

/**
 * Whether `team` can see unit `u`. `vis` is that team's visibleTiles. `extra` adds a viewer that
 * is not on the board yet (a unit previewing a move).
 */
export function canSee(state: GameState, team: number, u: Unit, vis: Uint8Array, extra?: { at: Point; r: number }): boolean {
  if (teamOf(state, u.owner) === team) return true;
  if (!state.fog) return true;
  const inExtra = !!extra && manhattan(extra.at, u) <= extra.r;
  if (!footprint(u).some((p) => vis[p.y * state.width + p.x]) && !inExtra) return false;
  if (!isConcealed(state, u)) return true;
  if (extra && manhattan(extra.at, u) <= 1) return true;
  return state.units.some((o) => teamOf(state, o.owner) === team && manhattan(o, u) <= 1);
}

/** Marks what every summoner on `team` can see as explored. */
export function updateExplored(state: GameState, team?: number): void {
  if (!state.fog) return;
  const teams = team === undefined ? new Set(state.players.filter((p) => p.kind !== 'jungle').map((p) => p.team)) : new Set([team]);
  for (const t of teams) {
    const vis = visibleTiles(state, t);
    for (const p of state.players) {
      if (p.team !== t || p.kind === 'jungle') continue;
      if (!p.explored || p.explored.length !== vis.length) p.explored = new Array(vis.length).fill(0);
      for (let i = 0; i < vis.length; i++) if (vis[i]) p.explored[i] = 1;
    }
  }
}
