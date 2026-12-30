/** Isometric (2:1 diamond) projection shared by the board, structures and units. */
export const TW = 64;
export const TH = 32;
/** Camera pitch as tile height / tile width (0.5 = classic 2:1 isometric). */
export const TILT_DEFAULT = 0.5;
export const TILT_MIN = 0.3;
export const TILT_MAX = 0.86;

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
  /** Width/height of the board as seen on screen (swapped for 90/270 degree views). */
  readonly rw: number;
  readonly rh: number;
  /** On-screen height of one tile diamond (TW * tilt). */
  readonly th: number;

  /** `rot` turns the view in 90 degree steps (0-3, clockwise). */
  constructor(
    readonly w: number,
    readonly h: number,
    readonly rot = 0,
    readonly tilt = TILT_DEFAULT,
  ) {
    this.th = TW * tilt;
    const b = this.border;
    this.rw = rot % 2 ? h : w;
    this.rh = rot % 2 ? w : h;
    this.ox = (this.rh + 2 * b) * (TW / 2) + this.pad;
    this.oy = b * this.th + this.top;
    this.pixelW = Math.ceil((w + h + 4 * b) * (TW / 2) + 2 * this.pad);
    this.pixelH = Math.ceil(this.oy + (w + h + 2 * b) * (this.th / 2) + this.depth + this.pad);
  }

  /** Grid point -> view-space point (rotated grid). */
  rotate(gx: number, gy: number): [number, number] {
    switch (this.rot) {
      case 1:
        return [this.h - gy, gx];
      case 2:
        return [this.w - gx, this.h - gy];
      case 3:
        return [gy, this.w - gx];
      default:
        return [gx, gy];
    }
  }

  /** Screen position of a view-space (already rotated) point. */
  projectView(rx: number, ry: number): { x: number; y: number } {
    return { x: this.ox + (rx - ry) * (TW / 2), y: this.oy + (rx + ry) * (this.th / 2) };
  }

  /** Screen (board-canvas) position of grid point (gx, gy). Tile centres are at (x + 0.5, y + 0.5). */
  project(gx: number, gy: number): { x: number; y: number } {
    const [rx, ry] = this.rotate(gx, gy);
    return this.projectView(rx, ry);
  }

  /** Screen-space x direction of a grid step (dx, dy): >0 means the step goes right on screen. */
  screenDx(dx: number, dy: number): number {
    return this.project(dx, dy).x - this.project(0, 0).x;
  }

  /** Vertical squash for flat circles drawn on the ground (0.5 at the default tilt). */
  get flat(): number {
    return this.tilt;
  }

  center(x: number, y: number): { x: number; y: number } {
    return this.project(x + 0.5, y + 0.5);
  }

  unproject(sx: number, sy: number): { gx: number; gy: number } {
    const dx = (sx - this.ox) / (TW / 2);
    const dy = (sy - this.oy) / (this.th / 2);
    const rx = (dx + dy) / 2;
    const ry = (dy - dx) / 2;
    switch (this.rot) {
      case 1:
        return { gx: ry, gy: this.h - rx };
      case 2:
        return { gx: this.w - rx, gy: this.h - ry };
      case 3:
        return { gx: this.w - ry, gy: rx };
      default:
        return { gx: rx, gy: ry };
    }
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
