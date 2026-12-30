import type { Ability, Archetype, MoveType, RegionId, Shape, Ultimate, UnitDef } from '../core/types';

interface Profile {
  atk: [number, number];
  def: [number, number];
  move: number;
  range: [number, number];
  moveType: MoveType;
  shape: Shape;
  costMul: number;
  abilities: Ability[];
}

const PROFILES: Record<Archetype, Profile> = {
  commander: { atk: [6, 0], def: [4, 0], move: 4, range: [1, 1], moveType: 'foot', shape: 'commander', costMul: 1, abilities: ['capture'] },
  infantry: { atk: [5, 0.9], def: [2, 0.55], move: 4, range: [1, 1], moveType: 'foot', shape: 'soldier', costMul: 1, abilities: [] },
  scout: { atk: [3.5, 0.75], def: [1, 0.4], move: 6, range: [1, 1], moveType: 'foot', shape: 'soldier', costMul: 0.85, abilities: [] },
  archer: { atk: [4, 0.8], def: [1, 0.4], move: 4, range: [1, 2], moveType: 'foot', shape: 'archer', costMul: 1, abilities: [] },
  mage: { atk: [5, 1], def: [1, 0.35], move: 4, range: [1, 2], moveType: 'foot', shape: 'mage', costMul: 1.1, abilities: ['magic'] },
  support: { atk: [3, 0.5], def: [1.5, 0.45], move: 4, range: [1, 1], moveType: 'foot', shape: 'mage', costMul: 1, abilities: ['heal'] },
  cavalry: { atk: [5.5, 1], def: [2, 0.5], move: 6, range: [1, 1], moveType: 'mounted', shape: 'rider', costMul: 1.15, abilities: ['charge'] },
  tank: { atk: [4, 0.75], def: [3.5, 0.75], move: 3, range: [1, 1], moveType: 'foot', shape: 'golem', costMul: 1.1, abilities: [] },
  beast: { atk: [5, 0.95], def: [1.5, 0.5], move: 5, range: [1, 1], moveType: 'foot', shape: 'beast', costMul: 1, abilities: [] },
  flyer: { atk: [4.5, 0.85], def: [1.5, 0.45], move: 6, range: [1, 1], moveType: 'flying', shape: 'bird', costMul: 1.2, abilities: ['flying'] },
  siege: { atk: [6, 1.1], def: [1, 0.35], move: 3, range: [2, 4], moveType: 'foot', shape: 'cannon', costMul: 1.15, abilities: ['siege', 'pierce'] },
  monster: { atk: [6, 1], def: [3, 0.7], move: 4, range: [1, 1], moveType: 'foot', shape: 'beast', costMul: 1.2, abilities: [] },
  titan: { atk: [7, 1], def: [4, 0.75], move: 4, range: [1, 1], moveType: 'foot', shape: 'colossus', costMul: 1.3, abilities: [] },
};

export interface Opts {
  abilities?: Ability[];
  shape?: Shape;
  moveType?: MoveType;
  move?: number;
  atk?: number;
  def?: number;
  range?: [number, number];
  statTier?: number;
  cost?: number;
  title?: string;
  ult?: Ultimate;
  /** Tiles per side (2 = a 2x2 monster). */
  size?: number;
  /** Maximum HP (default 10). */
  hp?: number;
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function round5(n: number): number {
  return Math.max(5, Math.round(n / 5) * 5);
}

export function makeUnit(region: RegionId, tier: number, name: string, archetype: Archetype, lore: string, o: Opts = {}): UnitDef {
  const p = PROFILES[archetype];
  const st = o.statTier ?? tier;
  const k = Math.max(0, st - 1);
  const moveType = o.moveType ?? (o.abilities?.includes('flying') ? 'flying' : p.moveType);
  const abilities = Array.from(new Set([...p.abilities, ...(o.abilities ?? []), ...(moveType === 'flying' ? (['flying'] as Ability[]) : [])]));
  return {
    id: `${region}-${slug(name)}`,
    name,
    region,
    tier,
    archetype,
    cost: o.cost ?? round5((6 + 4 * st + 0.8 * st * st) * p.costMul),
    attack: Math.max(1, Math.round(p.atk[0] + p.atk[1] * k + (o.atk ?? 0))),
    defense: Math.max(0, Math.round(p.def[0] + p.def[1] * k + (o.def ?? 0))),
    move: p.move + (o.move ?? 0),
    minRange: (o.range ?? p.range)[0],
    maxRange: (o.range ?? p.range)[1],
    moveType,
    abilities,
    shape: o.shape ?? p.shape,
    lore,
    ...(o.title ? { title: o.title } : {}),
    ...(o.ult ? { ult: o.ult } : {}),
    ...(o.size ? { size: o.size } : {}),
    ...(o.hp ? { maxHp: o.hp } : {}),
  };
}

export type Row = [number, string, Archetype, string, Opts?];

export function roster(region: RegionId, rows: Row[]): UnitDef[] {
  return rows.map(([tier, name, arch, lore, opts]) => makeUnit(region, tier, name, arch, lore, opts));
}
