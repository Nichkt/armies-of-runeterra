import { describe, expect, it } from 'vitest';
import { distanceField } from '../src/core/pathfinding';
import { createGame } from '../src/core/game';
import { MAPS, parseMap } from '../src/data/maps';
import { PLAYABLE_REGIONS, REGIONS } from '../src/data/regions';
import { ALL_UNITS, REGION_UNITS } from '../src/data/units';

describe('unit data', () => {
  it('gives every playable region exactly tiers 1..11', () => {
    for (const r of PLAYABLE_REGIONS) {
      expect(REGION_UNITS[r].map((u) => u.tier)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    }
    expect(REGION_UNITS.neutral).toHaveLength(8);
    expect(Object.keys(REGIONS)).toHaveLength(12);
  });

  it('has unique ids and sane stats', () => {
    const ids = new Set(ALL_UNITS.map((u) => u.id));
    expect(ids.size).toBe(ALL_UNITS.length);
    for (const u of ALL_UNITS) {
      expect(u.attack).toBeGreaterThan(0);
      expect(u.cost).toBeGreaterThan(0);
      expect(u.minRange).toBeLessThanOrEqual(u.maxRange);
      expect(u.lore.length).toBeGreaterThan(10);
    }
  });

  it('makes Baron Nashor the strongest unit', () => {
    const baron = ALL_UNITS.find((u) => u.name === 'Baron Nashor')!;
    for (const u of ALL_UNITS) if (u !== baron) expect(u.attack).toBeLessThanOrEqual(baron.attack);
  });
});

describe('maps', () => {
  for (const m of MAPS) {
    it(`${m.name}: every start has a nearby Nexus and can walk to every land structure`, () => {
      const parsed = parseMap(m.rows);
      const state = createGame({
        mapId: m.id,
        players: Array.from({ length: m.maxPlayers }, (_, i) => ({ name: `P${i}`, kind: 'ai' as const, regions: ['demacia' as const] })),
        seed: 1,
      });
      for (let i = 1; i <= m.maxPlayers; i++) {
        const start = parsed.starts[i];
        expect(start, `start ${i}`).toBeDefined();
        const field = distanceField(state, start, 'foot');
        const nexusDist = Math.min(...state.structures.filter((s) => s.kind === 'nexus').map((s) => field[s.y * state.width + s.x]));
        expect(nexusDist).toBeLessThanOrEqual(4);
        for (const s of state.structures) expect(field[s.y * state.width + s.x], `${s.kind} at ${s.x},${s.y}`).toBeLessThan(Infinity);
      }
    });
  }
});
