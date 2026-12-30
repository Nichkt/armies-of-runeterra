import { UNIT_BY_ID } from '../data/units';
import type { Point } from './types';

/** Default maximum HP for units without their own. */
export const MAX_HP = 10;

/** Anything on the board: a tile, or a unit (whose def may cover several tiles). */
export type Placed = Point & { defId?: string };

/** Tiles per side of what stands at `p` (1 for plain tiles and normal units, 2 for Baron Nashor). */
export function sizeOf(p: Placed): number {
  return (p.defId && UNIT_BY_ID[p.defId]?.size) || 1;
}

export function maxHpOf(u: { defId: string }): number {
  return UNIT_BY_ID[u.defId]?.maxHp ?? MAX_HP;
}

/** Every tile a unit covers (its anchor is the top-left, lowest x and y). */
export function footprint(p: Placed): Point[] {
  const s = sizeOf(p);
  if (s === 1) return [{ x: p.x, y: p.y }];
  const out: Point[] = [];
  for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) out.push({ x: p.x + dx, y: p.y + dy });
  return out;
}

/** Whether the unit (or tile) `p` covers tile (x, y). */
export function covers(p: Placed, x: number, y: number): boolean {
  const s = sizeOf(p);
  return x >= p.x && y >= p.y && x < p.x + s && y < p.y + s;
}

/** Manhattan distance between the nearest tiles of two footprints (0 = overlapping). */
export function gridDist(a: Placed, b: Placed): number {
  const sa = sizeOf(a);
  const sb = sizeOf(b);
  if (sa === 1 && sb === 1) return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const dx = Math.max(0, b.x - (a.x + sa - 1), a.x - (b.x + sb - 1));
  const dy = Math.max(0, b.y - (a.y + sa - 1), a.y - (b.y + sb - 1));
  return dx + dy;
}

/** The tile of `unit`'s footprint closest to `from`. */
export function nearestTile(unit: Placed, from: Point): Point {
  const s = sizeOf(unit);
  if (s === 1) return { x: unit.x, y: unit.y };
  return { x: Math.min(unit.x + s - 1, Math.max(unit.x, from.x)), y: Math.min(unit.y + s - 1, Math.max(unit.y, from.y)) };
}
