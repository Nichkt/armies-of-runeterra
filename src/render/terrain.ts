import type { GameState, MapTheme, StructureKind, TerrainId } from '../core/types';
import { Board } from './iso';
import { boulder, conifer, cragPeaks, deadTree, deciduous, drawSprite, grass, groundShadow, mushroom, palm, propSprite, shrub } from './flora';
import { oilPaint } from './oil';
import { renderModel, PX } from './m3/render';
import { CORE_Y, inhibitorModel, nexusModel, turretModel } from './m3/structures';
import { ball, fbm, flat, glow, hash, hexRgb, limb, mix, paint, polyPath, rand, rgba, shade, vnoise, type Ctx } from './paint';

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
  bilgewater: theme(
    { grass: ['#557a32', '#7ba24a'], forest: ['#3e6a2a', '#5c8a3a'], sand: ['#d6c08a', '#efdcab'], road: ['#8a7458', '#a89070'], water: ['#1f8a96', '#3cb8c0'], deep: ['#0f5a78', '#1a7090'] },
    { shore: '#eadbb0', stone: '#9c8a70', roof: '#7a3a2a', wall: '#8a6a48', crag: '#8a8070', snow: false, leaf: ['#2f7a3a', '#6ab04a'], nebula: '#0f5a6a' },
  ),
  piltover: theme(
    { grass: ['#5d8a3a', '#86b258'], forest: ['#4e7a32', '#6e9a48'], hill: ['#6a9446', '#92b866'], road: ['#b0a48a', '#d2c6a8'], rock: ['#8a8478', '#aaa498'], water: ['#3478a8', '#58a2cc'] },
    { shore: '#dccfa6', stone: '#d8c8a0', roof: '#2f5d8a', wall: '#e8dcc0', crag: '#a8a294', snow: false, leaf: ['#3a7a34', '#7ab854'], nebula: '#7a5a1a' },
  ),
  noxus: theme(
    { grass: ['#4c4030', '#6a5a40'], forest: ['#3a3424', '#544a32'], hill: ['#5a4a36', '#7a6648'], rock: ['#3e3a38', '#5a5450'], road: ['#5a4e48', '#766a60'], water: ['#3a3e4a', '#545a68'], deep: ['#22262e', '#30363e'] },
    { shore: '#7a6a58', stone: '#6a6260', roof: '#8a1a1e', wall: '#4a4240', crag: '#5a5250', snow: false, leaf: ['#3a3a22', '#5c5630'], nebula: '#5a1010' },
  ),
  bandle: theme(
    { grass: ['#4f9a34', '#86cc52'], forest: ['#3e8a32', '#6ab848'], hill: ['#5aa23e', '#8cd25a'], road: ['#c0a070', '#dcc08e'], water: ['#3a9ac8', '#6ac4e8'] },
    { shore: '#e8dca0', stone: '#d8c4a0', roof: '#e07a3a', wall: '#f2e2b8', crag: '#a89a84', snow: false, leaf: ['#3f8a2a', '#9ad85a'], nebula: '#3a5a9a' },
  ),
  icathia: theme(
    { grass: ['#4a3a50', '#6a5472'], forest: ['#3e2e48', '#58406a'], hill: ['#564060', '#765a82'], rock: ['#3a3048', '#584a68'], road: ['#6a5a6a', '#8a7a88'], sand: ['#8a6a78', '#a88a96'], water: ['#3a2a5a', '#5a3a8a'], deep: ['#1e1238', '#2e1a52'] },
    { shore: '#9a7a8a', stone: '#7a6a7a', roof: '#4a1a6a', wall: '#6a5a6a', crag: '#5a4a6a', snow: false, leaf: ['#5a2a6a', '#b04ab0'], nebula: '#4a0a6a' },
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

/** Off while props are painted into cached sprites (their shadows are drawn on the ground). */
let castShadows = true;

function shadowAt(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.28): void {
  if (!castShadows) return;
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function mound(ctx: Ctx, x: number, y: number, s: number, color: string): void {
  ctx.beginPath();
  ctx.ellipse(x, y, 22 * s, 9 * s, 0, Math.PI, 0);
  ctx.quadraticCurveTo(x, y + 4 * s, x - 22 * s, y);
  paint(ctx, color, x - 16 * s, y - 9 * s, x + 18 * s, y + 4 * s, 0, 0.25, -0.3);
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

function crystal(ctx: Ctx, x: number, y: number, s: number, a: string, b: string): void {
  shadowAt(ctx, x + 2 * s, y + 1, 6 * s, 2.2 * s, 0.25);
  flat(ctx, [x, y - 15 * s, x - 3.5 * s, y, x, y + 1 * s], a, 0.7);
  flat(ctx, [x, y - 15 * s, x, y + 1 * s, x + 3.5 * s, y - 1 * s], b, 0.7);
  flat(ctx, [x - 5 * s, y - 8 * s, x - 6 * s, y, x - 3 * s, y], b, 0.6);
  glow(ctx, x, y - 6 * s, 9 * s, a, 0.35);
}

function lamp(ctx: Ctx, x: number, y: number, s: number): void {
  shadowAt(ctx, x + 2 * s, y + 1, 4 * s, 1.6 * s);
  limb(ctx, [x, y, x, y - 18 * s], '#3a3a40', 1.6 * s);
  limb(ctx, [x, y - 18 * s, x + 3 * s, y - 19 * s], '#3a3a40', 1.2 * s);
  ball(ctx, x + 3.5 * s, y - 17 * s, 2 * s, 2.4 * s, '#f6e08a', 0.5);
  glow(ctx, x + 3.5 * s, y - 17 * s, 9 * s, '#6ad8ff', 0.55);
}

function barrel(ctx: Ctx, x: number, y: number, s: number): void {
  shadowAt(ctx, x + 2 * s, y + 1, 6 * s, 2.2 * s);
  polyPath(ctx, [x - 4 * s, y, x - 4.6 * s, y - 5 * s, x - 4 * s, y - 10 * s, x + 4 * s, y - 10 * s, x + 4.6 * s, y - 5 * s, x + 4 * s, y]);
  paint(ctx, '#8a5a32', x - 5 * s, y - 10 * s, x + 5 * s, y, 0.8);
  ctx.strokeStyle = '#3a3030';
  ctx.lineWidth = 0.9 * s;
  ctx.beginPath();
  ctx.moveTo(x - 4.5 * s, y - 3 * s);
  ctx.lineTo(x + 4.5 * s, y - 3 * s);
  ctx.moveTo(x - 4.5 * s, y - 7 * s);
  ctx.lineTo(x + 4.5 * s, y - 7 * s);
  ctx.stroke();
  ball(ctx, x, y - 10 * s, 4 * s, 1.5 * s, '#a07040', 0.5);
}

function spikes(ctx: Ctx, x: number, y: number, s: number): void {
  shadowAt(ctx, x + 2 * s, y + 1, 8 * s, 2.4 * s);
  limb(ctx, [x - 7 * s, y - 1 * s, x + 7 * s, y + 1 * s], '#4a3a2a', 1.6 * s);
  for (const dx of [-5, 0, 5]) limb(ctx, [x + dx * s, y, x + (dx + 2) * s, y - 11 * s], '#5a4632', 1.4 * s);
  // Trifarian banner.
  limb(ctx, [x + 8 * s, y, x + 8 * s, y - 20 * s], '#2a2a2a', 1.2 * s);
  flat(ctx, [x + 8 * s, y - 20 * s, x + 15 * s, y - 19 * s, x + 14 * s, y - 12 * s, x + 8 * s, y - 13 * s], '#a01a1e', 0.6);
}

function flower(ctx: Ctx, x: number, y: number, s: number, petal: string): void {
  limb(ctx, [x, y, x, y - 6 * s], '#3a7a2a', 0.9 * s);
  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5;
    ball(ctx, x + Math.cos(a) * 2 * s, y - 6 * s + Math.sin(a) * 1.4 * s, 1.6 * s, 1.3 * s, petal, 0.4);
  }
  ball(ctx, x, y - 6 * s, 1 * s, 0.9 * s, '#ffe066', 0.3);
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

/** One painted forest tree for the map's region (cached sprite + live ground shadow). */
function forestTree(ctx: Ctx, themeId: MapTheme, ld: string, ll: string, kind: number, v: number, px: number, py: number, s: number, flip: boolean, flatK: number): void {
  const seed = 101 + v * 37;
  let key: string;
  let paintFn: (c: Ctx, x: number, y: number) => void;
  let extra: (() => void) | null = null;
  const tree = (dark: string, light: string, dots: string | null = null, bark?: string) => {
    key = `tree|${dark}|${light}|${dots}|${bark}|${v}`;
    paintFn = (c, x, y) => deciduous(c, x, y, { dark, light, dots, bark, seed });
  };
  const pine = (dark: string, light: string, snow: boolean) => {
    key = `pine|${dark}|${light}|${snow}|${v}`;
    paintFn = (c, x, y) => conifer(c, x, y, { dark, light, snow, seed });
  };
  const dead = (bark: string) => {
    key = `dead|${bark}|${v}`;
    paintFn = (c, x, y) => deadTree(c, x, y, { bark, seed });
  };
  const palmT = () => {
    key = `palm|${ld}|${ll}|${v}`;
    paintFn = (c, x, y) => palm(c, x, y, { dark: ld, light: ll, seed });
  };
  const shroomT = (cap: string, glowCol: string) => {
    key = `shroom|${cap}|${glowCol}|${v}`;
    paintFn = (c, x, y) => mushroom(c, x, y, cap, glowCol, seed);
  };
  if (themeId === 'freljord') pine(ld, ll, true);
  else if (themeId === 'shadow') {
    dead('#3b3a34');
    if (kind < 0.35) extra = () => glow(ctx, px, py - 2, 9 * s, '#3ddc97', 0.35);
  } else if (themeId === 'shurima') palmT();
  else if (themeId === 'zaun') kind < 0.55 ? shroomT(kind < 0.3 ? '#4a7a5a' : '#6a4a7a', '#b6ff3a') : tree('#3a4a24', '#5a6a30');
  else if (themeId === 'ionia') kind < 0.55 ? tree(ld, ll, null, '#4a3030') : tree('#3f6e2a', '#6a9a40');
  else if (themeId === 'bilgewater') kind < 0.6 ? palmT() : tree(ld, ll, '#f2c94c');
  else if (themeId === 'noxus') kind < 0.5 ? dead('#4a3a2a') : pine('#2a2e1e', '#44482c', false);
  else if (themeId === 'bandle') kind < 0.45 ? shroomT(kind < 0.2 ? '#e0503a' : '#3a8ae0', '#fff3a0') : tree(ld, ll, '#ff7ab0');
  else if (themeId === 'icathia') {
    if (kind < 0.5) shroomT('#7a2a9a', '#d06aff');
    else {
      key = `crystal|${v}`;
      paintFn = (c, x, y) => crystal(c, x, y, 1.3, '#d06aff', '#6a2a9a');
    }
  } else if (themeId === 'piltover') tree(ld, ll);
  else if (kind < 0.3) pine('#244a2a', '#3c6e3a', false);
  else tree(ld, ll, kind > 0.75 ? '#c8302a' : null);
  groundShadow(ctx, px, py, 13 * s, flatK, 0.32);
  const sp = propSprite(key!, 64, 64, 32, 56, (c, x, y) => {
    castShadows = false;
    paintFn(c, x, y);
    castShadows = true;
  });
  drawSprite(ctx, sp, px, py, s, flip);
  extra?.();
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
  const moss = th.snow ? null : shade(th.ground.grass[1], -0.1);
  const stone = (px: number, py: number, s: number, color: string) => {
    const v = Math.floor(hash(x, y, 77) * 3);
    groundShadow(ctx, px, py, 7 * s, board.flat, 0.3);
    drawSprite(ctx, propSprite(`rock|${color}|${moss}|${v}`, 16, 12, 8, 9, (c, xx, yy) => boulder(c, xx, yy, color, 500 + v, moss), 1), px, py, s);
  };
  const blades = (px: number, py: number, s: number, color: string) => {
    const v = Math.floor(hash(x, y, 78) * 3);
    drawSprite(ctx, propSprite(`grass|${color}|${v}`, 14, 12, 7, 11, (c, xx, yy) => grass(c, xx, yy, color, 700 + v), 0), px, py, s);
  };
  switch (t) {
    case 'forest': {
      const slots = [[0.28, 0.26], [0.72, 0.28], [0.26, 0.7], [0.7, 0.72], [0.5, 0.5]];
      const n = 4 + (r() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const [fx, fy] = slots[k];
        const s = (0.75 + r() * 0.35) * 0.82;
        const kind = r();
        const v = Math.floor(r() * 4);
        const flip = r() < 0.5;
        add(fx + jit(), fy + jit(), (px, py) => forestTree(ctx, themeId, ld, ll, kind, v, px, py, s, flip, board.flat));
      }
      break;
    }
    case 'mountain': {
      const blunt = themeId === 'shurima';
      const big = (px: number, py: number, s: number, v: number) => {
        groundShadow(ctx, px, py, 18 * s, board.flat, 0.34, 0.3);
        const sp = propSprite(`crag|${th.crag}|${th.snow}|${blunt}|${v}`, 72, 52, 36, 44, (c, x, y) => cragPeaks(c, x, y, th.crag, th.snow, blunt, 900 + v));
        drawSprite(ctx, sp, px, py, s, v % 2 === 1);
      };
      add(0.48 + jit(), 0.52 + jit(), (px, py) => big(px, py, 0.95 + r() * 0.2, Math.floor(r() * 3)));
      if (r() < 0.7) add(0.25, 0.75, (px, py) => big(px, py, 0.55 + r() * 0.15, 3 + Math.floor(r() * 2)));
      if (r() < 0.6) add(0.78, 0.72, (px, py) => big(px, py, 0.5 + r() * 0.15, 3 + Math.floor(r() * 2)));
      break;
    }
    case 'hills': {
      const hc = th.ground.hill[1];
      add(0.5, 0.55, (px, py) => mound(ctx, px, py, 0.95, hc));
      add(0.3, 0.35, (px, py) => mound(ctx, px, py, 0.55, shade(hc, -0.05)));
      if (r() < 0.6) add(0.72, 0.75, (px, py) => stone(px, py, 0.8, th.crag));
      if (r() < 0.6) add(0.25 + jit(), 0.7, (px, py) => blades(px, py, 1, shade(th.ground.grass[0], -0.2)));
      break;
    }
    case 'plains': {
      const roll = r();
      const fx = 0.25 + r() * 0.5;
      const fy = 0.25 + r() * 0.5;
      if (roll < 0.12) add(fx, fy, (px, py) => stone(px, py, 0.8 + r() * 0.4, th.crag));
      else if (roll < 0.26 && themeId !== 'freljord') {
        const berry = r() < 0.35 ? '#c8302a' : null;
        const v = Math.floor(r() * 3);
        add(fx, fy, (px, py) => {
          groundShadow(ctx, px, py, 8, board.flat, 0.26);
          drawSprite(ctx, propSprite(`shrub|${themeId}|${berry}|${v}`, 24, 18, 12, 15, (c, x, y) => shrub(c, x, y, { dark: shade(ld, -0.1), light: ll, dots: berry, seed: 300 + v }), 1), px, py);
        });
      }
      else if (roll < 0.46) add(fx, fy, (px, py) => blades(px, py, 1, shade(th.ground.grass[0], -0.25)));
      else if (roll < 0.52 && themeId === 'shadow') add(fx, fy, (px, py) => grave(ctx, px, py, 1));
      else if (roll < 0.52 && themeId === 'zaun') add(fx, fy, (px, py) => pipe(ctx, px, py, 0.9));
      else if (roll < 0.52 && themeId === 'piltover') add(fx, fy, (px, py) => lamp(ctx, px, py, 1));
      else if (roll < 0.52 && themeId === 'bilgewater') add(fx, fy, (px, py) => barrel(ctx, px, py, 1));
      else if (roll < 0.52 && themeId === 'noxus') add(fx, fy, (px, py) => spikes(ctx, px, py, 1));
      else if (roll < 0.56 && themeId === 'bandle') {
        add(fx, fy, (px, py) => flower(ctx, px, py, 1, '#ff8ac0'));
        add(1 - fx, fy * 0.8 + 0.1, (px, py) => flower(ctx, px, py, 0.9, '#8ad0ff'));
      } else if (roll < 0.52 && themeId === 'icathia') add(fx, fy, (px, py) => crystal(ctx, px, py, 0.8, '#d06aff', '#6a2a9a'));
      break;
    }
    case 'sand': {
      const roll = r();
      if (roll < 0.15) add(0.3 + r() * 0.4, 0.3 + r() * 0.4, (px, py) => cactus(ctx, px, py, 1));
      else if (roll < 0.3) add(0.3 + r() * 0.4, 0.3 + r() * 0.4, (px, py) => stone(px, py, 0.8, '#b88a5c'));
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
      } else if (r() < 0.06) add(0.5, 0.5, (px, py) => stone(px, py, 0.9, th.crag));
      break;
    case 'road':
      if (r() < 0.15) add(0.3 + r() * 0.4, 0.3 + r() * 0.4, (px, py) => stone(px, py, 0.4, th.crag));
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

let groundKey = '';
let groundTex: HTMLCanvasElement | null = null;

/**
 * Grid-space ground for the whole board (frame included): painted materials, dappled light,
 * carved glyphs, then brushed over with the oil filter. Cached, since it doesn't depend on the view.
 */
function groundTexture(state: GameState, G: number, b: number): HTMLCanvasElement {
  const key = `${state.mapId}|${state.theme}|${state.width}x${state.height}|${G}|${state.terrain.join(',')}`;
  if (groundTex && key === groundKey) return groundTex;
  const c = paintGround(state, G, b);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const gw = c.width;
  const gh = c.height;
  // Fine dappled light so large plains don't read as flat colour.
  ctx.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < state.width * state.height * 0.6; i++) {
    const px = hash(i, 7, 31) * gw;
    const py = hash(i, 9, 37) * gh;
    const r = G * (0.5 + hash(i, 3, 41) * 1.1);
    const rg = ctx.createRadialGradient(px, py, 0, px, py, r);
    const lightP = hash(i, 5, 43) > 0.5;
    rg.addColorStop(0, lightP ? 'rgba(255,250,220,0.28)' : 'rgba(0,10,30,0.22)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  // Loose brush strokes laid over the grass and earth, like a painted backdrop.
  const R = rand(state.width * 31 + state.height * 7);
  for (let i = 0; i < state.width * state.height * 5; i++) {
    const px = R() * gw;
    const py = R() * gh;
    const u = px / G - b;
    const v = py / G - b;
    if (u < 0 || v < 0 || u >= state.width || v >= state.height) continue;
    const t = state.terrain[Math.floor(v) * state.width + Math.floor(u)];
    if (t === 'water' || t === 'deep' || t === 'bridge') continue;
    const len = G * (0.18 + R() * 0.3);
    const ang = -0.5 + (R() - 0.5) * 0.6;
    ctx.strokeStyle = R() < 0.55 ? 'rgba(255,246,210,0.07)' : 'rgba(10,20,10,0.07)';
    ctx.lineWidth = G * (0.05 + R() * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + Math.cos(ang) * len * 0.5, py + Math.sin(ang) * len * 0.5 - G * 0.03, px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    ctx.stroke();
  }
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
  oilPaint(c, Math.max(2, Math.round(G / 11)), 0.9);
  groundKey = key;
  groundTex = c;
  return c;
}

/** Renders the static isometric board: frame, painted ground and props. `angle` is the view turn in radians. */
export function buildBoard(state: GameState, angle = 0, tilt?: number): BoardLayer {
  const board = new Board(state.width, state.height, angle, tilt);
  const th = THEMES[state.theme];
  const c = document.createElement('canvas');
  c.width = board.pixelW;
  c.height = board.pixelH;
  const ctx = c.getContext('2d')!;
  const b = board.border;
  const G = state.width * state.height > 500 ? 26 : 32;
  const ground = groundTexture(state, G, b);
  const W = state.width;
  const H = state.height;
  const o = board.project(0, 0);
  /** Screen direction of a grid-space vector. */
  const dir = (dx: number, dy: number) => {
    const p = board.project(dx, dy);
    return { x: p.x - o.x, y: p.y - o.y };
  };

  // Floating board: soft drop shadow, then the front-facing thickness faces of the stone slab.
  const corners: [number, number][] = [[-b, -b], [W + b, -b], [W + b, H + b], [-b, H + b]];
  const P = corners.map(([x, y]) => board.project(x, y));
  const d = board.depth;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.filter = 'blur(10px)';
  for (const off of [8, d + 14]) {
    polyPath(ctx, P.flatMap((p) => [p.x, p.y + off]));
    ctx.fill();
  }
  ctx.filter = 'none';
  const normals: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  ctx.lineWidth = 1;
  for (let e = 0; e < 4; e++) {
    const n = dir(normals[e][0], normals[e][1]);
    if (n.y <= 0.01) continue;
    const A = P[e];
    const B = P[(e + 1) % 4];
    polyPath(ctx, [A.x, A.y, B.x, B.y, B.x, B.y + d, A.x, A.y + d]);
    const lit = Math.max(0, Math.min(1, 0.5 - n.x / (Math.hypot(n.x, n.y) * 2)));
    paint(ctx, shade(th.stone, -0.5 + lit * 0.25), Math.min(A.x, B.x), Math.min(A.y, B.y), Math.max(A.x, B.x), Math.max(A.y, B.y) + d, 1, 0.1, -0.3);
    // Block seams, one per tile along the edge.
    const [ax, ay] = corners[e];
    const [bx, by] = corners[(e + 1) % 4];
    const len = Math.hypot(bx - ax, by - ay);
    ctx.strokeStyle = 'rgba(30,25,20,0.45)';
    ctx.beginPath();
    for (let k = 1; k < len; k++) {
      const t = (k - (b % 1)) / len;
      const p = board.project(ax + (bx - ax) * t, ay + (by - ay) * t);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y + d);
    }
    ctx.stroke();
  }

  // Ground (square texture projected onto the board through the grid -> screen affine map).
  const k = 1 / G;
  ctx.save();
  const ux = dir(1, 0);
  const uy = dir(0, 1);
  ctx.setTransform(ux.x * k, ux.y * k, uy.x * k, uy.y * k, o.x, o.y);
  ctx.translate(-b * G, -b * G);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(ground, 0, 0);
  // Broad sunlight pass: warm light pooled toward the screen's upper-left, cool shade toward the front.
  {
    const gw = (W + 2 * b) * G;
    const gh = (H + 2 * b) * G;
    const inv = ctx.getTransform().inverse();
    const sun = inv.transformPoint(new DOMPoint(board.pixelW * 0.25, board.pixelH * 0.15));
    const shadeP = inv.transformPoint(new DOMPoint(board.pixelW * 0.75, board.pixelH * 0.95));
    const lg = ctx.createLinearGradient(sun.x, sun.y, shadeP.x, shadeP.y);
    lg.addColorStop(0, 'rgba(255,236,190,0.16)');
    lg.addColorStop(0.45, 'rgba(255,236,190,0)');
    lg.addColorStop(1, 'rgba(20,30,70,0.2)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, gw, gh);
  }
  // Soft inner shadow under the raised frame along the back edges of the current view.
  const sd = G * 0.35;
  const inner: [number, number, number, number, number, number][] = [
    // x0, y0, x1, y1 of the map edge (grid px, frame excluded), then its outward normal.
    [0, 0, W, 0, 0, -1],
    [W, 0, W, H, 1, 0],
    [0, H, W, H, 0, 1],
    [0, 0, 0, H, -1, 0],
  ];
  for (const [x0, y0, x1, y1, nx, ny] of inner) {
    const n = dir(nx, ny);
    const back = -n.y / Math.hypot(n.x, n.y);
    if (back <= 0.05) continue;
    const a = 0.35 * Math.min(1, back * 1.4);
    const ex = (x0 + b) * G;
    const ey = (y0 + b) * G;
    const g = ctx.createLinearGradient(ex, ey, ex - nx * sd, ey - ny * sd);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    const rx = Math.min(x0, x1) + b;
    const ry = Math.min(y0, y1) + b;
    if (ny) ctx.fillRect(rx * G, ny < 0 ? ry * G : ry * G - sd, (x1 - x0) * G, sd);
    else ctx.fillRect(nx < 0 ? rx * G : rx * G - sd, ry * G, sd, (y1 - y0) * G);
  }
  ctx.restore();

  // Props, back to front.
  const props: Prop[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tileProps(state, board, x, y, props, ctx);
  props.sort((p, q) => p.y - q.y);
  for (const p of props) p.draw();
  return { canvas: c, board };
}

// ------------------------------------------------------------------ structures

const ST_W = 160;
const ST_H = 200;
const ST_AX = 80;
const ST_AY = 170;
const ST_RES = 2;
const structCache = new Map<string, HTMLCanvasElement>();
/** Screen px per model unit of height (orthographic camera at 30 deg elevation). */
const UP = PX * Math.cos(Math.PI / 6);

function structureSprite(kind: StructureKind, owner: string | null, stone: string): HTMLCanvasElement {
  const key = `${kind}|${owner}|${stone}`;
  let c = structCache.get(key);
  if (!c) {
    const build = kind === 'nexus' ? nexusModel : kind === 'hexgate' ? inhibitorModel : turretModel;
    c = renderModel((g) => build(g, owner, stone), { w: ST_W, h: ST_H, ax: ST_AX, ay: ST_AY, res: ST_RES, outline: 1.8 });
    structCache.set(key, c);
  }
  return c;
}

/**
 * Draws a Nexus, Turret (village) or Inhibitor (hexgate) on its tile. `(cx, cy)` is the tile
 * centre in board pixels, `t` is time in seconds for the animated glow.
 */
/** Height of a structure's glowing core above its tile centre (where Turrets fire from). */
export function structureCoreY(kind: StructureKind): number {
  return CORE_Y[kind] * UP;
}

export function drawStructure(ctx: Ctx, kind: StructureKind, ownerColor: string | null, cx: number, cy: number, t: number, themeId: MapTheme): void {
  const th = THEMES[themeId];
  const stone = kind === 'hexgate' ? shade(th.stone, -0.2) : th.stone;
  const col = ownerColor ?? '#a8b0b8';
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + cx * 0.1);
  ctx.save();
  shadowAt(ctx, cx + 5, cy + 3, kind === 'village' ? 20 : 26, kind === 'village' ? 9 : 11, 0.32);
  ctx.drawImage(structureSprite(kind, ownerColor, stone), cx - ST_AX, cy - ST_AY, ST_W, ST_H);
  const coreY = cy - CORE_Y[kind] * UP;
  if (kind === 'nexus' && ownerColor) {
    const g = ctx.createLinearGradient(0, coreY - 110, 0, coreY);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.7, rgba(col, 0.18 + 0.12 * pulse));
    g.addColorStop(1, rgba(shade(col, 0.5), 0.45));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 6, coreY);
    ctx.lineTo(cx - 3, coreY - 110);
    ctx.lineTo(cx + 3, coreY - 110);
    ctx.lineTo(cx + 6, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  const r = kind === 'nexus' ? 22 : kind === 'hexgate' ? 16 : 11;
  glow(ctx, cx, coreY, r, col, ownerColor ? 0.45 + 0.3 * pulse : 0.2);
  if (ownerColor) {
    // Living structures: motes of energy orbit an owned core.
    const n = kind === 'nexus' ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const a = t * (kind === 'village' ? 1.8 : 1.1) + (i * Math.PI * 2) / n + cx * 0.05;
      const ox = Math.cos(a) * r * 1.1;
      const oy = Math.sin(a) * r * 0.45 + Math.sin(t * 3 + i) * 2;
      glow(ctx, cx + ox, coreY + oy, 4, shade(col, 0.5), 0.75);
    }
  }
  if (themeId === 'zaun' && kind === 'village') glow(ctx, cx + 10, cy - 6, 8, '#9eff3a', 0.3);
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
  // Painted nebula: sweeping brush strokes at half resolution, brushed over with the oil filter.
  {
    const k = 0.5;
    const pc = document.createElement('canvas');
    pc.width = Math.max(1, Math.ceil(w * k));
    pc.height = Math.max(1, Math.ceil(h * k));
    const p = pc.getContext('2d', { willReadFrequently: true })!;
    p.scale(k, k);
    for (let i = 0; i < 5; i++) {
      const x = r() * w;
      const y = r() * h;
      const rr = (0.15 + r() * 0.25) * Math.max(w, h);
      const ng = p.createRadialGradient(x, y, 0, x, y, rr);
      ng.addColorStop(0, rgba(i % 2 ? neb : mix(neb, '#3a2a6a', 0.5), 0.16));
      ng.addColorStop(1, rgba(neb, 0));
      p.fillStyle = ng;
      p.fillRect(0, 0, w, h);
    }
    p.lineCap = 'round';
    const bands = 3;
    for (let bnd = 0; bnd < bands; bnd++) {
      let x = -0.1 * w;
      let y = (0.15 + r() * 0.7) * h;
      const col = [neb, mix(neb, '#6a4aa0', 0.5), mix(neb, '#d8a070', 0.35)][bnd];
      for (let i = 0; i < 70; i++) {
        const nx = x + (0.02 + r() * 0.04) * w;
        const ny = y + (r() - 0.5) * 0.06 * h;
        p.strokeStyle = rgba(r() < 0.25 ? mix(col, '#ffffff', 0.4) : col, 0.05 + r() * 0.08);
        p.lineWidth = (0.03 + r() * 0.08) * Math.min(w, h);
        p.beginPath();
        p.moveTo(x, y);
        p.quadraticCurveTo((x + nx) / 2, (y + ny) / 2 + (r() - 0.5) * 30, nx, ny);
        p.stroke();
        x = nx;
        y = ny;
      }
    }
    oilPaint(pc, 4, 1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(pc, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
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
