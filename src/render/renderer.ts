import type { GameEvent, GameState, Point } from '../core/types';
import { getDef } from '../data/units';
import { drawUnit } from './sprites';
import { buildTerrainLayer, drawStructure } from './terrain';

export const TILE = 48;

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
}

export function emptyHighlights(): Highlights {
  return { move: new Set(), attack: new Set(), heal: new Set(), summon: new Set(), capture: new Set(), path: [], selected: null, cue: new Set() };
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state: GameState;
  private terrain: HTMLCanvasElement;
  private units = new Map<number, VisualUnit>();
  private floaters: Floater[] = [];
  private raf = 0;
  private dpr = 1;
  camX = 0;
  camY = 0;
  zoom = 1;
  hover: Point | null = null;
  highlights: Highlights = emptyHighlights();
  /** Animation speed multiplier; 0 means instant. */
  speed = 1;
  private resizeObs: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, state: GameState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.state = state;
    this.terrain = buildTerrainLayer(state, TILE);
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
    const rebuild = state.mapId !== this.state.mapId || state.theme !== this.state.theme;
    this.state = state;
    if (rebuild) this.terrain = buildTerrainLayer(state, TILE);
    this.sync(state);
  }

  /** Snap the visuals to the real game state. */
  sync(state: GameState = this.state): void {
    this.state = state;
    this.units.clear();
    for (const u of state.units) {
      this.units.set(u.id, { id: u.id, defId: u.defId, owner: u.owner, x: u.x, y: u.y, hp: u.hp, acted: u.acted, boss: !!u.boss, alpha: 1, flash: 0 });
    }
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
    const w = this.state.width * TILE;
    const h = this.state.height * TILE;
    this.zoom = Math.max(0.35, Math.min(2, Math.min(this.viewW / w, this.viewH / h) * 0.98));
    this.camX = (w * this.zoom - this.viewW) / 2;
    this.camY = (h * this.zoom - this.viewH) / 2;
    this.clampCamera();
  }

  clampCamera(): void {
    const w = this.state.width * TILE * this.zoom;
    const h = this.state.height * TILE * this.zoom;
    const pad = 80;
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
    this.zoom = Math.max(0.35, Math.min(2.5, this.zoom * factor));
    this.camX = wx * this.zoom - sx;
    this.camY = wy * this.zoom - sy;
    this.clampCamera();
  }

  /** Centre the camera on a tile if it is near or beyond the screen edge. */
  focus(p: Point): void {
    const sx = (p.x + 0.5) * TILE * this.zoom - this.camX;
    const sy = (p.y + 0.5) * TILE * this.zoom - this.camY;
    const m = TILE * this.zoom * 1.5;
    if (sx < m || sy < m || sx > this.viewW - m || sy > this.viewH - m) {
      this.camX = (p.x + 0.5) * TILE * this.zoom - this.viewW / 2;
      this.camY = (p.y + 0.5) * TILE * this.zoom - this.viewH / 2;
      this.clampCamera();
    }
  }

  /** Converts a client (mouse) position to a grid tile, or null when outside the map. */
  tileAt(clientX: number, clientY: number): Point | null {
    const r = this.canvas.getBoundingClientRect();
    const x = Math.floor((clientX - r.left + this.camX) / (TILE * this.zoom));
    const y = Math.floor((clientY - r.top + this.camY) / (TILE * this.zoom));
    if (x < 0 || y < 0 || x >= this.state.width || y >= this.state.height) return null;
    return { x, y };
  }

  /** Screen position (CSS px, relative to the canvas) of a tile's top-left corner. */
  tileToScreen(p: Point): { x: number; y: number; size: number } {
    return { x: p.x * TILE * this.zoom - this.camX, y: p.y * TILE * this.zoom - this.camY, size: TILE * this.zoom };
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

  private async playOne(e: GameEvent): Promise<void> {
    switch (e.type) {
      case 'move': {
        const v = this.units.get(e.unitId);
        if (!v || e.path.length < 2) return;
        this.focus(e.path[e.path.length - 1]);
        const teleport = e.path.length === 2 && Math.abs(e.path[0].x - e.path[1].x) + Math.abs(e.path[0].y - e.path[1].y) > 1;
        if (teleport) {
          await this.tween(this.ms(200), (t) => (v.alpha = 1 - t));
          v.x = e.path[1].x;
          v.y = e.path[1].y;
          await this.tween(this.ms(200), (t) => (v.alpha = t));
          return;
        }
        const step = this.ms(90);
        for (let i = 1; i < e.path.length; i++) {
          const a = e.path[i - 1];
          const b = e.path[i];
          await this.tween(step, (t) => {
            v.x = a.x + (b.x - a.x) * t;
            v.y = a.y + (b.y - a.y) * t;
          });
        }
        return;
      }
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
        const v: VisualUnit = { id: u.id, defId: u.defId, owner: u.owner, x: u.x, y: u.y, hp: u.hp, acted: u.acted, boss: !!u.boss, alpha: 0, flash: 1 };
        this.units.set(u.id, v);
        this.focus(u);
        await this.tween(this.ms(300), (t) => {
          v.alpha = t;
          v.flash = 1 - t;
        });
        return;
      }
      case 'capture':
        this.float(e.x, e.y, 'Captured!', '#c8aa6e');
        await sleep(this.ms(250));
        return;
      default:
        return;
    }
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

  private draw(): void {
    const { ctx, state } = this;
    const now = performance.now();
    const t = now / 1000;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#0b0f14';
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    ctx.save();
    ctx.translate(-this.camX, -this.camY);
    ctx.scale(this.zoom, this.zoom);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.terrain, 0, 0);
    ctx.strokeStyle = '#c8aa6e';
    ctx.lineWidth = 3 / this.zoom;
    ctx.strokeRect(0, 0, state.width * TILE, state.height * TILE);

    for (const s of state.structures) {
      drawStructure(ctx, s.kind, s.owner === null ? null : state.players[s.owner].color, s.x * TILE, s.y * TILE, TILE, t);
    }

    const w = state.width;
    const fillSet = (set: Set<number>, color: string, border: string) => {
      for (const k of set) {
        const x = (k % w) * TILE;
        const y = Math.floor(k / w) * TILE;
        ctx.fillStyle = color;
        ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
      }
    };
    const h = this.highlights;
    fillSet(h.move, 'rgba(80,160,255,0.28)', 'rgba(120,190,255,0.7)');
    fillSet(h.summon, 'rgba(200,170,110,0.35)', 'rgba(240,210,140,0.9)');
    fillSet(h.capture, 'rgba(200,170,110,0.2)', 'rgba(255,215,0,0.9)');
    const pulse = 0.25 + 0.15 * Math.sin(t * 5);
    fillSet(h.attack, `rgba(255,60,60,${pulse})`, 'rgba(255,90,90,0.95)');
    fillSet(h.heal, `rgba(60,255,120,${pulse})`, 'rgba(90,255,140,0.95)');

    if (h.path.length > 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      h.path.forEach((p, i) => {
        const px = (p.x + 0.5) * TILE;
        const py = (p.y + 0.5) * TILE;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      const end = h.path[h.path.length - 1];
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc((end.x + 0.5) * TILE, (end.y + 0.5) * TILE, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const sorted = [...this.units.values()].sort((a, b) => a.y - b.y);
    for (const v of sorted) {
      const def = getDef(v.defId);
      const player = state.players[v.owner];
      drawUnit(ctx, def, player?.color ?? '#888', v.x * TILE, v.y * TILE, TILE, {
        hp: Math.round(v.hp),
        acted: v.acted && v.owner === state.current,
        boss: v.boss,
        alpha: v.alpha,
        flash: v.flash,
      });
    }

    for (const k of h.cue) {
      const x = (k % w) * TILE;
      const y = Math.floor(k / w) * TILE;
      const bob = Math.sin(t * 6) * 3;
      ctx.fillStyle = '#ffd700';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + TILE / 2, y + 6 + bob);
      ctx.lineTo(x + TILE / 2 - 7, y - 4 + bob);
      ctx.lineTo(x + TILE / 2 + 7, y - 4 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (h.selected) {
      this.cursor(h.selected, '#ffd700', t);
    }
    if (this.hover) {
      this.cursor(this.hover, 'rgba(255,255,255,0.9)', t);
    }

    this.floaters = this.floaters.filter((f) => now - f.born < 1000);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 16px system-ui, sans-serif';
    for (const f of this.floaters) {
      const age = (now - f.born) / 1000;
      ctx.globalAlpha = 1 - age;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#000';
      const fx = (f.x + 0.5) * TILE;
      const fy = (f.y + 0.3) * TILE - age * 24;
      ctx.strokeText(f.text, fx, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, fx, fy);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private cursor(p: Point, color: string, t: number): void {
    const { ctx } = this;
    const x = p.x * TILE;
    const y = p.y * TILE;
    const o = 2 + Math.sin(t * 4) * 1.5;
    const l = 10;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [
      [x - o, y - o, 1, 1],
      [x + TILE + o, y - o, -1, 1],
      [x - o, y + TILE + o, 1, -1],
      [x + TILE + o, y + TILE + o, -1, -1],
    ]) {
      ctx.moveTo(cx + dx * l, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * l);
    }
    ctx.stroke();
  }
}
