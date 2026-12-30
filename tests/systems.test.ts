import { describe, expect, it } from 'vitest';
import { gainXp, resolveAttack } from '../src/core/combat';
import { applyCommand, beginTurn, createGame } from '../src/core/game';
import { BARON, BARON_BOUNTY, DRAKE_BOUNTY, jungleReward, jungleRound } from '../src/core/jungle';
import { BLAST_DAMAGE, HONEY_HEAL, PLANT_REGROW, plantRound, SCRYER_SHIELD } from '../src/core/plants';
import { ALLEGIANCE_PER_LEVEL, allegianceCap, allegianceLevel, attackTargets, idx, incomeFor, maxHpOf, PILTOVER_BONUS, summonOptions, summonTiles, unitAt } from '../src/core/queries';
import { reachable } from '../src/core/pathfinding';
import { championsFor } from '../src/data/champions';
import { getDef } from '../src/data/units';
import { rankOf, unitStats } from '../src/core/stats';
import { hasLineOfSight, visibleTiles } from '../src/core/vision';
import type { GameEvent, GameState, PlayableRegionId, Unit } from '../src/core/types';
import { randomMap } from '../src/data/random-map';

function duel(extra: { fog?: boolean; jungle?: boolean; plants?: boolean } = {}): GameState {
  return createGame({
    mapId: 'fields-of-valor',
    players: [
      { name: 'Garen', kind: 'human', regions: ['demacia', 'freljord', 'ionia'] },
      { name: 'Darius', kind: 'human', regions: ['noxus', 'zaun', 'shadow'] },
    ],
    seed: 42,
    ...extra,
  });
}

function place(state: GameState, owner: number, defId: string, x: number, y: number): Unit {
  const u: Unit = { id: state.nextUnitId++, defId, owner, x, y, hp: 10, acted: false, undyingUsed: false };
  state.units.push(u);
  return u;
}

function clear(state: GameState): void {
  state.units = [];
  state.terrain = state.terrain.map(() => 'plains');
  state.structures = [];
}

describe('captured turrets', () => {
  it('fire once at an enemy in range at the start of the owner turn', () => {
    const s = duel();
    clear(s);
    s.structures = [{ x: 5, y: 5, kind: 'village', owner: 0 }];
    const foe = place(s, 1, 'noxus-legionnaire', 6, 6);
    const far = place(s, 1, 'noxus-legionnaire', 9, 9);
    s.current = 0;
    const events = beginTurn(s);
    expect(events.filter((e) => e.type === 'turret')).toHaveLength(1);
    expect(foe.hp).toBe(7);
    expect(far.hp).toBe(10);
  });

  it('cannot fire through a mountain', () => {
    const s = duel();
    clear(s);
    s.structures = [{ x: 5, y: 5, kind: 'village', owner: 0 }];
    s.terrain[idx(s, 6, 5)] = 'mountain';
    const foe = place(s, 1, 'noxus-legionnaire', 7, 5);
    s.current = 0;
    beginTurn(s);
    expect(foe.hp).toBe(10);
    expect(hasLineOfSight(s, { x: 5, y: 5 }, { x: 7, y: 5 }, true)).toBe(true);
  });
});

describe('region passives and progression', () => {
  it('Zaun strikes poison the target', () => {
    const s = duel();
    clear(s);
    const z = place(s, 1, 'zaun-chempunk', 3, 3);
    const t = place(s, 0, 'demacia-militia', 4, 3);
    resolveAttack(s, z, t, 0);
    expect(t.poison).toBeGreaterThan(0);
  });

  it('Piltover earns extra gold per owned structure', () => {
    const s = duel();
    clear(s);
    s.structures = [{ x: 1, y: 1, kind: 'village', owner: 0 }, { x: 3, y: 1, kind: 'village', owner: 0 }];
    const base = incomeFor(s, 0).mana;
    s.players[0].regions = ['piltover', 'freljord', 'ionia'];
    expect(incomeFor(s, 0).mana - base).toBe(2 * PILTOVER_BONUS);
  });

  it('units rank up with experience and gain attack', () => {
    const s = duel();
    clear(s);
    const u = place(s, 0, 'demacia-militia', 2, 2);
    const before = unitStats(s, u).attack;
    const events: GameEvent[] = [];
    gainXp(s, u, 3, events);
    expect(rankOf(u)).toBe(1);
    expect(events.some((e) => e.type === 'rankUp')).toBe(true);
    expect(unitStats(s, u).attack).toBeGreaterThan(before);
  });
});

describe('items', () => {
  it('buys an item at the Nexus and applies it to the champion only', () => {
    const s = duel();
    clear(s);
    s.structures = [{ x: 2, y: 2, kind: 'nexus', owner: 0 }];
    const champ = place(s, 0, s.players[0].champion!, 3, 2);
    const grunt = place(s, 0, 'demacia-militia', 4, 2);
    s.players[0].mana = 100;
    const move = unitStats(s, champ).move;
    const gruntMove = unitStats(s, grunt).move;
    expect(applyCommand(s, { type: 'buy', item: 'boots' }).ok).toBe(true);
    expect(s.players[0].items).toEqual(['boots']);
    expect(s.players[0].mana).toBe(80);
    expect(unitStats(s, champ).move).toBe(move + 1);
    expect(unitStats(s, grunt).move).toBe(gruntMove);
  });

  it('refuses to shop far from the Nexus', () => {
    const s = duel();
    clear(s);
    s.structures = [{ x: 2, y: 2, kind: 'nexus', owner: 0 }];
    place(s, 0, s.players[0].champion!, 8, 8);
    s.players[0].mana = 100;
    expect(applyCommand(s, { type: 'buy', item: 'boots' }).ok).toBe(false);
  });
});

describe('jungle', () => {
  it('adds a jungle player whose Drake grants a stacking buff', () => {
    const s = duel({ jungle: true });
    const j = s.players.findIndex((p) => p.kind === 'jungle');
    expect(j).toBeGreaterThan(0);
    const drake = place(s, j, 'neutral-elemental-drake', 1, 1);
    const events: GameEvent[] = [];
    const gold = s.players[0].mana;
    jungleReward(s, drake, 0, events);
    expect(s.players[0].drakes).toBe(1);
    expect(s.players[0].mana).toBe(gold + DRAKE_BOUNTY);
    expect(events.some((e) => e.type === 'buff')).toBe(true);
  });

  it('Baron Nashor is a 40 HP monster covering a 2x2 lair', () => {
    const s = duel({ jungle: true });
    const baron = s.units.find((u) => u.defId === BARON)!;
    expect(baron.hp).toBe(40);
    expect(maxHpOf(baron)).toBe(40);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) expect(unitAt(s, baron.x + dx, baron.y + dy)).toBe(baron);
    // Units can strike it from next to any of its four tiles.
    clear(s);
    s.units = [baron];
    baron.x = 4;
    baron.y = 4;
    const knight = place(s, 0, 'demacia-militia', 6, 5);
    expect(attackTargets(s, knight, knight, false).map((t) => t.id)).toEqual([baron.id]);
    // Nothing can stand on the lair.
    expect(reachable(s, knight).has(idx(s, 5, 5))).toBe(false);
  });

  it('a hurt Baron only heals once no summoner unit is nearby', () => {
    const s = duel({ jungle: true });
    clear(s);
    const j = s.players.findIndex((p) => p.kind === 'jungle');
    const baron = place(s, j, BARON, 4, 4);
    baron.hp = 25;
    const archer = place(s, 0, 'demacia-militia', 7, 5);
    jungleRound(s, []);
    expect(baron.hp).toBe(25);
    archer.x = 9;
    jungleRound(s, []);
    expect(baron.hp).toBe(40);
  });

  it('slaying Baron grants Hand of Baron for the rest of the game, then gold', () => {
    const s = duel({ jungle: true });
    clear(s);
    const j = s.players.findIndex((p) => p.kind === 'jungle');
    const grunt = place(s, 0, 'demacia-militia', 1, 1);
    const base = unitStats(s, grunt);
    jungleReward(s, place(s, j, BARON, 4, 4), 0, []);
    for (let i = 0; i < 12; i++) applyCommand(s, { type: 'endTurn' });
    expect(unitStats(s, grunt).attack).toBeCloseTo(base.attack * 1.2);
    expect(unitStats(s, grunt).defense).toBe(base.defense + 1);
    const gold = s.players[0].mana;
    jungleReward(s, place(s, j, BARON, 4, 4), 0, []);
    expect(s.players[0].mana).toBe(gold + BARON_BOUNTY);
  });

  it('Rift Herald demolishes an adjacent enemy Turret', () => {
    const s = duel();
    clear(s);
    s.structures = [{ x: 5, y: 5, kind: 'village', owner: 1 }];
    const h = place(s, 0, 'neutral-rift-herald', 4, 5);
    s.current = 0;
    const r = applyCommand(s, { type: 'unit', unitId: h.id, dest: { x: 4, y: 5 }, action: { kind: 'demolish', x: 5, y: 5 } });
    expect(r.ok).toBe(true);
    expect(s.structures[0].owner).toBeNull();
    expect(s.units.some((u) => u.id === h.id)).toBe(false);
  });
});

describe('random maps', () => {
  it('connects every start to every structure by land', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const n of [2, 4]) {
        const map = randomMap(seed, n);
        const s = createGame({ mapId: map.id, map, seed, jungle: true, players: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, kind: 'ai' as const, regions: ['demacia', 'noxus', 'ionia'] as PlayableRegionId[] })) });
        const blocked = new Set(['mountain', 'deep', 'water']);
        const champ = s.units.find((u) => u.owner === 0)!;
        const seen = new Set([idx(s, champ.x, champ.y)]);
        const queue = [[champ.x, champ.y]];
        while (queue.length) {
          const [x, y] = queue.pop()!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= s.width || ny >= s.height) continue;
            const i = idx(s, nx, ny);
            if (seen.has(i) || blocked.has(s.terrain[i])) continue;
            seen.add(i);
            queue.push([nx, ny]);
          }
        }
        for (const st of s.structures) expect(seen.has(idx(s, st.x, st.y)), `seed ${seed} n ${n} ${st.kind}@${st.x},${st.y}`).toBe(true);
        expect(s.players.filter((p) => p.kind !== 'jungle').every((p) => s.structures.some((st) => st.kind === 'nexus' && st.owner === p.id))).toBe(true);
      }
    }
  });
});

describe('fog of war', () => {
  it('hides distant tiles when enabled and reveals everything when off', () => {
    const s = duel({ fog: true });
    const vis = visibleTiles(s, s.players[0].team);
    const enemy = s.units.find((u) => u.owner === 1)!;
    expect(vis[idx(s, enemy.x, enemy.y)]).toBe(0);
    const off = duel({ fog: false });
    expect(visibleTiles(off, 0).every((v) => v === 1)).toBe(true);
  });
});

describe('plants', () => {
  const plantGame = () => {
    const s = duel({ fog: true });
    clear(s);
    s.current = 0;
    s.plants = [];
    return s;
  };

  it('are scattered fairly on new maps and can be turned off', () => {
    const s = duel();
    expect(s.plants!.length).toBeGreaterThanOrEqual(3);
    expect(new Set(s.plants!.map((p) => p.kind)).size).toBe(3);
    for (const p of s.plants!) expect(s.structures.some((st) => st.x === p.x && st.y === p.y)).toBe(false);
    expect(duel({ plants: false }).plants).toBeUndefined();
  });

  it('Honeyfruit heals any hurt unit that ends its move on it, then regrows', () => {
    const s = plantGame();
    s.plants = [{ x: 4, y: 3, kind: 'honeyfruit' }];
    const u = place(s, 0, 'demacia-militia', 3, 3);
    u.hp = 5;
    const r = applyCommand(s, { type: 'unit', unitId: u.id, dest: { x: 4, y: 3 }, action: { kind: 'wait' } });
    expect(r.ok).toBe(true);
    expect(r.events.some((e) => e.type === 'plant')).toBe(true);
    expect(u.hp).toBe(5 + HONEY_HEAL);
    expect(s.plants[0].regrow).toBe(s.round + PLANT_REGROW);
    const events: GameEvent[] = [];
    u.x = 0;
    s.round = s.plants[0].regrow!;
    plantRound(s, events);
    expect(s.plants[0].regrow).toBeUndefined();
    expect(events[0]).toMatchObject({ type: 'plantGrow', kind: 'honeyfruit' });
  });

  it('is left alone when it would do nothing', () => {
    const s = plantGame();
    s.plants = [{ x: 4, y: 3, kind: 'honeyfruit' }];
    const u = place(s, 0, 'demacia-militia', 3, 3);
    applyCommand(s, { type: 'unit', unitId: u.id, dest: { x: 4, y: 3 }, action: { kind: 'wait' } });
    expect(s.plants[0].regrow).toBeUndefined();
  });

  it('Blast Cones hurt adjacent enemies and Scryer\'s Bloom shields and reveals', () => {
    const s = plantGame();
    s.plants = [
      { x: 4, y: 3, kind: 'blastcone' },
      { x: 4, y: 8, kind: 'scryer' },
    ];
    const a = place(s, 0, 'demacia-militia', 3, 3);
    const foe = place(s, 1, 'noxus-legionnaire', 5, 3);
    applyCommand(s, { type: 'unit', unitId: a.id, dest: { x: 4, y: 3 }, action: { kind: 'wait' } });
    expect(foe.hp).toBe(10 - BLAST_DAMAGE);
    const b = place(s, 0, 'demacia-militia', 3, 8);
    const far = { x: 4, y: 12 };
    expect(visibleTiles(s, 0)[idx(s, far.x, far.y)]).toBe(0);
    applyCommand(s, { type: 'unit', unitId: b.id, dest: { x: 4, y: 8 }, action: { kind: 'wait' } });
    expect(b.shield).toBe(SCRYER_SHIELD);
    expect(visibleTiles(s, 0)[idx(s, far.x, far.y)]).toBe(1);
  });
});

describe('capturing and second champions', () => {
  it('regular units take three turns to capture; champions take one', () => {
    const s = duel();
    clear(s);
    s.structures = [{ x: 3, y: 3, kind: 'village', owner: null }, { x: 6, y: 6, kind: 'village', owner: null }];
    const militia = place(s, 0, 'demacia-militia', 2, 3);
    const garen = place(s, 0, 'demacia-garen', 5, 6);
    place(s, 1, 'noxus-darius', 9, 0);
    s.current = 0;
    expect(applyCommand(s, { type: 'unit', unitId: militia.id, dest: { x: 3, y: 3 }, action: { kind: 'capture' } }).ok).toBe(true);
    expect(s.structures[0].owner).toBeNull();
    expect(s.structures[0].capturing).toMatchObject({ unitId: militia.id, owner: 0 });
    expect(applyCommand(s, { type: 'unit', unitId: garen.id, dest: { x: 6, y: 6 }, action: { kind: 'capture' } }).ok).toBe(true);
    expect(s.structures[1].owner).toBe(0);
    for (let i = 0; i < 3; i++) {
      applyCommand(s, { type: 'endTurn' });
      expect(s.structures[0].owner).toBeNull();
    }
    const events = applyCommand(s, { type: 'endTurn' }).events;
    expect(s.structures[0].owner).toBe(0);
    expect(s.structures[0].capturing).toBeUndefined();
    expect(events.some((e) => e.type === 'capture' && e.x === 3)).toBe(true);
  });

  it('cancels a capture when the unit leaves', () => {
    const s = duel();
    clear(s);
    s.structures = [{ x: 3, y: 3, kind: 'village', owner: null }];
    const militia = place(s, 0, 'demacia-militia', 3, 3);
    place(s, 1, 'noxus-darius', 9, 0);
    s.current = 0;
    applyCommand(s, { type: 'unit', unitId: militia.id, dest: { x: 3, y: 3 }, action: { kind: 'capture' } });
    militia.acted = false;
    applyCommand(s, { type: 'unit', unitId: militia.id, dest: { x: 4, y: 3 }, action: { kind: 'wait' } });
    applyCommand(s, { type: 'endTurn' });
    applyCommand(s, { type: 'endTurn' });
    expect(s.structures[0].owner).toBeNull();
  });

  it('unlocks the other champion of a region once its ladder is complete', () => {
    const s = createGame({
      mapId: 'fields-of-valor',
      players: [
        { name: 'A', kind: 'human', regions: ['demacia'] },
        { name: 'B', kind: 'human', regions: ['noxus'] },
      ],
      seed: 42,
    });
    const p = s.players[0];
    const other = championsFor(['demacia']).find((d) => d.id !== p.champion)!;
    const opt = () => summonOptions(s, 0).find((o) => o.def.id === other.id)!;
    expect(opt().locked).toBeTruthy();
    p.allegiance.demacia = ALLEGIANCE_PER_LEVEL * allegianceCap(p);
    expect(allegianceLevel(p, 'demacia')).toBe(allegianceCap(p));
    expect(opt().locked).toBeNull();
    p.mana = 1000;
    const nexus = s.structures.find((st) => st.kind === 'nexus' && st.owner === 0)!;
    const at = summonTiles(s, 0, other)[0];
    expect(nexus).toBeTruthy();
    expect(applyCommand(s, { type: 'summon', at, defId: other.id }).ok).toBe(true);
    expect(s.units.filter((u) => u.owner === 0 && getDef(u.defId).archetype === 'commander')).toHaveLength(2);
    expect(opt().locked).toBeTruthy();
  });
});
