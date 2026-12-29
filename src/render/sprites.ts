/** Unit sprites: AoG-style shaded figures rendered once per unit/team colour and cached. */
import type { UnitDef } from '../core/types';
import { ST } from './models/kit';
import { lookFor } from './models/looks';

/** Logical sprite box (world px). Feet anchor sits at (ANCHOR_X, ANCHOR_Y). */
export const SPRITE_W = 120;
export const SPRITE_H = 120;
export const ANCHOR_X = 60;
export const ANCHOR_Y = 104;
/** Supersampling factor so sprites stay crisp when zoomed. */
const RES = 2;

const cache = new Map<string, HTMLCanvasElement>();

function blank(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SPRITE_W * RES;
  c.height = SPRITE_H * RES;
  return c;
}

/** The unit drawn facing right, feet at (ANCHOR_X, ANCHOR_Y) in logical px (canvas is RES× larger). */
export function unitSprite(def: UnitDef, teamColor: string): HTMLCanvasElement {
  const key = `${def.id}|${teamColor}`;
  let c = cache.get(key);
  if (c) return c;
  c = blank();
  const ctx = c.getContext('2d')!;
  ctx.scale(RES, RES);
  ctx.translate(ANCHOR_X, ANCHOR_Y);
  // Models are authored ~38px tall; draw slightly larger so they read like AoG figures on a 64px tile.
  ctx.scale(1.18, 1.18);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  lookFor(def)({ ctx, team: teamColor, st: ST[def.region] });
  cache.set(key, c);
  return c;
}

export type Variant = 'normal' | 'gray' | 'white';

/** Cached recoloured variants: greyed out (already acted) or solid white (hit flash). */
export function spriteVariant(def: UnitDef, teamColor: string, v: Variant): HTMLCanvasElement {
  const base = unitSprite(def, teamColor);
  if (v === 'normal') return base;
  const key = `${def.id}|${teamColor}|${v}`;
  let c = cache.get(key);
  if (c) return c;
  c = blank();
  const ctx = c.getContext('2d')!;
  ctx.drawImage(base, 0, 0);
  if (v === 'white') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
  } else {
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      d[i] = l * 0.62 + d[i] * 0.12;
      d[i + 1] = l * 0.62 + d[i + 1] * 0.12;
      d[i + 2] = l * 0.66 + d[i + 2] * 0.12;
    }
    ctx.putImageData(img, 0, 0);
  }
  cache.set(key, c);
  return c;
}

/** Content bounding box of a sprite in logical px. */
const bboxCache = new Map<string, { x0: number; y0: number; x1: number; y1: number }>();
export function spriteBounds(def: UnitDef, teamColor: string): { x0: number; y0: number; x1: number; y1: number } {
  const key = `${def.id}|${teamColor}`;
  let b = bboxCache.get(key);
  if (b) return b;
  const c = unitSprite(def, teamColor);
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width;
  let y0 = c.height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (d[(y * c.width + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0) {
    x0 = 0;
    y0 = 0;
    x1 = c.width;
    y1 = c.height;
  }
  b = { x0: x0 / RES, y0: y0 / RES, x1: (x1 + 1) / RES, y1: (y1 + 1) / RES };
  bboxCache.set(key, b);
  return b;
}

const iconCache = new Map<string, string>();

/** Data-URL portrait for DOM use (codex, summon menu, inspector): the model on a team-coloured base. */
export function unitIcon(def: UnitDef, teamColor = '#c8aa6e', size = 48): string {
  const key = `${def.id}|${teamColor}|${size}`;
  let url = iconCache.get(key);
  if (url) return url;
  const px = Math.round(size * (window.devicePixelRatio > 1 ? 2 : 1));
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const ctx = c.getContext('2d')!;
  const b = spriteBounds(def, teamColor);
  const w = b.x1 - b.x0;
  const h = Math.max(b.y1, ANCHOR_Y + 3) - b.y0;
  const k = Math.min((px * 0.9) / w, (px * 0.86) / h);
  const footX = px / 2 + (ANCHOR_X - (b.x0 + b.x1) / 2) * k;
  const footY = px * 0.95 - (Math.max(b.y1, ANCHOR_Y + 3) - ANCHOR_Y) * k;
  // Base ring.
  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(1, 0.42);
  ctx.beginPath();
  ctx.arc(0, 0, px * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  ctx.lineWidth = Math.max(2, px * 0.045);
  ctx.strokeStyle = teamColor;
  ctx.stroke();
  ctx.restore();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(unitSprite(def, teamColor), footX - ANCHOR_X * k, footY - ANCHOR_Y * k, SPRITE_W * k, SPRITE_H * k);
  url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}
