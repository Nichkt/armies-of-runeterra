import type { MoveType, TerrainId } from '../core/types';

export interface TerrainDef {
  id: TerrainId;
  name: string;
  /** Defense stars; each star adds 2 to effective defense for non-flying units. */
  defense: number;
  cost: Record<MoveType, number>;
  description: string;
}

const X = Infinity;

function t(
  id: TerrainId,
  name: string,
  defense: number,
  costs: [number, number, number, number, number],
  description: string,
): TerrainDef {
  const [foot, mounted, amphibious, burrow, flying] = costs;
  return { id, name, defense, cost: { foot, mounted, amphibious, burrow, flying }, description };
}

//                                        foot mnt amph burrow fly
export const TERRAIN: Record<TerrainId, TerrainDef> = {
  plains: t('plains', 'Plains', 0, [1, 1, 1, 1, 1], 'Open ground. No cover.'),
  road: t('road', 'Road', 0, [1, 1, 1, 1, 1], 'Fast travel for everyone.'),
  bridge: t('bridge', 'Bridge', 0, [1, 1, 1, 1, 1], 'The only dry way across the water.'),
  forest: t('forest', 'Forest', 2, [2, 3, 2, 2, 1], 'Dense trees give good cover.'),
  hills: t('hills', 'Hills', 2, [2, 3, 2, 1, 1], 'High ground. Slow to climb.'),
  mountain: t('mountain', 'Mountain', 3, [3, X, X, 2, 1], 'Impassable to riders. Excellent cover.'),
  water: t('water', 'Shallows', 0, [X, X, 1, X, 1], 'Only amphibious and flying units may enter.'),
  deep: t('deep', 'Deep Sea', 0, [X, X, 2, X, 1], 'Open ocean. Amphibious units struggle here.'),
  sand: t('sand', 'Sand', 0, [2, 2, 2, 1, 1], 'Shifting dunes slow walkers. Burrowers love it.'),
  ice: t('ice', 'Ice', 0, [2, 2, 2, 2, 1], 'Slippery frozen ground.'),
  mist: t('mist', 'Black Mist', 1, [1, 1, 1, 1, 1], 'The Harrowing lingers. Shadow Isles units gain +1 more cover here.'),
  sludge: t('sludge', 'Chem Sludge', 0, [2, 3, 1, 2, 1], 'Toxic runoff. Non-Zaunite ground units lose 1 HP per turn here.'),
};

export function moveCost(terrain: TerrainId, moveType: MoveType): number {
  return TERRAIN[terrain].cost[moveType];
}
