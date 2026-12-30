import { TERRAIN } from '../data/terrain';
import { getDef } from '../data/units';
import { jungleReward } from './jungle';
import { dist, isEnemy, log, MAX_HP, maxHpOf, structureAt, terrainAt } from './queries';
import { random } from './rng';
import { hasAbility, rankOf, unitItems, unitStats } from './stats';
import { hasLineOfSight } from './vision';
import type { GameEvent, GameState, Point, Unit } from './types';

export interface StrikeContext {
  /** Tiles moved this turn before attacking (for Charge). */
  moved: number;
  counter: boolean;
  /** 0..1, where 0.5 is the average roll. */
  roll: number;
  attackerPos?: Point;
}

/** Who dealt damage: a unit, or an owned Turret. */
export type DamageSource = Unit | { owner: number; turret: Point };

const isUnit = (s: DamageSource): s is Unit => 'defId' in s;

export const POISON_TURNS = 2;
export const SHADOW_HEAL = 2;
export const BILGEWATER_BOUNTY = 5;
export const REVIVE_HP = 5;

/** Cover stars for a unit at a position, including structure and mist bonuses. */
export function coverStars(state: GameState, unit: Unit, at: Point = unit): number {
  const def = getDef(unit.defId);
  if (def.moveType === 'flying') return 0;
  const terrain = terrainAt(state, at.x, at.y);
  let stars = TERRAIN[terrain].defense;
  if (structureAt(state, at.x, at.y)) stars += 1;
  if (terrain === 'mist' && def.region === 'shadow') stars += 1;
  return stars;
}

/** Armour from region passives that depend on where the unit stands. */
export function passiveArmour(state: GameState, unit: Unit, at: Point = unit): number {
  const region = getDef(unit.defId).region;
  const t = terrainAt(state, at.x, at.y);
  if (region === 'demacia' && state.units.some((o) => o.id !== unit.id && !isEnemy(state, o.owner, unit.owner) && dist(o, at) === 1)) return 2;
  if (region === 'freljord' && t === 'ice') return 2;
  if (region === 'shurima' && t === 'sand') return 1;
  return 0;
}

export function strikeDamage(state: GameState, attacker: Unit, target: Unit, ctx: StrikeContext, targetPos: Point = target): number {
  const a = unitStats(state, attacker);
  const t = unitStats(state, target);
  const aPos = ctx.attackerPos ?? attacker;
  let atk = a.attack * (attacker.hp / maxHpOf(attacker));
  if (!ctx.counter && a.abilities.includes('charge') && ctx.moved >= 3) atk *= 1.3;
  if (a.region === 'noxus' && attacker.hp <= maxHpOf(attacker) / 2) atk *= 1.25;
  if (a.region === 'shurima' && terrainAt(state, aPos.x, aPos.y) === 'sand') atk *= 1.15;
  if (a.region === 'icathia' && target.hp < maxHpOf(target)) atk *= 1.2;
  const tFlying = t.moveType === 'flying';
  if (tFlying && a.abilities.includes('antiAir')) atk *= 1.5;
  else if (tFlying && a.maxRange <= 1 && a.moveType !== 'flying') atk *= 0.5;
  let defense = t.defense + passiveArmour(state, target, targetPos);
  if (a.abilities.includes('pierce')) defense *= 0.5;
  const stars = a.abilities.includes('magic') ? 0 : coverStars(state, target, targetPos);
  const eff = defense + 2 * stars;
  let dmg = (atk * 10) / (10 + 2 * eff);
  if (a.abilities.includes('magic') && t.abilities.includes('spellShield')) dmg *= 0.5;
  dmg *= 0.9 + 0.2 * ctx.roll;
  if (atk <= 0) return 0;
  return Math.max(1, Math.round(dmg));
}

export function canCounter(state: GameState, defender: Unit, attackerPos: Point, defenderPos: Point): boolean {
  if (defender.stunned) return false;
  const d = unitStats(state, defender);
  const r = dist(attackerPos, defenderPos);
  return r >= d.minRange && r <= d.maxRange && hasLineOfSight(state, defenderPos, attackerPos, d.moveType === 'flying');
}

/** Grants XP and reports a rank-up. Jungle monsters never level. */
export function gainXp(state: GameState, unit: Unit, amount: number, events: GameEvent[]): void {
  if (state.players[unit.owner]?.kind === 'jungle' || unit.hp <= 0) return;
  const before = rankOf(unit);
  unit.xp = (unit.xp ?? 0) + amount;
  const after = rankOf(unit);
  if (after > before) {
    events.push({ type: 'rankUp', unitId: unit.id, rank: after, x: unit.x, y: unit.y });
    log(state, `${getDef(unit.defId).name} is promoted to rank ${after}.`);
  }
}

function heal(unit: Unit, amount: number, events: GameEvent[]): void {
  const h = Math.min(amount, maxHpOf(unit) - unit.hp);
  if (h > 0 && unit.hp > 0) {
    unit.hp += h;
    events.push({ type: 'heal', unitId: unit.id, amount: h, x: unit.x, y: unit.y });
  }
}

export function applyDamage(state: GameState, source: DamageSource, target: Unit, amount: number, events: GameEvent[]): void {
  const t = getDef(target.defId);
  if (target.shield && amount > 0) {
    const soak = Math.min(target.shield, amount);
    target.shield -= soak;
    amount -= soak;
    events.push({ type: 'status', unitId: target.id, x: target.x, y: target.y, status: 'block', amount: soak });
    if (amount <= 0) return;
  }
  const dealt = Math.min(amount, target.hp);
  target.hp -= amount;
  events.push({ type: 'damage', unitId: target.id, amount: dealt, x: target.x, y: target.y });
  const srcUnit = isUnit(source) ? source : null;
  if (target.hp <= 0) {
    const tp = state.players[target.owner];
    if (hasAbility(state, target, 'undying') && !target.undyingUsed) {
      target.hp = 1;
      target.undyingUsed = true;
      events.push({ type: 'undying', unitId: target.id, x: target.x, y: target.y });
      log(state, `${t.name} refuses to die!`);
    } else if (unitItems(state, target).includes('guardian-angel')) {
      target.hp = REVIVE_HP;
      tp.items = (tp.items ?? []).filter((i) => i !== 'guardian-angel');
      events.push({ type: 'undying', unitId: target.id, x: target.x, y: target.y });
      log(state, `${t.name}'s Guardian Angel shatters and brings them back!`);
    } else {
      const killer = state.players[source.owner];
      const fb = !state.firstBlood && source.owner !== target.owner && tp.kind !== 'jungle' && killer.kind !== 'jungle';
      if (fb) state.firstBlood = true;
      events.push({
        type: 'death',
        unitId: target.id,
        x: target.x,
        y: target.y,
        defId: target.defId,
        owner: target.owner,
        by: source.owner,
        byUnit: srcUnit ? srcUnit.id : null,
        ...(fb ? { firstBlood: true } : {}),
      });
      state.units = state.units.filter((u) => u.id !== target.id);
      if (srcUnit) {
        srcUnit.kills = (srcUnit.kills ?? 0) + 1;
        gainXp(state, srcUnit, 2, events);
        log(state, `${killer.name}'s ${getDef(srcUnit.defId).name} has slain ${tp.name}'s ${t.name}.`);
        const region = getDef(srcUnit.defId).region;
        if (region === 'shadow') heal(srcUnit, SHADOW_HEAL, events);
        if (region === 'bilgewater' && killer.kind !== 'jungle') {
          killer.mana += BILGEWATER_BOUNTY;
          events.push({ type: 'bounty', player: killer.id, gold: BILGEWATER_BOUNTY, x: target.x, y: target.y });
        }
      } else {
        log(state, `${killer.name}'s Turret destroys ${tp.name}'s ${t.name}.`);
      }
      if (tp.kind === 'jungle') jungleReward(state, target, source.owner, events);
    }
  }
  if (srcUnit && hasAbility(state, srcUnit, 'lifesteal') && srcUnit.hp > 0 && dealt > 0) {
    heal(srcUnit, Math.max(1, Math.round(dealt / 3)), events);
  }
}

const alive = (state: GameState, u: Unit) => state.units.some((x) => x.id === u.id);

function strike(state: GameState, attacker: Unit, target: Unit, moved: number, counter: boolean, events: GameEvent[]): void {
  events.push({ type: 'attack', unitId: attacker.id, targetId: target.id, from: { x: attacker.x, y: attacker.y }, to: { x: target.x, y: target.y }, ...(counter ? { counter: true } : {}) });
  const dmg = strikeDamage(state, attacker, target, { moved, counter, roll: random(state) });
  applyDamage(state, attacker, target, dmg, events);
  const a = unitStats(state, attacker);
  if (a.region === 'zaun' && alive(state, target) && state.players[target.owner].kind !== 'jungle') target.poison = POISON_TURNS;
  gainXp(state, attacker, 1, events);
  const thorns = alive(state, target) ? unitStats(state, target).thorns : 0;
  if (thorns > 0 && dist(attacker, target) <= 1 && alive(state, attacker)) applyDamage(state, target, attacker, thorns, events);
  if (!counter && a.abilities.includes('splash')) {
    const splashed = state.units.filter((u) => u.id !== target.id && u.id !== attacker.id && dist(u, target) === 1 && isEnemy(state, u.owner, attacker.owner));
    for (const u of splashed) {
      const sd = Math.floor(strikeDamage(state, attacker, u, { moved, counter, roll: 0.5 }) / 2);
      if (sd > 0) applyDamage(state, attacker, u, sd, events);
    }
  }
}

/** Execute bonus: +1 per 2 HP missing, measured on a 10 HP scale so huge monsters aren't one-shot. */
function missingBonus(target: Unit): number {
  const max = maxHpOf(target);
  return Math.floor(((max - target.hp) * MAX_HP) / max / 2);
}

/** Damage an ultimate would deal to a target before Spell Shield and shields (no counter-attack, ignores defense and cover). */
export function ultDamage(state: GameState, caster: Unit, target: Unit): number {
  const u = getDef(caster.defId).ult;
  if (!u) return 0;
  if (u.kind === 'mend') return u.pulse ?? 0;
  let dmg = unitStats(state, caster).ultPower + (u.kind === 'execute' || u.reap ? missingBonus(target) : 0);
  if (hasAbility(state, target, 'spellShield')) dmg = Math.ceil(dmg / 2);
  return Math.max(1, dmg);
}

/** Enemies an ultimate hits given its area (and chosen target for single-target kinds). */
export function ultVictims(state: GameState, caster: Unit, target: Unit | undefined, area: Point[]): Unit[] {
  const u = getDef(caster.defId).ult!;
  if (u.kind === 'strike' || u.kind === 'execute') return target ? [target] : [];
  const inArea = (p: Point) => area.some((a) => dist(a, p) === 0);
  return state.units.filter((t) => isEnemy(state, t.owner, caster.owner) && inArea(t));
}

/** Cast a champion's ultimate from its current tile. The caller validates the target. */
export function resolveUlt(state: GameState, caster: Unit, target: Unit | undefined, area: Point[]): GameEvent[] {
  const def = getDef(caster.defId);
  const u = def.ult!;
  const events: GameEvent[] = [
    { type: 'ult', unitId: caster.id, name: u.name, x: caster.x, y: caster.y, area, ...(target ? { target: { x: target.x, y: target.y } } : {}) },
  ];
  log(state, `${state.players[caster.owner].name}'s ${def.name} casts ${u.name}!`);
  caster.ultCd = u.cooldown;
  const inArea = (p: Point) => area.some((a) => dist(a, p) === 0);
  const shieldUp = (a: Unit) => {
    if (!u.shield || !alive(state, a)) return;
    a.shield = Math.max(a.shield ?? 0, u.shield);
    events.push({ type: 'status', unitId: a.id, x: a.x, y: a.y, status: 'shield', amount: u.shield });
  };
  if (u.kind === 'mend') {
    const power = unitStats(state, caster).ultPower;
    for (const a of state.units.filter((t) => !isEnemy(state, t.owner, caster.owner) && (t.id === caster.id || inArea(t)))) {
      heal(a, power, events);
      shieldUp(a);
    }
  }
  const victims = u.kind === 'mend' && !u.pulse ? [] : ultVictims(state, caster, target, area);
  let dealt = 0;
  let kills = 0;
  for (const v of victims) {
    if (!alive(state, v)) continue;
    const before = v.hp;
    applyDamage(state, caster, v, ultDamage(state, caster, v), events);
    if (!alive(state, v)) {
      kills++;
      dealt += before;
      continue;
    }
    dealt += Math.max(0, before - v.hp);
    if (u.stun && !v.boss) {
      v.stunned = true;
      events.push({ type: 'status', unitId: v.id, x: v.x, y: v.y, status: 'stun' });
    }
    if (u.poison) v.poison = Math.max(v.poison ?? 0, u.poison);
  }
  if (u.drain && dealt > 0 && alive(state, caster)) heal(caster, dealt, events);
  if (u.kind !== 'mend') shieldUp(caster);
  if (u.reset && kills > 0) {
    caster.ultCd = 0;
    log(state, `${def.name}'s ${u.name} resets!`);
  }
  if (victims.length) gainXp(state, caster, 1, events);
  return events;
}

/** Resolve an attack (attacker already at its final tile), including First Strike and counter-attacks. */
export function resolveAttack(state: GameState, attacker: Unit, target: Unit, moved: number): GameEvent[] {
  const events: GameEvent[] = [];
  const a = getDef(attacker.defId);
  const t = getDef(target.defId);
  log(state, `${state.players[attacker.owner].name}'s ${a.name} attacks ${t.name}.`);
  const defenderFirst = hasAbility(state, target, 'firstStrike') && !hasAbility(state, attacker, 'firstStrike') && canCounter(state, target, attacker, target);
  if (defenderFirst) {
    strike(state, target, attacker, 0, true, events);
    if (alive(state, attacker)) strike(state, attacker, target, moved, false, events);
    return events;
  }
  strike(state, attacker, target, moved, false, events);
  if (alive(state, target) && alive(state, attacker) && canCounter(state, target, attacker, target)) strike(state, target, attacker, 0, true, events);
  return events;
}

/** Expected outcome of an attack, using an average roll and ignoring splash/undying (for UI and AI). */
export function previewAttack(state: GameState, attacker: Unit, from: Point, target: Unit, moved: number): { dealt: number; taken: number } {
  const ghost: Unit = { ...attacker, x: from.x, y: from.y };
  const counterOk = canCounter(state, target, ghost, target);
  const defenderFirst = hasAbility(state, target, 'firstStrike') && !hasAbility(state, attacker, 'firstStrike') && counterOk;
  if (defenderFirst) {
    const taken = Math.min(ghost.hp, strikeDamage(state, target, ghost, { moved: 0, counter: true, roll: 0.5 }, from));
    const after: Unit = { ...ghost, hp: ghost.hp - taken };
    const dealt = after.hp > 0 ? Math.min(target.hp, strikeDamage(state, after, target, { moved, counter: false, roll: 0.5 })) : 0;
    return { dealt, taken };
  }
  const dealt = Math.min(target.hp, strikeDamage(state, ghost, target, { moved, counter: false, roll: 0.5 }));
  const hurt: Unit = { ...target, hp: target.hp - dealt };
  const taken = hurt.hp > 0 && counterOk ? Math.min(ghost.hp, strikeDamage(state, hurt, ghost, { moved: 0, counter: true, roll: 0.5 }, from)) : 0;
  return { dealt, taken };
}

/** Enemies an owned Turret at `s` could shoot (not jungle monsters; stealth only point-blank; mountains block). */
export function turretTargets(state: GameState, s: Point, owner: number, range: number): Unit[] {
  return state.units.filter((u) => {
    if (!isEnemy(state, owner, u.owner) || state.players[u.owner].kind === 'jungle') return false;
    const d = dist(s, u);
    if (d > range) return false;
    if (hasAbility(state, u, 'stealth') && d > 1) return false;
    return hasLineOfSight(state, s, u);
  });
}

/** Owned Turrets fire once at the start of their owner's turn at the best enemy within range. */
export function turretVolley(state: GameState, owner: number, events: GameEvent[], range: number, damage: number): void {
  for (const s of state.structures) {
    if (s.kind !== 'village' || s.owner !== owner) continue;
    const targets = turretTargets(state, s, owner, range);
    if (!targets.length) continue;
    const score = (u: Unit) => (u.hp <= damage ? 100 : 0) + (getDef(u.defId).archetype === 'commander' ? 20 : 0) + (maxHpOf(u) - u.hp);
    const t = targets.reduce((a, b) => (score(b) > score(a) ? b : a));
    events.push({ type: 'turret', x: s.x, y: s.y, owner, targetId: t.id, to: { x: t.x, y: t.y } });
    applyDamage(state, { owner, turret: { x: s.x, y: s.y } }, t, damage, events);
  }
}
