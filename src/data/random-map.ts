import type { MapTheme } from '../core/types';
import { mirror2, mirror4, type MapDef } from './maps';

export const RANDOM_THEMES: MapTheme[] = ['demacia', 'shurima', 'freljord', 'shadow', 'ionia', 'zaun', 'bilgewater', 'piltover', 'noxus', 'bandle', 'icathia'];

const THEME_TERRAIN: Record<MapTheme, string> = {
  demacia: 'h',
  shurima: 's',
  freljord: 'i',
  shadow: 'm',
  ionia: 'f',
  zaun: 'z',
  bilgewater: 's',
  piltover: 'h',
  noxus: 'h',
  bandle: 'f',
  icathia: 'm',
};

const THEME_NAMES: Record<MapTheme, string[]> = {
  demacia: ['Silverwing Fields', 'Petricite Vale'],
  shurima: ['Sunken Dunes', 'Ascended Sands'],
  freljord: ['Frostguard Steppe', 'Iceborn Pass'],
  shadow: ['Black Mist Shoals', 'Harrowed Coast'],
  ionia: ['Spirit Blossom Glade', 'Placidium Terraces'],
  zaun: ['Sump Canals', 'Chemtech Wastes'],
  bilgewater: ['Slaughter Docks', 'Serpent Isles'],
  piltover: ['Hextech Promenade', 'Clocktower Commons'],
  noxus: ['Immortal Bastion Outskirts', 'Trifarian Front'],
  bandle: ['Yordle Hollows', 'Mushroom Meadows'],
  icathia: ['Void-Torn Ruins', 'Kohari Rift'],
};

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Grid = string[][];

/** Builds one symmetric slice (top half for duels, top-left quadrant for 4 players). */
function slice(rand: () => number, w: number, h: number, theme: MapTheme, quad: boolean): Grid {
  const g: Grid = Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const ri = (n: number) => Math.floor(rand() * n);
  const blob = (ch: string, size: number) => {
    let x = ri(w);
    let y = ri(h);
    for (let k = 0; k < size; k++) {
      if (inside(x, y)) g[y][x] = ch;
      x += ri(3) - 1;
      y += ri(3) - 1;
    }
  };
  const area = w * h;
  for (let i = 0; i < area / 22; i++) blob('f', 4 + ri(6));
  for (let i = 0; i < area / 45; i++) blob('h', 3 + ri(4));
  for (let i = 0; i < area / 50; i++) blob(THEME_TERRAIN[theme], 4 + ri(6));
  for (let i = 0; i < area / 80; i++) blob('M', 2 + ri(3));
  // A lake with a deep middle.
  if (rand() < 0.7) {
    const cx = 3 + ri(w - 6);
    const cy = 2 + ri(h - 3);
    for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) {
      const d = Math.abs(x) / 3 + Math.abs(y) / 2;
      if (inside(cx + x, cy + y) && d <= 1 + rand() * 0.3) g[cy + y][cx + x] = d < 0.5 ? 'D' : '~';
    }
  }

  // Home base in the corner.
  const sx = 2;
  const sy = 2;
  for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) if (inside(x, y)) g[y][x] = '.';
  g[1][1] = 'N';
  g[sy][sx] = '1';

  // Turrets spread out with a minimum spacing; one Hexgate and one contested Nexus.
  const taken: [number, number][] = [[1, 1], [sx, sy]];
  const far = (x: number, y: number, d: number) => taken.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) >= d);
  const put = (ch: string, minX: number, minY: number, spacing: number) => {
    for (let t = 0; t < 200; t++) {
      const x = minX + ri(w - minX - 1);
      const y = minY + ri(h - minY - 1);
      if (!far(x, y, spacing)) continue;
      g[y][x] = ch;
      taken.push([x, y]);
      return;
    }
  };
  const villages = quad ? 3 : 5;
  for (let i = 0; i < villages; i++) put('V', 0, 0, 4);
  put('H', Math.floor(w / 3), 1, 4);
  if (!quad || rand() < 0.5) put('N', Math.floor(w / 2), Math.floor(h / 2), 5);

  // Roads from the start to every structure and to the slice edge that meets its mirror, so everything is connected.
  const carve = (tx: number, ty: number) => {
    let x = sx;
    let y = sy;
    const step = () => {
      const c = g[y][x];
      if (c === '~' || c === 'D') g[y][x] = '#';
      else if (c === 'M' || c === '.' || c === 'f' || c === 'h' || c === THEME_TERRAIN[theme]) g[y][x] = '=';
    };
    while (x !== tx || y !== ty) {
      if (x !== tx && (y === ty || rand() < 0.5)) x += Math.sign(tx - x);
      else y += Math.sign(ty - y);
      step();
    }
  };
  for (const [x, y] of taken.slice(2)) carve(x, y);
  if (quad) carve(w - 1, h - 1);
  else {
    carve(Math.floor(w / 2) - 1, h - 1);
    carve(Math.floor(w / 2), h - 1);
  }
  return g;
}

/** A fresh, fair map: 180° symmetric for duels, four-way symmetric for 3-4 players. */
export function randomMap(seed: number, players: number, theme?: MapTheme): MapDef {
  const rand = rng(seed);
  const t = theme ?? RANDOM_THEMES[Math.floor(rand() * RANDOM_THEMES.length)];
  const names = THEME_NAMES[t];
  const name = names[Math.floor(rand() * names.length)];
  const quad = players > 2;
  const rows = quad
    ? mirror4(slice(rand, 10, 8, t, true).map((r) => r.join('')), 'random', [{ '1': '2' }, { '1': '3' }, { '1': '4' }])
    : mirror2(slice(rand, 18, 7, t, false).map((r) => r.join('')), 'random');
  return {
    id: `random-${seed}-${players}-${t}`,
    name: `${name} (random)`,
    theme: t,
    description: 'A procedurally generated battlefield. Every start mirrors the others.',
    maxPlayers: quad ? 4 : 2,
    vpTarget: quad ? 4000 : 3000,
    turnLimit: quad ? 50 : 40,
    rows,
    startOrder: quad ? [1, 2, 3, 4] : [1, 2],
  };
}
