/** Isometric (2:1 diamond) projection shared by the board, structures and units. */
export const TW = 64;
export const TH = 32;

export class Board {
  /** Width of the carved stone frame, in tiles. */
  readonly border = 0.9;
  /** Headroom above the board for tall props (towers, beams, big units). */
  readonly top = 110;
  readonly pad = 28;
  /** Visible thickness of the board's front edge. */
  readonly depth = 16;
  readonly ox: number;
  readonly oy: number;
  readonly pixelW: number;
  readonly pixelH: number;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    const b = this.border;
    this.ox = (h + 2 * b) * (TW / 2) + this.pad;
    this.oy = b * TH + this.top;
    this.pixelW = Math.ceil((w + h + 4 * b) * (TW / 2) + 2 * this.pad);
    this.pixelH = Math.ceil(this.oy + (w + h + 2 * b) * (TH / 2) + this.depth + this.pad);
  }

  /** Screen (board-canvas) position of grid point (gx, gy). Tile centres are at (x + 0.5, y + 0.5). */
  project(gx: number, gy: number): { x: number; y: number } {
    return { x: this.ox + (gx - gy) * (TW / 2), y: this.oy + (gx + gy) * (TH / 2) };
  }

  center(x: number, y: number): { x: number; y: number } {
    return this.project(x + 0.5, y + 0.5);
  }

  unproject(sx: number, sy: number): { gx: number; gy: number } {
    const dx = (sx - this.ox) / (TW / 2);
    const dy = (sy - this.oy) / (TH / 2);
    return { gx: (dx + dy) / 2, gy: (dy - dx) / 2 };
  }

  /** Traces the diamond outline of a tile (optionally inset) as a new path. */
  tilePath(ctx: CanvasRenderingContext2D, x: number, y: number, inset = 0): void {
    const a = this.project(x + inset, y + inset);
    const b = this.project(x + 1 - inset, y + inset);
    const c = this.project(x + 1 - inset, y + 1 - inset);
    const d = this.project(x + inset, y + 1 - inset);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
  }
}
