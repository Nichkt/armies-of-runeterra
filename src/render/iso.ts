/** Isometric (2:1 diamond) projection shared by the board, structures and units. */
export const TW = 64;
export const TH = 32;
/** Camera pitch as tile height / tile width (0.5 = classic 2:1 isometric). */
export const TILT_DEFAULT = 0.5;
export const TILT_MIN = 0.3;
export const TILT_MAX = 1;

const QUARTER = Math.PI / 2;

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
  /** Width/height of the board's bounding box in view (rotated grid) space. */
  readonly rw: number;
  readonly rh: number;
  /** On-screen height of one tile diamond (TW * tilt). */
  readonly th: number;
  /** Nearest quarter turn of `angle` (0-3), for things that only come in four facings. */
  readonly rot: number;
  private readonly cos: number;
  private readonly sin: number;

  /** `angle` turns the view clockwise, in radians (any value; ?/2 is one quarter turn). */
  constructor(
    readonly w: number,
    readonly h: number,
    readonly angle = 0,
    readonly tilt = TILT_DEFAULT,
  ) {
    this.th = TW * tilt;
    this.rot = (((Math.round(angle / QUARTER) % 4) + 4) % 4) as number;
    // Snap exact quarter turns so the classic views stay pixel-identical.
    const snapped = Math.abs(angle / QUARTER - Math.round(angle / QUARTER)) < 1e-9;
    this.cos = snapped ? [1, 0, -1, 0][this.rot] : Math.cos(angle);
    this.sin = snapped ? [0, 1, 0, -1][this.rot] : Math.sin(angle);
    const ac = Math.abs(this.cos);
    const as = Math.abs(this.sin);
    this.rw = ac * w + as * h;
    this.rh = as * w + ac * h;
    const b = this.border;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [gx, gy] of [[-b, -b], [w + b, -b], [w + b, h + b], [-b, h + b]]) {
      const [rx, ry] = this.rotate(gx, gy);
      const x = (rx - ry) * (TW / 2);
      const y = (rx + ry) * (this.th / 2);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    this.ox = this.pad - minX;
    this.oy = this.top - minY;
    this.pixelW = Math.ceil(maxX - minX + 2 * this.pad);
    this.pixelH = Math.ceil(maxY - minY + this.top + this.depth + this.pad);
  }

  /** Grid point -> view-space point (rotated grid). */
  rotate(gx: number, gy: number): [number, number] {
    const dx = gx - this.w / 2;
    const dy = gy - this.h / 2;
    return [this.cos * dx - this.sin * dy + this.rw / 2, this.sin * dx + this.cos * dy + this.rh / 2];
  }

  /** View-space point -> grid point. */
  unrotate(rx: number, ry: number): { gx: number; gy: number } {
    const dx = rx - this.rw / 2;
    const dy = ry - this.rh / 2;
    return { gx: this.cos * dx + this.sin * dy + this.w / 2, gy: -this.sin * dx + this.cos * dy + this.h / 2 };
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
    return this.unrotate((dx + dy) / 2, (dy - dx) / 2);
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
