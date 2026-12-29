import type { GameState, MapTheme, StructureKind, TerrainId } from '../core/types';

type Ctx = CanvasRenderingContext2D;

interface ThemePalette {
  ground: string;
  ground2: string;
  tree: string;
  tree2: string;
  trunk: string;
  hill: string;
  rock: string;
  snowCaps: boolean;
  water: string;
  deep: string;
  road: string;
}

export const THEMES: Record<MapTheme, ThemePalette> = {
  demacia: { ground: '#7fb24a', ground2: '#74a644', tree: '#2f6b2f', tree2: '#3f8a3a', trunk: '#5a3b1e', hill: '#8fae55', rock: '#8a8f95', snowCaps: true, water: '#3d87c4', deep: '#1f4f8a', road: '#c8b08a' },
  shurima: { ground: '#d9c27a', ground2: '#d1b86c', tree: '#5f8a3a', tree2: '#7aa34a', trunk: '#6b4a2b', hill: '#c9a55a', rock: '#a8865a', snowCaps: false, water: '#3fa7b8', deep: '#1f6f8a', road: '#e6d2a0' },
  freljord: { ground: '#dfe9ef', ground2: '#d3e0e8', tree: '#2c5a4a', tree2: '#3d6e5c', trunk: '#4a3626', hill: '#c8d6df', rock: '#7d8a96', snowCaps: true, water: '#6aa7cf', deep: '#2b5d8a', road: '#b9b2a6' },
  shadow: { ground: '#4b5d57', ground2: '#43544e', tree: '#2b2f2c', tree2: '#3a3f3a', trunk: '#2b2420', hill: '#5c6b64', rock: '#5a5f63', snowCaps: false, water: '#2c5e5a', deep: '#173a3a', road: '#7a776c' },
  ionia: { ground: '#8cc06c', ground2: '#82b662', tree: '#e78fb3', tree2: '#f4b6cf', trunk: '#6b3f2b', hill: '#9bc47a', rock: '#9a958c', snowCaps: false, water: '#5fb3d6', deep: '#2b7aa8', road: '#d8c4a0' },
  zaun: { ground: '#6b6b4c', ground2: '#626245', tree: '#4f6b2b', tree2: '#6b8a3a', trunk: '#3b2a1a', hill: '#7a7556', rock: '#5f5a52', snowCaps: false, water: '#4a7a6a', deep: '#2a4a40', road: '#8a8270' },
};

function hash(x: number, y: number, k = 0): number {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tree(ctx: Ctx, x: number, y: number, s: number, pal: ThemePalette, theme: MapTheme, r: number): void {
  ctx.fillStyle = pal.trunk;
  ctx.fillRect(x - s * 0.05, y, s * 0.1, s * 0.18);
  if (theme === 'freljord' || theme === 'demacia') {
    ctx.fillStyle = r > 0.5 ? pal.tree : pal.tree2;
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.4);
    ctx.lineTo(x - s * 0.2, y + s * 0.05);
    ctx.lineTo(x + s * 0.2, y + s * 0.05);
    ctx.closePath();
    ctx.fill();
    if (theme === 'freljord') {
      ctx.fillStyle = '#f4f8fb';
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.4);
      ctx.lineTo(x - s * 0.08, y - s * 0.24);
      ctx.lineTo(x + s * 0.08, y - s * 0.24);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme === 'shadow') {
    ctx.strokeStyle = pal.tree2;
    ctx.lineWidth = Math.max(1, s * 0.04);
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.1);
    ctx.lineTo(x, y - s * 0.3);
    ctx.moveTo(x, y - s * 0.12);
    ctx.lineTo(x - s * 0.15, y - s * 0.28);
    ctx.moveTo(x, y - s * 0.2);
    ctx.lineTo(x + s * 0.14, y - s * 0.34);
    ctx.stroke();
  } else {
    ctx.fillStyle = r > 0.5 ? pal.tree : pal.tree2;
    ctx.beginPath();
    ctx.arc(x, y - s * 0.12, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x - s * 0.05, y - s * 0.18, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Paints one terrain tile. `x`,`y` are pixel coords; `gx`,`gy` grid coords (for stable variation). */
export function drawTerrainTile(ctx: Ctx, terrain: TerrainId, theme: MapTheme, x: number, y: number, s: number, gx: number, gy: number): void {
  const pal = THEMES[theme];
  const r = hash(gx, gy);
  ctx.fillStyle = (gx + gy) % 2 ? pal.ground : pal.ground2;
  ctx.fillRect(x, y, s, s);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(x + hash(gx, gy, i) * s * 0.9, y + hash(gx, gy, i + 9) * s * 0.9, s * 0.06, s * 0.06);
  }
  switch (terrain) {
    case 'plains':
      break;
    case 'road':
    case 'bridge': {
      if (terrain === 'bridge') {
        ctx.fillStyle = pal.water;
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#8a5a2b';
        ctx.fillRect(x + s * 0.12, y, s * 0.76, s);
        ctx.strokeStyle = '#5a3b1e';
        ctx.lineWidth = 1;
        for (let i = 1; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(x + s * 0.12, y + (i * s) / 6);
          ctx.lineTo(x + s * 0.88, y + (i * s) / 6);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = pal.road;
        ctx.fillRect(x + s * 0.08, y + s * 0.08, s * 0.84, s * 0.84);
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        for (let i = 0; i < 4; i++) ctx.fillRect(x + s * (0.15 + 0.2 * i), y + s * (0.2 + 0.15 * (i % 2)), s * 0.12, s * 0.08);
      }
      break;
    }
    case 'forest':
      tree(ctx, x + s * 0.3, y + s * 0.45, s, pal, theme, r);
      tree(ctx, x + s * 0.7, y + s * 0.5, s, pal, theme, 1 - r);
      tree(ctx, x + s * 0.5, y + s * 0.82, s * 0.9, pal, theme, hash(gx, gy, 3));
      break;
    case 'hills':
      for (const [hx, hy, hr] of [[0.3, 0.7, 0.28], [0.68, 0.62, 0.26]]) {
        ctx.fillStyle = pal.hill;
        ctx.beginPath();
        ctx.ellipse(x + s * hx, y + s * hy, s * hr, s * hr * 0.7, 0, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      break;
    case 'mountain': {
      ctx.fillStyle = pal.rock;
      ctx.beginPath();
      ctx.moveTo(x + s * 0.05, y + s * 0.92);
      ctx.lineTo(x + s * 0.42, y + s * 0.12);
      ctx.lineTo(x + s * 0.62, y + s * 0.5);
      ctx.lineTo(x + s * 0.74, y + s * 0.3);
      ctx.lineTo(x + s * 0.97, y + s * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (pal.snowCaps) {
        ctx.fillStyle = '#f4f8fb';
        ctx.beginPath();
        ctx.moveTo(x + s * 0.42, y + s * 0.12);
        ctx.lineTo(x + s * 0.32, y + s * 0.34);
        ctx.lineTo(x + s * 0.52, y + s * 0.32);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'water':
    case 'deep':
      ctx.fillStyle = terrain === 'water' ? pal.water : pal.deep;
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 2; i++) {
        const wy = y + s * (0.3 + 0.4 * i + r * 0.1);
        ctx.beginPath();
        ctx.moveTo(x + s * 0.15, wy);
        ctx.quadraticCurveTo(x + s * 0.3, wy - s * 0.08, x + s * 0.45, wy);
        ctx.quadraticCurveTo(x + s * 0.6, wy + s * 0.08, x + s * 0.75, wy);
        ctx.stroke();
      }
      break;
    case 'sand':
      ctx.fillStyle = '#e3c98a';
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(150,110,50,0.4)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const sy = y + s * (0.25 + 0.25 * i);
        ctx.beginPath();
        ctx.moveTo(x + s * 0.1, sy);
        ctx.quadraticCurveTo(x + s * 0.5, sy - s * 0.12, x + s * 0.9, sy);
        ctx.stroke();
      }
      break;
    case 'ice':
      ctx.fillStyle = '#bfe0f2';
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + s * r, y);
      ctx.lineTo(x + s * 0.5, y + s * 0.5);
      ctx.lineTo(x + s, y + s * (1 - r));
      ctx.moveTo(x + s * 0.5, y + s * 0.5);
      ctx.lineTo(x + s * 0.2, y + s);
      ctx.stroke();
      break;
    case 'mist': {
      ctx.fillStyle = 'rgba(30,60,55,0.55)';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(61,220,151,0.25)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(x + s * hash(gx, gy, i + 20), y + s * hash(gx, gy, i + 30), s * 0.25, s * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'sludge':
      ctx.fillStyle = '#5e7d1e';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#9acd32';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(x + s * (0.15 + 0.7 * hash(gx, gy, i + 40)), y + s * (0.15 + 0.7 * hash(gx, gy, i + 50)), s * (0.04 + 0.05 * hash(gx, gy, i)), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
  }
}

/** Pre-renders the static terrain of a map into one canvas. */
export function buildTerrainLayer(state: GameState, tile: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = state.width * tile;
  c.height = state.height * tile;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      drawTerrainTile(ctx, state.terrain[y * state.width + x], state.theme, x * tile, y * tile, tile, x, y);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= state.width; x++) {
    ctx.beginPath();
    ctx.moveTo(x * tile + 0.5, 0);
    ctx.lineTo(x * tile + 0.5, c.height);
    ctx.stroke();
  }
  for (let y = 0; y <= state.height; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * tile + 0.5);
    ctx.lineTo(c.width, y * tile + 0.5);
    ctx.stroke();
  }
  return c;
}

/** Draws a Nexus, Village or Hexgate. `t` is time in seconds for subtle animation. */
export function drawStructure(ctx: Ctx, kind: StructureKind, ownerColor: string | null, x: number, y: number, s: number, t: number): void {
  const col = ownerColor ?? '#9a9a9a';
  ctx.save();
  if (kind === 'nexus') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2 + x);
    const g = ctx.createRadialGradient(x + s / 2, y + s / 2, 0, x + s / 2, y + s / 2, s * 0.6);
    g.addColorStop(0, col + 'aa');
    g.addColorStop(1, col + '00');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.6 + 0.4 * pulse;
    ctx.fillRect(x, y, s, s);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#5a5249';
    ctx.beginPath();
    ctx.ellipse(x + s / 2, y + s * 0.82, s * 0.36, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + s / 2, y + s * 0.08);
    ctx.lineTo(x + s * 0.72, y + s * 0.45);
    ctx.lineTo(x + s / 2, y + s * 0.82);
    ctx.lineTo(x + s * 0.28, y + s * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(x + s / 2, y + s * 0.12);
    ctx.lineTo(x + s * 0.6, y + s * 0.42);
    ctx.lineTo(x + s / 2, y + s * 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'village') {
    for (const [hx, hy, hs] of [[0.3, 0.55, 0.42], [0.68, 0.7, 0.36]]) {
      const bx = x + s * hx - (s * hs) / 2;
      const by = y + s * hy - (s * hs) / 2;
      ctx.fillStyle = '#d8c6a0';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1;
      ctx.fillRect(bx, by + s * hs * 0.35, s * hs, s * hs * 0.65);
      ctx.strokeRect(bx, by + s * hs * 0.35, s * hs, s * hs * 0.65);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(bx - s * 0.04, by + s * hs * 0.4);
      ctx.lineTo(bx + (s * hs) / 2, by);
      ctx.lineTo(bx + s * hs + s * 0.04, by + s * hs * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4a3020';
      ctx.fillRect(bx + s * hs * 0.4, by + s * hs * 0.65, s * hs * 0.2, s * hs * 0.35);
    }
  } else {
    const cx = x + s / 2;
    const cy = y + s * 0.5;
    ctx.fillStyle = '#6d6a63';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.4, 0, Math.PI * 2);
    ctx.arc(cx, cy, s * 0.27, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 1.5);
    ctx.strokeStyle = col;
    ctx.lineWidth = s * 0.06;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.18, (i * Math.PI * 2) / 3, (i * Math.PI * 2) / 3 + 1.2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = col;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * s * 0.335, cy + Math.sin(a) * s * 0.335, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (ownerColor) {
    ctx.fillStyle = '#3b2a1a';
    ctx.fillRect(x + s * 0.06, y + s * 0.06, s * 0.04, s * 0.3);
    ctx.fillStyle = ownerColor;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.1, y + s * 0.06);
    ctx.lineTo(x + s * 0.3, y + s * 0.12);
    ctx.lineTo(x + s * 0.1, y + s * 0.19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Small preview of a map (for the skirmish setup screen). */
export function mapPreview(state: GameState, tile = 6): HTMLCanvasElement {
  const c = buildTerrainLayer(state, tile);
  const ctx = c.getContext('2d')!;
  for (const s of state.structures) {
    ctx.fillStyle = s.kind === 'nexus' ? '#a0f' : s.kind === 'hexgate' ? '#0cf' : '#fff';
    ctx.fillRect(s.x * tile + 1, s.y * tile + 1, tile - 2, tile - 2);
  }
  for (const u of state.units) {
    ctx.fillStyle = state.players[u.owner].color;
    ctx.beginPath();
    ctx.arc(u.x * tile + tile / 2, u.y * tile + tile / 2, tile * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}
