import type { GameEvent, GameState, Point } from '../core/types';
import { getDef } from '../data/units';
import { attackLook, bodyHeight, fxScale, IMPACT_MS, IMPACT_SHAKE, impactFor, impactFx, isMelee, projectileFx, travelTime, type AttackStyle, type Fx } from './attack-fx';
import { Board, TH, TW } from './iso';
import { ANCHOR_X, ANCHOR_Y, SPRITE_H, SPRITE_W, spriteVariant, unitSprite } from './sprites';
import { buildBoard, drawStructure, starfield } from './terrain';

/** Width of one isometric tile in world px. */
export const TILE = TW;

interface VisualUnit {
  id: number;
  defId: string;
  owner: number;
  x: number;
  y: number;
  hp: number;
  acted: boolean;
  boss: boolean;
  alpha: number;
  flash: number;
  /** Animation offset in board pixels (lunges, recoil, knockback). */
  ox: number;
  oy: number;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  born: number;
}

export interface Highlights {
  move: Set<number>;
  attack: Set<number>;
  heal: Set<number>;
  summon: Set<number>;
  capture: Set<number>;
  path: Point[];
  selected: Point | null;
  cue: Set<number>;
  /** Tiles an ultimate would hit. */
  ult: Set<number>;
  /** Ranged attack zone from the unit's (planned) position. */
  range: Set<number>;
  /** Inspected unit's movement area and strike zone (Civ-style threat view). */
  threatMove: Set<number>;
  threat: Set<number>;
  /** Combat preview label over a hovered target. */
  preview: { at: Point; dealt: number; taken: number; lethal: boolean; dies: boolean } | null;
  /** Small note at the end of the path, e.g. remaining move points. */
  pathNote: string;
}

export function emptyHighlights(): Highlights {
  return {
    move: new Set(),
    attack: new Set(),
    heal: new Set(),
    summon: new Set(),
    capture: new Set(),
    path: [],
    selected: null,
    cue: new Set(),
    ult: new Set(),
    range: new Set(),
    threatMove: new Set(),
    threat: new Set(),
    preview: null,
    pathNote: '',
  };
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state: GameState;
  private layer: HTMLCanvasElement;
  private board: Board;
  private sky: HTMLCanvasElement | null = null;
  private skyKey = '';
  private units = new Map<number, VisualUnit>();
  private facing = new Map<number, number>();
  private floaters: Floater[] = [];
  private fx: Fx[] = [];
  private shake = 0;
  private fxSeed = 0;
  private ultFx: { tiles: Point[]; start: number; dur: number } | null = null;
  private raf = 0;
  private dpr = 1;
  camX = 0;
  camY = 0;
  zoom = 1;
  hover: Point | null = null;
  highlights: Highlights = emptyHighlights();
  /** Keep a marker above every unit of the current player that hasn't acted yet. */
  showReady = false;
  /** Animation speed multiplier; 0 means instant. */
  speed = 1;
  /** Board view rotation in 90 degree steps (0-3). */
  private rot = 0;
  private resizeObs: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, state: GameState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.state = state;
    const b = buildBoard(state);
    this.layer = b.canvas;
    this.board = b.board;
    this.sync(state);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas);
    this.resize();
    this.fit();
    const loop = () => {
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
  }

  setState(state: GameState): void {
    const rebuild = state.mapId !== this.state.mapId || state.theme !== this.state.theme || state.width !== this.state.width || state.height !== this.state.height;
    this.state = state;
    if (rebuild) {
      const b = buildBoard(state, this.rot);
      this.layer = b.canvas;
      this.board = b.board;
      this.facing.clear();
    }
    this.sync(state);
  }

  get rotation(): number {
    return this.rot;
  }

  /** Turns the board view by `steps` quarter turns, keeping the tile at the screen centre in view. */
  rotate(steps: number): void {
    const mid = this.tileAtView(this.viewW / 2, this.viewH / 2);
    this.rot = (((this.rot + steps) % 4) + 4) % 4;
    const b = buildBoard(this.state, this.rot);
    this.layer = b.canvas;
    this.board = b.board;
    this.facing.clear();
    if (mid) {
      const c = this.board.project(mid.gx, mid.gy);
      this.camX = c.x * this.zoom - this.viewW / 2;
      this.camY = c.y * this.zoom - this.viewH / 2;
    }
    this.clampCamera();
  }

  private tileAtView(sx: number, sy: number): { gx: number; gy: number } | null {
    const g = this.board.unproject((sx + this.camX) / this.zoom, (sy + this.camY) / this.zoom);
    const gx = Math.max(0, Math.min(this.state.width, g.gx));
    const gy = Math.max(0, Math.min(this.state.height, g.gy));
    return { gx, gy };
  }

  /** Snap the visuals to the real game state. */
  sync(state: GameState = this.state): void {
    this.state = state;
    this.units.clear();
    for (const u of state.units) {
      this.units.set(u.id, { id: u.id, defId: u.defId, owner: u.owner, x: u.x, y: u.y, hp: u.hp, acted: u.acted, boss: !!u.boss, alpha: 1, flash: 0, ox: 0, oy: 0 });
    }
    for (const id of [...this.facing.keys()]) if (!this.units.has(id)) this.facing.delete(id);
  }

  private resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
    this.clampCamera();
  }

  private get viewW(): number {
    return this.canvas.width / this.dpr;
  }

  private get viewH(): number {
    return this.canvas.height / this.dpr;
  }

  fit(): void {
    const w = this.board.pixelW;
    const h = this.board.pixelH;
    this.zoom = Math.max(0.3, Math.min(1.6, Math.min(this.viewW / w, this.viewH / h)));
    this.camX = (w * this.zoom - this.viewW) / 2;
    this.camY = (h * this.zoom - this.viewH) / 2;
    this.clampCamera();
  }

  clampCamera(): void {
    const w = this.board.pixelW * this.zoom;
    const h = this.board.pixelH * this.zoom;
    const pad = 120;
    if (w <= this.viewW) this.camX = (w - this.viewW) / 2;
    else this.camX = Math.max(-pad, Math.min(w - this.viewW + pad, this.camX));
    if (h <= this.viewH) this.camY = (h - this.viewH) / 2;
    else this.camY = Math.max(-pad, Math.min(h - this.viewH + pad, this.camY));
  }

  pan(dx: number, dy: number): void {
    this.camX += dx;
    this.camY += dy;
    this.clampCamera();
  }

  zoomAt(factor: number, sx: number, sy: number): void {
    const wx = (sx + this.camX) / this.zoom;
    const wy = (sy + this.camY) / this.zoom;
    this.zoom = Math.max(0.3, Math.min(2.5, this.zoom * factor));
    this.camX = wx * this.zoom - sx;
    this.camY = wy * this.zoom - sy;
    this.clampCamera();
  }

  /** Centre the camera on a tile if it is near or beyond the screen edge. */
  focus(p: Point): void {
    const c = this.board.center(p.x, p.y);
    const sx = c.x * this.zoom - this.camX;
    const sy = c.y * this.zoom - this.camY;
    const m = TW * this.zoom * 1.4;
    if (sx < m || sy < m || sx > this.viewW - m || sy > this.viewH - m) {
      this.camX = c.x * this.zoom - this.viewW / 2;
      this.camY = c.y * this.zoom - this.viewH / 2;
      this.clampCamera();
    }
  }

  /** Converts a client (mouse) position to a grid tile, or null when outside the map. */
  tileAt(clientX: number, clientY: number): Point | null {
    const r = this.canvas.getBoundingClientRect();
    const wx = (clientX - r.left + this.camX) / this.zoom;
    const wy = (clientY - r.top + this.camY) / this.zoom;
    const g = this.board.unproject(wx, wy);
    const x = Math.floor(g.gx);
    const y = Math.floor(g.gy);
    if (x < 0 || y < 0 || x >= this.state.width || y >= this.state.height) return null;
    return { x, y };
  }

  /** Screen position (CSS px, relative to the canvas) of a tile's bounding box top-left corner. */
  tileToScreen(p: Point): { x: number; y: number; size: number } {
    const c = this.board.center(p.x, p.y);
    return { x: (c.x - TW / 2) * this.zoom - this.camX, y: (c.y - TW / 4) * this.zoom - this.camY, size: TW * this.zoom };
  }

  // ---------------------------------------------------------------- animation

  async play(events: GameEvent[]): Promise<void> {
    for (const e of events) {
      if (this.speed === 0) continue;
      await this.playOne(e);
    }
    this.sync();
  }

  private ms(base: number): number {
    return base / this.speed;
  }

  private float(x: number, y: number, text: string, color: string): void {
    this.floaters.push({ x, y, text, color, born: performance.now() });
  }

  private face(id: number, dx: number, dy: number): void {
    const s = this.board.screenDx(dx, dy);
    if (s !== 0) this.facing.set(id, s > 0 ? 1 : -1);
  }

  private async playOne(e: GameEvent): Promise<void> {
    switch (e.type) {
      case 'move': {
        const v = this.units.get(e.unitId);
        if (!v || e.path.length < 2) return;
        this.focus(e.path[e.path.length - 1]);
        const teleport = e.path.length === 2 && Math.abs(e.path[0].x - e.path[1].x) + Math.abs(e.path[0].y - e.path[1].y) > 1;
        if (teleport) {
          this.face(v.id, e.path[1].x - e.path[0].x, e.path[1].y - e.path[0].y);
          await this.tween(this.ms(200), (t) => (v.alpha = 1 - t));
          v.x = e.path[1].x;
          v.y = e.path[1].y;
          await this.tween(this.ms(200), (t) => (v.alpha = t));
          return;
        }
        const step = this.ms(110);
        for (let i = 1; i < e.path.length; i++) {
          const a = e.path[i - 1];
          const b = e.path[i];
          this.face(v.id, b.x - a.x, b.y - a.y);
          await this.tween(step, (t) => {
            v.x = a.x + (b.x - a.x) * t;
            v.y = a.y + (b.y - a.y) * t;
          });
        }
        return;
      }
      case 'attack':
        await this.playAttack(e);
        return;
      case 'damage': {
        const v = this.units.get(e.unitId);
        this.float(e.x, e.y, `-${e.amount}`, '#ff6b6b');
        if (v) {
          v.hp = Math.max(0, v.hp - e.amount);
          await this.tween(this.ms(260), (t) => (v.flash = 1 - t));
        } else await sleep(this.ms(200));
        return;
      }
      case 'heal': {
        const v = this.units.get(e.unitId);
        if (v) v.hp = Math.min(10, v.hp + e.amount);
        this.float(e.x, e.y, `+${e.amount}`, '#6bff95');
        await sleep(this.ms(140));
        return;
      }
      case 'undying': {
        const v = this.units.get(e.unitId);
        if (v) v.hp = 1;
        this.float(e.x, e.y, 'Undying!', '#b7e4c7');
        await sleep(this.ms(300));
        return;
      }
      case 'death': {
        const v = this.units.get(e.unitId);
        if (!v) return;
        await this.tween(this.ms(350), (t) => (v.alpha = 1 - t));
        this.units.delete(e.unitId);
        return;
      }
      case 'summon': {
        const u = this.state.units.find((x) => x.id === e.unitId);
        if (!u) return;
        const v: VisualUnit = { id: u.id, defId: u.defId, owner: u.owner, x: u.x, y: u.y, hp: u.hp, acted: u.acted, boss: !!u.boss, alpha: 0, flash: 1, ox: 0, oy: 0 };
        this.units.set(u.id, v);
        this.focus(u);
        await this.tween(this.ms(300), (t) => {
          v.alpha = t;
          v.flash = 1 - t;
        });
        return;
      }
      case 'capture':
        this.float(e.x, e.y, e.kind === 'village' ? (e.prev !== null ? 'Turret destroyed!' : 'Turret taken!') : e.kind === 'hexgate' ? 'Inhibitor taken!' : 'Nexus taken!', '#c8aa6e');
        await sleep(this.ms(250));
        return;
      case 'ult': {
        this.focus(e);
        this.float(e.x, e.y, e.name.toUpperCase() + '!', '#ffd76a');
        const dur = this.ms(650);
        this.ultFx = { tiles: e.area, start: performance.now(), dur };
        await sleep(dur);
        return;
      }
      default:
        return;
    }
  }

  private spawnFx(draw: Fx['draw'], dur: number): void {
    this.fx.push({ start: performance.now(), dur: Math.max(1, dur), draw });
  }

  /** Wind-up, lunge or projectile, then the weapon-specific hit on the target. */
  private async playAttack(e: Extract<GameEvent, { type: 'attack' }>): Promise<void> {
    const v = this.units.get(e.unitId);
    if (!v) return;
    const tv = this.units.get(e.targetId);
    const def = getDef(v.defId);
    const look = e.mend ? { style: 'mend' as AttackStyle, color: '#7dff9a' } : attackLook(def);
    this.face(v.id, e.to.x - e.from.x, e.to.y - e.from.y);
    if (tv && !e.mend) this.face(tv.id, e.from.x - e.to.x, e.from.y - e.to.y);
    const board = this.board;
    const fromC = board.center(e.from.x, e.from.y);
    const toC = board.center(e.to.x, e.to.y);
    const a = { x: fromC.x, y: fromC.y - bodyHeight(def) };
    const b = { x: toC.x, y: toC.y - bodyHeight(tv ? getDef(tv.defId) : def) * 0.8 };
    const scale = fxScale(def);
    const seed = ++this.fxSeed;
    const dx = toC.x - fromC.x;
    const dy = toC.y - fromC.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const dir = dx >= 0 ? 1 : -1;
    const adjacent = Math.abs(e.to.x - e.from.x) + Math.abs(e.to.y - e.from.y) <= 1;
    const melee = isMelee(look.style) && adjacent;
    const hop = look.style === 'smash' ? 12 : look.style === 'heavy' ? 5 : 0;
    const reach = Math.min(len * 0.42, 30);
    if (melee) {
      const back = 7;
      await this.tween(this.ms(120), (t) => {
        v.ox = -ux * back * t;
        v.oy = -uy * back * t - hop * t;
      });
      await this.tween(this.ms(90), (t) => {
        const k = -back + (back + reach) * t * t;
        v.ox = ux * k;
        v.oy = uy * k - hop * (1 - t);
      });
    } else {
      const style = isMelee(look.style) ? 'magic' : look.style;
      await this.tween(this.ms(100), (t) => {
        v.ox = -ux * 4 * t;
        v.oy = -uy * 4 * t;
      });
      const dur = this.ms(travelTime(style, a, b));
      this.spawnFx(projectileFx(style, a, b, look.color, scale, seed), dur);
      void this.tween(this.ms(180), (t) => {
        v.ox = -ux * 4 * (1 - t);
        v.oy = -uy * 4 * (1 - t);
      });
      await sleep(dur * (style === 'beam' || style === 'breath' ? 0.6 : 1));
    }
    const kind = isMelee(look.style) && !adjacent ? 'burst' : impactFor(look.style);
    this.spawnFx(impactFx(kind, b, toC, look.color, dir, scale, seed), this.ms(IMPACT_MS[kind]));
    this.shake = Math.max(this.shake, (IMPACT_SHAKE[kind] ?? 0) * scale);
    if (!e.counter && !e.mend && def.abilities.includes('splash')) {
      const blast = kind === 'explode' ? 'explode' : 'burst';
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = e.to.x + ox;
        const y = e.to.y + oy;
        if (x < 0 || y < 0 || x >= this.state.width || y >= this.state.height) continue;
        const c = board.center(x, y);
        this.spawnFx(impactFx(blast, { x: c.x, y: c.y - 14 }, c, look.color, dir, 0.6, seed + ox * 3 + oy), this.ms(IMPACT_MS[blast]));
      }
    }
    if (tv && !e.mend) {
      void this.tween(this.ms(240), (t) => {
        const k = Math.sin(t * Math.PI) * 6;
        tv.ox = ux * k;
        tv.oy = uy * k;
      });
    }
    if (melee) {
      void this.tween(this.ms(180), (t) => {
        v.ox = ux * reach * (1 - t);
        v.oy = uy * reach * (1 - t);
      });
    }
    await sleep(this.ms(80));
  }

  private tween(ms: number, f: (t: number) => void): Promise<void> {
    return new Promise((resolve) => {
      const start = performance.now();
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / Math.max(1, ms));
        f(t);
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      tick();
    });
  }

  // ---------------------------------------------------------------- drawing

  private background(): void {
    const key = `${Math.round(this.viewW)}x${Math.round(this.viewH)}|${this.state.theme}`;
    if (!this.sky || key !== this.skyKey) {
      this.sky = starfield(this.viewW, this.viewH, this.state.theme);
      this.skyKey = key;
    }
    this.ctx.drawImage(this.sky, 0, 0, this.viewW, this.viewH);
  }

  private draw(): void {
    const { ctx, state, board } = this;
    const now = performance.now();
    const t = now / 1000;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.background();
    ctx.save();
    const sx = this.shake ? (Math.random() - 0.5) * 2 * this.shake : 0;
    const sy = this.shake ? (Math.random() - 0.5) * 2 * this.shake : 0;
    this.shake = this.shake < 0.2 ? 0 : this.shake * 0.86;
    ctx.translate(-this.camX + sx, -this.camY + sy);
    ctx.scale(this.zoom, this.zoom);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.layer, 0, 0);

    const w = state.width;
    const h = this.highlights;
    const fillSet = (set: Set<number>, fill: string, edge: string) => {
      for (const k of set) {
        board.tilePath(ctx, k % w, Math.floor(k / w), 0.04);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    };
    // Civ-style perimeter around an area of tiles.
    const outline = (set: Set<number>, color: string, lw: number, dash: number[] = []) => {
      if (!set.size) return;
      const H = state.height;
      ctx.beginPath();
      const seg = (ax: number, ay: number, bx: number, by: number) => {
        const a = board.project(ax, ay);
        const b = board.project(bx, by);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      };
      for (const k of set) {
        const x = k % w;
        const y = Math.floor(k / w);
        if (x + 1 >= w || !set.has(k + 1)) seg(x + 1, y, x + 1, y + 1);
        if (x - 1 < 0 || !set.has(k - 1)) seg(x, y, x, y + 1);
        if (y + 1 >= H || !set.has(k + w)) seg(x, y + 1, x + 1, y + 1);
        if (y - 1 < 0 || !set.has(k - w)) seg(x, y, x + 1, y);
      }
      ctx.save();
      ctx.lineCap = 'round';
      ctx.setLineDash(dash);
      ctx.lineDashOffset = -t * 14;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = lw + 2.5;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.restore();
    };
    const tint = (set: Set<number>, fill: string, skip?: Set<number>) => {
      ctx.fillStyle = fill;
      for (const k of set) {
        if (skip?.has(k)) continue;
        board.tilePath(ctx, k % w, Math.floor(k / w), 0);
        ctx.fill();
      }
    };
    if (h.threat.size || h.threatMove.size) {
      tint(h.threat, 'rgba(255,70,40,0.16)', h.threatMove);
      tint(h.threatMove, 'rgba(255,170,60,0.22)');
      outline(h.threatMove, 'rgba(255,190,90,0.95)', 2);
      outline(new Set([...h.threat, ...h.threatMove]), 'rgba(255,80,60,0.95)', 2.4, [7, 5]);
    }
    if (h.range.size) tint(h.range, 'rgba(255,80,60,0.13)', h.move);
    fillSet(h.move, 'rgba(90,170,255,0.30)', 'rgba(150,205,255,0.45)');
    outline(h.move, 'rgba(170,220,255,1)', 2.6);
    outline(h.range, 'rgba(255,95,70,0.95)', 2.2, [8, 5]);
    fillSet(h.summon, 'rgba(220,180,90,0.36)', 'rgba(255,220,140,0.95)');
    fillSet(h.capture, 'rgba(220,180,90,0.22)', 'rgba(255,215,0,0.95)');
    const pulse = 0.28 + 0.16 * Math.sin(t * 5);
    fillSet(h.attack, `rgba(255,60,60,${pulse})`, 'rgba(255,110,110,0.95)');
    fillSet(h.heal, `rgba(60,255,120,${pulse})`, 'rgba(110,255,150,0.95)');
    fillSet(h.ult, `rgba(190,90,255,${pulse})`, 'rgba(225,170,255,0.95)');
    if (this.ultFx) {
      const age = (now - this.ultFx.start) / this.ultFx.dur;
      if (age >= 1) this.ultFx = null;
      else {
        const a = Math.sin(age * Math.PI);
        for (const p of this.ultFx.tiles) {
          board.tilePath(ctx, p.x, p.y, 0);
          ctx.fillStyle = `rgba(255,215,120,${0.55 * a})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255,255,220,${a})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }
    }

    if (h.path.length > 1) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const trace = () => {
        ctx.beginPath();
        h.path.forEach((p, i) => {
          const c = board.center(p.x, p.y);
          if (i === 0) ctx.moveTo(c.x, c.y);
          else ctx.lineTo(c.x, c.y);
        });
      };
      trace();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 6;
      ctx.stroke();
      trace();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      const end = board.center(h.path[h.path.length - 1].x, h.path[h.path.length - 1].y);
      ctx.save();
      ctx.translate(end.x, end.y);
      ctx.scale(1, 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.restore();
    }

    if (this.hover) this.cursor(this.hover, 'rgba(255,255,255,0.9)', t);
    if (h.selected) this.cursor(h.selected, '#ffd700', t);

    // Team bases under every unit.
    for (const v of this.units.values()) {
      const c = board.center(v.x, v.y);
      const col = state.players[v.owner]?.color ?? '#888';
      ctx.save();
      ctx.globalAlpha = v.alpha;
      ctx.translate(c.x + v.ox, c.y + v.oy);
      ctx.scale(1, 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = col;
      ctx.stroke();
      if (v.boss) {
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#ffd700';
        ctx.stroke();
      }
      ctx.restore();
    }

    // Depth-sorted structures and units.
    type Item = { depth: number; draw: () => void };
    const items: Item[] = [];
    for (const s of state.structures) {
      items.push({
        depth: board.center(s.x, s.y).y,
        draw: () => {
          const c = board.center(s.x, s.y);
          drawStructure(ctx, s.kind, s.owner === null ? null : state.players[s.owner].color, c.x, c.y, t, state.theme);
        },
      });
    }
    const cx = state.width / 2;
    const cy = state.height / 2;
    for (const v of this.units.values()) {
      items.push({ depth: board.center(v.x, v.y).y + 0.6 * (TH / 2), draw: () => this.drawUnit(v, t, cx, cy) });
    }
    items.sort((a, b) => a.depth - b.depth);
    for (const it of items) it.draw();
    if (this.fx.length) {
      this.fx = this.fx.filter((f) => now - f.start < f.dur);
      for (const f of this.fx) {
        ctx.save();
        f.draw(ctx, Math.min(1, (now - f.start) / f.dur));
        ctx.restore();
      }
    }
    if (h.pathNote && h.path.length > 1) {
      const last = h.path[h.path.length - 1];
      const end = board.center(last.x, last.y);
      this.label(end.x, end.y + TH / 2 + 9, h.pathNote, '#dff0ff', 11);
    }

    const cues = new Set(h.cue);
    if (this.showReady && state.status === 'playing') {
      for (const u of state.units) if (u.owner === state.current && !u.acted) cues.add(u.y * w + u.x);
    }
    for (const k of cues) {
      const c = board.center(k % w, Math.floor(k / w));
      const bob = Math.sin(t * 6) * 3;
      const y = c.y - 62 + bob;
      ctx.fillStyle = '#ffd700';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(c.x, y + 10);
      ctx.lineTo(c.x - 8, y);
      ctx.lineTo(c.x - 3, y);
      ctx.lineTo(c.x - 3, y - 7);
      ctx.lineTo(c.x + 3, y - 7);
      ctx.lineTo(c.x + 3, y);
      ctx.lineTo(c.x + 8, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (h.preview) {
      const pv = h.preview;
      const c = board.center(pv.at.x, pv.at.y);
      const text = `${pv.lethal ? '☠ ' : ''}−${pv.dealt}${pv.taken ? `  ↩ −${pv.taken}` : ''}${pv.dies ? ' ☠' : ''}`;
      this.label(c.x, c.y - 70, text, pv.lethal ? '#ffd76a' : '#ffffff', 13, pv.dies ? '#7a1010' : pv.lethal ? '#5a3a00' : 'rgba(20,16,12,0.85)');
    }

    this.floaters = this.floaters.filter((f) => now - f.born < 1100);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px Georgia, serif';
    for (const f of this.floaters) {
      const age = (now - f.born) / 1100;
      const c = board.center(f.x, f.y);
      ctx.globalAlpha = Math.min(1, 2 - age * 2);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#000';
      const fy = c.y - 50 - age * 26;
      ctx.strokeText(f.text, c.x, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, c.x, fy);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private drawUnit(v: VisualUnit, t: number, cx: number, cy: number): void {
    const { ctx, state, board } = this;
    const def = getDef(v.defId);
    const col = state.players[v.owner]?.color ?? '#888';
    const c = board.center(v.x, v.y);
    let dir = this.facing.get(v.id);
    if (dir === undefined) {
      dir = board.screenDx(cx - v.x, cy - v.y) >= 0 ? 1 : -1;
      this.facing.set(v.id, dir);
    }
    const flies = def.abilities.includes('flying');
    const lift = flies ? 10 + Math.sin(t * 2.4 + v.id) * 2.5 : 0;
    ctx.save();
    ctx.globalAlpha = v.alpha;
    if (flies) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1, 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 13 - lift * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fill();
      ctx.restore();
    }
    const acted = v.acted && v.owner === state.current;
    const img = acted ? spriteVariant(def, col, 'gray') : unitSprite(def, col);
    ctx.translate(c.x + v.ox, c.y + 2 - lift + v.oy);
    ctx.scale(dir, 1);
    ctx.drawImage(img, -ANCHOR_X, -ANCHOR_Y, SPRITE_W, SPRITE_H);
    if (v.flash > 0) {
      ctx.globalAlpha = v.alpha * v.flash;
      ctx.drawImage(spriteVariant(def, col, 'white'), -ANCHOR_X, -ANCHOR_Y, SPRITE_W, SPRITE_H);
    }
    ctx.restore();
    const hp = Math.round(v.hp);
    if (hp < 10) {
      const bx = c.x + 15;
      const by = c.y - 4;
      ctx.save();
      ctx.globalAlpha = v.alpha;
      ctx.beginPath();
      ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = hp <= 3 ? '#b32a20' : '#1d1a16';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(hp), bx, by + 0.5);
      ctx.restore();
    }
  }

  /** Pill-shaped text label centred at (x, y) in board space. */
  private label(x: number, y: number, text: string, color: string, size: number, bg = 'rgba(20,16,12,0.85)'): void {
    const { ctx } = this;
    ctx.save();
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const wd = ctx.measureText(text).width + 12;
    const ht = size + 8;
    ctx.beginPath();
    ctx.roundRect(x - wd / 2, y - ht / 2, wd, ht, ht / 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,120,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  private cursor(p: Point, color: string, t: number): void {
    const { ctx, board } = this;
    const o = -0.06 - Math.sin(t * 4) * 0.035;
    const a = board.project(p.x + o, p.y + o);
    const b = board.project(p.x + 1 - o, p.y + o);
    const c = board.project(p.x + 1 - o, p.y + 1 - o);
    const d = board.project(p.x + o, p.y + 1 - o);
    const corners = [a, b, c, d];
    ctx.lineCap = 'round';
    for (const [lw, col] of [[4.5, 'rgba(0,0,0,0.5)'], [2.4, color]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const p0 = corners[i];
        const prev = corners[(i + 3) % 4];
        const next = corners[(i + 1) % 4];
        const f = 0.28;
        ctx.moveTo(p0.x + (prev.x - p0.x) * f, p0.y + (prev.y - p0.y) * f);
        ctx.lineTo(p0.x, p0.y);
        ctx.lineTo(p0.x + (next.x - p0.x) * f, p0.y + (next.y - p0.y) * f);
      }
      ctx.stroke();
    }
  }
}
