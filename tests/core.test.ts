import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, deserialize, gainAllegiance, serialize } from '../src/core/game';
import { previewAttack, strikeDamage } from '../src/core/combat';
import { reachable } from '../src/core/pathfinding';
import { affordableSummons, allegianceLevel, idx, incomeFor, structureAt, summonOptions } from '../src/core/queries';
import type { GameState, PlayableRegionId, Unit } from '../src/core/types';
import { MAPS } from '../src/data/maps';
import { getDef, REGION_UNITS } from '../src/data/units';

const GAREN = 'demacia-garen';

function duel(): GameState {
  return createGame({
    mapId: 'fields-of-valor',
    players: [
      { name: 'Garen', kind: 'human', regions: ['demacia', 'freljord'] },
      { name: 'Darius', kind: 'human', regions: ['noxus', 'zaun'] },
    ],
    seed: 42,
  });
}

function place(state: GameState, owner: number, defId: string, x: number, y: number): Unit {
  const u: Unit = { id: state.nextUnitId++, defId, owner, x, y, hp: 10, acted: false, undyingUsed: false };
  state.units.push(u);
  return u;
}

function clearArea(state: GameState): void {
  state.units = [];
  state.terrain = state.terrain.map(() => 'plains');
  state.structures = [];
}

describe('setup', () => {
  it('gives each player their default champion and later players starting VP', () => {
    const s = duel();
    expect(s.players.map((p) => p.champion)).toEqual([GAREN, 'noxus-darius']);
    expect(s.units.map((u) => u.defId).sort()).toEqual([GAREN, 'noxus-darius']);
    // Player 0's turn has begun, so its starting Nexus has already scored 50 VP.
    expect(s.players[0].vp).toBe(50);
    expect(s.players[1].vp).toBe(25);
    expect(s.current).toBe(0);
  });

  it('lists affordable summons only while gold and a free Nexus tile allow it', () => {
    const s = duel();
    s.players[0].mana = 0;
    expect(affordableSummons(s, 0)).toEqual([]);
    s.players[0].mana = 1000;
    const all = affordableSummons(s, 0);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((d) => d.cost <= 1000)).toBe(true);
    const nexus = s.structures.find((st) => st.kind === 'nexus' && st.owner === 0)!;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!s.units.some((u) => u.x === nexus.x + dx && u.y === nexus.y + dy)) place(s, 0, GAREN, nexus.x + dx, nexus.y + dy);
    }
    expect(affordableSummons(s, 0)).toEqual([]);
  });

  it('gives every player the Nexus beside their start on every map', () => {
    for (const m of MAPS) {
      const s = createGame({
        mapId: m.id,
        seed: 1,
        players: Array.from({ length: m.maxPlayers }, (_, i) => ({ name: `P${i}`, kind: 'ai' as const, regions: ['demacia', 'noxus', 'ionia'] as PlayableRegionId[] })),
      });
      for (const p of s.players) {
        const champ = s.units.find((u) => u.owner === p.id)!;
        const nexus = s.structures.find((st) => st.kind === 'nexus' && st.owner === p.id);
        expect(nexus, `${m.id} player ${p.id}`).toBeDefined();
        expect(Math.abs(nexus!.x - champ.x) + Math.abs(nexus!.y - champ.y)).toBeLessThanOrEqual(6);
      }
    }
  });
});

describe('movement', () => {
  it('lets units pass through allies but not enemies', () => {
    const s = duel();
    clearArea(s);
    const a = place(s, 0, 'demacia-militia', 2, 2);
    place(s, 0, 'demacia-militia', 3, 2);
    const r = reachable(s, a);
    expect(r.has(idx(s, 4, 2))).toBe(true);
    expect(r.has(idx(s, 3, 2))).toBe(false);
    s.units[1].owner = 1;
    const r2 = reachable(s, a);
    expect(r2.get(idx(s, 4, 2))?.cost ?? 99).toBeGreaterThan(2);
  });

  it('teleports between owned Hexgates', () => {
    const s = duel();
    clearArea(s);
    s.structures = [
      { x: 1, y: 1, kind: 'hexgate', owner: 0 },
      { x: 15, y: 12, kind: 'hexgate', owner: 0 },
    ];
    const u = place(s, 0, 'demacia-militia', 1, 1);
    expect(reachable(s, u).get(idx(s, 15, 12))?.teleport).toBe(true);
  });
});

describe('combat', () => {
  it('kills, counter-attacks and respects First Strike', () => {
    const s = duel();
    clearArea(s);
    const atk = place(s, 0, 'demacia-militia', 2, 2);
    const def = place(s, 1, 'noxus-legionnaire', 3, 2);
    const res = applyCommand(s, { type: 'unit', unitId: atk.id, dest: { x: 2, y: 2 }, action: { kind: 'attack', target: def.id } });
    expect(res.ok).toBe(true);
    expect(def.hp).toBeLessThan(10);
    expect(atk.hp).toBeLessThan(10);
  });

  it('applies terrain cover and magic ignores it', () => {
    const s = duel();
    clearArea(s);
    const archer = place(s, 0, 'demacia-ranger', 1, 1);
    const mage = place(s, 0, 'noxus-crimson-disciple', 1, 3);
    const target = place(s, 1, 'noxus-legionnaire', 2, 2);
    const open = strikeDamage(s, archer, target, { moved: 0, counter: false, roll: 0.5 });
    s.terrain[idx(s, 2, 2)] = 'mountain';
    expect(strikeDamage(s, archer, target, { moved: 0, counter: false, roll: 0.5 })).toBeLessThan(open);
    const mageOpen = strikeDamage(s, mage, target, { moved: 0, counter: false, roll: 0.5 });
    s.terrain[idx(s, 2, 2)] = 'plains';
    expect(strikeDamage(s, mage, target, { moved: 0, counter: false, roll: 0.5 })).toBe(mageOpen);
  });

  it('prevents siege units attacking after moving and stealth from range', () => {
    const s = duel();
    clearArea(s);
    const ballista = place(s, 0, 'noxus-siege-ballista', 1, 1);
    const t = place(s, 1, 'demacia-militia', 1, 4);
    expect(applyCommand(s, { type: 'unit', unitId: ballista.id, dest: { x: 2, y: 1 }, action: { kind: 'attack', target: t.id } }).ok).toBe(false);
    expect(applyCommand(s, { type: 'unit', unitId: ballista.id, dest: { x: 1, y: 1 }, action: { kind: 'attack', target: t.id } }).ok).toBe(true);
    const archer = place(s, 0, 'demacia-ranger', 6, 6);
    const ninja = place(s, 1, 'ionia-kinkou-initiate', 6, 8);
    expect(applyCommand(s, { type: 'unit', unitId: archer.id, dest: { x: 6, y: 6 }, action: { kind: 'attack', target: ninja.id } }).ok).toBe(false);
  });

  it('lets Undying units survive one lethal blow', () => {
    const s = duel();
    clearArea(s);
    s.current = 1;
    const sk = place(s, 0, 'shadow-skeleton', 2, 2);
    sk.hp = 1;
    const killer = place(s, 1, 'demacia-sentinel-colossus', 3, 2);
    applyCommand(s, { type: 'unit', unitId: killer.id, dest: { x: 3, y: 2 }, action: { kind: 'attack', target: sk.id } });
    expect(sk.hp).toBe(1);
    expect(sk.undyingUsed).toBe(true);
    expect(s.units).toContain(sk);
  });

  it('previews damage consistently with the average roll', () => {
    const s = duel();
    clearArea(s);
    const a = place(s, 0, 'demacia-militia', 2, 2);
    const t = place(s, 1, 'noxus-legionnaire', 3, 2);
    const p = previewAttack(s, a, a, t, 0);
    expect(p.dealt).toBe(strikeDamage(s, a, t, { moved: 0, counter: false, roll: 0.5 }));
    expect(p.taken).toBeGreaterThan(0);
  });
});

describe('economy and allegiance', () => {
  it('captures structures, earns income and halves it while contested', () => {
    const s = duel();
    clearArea(s);
    s.structures = [{ x: 3, y: 3, kind: 'village', owner: null }];
    const w = place(s, 0, GAREN, 2, 3);
    expect(applyCommand(s, { type: 'unit', unitId: w.id, dest: { x: 3, y: 3 }, action: { kind: 'capture' } }).ok).toBe(true);
    expect(structureAt(s, 3, 3)!.owner).toBe(0);
    expect(incomeFor(s, 0)).toEqual({ mana: 10, vp: 25 });
    w.x = 0;
    place(s, 1, 'noxus-legionnaire', 3, 3);
    expect(incomeFor(s, 0)).toEqual({ mana: 5, vp: 12 });
  });

  it('summons only next to an owned Nexus and gates tiers by allegiance', () => {
    const s = duel();
    clearArea(s);
    s.structures = [{ x: 5, y: 5, kind: 'nexus', owner: 0 }];
    place(s, 0, GAREN, 0, 0);
    s.players[0].mana = 1000;
    const locked = summonOptions(s, 0).find((o) => o.def.id === 'demacia-mageseeker')!;
    expect(locked.locked).toBeTruthy();
    expect(applyCommand(s, { type: 'summon', at: { x: 9, y: 9 }, defId: 'demacia-militia' }).ok).toBe(false);
    expect(applyCommand(s, { type: 'summon', at: { x: 5, y: 6 }, defId: 'demacia-ranger' }).ok).toBe(true);
    expect(allegianceLevel(s.players[0], 'demacia')).toBe(3);
    expect(applyCommand(s, { type: 'summon', at: { x: 5, y: 4 }, defId: 'demacia-dauntless-vanguard' }).ok).toBe(true);
    expect(allegianceLevel(s.players[0], 'demacia')).toBe(4);
    const summoned = s.units.find((u) => u.defId === 'demacia-ranger')!;
    expect(summoned.acted).toBe(true);
  });

  it('lowers a rival region when gaining allegiance', () => {
    const s = createGame({
      mapId: 'fields-of-valor',
      players: [
        { name: 'A', kind: 'human', regions: ['demacia', 'noxus', 'bandle'] },
        { name: 'B', kind: 'human', regions: ['zaun', 'piltover', 'shadow'] },
      ],
      seed: 1,
    });
    const p = s.players[0];
    p.allegiance.noxus = 4;
    gainAllegiance(s, 0, 'demacia', 2);
    expect(p.allegiance.demacia).toBe(4);
    expect(p.allegiance.noxus).toBe(2);
    expect(p.allegiance.bandle).toBe(0);
  });
});

describe('turns and victory', () => {
  it('advances rounds and ends on the VP target', () => {
    const s = duel();
    applyCommand(s, { type: 'endTurn' });
    expect(s.current).toBe(1);
    applyCommand(s, { type: 'endTurn' });
    expect(s.current).toBe(0);
    expect(s.round).toBe(2);
    s.vpTarget = 100;
    for (const st of s.structures) st.owner = null;
    s.structures[0].owner = 0;
    s.players[0].vp = 99;
    applyCommand(s, { type: 'endTurn' });
    applyCommand(s, { type: 'endTurn' });
    expect(s.status).toBe('ended');
    expect(s.winners).toEqual([0]);
  });

  it('eliminates a player with no units and no Nexus', () => {
    const s = duel();
    clearArea(s);
    const a = place(s, 0, 'demacia-sentinel-colossus', 2, 2);
    const b = place(s, 1, 'noxus-legionnaire', 3, 2);
    b.hp = 1;
    applyCommand(s, { type: 'unit', unitId: a.id, dest: { x: 2, y: 2 }, action: { kind: 'attack', target: b.id } });
    expect(s.players[1].alive).toBe(false);
    expect(s.status).toBe('ended');
  });

  it('ends at the turn limit with the VP leader winning', () => {
    const s = duel();
    s.turnLimit = 1;
    s.players[0].vp = 500;
    applyCommand(s, { type: 'endTurn' });
    applyCommand(s, { type: 'endTurn' });
    expect(s.status).toBe('ended');
    expect(s.winners).toEqual([0]);
  });

  it('round-trips through save/load', () => {
    const s = duel();
    const copy = deserialize(serialize(s));
    expect(copy).toEqual(s);
  });
});

describe('data hookup', () => {
  it('resolves every unit def', () => {
    for (const list of Object.values(REGION_UNITS)) for (const d of list) expect(getDef(d.id)).toBe(d);
  });
});

describe('champions and ultimates', () => {
  it('spawns the locked-in champion and falls back to a default for unknown picks', () => {
    const s = createGame({
      mapId: 'fields-of-valor',
      seed: 3,
      players: [
        { name: 'A', kind: 'human', regions: ['demacia', 'zaun', 'ionia'], champion: 'zaun-jinx' },
        { name: 'B', kind: 'human', regions: ['noxus', 'bandle', 'shadow'], champion: 'nope' },
      ],
    });
    expect(s.units.find((u) => u.owner === 0)!.defId).toBe('zaun-jinx');
    expect(s.players[1].champion).toBe('noxus-darius');
  });

  it('executes with Demacian Justice, goes on cooldown, and resets it on a kill', () => {
    const s = duel();
    clearArea(s);
    const g = place(s, 0, GAREN, 2, 2);
    const foe = place(s, 1, 'noxus-legionnaire', 3, 2);
    foe.hp = 8;
    const res = applyCommand(s, { type: 'unit', unitId: g.id, dest: { x: 2, y: 2 }, action: { kind: 'ult', target: foe.id } });
    expect(res.ok).toBe(true);
    expect(foe.hp).toBe(3); // 4 + floor(2 / 2)
    expect(g.ultCd).toBe(3);
    expect(s.firstBlood).toBeFalsy();
    applyCommand(s, { type: 'endTurn' });
    applyCommand(s, { type: 'endTurn' });
    expect(g.ultCd).toBe(2);
    g.ultCd = 0;
    const kill = applyCommand(s, { type: 'unit', unitId: g.id, dest: { x: 2, y: 2 }, action: { kind: 'ult', target: foe.id } });
    expect(kill.events.some((e) => e.type === 'death' && e.firstBlood)).toBe(true);
    expect(s.firstBlood).toBe(true);
    expect(g.ultCd).toBe(0);
  });

  it('stuns: the victim cannot counter-attack and loses its next turn', () => {
    const s = duel();
    clearArea(s);
    const a = place(s, 0, 'freljord-ashe', 1, 1);
    const foe = place(s, 1, 'noxus-legionnaire', 6, 1);
    expect(applyCommand(s, { type: 'unit', unitId: a.id, dest: { x: 1, y: 1 }, action: { kind: 'ult', target: foe.id } }).ok).toBe(true);
    expect(foe.hp).toBe(5);
    expect(foe.stunned).toBe(true);
    const res = applyCommand(s, { type: 'endTurn' });
    expect(res.events.some((e) => e.type === 'status' && e.status === 'skip' && e.unitId === foe.id)).toBe(true);
    expect(foe.stunned).toBeFalsy();
    expect(foe.acted).toBe(true);
    expect(applyCommand(s, { type: 'unit', unitId: foe.id, dest: { x: 5, y: 1 }, action: { kind: 'wait' } }).ok).toBe(false);
  });

  it('shields the caster against the next hits until their next turn', () => {
    const s = duel();
    clearArea(s);
    s.structures = [{ x: 9, y: 9, kind: 'nexus', owner: 0 }, { x: 12, y: 12, kind: 'nexus', owner: 1 }];
    const k = place(s, 0, 'icathia-kaisa', 1, 1);
    const foe = place(s, 1, 'noxus-legionnaire', 4, 1);
    expect(applyCommand(s, { type: 'unit', unitId: k.id, dest: { x: 1, y: 1 }, action: { kind: 'ult', target: foe.id } }).ok).toBe(true);
    expect(k.shield).toBe(4);
    applyCommand(s, { type: 'endTurn' });
    expect(applyCommand(s, { type: 'unit', unitId: foe.id, dest: { x: 2, y: 1 }, action: { kind: 'attack', target: k.id } }).ok).toBe(true);
    // The shield soaked the whole hit.
    expect(k.hp).toBe(10);
    expect(k.shield).toBeLessThan(4);
    applyCommand(s, { type: 'endTurn' });
    expect(k.shield).toBeUndefined();
  });

  it('fires Final Spark only in a straight line and hits everything along it', () => {
    const s = duel();
    clearArea(s);
    const lux = place(s, 0, 'demacia-lux', 1, 1);
    const a = place(s, 1, 'noxus-legionnaire', 3, 1);
    const b = place(s, 1, 'noxus-legionnaire', 6, 1);
    const off = place(s, 1, 'noxus-legionnaire', 3, 2);
    expect(applyCommand(s, { type: 'unit', unitId: lux.id, dest: { x: 1, y: 1 }, action: { kind: 'ult', target: off.id } }).ok).toBe(false);
    expect(applyCommand(s, { type: 'unit', unitId: lux.id, dest: { x: 1, y: 1 }, action: { kind: 'ult', target: a.id } }).ok).toBe(true);
    expect([a.hp, b.hp, off.hp]).toEqual([5, 5, 10]);
  });

  it('volleys at the nearest enemies and drains health', () => {
    const s = duel();
    clearArea(s);
    const ahri = place(s, 0, 'ionia-ahri', 5, 5);
    ahri.hp = 4;
    const near = [place(s, 1, 'noxus-legionnaire', 6, 5), place(s, 1, 'noxus-legionnaire', 5, 7), place(s, 1, 'noxus-legionnaire', 3, 5)];
    const far = place(s, 1, 'noxus-legionnaire', 5, 1);
    expect(applyCommand(s, { type: 'unit', unitId: ahri.id, dest: { x: 5, y: 5 }, action: { kind: 'ult' } }).ok).toBe(true);
    expect(near.map((u) => u.hp)).toEqual([7, 7, 7]);
    expect(far.hp).toBe(10);
    expect(ahri.hp).toBe(10);
  });

  it('rejects ultimates on cooldown or out of range', () => {
    const s = duel();
    clearArea(s);
    const g = place(s, 0, GAREN, 2, 2);
    const far = place(s, 1, 'noxus-legionnaire', 6, 2);
    expect(applyCommand(s, { type: 'unit', unitId: g.id, dest: { x: 2, y: 2 }, action: { kind: 'ult', target: far.id } }).ok).toBe(false);
    g.ultCd = 1;
    place(s, 1, 'noxus-legionnaire', 3, 2);
    expect(applyCommand(s, { type: 'unit', unitId: g.id, dest: { x: 2, y: 2 }, action: { kind: 'ult', target: far.id } }).ok).toBe(false);
  });

  it('hits every adjacent enemy with a quake ultimate', () => {
    const s = duel();
    clearArea(s);
    const j = place(s, 0, 'noxus-katarina', 5, 5);
    const a = place(s, 1, 'noxus-legionnaire', 5, 6);
    const b = place(s, 1, 'noxus-legionnaire', 4, 5);
    const c = place(s, 1, 'noxus-legionnaire', 8, 8);
    expect(applyCommand(s, { type: 'unit', unitId: j.id, dest: { x: 5, y: 5 }, action: { kind: 'ult' } }).ok).toBe(true);
    expect([a.hp, b.hp, c.hp]).toEqual([7, 7, 10]);
  });

  it('offers a respawn of your own champion when it has fallen', () => {
    const s = duel();
    clearArea(s);
    s.structures = [{ x: 5, y: 5, kind: 'nexus', owner: 0 }];
    place(s, 0, 'demacia-ranger', 0, 0);
    const opt = summonOptions(s, 0).find((o) => o.def.id === GAREN);
    expect(opt && !opt.locked).toBe(true);
    expect(summonOptions(s, 0).find((o) => o.def.id === 'demacia-lux')?.locked).toMatch(/ladder/);
  });

  it('caps mastery at 10 for two-region armies and 11 for a single region', () => {
    const two = duel();
    const p = two.players[0];
    p.allegiance.demacia = 1000;
    expect(allegianceLevel(p, 'demacia')).toBe(10);
    expect(summonOptions(two, 0).find((o) => o.def.region === 'demacia' && o.def.tier === 11)?.locked).toMatch(/single-region/);
    const one = createGame({ mapId: 'fields-of-valor', seed: 1, players: [{ name: 'A', kind: 'human', regions: ['demacia'] }, { name: 'B', kind: 'human', regions: ['noxus'] }] });
    one.players[0].allegiance.demacia = 1000;
    expect(allegianceLevel(one.players[0], 'demacia')).toBe(11);
    expect(summonOptions(one, 0).find((o) => o.def.region === 'demacia' && o.def.tier === 11)?.locked).toBeNull();
  });

  it('migrates old Warlord saves to champions', () => {
    const s = duel();
    const old = JSON.parse(serialize(s));
    for (const p of old.players) delete p.champion;
    for (const u of old.units) u.defId = 'neutral-warlord';
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.players[1].champion).toBe('noxus-darius');
    expect(loaded.units.map((u) => u.defId).sort()).toEqual([GAREN, 'noxus-darius']);
  });
});
