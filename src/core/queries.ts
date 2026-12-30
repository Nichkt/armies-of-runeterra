import { REGION_UNITS, getDef } from '../data/units';
import { REGIONS } from '../data/regions';
import { championsFor } from '../data/champions';
import { moveCost } from '../data/terrain';
import { hasAbility, unitStats } from './stats';
import { canSee, hasLineOfSight, visibleTiles, visionRadius } from './vision';
import { covers, footprint, gridDist, maxHpOf, MAX_HP, type Placed } from './footprint';
import { ITEM_BY_ID, MAX_ITEMS } from '../data/items';
import type { GameState, Player, PlayableRegionId, Point, Structure, TerrainId, Unit, UnitDef } from './types';

export const INCOME = { nexus: 20, village: 10, hexgate: 15 } as const;
export const VP_YIELD = { nexus: 50, village: 25, hexgate: 75 } as const;
export { MAX_HP, maxHpOf };
export const ALLEGIANCE_PER_LEVEL = 4;
export const PILTOVER_BONUS = 2;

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
  return state.units.find((u) => covers(u, x, y));
}

export function unitById(state: GameState, id: number): Unit | undefined {
  return state.units.find((u) => u.id === id);
}

/** Grid distance between the nearest tiles of two things (units may cover several tiles). */
export function dist(a: Placed, b: Placed): number {
  return gridDist(a, b);
}

export function isEnemy(state: GameState, a: number, b: number): boolean {
  return state.players[a].team !== state.players[b].team;
}

export function isJungle(state: GameState, player: number): boolean {
  return state.players[player]?.kind === 'jungle';
}

/** Every player except the neutral Jungle. */
export function summoners(state: GameState): Player[] {
  return state.players.filter((p) => p.kind !== 'jungle');
}

export function currentPlayer(state: GameState): Player {
  return state.players[state.current];
}

/** Mastery cap: a single-region army can reach its tier-11 finale, a two-region army stops at 10. */
export function allegianceCap(player: Player): number {
  return player.regions.length === 1 ? 11 : 10;
}

export function allegianceLevel(player: Player, region: PlayableRegionId): number {
  const pts = player.allegiance[region] ?? 0;
  return Math.min(allegianceCap(player), 2 + Math.floor(pts / ALLEGIANCE_PER_LEVEL));
}

export function maxAllegiance(player: Player): number {
  return player.regions.reduce((m, r) => Math.max(m, allegianceLevel(player, r)), 0);
}

/** Whether the summoner's own (main) champion is on the field. */
export function hasChampion(state: GameState, player: number): boolean {
  const p = state.players[player];
  return state.units.some((u) => u.owner === player && u.defId === p.champion);
}

/** A second champion, once a region's ladder is complete: its other champions join the summon list (one on the field at a time). */
function secondChampionOptions(state: GameState, playerId: number): { def: UnitDef; locked: string | null }[] {
  const p = state.players[playerId];
  if (!p.champion) return [];
  const fielded = state.units.some((u) => u.owner === playerId && u.defId !== p.champion && getDef(u.defId).archetype === 'commander');
  const cap = allegianceCap(p);
  return p.regions.flatMap((r) =>
    championsFor([r])
      .filter((d) => d.id !== p.champion)
      .map((def) => ({
        def,
        locked: allegianceLevel(p, r) < cap ? `Second champion: complete the ${REGIONS[r].name} ladder (allegiance ${cap})` : fielded ? 'Only one second champion at a time' : null,
      })),
  );
}

/** Units a player may summon, with a reason when locked. A fallen champion can be summoned again. */
export function summonOptions(state: GameState, playerId: number): { def: UnitDef; locked: string | null }[] {
  const p = state.players[playerId];
  const out: { def: UnitDef; locked: string | null }[] = [];
  if (!hasChampion(state, playerId) && p.champion) out.push({ def: getDef(p.champion), locked: null });
  out.push(...secondChampionOptions(state, playerId));
  for (const r of p.regions) {
    const lvl = allegianceLevel(p, r);
    for (const d of REGION_UNITS[r]) {
      const locked = d.tier > allegianceCap(p) ? 'Final unit requires a single-region army' : d.tier > lvl ? `Requires ${REGIONS[r].name} allegiance ${d.tier}` : null;
      out.push({ def: d, locked });
    }
  }
  const maxLvl = maxAllegiance(p);
  for (const d of REGION_UNITS.neutral) out.push({ def: d, locked: d.tier > maxLvl ? `Requires any allegiance ${d.tier}` : null });
  return out;
}

/** Units the player could summon right now: unlocked, affordable and with a free tile next to an owned Nexus. */
export function affordableSummons(state: GameState, playerId: number): UnitDef[] {
  const p = state.players[playerId];
  return summonOptions(state, playerId)
    .filter((o) => !o.locked && o.def.cost <= p.mana && summonTiles(state, playerId, o.def).length > 0)
    .map((o) => o.def);
}

export function ownNexuses(state: GameState, playerId: number): Structure[] {
  return state.structures.filter((s) => s.kind === 'nexus' && s.owner === playerId);
}

export function canStand(state: GameState, def: UnitDef, x: number, y: number): boolean {
  return footprint({ x, y, defId: def.id }).every((p) => inBounds(state, p.x, p.y) && moveCost(terrainAt(state, p.x, p.y), def.moveType) !== Infinity);
}

/** Whether a unit of `def` could stand with its anchor at (x, y): passable and no other unit in the way. */
export function fits(state: GameState, def: UnitDef, x: number, y: number, ignoreId?: number): boolean {
  if (!canStand(state, def, x, y)) return false;
  return footprint({ x, y, defId: def.id }).every((p) => {
    const u = unitAt(state, p.x, p.y);
    return !u || u.id === ignoreId;
  });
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
      if (fits(state, def, x, y)) out.push({ x, y });
    }
  }
  return out;
}

/**
 * Whether `attacker` standing at `from` may strike `target`: range, stealth, mountains blocking the
 * line of fire, and (with fog of war) whether its team can see the target. `vis` caches visibleTiles.
 */
export function canTarget(state: GameState, attacker: Unit, from: Point, target: Unit, vis?: Uint8Array): boolean {
  if (!isEnemy(state, attacker.owner, target.owner)) return false;
  const a = unitStats(state, attacker);
  const at = { x: from.x, y: from.y, defId: attacker.defId };
  const d = dist(at, target);
  if (d < a.minRange || d > a.maxRange) return false;
  if (hasAbility(state, target, 'stealth') && d > 1) return false;
  if (!hasLineOfSight(state, at, target, a.moveType === 'flying')) return false;
  if (state.fog) {
    const team = state.players[attacker.owner].team;
    if (!canSee(state, team, target, vis ?? visibleTiles(state, team), { at: from, r: visionRadius(state, attacker, from) })) return false;
  }
  return true;
}

export function attackTargets(state: GameState, unit: Unit, from: Point, moved: boolean, vis?: Uint8Array): Unit[] {
  if (moved && hasAbility(state, unit, 'siege')) return [];
  const v = state.fog ? (vis ?? visibleTiles(state, state.players[unit.owner].team)) : undefined;
  return state.units.filter((t) => t.id !== unit.id && canTarget(state, unit, from, t, v));
}

export function healTargets(state: GameState, unit: Unit, from: Point): Unit[] {
  if (!hasAbility(state, unit, 'heal')) return [];
  const range = Math.max(1, unitStats(state, unit).maxRange);
  return state.units.filter(
    (t) => t.id !== unit.id && !isEnemy(state, unit.owner, t.owner) && t.hp < maxHpOf(t) && dist({ ...from, defId: unit.defId }, t) >= 1 && dist({ ...from, defId: unit.defId }, t) <= range,
  );
}

/** Enemy Turrets/Inhibitors a Rift Herald at `from` can smash (adjacent or underfoot). */
export function demolishTargets(state: GameState, unit: Unit, from: Point): Structure[] {
  if (!hasAbility(state, unit, 'demolish')) return [];
  return state.structures.filter((s) => s.kind !== 'nexus' && s.owner !== null && isEnemy(state, unit.owner, s.owner) && dist(from, s) <= 1);
}

/** A summoner can shop while their champion stands on or next to an owned Nexus, or while it is dead. */
export function canShop(state: GameState, playerId: number): boolean {
  const p = state.players[playerId];
  const champ = state.units.find((u) => u.owner === playerId && u.defId === p.champion);
  if (!champ) return ownNexuses(state, playerId).length > 0;
  return ownNexuses(state, playerId).some((n) => dist(n, champ) <= 1);
}

/** Why an item can't be bought right now, or null. */
export function buyBlocker(state: GameState, playerId: number, itemId: string): string | null {
  const p = state.players[playerId];
  const it = ITEM_BY_ID[itemId];
  if (!it) return 'No such item.';
  const items = p.items ?? [];
  if (items.includes(itemId)) return 'Already owned.';
  if (items.length >= MAX_ITEMS) return `Your champion can carry only ${MAX_ITEMS} items.`;
  if (p.mana < it.cost) return 'Not enough gold.';
  if (!canShop(state, playerId)) return 'Your champion must be at your Nexus to shop.';
  return null;
}

/** Champions capture in one action; a regular unit's capture completes at the start of its owner's next turn if it is still standing there. */
export function capturesInstantly(unit: Unit): boolean {
  return getDef(unit.defId).archetype === 'commander';
}

/** The capture under way on a structure, if its unit is still standing on it. */
export function captureProgress(state: GameState, s: Structure): NonNullable<Structure['capturing']> | null {
  const c = s.capturing;
  if (!c) return null;
  const u = state.units.find((x) => x.id === c.unitId);
  return u && u.owner === c.owner && u.x === s.x && u.y === s.y ? c : null;
}

export function canCaptureAt(state: GameState, unit: Unit, at: Point): boolean {
  const def = getDef(unit.defId);
  // Champions capture outright; any regular army unit can capture over three turns (jungle monsters cannot).
  if (!def.abilities.includes('capture') && (def.region === 'neutral' || state.players[unit.owner]?.kind === 'jungle')) return false;
  const s = structureAt(state, at.x, at.y);
  if (!s) return false;
  if (captureProgress(state, s)?.unitId === unit.id) return false;
  return s.owner === null || isEnemy(state, unit.owner, s.owner);
}

export function ultReady(unit: Unit): boolean {
  return !!getDef(unit.defId).ult && (unit.ultCd ?? 0) <= 0;
}

/** Ultimates cast on the champion itself rather than at a chosen enemy. */
export function ultSelfCast(u: { kind: string }): boolean {
  return u.kind === 'quake' || u.kind === 'mend' || u.kind === 'volley';
}

const inLine = (from: Point, t: Point) => {
  const dx = t.x - from.x;
  const dy = t.y - from.y;
  return dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy);
};

/** Enemies within an ultimate's reach that the caster's team can see. */
function reachableEnemies(state: GameState, unit: Unit, from: Point, range: number): Unit[] {
  const team = state.players[unit.owner].team;
  const vis = state.fog ? visibleTiles(state, team) : undefined;
  return state.units.filter(
    (t) => isEnemy(state, unit.owner, t.owner) && dist(from, t) >= 1 && dist(from, t) <= range && (!vis || canSee(state, team, t, vis, { at: from, r: visionRadius(state, unit, from) })),
  );
}

/** Enemies a champion's targeted ultimate can hit from a tile ([] for self-cast ultimates). */
export function ultTargets(state: GameState, unit: Unit, from: Point): Unit[] {
  const u = getDef(unit.defId).ult;
  if (!u || !ultReady(unit) || ultSelfCast(u)) return [];
  const out = reachableEnemies(state, unit, from, u.range);
  return u.kind === 'line' ? out.filter((t) => inLine(from, t)) : out;
}

/** Tiles affected by an ultimate cast from `from` (at `target` for targeted kinds). */
export function ultArea(state: GameState, unit: Unit, from: Point, target?: Point): Point[] {
  const u = getDef(unit.defId).ult;
  if (!u) return [];
  if (u.kind === 'strike' || u.kind === 'execute') return target ? [target] : [];
  if (u.kind === 'line') {
    if (!target) return [];
    const sx = Math.sign(target.x - from.x);
    const sy = Math.sign(target.y - from.y);
    const out: Point[] = [];
    for (let k = 1; k <= u.range; k++) {
      const x = from.x + sx * k;
      const y = from.y + sy * k;
      if (!inBounds(state, x, y) || dist(from, { x, y }) > u.range) break;
      out.push({ x, y });
    }
    return out;
  }
  if (u.kind === 'volley') {
    return reachableEnemies(state, unit, from, u.range)
      .sort((a, b) => dist(from, a) - dist(from, b) || a.hp - b.hp)
      .slice(0, u.hits ?? 3)
      .map((t) => ({ x: t.x, y: t.y }));
  }
  const center = u.kind === 'blast' ? target : from;
  if (!center) return [];
  const r = u.kind === 'blast' ? u.radius ?? 1 : u.range;
  const out: Point[] = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const x = center.x + dx;
      const y = center.y + dy;
      if (Math.abs(dx) + Math.abs(dy) <= r && inBounds(state, x, y)) out.push({ x, y });
    }
  return out;
}

/** Whether a self-cast ultimate would do anything from this tile. */
export function ultUsefulHere(state: GameState, unit: Unit, from: Point): boolean {
  const u = getDef(unit.defId).ult;
  if (!u || !ultReady(unit)) return false;
  const area = ultArea(state, unit, from);
  const inArea = (p: Point) => area.some((a) => dist(a, p) === 0);
  if (u.kind === 'quake' || u.kind === 'volley') return state.units.some((t) => isEnemy(state, unit.owner, t.owner) && inArea(t));
  if (u.kind === 'mend') {
    const hurt = state.units.some((t) => !isEnemy(state, unit.owner, t.owner) && (t.id === unit.id ? unit.hp < maxHpOf(unit) : inArea(t) && t.hp < maxHpOf(t)));
    return hurt || (!!u.pulse && state.units.some((t) => isEnemy(state, unit.owner, t.owner) && inArea(t)));
  }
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
  const hextech = state.players[playerId]?.regions.includes('piltover') ? PILTOVER_BONUS : 0;
  for (const s of state.structures) {
    if (s.owner !== playerId) continue;
    const half = isContested(state, s);
    mana += (half ? Math.floor(INCOME[s.kind] / 2) : INCOME[s.kind]) + hextech;
    vp += half ? Math.floor(VP_YIELD[s.kind] / 2) : VP_YIELD[s.kind];
  }
  return { mana, vp };
}

export function log(state: GameState, msg: string): void {
  state.log.push(msg);
  if (state.log.length > 200) state.log.splice(0, state.log.length - 200);
}
