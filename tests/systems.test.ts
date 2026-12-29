import { describe, expect, it } from 'vitest';
import { gainXp, resolveAttack } from '../src/core/combat';
import { applyCommand, beginTurn, createGame } from '../src/core/game';
import { jungleReward } from '../src/core/jungle';
import { idx, incomeFor, PILTOVER_BONUS } from '../src/core/queries';
import { rankOf, unitStats } from '../src/core/stats';
import { hasLineOfSight, visibleTiles } from '../src/core/vision';
import type { GameEvent, GameState, PlayableRegionId, Unit } from '../src/core/types';
import { randomMap } from '../src/data/random-map';

function duel(extra: { fog?: boolean; jungle?: boolean } = {}): GameState {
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
    jungleReward(s, drake, 0, events);
    expect(s.players[0].drakes).toBe(1);
    expect(events.some((e) => e.type === 'buff')).toBe(true);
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
