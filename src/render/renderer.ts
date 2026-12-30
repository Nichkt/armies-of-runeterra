import { rankOf } from '../core/stats';
import { captureProgress } from '../core/queries';
import { covers, gridDist, maxHpOf, sizeOf } from '../core/footprint';
import type { GameEvent, GameState, Point, Unit, UnitDef } from '../core/types';
import { canSee, isConcealed, teamOf, visibleTiles } from '../core/vision';
import { getDef } from '../data/units';
import { captureFx, dayTint, dissolveFx, dustFx, REGION_FX, summonFx, Weather } from './ambience';
import { attackLook, bodyHeight, fxScale, IMPACT_MS, IMPACT_SHAKE, impactFor, impactFx, isMelee, projectileFx, travelTime, type AttackStyle, type Fx } from './attack-fx';
import { Board, TILT_DEFAULT, TILT_MAX, TILT_MIN, TW } from './iso';
import { chargeFx, drawStatus, shieldBurstFx, shockwaveFx, stunBurstFx, ultColor, ultShotFx } from './ult-fx';
import { ANCHOR_X, ANCHOR_Y, SPRITE_H, SPRITE_W, spriteVariant, unitSprite } from './sprites';
import { buildBoard, drawStructure, starfield, structureCoreY } from './terrain';
import { drawPlant, drawSprout } from './plant-art';
import { ULT_SCRIPTS, type Director, type UltScript } from './ult-scripts';
import type { PlantKind } from '../core/types';

type P2 = { x: number; y: number };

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
  flashColor: 'white' | 'red';
  rank: number;
  poisoned: boolean;
  stunned: boolean;
  shield: number;
  /** Walk cycle phase while moving (steps taken), or -1 at rest. */
  walk: number;
  /** Death animations: lean (radians) and how far it has sunk into the ground. */
  rot: number;
  sink: number;
  /** Ultimate choreography: height above ground, size, squash/stretch and spin. */
  air: number;
  scale: number;
  sq: number;
  spin: number;
}

type DeathStyle = 'topple' | 'explode' | 'dissolve' | 'burrow' | 'fall';

function deathStyle(def: UnitDef): DeathStyle {
  if (def.moveType === 'flying') return 'fall';
  if (def.archetype === 'siege' || (def.archetype === 'tank' && (def.region === 'zaun' || def.region === 'piltover' || def.region === 'bilgewater'))) return 'explode';
  if (def.region === 'shadow' || def.region === 'icathia' || def.archetype === 'mage') return 'dissolve';
  if ((def.region === 'neutral' || def.region === 'shurima') && (def.archetype === 'beast' || def.archetype === 'monster')) return 'burrow';
  return 'topple';
}

const ROMAN = ['', 'I', 'II', 'III'];

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  born: number;
  size: number;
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

let grain: CanvasPattern | null = null;

/** Tileable painter's-canvas texture: a fine weave plus faint fibres around mid grey. */
function canvasGrain(ctx: CanvasRenderingContext2D): CanvasPattern {
  if (grain) return grain;
  const S = 192;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const weave = (Math.sin((x * Math.PI) / 1.5) * Math.sin((y * Math.PI) / 1.5)) * 10;
      const n = (Math.random() - 0.5) * 22 + weave;
      const o = (y * S + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 128 + n;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const a = Math.random() * Math.PI;
    const l = 4 + Math.random() * 10;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  grain = ctx.createPattern(c, 'repeat')!;
  return grain;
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
  private ultFx: { tiles: Point[]; start: number; dur: number; color: string } | null = null;
  private screenFlash: { start: number; dur: number; color: string } | null = null;
  /** View twist (see twistBy), camera punch-in, and the ultimate cinematic overlay level (0-1). */
  twist = 0;
  private punchV = 0;
  private cine = 0;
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
  /** Board view turn in radians (any angle; kept where the player leaves it). */
  private angleV = 0;
  /** Camera pitch (tile height / width) the board uses now, and the pitch the cached layers were painted at. */
  private tiltV = TILT_DEFAULT;
  private layerTilt = TILT_DEFAULT;
  private fogTilt = TILT_DEFAULT;
  private tiltTimer = 0;
  private resizeObs: ResizeObserver;
  /** Team whose fog of war is shown (null = see everything). */
  private viewerTeam: number | null = null;
  private vis: Uint8Array | null = null;
  private seen = new Set<number>();
  private fogLayer: HTMLCanvasElement | null = null;
  private fogDirty = true;
  private backs = new Map<number, boolean>();
  /** Plants as currently shown (lags the game state while events play). */
  private plantVis = new Map<number, { x: number; y: number; kind: PlantKind; grown: boolean; growAt?: number }>();
  private camTarget: { x: number; y: number } | null = null;
  private weather: Weather;
  /** Cosmetic toggles. */
  showWeather = true;
  showDayNight = true;
  /** Pan the camera to follow animated events (off = only when the player asks). */
  follow = true;
  /** Called as each event starts playing (sound effects, splash art). */
  onEvent: ((e: GameEvent) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, state: GameState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.state = state;
    const b = buildBoard(state);
    this.layer = b.canvas;
    this.board = b.board;
    this.weather = new Weather(state.theme);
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
      const b = buildBoard(state, this.angleV, this.tiltV);
      this.layer = b.canvas;
      this.board = b.board;
      this.layerTilt = this.tiltV;
      this.facing.clear();
      this.fogDirty = true;
    }
    this.weather.setTheme(state.theme);
    this.sync(state);
  }

  /** Shows the board as `team` sees it under fog of war (null = reveal everything). */
  setViewer(team: number | null): void {
    if (team === this.viewerTeam) return;
    this.viewerTeam = team;
    this.refreshVision();
  }

  get viewer(): number | null {
    return this.viewerTeam;
  }

  /** Recomputes what the viewer can see; call whenever units or structures change. */
  refreshVision(): void {
    const s = this.state;
    const prev = this.vis;
    this.vis = s.fog && this.viewerTeam !== null ? visibleTiles(s, this.viewerTeam) : null;
    this.seen.clear();
    if (this.vis) for (const u of s.units) if (canSee(s, this.viewerTeam!, u, this.vis)) this.seen.add(u.id);
    if (!prev || !this.vis || prev.length !== this.vis.length || prev.some((v, i) => v !== this.vis![i])) this.fogDirty = true;
  }

  /** Whether the viewer can currently see this tile (always true without fog). */
  tileVisible(p: Point): boolean {
    return !this.vis || !!this.vis[p.y * this.state.width + p.x];
  }

  private explored(): number[] | null {
    if (this.viewerTeam === null) return null;
    return this.state.players.find((p) => p.team === this.viewerTeam && p.kind !== 'jungle')?.explored ?? null;
  }

  /** Whether the viewer can see this unit (fog of war and brush). */
  unitVisible(u: Unit): boolean {
    if (!this.vis || this.viewerTeam === null) return true;
    if (teamOf(this.state, u.owner) === this.viewerTeam) return true;
    return this.seen.has(u.id);
  }

  /** Whether a tile has ever been seen by the viewer. */
  tileExploredAt(p: Point): boolean {
    return this.tileExplored(p.x, p.y);
  }

  private tileExplored(x: number, y: number): boolean {
    if (!this.vis) return true;
    const i = y * this.state.width + x;
    return !!this.vis[i] || !!this.explored()?.[i];
  }

  private unitShown(v: VisualUnit): boolean {
    if (!this.vis || this.viewerTeam === null) return true;
    if (teamOf(this.state, v.owner) === this.viewerTeam) return true;
    const x = Math.round(v.x);
    const y = Math.round(v.y);
    const s = sizeOf(v);
    let seen = false;
    for (let dy = 0; dy < s && !seen; dy++) for (let dx = 0; dx < s && !seen; dx++) seen = !!this.vis[(y + dy) * this.state.width + x + dx];
    if (!seen) return false;
    const u = this.state.units.find((q) => q.id === v.id);
    if (u && u.x === x && u.y === y && isConcealed(this.state, u)) return this.seen.has(u.id);
    return true;
  }

  private buildFog(): void {
    this.fogDirty = false;
    if (!this.vis) {
      this.fogLayer = null;
      return;
    }
    const w = this.board.pixelW;
    const h = this.board.pixelH;
    this.fogTilt = this.tiltV;
    const raw = document.createElement('canvas');
    raw.width = w;
    raw.height = h;
    const g = raw.getContext('2d')!;
    const ex = this.explored();
    const W = this.state.width;
    for (let y = 0; y < this.state.height; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (this.vis[i]) continue;
        this.board.tilePath(g, x, y, -0.03);
        g.fillStyle = ex?.[i] ? 'rgba(10,12,22,0.55)' : 'rgba(6,7,12,0.94)';
        g.fill();
      }
    }
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const o = out.getContext('2d')!;
    o.filter = 'blur(7px)';
    o.drawImage(raw, 0, 0);
    o.filter = 'none';
    this.fogLayer = out;
  }

  /** View turn in quarter turns (fractional values are free angles). */
  get rotation(): number {
    return this.angleV / (Math.PI / 2);
  }

  /** Turns the board view by `steps` quarter turns (may be fractional), keeping the tile at the screen centre in view. */
  rotate(steps: number): void {
    this.setAngle(this.angleV + steps * (Math.PI / 2));
  }

  /** Sets the view turn (radians), keeping the tile at the screen centre in place. */
  setAngle(angle: number): void {
    const T = Math.PI * 2;
    angle = ((angle % T) + T) % T;
    if (Math.abs(angle - T) < 1e-9) angle = 0;
    const mid = this.tileAtView(this.viewW / 2, this.viewH / 2);
    this.angleV = angle;
    const b = buildBoard(this.state, this.angleV, this.tiltV);
    this.layer = b.canvas;
    this.board = b.board;
    this.layerTilt = this.tiltV;
    this.facing.clear();
    this.backs.clear();
    this.fogDirty = true;
    this.camTarget = null;
    if (mid) {
      const c = this.board.project(mid.gx, mid.gy);
      this.camX = c.x * this.zoom - this.viewW / 2;
      this.camY = c.y * this.zoom - this.viewH / 2;
    }
    this.clampCamera();
  }

  /**
   * Live twist of the view (radians) while the player turns the camera, shown as a rotation of the
   * ground plane about the screen centre. Past 45? it hands over to a view turned a quarter further,
   * which matches exactly, so a drag can spin the board continuously. Returns the quarter turns taken.
   */
  twistBy(d: number): number {
    this.twist += d;
    let steps = 0;
    while (this.twist > Math.PI / 4) {
      this.rotate(1);
      this.twist -= Math.PI / 2;
      steps++;
    }
    while (this.twist < -Math.PI / 4) {
      this.rotate(-1);
      this.twist += Math.PI / 2;
      steps--;
    }
    return steps;
  }

  /** Bakes the live twist into the view, so the board stays at exactly the angle the player left it. */
  commitTwist(): void {
    if (!this.twist) return;
    const a = this.angleV + this.twist;
    this.twist = 0;
    this.setAngle(a);
  }

  get tilt(): number {
    return this.tiltV;
  }

  /**
   * Pitches the camera (0.3 = low, looking across the field; 1 = straight top-down), keeping the
   * spot under (sx, sy) (default: screen centre) in place. The painted board is stretched while
   * the value keeps changing and repainted shortly after it settles.
   */
  setTilt(v: number, sx = this.viewW / 2, sy = this.viewH / 2, now = false): void {
    v = Math.max(TILT_MIN, Math.min(TILT_MAX, v));
    if (Math.abs(v - this.tiltV) < 1e-4) return;
    const g = this.board.unproject((sx + this.camX) / this.zoom, (sy + this.camY) / this.zoom);
    this.tiltV = v;
    this.board = new Board(this.state.width, this.state.height, this.angleV, v);
    this.camTarget = null;
    const rx = this.board.rotate(g.gx, g.gy);
    const c = this.board.projectView(rx[0], rx[1]);
    this.camX = c.x * this.zoom - sx;
    this.camY = c.y * this.zoom - sy;
    this.clampCamera();
    clearTimeout(this.tiltTimer);
    const repaint = () => {
      if (this.layerTilt === this.tiltV) return;
      const b = buildBoard(this.state, this.angleV, this.tiltV);
      this.layer = b.canvas;
      this.board = b.board;
      this.layerTilt = this.tiltV;
      this.fogDirty = true;
    };
    if (now) repaint();
    else this.tiltTimer = window.setTimeout(repaint, 220);
  }

  /** Draws a layer painted at pitch `from` stretched to the current pitch. */
  private drawStretched(img: HTMLCanvasElement, from: number): void {
    const k = this.tiltV / from;
    if (Math.abs(k - 1) < 1e-4) {
      this.ctx.drawImage(img, 0, 0);
      return;
    }
    const top = this.board.top;
    this.ctx.drawImage(img, 0, top - top * k, img.width, img.height * k);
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
      this.units.set(u.id, this.visual(u, 1, 0));
    }
    for (const id of [...this.facing.keys()]) if (!this.units.has(id)) this.facing.delete(id);
    for (const id of [...this.backs.keys()]) if (!this.units.has(id)) this.backs.delete(id);
    this.plantVis.clear();
    for (const p of state.plants ?? []) this.plantVis.set(p.y * state.width + p.x, { x: p.x, y: p.y, kind: p.kind, grown: p.regrow === undefined });
    this.refreshVision();
  }

  private visual(u: GameState['units'][number], alpha: number, flash: number): VisualUnit {
    return {
      id: u.id,
      defId: u.defId,
      owner: u.owner,
      x: u.x,
      y: u.y,
      hp: u.hp,
      acted: u.acted,
      boss: !!u.boss,
      alpha,
      flash,
      ox: 0,
      oy: 0,
      flashColor: 'white',
      rank: rankOf(u),
      poisoned: !!u.poison,
      stunned: !!u.stunned,
      shield: u.shield ?? 0,
      walk: -1,
      rot: 0,
      sink: 0,
      air: 0,
      scale: 1,
      sq: 0,
      spin: 0,
    };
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
    this.camTarget = null;
    this.camX += dx;
    this.camY += dy;
    this.clampCamera();
  }

  zoomAt(factor: number, sx: number, sy: number): void {
    this.camTarget = null;
    const wx = (sx + this.camX) / this.zoom;
    const wy = (sy + this.camY) / this.zoom;
    this.zoom = Math.max(0.3, Math.min(2.5, this.zoom * factor));
    this.camX = wx * this.zoom - sx;
    this.camY = wy * this.zoom - sy;
    this.clampCamera();
  }

  /** Glide the camera to a tile if it is near or beyond the screen edge. */
  focus(p: Point, force = false): void {
    const c = this.board.center(p.x, p.y);
    const sx = c.x * this.zoom - this.camX;
    const sy = c.y * this.zoom - this.camY;
    const m = TW * this.zoom * 1.4;
    if (force || sx < m || sy < m || sx > this.viewW - m || sy > this.viewH - m) {
      this.camTarget = { x: c.x * this.zoom - this.viewW / 2, y: c.y * this.zoom - this.viewH / 2 };
      if (this.speed === 0) {
        this.camX = this.camTarget.x;
        this.camY = this.camTarget.y;
        this.camTarget = null;
        this.clampCamera();
      }
    }
  }

  /** Stops any camera glide (the player grabbed the camera). */
  stopGlide(): void {
    this.camTarget = null;
  }

  /** Event-driven camera moves: only when following and the spot is visible to the viewer. */
  private autoFocus(p: Point): void {
    if (this.follow && this.tileVisible(p)) this.focus(p);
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
    return { x: (c.x - TW / 2) * this.zoom - this.camX, y: (c.y - this.board.th / 2) * this.zoom - this.camY, size: TW * this.zoom };
  }

  // ---------------------------------------------------------------- animation

  async play(events: GameEvent[]): Promise<void> {
    for (const e of events) {
      if (this.speed === 0) continue;
      if (this.hiddenEvent(e)) continue;
      this.onEvent?.(e);
      await this.playOne(e);
      if (e.type === 'death' || e.type === 'summon' || e.type === 'respawn' || e.type === 'capture' || e.type === 'demolish') this.refreshVision();
    }
    this.sync();
  }

  /** Events the viewer cannot see under fog are skipped rather than animated. */
  private hiddenEvent(e: GameEvent): boolean {
    if (!this.vis) return false;
    const shown = (id: number) => {
      const v = this.units.get(id);
      return !v || this.unitShown(v);
    };
    switch (e.type) {
      case 'move':
        return !shown(e.unitId) && !e.path.some((p) => this.tileVisible(p));
      case 'attack':
        return !shown(e.unitId) && !shown(e.targetId);
      case 'damage':
      case 'heal':
      case 'poison':
      case 'undying':
      case 'rankUp':
      case 'status':
        return !this.tileVisible(e);
      case 'death':
      case 'plant':
      case 'plantGrow':
        return !this.tileVisible(e);
      case 'summon':
      case 'respawn': {
        const u = this.state.units.find((x) => x.id === e.unitId);
        return !!u && !this.tileVisible(u) && teamOf(this.state, u.owner) !== this.viewerTeam;
      }
      default:
        return false;
    }
  }

  private ms(base: number): number {
    return base / this.speed;
  }

  private float(x: number, y: number, text: string, color: string, size = 17): void {
    this.floaters.push({ x, y, text, color, born: performance.now(), size });
  }

  private face(id: number, dx: number, dy: number): void {
    const s = this.board.screenDx(dx, dy);
    if (s !== 0) this.facing.set(id, s > 0 ? 1 : -1);
    const sy = this.board.project(dx, dy).y - this.board.project(0, 0).y;
    if (sy < 0) this.backs.set(id, true);
    else if (sy > 0) this.backs.set(id, false);
  }

  private async flash(v: VisualUnit, color: 'white' | 'red', ms: number): Promise<void> {
    v.flashColor = color;
    await this.tween(this.ms(ms), (t) => (v.flash = 1 - t));
  }

  /** Screen centre of a unit's footprint (between the four tiles of Baron's lair). */
  private centerOf(v: { x: number; y: number; defId: string }): { x: number; y: number } {
    const h = (sizeOf(v) - 1) / 2;
    return this.board.center(v.x + h, v.y + h);
  }

  private async die(v: VisualUnit): Promise<void> {
    const def = getDef(v.defId);
    const c = this.centerOf(v);
    const seed = ++this.fxSeed;
    const dir = this.facing.get(v.id) ?? 1;
    switch (deathStyle(def)) {
      case 'topple':
        await this.tween(this.ms(480), (t) => {
          v.rot = -dir * Math.min(1, t * 1.6) ** 2 * 1.3;
          v.alpha = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
        });
        this.spawnFx(dustFx(c, seed), this.ms(400));
        return;
      case 'explode':
        this.spawnFx(impactFx('explode', { x: c.x, y: c.y - bodyHeight(def) * 0.6 }, c, '#ff9a3a', dir, fxScale(def) * 1.3, seed), this.ms(IMPACT_MS.explode));
        this.shake = Math.max(this.shake, 6);
        v.flashColor = 'white';
        await this.tween(this.ms(260), (t) => {
          v.flash = 1 - t;
          v.alpha = 1 - t;
          v.oy = -t * 8;
        });
        return;
      case 'dissolve':
        this.spawnFx(dissolveFx(c, REGION_FX[def.region], seed), this.ms(700));
        await this.tween(this.ms(600), (t) => {
          v.alpha = 1 - t;
          v.oy = -t * 16;
        });
        return;
      case 'burrow':
        this.spawnFx(dustFx(c, seed), this.ms(600));
        await this.tween(this.ms(550), (t) => {
          v.sink = t * 46;
          v.alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        });
        return;
      case 'fall':
        await this.tween(this.ms(420), (t) => {
          v.oy = t * t * 16;
          v.rot = -dir * t * 0.7;
        });
        this.spawnFx(dustFx(c, seed), this.ms(400));
        this.shake = Math.max(this.shake, 2);
        await this.tween(this.ms(220), (t) => (v.alpha = 1 - t));
        return;
    }
  }

  private async appear(unitId: number): Promise<void> {
    const u = this.state.units.find((x) => x.id === unitId);
    if (!u) return;
    const v = this.visual(u, 0, 1);
    this.units.set(u.id, v);
    this.autoFocus(u);
    const def = getDef(u.defId);
    this.spawnFx(summonFx(this.board.center(u.x, u.y), def.region, ++this.fxSeed), this.ms(700));
    await this.tween(this.ms(380), (t) => {
      v.alpha = t;
      v.flash = 1 - t;
      v.oy = -(1 - t) * 10;
    });
  }

  private async playOne(e: GameEvent): Promise<void> {
    switch (e.type) {
      case 'move': {
        const v = this.units.get(e.unitId);
        if (!v || e.path.length < 2) return;
        this.autoFocus(e.path[e.path.length - 1]);
        const teleport = e.path.length === 2 && Math.abs(e.path[0].x - e.path[1].x) + Math.abs(e.path[0].y - e.path[1].y) > 1;
        if (teleport) {
          this.face(v.id, e.path[1].x - e.path[0].x, e.path[1].y - e.path[0].y);
          await this.tween(this.ms(200), (t) => (v.alpha = 1 - t));
          v.x = e.path[1].x;
          v.y = e.path[1].y;
          await this.tween(this.ms(200), (t) => (v.alpha = t));
          return;
        }
        const step = this.ms(getDef(v.defId).archetype === 'cavalry' ? 95 : 120);
        for (let i = 1; i < e.path.length; i++) {
          const a = e.path[i - 1];
          const b = e.path[i];
          this.face(v.id, b.x - a.x, b.y - a.y);
          await this.tween(step, (t) => {
            v.x = a.x + (b.x - a.x) * t;
            v.y = a.y + (b.y - a.y) * t;
            v.walk = i - 1 + t;
          });
        }
        v.walk = -1;
        return;
      }
      case 'attack':
        await this.playAttack(e);
        return;
      case 'damage': {
        const v = this.units.get(e.unitId);
        this.float(e.x, e.y, `-${e.amount}`, e.amount >= 6 ? '#ffb02e' : '#ff6b6b', Math.min(30, 14 + e.amount * 1.7));
        if (e.amount >= 6) this.shake = Math.max(this.shake, 2.5);
        if (v) {
          v.hp = Math.max(0, v.hp - e.amount);
          await this.flash(v, 'red', 280);
        } else await sleep(this.ms(200));
        return;
      }
      case 'poison': {
        const v = this.units.get(e.unitId);
        this.float(e.x, e.y, `-${e.amount} \u2623`, '#9eff3a', 15);
        if (v) {
          v.hp = Math.max(0, v.hp - e.amount);
          await this.flash(v, 'red', 200);
        }
        return;
      }
      case 'turret': {
        const board = this.board;
        const sc = board.center(e.x, e.y);
        const a = { x: sc.x, y: sc.y - structureCoreY('village') };
        const tv = this.units.get(e.targetId);
        const tc = board.center(e.to.x, e.to.y);
        const b = { x: tc.x, y: tc.y - (tv ? bodyHeight(getDef(tv.defId)) * 0.8 : 20) };
        const col = this.state.players[e.owner]?.color ?? '#ffd76a';
        this.autoFocus(e.to);
        const seed = ++this.fxSeed;
        const dur = this.ms(travelTime('beam', a, b) + 120);
        this.spawnFx(projectileFx('beam', a, b, col, 1.2, seed), dur);
        await sleep(dur * 0.6);
        this.spawnFx(impactFx('spark', b, tc, col, 1, 1.1, seed), this.ms(IMPACT_MS.spark));
        this.shake = Math.max(this.shake, 2);
        await sleep(this.ms(60));
        return;
      }
      case 'rankUp': {
        const v = this.units.get(e.unitId);
        if (v) v.rank = e.rank;
        this.float(e.x, e.y, `\u25B2 RANK ${ROMAN[e.rank] ?? e.rank}`, '#ffd76a', 15);
        const c = this.board.center(e.x, e.y);
        this.spawnFx(summonFx(c, 'demacia', ++this.fxSeed), this.ms(600));
        await sleep(this.ms(260));
        return;
      }
      case 'bounty':
        this.float(e.x, e.y, `+${e.gold} gold`, '#ffd24a', 15);
        await sleep(this.ms(160));
        return;
      case 'demolish': {
        const c = this.board.center(e.x, e.y);
        this.autoFocus(e);
        this.spawnFx(impactFx('explode', { x: c.x, y: c.y - 30 }, c, '#c44aff', 1, 2, ++this.fxSeed), this.ms(IMPACT_MS.explode * 1.4));
        this.spawnFx(dustFx(c, this.fxSeed, '#a090b0'), this.ms(700));
        this.shake = Math.max(this.shake, 8);
        this.float(e.x, e.y, 'DEMOLISHED!', '#e0a0ff', 18);
        await sleep(this.ms(420));
        return;
      }
      case 'respawn':
        await this.appear(e.unitId);
        return;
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
        await this.die(v);
        this.units.delete(e.unitId);
        return;
      }
      case 'summon':
        await this.appear(e.unitId);
        return;
      case 'captureStart': {
        const col = this.state.players[e.owner]?.color ?? '#c8aa6e';
        this.spawnFx(captureFx(this.board.center(e.x, e.y), col), this.ms(600));
        this.float(e.x, e.y, 'Capturing... (1/2)', col);
        await sleep(this.ms(260));
        return;
      }
      case 'capture': {
        const col = this.state.players[e.owner]?.color ?? '#c8aa6e';
        this.spawnFx(captureFx(this.board.center(e.x, e.y), col), this.ms(900));
        this.float(e.x, e.y, e.kind === 'village' ? (e.prev !== null ? 'Turret destroyed!' : 'Turret taken!') : e.kind === 'hexgate' ? 'Inhibitor taken!' : 'Nexus taken!', '#c8aa6e');
        await sleep(this.ms(320));
        return;
      }
      case 'ult': {
        await this.playUlt(e);
        return;
      }
      case 'plant': {
        await this.playPlant(e);
        return;
      }
      case 'plantGrow': {
        const pv = this.plantVis.get(e.y * this.state.width + e.x);
        if (pv) {
          pv.grown = true;
          pv.growAt = performance.now();
        }
        return;
      }
      case 'status': {
        const v = this.units.get(e.unitId);
        const c = this.board.center(e.x, e.y);
        if (e.status === 'stun') {
          if (v) v.stunned = true;
          this.float(e.x, e.y, 'STUNNED!', '#ffe36a', 16);
          this.spawnFx(stunBurstFx(c, ++this.fxSeed), this.ms(600));
        } else if (e.status === 'skip') {
          if (v) v.stunned = false;
          this.float(e.x, e.y, 'Stunned: turn lost', '#ffe36a', 14);
        } else if (e.status === 'shield') {
          if (v) v.shield = Math.max(v.shield, e.amount ?? 0);
          this.float(e.x, e.y, `+${e.amount} SHIELD`, '#a8e4ff', 15);
          this.spawnFx(shieldBurstFx(c), this.ms(550));
        } else {
          if (v) v.shield = Math.max(0, v.shield - (e.amount ?? 0));
          this.float(e.x, e.y, `Blocked ${e.amount}`, '#a8e4ff', 14);
          this.spawnFx(shieldBurstFx(c), this.ms(400));
        }
        await sleep(this.ms(e.status === 'skip' ? 260 : 160));
        return;
      }
      default:
        return;
    }
  }

  /**
   * Champion ultimate: the scene darkens into a letterboxed cinematic, then the champion's own
   * choreography plays (see ult-scripts.ts), falling back to a generic charge, shot and shockwave.
   */
  private async playUlt(e: Extract<GameEvent, { type: 'ult' }>): Promise<void> {
    const v = this.units.get(e.unitId);
    const def = v ? getDef(v.defId) : null;
    const color = def ? ultColor(def) : '#ffd76a';
    this.autoFocus(e);
    this.float(e.x, e.y, e.name.toUpperCase() + '!', color, 24);
    void this.tween(this.ms(260), (t) => (this.cine = Math.max(this.cine, t)));
    const script = def ? ULT_SCRIPTS[def.name] : undefined;
    // Let the splash banner sweep out before the show starts.
    await sleep(this.ms(820));
    try {
      if (script && v && def) await this.directUlt(script, e, v, def, color);
      else await this.playUltGeneric(e);
    } finally {
      if (v) {
        v.ox = 0;
        v.oy = 0;
        v.air = 0;
        v.scale = 1;
        v.sq = 0;
        v.spin = 0;
        v.alpha = 1;
        v.flash = 0;
      }
      void this.tween(this.ms(380), (t) => (this.cine = Math.min(this.cine, 1 - t)));
    }
  }

  private async directUlt(script: UltScript, e: Extract<GameEvent, { type: 'ult' }>, v: VisualUnit, def: UnitDef, color: string): Promise<void> {
    const board = this.board;
    const centre = (p: Point) => board.center(p.x, p.y);
    const cc = centre(e);
    const area = e.area.map(centre);
    const target = e.target ? centre(e.target) : null;
    const focus = area.length ? { x: area.reduce((s, p) => s + p.x, 0) / area.length, y: area.reduce((s, p) => s + p.y, 0) / area.length } : cc;
    const aim = e.target ?? (e.area.length ? e.area[e.area.length - 1] : null);
    if (aim) this.face(v.id, aim.x - e.x, aim.y - e.y);
    const dir = this.facing.get(v.id) ?? 1;
    const body = bodyHeight(def);
    const mend = def.ult?.kind === 'mend';
    const victims = mend ? [] : [...this.units.values()].filter((u) => u !== v && u.owner !== v.owner && e.area.some((p) => covers(u, p.x, p.y)));
    // Charge-up: the champion glows while energy gathers.
    const charge = this.ms(360);
    this.spawnFx(chargeFx(cc, color, ++this.fxSeed), charge * 1.4);
    v.flashColor = 'white';
    await this.tween(charge, (t) => (v.flash = Math.sin(t * Math.PI) * 0.8));
    const col = this.state.players[v.owner]?.color ?? '#888';
    const d: Director = {
      c: cc,
      hand: { x: cc.x + dir * 8, y: cc.y - body * 0.75 },
      color,
      area,
      target,
      focus,
      caster: v,
      victims,
      flat: board.flat,
      tw: TW,
      wait: (ms) => sleep(this.ms(ms)),
      tween: (ms, f) => this.tween(this.ms(ms), f),
      fx: (draw, ms) => this.spawnFx(draw, this.ms(ms)),
      impact: (kind, at, scale = 1) => this.spawnFx(impactFx(kind, at, { x: at.x, y: at.y + 14 }, color, dir, scale, ++this.fxSeed), this.ms(IMPACT_MS[kind] * 1.2)),
      shake: (n) => (this.shake = Math.max(this.shake, n)),
      flash: (c = color, ms = 380) => (this.screenFlash = { start: performance.now(), dur: this.ms(ms), color: c }),
      punch: (n) =>
        void this.tween(this.ms(420), (t) => (this.punchV = n * (t < 0.15 ? t / 0.15 : (1 - t) ** 2 / 0.7225))).then(() => (this.punchV = 0)),
      tiles: (ms = 1100) => (this.ultFx = { tiles: e.area, start: performance.now(), dur: this.ms(ms), color }),
      ghost: (ox, oy, alpha = 0.5, ms = 300) => {
        const img = unitSprite(def, col, this.backs.get(v.id) ?? false);
        const fdir = this.facing.get(v.id) ?? 1;
        this.spawnFx((ctx, p) => {
          ctx.globalAlpha = alpha * (1 - p);
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(cc.x + ox, cc.y + 2 + oy);
          ctx.scale(fdir, 1);
          ctx.drawImage(img, -ANCHOR_X, -ANCHOR_Y, SPRITE_W, SPRITE_H);
        }, this.ms(ms));
      },
      hit: (power = 14, from) => {
        for (const u of victims) {
          const uc = centre(u);
          const src = from ?? cc;
          const dx = uc.x - src.x;
          const dy = uc.y - src.y;
          const len = Math.hypot(dx, dy) || 1;
          u.flashColor = 'red';
          void this.tween(this.ms(360), (t) => {
            const k = Math.sin(t * Math.PI);
            u.flash = 1 - t;
            u.air = k * power * 0.7;
            u.ox = (dx / len) * k * Math.min(10, power * 0.4);
            u.oy = (dy / len) * k * Math.min(10, power * 0.4) * board.flat;
            u.sq = t < 0.3 ? -0.15 : 0.08 * k;
          }).then(() => {
            u.air = 0;
            u.ox = 0;
            u.oy = 0;
            u.sq = 0;
          });
        }
      },
      seed: () => ++this.fxSeed,
    };
    await script(d);
  }

  /** Generic ultimate: charge-up, the shot, then a screen-shaking impact over the whole area. */
  private async playUltGeneric(e: Extract<GameEvent, { type: 'ult' }>): Promise<void> {
    const v = this.units.get(e.unitId);
    const def = v ? getDef(v.defId) : null;
    const color = def ? ultColor(def) : '#ffd76a';
    const u = def?.ult;
    const cc = this.board.center(e.x, e.y);
    const body = def ? bodyHeight(def) : 30;
    const from = { x: cc.x, y: cc.y - body * 0.7 };
    const charge = this.ms(480);
    this.spawnFx(chargeFx(cc, color, ++this.fxSeed), charge * 1.4);
    if (v) {
      v.flashColor = 'white';
      void this.tween(charge, (t) => (v.flash = Math.sin(t * Math.PI) * 0.8));
    }
    await sleep(charge);
    const centre = (p: Point) => this.board.center(p.x, p.y);
    const avg = (pts: Point[]) => {
      const cs = pts.map(centre);
      return { x: cs.reduce((s, p) => s + p.x, 0) / cs.length, y: cs.reduce((s, p) => s + p.y, 0) / cs.length };
    };
    const selfCast = !u || u.kind === 'quake' || u.kind === 'mend';
    if (!selfCast && e.area.length) {
      const shots: P2[] = u!.kind === 'volley' ? e.area.map(centre) : [u!.kind === 'line' ? centre(e.area[e.area.length - 1]) : e.target ? centre(e.target) : avg(e.area)];
      const beam = u!.kind === 'line';
      let longest = 0;
      for (const s of shots) {
        const to = { x: s.x, y: s.y - 18 };
        const d = Math.hypot(to.x - from.x, to.y - from.y);
        const dur = this.ms(beam ? 520 : Math.max(220, d / 1.1));
        longest = Math.max(longest, dur);
        this.spawnFx(ultShotFx(from, to, color, beam, ++this.fxSeed), beam ? dur * 1.5 : dur);
      }
      await sleep(beam ? longest * 0.5 : longest);
    }
    const impactAt = selfCast || !e.area.length ? cc : u!.kind === 'volley' ? null : u!.kind === 'line' ? avg(e.area) : e.target ? centre(e.target) : avg(e.area);
    const span = e.area.length ? Math.max(...e.area.map((p) => Math.hypot(centre(p).x - (impactAt ?? cc).x, centre(p).y - (impactAt ?? cc).y))) : 0;
    if (impactAt) this.spawnFx(shockwaveFx(impactAt, color, Math.max(60, span + 40), ++this.fxSeed), this.ms(1000));
    else for (const p of e.area) this.spawnFx(shockwaveFx(centre(p), color, 50, ++this.fxSeed), this.ms(800));
    const dur = this.ms(1100);
    this.ultFx = { tiles: e.area, start: performance.now(), dur, color };
    this.screenFlash = { start: performance.now(), dur: this.ms(420), color };
    this.shake = Math.max(this.shake, u?.kind === 'mend' && !u.pulse ? 4 : 13);
    await sleep(this.ms(380));
  }

  /** A unit uses a plant: the plant pops with its own effect before the heal/damage/shield lands. */
  private async playPlant(e: Extract<GameEvent, { type: 'plant' }>): Promise<void> {
    const pv = this.plantVis.get(e.y * this.state.width + e.x);
    if (pv) pv.grown = false;
    const c = this.board.center(e.x, e.y);
    const seed = ++this.fxSeed;
    this.autoFocus(e);
    if (e.kind === 'honeyfruit') {
      this.spawnFx(impactFx('burst', { x: c.x, y: c.y - 14 }, c, '#ffc94a', 1, 1.2, seed), this.ms(IMPACT_MS.burst));
      this.spawnFx(plantMotesFx(c, '255,210,90', seed, 46), this.ms(900));
      this.float(e.x, e.y, 'Honeyfruit', '#ffd76a', 14);
      await sleep(this.ms(320));
    } else if (e.kind === 'blastcone') {
      this.spawnFx(impactFx('explode', { x: c.x, y: c.y - 16 }, c, '#ff8a2a', 1, 1.7, seed), this.ms(IMPACT_MS.explode * 1.2));
      this.spawnFx(shockwaveFx(c, '#ff9a3a', TW * 1.15, seed), this.ms(650));
      this.spawnFx(dustFx(c, seed, '#9a8060'), this.ms(600));
      this.shake = Math.max(this.shake, 7);
      this.float(e.x, e.y, 'Blast Cone!', '#ffb36a', 16);
      await sleep(this.ms(380));
    } else {
      this.spawnFx(shockwaveFx(c, '#b98cff', TW * 2.4, seed), this.ms(1100));
      this.spawnFx(plantMotesFx(c, '200,160,255', seed, 70), this.ms(1200));
      this.float(e.x, e.y, "Scryer's Bloom", '#d7c0ff', 14);
      await sleep(this.ms(340));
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
    const fromC = this.centerOf({ ...e.from, defId: v.defId });
    const toC = tv ? this.centerOf({ ...e.to, defId: tv.defId }) : board.center(e.to.x, e.to.y);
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
    const adjacent = gridDist({ ...e.from, defId: v.defId }, tv ? { ...e.to, defId: tv.defId } : e.to) <= 1;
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
    if (this.camTarget) {
      const bx = this.camX;
      const by = this.camY;
      this.camX += (this.camTarget.x - this.camX) * 0.16;
      this.camY += (this.camTarget.y - this.camY) * 0.16;
      this.clampCamera();
      if (Math.abs(this.camX - bx) + Math.abs(this.camY - by) < 0.4) this.camTarget = null;
    }
    if (this.fogDirty) this.buildFog();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.background();
    ctx.save();
    if (this.twist || this.punchV) {
      const f = board.flat;
      ctx.translate(this.viewW / 2, this.viewH / 2);
      if (this.punchV) ctx.scale(1 + this.punchV, 1 + this.punchV);
      if (this.twist) {
        ctx.scale(1, f);
        ctx.rotate(this.twist);
        ctx.scale(1, 1 / f);
      }
      ctx.translate(-this.viewW / 2, -this.viewH / 2);
    }
    const sx = this.shake ? (Math.random() - 0.5) * 2 * this.shake : 0;
    const sy = this.shake ? (Math.random() - 0.5) * 2 * this.shake : 0;
    this.shake = this.shake < 0.2 ? 0 : this.shake * 0.86;
    ctx.translate(-this.camX + sx, -this.camY + sy);
    ctx.scale(this.zoom, this.zoom);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    this.drawStretched(this.layer, this.layerTilt);
    if (this.fogLayer) this.drawStretched(this.fogLayer, this.fogTilt);
    if (this.cine > 0) {
      ctx.fillStyle = `rgba(6,4,16,${0.42 * this.cine})`;
      ctx.fillRect(-this.layer.width, -this.layer.height, this.layer.width * 3, this.layer.height * 3);
    }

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
        const a = Math.sin(Math.min(1, age * 2.2) * Math.PI * 0.5) * (1 - age);
        const n = parseInt(this.ultFx.color.slice(1), 16);
        const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
        for (const p of this.ultFx.tiles) {
          board.tilePath(ctx, p.x, p.y, 0);
          ctx.fillStyle = `rgba(${rgb},${0.6 * a})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255,255,255,${a})`;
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
      ctx.scale(1, this.board.flat);
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.restore();
    }

    if (this.hover) this.cursor(this.hover, 'rgba(255,255,255,0.9)', t);
    if (h.selected) this.cursor(h.selected, '#ffd700', t);

    // Team bases under every unit.
    const shown = [...this.units.values()].filter((v) => this.unitShown(v));
    for (const v of shown) {
      const c = this.centerOf(v);
      const big = sizeOf(v);
      const col = state.players[v.owner]?.color ?? '#888';
      ctx.save();
      ctx.globalAlpha = v.alpha;
      ctx.translate(c.x + v.ox, c.y + v.oy);
      ctx.scale(big * (big > 1 ? 1.2 : 1), this.board.flat * big * (big > 1 ? 1.2 : 1));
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
      if (!this.tileExplored(s.x, s.y)) continue;
      const dim = !this.tileVisible(s);
      items.push({
        depth: board.center(s.x, s.y).y,
        draw: () => {
          const c = board.center(s.x, s.y);
          if (dim) ctx.filter = 'brightness(0.5) saturate(0.6)';
          drawStructure(ctx, s.kind, s.owner === null ? null : state.players[s.owner].color, c.x, c.y, t, state.theme);
          if (dim) ctx.filter = 'none';
          const cap = s.capturing && !dim ? captureProgress(state, s) : null;
          if (cap) this.drawCaptureProgress(ctx, c, state.players[cap.owner]?.color ?? '#c8aa6e', t, 3 - (cap.left ?? 1));
        },
      });
    }
    if (this.plantVis.size) {
      const occupied = new Set(shown.map((v) => Math.round(v.y) * w + Math.round(v.x)));
      const flat = board.flat;
      for (const [k, pv] of this.plantVis) {
        if (!this.tileExplored(pv.x, pv.y)) continue;
        const c = board.center(pv.x, pv.y);
        // Shuffle aside when a unit stands on it so both stay readable.
        const px = occupied.has(k) ? c.x + 17 : c.x;
        const py = occupied.has(k) ? c.y - 5 : c.y;
        const dim = !this.tileVisible(pv);
        items.push({
          depth: py - 0.5,
          draw: () => {
            if (dim) ctx.filter = 'brightness(0.55) saturate(0.6)';
            if (pv.grown) {
              const g = pv.growAt ? Math.min(1, (now - pv.growAt) / 600) : 1;
              const ease = g < 1 ? 1 + Math.sin(g * Math.PI) * 0.25 - (1 - g) : 1;
              drawPlant(ctx, pv.kind, px, py, t, flat, Math.max(0.05, ease), k % 7);
            } else drawSprout(ctx, pv.kind, px, py, t, flat);
            if (dim) ctx.filter = 'none';
          },
        });
      }
    }
    const cx = state.width / 2;
    const cy = state.height / 2;
    for (const v of shown) {
      items.push({ depth: this.centerOf(v).y + 0.6 * (board.th / 2) * sizeOf(v), draw: () => this.drawUnit(v, t, cx, cy) });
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
      this.label(end.x, end.y + board.th / 2 + 9, h.pathNote, '#dff0ff', 11);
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
      ctx.font = `bold ${Math.round(f.size * (age < 0.12 ? 1 + (0.12 - age) * 3 : 1))}px Georgia, serif`;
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
    if (this.showDayNight) {
      const tint = dayTint(state.round);
      if (tint) {
        ctx.fillStyle = tint.color;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }
    }
    if (this.showWeather) this.weather.draw(ctx, this.viewW, this.viewH, now);
    // Canvas weave over everything, so the scene reads as a painting.
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = canvasGrain(ctx);
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    ctx.restore();
    if (this.cine > 0) {
      const bar = Math.min(this.viewH * 0.075, 56) * this.cine;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, this.viewW, bar);
      ctx.fillRect(0, this.viewH - bar, this.viewW, bar);
    }
    if (this.screenFlash) {
      const f = this.screenFlash;
      const age = (now - f.start) / f.dur;
      if (age >= 1) this.screenFlash = null;
      else {
        const g = ctx.createRadialGradient(this.viewW / 2, this.viewH / 2, 0, this.viewW / 2, this.viewH / 2, Math.max(this.viewW, this.viewH) * 0.7);
        const al = (1 - age) * (1 - age);
        g.addColorStop(0, `rgba(255,255,255,${0.55 * al})`);
        g.addColorStop(1, f.color + Math.round(al * 110).toString(16).padStart(2, '0'));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }
    }
  }

  /** A structure being claimed: a ring filled by thirds in the capturer's colour and a raised pennant. */
  private drawCaptureProgress(ctx: CanvasRenderingContext2D, c: { x: number; y: number }, color: string, t: number, done: number): void {
    const f = this.board.flat;
    const r = 30;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(1, f);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8 + Math.sin(t / 220) * 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * done) / 3);
    ctx.stroke();
    ctx.restore();
    // Pennant on a pole, fluttering.
    const px = c.x + r * 0.95;
    const py = c.y - 6;
    ctx.save();
    ctx.strokeStyle = '#2a2016';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - 30);
    ctx.stroke();
    const wv = Math.sin(t / 160) * 2;
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py - 30);
    ctx.quadraticCurveTo(px + 8, py - 28 + wv, px + 16, py - 25 + wv);
    ctx.quadraticCurveTo(px + 8, py - 21 - wv, px, py - 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText(`${done}/3`, px, py + 9);
    ctx.fillText(`${done}/3`, px, py + 9);
    ctx.restore();
  }

  private drawUnit(v: VisualUnit, t: number, cx: number, cy: number): void {
    const { ctx, state, board } = this;
    const def = getDef(v.defId);
    const col = state.players[v.owner]?.color ?? '#888';
    const c = this.centerOf(v);
    // Multi-tile monsters (Baron) are drawn to fill their lair.
    const grow = sizeOf(v) > 1 ? 1.75 : 1;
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
      ctx.scale(1, this.board.flat);
      ctx.beginPath();
      ctx.arc(0, 0, 13 - lift * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fill();
      ctx.restore();
    }
    const acted = v.acted && v.owner === state.current;
    const back = this.backs.get(v.id) ?? false;
    const img = acted ? spriteVariant(def, col, 'gray', back) : unitSprite(def, col, back);
    // Walk cycle (a gallop for mounts), idle breathing, and death lean/sink.
    let bob = 0;
    let tilt = 0;
    if (v.walk >= 0 && !flies) {
      const gallop = def.archetype === 'cavalry' || def.archetype === 'beast';
      bob = Math.abs(Math.sin(v.walk * Math.PI)) * (gallop ? 5 : 3);
      tilt = Math.sin(v.walk * Math.PI * 2) * (gallop ? 0.09 : 0.05);
    } else if (v.walk >= 0) tilt = 0.12;
    const breathe = v.walk < 0 && v.alpha === 1 ? 1 + Math.sin(t * 2.1 + v.id * 1.7) * 0.014 : 1;
    if (v.air > 0.5 && !flies) {
      ctx.save();
      ctx.translate(c.x + v.ox, c.y + v.oy);
      ctx.scale(1, this.board.flat);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(5, 14 - v.air * 0.08), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fill();
      ctx.restore();
    }
    ctx.translate(c.x + v.ox, c.y + 2 - lift + v.oy - bob - v.air);
    if (v.sink) {
      ctx.beginPath();
      ctx.rect(-SPRITE_W, -SPRITE_H * 2, SPRITE_W * 2, SPRITE_H * 2);
      ctx.clip();
      ctx.translate(0, v.sink);
    }
    ctx.rotate(v.rot + tilt * dir);
    // Spin reads as the sprite turning edge-on and back.
    const turn = v.spin ? Math.cos(v.spin) : 1;
    const sx = dir * v.scale * (1 - v.sq * 0.5) * (Math.abs(turn) < 0.15 ? Math.sign(turn || 1) * 0.15 : turn);
    ctx.scale(sx * grow, breathe * v.scale * (1 + v.sq) * grow);
    ctx.drawImage(img, -ANCHOR_X, -ANCHOR_Y, SPRITE_W, SPRITE_H);
    if (v.flash > 0) {
      ctx.globalAlpha = v.alpha * v.flash * (v.flashColor === 'red' ? 0.7 : 1);
      ctx.drawImage(spriteVariant(def, col, v.flashColor, back), -ANCHOR_X, -ANCHOR_Y, SPRITE_W, SPRITE_H);
    }
    ctx.restore();
    if (v.rank > 0 && v.alpha > 0.5) {
      ctx.save();
      ctx.fillStyle = '#ffd24a';
      ctx.strokeStyle = '#2a1a00';
      ctx.lineWidth = 1;
      for (let i = 0; i < v.rank; i++) {
        const x = c.x - 17;
        const y = c.y - 2 - i * 4.5;
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 2);
        ctx.lineTo(x, y + 1.5);
        ctx.lineTo(x + 5, y - 2);
        ctx.lineTo(x + 5, y + 0.5);
        ctx.lineTo(x, y + 4);
        ctx.lineTo(x - 5, y + 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    if (v.poisoned && v.alpha > 0.5) {
      ctx.save();
      ctx.fillStyle = '#9eff3a';
      ctx.strokeStyle = '#1a3000';
      ctx.lineWidth = 1;
      const x = c.x + 15;
      const y = c.y - 18 + Math.sin(t * 3 + v.id) * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.quadraticCurveTo(x + 4, y, x, y + 3);
      ctx.quadraticCurveTo(x - 4, y, x, y - 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if ((v.stunned || v.shield > 0) && v.alpha > 0.5) drawStatus(ctx, { x: c.x + v.ox, y: c.y + v.oy }, bodyHeight(def), t, v.stunned, v.shield);
    const hp = Math.round(v.hp);
    const max = maxHpOf(v);
    if (hp < max || max > 10) {
      const bx = c.x + 15 * grow;
      const by = c.y - 4;
      ctx.save();
      ctx.globalAlpha = v.alpha;
      ctx.beginPath();
      ctx.arc(bx, by, hp >= 10 ? 9.5 : 7.5, 0, Math.PI * 2);
      ctx.fillStyle = hp <= max * 0.3 ? '#b32a20' : '#1d1a16';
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

/** Glowing motes rising and spreading from a point. */
function plantMotesFx(c: P2, rgb: string, seed: number, spread: number): Fx['draw'] {
  const motes = Array.from({ length: 16 }, (_, i) => {
    const r = Math.sin(seed * 97.3 + i * 12.9) * 43758.5;
    const f = r - Math.floor(r);
    return { a: (i / 16) * Math.PI * 2 + f, d: 0.4 + f * 0.6, s: 1.2 + f * 1.6 };
  });
  return (ctx, p) => {
    for (const m of motes) {
      const x = c.x + Math.cos(m.a) * spread * m.d * p;
      const y = c.y - 10 + Math.sin(m.a) * spread * m.d * p * 0.5 - p * 34;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = `rgb(${rgb})`;
      ctx.beginPath();
      ctx.arc(x, y, m.s * (1 - p * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}
