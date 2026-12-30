import { getDef } from '../data/units';
import { MAX_DRAKES } from './stats';
import { footprint, gridDist, maxHpOf } from './footprint';
import type { GameEvent, GameState, JungleCamp, Point, Unit } from './types';

export const JUNGLE_COLOR = '#9a8f6a';
export const BARON = 'neutral-baron-nashor';
export const DRAKE = 'neutral-elemental-drake';
export const HERALD = 'neutral-rift-herald';
const SMALL = ['neutral-murk-wolf', 'neutral-krug', 'neutral-gromp', 'neutral-raptor'];
export const CAMP_BOUNTY = 15;
/** Gold for slaying the Elemental Drake (on top of its permanent stack). */
export const DRAKE_BOUNTY = 60;
/** Gold for slaying Baron Nashor again once Hand of Baron is already yours. */
export const BARON_BOUNTY = 100;
/** Monsters only reset to full health when no summoner's unit is this close. */
const LEASH = 3;
const SMALL_RESPAWN = 5;
const EPIC_RESPAWN = 8;

export function junglePlayer(state: GameState): number {
  return state.players.findIndex((p) => p.kind === 'jungle');
}

/** No unit or structure anywhere under a camp monster's footprint. */
const free = (state: GameState, p: Point, defId?: string) =>
  footprint({ ...p, defId }).every((t) => !state.units.some((u) => gridDist(u, t) === 0) && !state.structures.some((s) => s.x === t.x && s.y === t.y));

const md = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * Chooses camp tiles: Baron near the centre, Drake and Herald at the next most contested spots,
 * and one small camp per summoner a few tiles out from its start. Deterministic per map.
 */
export function planCamps(state: GameState, starts: Point[]): JungleCamp[] {
  const ok: Point[] = [];
  for (let y = 0; y < state.height; y++)
    for (let x = 0; x < state.width; x++) {
      const t = state.terrain[y * state.width + x];
      if (t !== 'plains' && t !== 'forest' && t !== 'hills' && t !== 'sand' && t !== 'ice' && t !== 'mist') continue;
      const p = { x, y };
      if (!free(state, p)) continue;
      if (starts.some((s) => md(s, p) < 4)) continue;
      if (state.structures.some((s) => md(s, p) < 2)) continue;
      ok.push(p);
    }
  const camps: JungleCamp[] = [];
  const taken = (p: Point, gap: number, defId?: string) => camps.some((c) => gridDist(c, { ...p, defId }) < gap);
  const okSet = new Set(ok.map((p) => p.y * state.width + p.x));
  const roomFor = (p: Point, defId?: string) => footprint({ ...p, defId }).every((t) => t.x < state.width && t.y < state.height && okSet.has(t.y * state.width + t.x));
  // How evenly a tile sits between all starts (lower is fairer), plus its distance to them.
  const fairness = (p: Point) => {
    const ds = starts.map((s) => md(s, p));
    return (Math.max(...ds) - Math.min(...ds)) * 3 + Math.min(...ds) * 0.25;
  };
  const centre = { x: (state.width - 1) / 2, y: (state.height - 1) / 2 };
  const pick = (score: (p: Point) => number, gap: number, defId?: string) => {
    let best: Point | null = null;
    let bs = Infinity;
    for (const p of ok) {
      if (taken(p, gap, defId) || !roomFor(p, defId)) continue;
      const s = score(p) + ((p.x * 7 + p.y * 13) % 5) * 0.001;
      if (s < bs) {
        bs = s;
        best = p;
      }
    }
    return best;
  };
  // Baron's 2x2 lair is scored from its middle so it still sits on the centre of the map.
  const baron = pick((p) => fairness({ x: p.x + 0.5, y: p.y + 0.5 }) + Math.hypot(p.x + 0.5 - centre.x, p.y + 0.5 - centre.y) * 0.6, 3, BARON);
  if (baron) camps.push({ ...baron, defId: BARON, epic: true });
  const drake = pick((p) => fairness(p) - md(p, baron ?? centre) * 0.35, 5);
  if (drake) camps.push({ ...drake, defId: DRAKE, epic: true });
  const herald = pick((p) => fairness(p) - Math.min(...camps.map((c) => md(c, p))) * 0.3, 4);
  if (herald) camps.push({ ...herald, defId: HERALD, epic: true });
  starts.forEach((s, i) => {
    const p = pick((q) => Math.abs(md(q, s) - 5) * 2 + starts.reduce((m, o, j) => (j === i ? m : Math.min(m, md(q, o))), 99) * -0.2, 3);
    if (p) camps.push({ ...p, defId: SMALL[i % SMALL.length] });
  });
  return camps;
}

export function spawnCampUnit(state: GameState, camp: JungleCamp): Unit {
  getDef(camp.defId);
  const unit: Unit = { id: state.nextUnitId++, defId: camp.defId, owner: junglePlayer(state), x: camp.x, y: camp.y, hp: maxHpOf(camp), acted: true, undyingUsed: false };
  state.units.push(unit);
  return unit;
}

/** Rewards for slaying a jungle monster at its camp. */
export function jungleReward(state: GameState, victim: Unit, killerOwner: number, events: GameEvent[]): void {
  const camp = state.camps?.find((c) => c.x === victim.x && c.y === victim.y && c.defId === victim.defId);
  if (camp) camp.respawn = state.round + (camp.epic ? EPIC_RESPAWN : SMALL_RESPAWN);
  const p = state.players[killerOwner];
  if (!p || p.kind === 'jungle') return;
  if (victim.defId === DRAKE) {
    p.drakes = Math.min(MAX_DRAKES, (p.drakes ?? 0) + 1);
    p.mana += DRAKE_BOUNTY;
    events.push({ type: 'bounty', player: p.id, gold: DRAKE_BOUNTY, x: victim.x, y: victim.y });
    events.push({ type: 'buff', player: p.id, name: 'Dragon Slain', text: `+${DRAKE_BOUNTY} gold. Drake stack ${p.drakes}/${MAX_DRAKES}: +8% attack for every unit, for good.` });
  } else if (victim.defId === BARON) {
    if (p.baron) {
      p.mana += BARON_BOUNTY;
      events.push({ type: 'bounty', player: p.id, gold: BARON_BOUNTY, x: victim.x, y: victim.y });
      events.push({ type: 'buff', player: p.id, name: 'Baron Nashor Slain', text: `Hand of Baron is already yours: +${BARON_BOUNTY} gold instead.` });
    } else {
      p.baron = 1;
      events.push({ type: 'buff', player: p.id, name: 'Baron Nashor Slain', text: 'Hand of Baron: +20% attack and +1 armour for every unit, for the rest of the game.' });
    }
  } else if (victim.defId === HERALD) {
    const herald: Unit = { id: state.nextUnitId++, defId: HERALD, owner: p.id, x: victim.x, y: victim.y, hp: maxHpOf({ defId: HERALD }), acted: true, undyingUsed: false };
    state.units.push(herald);
    events.push({ type: 'summon', unitId: herald.id });
    events.push({ type: 'buff', player: p.id, name: 'Rift Herald Captured', text: 'The Herald now fights for you. It can Demolish an enemy Turret or Inhibitor.' });
  } else {
    p.mana += CAMP_BOUNTY;
    events.push({ type: 'bounty', player: p.id, gold: CAMP_BOUNTY, x: victim.x, y: victim.y });
  }
}

/** Start of each round: camps respawn and unengaged monsters reset to full health. */
export function jungleRound(state: GameState, events: GameEvent[]): void {
  const j = junglePlayer(state);
  if (j < 0 || !state.camps) return;
  for (const c of state.camps) {
    if (c.respawn !== undefined && state.round >= c.respawn && free(state, c, c.defId)) {
      c.respawn = undefined;
      const u = spawnCampUnit(state, c);
      events.push({ type: 'respawn', unitId: u.id });
    }
  }
  for (const u of state.units) {
    if (u.owner === j) delete u.stunned;
    const max = maxHpOf(u);
    if (u.owner !== j || u.hp >= max) continue;
    if (state.units.some((o) => o.owner !== j && gridDist(o, u) <= LEASH)) continue;
    const amount = max - u.hp;
    u.hp = max;
    events.push({ type: 'heal', unitId: u.id, amount, x: u.x, y: u.y });
  }
}
