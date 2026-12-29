import { describe, expect, it } from 'vitest';
import { aiNextCommand } from '../src/ai/ai';
import { applyCommand, createGame } from '../src/core/game';
import type { AiLevel, PlayableRegionId } from '../src/core/types';
import { MAPS } from '../src/data/maps';
import { MISSIONS } from '../src/data/campaign';
import { PLAYABLE_REGIONS } from '../src/data/regions';

function simulate(mapId: string, players: number, seed: number, level: AiLevel = 'normal', maxCommands = 6000) {
  const regions = (i: number): PlayableRegionId[] => [0, 1, 2].map((k) => PLAYABLE_REGIONS[(i * 3 + k) % PLAYABLE_REGIONS.length]);
  const state = createGame({
    mapId,
    players: Array.from({ length: players }, (_, i) => ({ name: `AI ${i + 1}`, kind: 'ai' as const, aiLevel: level, regions: regions(i) })),
    seed,
  });
  let commands = 0;
  let summons = 0;
  let attacks = 0;
  while (state.status === 'playing' && commands < maxCommands) {
    const cmd = aiNextCommand(state, state.current);
    const res = applyCommand(state, cmd);
    if (!res.ok) throw new Error(`AI issued an invalid command ${JSON.stringify(cmd)}: ${res.error}`);
    if (cmd.type === 'summon') summons++;
    if (cmd.type === 'unit' && cmd.action.kind === 'attack') attacks++;
    commands++;
  }
  return { state, commands, summons, attacks };
}

describe('AI', () => {
  for (const m of MAPS) {
    it(`plays a full valid game on ${m.name}`, () => {
      const { state, summons, attacks } = simulate(m.id, Math.min(4, m.maxPlayers), 7);
      expect(state.status).toBe('ended');
      expect(summons).toBeGreaterThan(5);
      expect(attacks).toBeGreaterThan(5);
      expect(state.structures.some((s) => s.owner !== null)).toBe(true);
    }, 120_000);
  }

  it('handles eight players and easy/hard difficulties', () => {
    expect(simulate('battle-for-runeterra', 8, 3, 'easy', 20000).state.status).toBe('ended');
    expect(simulate('sun-disc-ruins', 2, 9, 'hard').state.status).toBe('ended');
  }, 240_000);

  it('grows allegiance up the tiers over a game', () => {
    const { state } = simulate('frozen-frontier', 2, 11);
    const best = Math.max(...state.players.flatMap((p) => Object.values(p.allegiance)));
    expect(best).toBeGreaterThanOrEqual(6);
  }, 120_000);

  for (const mission of MISSIONS) {
    it(`can play campaign mission "${mission.title}" to an ending`, () => {
      const state = createGame({
        ...mission.setup,
        players: mission.setup.players.map((p) => ({ ...p, kind: 'ai' as const })),
        seed: 5,
        campaignMissionId: mission.id,
      });
      if (mission.setup.objective?.kind === 'defeatBoss') expect(state.units.filter((u) => u.boss)).toHaveLength(1);
      let n = 0;
      while (state.status === 'playing' && n++ < 20000) {
        const cmd = aiNextCommand(state, state.current);
        const res = applyCommand(state, cmd);
        if (!res.ok) throw new Error(`${JSON.stringify(cmd)}: ${res.error}`);
      }
      expect(state.status).toBe('ended');
    }, 120_000);
  }
});
