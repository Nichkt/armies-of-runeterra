import type { GameState, MapTheme, StructureKind, TerrainId } from '../core/types';
import { Board, TH, TW } from './iso';
import { ball, curve, fbm, flat, glow, hash, hexRgb, limb, mix, OUTLINE, paint, poly, polyPath, rand, rgba, shade, vnoise, type Ctx } from './paint';

type Mat = 'grass' | 'forest' | 'hill' | 'rock' | 'road' | 'water' | 'deep' | 'sand' | 'ice' | 'mist' | 'sludge';

const MAT_OF: Record<TerrainId, Mat> = {
  plains: 'grass',
  road: 'road',
  bridge: 'water',
  forest: 'forest',
  hills: 'hill',
  mountain: 'rock',
  water: 'water',
  deep: 'deep',
  sand: 'sand',
  ice: 'ice',
  mist: 'mist',
  sludge: 'sludge',
};
const MATS: Mat[] = ['grass', 'forest', 'hill', 'rock', 'road', 'water', 'deep', 'sand', 'ice', 'mist', 'sludge'];
const SOFT = new Set<Mat>(['grass', 'forest', 'hill', 'rock', 'mist']);

interface Theme {
  ground: Record<Mat, [string, string]>;
  shore: string;
  stone: string;
  roof: string;
  wall: string;
  crag: string;
  snow: boolean;
  leaf: [string, string];
  nebula: string;
}

const BASE: Record<Mat, [string, string]> = {
  grass: ['#4a5c1e', '#6d7f31'],
  forest: ['#3e4f18', '#5a6c27'],
  hill: ['#56662a', '#7a8a40'],
  rock: ['#6a685c', '#8c897c'],
  road: ['#77716a', '#9a9488'],
  water: ['#2c6699', '#4a8cc2'],
  deep: ['#1b4677', '#2a5d92'],
  sand: ['#b8a46c', '#d6c48e'],
  ice: ['#9fc4d8', '#d4e8f2'],
  mist: ['#2f403a', '#44574e'],
  sludge: ['#52730f', '#94c41e'],
};

function theme(over: Partial<Record<Mat, [string, string]>>, rest: Omit<Theme, 'ground'>): Theme {
  return { ground: { ...BASE, ...over }, ...rest };
}

export const THEMES: Record<MapTheme, Theme> = {
  demacia: theme({}, { shore: '#cdbb84', stone: '#c9c2b2', roof: '#3d5f93', wall: '#e8dcc0', crag: '#b9b5aa', snow: true, leaf: ['#2f5a22', '#5f8f34'], nebula: '#2a3f7a' }),
  ionia: theme(
    { grass: ['#4c7a2c', '#78a246'], forest: ['#44692a', '#66903e'], hill: ['#5c8a38', '#88ae56'], road: ['#9c8a6c', '#bcac8a'], water: ['#3584ae', '#5aaed0'], deep: ['#1e5f8e', '#2e77a6'] },
    { shore: '#d6c79a', stone: '#d2c8b6', roof: '#a8322a', wall: '#efe3c8', crag: '#a9a796', snow: false, leaf: ['#d9789e', '#f4b8cf'], nebula: '#6a2a6e' },
  ),
  shurima: theme(
    { grass: ['#b39054', '#d3b276'], forest: ['#6c7a34', '#8c9c4a'], hill: ['#a98049', '#cda66a'], rock: ['#9a6e46', '#b88a5c'], road: ['#c2a984', '#ddc8a2'], sand: ['#d2b26a', '#ebd396'], water: ['#2a8a9a', '#4cb2c0'], deep: ['#1a6478', '#277a8e'] },
    { shore: '#e8d6a0', stone: '#dcc8a0', roof: '#c9a46a', wall: '#dcbf88', crag: '#c08a52', snow: false, leaf: ['#3f7a2a', '#79a840'], nebula: '#7a4a1a' },
  ),
  freljord: theme(
    { grass: ['#bccad3', '#edf3f7'], forest: ['#aab8c3', '#d6e1e8'], hill: ['#b6c4ce', '#e4edf3'], rock: ['#6c7782', '#929ca6'], road: ['#857f73', '#a59f93'], water: ['#36668a', '#5689ac'], deep: ['#1c3a5c', '#2a5276'], ice: ['#93c2dc', '#cde6f3'] },
    { shore: '#d8dfe2', stone: '#b9c3cc', roof: '#7d5a33', wall: '#8a6440', crag: '#a7b3bf', snow: true, leaf: ['#1f4a3c', '#3c6e5a'], nebula: '#1f4f7a' },
  ),
  shadow: theme(
    { grass: ['#28352f', '#3a4b43'], forest: ['#222b27', '#323f39'], hill: ['#303d37', '#46564e'], rock: ['#383e40', '#52595c'], road: ['#4f4c45', '#6a665c'], water: ['#19403c', '#285953'], deep: ['#0e2c2a', '#173c39'], mist: ['#1a463c', '#2c6a58'] },
    { shore: '#5d6a5e', stone: '#8c918a', roof: '#3a3b46', wall: '#686a66', crag: '#4f5557', snow: false, leaf: ['#1d2622', '#33403a'], nebula: '#0f5a46' },
  ),
  zaun: theme(
    { grass: ['#47462f', '#605d45'], forest: ['#3b4630', '#545f40'], hill: ['#524e39', '#6e674e'], rock: ['#47413c', '#665d55'], road: ['#5a5650', '#77736a'], water: ['#2b4c45', '#3c675c'], deep: ['#1a342e', '#264740'], sludge: ['#4a760c', '#a2dc22'] },
    { shore: '#7a7458', stone: '#8f8a7c', roof: '#7a5636', wall: '#6e4c3a', crag: '#5d544c', snow: false, leaf: ['#3e5a24', '#6f8f34'], nebula: '#3a6a1a' },
  ),
};

function smooth(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Paints the ground in square grid space at `G` pixels per tile.
 * `border` adds a carved stone frame of that many tiles around the map.
 */
function paintGround(state: GameState, G: number, border: number): HTMLCanvasElement {
  const { width: w, height: h } = state;
  const th = THEMES[state.theme];
  const W = Math.ceil((w + 2 * border) * G);
  const H = Math.ceil((h + 2 * border) * G);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const mats = state.terrain.map((t) => MATS.indexOf(MAT_OF[t]));
  const pal = MATS.map((m) => th.ground[m].map(hexRgb));
  const shoreRgb = hexRgb(th.shore);
  const stoneA = hexRgb(shade(th.stone, -0.25));
  const stoneB = hexRgb(th.stone);
  const wetIdx = new Set([MATS.indexOf('water'), MATS.indexOf('deep')]);
  const softIdx = new Set([...SOFT].map((m) => MATS.indexOf(m)));
  const waterIdx = MATS.indexOf('water');
  const deepIdx = MATS.indexOf('deep');
  const sludgeIdx = MATS.indexOf('sludge');
  const iceIdx = MATS.indexOf('ice');
  const roadIdx = MATS.indexOf('road');
  const tmp: [number, number, number] = [0, 0, 0];

  const matColor = (m: number, u: number, v: number, out: [number, number, number]) => {
    const [a, b] = pal[m];
    let t: number;
    if (m === waterIdx || m === deepIdx) {
      t = 0.35 * fbm(u * 0.8, v * 0.8, 31, 2) + 0.65 * vnoise(u * 1.2 + v * 0.6, v * 4.5 - u * 0.8, 32);
      t = t * t * 1.25;
    } else if (m === sludgeIdx) {
      t = fbm(u * 2.2, v * 2.2, 41, 3);
      t = smooth(0.35, 0.75, t);
    } else if (m === iceIdx) {
      t = 0.5 + 0.5 * (fbm(u * 1.4, v * 1.4, 51, 2) - 0.5) * 2;
      if (Math.abs(vnoise(u * 3, v * 3, 52) - 0.5) < 0.025) t -= 0.35;
    } else if (m === roadIdx) {
      t = fbm(u * 3, v * 3, 61, 3);
    } else {
      // Painted grass: broad blotches plus a fine grain.
      t = 0.65 * fbm(u * 1.1, v * 1.1, 71, 3) + 0.35 * vnoise(u * 7, v * 7, 72);
      t = smooth(0.2, 0.8, t);
    }
    out[0] = a[0] + (b[0] - a[0]) * t;
    out[1] = a[1] + (b[1] - a[1]) * t;
    out[2] = a[2] + (b[2] - a[2]) * t;
  };

  const mixInto = (out: number[], c2: number[], t: number) => {
    out[0] += (c2[0] - out[0]) * t;
    out[1] += (c2[1] - out[1]) * t;
    out[2] += (c2[2] - out[2]) * t;
  };

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = (px + 0.5) / G - border;
      const v = (py + 0.5) / G - border;
      const o = (py * W + px) * 4;
      const col: [number, number, number] = [0, 0, 0];
      if (u < 0 || v < 0 || u >= w || v >= h) {
        // Carved stone frame.
        const t = 0.7 * fbm(u * 2.5, v * 2.5, 81, 3) + 0.3 * vnoise(u * 12, v * 12, 82);
        for (let k = 0; k < 3; k++) col[k] = stoneA[k] + (stoneB[k] - stoneA[k]) * t;
        const onSide = u < 0 || u >= w ? v : u;
        const seam = onSide - Math.floor(onSide);
        const inner = Math.min(u < 0 ? -u : u >= w ? u - w : 9, v < 0 ? -v : v >= h ? v - h : 9);
        const outer = Math.min(u + border, v + border, w + border - u, h + border - v);
        if ((u >= 0 && u < w) || (v >= 0 && v < h)) {
          if (seam < 0.035 || seam > 0.985) for (let k = 0; k < 3; k++) col[k] *= 0.62;
        }
        if (Math.abs(vnoise(u * 4, v * 4, 83) - 0.5) < 0.018) for (let k = 0; k < 3; k++) col[k] *= 0.8;
        if (outer < 0.07) for (let k = 0; k < 3; k++) col[k] = col[k] + (255 - col[k]) * 0.18;
        if (inner < 0.06) for (let k = 0; k < 3; k++) col[k] *= 0.7;
        data[o] = col[0];
        data[o + 1] = col[1];
        data[o + 2] = col[2];
        data[o + 3] = 255;
        continue;
      }
      const wu = Math.min(w - 1e-4, Math.max(0, u + (vnoise(u * 1.6, v * 1.6, 11) - 0.5) * 0.2 + (vnoise(u * 6, v * 6, 13) - 0.5) * 0.07));
      const wv = Math.min(h - 1e-4, Math.max(0, v + (vnoise(u * 1.6 + 40, v * 1.6 + 40, 12) - 0.5) * 0.2 + (vnoise(u * 6 + 9, v * 6 + 9, 14) - 0.5) * 0.07));
      const i = Math.floor(wu);
      const j = Math.floor(wv);
      const fx = wu - i;
      const fy = wv - j;
      const m = mats[j * w + i];
      matColor(m, u, v, col);
      const wet = wetIdx.has(m);
      let minD = 9;
      let minM = -1;
      let shoreD = 9;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di;
          const nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
          const nm = mats[nj * w + ni];
          if (nm === m) continue;
          const ex = di < 0 ? fx : di > 0 ? 1 - fx : 0;
          const ey = dj < 0 ? fy : dj > 0 ? 1 - fy : 0;
          const d = di && dj ? Math.hypot(ex, ey) : di ? ex : ey;
          if (wet !== wetIdx.has(nm)) shoreD = Math.min(shoreD, d);
          else if (d < minD) {
            minD = d;
            minM = nm;
          }
        }
      }
      if (minM >= 0) {
        const soft = softIdx.has(m) && softIdx.has(minM);
        const both = wetIdx.has(m) && wetIdx.has(minM);
        const width = soft ? 0.32 : both ? 0.5 : 0.08;
        if (minD < width) {
          matColor(minM, u, v, tmp);
          mixInto(col, tmp, 0.5 * (1 - minD / width));
        }
      }
      if (shoreD < 9) {
        if (!wet) {
          const sw = 0.15;
          if (shoreD < sw) {
            const t = smooth(0.45, 1, shoreD / sw);
            const sand = [shoreRgb[0] * (0.9 + 0.1 * t), shoreRgb[1] * (0.9 + 0.1 * t), shoreRgb[2] * (0.9 + 0.1 * t)];
            mixInto(col, sand, 1 - t);
          } else if (shoreD < sw + 0.05) {
            for (let k = 0; k < 3; k++) col[k] *= 0.9;
          }
        } else {
          const lite = [col[0] + (255 - col[0]) * 0.3, col[1] + (255 - col[1]) * 0.35, col[2] + (255 - col[2]) * 0.3];
          mixInto(col, lite, 1 - smooth(0, 0.45, shoreD));
          if (shoreD < 0.05) mixInto(col, [232, 240, 230], 0.55 * (1 - shoreD / 0.05));
        }
      }
      // Fine grain so flat areas don't look plastic.
      const grain = (hash(px, py, 7) - 0.5) * 10;
      data[o] = col[0] + grain;
      data[o + 1] = col[1] + grain;
      data[o + 2] = col[2] + grain;
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------ props

function shadowAt(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.28): void {
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function trunk(ctx: Ctx, x: number, y: number, s: number, h: number, color = '#5a3b22'): void {
  polyPath(ctx, [x - 1.8 * s, y, x - 1.1 * s, y - h, x + 1.1 * s, y - h, x + 1.8 * s, y]);
  paint(ctx, color, x - 2 * s, y - h, x + 2 * s, y, 0.8);
}

function treeRound(ctx: Ctx, x: number, y: number, s: number, dark: string, light: string, fruit: string | null): void {
  shadowAt(ctx, x + 4 * s, y + 1, 10 * s, 4 * s);
  trunk(ctx, x, y, s, 12 * s);
  const blobs: [number, number, number][] = [
    [-6, -15, 7],
    [6, -14, 7],
    [0, -19, 9],
    [-3, -26, 7],
    [4, -24, 6.5],
  ];
  blobs.forEach(([dx, dy, r], i) => ball(ctx, x + dx * s, y + dy * s, r * s, r * s * 0.92, i % 2 ? dark : light, 0.8));
  if (fruit) {
    ctx.fillStyle = fruit;
    for (const [dx, dy] of [[-5, -17], [3, -21], [6, -13], [-1, -25]]) {
      ctx.beginPath();
      ctx.arc(x + dx * s, y + dy * s, 1.1 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function treeConifer(ctx: Ctx, x: number, y: number, s: number, dark: string, light: string, snow: boolean): void {
  shadowAt(ctx, x + 4 * s, y + 1, 9 * s, 3.5 * s);
  trunk(ctx, x, y, s, 7 * s, '#4a3626');
  for (let k = 0; k < 3; k++) {
    const by = y - 5 * s - k * 8 * s;
    const hw = (11 - k * 2.6) * s;
    const top = by - 13 * s;
    flat(ctx, [x, top, x - hw, by, x, by + 2.5 * s], light);
    flat(ctx, [x, top, x, by + 2.5 * s, x + hw, by], dark);
    polyPath(ctx, [x, top, x - hw, by, x, by + 2.5 * s, x + hw, by]);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    if (snow) {
      flat(ctx, [x, top, x - hw * 0.45, top + 6 * s, x, top + 4.5 * s, x + hw * 0.45, top + 6 * s], '#f3f7fa');
    }
  }
}

function treeDead(ctx: Ctx, x: number, y: number, s: number, color: string, r: () => number): void {
  shadowAt(ctx, x + 3 * s, y + 1, 8 * s, 3 * s);
  const c = shade(color, 0.15);
  curve(ctx, [x, y, x - 1 * s, y - 14 * s, x + 2 * s, y - 26 * s], c, 2.6 * s);
  curve(ctx, [x - 0.5 * s, y - 12 * s, x - 8 * s, y - 18 * s, x - 11 * s, y - 26 * s], c, 1.6 * s);
  curve(ctx, [x + 1 * s, y - 18 * s, x + 8 * s, y - 22 * s, x + 10 * s, y - 30 * s], c, 1.4 * s);
  curve(ctx, [x - 7 * s, y - 19 * s, x - 4 * s, y - 25 * s], c, 1 * s);
  if (r() < 0.35) glow(ctx, x, y - 2, 9 * s, '#3ddc97', 0.35);
}

function treePalm(ctx: Ctx, x: number, y: number, s: number, dark: string, light: string): void {
  shadowAt(ctx, x + 6 * s, y + 1, 10 * s, 3.5 * s);
  curve(ctx, [x, y, x + 2 * s, y - 14 * s, x + 6 * s, y - 28 * s], '#8a6a42', 2.6 * s);
  const tx = x + 6 * s;
  const ty = y - 28 * s;
  for (const [dx, dy, col] of [
    [-13, 4, dark],
    [13, 6, dark],
    [-10, -6, light],
    [11, -5, light],
    [0, 9, light],
  ] as [number, number, string][]) {
    curve(ctx, [tx, ty, tx + dx * 0.5 * s, ty + (dy - 6) * s * 0.5, tx + dx * s, ty + dy * s], col, 2.4 * s);
  }
  ball(ctx, tx, ty + 1, 2.2 * s, 2 * s, '#6a4a2a', 0.6);
}

function shroom(ctx: Ctx, x: number, y: number, s: number, cap: string): void {
  shadowAt(ctx, x + 4 * s, y + 1, 9 * s, 3.5 * s);
  polyPath(ctx, [x - 2.4 * s, y, x - 1.6 * s, y - 18 * s, x + 1.6 * s, y - 18 * s, x + 2.4 * s, y]);
  paint(ctx, '#b8b49a', x - 3 * s, y - 18 * s, x + 3 * s, y, 0.8);
  ctx.beginPath();
  ctx.ellipse(x, y - 18 * s, 10 * s, 6 * s, 0, Math.PI, 0);
  ctx.quadraticCurveTo(x, y - 14 * s, x - 10 * s, y - 18 * s);
  paint(ctx, cap, x - 10 * s, y - 24 * s, x + 10 * s, y - 14 * s, 0.8);
  ctx.fillStyle = '#c8ff5a';
  for (const [dx, dy] of [[-5, -20], [2, -22], [5, -19]]) {
    glow(ctx, x + dx * s, y + dy * s, 2.6 * s, '#b6ff3a', 0.8);
  }
}

function crag(ctx: Ctx, x: number, y: number, s: number, color: string, snow: boolean, blunt = false): void {
  shadowAt(ctx, x + 5 * s, y + 1, 14 * s, 5 * s, 0.3);
  const peaks = blunt
    ? [[-7, 15, 8], [5, 19, 9], [-1, 11, 7]]
    : [[-8, 20, 7], [6, 25, 8], [-1, 31, 8], [11, 15, 6]];
  for (const [dx, hgt, hw] of peaks) {
    const bx = x + dx * s;
    const tip = y - hgt * s;
    const lw = hw * s;
    const topW = blunt ? lw * 0.45 : 0;
    const L = shade(color, 0.22);
    const R = shade(color, -0.32);
    flat(ctx, [bx - topW, tip, bx - lw, y - 1 * s, bx + 1 * s, y + 2 * s, bx + 1 * s, tip + 2 * s], L);
    flat(ctx, [bx + topW, tip, bx + 1 * s, tip + 2 * s, bx + 1 * s, y + 2 * s, bx + lw, y - 2 * s], R);
    if (blunt) flat(ctx, [bx - topW, tip, bx + topW, tip, bx + 1 * s, tip + 2 * s], shade(color, 0.35));
    ctx.strokeStyle = rgba(shade(color, -0.6), 0.5);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(bx - lw * 0.4, y - hgt * s * 0.45);
    ctx.lineTo(bx - lw * 0.1, y - hgt * s * 0.3);
    ctx.stroke();
    polyPath(ctx, [bx - topW, tip, bx - lw, y - 1 * s, bx + 1 * s, y + 2 * s, bx + lw, y - 2 * s, bx + topW, tip]);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    if (snow && !blunt) {
      flat(ctx, [bx, tip, bx - lw * 0.38, tip + hgt * s * 0.32, bx + 1 * s, tip + hgt * s * 0.25, bx + lw * 0.35, tip + hgt * s * 0.36], '#f2f6f9');
    }
  }
}

function mound(ctx: Ctx, x: number, y: number, s: number, color: string): void {
  ctx.beginPath();
  ctx.ellipse(x, y, 22 * s, 9 * s, 0, Math.PI, 0);
  ctx.quadraticCurveTo(x, y + 4 * s, x - 22 * s, y);
  paint(ctx, color, x - 16 * s, y - 9 * s, x + 18 * s, y + 4 * s, 0, 0.25, -0.3);
}

function bush(ctx: Ctx, x: number, y: number, s: number, dark: string, light: string, berry: string | null): void {
  shadowAt(ctx, x + 2 * s, y + 1, 7 * s, 2.5 * s, 0.25);
  ball(ctx, x - 3 * s, y - 3 * s, 4 * s, 3.4 * s, dark, 0.7);
  ball(ctx, x + 3 * s, y - 3 * s, 4 * s, 3.4 * s, dark, 0.7);
  ball(ctx, x, y - 6 * s, 4.4 * s, 3.8 * s, light, 0.7);
  if (berry) {
    ctx.fillStyle = berry;
    for (const [dx, dy] of [[-3, -4], [2, -7], [4, -3]]) {
      ctx.beginPath();
      ctx.arc(x + dx * s, y + dy * s, 0.9 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function rock(ctx: Ctx, x: number, y: number, s: number, color: string): void {
  shadowAt(ctx, x + 2 * s, y + 1, 6 * s, 2.4 * s, 0.3);
  polyPath(ctx, [x - 5 * s, y, x - 4 * s, y - 4 * s, x - 1 * s, y - 6 * s, x + 3 * s, y - 5 * s, x + 5 * s, y - 1 * s, x + 2 * s, y + 1.2 * s]);
  paint(ctx, color, x - 5 * s, y - 6 * s, x + 5 * s, y + 1, 0.8);
}

function tuft(ctx: Ctx, x: number, y: number, s: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [dx, tx, ty] of [[-2, -4, -6], [0, 0, -7], [2, 4, -5.5], [-1, -2.5, -4], [1, 2.5, -4.5]]) {
    ctx.moveTo(x + dx * s, y);
    ctx.quadraticCurveTo(x + dx * s, y - 3 * s, x + tx * s, y + ty * s);
  }
  ctx.stroke();
}

function wisp(ctx: Ctx, x: number, y: number, s: number, color: string): void {
  const g = ctx.createRadialGradient(x, y - 3 * s, 0, x, y - 3 * s, 16 * s);
  g.addColorStop(0, rgba(color, 0.26));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y - 3 * s, 18 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function grave(ctx: Ctx, x: number, y: number, s: number): void {
  shadowAt(ctx, x + 2 * s, y + 1, 5 * s, 2 * s);
  ctx.beginPath();
  ctx.moveTo(x - 3.5 * s, y);
  ctx.lineTo(x - 3.5 * s, y - 7 * s);
  ctx.arc(x, y - 7 * s, 3.5 * s, Math.PI, 0);
  ctx.lineTo(x + 3.5 * s, y);
  ctx.closePath();
  paint(ctx, '#7a7e7a', x - 4 * s, y - 11 * s, x + 4 * s, y, 0.8);
}

function bubble(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = 'rgba(210,255,120,0.55)';
  ctx.strokeStyle = 'rgba(40,70,10,0.6)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.25, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function pipe(ctx: Ctx, x: number, y: number, s: number): void {
  shadowAt(ctx, x + 3 * s, y + 1, 7 * s, 2.5 * s);
  polyPath(ctx, [x - 3 * s, y, x - 3 * s, y - 13 * s, x + 3 * s, y - 13 * s, x + 3 * s, y]);
  paint(ctx, '#6e6458', x - 3 * s, y - 13 * s, x + 3 * s, y, 0.8);
  ball(ctx, x, y - 13 * s, 3.6 * s, 1.6 * s, '#857a6a', 0.8);
  ctx.fillStyle = '#9eff3a';
  ctx.beginPath();
  ctx.ellipse(x, y - 13 * s, 2.4 * s, 1 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a4036';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(x - 3 * s, y - 5 * s);
  ctx.lineTo(x + 3 * s, y - 5 * s);
  ctx.stroke();
}

function shard(ctx: Ctx, x: number, y: number, s: number): void {
  shadowAt(ctx, x + 2 * s, y + 1, 5 * s, 2 * s, 0.2);
  flat(ctx, [x, y - 12 * s, x - 3 * s, y, x, y + 1 * s], '#e8f6ff', 0.7);
  flat(ctx, [x, y - 12 * s, x, y + 1 * s, x + 3 * s, y - 1 * s], '#9cc8e4', 0.7);
  flat(ctx, [x + 4 * s, y - 7 * s, x + 2 * s, y, x + 6 * s, y - 1 * s], '#bfe0f2', 0.6);
}

function cactus(ctx: Ctx, x: number, y: number, s: number): void {
  shadowAt(ctx, x + 2 * s, y + 1, 5 * s, 2 * s);
  limb(ctx, [x, y, x, y - 13 * s], '#5f8a3a', 3 * s);
  limb(ctx, [x, y - 6 * s, x - 4 * s, y - 7 * s, x - 4 * s, y - 11 * s], '#5f8a3a', 2 * s);
  limb(ctx, [x, y - 8 * s, x + 4 * s, y - 9 * s, x + 4 * s, y - 12 * s], '#5f8a3a', 2 * s);
}

interface Prop {
  y: number;
  draw: () => void;
}

function bridgeDeck(ctx: Ctx, board: Board, state: GameState, x: number, y: number): void {
  const at = (xx: number, yy: number) => (xx < 0 || yy < 0 || xx >= state.width || yy >= state.height ? 'deep' : state.terrain[yy * state.width + xx]);
  const dry = (t: TerrainId) => !['water', 'deep'].includes(t);
  const alongX = dry(at(x - 1, y)) || dry(at(x + 1, y)) || !(dry(at(x, y - 1)) || dry(at(x, y + 1)));
  const lift = 5;
  const P = (a: number, b: number, up = lift) => {
    const p = alongX ? board.project(x + a, y + b) : board.project(x + b, y + a);
    return [p.x, p.y - up];
  };
  const q = 0.24;
  // Supports and side face.
  for (const a of [0.15, 0.85]) {
    const [px, py] = P(a, 1 - q, 0);
    limb(ctx, [px, py + 3, px, py - lift], '#4a3020', 2.2);
  }
  const deck = [...P(0, q), ...P(1, q), ...P(1, 1 - q), ...P(0, 1 - q)];
  const side = [...P(0, 1 - q), ...P(1, 1 - q), ...P(1, 1 - q, 1), ...P(0, 1 - q, 1)];
  flat(ctx, side, '#4a3020', 0.8);
  polyPath(ctx, deck);
  paint(ctx, '#9a6e40', deck[0], deck[1], deck[4], deck[5], 0.9);
  ctx.strokeStyle = 'rgba(50,30,15,0.6)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let k = 1; k < 7; k++) {
    const [ax, ay] = P(k / 7, q);
    const [bx, by] = P(k / 7, 1 - q);
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
  ctx.stroke();
  for (const b of [q, 1 - q]) {
    const [ax, ay] = P(0, b, lift + 6);
    const [bx, by] = P(1, b, lift + 6);
    for (const a of [0, 0.5, 1]) {
      const [px, py] = P(a, b, lift + 6);
      limb(ctx, [px, py, px, py + 6], '#6a4a2a', 1.4);
    }
    limb(ctx, [ax, ay, bx, by], '#7a5432', 1.4);
  }
}

function tileProps(state: GameState, board: Board, x: number, y: number, props: Prop[], ctx: Ctx): void {
  const t = state.terrain[y * state.width + x];
  const th = THEMES[state.theme];
  const r = rand(x * 7919 + y * 104729 + 17);
  const at = (fx: number, fy: number) => board.project(x + fx, y + fy);
  const add = (fx: number, fy: number, f: (px: number, py: number) => void) => {
    const p = at(fx, fy);
    props.push({ y: p.y, draw: () => f(p.x, p.y) });
  };
  const [ld, ll] = th.leaf;
  const themeId = state.theme;
  const hasStructure = state.structures.some((s) => s.x === x && s.y === y);
  if (t === 'bridge') {
    props.push({ y: at(0.5, 0.5).y - 0.1, draw: () => bridgeDeck(ctx, board, state, x, y) });
    return;
  }
  if (hasStructure) return;
  const jit = () => (r() - 0.5) * 0.14;
  switch (t) {
    case 'forest': {
      const slots = [[0.3, 0.28], [0.72, 0.3], [0.28, 0.7], [0.7, 0.72], [0.5, 0.5]];
      const n = 4 + (r() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const [fx, fy] = slots[k];
        const s = 0.75 + r() * 0.35;
        const kind = r();
        add(fx + jit(), fy + jit(), (px, py) => {
          if (themeId === 'freljord') treeConifer(ctx, px, py, s, ld, ll, true);
          else if (themeId === 'shadow') treeDead(ctx, px, py, s, ld, r);
          else if (themeId === 'shurima') treePalm(ctx, px, py, s, ld, ll);
          else if (themeId === 'zaun') kind < 0.55 ? shroom(ctx, px, py, s, kind < 0.3 ? '#4a7a5a' : '#6a4a7a') : treeRound(ctx, px, py, s * 0.9, '#3a4a24', '#5a6a30', null);
          else if (themeId === 'ionia') kind < 0.55 ? treeRound(ctx, px, py, s, ld, ll, null) : treeRound(ctx, px, py, s, '#3f6e2a', '#6a9a40', null);
          else if (kind < 0.3) treeConifer(ctx, px, py, s, '#244a2a', '#3c6e3a', false);
          else treeRound(ctx, px, py, s, ld, ll, kind > 0.75 ? '#c8302a' : null);
        });
      }
      break;
    }
    case 'mountain': {
      const blunt = themeId === 'shurima';
      add(0.48 + jit(), 0.52 + jit(), (px, py) => crag(ctx, px, py, 0.95 + r() * 0.2, th.crag, th.snow, blunt));
      if (r() < 0.7) add(0.25, 0.75, (px, py) => crag(ctx, px, py, 0.55 + r() * 0.15, th.crag, th.snow, blunt));
      if (r() < 0.6) add(0.78, 0.72, (px, py) => crag(ctx, px, py, 0.5 + r() * 0.15, th.crag, th.snow, blunt));
      break;
    }
    case 'hills': {
      const hc = th.ground.hill[1];
      add(0.5, 0.55, (px, py) => mound(ctx, px, py, 0.95, hc));
      add(0.3, 0.35, (px, py) => mound(ctx, px, py, 0.55, shade(hc, -0.05)));
      if (r() < 0.6) add(0.72, 0.75, (px, py) => rock(ctx, px, py, 0.8, th.crag));
      if (r() < 0.6) add(0.25 + jit(), 0.7, (px, py) => tuft(ctx, px, py, 1, shade(th.ground.grass[0], -0.2)));
      break;
    }
    case 'plains': {
      const roll = r();
      const fx = 0.25 + r() * 0.5;
      const fy = 0.25 + r() * 0.5;
      if (roll < 0.12) add(fx, fy, (px, py) => rock(ctx, px, py, 0.8 + r() * 0.4, th.crag));
      else if (roll < 0.26 && themeId !== 'freljord') add(fx, fy, (px, py) => bush(ctx, px, py, 1, shade(ld, -0.1), ll, r() < 0.35 ? '#c8302a' : null));
      else if (roll < 0.46) add(fx, fy, (px, py) => tuft(ctx, px, py, 1, shade(th.ground.grass[0], -0.25)));
      else if (roll < 0.52 && themeId === 'shadow') add(fx, fy, (px, py) => grave(ctx, px, py, 1));
      else if (roll < 0.52 && themeId === 'zaun') add(fx, fy, (px, py) => pipe(ctx, px, py, 0.9));
      break;
    }
    case 'sand': {
      const roll = r();
      if (roll < 0.15) add(0.3 + r() * 0.4, 0.3 + r() * 0.4, (px, py) => cactus(ctx, px, py, 1));
      else if (roll < 0.3) add(0.3 + r() * 0.4, 0.3 + r() * 0.4, (px, py) => rock(ctx, px, py, 0.8, '#b88a5c'));
      const p = at(0.5, 0.5);
      props.push({
        y: p.y - 50,
        draw: () => {
          ctx.strokeStyle = 'rgba(120,85,40,0.28)';
          ctx.lineWidth = 1;
          for (let k = 0; k < 3; k++) {
            const a = at(0.15, 0.25 + k * 0.25);
            const b = at(0.85, 0.2 + k * 0.25);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 4, b.x, b.y);
            ctx.stroke();
          }
        },
      });
      break;
    }
    case 'ice':
      if (r() < 0.4) add(0.3 + r() * 0.4, 0.3 + r() * 0.4, (px, py) => shard(ctx, px, py, 0.8 + r() * 0.4));
      break;
    case 'mist':
      add(0.35, 0.4, (px, py) => wisp(ctx, px, py, 1, '#7dffd0'));
      add(0.68, 0.68, (px, py) => wisp(ctx, px, py, 0.8, '#7dffd0'));
      if (r() < 0.3) add(0.5 + jit(), 0.5 + jit(), (px, py) => grave(ctx, px, py, 0.9));
      break;
    case 'sludge': {
      for (let k = 0; k < 3; k++) {
        const fx = 0.2 + r() * 0.6;
        const fy = 0.2 + r() * 0.6;
        const rr = 1.5 + r() * 2.5;
        add(fx, fy, (px, py) => bubble(ctx, px, py, rr));
      }
      if (r() < 0.25) add(0.75, 0.3, (px, py) => pipe(ctx, px, py, 1));
      break;
    }
    case 'water':
      if (themeId === 'ionia' && r() < 0.25) {
        add(0.3 + r() * 0.4, 0.3 + r() * 0.4, (px, py) => {
          ctx.fillStyle = '#4f8a3a';
          ctx.beginPath();
          ctx.ellipse(px, py, 4, 2, 0, 0.3, Math.PI * 2 - 0.3);
          ctx.lineTo(px, py);
          ctx.fill();
          ball(ctx, px + 1, py - 1.5, 1.6, 1.4, '#f4b8cf', 0.5);
        });
      } else if (r() < 0.06) add(0.5, 0.5, (px, py) => rock(ctx, px, py, 0.9, th.crag));
      break;
    case 'road':
      if (r() < 0.15) add(0.3 + r() * 0.4, 0.3 + r() * 0.4, (px, py) => rock(ctx, px, py, 0.4, th.crag));
      break;
    default:
      break;
  }
}

/** Carved glyphs on the stone frame (Runeterran sigils instead of Gielinor's runes). */
function glyph(ctx: Ctx, kind: number, x: number, y: number, s: number): void {
  ctx.beginPath();
  switch (kind % 6) {
    case 0:
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.moveTo(x + s * 0.35, y);
      ctx.arc(x, y, s * 0.35, 0, Math.PI * 2);
      break;
    case 1:
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
        const px = x + Math.cos(a) * s;
        const py = y + Math.sin(a) * s;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      break;
    case 2:
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = x + Math.cos(a) * s;
        const py = y + Math.sin(a) * s;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.moveTo(x, y - s * 0.5);
      ctx.lineTo(x, y + s * 0.5);
      break;
    case 3:
      ctx.arc(x, y, s, Math.PI * 0.25, Math.PI * 1.75);
      ctx.arc(x + s * 0.45, y, s * 0.72, Math.PI * 1.6, Math.PI * 0.4, true);
      break;
    case 4:
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s * 0.85, y + s * 0.6);
      ctx.lineTo(x - s * 0.85, y + s * 0.6);
      ctx.closePath();
      ctx.moveTo(x + s * 0.2, y + s * 0.1);
      ctx.arc(x, y + s * 0.1, s * 0.2, 0, Math.PI * 2);
      break;
    default:
      ctx.moveTo(x - s, y - s * 0.7);
      ctx.lineTo(x + s * 0.2, y + s);
      ctx.moveTo(x - s * 0.3, y - s);
      ctx.lineTo(x + s * 0.7, y + s * 0.6);
      ctx.moveTo(x + s * 0.4, y - s);
      ctx.lineTo(x + s, y + s * 0.1);
      break;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.translate(s * 0.12, s * 0.12);
  ctx.strokeStyle = 'rgba(255,250,235,0.35)';
  ctx.lineWidth = s * 0.28;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(55,45,35,0.55)';
  ctx.lineWidth = s * 0.24;
  ctx.stroke();
}

export interface BoardLayer {
  canvas: HTMLCanvasElement;
  board: Board;
}

/** Renders the static isometric board: frame, painted ground and props. */
export function buildBoard(state: GameState): BoardLayer {
  const board = new Board(state.width, state.height);
  const th = THEMES[state.theme];
  const c = document.createElement('canvas');
  c.width = board.pixelW;
  c.height = board.pixelH;
  const ctx = c.getContext('2d')!;
  const b = board.border;
  const G = state.width * state.height > 500 ? 26 : 32;
  const ground = paintGround(state, G, b);

  // Front thickness of the floating board.
  const W = board.project(-b, state.height + b);
  const S = board.project(state.width + b, state.height + b);
  const E = board.project(state.width + b, -b);
  const d = board.depth;
  const stone = th.stone;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.filter = 'blur(10px)';
  polyPath(ctx, [W.x, W.y + 8, S.x, S.y + 8, E.x, E.y + 8, E.x, E.y + d + 14, S.x, S.y + d + 14, W.x, W.y + d + 14]);
  ctx.fill();
  ctx.filter = 'none';
  polyPath(ctx, [W.x, W.y, S.x, S.y, S.x, S.y + d, W.x, W.y + d]);
  paint(ctx, shade(stone, -0.3), W.x, W.y, S.x, S.y + d, 1, 0.1, -0.3);
  polyPath(ctx, [S.x, S.y, E.x, E.y, E.x, E.y + d, S.x, S.y + d]);
  paint(ctx, shade(stone, -0.48), S.x, S.y, E.x, E.y + d, 1, 0.1, -0.3);
  // Block seams on the front faces.
  ctx.strokeStyle = 'rgba(30,25,20,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k <= state.width + 1; k++) {
    const p = board.project(-b + k + (b % 1), state.height + b);
    if (p.x >= S.x) break;
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y + d);
  }
  for (let k = 0; k <= state.height + 1; k++) {
    const p = board.project(state.width + b, state.height + b - k - (b % 1));
    if (p.x <= S.x) continue;
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y + d);
  }
  ctx.stroke();

  // Ground (square texture projected onto the diamond).
  const k = 1 / G;
  ctx.save();
  ctx.setTransform((TW / 2) * k, (TH / 2) * k, -(TW / 2) * k, (TH / 2) * k, board.ox, board.oy);
  ctx.translate(-b * G, -b * G);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(ground, 0, 0);
  // Glyphs carved into the frame, one per segment.
  const gs = G * 0.24;
  const mid = (b * G) / 2;
  let n = 0;
  for (let i = 0; i < state.width; i++) {
    glyph(ctx, Math.floor(hash(i, 1, 5) * 6) + n++, (i + 0.5 + b) * G, mid, gs);
    glyph(ctx, Math.floor(hash(i, 2, 5) * 6) + n++, (i + 0.5 + b) * G, (state.height + b) * G + mid, gs);
  }
  for (let j = 0; j < state.height; j++) {
    glyph(ctx, Math.floor(hash(3, j, 5) * 6) + n++, mid, (j + 0.5 + b) * G, gs);
    glyph(ctx, Math.floor(hash(4, j, 5) * 6) + n++, (state.width + b) * G + mid, (j + 0.5 + b) * G, gs);
  }
  // Soft inner shadow under the raised frame (top-left edges).
  const sh = ctx.createLinearGradient(0, b * G, 0, b * G + G * 0.35);
  sh.addColorStop(0, 'rgba(0,0,0,0.35)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(b * G, b * G, state.width * G, G * 0.35);
  const sh2 = ctx.createLinearGradient(b * G, 0, b * G + G * 0.35, 0);
  sh2.addColorStop(0, 'rgba(0,0,0,0.35)');
  sh2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh2;
  ctx.fillRect(b * G, b * G, G * 0.35, state.height * G);
  ctx.restore();

  // Props, back to front.
  const props: Prop[] = [];
  for (let y = 0; y < state.height; y++) for (let x = 0; x < state.width; x++) tileProps(state, board, x, y, props, ctx);
  props.sort((p, q) => p.y - q.y);
  for (const p of props) p.draw();
  return { canvas: c, board };
}

// ------------------------------------------------------------------ structures

function isoPt(cx: number, cy: number, a: number, b: number, up = 0): [number, number] {
  return [cx + (a - b) * (TW / 2), cy + (a + b) * (TH / 2) - up];
}

/** Cottage with gabled (or flat) roof, centred at a ground point; extents in tiles. */
function cottage(ctx: Ctx, cx: number, cy: number, wx: number, wy: number, h: number, roofH: number, wall: string, roof: string, snowy: boolean): void {
  const P = (a: number, b: number, up = 0) => isoPt(cx, cy, a, b, up);
  shadowAt(ctx, cx + 4, cy + 2, (wx + wy) * 36, (wx + wy) * 16, 0.25);
  // Walls.
  poly(ctx, [...P(-wx, wy), ...P(wx, wy), ...P(wx, wy, h), ...P(-wx, wy, h)], shade(wall, -0.05), 0.9);
  poly(ctx, [...P(wx, wy), ...P(wx, -wy), ...P(wx, -wy, h), ...P(wx, wy, h)], shade(wall, -0.3), 0.9);
  // Door and window.
  const [dx, dy] = P(-wx * 0.2, wy);
  flat(ctx, [dx - 2, dy + 1, dx + 2, dy + 3, dx + 2, dy - 5, dx - 2, dy - 7], '#3a2416', 0.6);
  const [wx2, wy2] = P(wx, 0, h * 0.55);
  flat(ctx, [wx2 - 1.5, wy2 - 2, wx2 + 1.5, wy2 - 3.5, wx2 + 1.5, wy2 + 0.5, wx2 - 1.5, wy2 + 2], '#f2d27a', 0.5);
  const o = 0.06;
  if (roofH <= 0) {
    poly(ctx, [...P(-wx - o, -wy - o, h), ...P(wx + o, -wy - o, h), ...P(wx + o, wy + o, h), ...P(-wx - o, wy + o, h)], roof, 0.9);
    ball(ctx, ...P(0, 0, h + 3), wx * 22, wx * 16, shade(roof, 0.15), 0.8);
    return;
  }
  // Back roof plane, gable end, front roof plane (ridge runs along +x).
  poly(ctx, [...P(-wx - o, -wy - o, h), ...P(wx + o, -wy - o, h), ...P(wx + o, 0, h + roofH), ...P(-wx - o, 0, h + roofH)], shade(roof, -0.25), 0.9);
  poly(ctx, [...P(wx, wy, h), ...P(wx, -wy, h), ...P(wx, 0, h + roofH)], shade(wall, -0.22), 0.9);
  poly(ctx, [...P(-wx - o, wy + o, h), ...P(wx + o, wy + o, h), ...P(wx + o, 0, h + roofH), ...P(-wx - o, 0, h + roofH)], roof, 0.9);
  if (snowy) {
    flat(ctx, [...P(-wx - o, 0, h + roofH), ...P(wx + o, 0, h + roofH), ...P(wx + o, wy * 0.45, h + roofH * 0.55), ...P(-wx - o, wy * 0.45, h + roofH * 0.55)], '#f2f6f9');
  }
}

function flag(ctx: Ctx, x: number, y: number, h: number, color: string, t: number): void {
  limb(ctx, [x, y, x, y - h], '#3b2a1a', 1.3);
  const w = Math.sin(t * 4 + x) * 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 0.5, y - h);
  ctx.quadraticCurveTo(x + 6, y - h - 1 + w, x + 12, y - h + 1 + w * 1.4);
  ctx.lineTo(x + 12, y - h + 7 + w * 1.4);
  ctx.quadraticCurveTo(x + 6, y - h + 5 + w, x + 0.5, y - h + 7);
  ctx.closePath();
  paint(ctx, color, x, y - h, x + 12, y - h + 8, 0.8);
}

function nexus(ctx: Ctx, cx: number, cy: number, col: string | null, t: number, stone: string): void {
  const c = col ?? '#a8b0b8';
  // Stone dais.
  shadowAt(ctx, cx + 3, cy + 3, 27, 12, 0.3);
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 24, 11, 0, 0, Math.PI);
  ctx.lineTo(cx - 24, cy - 1);
  ctx.ellipse(cx, cy - 1, 24, 11, 0, Math.PI, 0, true);
  ctx.closePath();
  paint(ctx, shade(stone, -0.35), cx - 24, cy, cx + 24, cy + 13, 0.9);
  ctx.beginPath();
  ctx.ellipse(cx, cy - 1, 24, 11, 0, 0, Math.PI * 2);
  paint(ctx, stone, cx - 20, cy - 12, cx + 20, cy + 10, 0.9);
  ctx.beginPath();
  ctx.ellipse(cx, cy - 1, 15, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = rgba(shade(c, -0.5), 0.85);
  ctx.fill();
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + cx * 0.1);
  glow(ctx, cx, cy - 1, 18, c, col ? 0.5 + 0.3 * pulse : 0.25);
  // Rune ring.
  ctx.save();
  ctx.strokeStyle = rgba(shade(c, 0.4), col ? 0.85 : 0.4);
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = -t * 8;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 1, 19, 8.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Standing stones.
  for (const a of [Math.PI * 1.15, Math.PI * 1.85, Math.PI * 0.35, Math.PI * 0.65]) {
    const sx = cx + Math.cos(a) * 21;
    const sy = cy - 1 + Math.sin(a) * 9.5;
    poly(ctx, [sx - 2.5, sy, sx - 2, sy - 11, sx, sy - 13, sx + 2, sy - 11, sx + 2.5, sy], shade(stone, -0.1), 0.8);
    ctx.fillStyle = rgba(c, col ? 0.9 : 0.4);
    ctx.fillRect(sx - 0.8, sy - 9, 1.6, 3);
  }
  // Beam.
  if (col) {
    const g = ctx.createLinearGradient(0, cy - 100, 0, cy);
    g.addColorStop(0, rgba(c, 0));
    g.addColorStop(0.6, rgba(c, 0.25 + 0.15 * pulse));
    g.addColorStop(1, rgba(shade(c, 0.5), 0.55));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 1);
    ctx.lineTo(cx - 5, cy - 100);
    ctx.lineTo(cx + 5, cy - 100);
    ctx.lineTo(cx + 9, cy - 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Floating crystal.
  const fy = cy - 22 + Math.sin(t * 2 + cx) * 2;
  glow(ctx, cx, fy, 16, c, col ? 0.7 : 0.3);
  flat(ctx, [cx, fy - 13, cx - 7, fy, cx, fy + 2], shade(c, 0.45), 0);
  flat(ctx, [cx, fy - 13, cx, fy + 2, cx + 7, fy], shade(c, -0.15), 0);
  flat(ctx, [cx - 7, fy, cx, fy + 2, cx, fy + 11], shade(c, 0.1), 0);
  flat(ctx, [cx, fy + 2, cx + 7, fy, cx, fy + 11], shade(c, -0.4), 0);
  polyPath(ctx, [cx, fy - 13, cx + 7, fy, cx, fy + 11, cx - 7, fy]);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(cx - 2.2, fy - 4, 1.2, 3, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function hexgate(ctx: Ctx, cx: number, cy: number, col: string | null, t: number, stone: string, themeId: MapTheme): void {
  const c = col ?? '#9aa2aa';
  const r = 13;
  const h = 46;
  shadowAt(ctx, cx + 8, cy + 3, 22, 9, 0.32);
  // Tower body.
  const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
  g.addColorStop(0, shade(stone, 0.05));
  g.addColorStop(0.35, shade(stone, -0.1));
  g.addColorStop(1, shade(stone, -0.55));
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - h);
  ctx.lineTo(cx - r, cy);
  ctx.ellipse(cx, cy, r, r / 2, 0, Math.PI, 0, true);
  ctx.lineTo(cx + r, cy - h);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(20,15,10,0.35)';
  ctx.lineWidth = 0.7;
  for (let k = 1; k < 7; k++) {
    const yy = cy - k * 6.5;
    ctx.beginPath();
    ctx.ellipse(cx, yy, r, r / 2, 0, 0, Math.PI);
    ctx.stroke();
    for (let q = 0; q < 4; q++) {
      const a = ((q + (k % 2) * 0.5) / 4) * Math.PI;
      const x = cx + Math.cos(a) * r;
      const y = yy + (Math.sin(a) * r) / 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 6.5);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Door and hex window.
  flat(ctx, [cx - 3, cy + 6, cx - 3, cy - 3, cx, cy - 6, cx + 3, cy - 3, cx + 3, cy + 6], '#2a1d14', 0.8);
  glow(ctx, cx, cy - 28, 6, c, 0.8);
  // Crenellated top.
  const top = cy - h;
  ctx.beginPath();
  ctx.ellipse(cx, top, r + 2, (r + 2) / 2, 0, 0, Math.PI * 2);
  paint(ctx, shade(stone, -0.15), cx - r, top - 7, cx + r, top + 7, 1);
  for (let q = 0; q < 7; q++) {
    const a = Math.PI * (0.05 + (q / 6) * 0.9);
    const x = cx + Math.cos(a) * (r + 1);
    const y = top + (Math.sin(a) * (r + 1)) / 2;
    poly(ctx, [x - 2, y + 1, x - 2, y - 4, x + 2, y - 4, x + 2, y + 1], shade(stone, -0.05 - Math.cos(a) * 0.2), 0.7);
  }
  // Hextech ring with crystal core.
  const fy = top - 14 + Math.sin(t * 1.8 + cx) * 1.5;
  glow(ctx, cx, fy, 20, c, col ? 0.6 : 0.25);
  ctx.save();
  ctx.translate(cx, fy);
  const spin = t * 1.4;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11 * Math.abs(Math.cos(spin)) + 2, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = themeId === 'zaun' ? '#8a8a6a' : '#d9b04a';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
  flat(ctx, [cx, fy - 7, cx - 4.5, fy, cx, fy + 7, cx + 4.5, fy], c, 0.8);
  flat(ctx, [cx, fy - 7, cx - 4.5, fy, cx, fy], shade(c, 0.5));
  if (col) flag(ctx, cx + r - 2, top - 4, 16, col, t);
}

/**
 * Draws a Nexus, Village or Hexgate on its tile. `(cx, cy)` is the tile centre in board pixels,
 * `t` is time in seconds for subtle animation.
 */
export function drawStructure(ctx: Ctx, kind: StructureKind, ownerColor: string | null, cx: number, cy: number, t: number, themeId: MapTheme): void {
  const th = THEMES[themeId];
  ctx.save();
  if (kind === 'nexus') nexus(ctx, cx, cy, ownerColor, t, th.stone);
  else if (kind === 'hexgate') hexgate(ctx, cx, cy, ownerColor, t, shade(th.stone, -0.35), themeId);
  else {
    const flatRoof = themeId === 'shurima';
    const snowy = themeId === 'freljord';
    const houses: [number, number, number, number, number][] = [
      [-0.2, -0.16, 0.13, 0.11, 9],
      [0.2, -0.02, 0.12, 0.1, 8],
      [-0.1, 0.22, 0.11, 0.09, 7],
    ];
    for (const [a, b, wx, wy, hh] of houses) {
      const [x, y] = isoPt(cx, cy, a, b);
      cottage(ctx, x, y, wx, wy, hh, flatRoof ? 0 : 8, th.wall, th.roof, snowy);
    }
    if (themeId === 'zaun') glow(ctx, ...isoPt(cx, cy, 0.25, -0.05, 26), 7, '#9eff3a', 0.4);
    if (ownerColor) flag(ctx, ...isoPt(cx, cy, 0.3, 0.3), 22, ownerColor, t);
  }
  ctx.restore();
}

/** Small top-down preview of a map (for the skirmish setup screen). */
export function mapPreview(state: GameState, tile = 6): HTMLCanvasElement {
  const c = paintGround(state, tile, 0);
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const t = state.terrain[y * state.width + x];
      if (t === 'forest' || t === 'mountain') {
        ctx.fillStyle = t === 'forest' ? rgba(THEMES[state.theme].leaf[0], 0.75) : rgba(THEMES[state.theme].crag, 0.85);
        ctx.beginPath();
        ctx.arc((x + 0.5) * tile, (y + 0.5) * tile, tile * 0.38, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === 'bridge') {
        ctx.fillStyle = '#8a5a2b';
        ctx.fillRect(x * tile + tile * 0.15, y * tile + tile * 0.15, tile * 0.7, tile * 0.7);
      }
    }
  }
  for (const s of state.structures) {
    ctx.fillStyle = s.kind === 'nexus' ? '#b04aff' : s.kind === 'hexgate' ? '#2ad0ff' : '#fff6d8';
    ctx.strokeStyle = s.owner === null ? '#111' : state.players[s.owner].color;
    ctx.lineWidth = 1;
    ctx.fillRect(s.x * tile + 0.5, s.y * tile + 0.5, tile - 1, tile - 1);
    ctx.strokeRect(s.x * tile + 0.5, s.y * tile + 0.5, tile - 1, tile - 1);
  }
  for (const u of state.units) {
    ctx.fillStyle = state.players[u.owner].color;
    ctx.beginPath();
    ctx.arc(u.x * tile + tile / 2, u.y * tile + tile / 2, tile * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/** Cached deep-space backdrop the board floats on. */
export function starfield(w: number, h: number, themeId: MapTheme): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  g.addColorStop(0, '#11141d');
  g.addColorStop(1, '#05060a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const neb = THEMES[themeId].nebula;
  const r = rand(Math.round(w * 13 + h));
  for (let i = 0; i < 5; i++) {
    const x = r() * w;
    const y = r() * h;
    const rr = (0.15 + r() * 0.25) * Math.max(w, h);
    const ng = ctx.createRadialGradient(x, y, 0, x, y, rr);
    ng.addColorStop(0, rgba(i % 2 ? neb : mix(neb, '#3a2a6a', 0.5), 0.12));
    ng.addColorStop(1, rgba(neb, 0));
    ctx.fillStyle = ng;
    ctx.fillRect(0, 0, w, h);
  }
  const count = Math.round((w * h) / 2600);
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * h;
    const b = r();
    const a = 0.25 + b * 0.7;
    ctx.fillStyle = `rgba(${200 + r() * 55},${210 + r() * 45},255,${a})`;
    const s = b > 0.97 ? 1.6 : b > 0.85 ? 1.1 : 0.7;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    if (b > 0.985) glow(ctx, x, y, 5, '#cfe0ff', 0.35);
  }
  return c;
}
