import { applyDamage } from './combat';
import { dist, isEnemy, log, MAX_HP } from './queries';
import { teamOf } from './vision';
import { getDef } from '../data/units';
import type { GameEvent, GameState, Plant, PlantKind, Point, Unit } from './types';

/** Rounds before a used plant grows back. */
export const PLANT_REGROW = 4;
export const HONEY_HEAL = 3;
export const BLAST_DAMAGE = 2;
export const SCRYER_SHIELD = 2;
export const SCRYER_SIGHT = 4;

export const PLANT_INFO: Record<PlantKind, { name: string; text: string }> = {
  honeyfruit: { name: 'Honeyfruit', text: `Any hurt unit that ends its move here eats it and heals ${HONEY_HEAL} HP.` },
  blastcone: { name: 'Blast Cone', text: `Any unit that ends its move here sets it off: ${BLAST_DAMAGE} damage to every adjacent enemy.` },
  scryer: { name: "Scryer's Bloom", text: `Any unit that ends its move here pops it: a ${SCRYER_SHIELD}-point shield, and its team sees ${SCRYER_SIGHT} tiles around for a round.` },
};

const ORDER: PlantKind[] = ['honeyfruit', 'blastcone', 'scryer'];
const GROWS_ON = new Set(['plains', 'forest', 'hills', 'sand', 'ice', 'mist']);

export function plantAt(state: GameState, x: number, y: number): Plant | undefined {
  return state.plants?.find((p) => p.x === x && p.y === y && p.regrow === undefined);
}

/**
 * Scatters plants fairly: tiles roughly equidistant from every start, spread apart, mirrored for
 * two-summoner maps. Deterministic per map.
 */
export function planPlants(state: GameState, starts: Point[]): Plant[] {
  if (!starts.length) return [];
  const { width: w, height: h } = state;
  const blocked = (p: Point) =>
    state.structures.some((s) => dist(s, p) < 2) ||
    state.units.some((u) => u.x === p.x && u.y === p.y) ||
    (state.camps ?? []).some((c) => dist(c, p) < 2) ||
    starts.some((s) => dist(s, p) < 3);
  const ok: Point[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = { x, y };
      if (GROWS_ON.has(state.terrain[y * w + x]) && !blocked(p)) ok.push(p);
    }
  const fairness = (p: Point) => {
    const ds = starts.map((s) => dist(s, p));
    return (Math.max(...ds) - Math.min(...ds)) * 2 + ((p.x * 7 + p.y * 13) % 11) * 0.3;
  };
  ok.sort((a, b) => fairness(a) - fairness(b));
  const want = Math.max(3, Math.min(14, Math.round((w * h) / 45)));
  const plants: Plant[] = [];
  const mirror = starts.length === 2;
  const far = (p: Point) => plants.every((q) => dist(q, p) >= 4);
  for (const p of ok) {
    if (plants.length >= want) break;
    if (!far(p)) continue;
    const kind = ORDER[Math.floor(plants.length / (mirror ? 2 : 1)) % ORDER.length];
    plants.push({ x: p.x, y: p.y, kind });
    if (mirror) {
      const m = { x: w - 1 - p.x, y: h - 1 - p.y };
      if ((m.x !== p.x || m.y !== p.y) && ok.some((q) => q.x === m.x && q.y === m.y) && far(m)) plants.push({ ...m, kind });
    }
  }
  return plants;
}

/** Whether ending a move at `at` would use the plant there (it is only used when it does something). */
export function plantWouldTrigger(state: GameState, unit: Unit, at: Point): Plant | undefined {
  const p = plantAt(state, at.x, at.y);
  if (!p) return undefined;
  if (p.kind === 'honeyfruit' && unit.hp >= MAX_HP) return undefined;
  if (p.kind === 'blastcone' && !blastVictims(state, unit, at).length) return undefined;
  return p;
}

function blastVictims(state: GameState, unit: Unit, at: Point): Unit[] {
  return state.units.filter((u) => u.id !== unit.id && dist(u, at) === 1 && isEnemy(state, unit.owner, u.owner));
}

/** A unit finishing its move on a plant uses it. Called after the unit's action, if it survived. */
export function usePlant(state: GameState, unit: Unit, events: GameEvent[]): void {
  const p = plantWouldTrigger(state, unit, unit);
  if (!p) return;
  p.regrow = state.round + PLANT_REGROW;
  const name = getDef(unit.defId).name;
  events.push({ type: 'plant', kind: p.kind, x: p.x, y: p.y, unitId: unit.id });
  if (p.kind === 'honeyfruit') {
    const amount = Math.min(HONEY_HEAL, MAX_HP - unit.hp);
    unit.hp += amount;
    events.push({ type: 'heal', unitId: unit.id, amount, x: unit.x, y: unit.y });
    log(state, `${name} eats a Honeyfruit.`);
  } else if (p.kind === 'blastcone') {
    log(state, `${name} sets off a Blast Cone!`);
    for (const v of blastVictims(state, unit, unit)) {
      if (state.units.some((u) => u.id === v.id)) applyDamage(state, unit, v, BLAST_DAMAGE, events);
    }
  } else {
    unit.shield = Math.max(unit.shield ?? 0, SCRYER_SHIELD);
    events.push({ type: 'status', unitId: unit.id, x: unit.x, y: unit.y, status: 'shield', amount: SCRYER_SHIELD });
    state.wards = [...(state.wards ?? []), { x: p.x, y: p.y, team: teamOf(state, unit.owner), until: state.round + 1 }];
    log(state, `${name} pops a Scryer's Bloom.`);
  }
}

/** Start of each round: used plants grow back on empty tiles, and old Scryer sight fades. */
export function plantRound(state: GameState, events: GameEvent[]): void {
  if (state.wards) state.wards = state.wards.filter((w) => w.until >= state.round);
  for (const p of state.plants ?? []) {
    if (p.regrow === undefined || state.round < p.regrow) continue;
    if (state.units.some((u) => u.x === p.x && u.y === p.y)) continue;
    delete p.regrow;
    events.push({ type: 'plantGrow', kind: p.kind, x: p.x, y: p.y });
  }
}
