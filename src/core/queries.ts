import { REGION_UNITS, getDef } from '../data/units';
import { REGIONS } from '../data/regions';
import { moveCost } from '../data/terrain';
import type { GameState, Player, PlayableRegionId, Point, Structure, TerrainId, Unit, UnitDef } from './types';

export const INCOME = { nexus: 20, village: 10, hexgate: 15 } as const;
export const VP_YIELD = { nexus: 50, village: 25, hexgate: 75 } as const;
export const MAX_HP = 10;
export const ALLEGIANCE_PER_LEVEL = 4;

export function idx(state: GameState, x: number, y: number): number {
  return y * state.width + x;
}

export function inBounds(state: GameState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < state.width && y < state.height;
}

export function terrainAt(state: GameState, x: number, y: number): TerrainId {
  return state.terrain[idx(state, x, y)];
}

export function structureAt(state: GameState, x: number, y: number): Structure | undefined {
  return state.structures.find((s) => s.x === x && s.y === y);
}

export function unitAt(state: GameState, x: number, y: number): Unit | undefined {
  return state.units.find((u) => u.x === x && u.y === y);
}

export function unitById(state: GameState, id: number): Unit | undefined {
  return state.units.find((u) => u.id === id);
}

export function dist(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function isEnemy(state: GameState, a: number, b: number): boolean {
  return state.players[a].team !== state.players[b].team;
}

export function currentPlayer(state: GameState): Player {
  return state.players[state.current];
}

export function allegianceLevel(player: Player, region: PlayableRegionId): number {
  const pts = player.allegiance[region] ?? 0;
  return Math.min(11, 2 + Math.floor(pts / ALLEGIANCE_PER_LEVEL));
}

export function maxAllegiance(player: Player): number {
  return player.regions.reduce((m, r) => Math.max(m, allegianceLevel(player, r)), 0);
}

export function hasChampion(state: GameState, player: number): boolean {
  return state.units.some((u) => u.owner === player && getDef(u.defId).archetype === 'commander');
}

/** Units a player may summon, with a reason when locked. A fallen champion can be summoned again. */
export function summonOptions(state: GameState, playerId: number): { def: UnitDef; locked: string | null }[] {
  const p = state.players[playerId];
  const out: { def: UnitDef; locked: string | null }[] = [];
  if (!hasChampion(state, playerId) && p.champion) out.push({ def: getDef(p.champion), locked: null });
  for (const r of p.regions) {
    const lvl = allegianceLevel(p, r);
    for (const d of REGION_UNITS[r]) out.push({ def: d, locked: d.tier > lvl ? `Requires ${REGIONS[r].name} allegiance ${d.tier}` : null });
  }
  const maxLvl = maxAllegiance(p);
  for (const d of REGION_UNITS.neutral) out.push({ def: d, locked: d.tier > maxLvl ? `Requires any allegiance ${d.tier}` : null });
  return out;
}

export function ownNexuses(state: GameState, playerId: number): Structure[] {
  return state.structures.filter((s) => s.kind === 'nexus' && s.owner === playerId);
}

export function canStand(state: GameState, def: UnitDef, x: number, y: number): boolean {
  return inBounds(state, x, y) && moveCost(terrainAt(state, x, y), def.moveType) !== Infinity;
}

/** Tiles where a player may place a summoned unit: on or next to an owned Nexus. */
export function summonTiles(state: GameState, playerId: number, def: UnitDef): Point[] {
  const seen = new Set<number>();
  const out: Point[] = [];
  for (const n of ownNexuses(state, playerId)) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = n.x + dx;
      const y = n.y + dy;
      if (!inBounds(state, x, y)) continue;
      const k = idx(state, x, y);
      if (seen.has(k)) continue;
      seen.add(k);
      if (!unitAt(state, x, y) && canStand(state, def, x, y)) out.push({ x, y });
    }
  }
  return out;
}

export function canTarget(state: GameState, attacker: Unit, from: Point, target: Unit): boolean {
  const a = getDef(attacker.defId);
  const t = getDef(target.defId);
  if (!isEnemy(state, attacker.owner, target.owner)) return false;
  const d = dist(from, target);
  if (d < a.minRange || d > a.maxRange) return false;
  if (t.abilities.includes('stealth') && d > 1) return false;
  return true;
}

export function attackTargets(state: GameState, unit: Unit, from: Point, moved: boolean): Unit[] {
  const def = getDef(unit.defId);
  if (moved && def.abilities.includes('siege')) return [];
  return state.units.filter((t) => t.id !== unit.id && canTarget(state, unit, from, t));
}

export function healTargets(state: GameState, unit: Unit, from: Point): Unit[] {
  const def = getDef(unit.defId);
  if (!def.abilities.includes('heal')) return [];
  return state.units.filter(
    (t) => t.id !== unit.id && !isEnemy(state, unit.owner, t.owner) && t.hp < MAX_HP && dist(from, t) >= 1 && dist(from, t) <= Math.max(1, def.maxRange),
  );
}

export function canCaptureAt(state: GameState, unit: Unit, at: Point): boolean {
  const def = getDef(unit.defId);
  if (!def.abilities.includes('capture')) return false;
  const s = structureAt(state, at.x, at.y);
  if (!s) return false;
  return s.owner === null || isEnemy(state, unit.owner, s.owner);
}

export function ultReady(unit: Unit): boolean {
  return !!getDef(unit.defId).ult && (unit.ultCd ?? 0) <= 0;
}

/** Enemies a champion's targeted ultimate can hit from a tile ([] for self-centred ultimates). */
export function ultTargets(state: GameState, unit: Unit, from: Point): Unit[] {
  const u = getDef(unit.defId).ult;
  if (!u || !ultReady(unit) || u.kind === 'quake' || u.kind === 'mend') return [];
  return state.units.filter((t) => isEnemy(state, unit.owner, t.owner) && dist(from, t) >= 1 && dist(from, t) <= u.range);
}

/** Tiles affected by an ultimate cast from `from` (at `target` for targeted kinds). */
export function ultArea(state: GameState, unit: Unit, from: Point, target?: Point): Point[] {
  const u = getDef(unit.defId).ult;
  if (!u) return [];
  if (u.kind === 'strike' || u.kind === 'execute') return target ? [target] : [];
  const center = u.kind === 'blast' ? target : from;
  if (!center) return [];
  const r = u.kind === 'blast' ? 1 : u.range;
  const out: Point[] = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const x = center.x + dx;
      const y = center.y + dy;
      if (Math.abs(dx) + Math.abs(dy) <= r && inBounds(state, x, y)) out.push({ x, y });
    }
  return out;
}

/** Whether a self-centred ultimate would do anything from this tile. */
export function ultUsefulHere(state: GameState, unit: Unit, from: Point): boolean {
  const u = getDef(unit.defId).ult;
  if (!u || !ultReady(unit)) return false;
  const area = ultArea(state, unit, from);
  const inArea = (p: Point) => area.some((a) => a.x === p.x && a.y === p.y);
  if (u.kind === 'quake') return state.units.some((t) => isEnemy(state, unit.owner, t.owner) && inArea(t));
  if (u.kind === 'mend') return state.units.some((t) => !isEnemy(state, unit.owner, t.owner) && (t.id === unit.id ? unit.hp < MAX_HP : inArea(t) && t.hp < MAX_HP));
  return false;
}

/** Income/VP of a structure is halved while an enemy unit stands on it. */
export function isContested(state: GameState, s: Structure): boolean {
  if (s.owner === null) return false;
  const u = unitAt(state, s.x, s.y);
  return !!u && isEnemy(state, u.owner, s.owner);
}

export function incomeFor(state: GameState, playerId: number): { mana: number; vp: number } {
  let mana = 0;
  let vp = 0;
  for (const s of state.structures) {
    if (s.owner !== playerId) continue;
    const half = isContested(state, s);
    mana += half ? Math.floor(INCOME[s.kind] / 2) : INCOME[s.kind];
    vp += half ? Math.floor(VP_YIELD[s.kind] / 2) : VP_YIELD[s.kind];
  }
  return { mana, vp };
}

export function log(state: GameState, msg: string): void {
  state.log.push(msg);
  if (state.log.length > 200) state.log.splice(0, state.log.length - 200);
}
