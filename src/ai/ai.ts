import { coverStars, previewAttack, ultDamage, ultVictims } from '../core/combat';
import { distanceField, reachable } from '../core/pathfinding';
import {
  allegianceCap, allegianceLevel,
  attackTargets,
  buyBlocker,
  canCaptureAt,
  demolishTargets,
  dist,
  hasChampion,
  healTargets,
  idx,
  incomeFor,
  isEnemy,
  maxHpOf,
  structureAt,
  summonOptions,
  summonTiles,
  ultArea,
  ultSelfCast,
  ultTargets,
  ultUsefulHere,
} from '../core/queries';
import type { AiLevel, Command, GameState, MoveType, Point, Unit, UnitAction, UnitDef } from '../core/types';
import { getDef } from '../data/units';
import { ITEMS } from '../data/items';
import { unitStats } from '../core/stats';
import { canSee, hasLineOfSight, TURRET_DAMAGE, TURRET_RANGE, visibleTiles } from '../core/vision';
import { BARON, DRAKE, HERALD } from '../core/jungle';
import { HONEY_HEAL, plantWouldTrigger } from '../core/plants';

const STRUCTURE_VALUE = { nexus: 140, hexgate: 100, village: 70 } as const;

interface Plan {
  score: number;
  cmd: Command;
}

const LEVEL = {
  easy: { noise: 40, risk: 0.3, championRisk: 0.6, save: false },
  normal: { noise: 12, risk: 0.7, championRisk: 1.5, save: true },
  hard: { noise: 0, risk: 1, championRisk: 2.5, save: true },
} satisfies Record<AiLevel, { noise: number; risk: number; championRisk: number; save: boolean }>;

/** Simple deterministic noise from the game RNG state, so AI turns replay identically from a save. */
function noise(state: GameState, salt: number, amount: number): number {
  if (!amount) return 0;
  const h = Math.sin((state.rng ^ (salt * 2654435761)) % 100000) * 10000;
  return (h - Math.floor(h)) * amount;
}

function unitValue(def: UnitDef): number {
  return def.archetype === 'commander' ? 160 : def.cost;
}

/** Value of casting an ultimate from `dest` (optionally at `target`). */
function ultValue(state: GameState, unit: Unit, dest: Point, target?: Unit): number {
  const u = getDef(unit.defId).ult!;
  const ghost = { ...unit, x: dest.x, y: dest.y };
  const area = ultArea(state, ghost, dest, target);
  const inArea = (p: Point) => area.some((a) => dist(a, p) === 0);
  let v = 0;
  if (u.kind === 'mend') {
    for (const a of state.units) {
      if (isEnemy(state, unit.owner, a.owner) || (a.id !== unit.id && !inArea(a))) continue;
      v += ((Math.min(u.power, maxHpOf(a) - a.hp) + (u.shield ?? 0) * 0.5) / maxHpOf(a)) * unitValue(getDef(a.defId));
    }
    if (!u.pulse) return v;
  }
  for (const t of ultVictims(state, ghost, target, area)) {
    const dmg = Math.min(t.hp, ultDamage(state, ghost, t));
    const kill = dmg >= t.hp;
    v += (dmg / maxHpOf(t)) * unitValue(getDef(t.defId)) * (kill ? 1.7 : 1) * (t.boss ? 2.5 : 1);
    if (!kill && u.stun && !t.boss) v += 0.25 * unitValue(getDef(t.defId));
    if (u.drain) v += (Math.min(dmg, maxHpOf(unit) - unit.hp) / maxHpOf(unit)) * unitValue(getDef(unit.defId)) * 0.5;
    if (kill && u.reset) v += 20;
  }
  return v;
}

const isJungleUnit = (state: GameState, u: Unit) => state.players[u.owner].kind === 'jungle';

/** Enemy units this AI knows about (fog of war hides the rest). */
function knownEnemies(state: GameState, playerId: number, vis: Uint8Array): Unit[] {
  const team = state.players[playerId].team;
  return state.units.filter((u) => isEnemy(state, u.owner, playerId) && canSee(state, team, u, vis));
}

/** Approximate total enemy attack that could land on each tile next turn, including enemy Turret fire. */
function threatMap(state: GameState, playerId: number, enemies: Unit[]): Float64Array {
  const t = new Float64Array(state.width * state.height);
  for (const s of state.structures) {
    if (s.kind !== 'village' || s.owner === null || !isEnemy(state, s.owner, playerId)) continue;
    for (let y = Math.max(0, s.y - TURRET_RANGE); y <= Math.min(state.height - 1, s.y + TURRET_RANGE); y++)
      for (let x = Math.max(0, s.x - TURRET_RANGE); x <= Math.min(state.width - 1, s.x + TURRET_RANGE); x++) {
        if (dist(s, { x, y }) <= TURRET_RANGE && hasLineOfSight(state, s, { x, y })) t[idx(state, x, y)] += TURRET_DAMAGE * 2;
      }
  }
  for (const e of enemies) {
    if (isJungleUnit(state, e)) continue;
    const d = unitStats(state, e);
    const reach = d.move + d.maxRange;
    const power = d.attack * (e.hp / maxHpOf(e));
    for (let y = Math.max(0, e.y - reach); y <= Math.min(state.height - 1, e.y + reach); y++) {
      for (let x = Math.max(0, e.x - reach); x <= Math.min(state.width - 1, e.x + reach); x++) {
        if (Math.abs(x - e.x) + Math.abs(y - e.y) <= reach) t[idx(state, x, y)] += power;
      }
    }
  }
  return t;
}

class FieldCache {
  private cache = new Map<string, Float64Array>();
  constructor(private state: GameState) {}
  get(key: string, moveType: MoveType, sources: () => Point[]): Float64Array {
    const k = `${key}:${moveType}`;
    let f = this.cache.get(k);
    if (!f) {
      const src = sources();
      f = src.length ? distanceField(this.state, src, moveType) : new Float64Array(this.state.width * this.state.height).fill(0);
      this.cache.set(k, f);
    }
    return f;
  }
}

const EPIC_BONUS: Record<string, number> = { [BARON]: 220, [DRAKE]: 140, [HERALD]: 90 };

/** How much using the plant at `dest` (if any) is worth to this unit. */
function plantValue(state: GameState, unit: Unit, dest: Point): number {
  const p = plantWouldTrigger(state, unit, dest);
  if (!p) return 0;
  if (p.kind === 'honeyfruit') return Math.min(HONEY_HEAL, maxHpOf(unit) - unit.hp) * 6;
  if (p.kind === 'blastcone') return state.units.filter((u) => dist(u, dest) === 1 && isEnemy(state, unit.owner, u.owner)).length * 14;
  return 8;
}

function planForUnit(state: GameState, unit: Unit, level: AiLevel, fields: FieldCache, threat: Float64Array, enemies: Unit[], vis: Uint8Array): Plan | null {
  const def = getDef(unit.defId);
  const cfg = LEVEL[level];
  const me = unit.owner;
  const isChamp = def.archetype === 'commander';
  const capturable = () => state.structures.filter((s) => s.owner === null || isEnemy(state, me, s.owner));
  const bosses = state.objective.kind === 'defeatBoss' ? state.units.filter((u) => u.boss && isEnemy(state, me, u.owner)) : [];
  const objectives = () =>
    bosses.length
      ? bosses
      : [
          ...enemies.filter((u) => !isJungleUnit(state, u)),
          ...state.structures.filter((s) => s.owner !== null && isEnemy(state, me, s.owner)),
          ...state.structures.filter((s) => s.owner === null),
        ];
  // Badly hurt units fall back to an owned structure to heal instead of pushing on.
  const retreating = level !== 'easy' && unit.hp <= (isChamp ? 5 : 3) && state.structures.some((s) => s.owner === me);
  const home = () => state.structures.filter((s) => s.owner === me);
  const field = retreating
    ? fields.get('home', def.moveType, home)
    : isChamp
      ? fields.get('capture', def.moveType, capturable)
      : fields.get(bosses.length ? 'boss' : 'objective', def.moveType, objectives);
  const reach = reachable(state, unit);
  const myValue = unitValue(def);
  let best: Plan | null = null;
  let salt = unit.id * 31;
  const consider = (score: number, dest: Point, action: UnitAction) => {
    score += noise(state, salt++, cfg.noise);
    if (!best || score > best.score) best = { score, cmd: { type: 'unit', unitId: unit.id, dest: { x: dest.x, y: dest.y }, action } };
  };

  for (const [k, node] of reach) {
    const dest = { x: k % state.width, y: Math.floor(k / state.width) };
    const moved = dest.x !== unit.x || dest.y !== unit.y;
    const fd = field[k];
    const positional = Number.isFinite(fd) ? -fd * 4 : -200;
    const risk = threat[k] * (isChamp ? cfg.championRisk : cfg.risk * 0.4) * (unit.hp / maxHpOf(unit));
    const s = structureAt(state, dest.x, dest.y);
    const holdBonus = s && s.owner !== null && isEnemy(state, me, s.owner) ? 20 : 0;
    // Prefer cover where enemies can reach; on easy, ignore it.
    const cover = threat[k] > 0 && level !== 'easy' ? coverStars(state, unit, dest) * 4 : 0;
    const healHere = retreating && s && s.owner === me ? 30 : 0;
    const base = positional - risk + holdBonus + cover + healHere + (level === 'easy' ? 0 : plantValue(state, unit, dest));

    consider(base, dest, { kind: 'wait' });

    if (canCaptureAt(state, unit, dest)) {
      const sv = STRUCTURE_VALUE[s!.kind] + (s!.owner !== null ? 40 : 0);
      consider(base + 200 + sv, dest, { kind: 'capture' });
    }

    const ghost = { ...unit, x: dest.x, y: dest.y };
    for (const t of attackTargets(state, ghost, dest, moved, vis)) {
      const tDef = getDef(t.defId);
      const { dealt, taken } = previewAttack(state, ghost, dest, t, node.teleport ? 0 : node.cost);
      const kill = dealt >= t.hp;
      const jungle = isJungleUnit(state, t);
      let v = (dealt / maxHpOf(t)) * unitValue(tDef) * (kill ? 1.6 : 1) * (jungle ? 0.5 : 1);
      if (jungle && kill) v += EPIC_BONUS[t.defId] ?? 25;
      // Big monsters take many hits: chipping away at one is worth part of the prize.
      else if (jungle && level !== 'easy' && EPIC_BONUS[t.defId]) v += (dealt / maxHpOf(t)) * EPIC_BONUS[t.defId] * 0.6;
      // Focus fire: finish off what is already hurt.
      if (level !== 'easy' && !jungle) v += ((maxHpOf(t) - t.hp) * 20) / maxHpOf(t);
      if (t.boss) v *= 2.5;
      v -= (taken / maxHpOf(unit)) * myValue * cfg.risk * (taken >= unit.hp ? 1.8 : 1);
      if (isChamp) v -= 30;
      consider(base + 60 + v, dest, { kind: 'attack', target: t.id });
    }

    for (const st of demolishTargets(state, ghost, dest)) consider(base + 120 + STRUCTURE_VALUE[st.kind], dest, { kind: 'demolish', x: st.x, y: st.y });

    for (const t of healTargets(state, ghost, dest)) {
      const amount = Math.min(3, maxHpOf(t) - t.hp);
      consider(base + 20 + (amount / maxHpOf(t)) * unitValue(getDef(t.defId)), dest, { kind: 'heal', target: t.id });
    }

    if (def.ult) {
      if (ultSelfCast(def.ult)) {
        if (ultUsefulHere(state, ghost, dest)) consider(base + 40 + ultValue(state, unit, dest), dest, { kind: 'ult' });
      } else {
        for (const t of ultTargets(state, ghost, dest)) consider(base + 40 + ultValue(state, unit, dest, t), dest, { kind: 'ult', target: t.id });
      }
    }
  }
  return best;
}

function planSummon(state: GameState, playerId: number, level: AiLevel, fields: FieldCache): Command | null {
  const p = state.players[playerId];
  const cfg = LEVEL[level];
  const options = summonOptions(state, playerId).filter((o) => !o.locked);
  if (!options.length) return null;

  const pickTile = (def: UnitDef): Point | null => {
    const tiles = summonTiles(state, playerId, def);
    if (!tiles.length) return null;
    const f = fields.get('objective', def.moveType, () => [
      ...state.units.filter((u) => isEnemy(state, playerId, u.owner)),
      ...state.structures.filter((s) => s.owner === null || isEnemy(state, playerId, s.owner!)),
    ]);
    // Keep the Nexus tile itself free when possible so later summons are not blocked.
    return tiles.reduce((a, b) => {
      const sa = f[idx(state, a.x, a.y)] + (structureAt(state, a.x, a.y) ? 3 : 0);
      const sb = f[idx(state, b.x, b.y)] + (structureAt(state, b.x, b.y) ? 3 : 0);
      return sb < sa ? b : a;
    });
  };

  if (!hasChampion(state, playerId)) {
    const champ = getDef(p.champion);
    if (p.mana < champ.cost) return null;
    const at = pickTile(champ);
    return at ? { type: 'summon', at, defId: champ.id } : null;
  }

  // A finished ladder unlocks a second champion: field one whenever none is out.
  const second = options.find((o) => o.def.archetype === 'commander' && !o.locked && o.def.cost <= p.mana);
  if (second && level !== 'easy') {
    const at = pickTile(second.def);
    if (at) return { type: 'summon', at, defId: second.def.id };
  }

  const affordable = options.filter((o) => o.def.cost <= p.mana && o.def.archetype !== 'commander');
  // Progression: the highest unlocked unit of a region raises allegiance.
  const progress = p.regions
    .map((r) => options.find((o) => o.def.region === r && o.def.tier === allegianceLevel(p, r)))
    .filter((o): o is NonNullable<typeof o> => !!o && allegianceLevel(p, o.def.region as typeof p.regions[number]) < allegianceCap(p))
    .sort((a, b) => a.def.cost - b.def.cost);
  const nextProgress = progress[0];
  if (nextProgress && nextProgress.def.cost <= p.mana) {
    const at = pickTile(nextProgress.def);
    if (at) return { type: 'summon', at, defId: nextProgress.def.id };
  }
  if (cfg.save && nextProgress) {
    const income = incomeFor(state, playerId).mana;
    if (p.mana + income >= nextProgress.def.cost && p.mana >= nextProgress.def.cost * 0.5) return null;
  }
  if (!affordable.length) return null;
  affordable.sort((a, b) => b.def.cost - a.def.cost);
  const pick = level === 'easy' ? affordable[Math.floor(noise(state, p.mana + 7, affordable.length))] ?? affordable[0] : affordable[0];
  const at = pickTile(pick.def);
  return at ? { type: 'summon', at, defId: pick.def.id } : null;
}

const MELEE_BUILD = ['randuins', 'infinity-edge', 'warmogs', 'boots', 'guardian-angel', 'thornmail'];
const RANGED_BUILD = ['rfc', 'infinity-edge', 'guardian-angel', 'boots', 'bloodthirster', 'zhonyas'];

/** Buys the next item in a simple build once the summoner has gold to spare. */
function planBuy(state: GameState, playerId: number, level: AiLevel): Command | null {
  if (level === 'easy') return null;
  const p = state.players[playerId];
  if (!p.champion) return null;
  const build = getDef(p.champion).maxRange > 1 ? RANGED_BUILD : MELEE_BUILD;
  const next = build.find((id) => !(p.items ?? []).includes(id));
  if (!next) return null;
  const item = ITEMS.find((i) => i.id === next)!;
  if (p.mana < item.cost + 25 || buyBlocker(state, playerId, next)) return null;
  return { type: 'buy', item: next };
}

/** The next command the AI wants to issue this turn, or an endTurn when done. */
export function aiNextCommand(state: GameState, playerId: number): Command {
  const level = state.players[playerId].aiLevel;
  const fields = new FieldCache(state);
  const vis = visibleTiles(state, state.players[playerId].team);
  const enemies = knownEnemies(state, playerId, vis);
  const threat = threatMap(state, playerId, enemies);
  let best: Plan | null = null;
  for (const u of state.units) {
    if (u.owner !== playerId || u.acted) continue;
    const plan = planForUnit(state, u, level, fields, threat, enemies, vis);
    if (plan && (!best || plan.score > best.score)) best = plan;
  }
  if (best) return best.cmd;
  const buy = planBuy(state, playerId, level);
  if (buy) return buy;
  const summon = planSummon(state, playerId, level, fields);
  if (summon) return summon;
  return { type: 'endTurn' };
}

