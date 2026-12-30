import { ITEM_BY_ID } from '../data/items';
import { getDef } from '../data/units';
import type { Ability, GameState, MoveType, Player, RegionId, TerrainId, Unit } from './types';
import { moveCost } from '../data/terrain';

/** XP needed for ranks 1..3. Attacking earns 1, a kill 2 more. */
export const RANK_XP = [3, 7, 12];
export const MAX_DRAKES = 4;
export const DRAKE_ATTACK = 0.08;
/** Hand of Baron (permanent once earned): attack multiplier bonus and armour. */
export const BARON_ATTACK = 0.2;
export const BARON_ARMOUR = 1;

export interface Stats {
  attack: number;
  defense: number;
  move: number;
  minRange: number;
  maxRange: number;
  moveType: MoveType;
  abilities: Ability[];
  region: RegionId;
  ultPower: number;
  regen: number;
  thorns: number;
  rank: number;
}

export function rankOf(unit: Unit): number {
  const xp = unit.xp ?? 0;
  let r = 0;
  for (const t of RANK_XP) if (xp >= t) r++;
  return r;
}

export function isChampionUnit(unit: Unit): boolean {
  return getDef(unit.defId).archetype === 'commander';
}

/** Items that apply to a unit (only a summoner's champion carries them). */
export function unitItems(state: GameState, unit: Unit): string[] {
  const p = state.players[unit.owner];
  if (!p || !p.items?.length || unit.defId !== p.champion) return [];
  return p.items;
}

/** Team-wide attack multiplier from jungle buffs. */
export function buffAttack(p: Player | undefined): number {
  if (!p) return 1;
  return 1 + Math.min(MAX_DRAKES, p.drakes ?? 0) * DRAKE_ATTACK + ((p.baron ?? 0) > 0 ? BARON_ATTACK : 0);
}

/** Effective stats: base unit, rank, champion items and jungle buffs. Position-dependent passives live in combat. */
export function unitStats(state: GameState, unit: Unit): Stats {
  const def = getDef(unit.defId);
  const p = state.players[unit.owner];
  const rank = rankOf(unit);
  let atkMul = (1 + 0.1 * rank) * buffAttack(p);
  let defense = def.defense + 0.5 * rank + ((p?.baron ?? 0) > 0 ? BARON_ARMOUR : 0);
  let move = def.move;
  let maxRange = def.maxRange;
  let ultPower = def.ult?.power ?? 0;
  let regen = def.abilities.includes('regenerate') ? 2 : 0;
  if (def.region === 'ionia') regen += 1;
  let thorns = 0;
  const abilities = new Set(def.abilities);
  for (const id of unitItems(state, unit)) {
    const it = ITEM_BY_ID[id];
    if (!it) continue;
    atkMul += it.attack ?? 0;
    defense += it.defense ?? 0;
    move += it.move ?? 0;
    if (it.range) {
      if (def.maxRange > 1) maxRange += it.range;
      else atkMul += 0.1;
    }
    ultPower += it.ultPower ?? 0;
    regen += it.regen ?? 0;
    thorns += it.thorns ?? 0;
    for (const a of it.abilities ?? []) abilities.add(a);
  }
  return {
    attack: def.attack * atkMul,
    defense,
    move,
    minRange: def.minRange,
    maxRange,
    moveType: def.moveType,
    abilities: [...abilities],
    region: def.region,
    ultPower,
    regen,
    thorns,
    rank,
  };
}

export function hasAbility(state: GameState, unit: Unit, a: Ability): boolean {
  if (getDef(unit.defId).abilities.includes(a)) return true;
  return unitItems(state, unit).some((id) => ITEM_BY_ID[id]?.abilities?.includes(a));
}

/** Movement cost for a unit, including region passives (Bandle forest, Freljord ice, Shurima sand). */
export function unitMoveCost(region: RegionId, moveType: MoveType, terrain: TerrainId): number {
  const c = moveCost(terrain, moveType);
  if (c === Infinity) return c;
  if ((region === 'bandle' && terrain === 'forest') || (region === 'freljord' && terrain === 'ice') || (region === 'shurima' && terrain === 'sand')) return 1;
  return c;
}
