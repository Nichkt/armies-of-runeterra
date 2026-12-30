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
  | 'siege'
  | 'demolish';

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
  /** 1..11 for region units; neutral units use tier as the allegiance requirement; 0 = champion. */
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
  /** Champion epithet, e.g. "the Might of Demacia". */
  title?: string;
  /** Champion ultimate. */
  ult?: Ultimate;
  /** Footprint: tiles per side (default 1). Baron Nashor is 2, covering (x..x+1, y..y+1). */
  size?: number;
  /** Maximum HP (default 10). */
  maxHp?: number;
}

/**
 * strike: fixed damage to one enemy in range. execute: like strike, plus 1 per 2 HP the target is missing.
 * blast: damage to an enemy in range and every enemy next to it. quake: damage to every enemy within radius of the caster.
 * mend: heal the caster and every ally within radius. line: a beam hitting every enemy along a straight line.
 * volley: hits the `hits` nearest enemies within range.
 */
export type UltKind = 'strike' | 'execute' | 'blast' | 'quake' | 'mend' | 'line' | 'volley';

export interface Ultimate {
  name: string;
  kind: UltKind;
  power: number;
  /** Targeting range for strike/execute/blast; area radius for quake/mend. */
  range: number;
  /** Own turns before it can be used again. */
  cooldown: number;
  text: string;
  /** Blast radius around the target (default 1). */
  radius?: number;
  /** Volley: how many enemies are hit. */
  hits?: number;
  /** Victims lose their next turn and cannot counter-attack until then. */
  stun?: boolean;
  /** Victims are poisoned for this many turns. */
  poison?: number;
  /** The caster (and allies in a mend) gain a shield absorbing this much damage until their next turn. */
  shield?: number;
  /** The caster heals for the damage dealt. */
  drain?: boolean;
  /** Getting a kill refreshes the cooldown. */
  reset?: boolean;
  /** Bonus damage per 2 HP the victim is missing (execute-style), for any damaging kind. */
  reap?: boolean;
  /** Mend only: also deals this much damage to enemies in the area. */
  pulse?: number;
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

export type MapTheme = 'demacia' | 'shurima' | 'freljord' | 'shadow' | 'ionia' | 'zaun' | 'bilgewater' | 'piltover' | 'noxus' | 'bandle' | 'icathia';

export interface Structure {
  x: number;
  y: number;
  kind: StructureKind;
  owner: number | null;
  /** A regular unit capturing (champions capture instantly). `left`: owner turn-starts until it falls (missing = 1). */
  capturing?: { unitId: number; owner: number; left?: number };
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
  /** Own turns left before a champion's ultimate is ready (0 = ready). */
  ultCd?: number;
  /** Enemy units this unit has slain (for the announcer). */
  kills?: number;
  /** Experience from fighting; ranks at RANK_XP thresholds. */
  xp?: number;
  /** Zaunite poison: turns left (1 damage at the start of its owner's turn, never lethal). */
  poison?: number;
  /** Stunned by an ultimate: skips its owner's next turn and cannot counter-attack. */
  stunned?: boolean;
  /** Absorbs damage until its owner's next turn. */
  shield?: number;
}

export type AiLevel = 'easy' | 'normal' | 'hard';

export interface Player {
  id: number;
  name: string;
  color: string;
  kind: 'human' | 'ai' | 'jungle';
  aiLevel: AiLevel;
  team: number;
  regions: PlayableRegionId[];
  /** Unit id of the champion this summoner fields. */
  champion: string;
  mana: number;
  vp: number;
  /** Allegiance points per picked region. Level = 2 + floor(points / 4), capped at 11. */
  allegiance: Partial<Record<PlayableRegionId, number>>;
  alive: boolean;
  /** Items carried by this summoner's champion (kept through death). */
  items?: string[];
  /** Elemental Drakes slain: each grants a permanent stack. */
  drakes?: number;
  /** Hand of Baron: set (> 0) once this summoner has slain Baron Nashor; lasts the rest of the game. */
  baron?: number;
  /** Fog of war: tiles this summoner has ever seen (1 = explored), row-major. */
  explored?: number[];
  /** The summoner muted the unspent-gold end-turn warning for the rest of this game. */
  muteGoldWarning?: boolean;
}

export type PlantKind = 'honeyfruit' | 'blastcone' | 'scryer';

/** A Runeterran plant any unit can use by ending its move on it. */
export interface Plant {
  x: number;
  y: number;
  kind: PlantKind;
  /** Set while the plant is used up: the round it grows back. */
  regrow?: number;
}

/** Temporary sight from a Scryer's Bloom. */
export interface Ward {
  x: number;
  y: number;
  team: number;
  /** Last round the sight lasts. */
  until: number;
}

export interface JungleCamp {
  x: number;
  y: number;
  defId: string;
  /** Round the camp respawns, when its monster is dead. */
  respawn?: number;
  epic?: boolean;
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
  /** Set once any summoner's unit kills another summoner's unit. */
  firstBlood?: boolean;
  /** Fog of war is on. */
  fog?: boolean;
  /** Neutral jungle camps (owned by the Jungle player). */
  camps?: JungleCamp[];
  /** Plants scattered over the map. */
  plants?: Plant[];
  wards?: Ward[];
}

export interface Point {
  x: number;
  y: number;
}

export type UnitAction =
  | { kind: 'wait' }
  | { kind: 'attack'; target: number }
  | { kind: 'capture' }
  | { kind: 'heal'; target: number }
  | { kind: 'ult'; target?: number }
  /** Rift Herald: smash an adjacent enemy Turret or Inhibitor back to neutral. The Herald is spent. */
  | { kind: 'demolish'; x: number; y: number };

export type Command =
  | { type: 'unit'; unitId: number; dest: Point; action: UnitAction }
  | { type: 'summon'; at: Point; defId: string }
  | { type: 'buy'; item: string }
  | { type: 'endTurn' };

export type GameEvent =
  | { type: 'move'; unitId: number; path: Point[] }
  /** A unit strikes (or mends) another; played before the resulting damage/heal. */
  | { type: 'attack'; unitId: number; targetId: number; from: Point; to: Point; counter?: boolean; mend?: boolean }
  | { type: 'damage'; unitId: number; amount: number; x: number; y: number }
  | { type: 'heal'; unitId: number; amount: number; x: number; y: number }
  | { type: 'death'; unitId: number; x: number; y: number; defId: string; owner: number; by: number | null; byUnit: number | null; firstBlood?: boolean }
  | { type: 'undying'; unitId: number; x: number; y: number }
  | { type: 'capture'; x: number; y: number; owner: number; prev: number | null; kind: StructureKind }
  | { type: 'captureStart'; x: number; y: number; owner: number; unitId: number; kind: StructureKind }
  | { type: 'ult'; unitId: number; name: string; x: number; y: number; area: Point[]; target?: Point }
  /** A status from an ultimate: stunned, shielded, a stun skipping a turn, or a shield soaking a hit. */
  | { type: 'status'; unitId: number; x: number; y: number; status: 'stun' | 'shield' | 'skip' | 'block'; amount?: number }
  | { type: 'summon'; unitId: number }
  /** A unit used a plant; its effect follows as heal/damage/status events. */
  | { type: 'plant'; kind: PlantKind; x: number; y: number; unitId: number }
  | { type: 'plantGrow'; kind: PlantKind; x: number; y: number }
  /** An owned Turret fires at an enemy at the start of its owner's turn. */
  | { type: 'turret'; x: number; y: number; owner: number; targetId: number; to: Point }
  | { type: 'rankUp'; unitId: number; rank: number; x: number; y: number }
  | { type: 'poison'; unitId: number; amount: number; x: number; y: number }
  | { type: 'buff'; player: number; name: string; text: string }
  | { type: 'bounty'; player: number; gold: number; x: number; y: number }
  | { type: 'demolish'; x: number; y: number; prev: number | null; kind: StructureKind; unitId: number }
  | { type: 'buy'; player: number; item: string }
  | { type: 'respawn'; unitId: number }
  | { type: 'turn'; player: number; round: number }
  | { type: 'eliminated'; player: number }
  | { type: 'gameOver'; winners: number[]; reason: string };

export interface CommandResult {
  ok: boolean;
  error?: string;
  events: GameEvent[];
}
