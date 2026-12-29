import { TERRAIN } from '../data/terrain';
import { getDef } from '../data/units';
import { dist, log, MAX_HP, structureAt, terrainAt } from './queries';
import { random } from './rng';
import type { GameEvent, GameState, Point, Unit } from './types';

export interface StrikeContext {
  /** Tiles moved this turn before attacking (for Charge). */
  moved: number;
  counter: boolean;
  /** 0..1, where 0.5 is the average roll. */
  roll: number;
  attackerPos?: Point;
}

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

export function strikeDamage(state: GameState, attacker: Unit, target: Unit, ctx: StrikeContext, targetPos: Point = target): number {
  const a = getDef(attacker.defId);
  const t = getDef(target.defId);
  let atk = a.attack * (attacker.hp / MAX_HP);
  if (!ctx.counter && a.abilities.includes('charge') && ctx.moved >= 3) atk *= 1.3;
  const tFlying = t.moveType === 'flying';
  if (tFlying && a.abilities.includes('antiAir')) atk *= 1.5;
  else if (tFlying && a.maxRange <= 1 && a.moveType !== 'flying') atk *= 0.5;
  let defense = t.defense;
  if (a.abilities.includes('pierce')) defense *= 0.5;
  const stars = a.abilities.includes('magic') ? 0 : coverStars(state, target, targetPos);
  const eff = defense + 2 * stars;
  let dmg = (atk * 10) / (10 + 2 * eff);
  if (a.abilities.includes('magic') && t.abilities.includes('spellShield')) dmg *= 0.5;
  dmg *= 0.9 + 0.2 * ctx.roll;
  if (atk <= 0) return 0;
  return Math.max(1, Math.round(dmg));
}

function canCounter(defender: Unit, attackerPos: Point, defenderPos: Point): boolean {
  const d = getDef(defender.defId);
  const r = dist(attackerPos, defenderPos);
  return r >= d.minRange && r <= d.maxRange;
}

function applyDamage(state: GameState, source: Unit, target: Unit, amount: number, events: GameEvent[]): void {
  const t = getDef(target.defId);
  const dealt = Math.min(amount, target.hp);
  target.hp -= amount;
  events.push({ type: 'damage', unitId: target.id, amount: dealt, x: target.x, y: target.y });
  if (target.hp <= 0) {
    if (t.abilities.includes('undying') && !target.undyingUsed) {
      target.hp = 1;
      target.undyingUsed = true;
      events.push({ type: 'undying', unitId: target.id, x: target.x, y: target.y });
      log(state, `${t.name} refuses to die!`);
    } else {
      events.push({ type: 'death', unitId: target.id, x: target.x, y: target.y });
      state.units = state.units.filter((u) => u.id !== target.id);
      log(state, `${state.players[target.owner].name}'s ${t.name} was defeated.`);
    }
  }
  const s = getDef(source.defId);
  if (s.abilities.includes('lifesteal') && source.hp > 0 && dealt > 0) {
    const heal = Math.min(MAX_HP - source.hp, Math.max(1, Math.round(dealt / 3)));
    if (heal > 0) {
      source.hp += heal;
      events.push({ type: 'heal', unitId: source.id, amount: heal, x: source.x, y: source.y });
    }
  }
}

function strike(state: GameState, attacker: Unit, target: Unit, moved: number, counter: boolean, events: GameEvent[]): void {
  const dmg = strikeDamage(state, attacker, target, { moved, counter, roll: random(state) });
  applyDamage(state, attacker, target, dmg, events);
  const a = getDef(attacker.defId);
  if (!counter && a.abilities.includes('splash')) {
    const splashed = state.units.filter(
      (u) => u.id !== target.id && u.id !== attacker.id && dist(u, target) === 1 && state.players[u.owner].team !== state.players[attacker.owner].team,
    );
    for (const u of splashed) {
      const sd = Math.floor(strikeDamage(state, attacker, u, { moved, counter, roll: 0.5 }) / 2);
      if (sd > 0) applyDamage(state, attacker, u, sd, events);
    }
  }
}

const alive = (state: GameState, u: Unit) => state.units.some((x) => x.id === u.id);

/** Resolve an attack (attacker already at its final tile), including First Strike and counter-attacks. */
export function resolveAttack(state: GameState, attacker: Unit, target: Unit, moved: number): GameEvent[] {
  const events: GameEvent[] = [];
  const a = getDef(attacker.defId);
  const t = getDef(target.defId);
  log(state, `${state.players[attacker.owner].name}'s ${a.name} attacks ${t.name}.`);
  const defenderFirst = t.abilities.includes('firstStrike') && !a.abilities.includes('firstStrike') && canCounter(target, attacker, target);
  if (defenderFirst) {
    strike(state, target, attacker, 0, true, events);
    if (alive(state, attacker)) strike(state, attacker, target, moved, false, events);
    return events;
  }
  strike(state, attacker, target, moved, false, events);
  if (alive(state, target) && alive(state, attacker) && canCounter(target, attacker, target)) strike(state, target, attacker, 0, true, events);
  return events;
}

/** Expected outcome of an attack, using an average roll and ignoring splash/undying (for UI and AI). */
export function previewAttack(state: GameState, attacker: Unit, from: Point, target: Unit, moved: number): { dealt: number; taken: number } {
  const a = getDef(attacker.defId);
  const t = getDef(target.defId);
  const ghost: Unit = { ...attacker, x: from.x, y: from.y };
  const counterOk = canCounter(target, from, target);
  const defenderFirst = t.abilities.includes('firstStrike') && !a.abilities.includes('firstStrike') && counterOk;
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
