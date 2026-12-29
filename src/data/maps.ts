import type { MapTheme, StructureKind, TerrainId } from '../core/types';

export interface MapDef {
  id: string;
  name: string;
  theme: MapTheme;
  description: string;
  maxPlayers: number;
  vpTarget: number;
  turnLimit: number;
  rows: string[];
  /** Order in which start markers are used when fewer players than maxPlayers join. */
  startOrder: number[];
}

/**
 * Legend
 *  .  plains   =  road     #  bridge   f  forest   h  hills    M  mountain
 *  ~  shallows D  deep sea s  sand     i  ice      m  mist     z  sludge
 *  N  Nexus    V  village  H  Hexgate  1-8 champion start (on plains)
 */
export const TERRAIN_CHARS: Record<string, TerrainId> = {
  '.': 'plains',
  '=': 'road',
  '#': 'bridge',
  f: 'forest',
  h: 'hills',
  M: 'mountain',
  '~': 'water',
  D: 'deep',
  s: 'sand',
  i: 'ice',
  m: 'mist',
  z: 'sludge',
};

export const STRUCTURE_CHARS: Record<string, StructureKind> = { N: 'nexus', V: 'village', H: 'hexgate' };

function checkWidth(rows: string[], name: string): void {
  const w = rows[0].length;
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`Map ${name}: row ${i} has length ${r.length}, expected ${w}`);
  });
}

function rev(s: string): string {
  return s.split('').reverse().join('');
}

function remapDigits(s: string, mapping: Record<string, string>): string {
  return s.replace(/[1-8]/g, (d) => mapping[d] ?? d);
}

/** Top half → full map by 180° rotation; start "1" becomes "2". */
export function mirror2(top: string[], name: string): string[] {
  checkWidth(top, name);
  const bottom = [...top].reverse().map((r) => remapDigits(rev(r), { '1': '2' }));
  return [...top, ...bottom];
}

/** Top-left quadrant → full map by mirroring both axes. */
export function mirror4(q: string[], name: string, map: [Record<string, string>, Record<string, string>, Record<string, string>]): string[] {
  checkWidth(q, name);
  const top = q.map((r) => r + remapDigits(rev(r), map[0]));
  const bottom = [...q].reverse().map((r) => remapDigits(r, map[1]) + remapDigits(rev(r), map[2]));
  return [...top, ...bottom];
}

const FOUR: [Record<string, string>, Record<string, string>, Record<string, string>] = [{ '1': '2' }, { '1': '3' }, { '1': '4' }];
const EIGHT: [Record<string, string>, Record<string, string>, Record<string, string>] = [
  { '1': '3', '2': '4' },
  { '1': '5', '2': '6' },
  { '1': '7', '2': '8' },
];

export const MAPS: MapDef[] = [
  {
    id: 'summoners-rift',
    name: "Summoner's Rift",
    theme: 'ionia',
    description: 'Three lanes, a river and a jungle. Push down the turrets and inhibitors and take the enemy Nexus. The pits hold a Nexus of their own.',
    maxPlayers: 2,
    vpTarget: 3500,
    turnLimit: 45,
    startOrder: [1, 2],
    rows: mirror2(
      [
        'MMMMMMMMMMMMMMMMMMMM',
        'MN==H===V====V====~M',
        'M1==.f..ffh.ffhff#fM',
        'M.===ffff.Vfff..~=.M',
        'MfHhH=ffffffff.~f=fM',
        'M.=ff==f.fh..~~f.VfM',
        'M.=.ffV=.f..N~ff.=.M',
        'M.=..ff==ff.~..hf=.M',
        'MfVff.ffV=~~.ffff=.M',
        'Mh=f.....=#...hff=fM',
      ],
      'summoners-rift',
    ),
  },
  {
    id: 'howling-abyss',
    name: 'Howling Abyss',
    theme: 'freljord',
    description: 'One long frozen bridge over a bottomless chasm. All mid, all fight.',
    maxPlayers: 2,
    vpTarget: 2500,
    turnLimit: 30,
    startOrder: [1, 2],
    rows: mirror2(
      [
        'MMMMMDDDDDDDDDDDDDDDDDDDDD',
        'M.h.iiMDDDDDDDDDDDDDDDDDDD',
        'f..N..ihiDDDDDDDDDDDDDDiDD',
        '.1..H..V..i.i...V..i.ii...',
        '..==========.===========..',
      ],
      'howling-abyss',
    ),
  },
  {
    id: 'fields-of-valor',
    name: 'Fields of Valor',
    theme: 'demacia',
    description: 'Rolling Demacian farmland split by a narrow river. A good map for your first duel.',
    maxPlayers: 2,
    vpTarget: 3000,
    turnLimit: 40,
    startOrder: [1, 2],
    rows: mirror2(
      [
        'MMf...V....ff...hM',
        'M1.N..=...f....V..',
        'f..=.==...ff.h....',
        '.V.=..=.H....h.ff.',
        '...==.=....~~..=..',
        'ff...f=..V.~#=====',
        '.h.f..=.....~.f...',
      ],
      'fields-of-valor',
    ),
  },
  {
    id: 'ionian-groves',
    name: 'Ionian Groves',
    theme: 'ionia',
    description: 'Blossoming forests full of hiding places. It rewards stealth and patience.',
    maxPlayers: 2,
    vpTarget: 3000,
    turnLimit: 40,
    startOrder: [1, 2],
    rows: mirror2(
      [
        'ff..f...ff....hh',
        'f1.N..f...V...ff',
        '...=..ff.....f..',
        '.V.=....h.H..f..',
        'ff.====.......V.',
        '..f...=..ff...f.',
        '.h..V.=...f..h..',
        'f.....===..N...f',
      ],
      'ionian-groves',
    ),
  },
  {
    id: 'sun-disc-ruins',
    name: 'Sun Disc Ruins',
    theme: 'shurima',
    description: 'Four champions race across the Shuriman dunes toward the ruins of the old empire.',
    maxPlayers: 4,
    vpTarget: 4000,
    turnLimit: 45,
    startOrder: [1, 4, 2, 3],
    rows: mirror4(
      [
        'ss.s..hss.s',
        's1.N..s..V.',
        '..==.....s.',
        '.V=..hs....',
        '..=.ss..H..',
        's.=....s..s',
        '..====..===',
        'hs...=.V...',
        '..V..=..N..',
        '.s...=.....',
      ],
      'sun-disc-ruins',
      FOUR,
    ),
  },
  {
    id: 'frozen-frontier',
    name: 'Frozen Frontier',
    theme: 'freljord',
    description: 'Tribal lands in the far north. Mountain passes slow down mounted units.',
    maxPlayers: 4,
    vpTarget: 4000,
    turnLimit: 45,
    startOrder: [1, 4, 2, 3],
    rows: mirror4(
      [
        'iiiMMi....ii',
        'i1.N.ff..V.i',
        'i..=.f......',
        'M===..==.h..',
        'M..=..i=.h..',
        'i.V=..f=...i',
        '.f..H..=.f..',
        '.f.i...=V...',
        '..h..i.=....',
        '.V...f.=====',
        '....ii....N.',
      ],
      'frozen-frontier',
      FOUR,
    ),
  },
  {
    id: 'harrowing-isles',
    name: 'Harrowing Isles',
    theme: 'shadow',
    description: 'Mist-shrouded islands joined by bridges. Hold the Hexgates to cross the sea.',
    maxPlayers: 4,
    vpTarget: 4000,
    turnLimit: 45,
    startOrder: [1, 4, 2, 3],
    rows: mirror4(
      [
        'DD~~~.......',
        'D~.1.N.mm...',
        '~..=.....f.V',
        '~.==.mm.....',
        '..=..m.H....',
        '..=.V...mm..',
        '..=======...',
        '~~~~~~#~~~~.',
        'm.....=.....',
        '..V...=.m.V.',
        'mm....=.H...',
        '....m.=..N.m',
      ],
      'harrowing-isles',
      FOUR,
    ),
  },
  {
    id: 'sump-undercity',
    name: 'Sump Undercity',
    theme: 'zaun',
    description: 'Chem-sludge pools poison any intruder who lingers. Zaunites feel right at home.',
    maxPlayers: 4,
    vpTarget: 4000,
    turnLimit: 45,
    startOrder: [1, 4, 2, 3],
    rows: mirror4(
      [
        'MMM..zz....',
        'M1.N..z..V.',
        'M..=..zz...',
        '..V=.......',
        '.z.====.H..',
        '.zz...=...z',
        '...V..=..zz',
        'hh....===..',
        '..z.H...=..',
        '...zz.V.=..',
        '....z...N..',
      ],
      'sump-undercity',
      FOUR,
    ),
  },
  {
    id: 'battle-for-runeterra',
    name: 'Battle for Runeterra',
    theme: 'demacia',
    description: 'An eight-champion war across the whole continent.',
    maxPlayers: 8,
    vpTarget: 6000,
    turnLimit: 60,
    startOrder: [1, 8, 4, 5, 2, 7, 3, 6],
    rows: mirror4(
      [
        'MM....ff....hh.',
        'M1.N...f..V....',
        '...=...ff......',
        '.V.=.h.....H...',
        '...=====.....f.',
        '..f....=..V..f.',
        '.hh..V.=.......',
        '......H====....',
        'ff.V...=...=...',
        '.f.....=...=.V.',
        '...=====...=...',
        '...=..f....=.N.',
        '.2.N..f.V..====',
        '...........=...',
        'ff....hh...=...',
      ],
      'battle-for-runeterra',
      EIGHT,
    ),
  },
];

export const MAP_BY_ID: Record<string, MapDef> = Object.fromEntries(MAPS.map((m) => [m.id, m]));

export interface ParsedMap {
  width: number;
  height: number;
  terrain: TerrainId[];
  structures: { x: number; y: number; kind: StructureKind }[];
  starts: Record<number, { x: number; y: number }>;
}

export function parseMap(rows: string[]): ParsedMap {
  checkWidth(rows, 'parse');
  const height = rows.length;
  const width = rows[0].length;
  const terrain: TerrainId[] = [];
  const structures: ParsedMap['structures'] = [];
  const starts: ParsedMap['starts'] = {};
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = rows[y][x];
      if (TERRAIN_CHARS[c]) {
        terrain.push(TERRAIN_CHARS[c]);
      } else if (STRUCTURE_CHARS[c]) {
        terrain.push('plains');
        structures.push({ x, y, kind: STRUCTURE_CHARS[c] });
      } else if (/[1-8]/.test(c)) {
        terrain.push('plains');
        starts[Number(c)] = { x, y };
      } else {
        throw new Error(`Unknown map char "${c}" at ${x},${y}`);
      }
    }
  }
  return { width, height, terrain, structures, starts };
}
