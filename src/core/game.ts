import { MAP_BY_ID, parseMap, type MapDef } from '../data/maps';
import { ITEM_BY_ID } from '../data/items';
import { PLAYER_COLORS, REGIONS, rivalPenalty } from '../data/regions';
import { CHAMPIONS, defaultChampion } from '../data/champions';
import { getDef, UNIT_BY_ID } from '../data/units';
import { resolveAttack, resolveUlt, turretVolley } from './combat';
import { JUNGLE_COLOR, jungleRound, planCamps, spawnCampUnit } from './jungle';
import { planPlants, plantRound, usePlant } from './plants';
import { unitStats } from './stats';
import { TURRET_DAMAGE, TURRET_RANGE, updateExplored } from './vision';
import { pathTo } from './pathfinding';
import { footprint } from './footprint';
import {
  ALLEGIANCE_PER_LEVEL,
  allegianceCap, allegianceLevel,
  attackTargets,
  buyBlocker,
  canCaptureAt,
  captureProgress,
  capturesInstantly,
  demolishTargets,
  currentPlayer,
  dist,
  healTargets,
  ultArea,
  ultReady,
  ultTargets,
  ultUsefulHere,
  ultSelfCast,
  incomeFor,
  isEnemy,
  log,
  maxHpOf,
  fits,
  structureAt,
  summonOptions,
  summonTiles,
  terrainAt,
  unitById,
} from './queries';
import { randomSeed } from './rng';
import type { AiLevel, Command, CommandResult, GameEvent, GameState, MapTheme, Objective, PlayableRegionId, Point, Structure, StructureKind, Unit } from './types';

export const STARTING_MANA = 40;
export const HEAL_ON_STRUCTURE = 2;
export const REGEN = 2;
export const MEND = 3;
/** Owner turn-starts a regular unit must hold a structure before it falls (three turns counting the one it starts on). */
export const CAPTURE_TURNS = 2;
/** A commander starts owning a free Nexus within this many tiles of its start. */
export const START_NEXUS_RANGE = 6;

export interface PlayerSetup {
  name: string;
  kind: 'human' | 'ai';
  aiLevel?: AiLevel;
  regions: PlayableRegionId[];
  /** Champion unit id; defaults to the first champion of the first region. */
  champion?: string;
  team?: number;
  color?: string;
  mana?: number;
}

export interface GameSetup {
  mapId: string;
  players: PlayerSetup[];
  seed?: number;
  objective?: Objective;
  vpTarget?: number;
  turnLimit?: number;
  campaignMissionId?: string;
  /** Extra pre-placed units (campaign). */
  units?: { owner: number; defId: string; x: number; y: number; boss?: boolean }[];
  /** Pre-owned structures (campaign). */
  owned?: { x: number; y: number; owner: number }[];
  /** Override structures entirely, e.g. to add campaign-only buildings. */
  extraStructures?: { x: number; y: number; kind: StructureKind; owner: number | null }[];
  /** Skip giving a starting champion to these player indices. */
  noChampion?: number[];
  /** Units placed on free tiles nearest each player's start (campaign). */
  armies?: { owner: number; defIds: string[]; boss?: string }[];
  /** Players who begin holding the Nexus nearest their start, however far. Every player with a champion already gets a nearby one. */
  startWithNexus?: number[];
  theme?: MapTheme;
  /** Fog of war. */
  fog?: boolean;
  /** Neutral jungle camps (Baron, Drake, Herald and small camps). */
  jungle?: boolean;
  /** Honeyfruit, Blast Cones and Scryer's Blooms (default on). */
  plants?: boolean;
  /** Play on this map instead of looking up mapId (random maps). */
  map?: MapDef;
}

function validChampion(id: string | undefined): string | undefined {
  return id && CHAMPIONS.some((c) => c.id === id) ? id : undefined;
}

export function createGame(setup: GameSetup): GameState {
  const map = setup.map ?? MAP_BY_ID[setup.mapId];
  if (!map) throw new Error(`Unknown map ${setup.mapId}`);
  if (setup.players.length < 2 || setup.players.length > map.maxPlayers) throw new Error(`This map supports 2-${map.maxPlayers} players`);
  const parsed = parseMap(map.rows);
  const state: GameState = {
    version: 1,
    mapId: map.id,
    mapName: map.name,
    theme: setup.theme ?? map.theme,
    width: parsed.width,
    height: parsed.height,
    terrain: parsed.terrain,
    structures: parsed.structures.map((s) => ({ ...s, owner: null })),
    players: setup.players.map((p, i) => ({
      id: i,
      name: p.name,
      color: p.color ?? PLAYER_COLORS[i % PLAYER_COLORS.length],
      kind: p.kind,
      aiLevel: p.aiLevel ?? 'normal',
      team: p.team ?? i,
      regions: [...p.regions],
      champion: validChampion(p.champion) ?? defaultChampion(p.regions),
      mana: p.mana ?? STARTING_MANA,
      // The original rules: +25 VP for each player whose turn comes before yours.
      vp: 25 * i,
      allegiance: Object.fromEntries(p.regions.map((r) => [r, 0])),
      alive: true,
    })),
    units: [],
    nextUnitId: 1,
    current: 0,
    round: 1,
    turnLimit: setup.turnLimit ?? map.turnLimit,
    vpTarget: setup.vpTarget ?? map.vpTarget,
    rng: setup.seed ?? randomSeed(),
    objective: setup.objective ?? { kind: 'standard' },
    campaignMissionId: setup.campaignMissionId,
    status: 'playing',
    winners: [],
    winReason: '',
    log: [],
    ...(setup.fog ? { fog: true } : {}),
  };
  for (const e of setup.extraStructures ?? []) {
    state.structures = state.structures.filter((s) => s.x !== e.x || s.y !== e.y);
    state.structures.push({ ...e });
  }
  for (const o of setup.owned ?? []) {
    const s = structureAt(state, o.x, o.y);
    if (s) s.owner = o.owner;
  }
  setup.players.forEach((_, i) => {
    if (setup.noChampion?.includes(i)) return;
    const start = parsed.starts[map.startOrder[i]];
    if (!start) throw new Error(`Map ${map.id} has no start ${map.startOrder[i]}`);
    spawn(state, i, state.players[i].champion, start, false);
  });
  for (const u of setup.units ?? []) {
    const unit = spawn(state, u.owner, u.defId, u, false);
    if (u.boss) unit.boss = true;
  }
  // Every commander begins holding the Nexus beside its starting position.
  const nexusOwners = new Set(setup.startWithNexus ?? []);
  setup.players.forEach((_, i) => {
    if (!setup.noChampion?.includes(i)) nexusOwners.add(i);
  });
  for (const owner of [...nexusOwners].sort((a, b) => a - b)) {
    if (state.structures.some((s) => s.kind === 'nexus' && s.owner === owner)) continue;
    const start = parsed.starts[map.startOrder[owner]];
    if (!start) continue;
    const explicit = setup.startWithNexus?.includes(owner) ?? false;
    const free = state.structures.filter((s) => s.kind === 'nexus' && s.owner === null && (explicit || dist(s, start) <= START_NEXUS_RANGE));
    if (!free.length) continue;
    free.reduce((a, b) => (dist(b, start) < dist(a, start) ? b : a)).owner = owner;
  }
  for (const army of setup.armies ?? []) {
    const start = parsed.starts[map.startOrder[army.owner]];
    const ids = army.boss ? [army.boss, ...army.defIds] : army.defIds;
    ids.forEach((defId, i) => {
      const at = nearestFree(state, start, defId);
      if (!at) throw new Error(`No room for ${defId}`);
      const unit = spawn(state, army.owner, defId, at, false);
      if (army.boss && i === 0) unit.boss = true;
    });
  }
  if (setup.jungle) {
    state.players.push({
      id: state.players.length,
      name: 'The Jungle',
      color: JUNGLE_COLOR,
      kind: 'jungle',
      aiLevel: 'normal',
      team: -1,
      regions: [],
      champion: '',
      mana: 0,
      vp: 0,
      allegiance: {},
      alive: true,
    });
    const starts = setup.players.map((_, i) => parsed.starts[map.startOrder[i]]).filter(Boolean);
    state.camps = planCamps(state, starts);
    for (const c of state.camps) spawnCampUnit(state, c);
  }
  if (setup.plants !== false) state.plants = planPlants(state, setup.players.map((_, i) => parsed.starts[map.startOrder[i]]).filter(Boolean));
  log(state, `The battle for ${map.name} begins!`);
  updateExplored(state);
  beginTurn(state);
  return state;
}

function spawn(state: GameState, owner: number, defId: string, at: Point, acted: boolean): Unit {
  getDef(defId);
  const unit: Unit = { id: state.nextUnitId++, defId, owner, x: at.x, y: at.y, hp: maxHpOf({ defId }), acted, undyingUsed: false };
  state.units.push(unit);
  return unit;
}

/** Closest free tile (no unit, no structure) the unit can stand on, by breadth-first search. */
function nearestFree(state: GameState, from: Point, defId: string): Point | null {
  const def = getDef(defId);
  const seen = new Set<number>([from.y * state.width + from.x]);
  const queue: Point[] = [from];
  while (queue.length) {
    const p = queue.shift()!;
    if (fits(state, def, p.x, p.y) && !footprint({ ...p, defId }).some((q) => structureAt(state, q.x, q.y))) return p;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: p.x + dx, y: p.y + dy };
      const k = n.y * state.width + n.x;
      if (n.x < 0 || n.y < 0 || n.x >= state.width || n.y >= state.height || seen.has(k)) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  return null;
}

/** Income, VP, healing and hazards for the current player. */
function completeCapture(state: GameState, s: Structure, owner: number, events: GameEvent[]): void {
  const prev = s.owner;
  s.owner = owner;
  delete s.capturing;
  events.push({ type: 'capture', x: s.x, y: s.y, owner, prev, kind: s.kind });
  log(state, `${state.players[owner].name} claims a ${s.kind}${prev !== null ? ` from ${state.players[prev].name}` : ''}.`);
}

export function beginTurn(state: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  const p = currentPlayer(state);
  // Regular units that held a structure since last turn finish capturing it.
  for (const s of state.structures) {
    if (!s.capturing) continue;
    const c = captureProgress(state, s);
    if (!c) delete s.capturing;
    else if (c.owner === p.id) {
      if (s.owner !== null && !isEnemy(state, p.id, s.owner)) delete s.capturing;
      else if ((s.capturing.left ?? 1) > 1) {
        s.capturing.left = (s.capturing.left ?? 1) - 1;
        events.push({ type: 'captureStart', x: s.x, y: s.y, owner: p.id, unitId: c.unitId, kind: s.kind });
        log(state, `${p.name} holds the ${s.kind === 'village' ? 'Turret' : s.kind}; it falls next turn.`);
      } else completeCapture(state, s, p.id, events);
    }
  }
  const inc = incomeFor(state, p.id);
  p.mana += inc.mana;
  p.vp += inc.vp;
  for (const u of state.units) {
    if (u.owner !== p.id) continue;
    u.acted = false;
    if (u.ultCd) u.ultCd -= 1;
    if (u.shield) delete u.shield;
    if (u.stunned) {
      delete u.stunned;
      u.acted = true;
      events.push({ type: 'status', unitId: u.id, x: u.x, y: u.y, status: 'skip' });
      log(state, `${getDef(u.defId).name} is stunned and loses the turn.`);
    }
    const def = getDef(u.defId);
    let heal = unitStats(state, u).regen;
    const s = structureAt(state, u.x, u.y);
    if (s && s.owner === p.id) heal += HEAL_ON_STRUCTURE;
    heal = Math.min(heal, maxHpOf(u) - u.hp);
    if (heal > 0) {
      u.hp += heal;
      events.push({ type: 'heal', unitId: u.id, amount: heal, x: u.x, y: u.y });
    }
    if (terrainAt(state, u.x, u.y) === 'sludge' && def.region !== 'zaun' && def.moveType !== 'flying' && u.hp > 1) {
      u.hp -= 1;
      events.push({ type: 'damage', unitId: u.id, amount: 1, x: u.x, y: u.y });
    }
    if (u.poison) {
      u.poison -= 1;
      if (u.hp > 1) {
        u.hp -= 1;
        events.push({ type: 'poison', unitId: u.id, amount: 1, x: u.x, y: u.y });
      }
    }
  }
  // Captured Turrets fire once per turn, after healing.
  turretVolley(state, p.id, events, TURRET_RANGE, TURRET_DAMAGE);
  events.unshift({ type: 'turn', player: p.id, round: state.round });
  updateExplored(state, p.team);
  checkVictory(state, events);
  return events;
}

function fail(error: string): CommandResult {
  return { ok: false, error, events: [] };
}

export function applyCommand(state: GameState, cmd: Command): CommandResult {
  if (state.status !== 'playing') return fail('The game is over.');
  switch (cmd.type) {
    case 'unit':
      return withFog(state, unitCommand(state, cmd));
    case 'summon':
      return withFog(state, summonCommand(state, cmd.at, cmd.defId));
    case 'buy':
      return buyCommand(state, cmd.item);
    case 'endTurn':
      return { ok: true, events: endTurn(state) };
  }
}

function withFog(state: GameState, r: CommandResult): CommandResult {
  if (r.ok) updateExplored(state, currentPlayer(state).team);
  return r;
}

export function buyCommand(state: GameState, itemId: string): CommandResult {
  const p = currentPlayer(state);
  const blocked = buyBlocker(state, p.id, itemId);
  if (blocked) return fail(blocked);
  const it = ITEM_BY_ID[itemId];
  p.mana -= it.cost;
  p.items = [...(p.items ?? []), itemId];
  log(state, `${p.name} buys ${it.name}.`);
  return { ok: true, events: [{ type: 'buy', player: p.id, item: itemId }] };
}

function unitCommand(state: GameState, cmd: Extract<Command, { type: 'unit' }>): CommandResult {
  const unit = unitById(state, cmd.unitId);
  if (!unit) return fail('No such unit.');
  if (unit.owner !== state.current) return fail('Not your unit.');
  if (unit.acted) return fail('That unit has already acted.');
  const def = getDef(unit.defId);
  const route = pathTo(state, unit, cmd.dest);
  if (!route) return fail('Cannot move there.');
  const moved = route.teleport ? 0 : route.path.length - 1;
  const hasMoved = cmd.dest.x !== unit.x || cmd.dest.y !== unit.y;
  const action = cmd.action;

  // Validate the action from the destination before mutating anything.
  if (action.kind === 'attack') {
    const target = unitById(state, action.target);
    if (!target) return fail('No such target.');
    const ghost = { ...unit, x: cmd.dest.x, y: cmd.dest.y };
    if (!attackTargets(state, ghost, cmd.dest, hasMoved).some((t) => t.id === target.id)) return fail('Target is not attackable from there.');
  } else if (action.kind === 'capture') {
    if (!canCaptureAt(state, unit, cmd.dest)) return fail('Nothing to capture there.');
  } else if (action.kind === 'heal') {
    const ghost = { ...unit, x: cmd.dest.x, y: cmd.dest.y };
    if (!healTargets(state, ghost, cmd.dest).some((t) => t.id === action.target)) return fail('Cannot mend that unit.');
  } else if (action.kind === 'demolish') {
    const ghost = { ...unit, x: cmd.dest.x, y: cmd.dest.y };
    if (!demolishTargets(state, ghost, cmd.dest).some((s) => s.x === action.x && s.y === action.y)) return fail('Nothing to demolish there.');
  } else if (action.kind === 'ult') {
    if (!def.ult) return fail('This unit has no ultimate.');
    if (!ultReady(unit)) return fail(`${def.ult.name} is on cooldown.`);
    const ghost = { ...unit, x: cmd.dest.x, y: cmd.dest.y };
    if (ultSelfCast(def.ult)) {
      if (!ultUsefulHere(state, ghost, cmd.dest)) return fail(`${def.ult.name} would not hit anything from there.`);
    } else if (action.target === undefined || !ultTargets(state, ghost, cmd.dest).some((t) => t.id === action.target)) {
      return fail(`${def.ult.name} cannot reach that target.`);
    }
  }

  const events: GameEvent[] = [];
  if (hasMoved) {
    for (const st of state.structures) if (st.capturing?.unitId === unit.id) delete st.capturing;
    unit.x = cmd.dest.x;
    unit.y = cmd.dest.y;
    events.push({ type: 'move', unitId: unit.id, path: route.path });
  }
  unit.acted = true;

  if (action.kind === 'attack') {
    events.push(...resolveAttack(state, unit, unitById(state, action.target)!, moved));
  } else if (action.kind === 'capture') {
    const s = structureAt(state, unit.x, unit.y)!;
    if (capturesInstantly(unit)) {
      completeCapture(state, s, unit.owner, events);
    } else {
      s.capturing = { unitId: unit.id, owner: unit.owner, left: CAPTURE_TURNS };
      events.push({ type: 'captureStart', x: s.x, y: s.y, owner: unit.owner, unitId: unit.id, kind: s.kind });
      log(state, `${def.name} begins capturing a ${s.kind}; it falls in ${CAPTURE_TURNS} turns if they hold.`);
    }
  } else if (action.kind === 'heal') {
    const t = unitById(state, action.target)!;
    events.push({ type: 'attack', unitId: unit.id, targetId: t.id, from: { x: unit.x, y: unit.y }, to: { x: t.x, y: t.y }, mend: true });
    const amount = Math.min(MEND, maxHpOf(t) - t.hp);
    t.hp += amount;
    events.push({ type: 'heal', unitId: t.id, amount, x: t.x, y: t.y });
    log(state, `${def.name} mends ${getDef(t.defId).name}.`);
  } else if (action.kind === 'demolish') {
    const s = structureAt(state, action.x, action.y)!;
    const prev = s.owner;
    s.owner = null;
    events.push({ type: 'demolish', x: s.x, y: s.y, prev, kind: s.kind, unitId: unit.id });
    events.push({ type: 'death', unitId: unit.id, x: unit.x, y: unit.y, defId: unit.defId, owner: unit.owner, by: null, byUnit: null });
    state.units = state.units.filter((u) => u.id !== unit.id);
    log(state, `${state.players[unit.owner].name}'s Rift Herald demolishes ${prev !== null ? `${state.players[prev].name}'s ` : 'a '}${s.kind === 'village' ? 'Turret' : 'Inhibitor'}!`);
  } else if (action.kind === 'ult') {
    const target = action.target === undefined ? undefined : unitById(state, action.target);
    events.push(...resolveUlt(state, unit, target, ultArea(state, unit, unit, target)));
  }
  if (state.units.includes(unit)) usePlant(state, unit, events);
  checkVictory(state, events);
  return { ok: true, events };
}

export function summonCommand(state: GameState, at: Point, defId: string): CommandResult {
  const p = currentPlayer(state);
  const option = summonOptions(state, p.id).find((o) => o.def.id === defId);
  if (!option) return fail('You cannot summon that unit.');
  if (option.locked) return fail(option.locked);
  const def = option.def;
  if (p.mana < def.cost) return fail('Not enough mana.');
  if (!summonTiles(state, p.id, def).some((t) => t.x === at.x && t.y === at.y)) return fail('Units must be summoned on or next to your Nexus.');
  p.mana -= def.cost;
  const unit = spawn(state, p.id, def.id, at, true);
  log(state, `${p.name} summons ${def.name}.`);
  if (def.region !== 'neutral') gainAllegiance(state, p.id, def.region, def.tier);
  return { ok: true, events: [{ type: 'summon', unitId: unit.id }] };
}

/** Summoning the highest unit currently unlocked in a region raises its allegiance and lowers its rivals'. */
export function gainAllegiance(state: GameState, playerId: number, region: PlayableRegionId, tier: number): void {
  const p = state.players[playerId];
  const level = allegianceLevel(p, region);
  if (tier !== level || level >= allegianceCap(p)) return;
  p.allegiance[region] = (p.allegiance[region] ?? 0) + ALLEGIANCE_PER_LEVEL;
  for (const other of p.regions) {
    const pen = rivalPenalty(region, other);
    if (pen > 0) p.allegiance[other] = Math.max(0, (p.allegiance[other] ?? 0) - pen);
  }
  log(state, `${p.name}'s allegiance with ${REGIONS[region].name} rises to ${allegianceLevel(p, region)}.`);
}

export function endTurn(state: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  const n = state.players.length;
  let next = state.current;
  for (let i = 0; i < n; i++) {
    next = (next + 1) % n;
    if (state.players[next].alive && state.players[next].kind !== 'jungle') break;
  }
  if (next <= state.current) {
    state.round += 1;
    if (state.round > state.turnLimit) {
      finishOnTurnLimit(state, events);
      return events;
    }
    if (state.objective.kind === 'survive' && state.round > state.objective.rounds && teamAlive(state, 0)) {
      endGame(state, teamPlayers(state, 0), `Held out for ${state.objective.rounds} rounds.`, events);
      return events;
    }
    jungleRound(state, events);
    plantRound(state, events);
  }
  state.current = next;
  events.push(...beginTurn(state));
  return events;
}

function teamPlayers(state: GameState, team: number): number[] {
  return state.players.filter((p) => p.team === team).map((p) => p.id);
}

function teamAlive(state: GameState, team: number): boolean {
  return state.players.some((p) => p.team === team && p.alive);
}

function endGame(state: GameState, winners: number[], reason: string, events: GameEvent[]): void {
  state.status = 'ended';
  state.winners = winners;
  state.winReason = reason;
  log(state, reason);
  events.push({ type: 'gameOver', winners, reason });
}

function finishOnTurnLimit(state: GameState, events: GameEvent[]): void {
  if (state.objective.kind !== 'standard') {
    endGame(state, state.players.filter((p) => p.team !== 0 && p.alive && p.kind !== 'jungle').map((p) => p.id), 'Time ran out before the objective was met.', events);
    return;
  }
  const alive = state.players.filter((p) => p.alive && p.kind !== 'jungle');
  const best = Math.max(...alive.map((p) => p.vp));
  const winners = alive.filter((p) => p.vp === best).map((p) => p.id);
  endGame(state, winners, `Turn limit reached. ${winners.map((w) => state.players[w].name).join(' & ')} led with ${best} VP.`, events);
}

/** Eliminations plus every victory condition that applies to the current objective. */
export function checkVictory(state: GameState, events: GameEvent[]): void {
  if (state.status !== 'playing') return;
  for (const p of state.players) {
    if (!p.alive || p.kind === 'jungle') continue;
    const hasUnits = state.units.some((u) => u.owner === p.id);
    const hasNexus = state.structures.some((s) => s.kind === 'nexus' && s.owner === p.id);
    if (!hasUnits && !hasNexus) {
      p.alive = false;
      for (const s of state.structures) if (s.owner === p.id) s.owner = null;
      events.push({ type: 'eliminated', player: p.id });
      log(state, `${p.name} has been eliminated.`);
    }
  }
  const teams = new Set(state.players.filter((p) => p.alive && p.kind !== 'jungle').map((p) => p.team));
  if (teams.size <= 1) {
    const team = [...teams][0];
    endGame(state, team === undefined ? [] : teamPlayers(state, team), 'All rivals have been defeated.', events);
    return;
  }
  const obj = state.objective;
  if (obj.kind === 'standard') {
    const winner = state.players.find((p) => p.alive && p.kind !== 'jungle' && p.vp >= state.vpTarget);
    if (winner) endGame(state, [winner.id], `${winner.name} reached ${state.vpTarget} victory points.`, events);
  } else if (obj.kind !== 'survive' && !teamAlive(state, 0)) {
    endGame(state, state.players.filter((p) => p.team !== 0 && p.alive && p.kind !== 'jungle').map((p) => p.id), 'Your forces have fallen.', events);
  } else if (obj.kind === 'defeatBoss') {
    if (!state.units.some((u) => u.boss)) endGame(state, teamPlayers(state, 0), 'The enemy champion has fallen!', events);
  } else if (obj.kind === 'captureAll') {
    const all = state.structures.filter((s) => s.kind === obj.structure);
    if (all.length && all.every((s) => s.owner !== null && state.players[s.owner].team === 0)) {
      endGame(state, teamPlayers(state, 0), `Every ${obj.structure} is under your control.`, events);
    }
  }
  if (obj.kind === 'survive' && !teamAlive(state, 0)) {
    endGame(state, state.players.filter((p) => p.team !== 0 && p.alive && p.kind !== 'jungle').map((p) => p.id), 'Your forces have fallen.', events);
  }
}

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

export function deserialize(json: string): GameState {
  const s = JSON.parse(json) as GameState;
  if (s.version !== 1 || !Array.isArray(s.terrain)) throw new Error('Unrecognised save file.');
  // Saves from before champions: give every summoner a champion and promote their old Warlord.
  for (const p of s.players) {
    if (p.kind !== 'jungle' && (!p.champion || !UNIT_BY_ID[p.champion])) p.champion = defaultChampion(p.regions);
  }
  for (const u of s.units) {
    if (u.defId === 'neutral-warlord') u.defId = s.players[u.owner].champion;
  }
  if (s.units.some((u) => !UNIT_BY_ID[u.defId])) throw new Error('Save refers to unknown units.');
  return s;
}
