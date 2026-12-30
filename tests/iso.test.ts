import { describe, expect, it } from 'vitest';
import { Board } from '../src/render/iso';

describe('Board view angle', () => {
  it('matches the classic quarter-turn views', () => {
    const b = new Board(12, 8, Math.PI / 2);
    expect(b.rot).toBe(1);
    expect(b.rotate(3, 2)).toEqual([8 - 2, 3]);
    expect(b.rw).toBe(8);
    expect(b.rh).toBe(12);
  });

  it('turns continuously and unprojects back to the same grid point at any angle and pitch', () => {
    for (const angle of [0.3, Math.PI / 4, 2.2, 5.9]) {
      for (const tilt of [0.3, 0.5, 1]) {
        const b = new Board(14, 10, angle, tilt);
        const p = b.project(4.25, 7.5);
        const g = b.unproject(p.x, p.y);
        expect(g.gx).toBeCloseTo(4.25, 6);
        expect(g.gy).toBeCloseTo(7.5, 6);
        // The whole board (frame included) lies inside the canvas.
        for (const [x, y] of [[-b.border, -b.border], [14 + b.border, 10 + b.border]]) {
          const c = b.project(x, y);
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.x).toBeLessThanOrEqual(b.pixelW);
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(c.y).toBeLessThanOrEqual(b.pixelH);
        }
      }
    }
  });
});
