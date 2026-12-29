export type RegionId =
  | 'bandle'
  | 'bilgewater'
  | 'demacia'
  | 'freljord'
  | 'icathia'
  | 'ionia'
  | 'noxus'
  | 'piltover'
  | 'shadow'
  | 'shurima'
  | 'zaun'
  | 'neutral';

export type PlayableRegionId = Exclude<RegionId, 'neutral'>;

export type MoveType = 'foot' | 'mounted' | 'flying' | 'amphibious' | 'burrow';

export type Ability =
  | 'flying'
  | 'regenerate'
  | 'firstStrike'
  | 'antiAir'
  | 'charge'
  | 'stealth'
  | 'undying'
  | 'spellShield'
  | 'splash'
  | 'capture'
  | 'heal'
  | 'lifesteal'
  | 'magic'
  | 'pierce'
  | 'siege';

export type Archetype =
  | 'commander'
  | 'infantry'
  | 'scout'
  | 'archer'
  | 'mage'
  | 'support'
  | 'cavalry'
  | 'tank'
  | 'beast'
  | 'flyer'
  | 'siege'
  | 'monster'
  | 'titan';

export type Shape =
  | 'soldier'
  | 'archer'
  | 'mage'
  | 'rider'
  | 'beast'
  | 'bird'
  | 'dragon'
  | 'serpent'
  | 'golem'
  | 'machine'
  | 'ghost'
  | 'bug'
  | 'ship'
  | 'colossus'
  | 'yordle'
  | 'cannon'
  | 'blob'
  | 'crab'
  | 'commander';

export interface UnitDef {
  id: string;
  name: string;
  region: RegionId;
  /** 1..11 for region units; neutral units use tier as the allegiance requirement; 0 = Warlord. */
  tier: number;
  archetype: Archetype;
  cost: number;
  attack: number;
  defense: number;
  move: number;
  minRange: number;
  maxRange: number;
  moveType: MoveType;
  abilities: Ability[];
  shape: Shape;
  lore: string;
}

export type TerrainId =
  | 'plains'
  | 'road'
  | 'forest'
  | 'hills'
  | 'mountain'
  | 'water'
  | 'deep'
  | 'sand'
  | 'ice'
  | 'mist'
  | 'sludge'
  | 'bridge';

export type StructureKind = 'nexus' | 'village' | 'hexgate';

export type MapTheme = 'demacia' | 'shurima' | 'freljord' | 'shadow' | 'ionia' | 'zaun';

export interface Structure {
  x: number;
  y: number;
  kind: StructureKind;
  owner: number | null;
}

export interface Unit {
  id: number;
  defId: string;
  owner: number;
  x: number;
  y: number;
  hp: number;
  acted: boolean;
  undyingUsed: boolean;
  boss?: boolean;
}

export type AiLevel = 'easy' | 'normal' | 'hard';

export interface Player {
  id: number;
  name: string;
  color: string;
  kind: 'human' | 'ai';
  aiLevel: AiLevel;
  team: number;
  regions: PlayableRegionId[];
  mana: number;
  vp: number;
  /** Allegiance points per picked region. Level = 2 + floor(points / 4), capped at 11. */
  allegiance: Partial<Record<PlayableRegionId, number>>;
  alive: boolean;
}

export type Objective =
  | { kind: 'standard' }
  | { kind: 'survive'; rounds: number }
  | { kind: 'defeatBoss' }
  | { kind: 'captureAll'; structure: StructureKind };

export interface GameState {
  version: 1;
  mapId: string;
  mapName: string;
  theme: MapTheme;
  width: number;
  height: number;
  terrain: TerrainId[];
  structures: Structure[];
  players: Player[];
  units: Unit[];
  nextUnitId: number;
  current: number;
  round: number;
  turnLimit: number;
  vpTarget: number;
  rng: number;
  objective: Objective;
  campaignMissionId?: string;
  status: 'playing' | 'ended';
  winners: number[];
  winReason: string;
  log: string[];
}

export interface Point {
  x: number;
  y: number;
}

export type UnitAction =
  | { kind: 'wait' }
  | { kind: 'attack'; target: number }
  | { kind: 'capture' }
  | { kind: 'heal'; target: number };

export type Command =
  | { type: 'unit'; unitId: number; dest: Point; action: UnitAction }
  | { type: 'summon'; at: Point; defId: string }
  | { type: 'endTurn' };

export type GameEvent =
  | { type: 'move'; unitId: number; path: Point[] }
  | { type: 'damage'; unitId: number; amount: number; x: number; y: number }
  | { type: 'heal'; unitId: number; amount: number; x: number; y: number }
  | { type: 'death'; unitId: number; x: number; y: number }
  | { type: 'undying'; unitId: number; x: number; y: number }
  | { type: 'capture'; x: number; y: number; owner: number }
  | { type: 'summon'; unitId: number }
  | { type: 'turn'; player: number; round: number }
  | { type: 'eliminated'; player: number }
  | { type: 'gameOver'; winners: number[]; reason: string };

export interface CommandResult {
  ok: boolean;
  error?: string;
  events: GameEvent[];
}
