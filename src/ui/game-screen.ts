import { aiNextCommand } from '../ai/ai';
import { previewAttack, coverStars } from '../core/combat';
import { applyCommand, deserialize, serialize } from '../core/game';
import { reachable, pathTo } from '../core/pathfinding';
import { PLANT_INFO, plantAt, plantWouldTrigger } from '../core/plants';
import {
  allegianceCap, allegianceLevel,
  ALLEGIANCE_PER_LEVEL,
  attackTargets,
  buyBlocker,
  canCaptureAt,
  captureProgress,
  capturesInstantly,
  canShop,
  currentPlayer,
  demolishTargets,
  dist,
  healTargets,
  idx,
  incomeFor,
  isJungle,
  structureAt,
  summoners,
  summonOptions,
  summonTiles,
  affordableSummons,
  ultSelfCast,
  terrainAt,
  unitAt,
  ultArea,
  ultReady,
  ultTargets,
  ultUsefulHere,
} from '../core/queries';
import { MAX_DRAKES, RANK_XP, unitStats } from '../core/stats';
import type { Command, GameEvent, GameState, Point, Structure, Unit, UnitDef } from '../core/types';
import { teamOf, TURRET_DAMAGE, TURRET_RANGE } from '../core/vision';
import { ITEM_BY_ID, ITEMS, MAX_ITEMS } from '../data/items';
import { REGION_PASSIVES, REGIONS } from '../data/regions';
import { TERRAIN } from '../data/terrain';
import { ABILITY_INFO, getDef } from '../data/units';
import { attackLook, type AttackStyle } from '../render/attack-fx';
import { TW } from '../render/iso';
import { emptyHighlights, Renderer } from '../render/renderer';
import { unitIcon } from '../render/sprites';
import { mapPreview } from '../render/terrain';
import { audio, type Sfx } from './audio';
import { button, clear, h, modal, toast } from './dom';
import { storage } from './storage';

export interface GameHooks {
  objectiveText?: string;
  /** Called after every HUD refresh (the tutorial coach uses this to advance its steps). */
  onRefresh?(screen: GameScreen): void;
  onQuit(): void;
  /** Called once when the game ends; return true to suppress the default game-over dialog. */
  onGameOver?(state: GameState): boolean | void;
  showRules(): void;
}

type Mode =
  | { kind: 'idle' }
  | { kind: 'selected'; unit: Unit }
  | { kind: 'moved'; unit: Unit; dest: Point }
  | { kind: 'summon'; def: UnitDef }
  | { kind: 'ult'; unit: Unit; dest: Point }
  | { kind: 'inspect'; unit: Unit }
  | { kind: 'locked' };

const STRUCT_NAME = { nexus: 'Nexus', village: 'Turret', hexgate: 'Inhibitor' } as const;
const MULTI_KILL = ['', '', 'DOUBLE KILL!', 'TRIPLE KILL!', 'QUADRA KILL!', 'PENTAKILL!'];
const EPIC: Record<string, string> = { 'neutral-baron-nashor': 'Baron Nashor', 'neutral-elemental-drake': 'The Elemental Drake', 'neutral-rift-herald': 'The Rift Herald' };

export class GameScreen {
  private state: GameState;
  private root: HTMLElement;
  private hooks: GameHooks;
  private renderer!: Renderer;
  private mode: Mode = { kind: 'idle' };
  private els!: {
    top: HTMLElement;
    info: HTMLElement;
    allegiance: HTMLElement;
    players: HTMLElement;
    log: HTMLElement;
    actions: HTMLElement;
    endBtn: HTMLButtonElement;
    summonBtn: HTMLButtonElement;
    readyBtn: HTMLButtonElement;
  };
  private showReady = false;
  /** Units the player skipped this turn (Civ "skip"): cycled to last. */
  private skipped = new Set<number>();
  private destroyed = false;
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);
  private drag: { x: number; y: number; camX: number; camY: number; moved: boolean; tilt: number; mode: 'pan' | 'orbit'; multi: boolean; touch: boolean; lastX: number } | null = null;
  /** Active pointers on the board (touch fingers or the mouse). */
  private pointers = new Map<number, { x: number; y: number }>();
  /** Two-finger gesture: pinch (zoom + pan) or a vertical swipe (tilt), decided once the fingers move. */
  /** Two-finger gesture, Google Maps style: pinch zooms and pans, twist turns, a vertical two-finger drag tilts. */
  private gesture: { dist0: number; mx0: number; my0: number; dist: number; mx: number; my: number; ang: number; twist: number; rotating: boolean; turned: boolean; mode: 'pinch' | 'tilt' | null } | null = null;
  /** Right-drag tilted the camera, so the following contextmenu is not a command. */
  private suppressContext = false;
  /** Touch: an attack target tapped once (shows the forecast); a second tap confirms. */
  private tapArmed = -1;
  /** Touch-first UI: taps instead of clicks, no keyboard hints. */
  private touchUI = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  private compactMq = window.matchMedia?.('(max-width: 900px), (max-height: 520px)');
  private gameEl!: HTMLElement;
  private tiltEl!: HTMLElement;
  private infoBtn!: HTMLButtonElement;
  private menuBtn!: HTMLButtonElement;
  private settings = storage.settings();
  private gameOverShown = false;
  private pendingEndTurn = false;
  private turnKills = new Map<number, number>();
  private banners: { text: string; sub: string; tone: string }[] = [];
  private bannerBusy = false;
  private bannerEl!: HTMLElement;
  private compassEl!: HTMLElement;
  private shopBtn!: HTMLButtonElement;
  private undoBtn!: HTMLButtonElement;
  private minimap!: HTMLCanvasElement;
  private minimapBase: { key: string; canvas: HTMLCanvasElement } | null = null;
  private splashEl!: HTMLElement;
  /** Serialized states before each undoable move this turn (Civ-style "undo move"). */
  private undoStack: string[] = [];
  /** Hovered village: its turret range is outlined while idle. */
  private turretHover: Set<number> | null = null;

  constructor(root: HTMLElement, state: GameState, hooks: GameHooks) {
    this.root = root;
    this.state = state;
    this.hooks = hooks;
    audio.configure(this.settings.sound, this.settings.voice, this.settings.voiceName);
    this.build();
    window.addEventListener('keydown', this.keyHandler);
    this.initViewer();
    this.refresh();
    void this.startTurn(true);
  }

  destroy(): void {
    this.destroyed = true;
    this.renderer.destroy();
    window.removeEventListener('keydown', this.keyHandler);
    window.speechSynthesis?.cancel();
  }

  get gameState(): GameState {
    return this.state;
  }

  /** Current interaction mode (the tutorial coach reads this). */
  get modeKind(): Mode['kind'] {
    return this.mode.kind;
  }

  /** Fog of war: show the board as the (first) human summoner sees it; AI-only games reveal everything. */
  private initViewer(): void {
    const s = this.state;
    if (!s.fog) return this.renderer.setViewer(null);
    const cur = currentPlayer(s);
    const human = cur.kind === 'human' ? cur : s.players.find((p) => p.kind === 'human');
    this.renderer.setViewer(human ? teamOf(s, human.id) : null);
  }

  // ------------------------------------------------------------------ layout

  private build(): void {
    clear(this.root);
    const canvas = h('canvas', { class: 'board-canvas', 'data-testid': 'board' });
    const endBtn = button('End Turn (E)', () => (this.isHumanTurn() && this.readyUnits().length && this.mode.kind !== 'locked' ? this.selectNext() : this.requestEndTurn()), 'primary turn-btn', { 'data-testid': 'end-turn' });
    const summonBtn = button('Summon (S)', () => this.openSummon(), '', { 'data-testid': 'summon' });
    const readyBtn = button('Ready units', () => this.toggleReady(), 'ready-toggle', {
      'data-testid': 'ready-units',
      title: "Mark every unit that hasn't moved or acted this turn (Enter)",
    });
    const top = h('div', { class: 'hud-stats' });
    const actions = h('div', { class: 'actionbar' });
    const info = h('section', { class: 'panel info' });
    const allegiance = h('section', { class: 'panel allegiance' });
    const players = h('section', { class: 'panel players' });
    const log = h('section', { class: 'panel log' });
    this.bannerEl = h('div', { class: 'announcer', 'data-testid': 'announcer', 'aria-live': 'polite' });
    const compass = h('span', { class: 'compass', title: 'Board angle', 'data-testid': 'compass' });
    const zoomBy = (f: number) => this.renderer.zoomAt(f, this.renderer.canvas.clientWidth / 2, this.renderer.canvas.clientHeight / 2);
    const view = h(
      'div',
      { class: 'view-controls' },
      button('\u27F2', () => this.rotateView(-1), '', { title: 'Rotate board left ([ or Q)', 'aria-label': 'Rotate board left', 'data-testid': 'rotate-left' }),
      compass,
      button('\u27F3', () => this.rotateView(1), '', { title: 'Rotate board right (])', 'aria-label': 'Rotate board right', 'data-testid': 'rotate-right' }),
      button('+', () => zoomBy(1.15), 'zoom-btn', { title: 'Zoom in (or pinch)', 'aria-label': 'Zoom in' }),
      button('\u2212', () => zoomBy(1 / 1.15), 'zoom-btn', { title: 'Zoom out (or pinch)', 'aria-label': 'Zoom out' }),
      button('\u2302', () => this.renderer.fit(), '', { title: 'Show the whole map (Home)', 'aria-label': 'Show the whole map' }),
      button('\u25E2', () => this.tiltView(-0.07), 'tilt-btn', { title: 'Lower the camera (Page Down, right-drag, or two-finger swipe)', 'aria-label': 'Lower camera', 'data-testid': 'tilt-down' }),
      (this.tiltEl = h('span', { class: 'compass tilt-read', title: 'Camera angle', 'data-testid': 'tilt' })),
      button('\u25E5', () => this.tiltView(0.07), 'tilt-btn', { title: 'Raise the camera toward top-down (Page Up)', 'aria-label': 'Raise camera', 'data-testid': 'tilt-up' }),
      button('\uD83D\uDDFA', () => this.minimap.parentElement?.classList.toggle('collapsed'), 'map-toggle', { title: 'Show or hide the minimap (M)', 'aria-label': 'Toggle minimap', 'data-testid': 'minimap-toggle' }),
    );
    this.compassEl = compass;
    const shopBtn = button('Shop (B)', () => this.openShop(), '', { 'data-testid': 'shop', title: 'Buy items for your champion (at your Nexus, or while it is dead)' });
    const undoBtn = button('\u21B6 Undo', () => this.undo(), 'undo-btn', { 'data-testid': 'undo', title: 'Undo the last move (Ctrl+Z). Only moves that revealed nothing new can be undone.' });
    this.shopBtn = shopBtn;
    this.undoBtn = undoBtn;
    this.minimap = h('canvas', { class: 'minimap', 'data-testid': 'minimap', title: 'Minimap: click to jump there' }) as HTMLCanvasElement;
    this.minimap.addEventListener('click', (e) => this.onMinimapClick(e));
    this.splashEl = h('div', { class: 'ult-splash', 'aria-hidden': 'true' });
    const infoBtn = button('\u24D8 Info', () => this.toggleSheet(), 'info-toggle', { 'data-testid': 'info-toggle', title: 'Unit, mastery and match details' });
    const menuBtn = button('Menu', () => this.openMenu(), '', { 'data-testid': 'menu' });
    this.infoBtn = infoBtn;
    this.menuBtn = menuBtn;
    const sheetClose = button('\u2715', () => this.toggleSheet(false), 'sheet-close', { 'aria-label': 'Close details' });
    const screen = h(
      'div',
      { class: `game${this.touchUI ? ' touch' : ''}` },
      h('header', { class: 'topbar' }, top, h('div', { class: 'top-buttons' }, undoBtn, readyBtn, shopBtn, summonBtn, infoBtn, endBtn, menuBtn)),
      h('div', { class: 'game-main' }, h('div', { class: 'board' }, canvas, this.splashEl, this.bannerEl, view, actions, h('div', { class: `minimap-wrap${this.compact ? ' collapsed' : ''}` }, this.minimap)), h('aside', { class: 'side' }, sheetClose, info, allegiance, players, log)),
    );
    this.gameEl = screen;
    this.root.append(screen);
    this.compactMq?.addEventListener?.('change', () => this.refresh());
    this.els = { top, info, allegiance, players, log, actions, endBtn, summonBtn, readyBtn };
    this.renderer = new Renderer(canvas, this.state);
    this.renderer.speed = this.settings.animSpeed;
    this.renderer.showWeather = this.settings.weather;
    this.renderer.showDayNight = this.settings.dayNight;
    this.renderer.onEvent = (e) => this.onRenderEvent(e);
    if (this.settings.tilt && this.settings.tilt !== this.renderer.tilt) this.renderer.setTilt(this.settings.tilt, undefined, undefined, true);
    if (this.settings.rotation) this.renderer.rotate(this.settings.rotation);
    this.updateCompass();

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
    canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
    canvas.addEventListener('pointercancel', (e) => {
      this.pointers.delete(e.pointerId);
      if (!this.pointers.size) {
        this.gesture = null;
        this.drag = null;
      }
    });
    canvas.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !this.drag) this.renderer.hover = null;
    });
    // Middle-drag tilts the board, so keep the browser's autoscroll out of the way.
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault();
    });
    canvas.addEventListener('auxclick', (e) => {
      if (e.button === 1) e.preventDefault();
    });
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.suppressContext) {
        this.suppressContext = false;
        return;
      }
      const t = this.renderer.tileAt(e.clientX, e.clientY);
      if (t && this.rightClickCommand(t)) return;
      if (this.mode.kind === 'selected' || this.mode.kind === 'inspect') this.setMode({ kind: 'idle' });
      else this.cancel();
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        if (e.shiftKey || e.altKey) {
          this.renderer.setTilt(this.renderer.tilt + Math.sign(e.deltaY || e.deltaX) * 0.06, e.clientX - r.left, e.clientY - r.top);
          this.saveTilt();
          return;
        }
        this.renderer.zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
  }

  // ------------------------------------------------------------------ HUD

  private refresh(): void {
    const s = this.state;
    const p = currentPlayer(s);
    const inc = incomeFor(s, p.id);
    const human = this.isHumanTurn();
    clear(this.els.top);
    this.els.top.append(
      ...[h('span', { class: 'chip', style: `--c:${p.color}` }, h('span', { class: 'dot' }), p.name, p.kind === 'ai' ? h('small', {}, ` (AI ${p.aiLevel})`) : null),
      h('span', { class: 'stat', title: 'Round / turn limit' }, `Round ${s.round}/${s.turnLimit}`),
      h('span', { class: 'stat mana', title: 'Gold (+income next turn)', 'data-testid': 'mana' }, `🪙 ${p.mana}`, h('small', {}, ` +${inc.mana}`)),
      h('span', { class: 'stat vp', title: 'Victory points (+per turn)' }, `★ ${p.vp}`, s.objective.kind === 'standard' ? h('small', {}, ` / ${s.vpTarget}`) : null),
      p.drakes ? h('span', { class: 'stat buff drake', title: `Elemental Drake stacks: +${p.drakes * 8}% attack for every unit (max ${MAX_DRAKES})` }, `\uD83D\uDC09 ${p.drakes}`) : null,
      p.baron ? h('span', { class: 'stat buff baron', title: `Hand of Baron: +20% attack, +1 armour for ${p.baron} more turn${p.baron === 1 ? '' : 's'}` }, `\uD83D\uDC7E ${p.baron}`) : null,
      h('span', { class: 'objective', title: 'Objective' }, this.objectiveText()),
      ].filter((x): x is HTMLSpanElement => !!x),
    );
    this.renderer.refreshVision();
    const shopOk = human && s.status === 'playing' && canShop(s, p.id);
    this.shopBtn.disabled = !human || s.status !== 'playing';
    this.shopBtn.classList.toggle('glow', shopOk && ITEMS.some((it) => !buyBlocker(s, p.id, it.id)));
    this.undoBtn.disabled = !human || !this.undoStack.length || this.mode.kind === 'locked';
    this.undoBtn.hidden = !human;
    this.els.endBtn.disabled = !human || s.status !== 'playing';
    const waiting = human ? this.readyUnits().length : 0;
    const compact = this.compact;
    this.gameEl.classList.toggle('compact', compact);
    this.els.endBtn.textContent = waiting ? (compact ? `Next unit \u25B8\n${waiting} waiting` : `Next unit \u25B8 (${waiting})`) : compact ? 'End\nTurn' : 'End Turn (E)';
    this.els.summonBtn.textContent = compact ? '\u2726\nSummon' : 'Summon (S)';
    this.shopBtn.textContent = compact ? '\uD83D\uDED2\nShop' : 'Shop (B)';
    this.undoBtn.textContent = compact ? '\u21B6\nUndo' : '\u21B6 Undo';
    this.infoBtn.textContent = '\u24D8\nInfo';
    this.menuBtn.textContent = compact ? '\u2630\nMenu' : 'Menu';
    this.els.endBtn.title = waiting ? `${waiting} unit${waiting > 1 ? 's need' : ' needs'} orders. Click to select the next one, or press E to end the turn anyway.` : 'All units have orders. End your turn.';
    this.els.endBtn.classList.toggle('ready-to-end', human && !waiting && s.status === 'playing');
    this.els.summonBtn.disabled = !human || s.status !== 'playing';
    const ready = human ? this.readyUnits().length : 0;
    this.els.readyBtn.disabled = !human || s.status !== 'playing';
    this.els.readyBtn.textContent = compact ? `\u25C9\nReady ${ready}` : `Ready units: ${ready}`;
    this.els.readyBtn.classList.toggle('on', this.showReady);
    this.els.readyBtn.setAttribute('aria-pressed', String(this.showReady));
    this.renderer.showReady = this.showReady && human;

    clear(this.els.allegiance);
    this.els.allegiance.append(h('h3', {}, `${p.name}: Mastery`));
    for (const r of p.regions) {
      const lvl = allegianceLevel(p, r);
      const pts = p.allegiance[r] ?? 0;
      const frac = lvl >= allegianceCap(p) ? 1 : (pts % ALLEGIANCE_PER_LEVEL) / ALLEGIANCE_PER_LEVEL;
      const reg = REGIONS[r];
      this.els.allegiance.append(
        h(
          'div',
          { class: 'alg', title: `${reg.name}: units up to tier ${lvl} unlocked. Summon a tier-${lvl} unit to raise it.` },
          h('span', { class: 'alg-name', style: `color:${reg.primary}` }, `${reg.glyph} ${reg.name}`),
          h('span', { class: 'alg-bar' }, h('span', { style: `width:${Math.round(((lvl - 2 + frac) / (allegianceCap(p) - 2)) * 100)}%;background:${reg.primary}` })),
          h('span', { class: 'alg-lvl' }, String(lvl)),
        ),
      );
    }
    if (p.regions.length > 1) this.els.allegiance.append(h('div', { class: 'alg-note' }, 'Two-region army: mastery stops at 10. Pick a single region to reach the tier-11 finale.'));

    clear(this.els.players);
    this.els.players.append(h('h3', {}, 'Summoners'));
    for (const pl of summoners(s)) {
      const units = s.units.filter((u) => u.owner === pl.id).length;
      const structs = s.structures.filter((st) => st.owner === pl.id).length;
      this.els.players.append(
        h(
          'div',
          { class: `pl ${pl.id === s.current ? 'current' : ''} ${pl.alive ? '' : 'dead'}` },
          h('span', { class: 'dot', style: `background:${pl.color}` }),
          h('span', { class: 'pl-name' }, pl.name),
          h('span', { class: 'pl-meta', title: 'Units / structures' }, `⚔${units} ⌂${structs}`),
          h('span', { class: 'pl-vp' }, `★${pl.vp}`),
        ),
      );
    }

    clear(this.els.log);
    this.els.log.append(h('h3', {}, 'Match Log'));
    const list = h('div', { class: 'log-list' });
    for (const line of s.log.slice(-40)) list.append(h('div', {}, line));
    this.els.log.append(list);
    list.scrollTop = list.scrollHeight;

    this.updateInfo();
    this.updateActions();
    this.drawMinimap();
    this.hooks.onRefresh?.(this);
  }

  private objectiveText(): string {
    if (this.hooks.objectiveText) return this.hooks.objectiveText;
    const o = this.state.objective;
    switch (o.kind) {
      case 'standard':
        return `Reach ${this.state.vpTarget} VP or defeat every rival`;
      case 'survive':
        return `Survive ${o.rounds} rounds`;
      case 'defeatBoss':
        return 'Defeat the enemy champion';
      case 'captureAll':
        return `Capture every ${o.structure}`;
    }
  }

  private updateInfo(): void {
    const el = this.els.info;
    clear(el);
    const s = this.state;
    const m = this.mode;
    const tile = this.renderer.hover ?? (m.kind === 'selected' || m.kind === 'moved' || m.kind === 'inspect' ? m.unit : null);
    if (!tile) {
      el.append(h('h3', {}, 'Battlefield'), h('p', { class: 'muted' }, this.touchUI ? 'Tap a tile or unit for details. Tap your units to command them.' : 'Hover a tile or unit for details. Click your units to command them.'));
      return;
    }
    const found = unitAt(s, tile.x, tile.y);
    const unit = found && this.renderer.unitVisible(found) ? found : undefined;
    if (unit) el.append(this.unitCard(unit));
    const forecast = this.forecastFor(tile);
    if (forecast) el.append(forecast);
    const t = TERRAIN[terrainAt(s, tile.x, tile.y)];
    const st = structureAt(s, tile.x, tile.y);
    const fogged = !this.renderer.tileVisible(tile);
    const brush = s.fog && terrainAt(s, tile.x, tile.y) === 'forest';
    el.append(
      h(
        'div',
        { class: 'tile-info' },
        h('b', {}, t.name),
        ` · cover ${'★'.repeat(t.defense + (st ? 1 : 0)) || 'none'}`,
        h('div', { class: 'muted' }, t.description),
        brush ? h('div', { class: 'muted small' }, 'Brush: units here are hidden from enemies who are not adjacent.') : null,
        ...this.plantInfo(tile),
        fogged ? h('div', { class: 'fog-note' }, this.renderer.tileExploredAt(tile) ? 'Fogged: you cannot see units here right now.' : 'Unexplored.') : null,
        st
          ? h(
              'div',
              {},
              h('b', {}, STRUCT_NAME[st.kind]),
              ` · ${st.owner === null ? 'unclaimed' : s.players[st.owner].name}`,
              h(
                'div',
                { class: 'muted' },
                st.kind === 'nexus'
                  ? 'Summon units and buy items here. +20 gold, +50 VP per turn.'
                  : st.kind === 'village'
                    ? `+10 gold, +25 VP per turn. Once captured it fires on one enemy within ${TURRET_RANGE} tiles (line of sight) for ${TURRET_DAMAGE} damage at the start of each of its owner's turns.`
                    : 'Teleport between your Inhibitors. +15 gold, +75 VP per turn.',
              ),
              this.captureNote(st),
            )
          : null,
      ),
    );
  }

  private captureNote(st: Structure): HTMLElement | null {
    const c = st.capturing ? captureProgress(this.state, st) : null;
    if (!c) return null;
    return h('div', { class: 'fog-note' }, `Being captured by ${this.state.players[c.owner].name}: it falls at the start of their next turn unless the unit is killed or moves off.`);
  }

  private plantInfo(tile: Point): HTMLElement[] {
    const p = this.state.plants?.find((q) => q.x === tile.x && q.y === tile.y);
    if (!p || !this.renderer.tileExploredAt(tile)) return [];
    const info = PLANT_INFO[p.kind];
    const ready = !!plantAt(this.state, tile.x, tile.y);
    return [
      h(
        'div',
        { class: 'plant-info' },
        h('b', {}, info.name),
        ready ? '' : h('span', { class: 'muted' }, ` \u00b7 regrows in round ${p.regrow}`),
        h('div', { class: 'muted' }, info.text),
      ),
    ];
  }

  private unitCard(unit: Unit): HTMLElement {
    const def = getDef(unit.defId);
    const s = this.state;
    const owner = s.players[unit.owner];
    const reg = REGIONS[def.region];
    const st = unitStats(s, unit);
    const range = st.maxRange > 1 ? `${st.minRange}–${st.maxRange}` : '1';
    const fmt = (v: number) => (Math.round(v * 10) / 10).toString();
    const boosted = (v: number, base: number) => (Math.abs(v - base) > 0.01 ? 'boosted' : '');
    const xp = unit.xp ?? 0;
    const next = RANK_XP[st.rank];
    const items = owner.items && unit.defId === owner.champion ? owner.items : [];
    const passive = def.region !== 'neutral' ? REGION_PASSIVES[def.region] : null;
    return h(
      'div',
      { class: 'unit-card' },
      h(
        'div',
        { class: 'unit-head' },
        h('img', { src: unitIcon(def, owner.color, 56), width: 56, height: 56, alt: '' }),
        h(
          'div',
          {},
          h('div', { class: 'unit-name' }, def.name, unit.boss ? h('span', { class: 'boss-tag' }, ' BOSS') : null, st.rank ? h('span', { class: 'rank-tag', title: `Rank ${st.rank}: +${st.rank * 10}% attack, +${st.rank * 0.5} armour` }, ' ' + '\u25B2'.repeat(st.rank)) : null),
          h('div', { class: 'muted' }, `${def.tier ? `${reg.name} · tier ${def.tier}` : `${def.title ?? 'Champion'}`} · ${owner.name}`),
          h('div', { class: 'hpbar' }, h('span', { style: `width:${unit.hp * 10}%` }), h('em', {}, `${unit.hp}/10 HP`)),
          !isJungle(s, unit.owner) ? h('div', { class: 'xpbar', title: next ? `${xp}/${next} XP to rank ${st.rank + 1}` : 'Max rank' }, h('span', { style: `width:${next ? Math.round((xp / next) * 100) : 100}%` })) : null,
        ),
      ),
      h(
        'div',
        { class: 'stats' },
        h('span', { title: 'Attack (with rank, items and buffs)', class: boosted(st.attack, def.attack) }, `⚔ ${fmt(st.attack)}`),
        h('span', { title: 'Armour', class: boosted(st.defense, def.defense) }, `⛨ ${fmt(st.defense)}`),
        h('span', { title: 'Move', class: boosted(st.move, def.move) }, `➶ ${st.move} ${def.moveType}`),
        h('span', { title: 'Range', class: boosted(st.maxRange, def.maxRange) }, `◎ ${range}`),
        h('span', { title: 'Cover here' }, `★ ${coverStars(s, unit)}`),
      ),
      unit.stunned ? h('div', { class: 'status stun' }, '\u2737 Stunned: loses its next turn and cannot counter-attack') : null,
      unit.shield ? h('div', { class: 'status shield' }, `\u26e8 Shield: absorbs ${unit.shield} damage until its next turn`) : null,
      unit.poison ? h('div', { class: 'status poison' }, `\u2620 Poisoned: 1 damage per turn for ${unit.poison} more turn${unit.poison === 1 ? '' : 's'}`) : null,
      st.regen ? h('div', { class: 'status regen' }, `\u271A Regenerates ${st.regen} HP each turn`) : null,
      st.thorns ? h('div', { class: 'status' }, `Thorns: reflects ${st.thorns} to melee attackers`) : null,
      st.abilities.length
        ? h(
            'div',
            { class: 'abilities' },
            st.abilities.map((a) => h('span', { class: 'ability', title: ABILITY_INFO[a].text }, ABILITY_INFO[a].name)),
          )
        : null,
      items.length
        ? h(
            'div',
            { class: 'item-row' },
            items.map((id) => {
              const it = ITEM_BY_ID[id];
              return it ? h('span', { class: 'item-chip', title: `${it.name}: ${it.text}` }, it.icon, ' ', it.name) : null;
            }),
          )
        : null,
      def.ult
        ? h(
            'div',
            { class: 'ult-line', title: def.ult.text },
            h('b', {}, `R · ${def.ult.name}`),
            ultReady(unit) ? h('span', { class: 'ult-ready' }, ' READY') : h('span', { class: 'muted' }, ` cooldown ${unit.ultCd} turn${unit.ultCd === 1 ? '' : 's'}`),
            h('div', { class: 'muted small' }, def.ult.text),
          )
        : null,
      passive ? h('div', { class: 'passive muted small', title: 'Region passive' }, h('b', {}, `${reg.glyph} ${passive.name}: `), passive.text) : null,
      unit.kills ? h('div', { class: 'muted' }, `Kills: ${unit.kills}`) : null,
      unit.acted && unit.owner === s.current ? h('div', { class: 'muted' }, 'Has acted this turn.') : null,
    );
  }

  /** Damage forecast when hovering an attackable enemy. */
  private forecastFor(tile: Point): HTMLElement | null {
    const m = this.mode;
    if (m.kind !== 'selected' && m.kind !== 'moved') return null;
    const target = unitAt(this.state, tile.x, tile.y);
    if (!target || !this.renderer.highlights.attack.has(idx(this.state, tile.x, tile.y))) return null;
    const from = m.kind === 'moved' ? m.dest : this.bestAttackTile(m.unit, target);
    if (!from) return null;
    const moved = this.movedDistance(m.unit, from);
    const f = previewAttack(this.state, m.unit, from, target, moved);
    return h('div', { class: 'forecast' }, h('b', {}, 'Forecast: '), `deal ~${f.dealt}`, f.taken ? `, take ~${f.taken}` : ', no counter');
  }

  private updateActions(): void {
    const el = this.els.actions;
    clear(el);
    const m = this.mode;
    if (m.kind === 'moved') {
      const def = getDef(m.unit.defId);
      el.append(h('span', { class: 'action-title' }, def.name));
      if (canCaptureAt(this.state, m.unit, m.dest)) {
        const instant = capturesInstantly(m.unit);
        el.append(button(this.key(instant ? 'Capture (C)' : 'Capture \u00b7 2 turns (C)'), () => this.commit(m.unit, m.dest, { kind: 'capture' }), 'gold', {
          'data-testid': 'capture',
          title: instant ? 'Champions capture at once.' : 'Regular units start capturing now; the structure is yours at the start of your next turn if this unit is still standing on it.',
        }));
      }
      const ult = this.ultOption(m.unit, m.dest);
      if (ult) el.append(button(`R · ${def.ult!.name}`, () => this.tryUlt(), 'ult', { 'data-testid': 'ult', title: def.ult!.text }));
      const moved = m.dest.x !== m.unit.x || m.dest.y !== m.unit.y;
      const ust = unitStats(this.state, m.unit);
      for (const st of demolishTargets(this.state, { ...m.unit, x: m.dest.x, y: m.dest.y }, m.dest))
        el.append(button(this.key(`Demolish ${STRUCT_NAME[st.kind]} (X)`), () => this.commit(m.unit, m.dest, { kind: 'demolish', x: st.x, y: st.y }), 'danger', { 'data-testid': 'demolish', title: 'Smash this enemy structure back to neutral. The Herald is spent.' }));
      if (this.renderer.highlights.attack.size) el.append(h('span', { class: 'hint' }, this.touchUI ? 'Tap a red target twice to attack' : 'Click a red target to attack'));
      else if (ust.maxRange > 1 && moved && ust.abilities.includes('siege')) el.append(h('span', { class: 'hint warn' }, "Siege: can't fire after moving"));
      else if (ust.maxRange > 1) el.append(h('span', { class: 'hint' }, `No targets in range (${ust.minRange}\u2013${ust.maxRange})`));
      if (this.renderer.highlights.heal.size) el.append(h('span', { class: 'hint' }, `${this.verb} a green ally to mend`));
      el.append(button(this.key('Wait (W)'), () => this.commit(m.unit, m.dest, { kind: 'wait' }), '', { 'data-testid': 'wait' }));
      el.append(button(this.key('Cancel (Esc)'), () => this.cancel()));
    } else if (m.kind === 'ult') {
      const u = getDef(m.unit.defId).ult!;
      el.append(h('span', { class: 'action-title' }, u.name));
      el.append(h('span', { class: 'hint' }, this.touchUI ? 'Tap a purple target to preview, tap again to cast.' : 'Click a purple target to cast. Hover to preview the area.'));
      el.append(button(this.key('Cancel (Esc)'), () => this.cancel()));
    } else if (m.kind === 'selected') {
      const def = getDef(m.unit.defId);
      el.append(h('span', { class: 'action-title' }, def.name));
      el.append(h('span', { class: 'hint' }, this.touchUI ? 'Tap a blue tile to move, a red enemy to attack, or the unit itself to act in place.' : 'Click (or right-click) a blue tile to move, a red enemy to attack, or the unit itself to act in place.'));
      el.append(button(this.key('Fortify (F)'), () => this.fortify(), '', { 'data-testid': 'fortify', title: 'End this unit\'s turn where it stands' }));
      el.append(button(this.key('Skip (Space)'), () => this.skipUnit(), '', { 'data-testid': 'skip', title: 'Come back to this unit later' }));
      el.append(button(this.key('Cancel (Esc)'), () => this.cancel()));
    } else if (m.kind === 'inspect') {
      const def = getDef(m.unit.defId);
      el.append(h('span', { class: 'action-title' }, def.name));
      el.append(h('span', { class: 'hint' }, 'Threat range: orange = where it can move, red = where it can strike this turn.'));
      el.append(button(this.key('Close (Esc)'), () => this.setMode({ kind: 'idle' })));
    } else if (m.kind === 'summon') {
      el.append(h('span', { class: 'hint' }, `Place ${m.def.name} on a gold tile.`));
      el.append(button(this.key('Cancel (Esc)'), () => this.cancel()));
    } else if (m.kind === 'locked' && !this.isHumanTurn() && this.state.status === 'playing') {
      el.append(h('span', { class: 'hint' }, `${currentPlayer(this.state).name} is thinking…`));
      el.append(button(this.renderer.speed >= 4 ? 'Normal speed' : 'Fast forward', () => {
        this.renderer.speed = this.renderer.speed >= 4 ? this.settings.animSpeed : 4;
        this.updateActions();
      }));
    }
    if (this.compact) {
      // Phones: fold the title and hints into one short caption line so the bar stays thin.
      const texts = [...el.querySelectorAll<HTMLElement>('.action-title, .hint')];
      if (texts.length) {
        const cap = h('div', { class: `action-caption${texts.some((t) => t.classList.contains('warn')) ? ' warn' : ''}` });
        texts.forEach((t, i) => {
          if (i) cap.append(i === 1 && texts[0].classList.contains('action-title') ? ' \u00b7 ' : ' \u2014 ');
          cap.append(t);
        });
        el.prepend(cap);
      }
    }
    el.classList.toggle('visible', el.childElementCount > 0);
  }

  // ------------------------------------------------------------------ state machine

  private isHumanTurn(): boolean {
    return this.state.status === 'playing' && currentPlayer(this.state).kind === 'human';
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    const hl = emptyHighlights();
    const s = this.state;
    if (mode.kind === 'selected') {
      const u = mode.unit;
      hl.selected = { x: u.x, y: u.y };
      const reach = reachable(s, u);
      for (const k of reach.keys()) hl.move.add(k);
      const atk = new Set<number>();
      const heal = new Set<number>();
      for (const k of reach.keys()) {
        const p = { x: k % s.width, y: Math.floor(k / s.width) };
        const ghost = { ...u, x: p.x, y: p.y };
        for (const t of attackTargets(s, ghost, p, p.x !== u.x || p.y !== u.y)) atk.add(idx(s, t.x, t.y));
        for (const t of healTargets(s, ghost, p)) heal.add(idx(s, t.x, t.y));
        if (canCaptureAt(s, u, p)) hl.capture.add(k);
      }
      hl.attack = atk;
      hl.heal = heal;
      hl.range = this.rangeFrom(u, u, false);
    } else if (mode.kind === 'inspect') {
      const u = mode.unit;
      hl.selected = { x: u.x, y: u.y };
      const t = this.threatOf(u);
      hl.threatMove = t.move;
      hl.threat = t.strike;
    } else if (mode.kind === 'moved') {
      const u = mode.unit;
      const p = mode.dest;
      hl.selected = p;
      const ghost = { ...u, x: p.x, y: p.y };
      const moved = p.x !== u.x || p.y !== u.y;
      for (const t of attackTargets(s, ghost, p, moved)) hl.attack.add(idx(s, t.x, t.y));
      for (const t of healTargets(s, ghost, p)) hl.heal.add(idx(s, t.x, t.y));
      if (canCaptureAt(s, u, p)) hl.capture.add(idx(s, p.x, p.y));
      hl.range = this.rangeFrom(u, p, moved);
      const route = pathTo(s, u, p);
      if (route && !route.teleport) {
        hl.path = route.path;
        hl.pathNote = this.mpNote(u, p);
      }
    } else if (mode.kind === 'summon') {
      for (const t of summonTiles(s, s.current, mode.def)) hl.summon.add(idx(s, t.x, t.y));
    } else if (mode.kind === 'ult') {
      hl.selected = mode.dest;
      const ghost = { ...mode.unit, x: mode.dest.x, y: mode.dest.y };
      for (const t of ultTargets(s, ghost, mode.dest)) hl.ult.add(idx(s, t.x, t.y));
    }
    this.renderer.highlights = hl;
    this.updateInfo();
    this.updateActions();
  }

  private cancel(): void {
    const m = this.mode;
    if (m.kind === 'moved') this.setMode({ kind: 'selected', unit: m.unit });
    else if (m.kind === 'ult') this.setMode({ kind: 'moved', unit: m.unit, dest: m.dest });
    else if (m.kind === 'selected' || m.kind === 'summon' || m.kind === 'inspect') this.setMode({ kind: 'idle' });
  }

  /** Tiles a ranged unit could fire on from `from` (empty for melee, or siege units that moved). */
  private rangeFrom(unit: Unit, from: Point, moved: boolean): Set<number> {
    const st = unitStats(this.state, unit);
    const out = new Set<number>();
    if (st.maxRange <= 1 || (moved && st.abilities.includes('siege'))) return out;
    this.addRing(out, from, st.minRange, st.maxRange);
    return out;
  }

  private addRing(out: Set<number>, from: Point, min: number, max: number): void {
    const s = this.state;
    for (let dy = -max; dy <= max; dy++) {
      for (let dx = -max; dx <= max; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        const x = from.x + dx;
        const y = from.y + dy;
        if (d < min || d > max || x < 0 || y < 0 || x >= s.width || y >= s.height) continue;
        out.add(idx(s, x, y));
      }
    }
  }

  /** Where a unit can move, and every tile it could strike this turn (move + attack). */
  private threatOf(unit: Unit): { move: Set<number>; strike: Set<number> } {
    const s = this.state;
    const def = unitStats(s, unit);
    const move = new Set(reachable(s, unit).keys());
    const strike = new Set<number>();
    const siege = def.abilities.includes('siege');
    for (const k of move) {
      const p = { x: k % s.width, y: Math.floor(k / s.width) };
      if (siege && (p.x !== unit.x || p.y !== unit.y)) continue;
      this.addRing(strike, p, Math.max(1, def.minRange), Math.max(1, def.maxRange));
    }
    return { move, strike };
  }

  /** "2 MP left" note for the end of a planned path. */
  private mpNote(unit: Unit, dest: Point): string {
    const node = reachable(this.state, unit).get(idx(this.state, dest.x, dest.y));
    if (!node || node.teleport) return '';
    const left = unitStats(this.state, unit).move - node.cost;
    const mp = left > 0 ? `${left} MP left` : 'No MP left';
    const plant = plantWouldTrigger(this.state, unit, dest);
    return plant ? `${mp} \u00b7 ${PLANT_INFO[plant.kind].name}` : mp;
  }

  /** Civ-style right-click: move to / attack / mend the clicked tile directly. */
  private rightClickCommand(t: Point): boolean {
    if (!this.isHumanTurn()) return false;
    const m = this.mode;
    if (m.kind !== 'selected' && m.kind !== 'moved') return false;
    const hl = this.renderer.highlights;
    const k = idx(this.state, t.x, t.y);
    const clicked = unitAt(this.state, t.x, t.y);
    if (clicked && (hl.attack.has(k) || hl.heal.has(k))) {
      this.clickTile(t);
      return true;
    }
    if (m.kind === 'selected' && hl.move.has(k)) {
      this.setMode({ kind: 'moved', unit: m.unit, dest: t });
      return true;
    }
    return false;
  }

  /** Selects the nearest unit that still needs orders (skipped units last) and pans to it. */
  private selectNext(near?: Point): boolean {
    if (!this.isHumanTurn() || this.mode.kind === 'locked') return false;
    let ready = this.readyUnits().filter((u) => !this.skipped.has(u.id));
    if (!ready.length) {
      this.skipped.clear();
      ready = this.readyUnits();
    }
    if (!ready.length) {
      this.setMode({ kind: 'idle' });
      return false;
    }
    const cur = this.mode.kind === 'selected' || this.mode.kind === 'moved' ? this.mode.unit : null;
    const from = near ?? cur ?? ready[0];
    const pool = ready.length > 1 && cur ? ready.filter((u) => u.id !== cur.id) : ready;
    pool.sort((a, b) => dist(a, from) - dist(b, from) || a.id - b.id);
    const u = pool[0];
    this.renderer.focus(u);
    this.setMode({ kind: 'selected', unit: u });
    return true;
  }

  /** Civ "skip turn" for this unit: move on to the next one, coming back to it last. */
  private skipUnit(): void {
    const m = this.mode;
    if (m.kind === 'selected' || m.kind === 'moved') {
      this.skipped.add(m.unit.id);
      if (this.readyUnits().every((u) => this.skipped.has(u.id))) toast('Every remaining unit has been skipped. Press E to end the turn.');
    }
    this.selectNext();
  }

  /** Civ "fortify": end this unit's turn without moving (or at its planned destination). */
  private fortify(): boolean {
    const m = this.mode;
    if (m.kind === 'selected') return void this.commit(m.unit, { x: m.unit.x, y: m.unit.y }, { kind: 'wait' }), true;
    if (m.kind === 'moved') return void this.commit(m.unit, m.dest, { kind: 'wait' }), true;
    return false;
  }

  /** 'cast' for self-centred ults usable here, 'target' when an enemy is in reach, else null. */
  private ultOption(unit: Unit, dest: Point): 'cast' | 'target' | null {
    const def = getDef(unit.defId);
    if (!def.ult || !ultReady(unit)) return null;
    const ghost = { ...unit, x: dest.x, y: dest.y };
    if (ultSelfCast(def.ult)) return ultUsefulHere(this.state, ghost, dest) ? 'cast' : null;
    return ultTargets(this.state, ghost, dest).length ? 'target' : null;
  }

  private tryUlt(): void {
    const m = this.mode;
    if (m.kind !== 'moved') return;
    const opt = this.ultOption(m.unit, m.dest);
    if (!opt) {
      const def = getDef(m.unit.defId);
      if (def.ult) toast(ultReady(m.unit) ? `${def.ult.name} has nothing to hit from here.` : `${def.ult.name} is on cooldown (${m.unit.ultCd}).`);
      return;
    }
    if (opt === 'cast') void this.commit(m.unit, m.dest, { kind: 'ult' });
    else this.setMode({ kind: 'ult', unit: m.unit, dest: m.dest });
  }

  private movedDistance(unit: Unit, dest: Point): number {
    const route = pathTo(this.state, unit, dest);
    if (!route || route.teleport) return 0;
    return route.path.length - 1;
  }

  /** Picks the tile from which to attack a target: stay put if possible, else best forecast. */
  private bestAttackTile(unit: Unit, target: Unit): Point | null {
    const s = this.state;
    if (attackTargets(s, unit, unit, false).some((t) => t.id === target.id)) return { x: unit.x, y: unit.y };
    let best: Point | null = null;
    let bestScore = -Infinity;
    for (const k of reachable(s, unit).keys()) {
      const p = { x: k % s.width, y: Math.floor(k / s.width) };
      const ghost = { ...unit, x: p.x, y: p.y };
      if (!attackTargets(s, ghost, p, p.x !== unit.x || p.y !== unit.y).some((t) => t.id === target.id)) continue;
      const f = previewAttack(s, unit, p, target, this.movedDistance(unit, p));
      const score = f.dealt * 2 - f.taken + coverStars(s, unit, p) * 0.3;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  private bestHealTile(unit: Unit, target: Unit): Point | null {
    const s = this.state;
    for (const k of reachable(s, unit).keys()) {
      const p = { x: k % s.width, y: Math.floor(k / s.width) };
      if (healTargets(s, { ...unit, x: p.x, y: p.y }, p).some((t) => t.id === target.id)) return p;
    }
    return null;
  }

  /** Small screens: compact labels, bottom action bar, details in a sheet. */
  private get compact(): boolean {
    return !!this.compactMq?.matches;
  }

  private get verb(): string {
    return this.touchUI ? 'Tap' : 'Click';
  }

  /** Drops the keyboard shortcut from a button label on touch screens ("Wait (W)" -> "Wait"). */
  private key(label: string): string {
    return this.touchUI ? label.replace(/ \((?:[A-Z]|Esc|Space)\)$/, '') : label;
  }

  private toggleSheet(open?: boolean): void {
    const on = this.gameEl.classList.toggle('sheet-open', open);
    if (on) this.updateInfo();
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.pointerType === 'mouse' && e.button > 2) return;
    const canvas = this.renderer.canvas;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events */
    }
    if (e.pointerType !== 'mouse' && !this.touchUI) {
      this.touchUI = true;
      this.gameEl.classList.add('touch');
      this.updateActions();
    }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = this.renderer;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      this.gesture = { dist0: dist, mx0: mx, my0: my, dist, mx, my, ang: Math.atan2(b.y - a.y, b.x - a.x), twist: 0, rotating: false, turned: false, mode: null };
      if (this.drag) {
        this.drag.multi = true;
        this.drag.moved = true;
      }
      r.stopGlide();
      return;
    }
    if (this.pointers.size > 2) return;
    if (e.pointerType === 'mouse' && e.button === 1) e.preventDefault();
    // Middle or right drag (or Shift + left drag) orbits: sideways turns the board, up/down tilts it.
    const orbit = e.pointerType === 'mouse' && (e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey));
    this.drag = { x: e.clientX, y: e.clientY, camX: r.camX, camY: r.camY, moved: false, tilt: r.tilt, mode: orbit ? 'orbit' : 'pan', multi: false, touch: e.pointerType !== 'mouse', lastX: e.clientX };
  }

  private onPointerMove(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
    }
    if (this.gesture && this.pointers.size >= 2) return this.onGesture();
    const d = this.drag;
    if (d && p && !d.multi) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) > (d.touch ? 10 : 6)) d.moved = true;
      if (d.moved) {
        const r = this.renderer;
        r.stopGlide();
        if (d.mode === 'orbit') {
          const rect = r.canvas.getBoundingClientRect();
          r.setTilt(d.tilt + dy * 0.004, d.x - rect.left, d.y - rect.top);
          if (r.twistBy((e.clientX - d.lastX) * 0.006)) this.saveRotation();
          d.lastX = e.clientX;
          this.updateCompass();
        } else {
          r.camX = d.camX - dx;
          r.camY = d.camY - dy;
          r.clampCamera();
        }
      }
    }
    if (e.pointerType === 'mouse') this.hoverAt(e.clientX, e.clientY);
  }

  private onGesture(): void {
    const g = this.gesture!;
    const [a, b] = [...this.pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    let dAng = ang - g.ang;
    if (dAng > Math.PI) dAng -= Math.PI * 2;
    if (dAng < -Math.PI) dAng += Math.PI * 2;
    g.ang = ang;
    g.twist += dAng;
    if (!g.mode) {
      const dd = Math.abs(dist - g.dist0);
      const ddx = mx - g.mx0;
      const ddy = my - g.my0;
      // Fingers side by side moving up or down together = tilt.
      const sideBySide = Math.abs(a.x - b.x) > Math.abs(a.y - b.y) * 0.8;
      if (Math.abs(g.twist) > 0.2 || dd > 16) g.mode = 'pinch';
      else if (sideBySide && Math.abs(ddy) > 12 && Math.abs(ddy) > Math.abs(ddx) * 1.5) g.mode = 'tilt';
      else if (Math.hypot(ddx, ddy) > 14) g.mode = 'pinch';
      else return;
    }
    const r = this.renderer;
    const rect = r.canvas.getBoundingClientRect();
    if (g.mode === 'pinch') {
      if (g.dist > 0) r.zoomAt(dist / g.dist, mx - rect.left, my - rect.top);
      r.pan(g.mx - mx, g.my - my);
      // Rotation kicks in after a deliberate twist so plain pinches don't wobble the board.
      if (!g.rotating && Math.abs(g.twist) > 0.2) {
        g.rotating = true;
        dAng = g.twist;
      }
      if (g.rotating) {
        g.turned = true;
        if (r.twistBy(dAng)) this.saveRotation();
      }
    } else {
      r.setTilt(r.tilt + (my - g.my) * 0.0035, g.mx0 - rect.left, g.my0 - rect.top);
      this.updateCompass();
    }
    g.dist = dist;
    g.mx = mx;
    g.my = my;
  }

  private onPointerUp(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size >= 2) return;
    const tilted = this.gesture?.mode === 'tilt';
    if (this.gesture?.turned) this.renderer.settleTwist();
    this.gesture = null;
    if (this.pointers.size) return;
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if ((d.mode === 'orbit' && d.moved) || tilted) {
      if (d.mode === 'orbit') this.renderer.settleTwist();
      this.saveTilt();
      if (e.pointerType === 'mouse' && e.button === 2) this.suppressContext = true;
    }
    if (d.moved || d.multi) return;
    if (e.pointerType === 'mouse') {
      if (e.button === 0 && d.mode === 'pan') this.onClick(e);
    } else this.onTap(e.clientX, e.clientY);
  }

  /** Touch tap: commands like a click, but an attack or ultimate target needs a second tap so the forecast can be read first. */
  private onTap(clientX: number, clientY: number): void {
    const t = this.renderer.tileAt(clientX, clientY);
    if (!t) return;
    const s = this.state;
    const k = idx(s, t.x, t.y);
    const m = this.mode;
    const hl = this.renderer.highlights;
    const target = unitAt(s, t.x, t.y);
    const risky = target && (((m.kind === 'selected' || m.kind === 'moved') && hl.attack.has(k)) || (m.kind === 'ult' && hl.ult.has(k)));
    if (risky && this.tapArmed !== k) {
      this.tapArmed = k;
      this.hoverAt(clientX, clientY);
      const f = this.forecastFor(t);
      toast(f ? `${f.textContent}. Tap again to confirm.` : 'Tap again to confirm.');
      return;
    }
    this.tapArmed = -1;
    this.renderer.hover = null;
    this.clickTile(t);
    if (this.mode.kind === 'idle') {
      this.renderer.hover = t;
      this.updateInfo();
    }
  }

  /** Pitches the camera by `d` and remembers it. */
  private tiltView(d: number): void {
    this.renderer.setTilt(this.renderer.tilt + d);
    this.saveTilt();
  }

  private saveTilt(): void {
    this.settings.tilt = this.renderer.tilt;
    storage.saveSettings(this.settings);
    this.updateCompass();
  }

  private hoverAt(clientX: number, clientY: number): void {
    const t = this.renderer.tileAt(clientX, clientY);
    const prev = this.renderer.hover;
    if (t?.x === prev?.x && t?.y === prev?.y) return;
    this.renderer.hover = t;
    if (this.mode.kind === 'ult') {
      const m = this.mode;
      const hl = this.renderer.highlights;
      const target = t && hl.ult.has(idx(this.state, t.x, t.y)) ? unitAt(this.state, t.x, t.y) : null;
      hl.attack = new Set(target ? ultArea(this.state, { ...m.unit, x: m.dest.x, y: m.dest.y }, m.dest, target).map((p) => idx(this.state, p.x, p.y)) : []);
    }
    this.hoverPreview(t);
    this.turretPreview(t);
    this.updateInfo();
  }

  /** Idle hover over a turret: outline the tiles it can fire on. */
  private turretPreview(t: Point | null): void {
    if (this.mode.kind !== 'idle' && this.mode.kind !== 'locked') return;
    const st = t ? structureAt(this.state, t.x, t.y) : undefined;
    const hl = this.renderer.highlights;
    if (st && st.kind === 'village' && st.owner !== null) {
      const ring = new Set<number>();
      this.addRing(ring, st, 1, TURRET_RANGE);
      this.turretHover = ring;
      hl.range = ring;
    } else if (this.turretHover) {
      if (hl.range === this.turretHover) hl.range = new Set();
      this.turretHover = null;
    }
  }

  /** Civ-style previews while a unit is selected: path, MP left, attack range and combat odds. */
  private hoverPreview(t: Point | null): void {
    const m = this.mode;
    const hl = this.renderer.highlights;
    hl.preview = null;
    if (m.kind !== 'selected' && m.kind !== 'moved') return;
    const s = this.state;
    const u = m.unit;
    const k = t ? idx(s, t.x, t.y) : -1;
    const target = t ? unitAt(s, t.x, t.y) : null;
    let from: Point | null = m.kind === 'moved' ? m.dest : null;
    if (t && target && hl.attack.has(k)) {
      from ??= this.bestAttackTile(u, target);
      if (from) {
        const f = previewAttack(s, u, from, target, this.movedDistance(u, from));
        hl.preview = { at: t, dealt: f.dealt, taken: f.taken, lethal: f.dealt >= target.hp, dies: f.taken >= u.hp };
      }
    } else if (t && target && hl.heal.has(k)) from ??= this.bestHealTile(u, target);
    else if (m.kind === 'selected' && t && hl.move.has(k)) from = t;
    if (m.kind === 'moved') return;
    if (!from) {
      hl.path = [];
      hl.pathNote = '';
      hl.range = this.rangeFrom(u, u, false);
      return;
    }
    const route = pathTo(s, u, from);
    hl.path = route && !route.teleport ? route.path : [];
    hl.pathNote = hl.path.length > 1 ? this.mpNote(u, from) : '';
    hl.range = this.rangeFrom(u, from, from.x !== u.x || from.y !== u.y);
  }

  private onClick(e: MouseEvent): void {
    const t = this.renderer.tileAt(e.clientX, e.clientY);
    if (!t) return;
    this.clickTile(t);
  }

  /** Public for tests/automation: behaves like a left-click on a tile. */
  clickTile(t: Point): void {
    if (!this.isHumanTurn()) return;
    const s = this.state;
    const k = idx(s, t.x, t.y);
    const hl = this.renderer.highlights;
    const m = this.mode;
    const clicked = unitAt(s, t.x, t.y);

    if (m.kind === 'summon') {
      if (hl.summon.has(k)) void this.run({ type: 'summon', at: t, defId: m.def.id });
      else this.setMode({ kind: 'idle' });
      return;
    }
    if (m.kind === 'ult') {
      if (clicked && hl.ult.has(k)) return void this.commit(m.unit, m.dest, { kind: 'ult', target: clicked.id });
      this.setMode({ kind: 'moved', unit: m.unit, dest: m.dest });
      return;
    }
    if (m.kind === 'moved') {
      if (clicked && hl.attack.has(k)) return void this.commit(m.unit, m.dest, { kind: 'attack', target: clicked.id });
      if (clicked && hl.heal.has(k)) return void this.commit(m.unit, m.dest, { kind: 'heal', target: clicked.id });
      if (t.x === m.dest.x && t.y === m.dest.y) {
        if (canCaptureAt(s, m.unit, m.dest)) return void this.commit(m.unit, m.dest, { kind: 'capture' });
        return void this.commit(m.unit, m.dest, { kind: 'wait' });
      }
      const reach = reachable(s, m.unit);
      if (reach.has(k) && (!clicked || clicked.id === m.unit.id)) return this.setMode({ kind: 'moved', unit: m.unit, dest: t });
      this.setMode({ kind: 'selected', unit: m.unit });
      return;
    }
    if (m.kind === 'selected') {
      if (clicked && hl.attack.has(k)) {
        const from = this.bestAttackTile(m.unit, clicked);
        if (from) return void this.commit(m.unit, from, { kind: 'attack', target: clicked.id });
      }
      if (clicked && hl.heal.has(k)) {
        const from = this.bestHealTile(m.unit, clicked);
        if (from) return void this.commit(m.unit, from, { kind: 'heal', target: clicked.id });
      }
      if (hl.move.has(k)) return this.setMode({ kind: 'moved', unit: m.unit, dest: t });
      if (clicked && clicked.owner === s.current && !clicked.acted) return this.setMode({ kind: 'selected', unit: clicked });
      if (clicked) return this.setMode({ kind: 'inspect', unit: clicked });
      const own = structureAt(s, t.x, t.y);
      if (own && own.kind === 'nexus' && own.owner === s.current) return this.openSummon();
      this.setMode({ kind: 'idle' });
      return;
    }
    // idle / inspect
    if (clicked && clicked.owner === s.current && !clicked.acted) {
      this.setMode({ kind: 'selected', unit: clicked });
      return;
    }
    if (clicked && !(m.kind === 'inspect' && m.unit.id === clicked.id)) {
      this.setMode({ kind: 'inspect', unit: clicked });
      return;
    }
    if (m.kind === 'inspect') this.setMode({ kind: 'idle' });
    const st = structureAt(s, t.x, t.y);
    if (st && st.kind === 'nexus' && st.owner === s.current) {
      this.openSummon();
      return;
    }
    this.renderer.highlights = { ...emptyHighlights(), selected: t };
  }

  private async commit(unit: Unit, dest: Point, action: Extract<Command, { type: 'unit' }>['action']): Promise<void> {
    await this.run({ type: 'unit', unitId: unit.id, dest, action });
  }

  /** Applies a human command, animates it, and continues the game flow. */
  async run(cmd: Command): Promise<boolean> {
    if (!this.isHumanTurn() || this.mode.kind === 'locked') return false;
    const undoable = cmd.type === 'unit' && cmd.action.kind === 'wait';
    const snap = undoable ? serialize(this.state) : null;
    const seenBefore = undoable ? this.visibleEnemyIds() : null;
    const res = applyCommand(this.state, cmd);
    if (!res.ok) {
      toast(res.error ?? 'Not allowed.');
      return false;
    }
    if (snap && seenBefore && res.events.every((e) => e.type === 'move')) {
      const revealed = [...this.visibleEnemyIds()].some((id) => !seenBefore.has(id));
      if (revealed) this.undoStack = [];
      else this.undoStack.push(snap);
    } else this.undoStack = [];
    audio.play('click');
    this.mode = { kind: 'locked' };
    this.renderer.highlights = emptyHighlights();
    this.updateActions();
    await this.renderer.play(res.events);
    if (this.destroyed) return true;
    this.afterEvents(res.events);
    if (cmd.type === 'endTurn' || res.events.some((e) => e.type === 'turn')) {
      await this.startTurn(false);
    } else {
      this.mode = { kind: 'idle' };
      this.refresh();
      if (this.pendingEndTurn) {
        this.pendingEndTurn = false;
        this.requestEndTurn();
      } else if (this.settings.autoSelect && this.state.status === 'playing') {
        const actor = cmd.type === 'unit' ? cmd.dest : cmd.type === 'summon' ? cmd.at : undefined;
        if (!this.selectNext(actor) && cmd.type === 'unit') toast('All units have orders. Press E to end your turn.');
      }
    }
    return true;
  }

  private visibleEnemyIds(): Set<number> {
    this.renderer.refreshVision();
    const me = currentPlayer(this.state).team;
    return new Set(this.state.units.filter((u) => teamOf(this.state, u.owner) !== me && this.renderer.unitVisible(u)).map((u) => u.id));
  }

  /** Civ-style undo: take back the last plain move this turn (not attacks, captures or moves that revealed enemies). */
  undo(): void {
    if (!this.isHumanTurn() || this.mode.kind === 'locked') return;
    const snap = this.undoStack.pop();
    if (!snap) {
      toast('Nothing to undo. Only plain moves this turn can be taken back.');
      return;
    }
    Object.assign(this.state, deserialize(snap));
    this.renderer.sync();
    this.renderer.refreshVision();
    storage.autosave(this.state);
    this.mode = { kind: 'idle' };
    this.renderer.highlights = emptyHighlights();
    this.refresh();
    toast('Move undone.');
  }

  /** Called by the renderer as each event starts animating: sound effects and the ultimate splash. */
  private onRenderEvent(e: GameEvent): void {
    const s = this.state;
    const unitDef = (id: number) => {
      const u = s.units.find((x) => x.id === id);
      return u ? getDef(u.defId) : null;
    };
    const SFX_BY_STYLE: Partial<Record<AttackStyle, Sfx>> = {
      slash: 'slash', thrust: 'slash', claw: 'slash', bite: 'slash', flurry: 'slash',
      heavy: 'heavy', bash: 'heavy', smash: 'heavy',
      arrow: 'arrow', bolt: 'arrow', dart: 'arrow', throw: 'arrow', boomerang: 'arrow', hook: 'arrow',
      bullet: 'gun', pistols: 'gun', shotgun: 'gun',
      cannon: 'explode', grenade: 'explode', bombs: 'explode',
      mend: 'heal',
    };
    switch (e.type) {
      case 'move':
        audio.play('step');
        break;
      case 'attack': {
        const d = unitDef(e.unitId);
        audio.play(e.mend ? 'heal' : (d && SFX_BY_STYLE[attackLook(d).style]) || 'magic');
        break;
      }
      case 'damage':
        audio.play('hit');
        break;
      case 'heal':
        audio.play('heal');
        break;
      case 'death':
        audio.play('death');
        break;
      case 'capture':
        audio.play('capture');
        break;
      case 'summon':
      case 'respawn':
        audio.play('summon');
        break;
      case 'turret':
        audio.play('turret');
        break;
      case 'rankUp':
        audio.play('rank');
        break;
      case 'bounty':
      case 'buy':
        audio.play('gold');
        break;
      case 'poison':
        audio.play('poison');
        break;
      case 'status':
        if (e.status === 'stun') audio.play('stun');
        else if (e.status === 'shield' || e.status === 'block') audio.play('shield');
        break;
      case 'demolish':
        audio.play('demolish');
        break;
      case 'plant':
        audio.play(e.kind === 'honeyfruit' ? 'heal' : e.kind === 'blastcone' ? 'explode' : 'magic');
        break;
      case 'turn':
        audio.play('turn');
        break;
      case 'gameOver': {
        const humans = s.players.filter((p) => p.kind === 'human');
        audio.play(!humans.length || e.winners.some((w) => s.players[w].kind === 'human') ? 'victory' : 'defeat');
        break;
      }
      case 'ult': {
        audio.play('ult');
        setTimeout(() => audio.play('ultImpact'), 650 / Math.max(1, this.renderer.speed || 1));
        const u = s.units.find((x) => x.id === e.unitId);
        if (u) this.ultSplash(u, e.name);
        break;
      }
    }
  }

  /** League-style ultimate splash: champion portrait sweeping across the board. */
  private ultSplash(u: Unit, ultName: string): void {
    if (this.renderer.speed === 0) return;
    const def = getDef(u.defId);
    const owner = this.state.players[u.owner];
    const reg = REGIONS[def.region];
    clear(this.splashEl);
    const card = h(
      'div',
      { class: 'ult-card', style: `--c:${owner.color};--r:${reg.primary}` },
      h('div', { class: 'ult-rays' }),
      h('img', { src: unitIcon(def, owner.color, 220), width: 220, height: 220, alt: '' }),
      h('div', { class: 'ult-text' }, h('div', { class: 'ult-champ' }, `${def.name} \u00b7 ${def.title ?? ''}`), h('div', { class: 'ult-name' }, ultName)),
    );
    this.splashEl.append(card);
    setTimeout(() => card.remove(), 1150 / Math.max(1, this.renderer.speed));
  }

  // ------------------------------------------------------------------ minimap

  private drawMinimap(): void {
    const s = this.state;
    const c = this.minimap;
    const tile = Math.max(3, Math.min(8, Math.floor(180 / Math.max(s.width, s.height))));
    const key = `${s.mapId}|${s.theme}|${s.width}x${s.height}|${tile}`;
    if (this.minimapBase?.key !== key) {
      const bare = { ...s, units: [], structures: [] } as GameState;
      this.minimapBase = { key, canvas: mapPreview(bare, tile) };
    }
    if (c.width !== s.width * tile || c.height !== s.height * tile) {
      c.width = s.width * tile;
      c.height = s.height * tile;
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(this.minimapBase.canvas, 0, 0);
    const r = this.renderer;
    if (s.fog && r.viewer !== null) {
      for (let y = 0; y < s.height; y++)
        for (let x = 0; x < s.width; x++) {
          const p = { x, y };
          if (r.tileVisible(p)) continue;
          ctx.fillStyle = r.tileExploredAt(p) ? 'rgba(5,8,16,0.5)' : 'rgba(3,4,8,0.92)';
          ctx.fillRect(x * tile, y * tile, tile, tile);
        }
    }
    for (const st of s.structures) {
      if (!r.tileExploredAt(st)) continue;
      ctx.fillStyle = st.owner === null ? '#d8d2bc' : s.players[st.owner].color;
      ctx.strokeStyle = st.kind === 'nexus' ? '#f0d68a' : '#111';
      ctx.lineWidth = st.kind === 'nexus' ? 2 : 1;
      const pad = st.kind === 'nexus' ? -1 : 0.5;
      ctx.fillRect(st.x * tile + pad, st.y * tile + pad, tile - pad * 2, tile - pad * 2);
      ctx.strokeRect(st.x * tile + pad, st.y * tile + pad, tile - pad * 2, tile - pad * 2);
    }
    for (const u of s.units) {
      if (!r.unitVisible(u)) continue;
      ctx.fillStyle = s.players[u.owner].color;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const champ = getDef(u.defId).archetype === 'commander';
      ctx.arc(u.x * tile + tile / 2, u.y * tile + tile / 2, tile * (champ ? 0.55 : 0.38), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private onMinimapClick(e: MouseEvent): void {
    const s = this.state;
    const rect = this.minimap.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * s.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * s.height);
    if (x < 0 || y < 0 || x >= s.width || y >= s.height) return;
    this.renderer.focus({ x, y }, true);
  }

  private afterEvents(events: GameEvent[]): void {
    storage.autosave(this.state);
    this.announce(events);
    this.refresh();
    if (this.state.status === 'ended') this.showGameOver();
  }

  /** League-style announcer: first blood, multi-kills, champion kills, epic monsters, turrets and aces. */
  private announce(events: GameEvent[]): void {
    const s = this.state;
    const name = (p: number) => s.players[p]?.name ?? 'Someone';
    const humans = s.players.filter((p) => p.kind === 'human');
    const me = humans.length === 1 ? humans[0].id : null;
    for (const e of events) {
      if (e.type === 'turn') this.turnKills.clear();
      else if (e.type === 'ult') {
        const u = s.units.find((x) => x.id === e.unitId);
        this.queueBanner(e.name.toUpperCase(), u ? `${getDef(u.defId).name} unleashes their ultimate` : '', 'ult');
      } else if (e.type === 'death' && e.by !== null && e.by !== e.owner) {
        const victim = getDef(e.defId);
        const n = (this.turnKills.get(e.by) ?? 0) + 1;
        this.turnKills.set(e.by, n);
        const tone = me === null ? 'neutral' : e.by === me ? 'good' : e.owner === me ? 'bad' : 'neutral';
        if (e.firstBlood) this.queueBanner('FIRST BLOOD!', `${name(e.by)} drew first blood`, tone);
        if (EPIC[e.defId]) {
          if (!events.some((x) => x.type === 'buff')) this.queueBanner(`${EPIC[e.defId].toUpperCase()} HAS BEEN SLAIN`, `${name(e.by)} claims the buff`, tone);
        } else if (victim.archetype === 'commander') {
          const head = me === null ? `${victim.name.toUpperCase()} HAS BEEN SLAIN` : e.owner === me ? 'YOUR CHAMPION HAS BEEN SLAIN' : e.by === me ? 'YOU HAVE SLAIN AN ENEMY' : 'AN ENEMY HAS BEEN SLAIN';
          this.queueBanner(head, `${name(e.by)} took down ${name(e.owner)}'s ${victim.name}`, tone);
        }
        if (n >= 2) this.queueBanner(MULTI_KILL[Math.min(5, n)], `${name(e.by)} is on a rampage`, tone);
        else if (e.byUnit === null && !EPIC[e.defId] && victim.archetype !== 'commander' && !e.firstBlood && !isJungle(s, e.owner) && events.some((x) => x.type === 'turret' && x.targetId === e.unitId))
          this.queueBanner('EXECUTED BY A TURRET', `${name(e.owner)}'s ${victim.name} strayed too close`, tone);
      } else if (e.type === 'buff') {
        const tone = me === null ? 'neutral' : e.player === me ? 'good' : 'bad';
        this.queueBanner(e.name.toUpperCase(), `${name(e.player)}: ${e.text}`, tone);
      } else if (e.type === 'demolish' && e.prev !== null) {
        const what = e.kind === 'village' ? 'TURRET' : 'INHIBITOR';
        const tone = me === null ? 'neutral' : e.prev === me ? 'bad' : 'good';
        this.queueBanner(`${what} DEMOLISHED`, `The Rift Herald smashed ${name(e.prev)}'s ${what.toLowerCase()}`, tone);
      } else if (e.type === 'captureStart' && me !== null && e.owner !== me && s.structures.some((st) => st.x === e.x && st.y === e.y && st.owner === me)) {
        const what = e.kind === 'village' ? 'turret' : e.kind === 'hexgate' ? 'inhibitor' : 'Nexus';
        this.queueBanner('UNDER SIEGE', `${name(e.owner)} is capturing your ${what}: kill or dislodge them before their next turn`, 'bad');
      } else if (e.type === 'capture' && e.prev !== null && e.prev !== e.owner) {
        const what = e.kind === 'village' ? 'TURRET' : e.kind === 'hexgate' ? 'INHIBITOR' : 'NEXUS';
        const tone = me === null ? 'neutral' : e.owner === me ? 'good' : e.prev === me ? 'bad' : 'neutral';
        this.queueBanner(e.kind === 'village' ? `${what} DESTROYED` : `${what} TAKEN`, `${name(e.owner)} seized ${name(e.prev)}'s ${what.toLowerCase()}`, tone);
      } else if (e.type === 'eliminated') {
        this.queueBanner('ACE!', `${name(e.player)} has been eliminated`, e.player === me ? 'bad' : 'good');
      }
    }
  }

  private queueBanner(text: string, sub: string, tone: string): void {
    this.banners.push({ text, sub, tone });
    if (!this.bannerBusy) this.nextBanner();
  }

  private nextBanner(): void {
    const b = this.banners.shift();
    if (!b || this.destroyed) {
      this.bannerBusy = false;
      return;
    }
    this.bannerBusy = true;
    const el = h('div', { class: `banner ${b.tone}` }, h('div', { class: 'banner-text' }, b.text), b.sub ? h('div', { class: 'banner-sub' }, b.sub) : null);
    clear(this.bannerEl);
    this.bannerEl.append(el);
    audio.say(b.text.replace(/!/g, ''));
    const hold = this.renderer.speed === 0 ? 700 : 1500 / Math.max(1, this.renderer.speed);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => {
        el.remove();
        this.nextBanner();
      }, 250);
    }, hold);
  }

  private requestEndTurn(): void {
    if (!this.isHumanTurn()) return;
    if (this.mode.kind === 'locked') {
      this.pendingEndTurn = true;
      return;
    }
    const ready = this.state.units.filter((u) => u.owner === this.state.current && !u.acted).length;
    const p = currentPlayer(this.state);
    const buyable = p.muteGoldWarning ? [] : affordableSummons(this.state, p.id);
    const idle = ready > 0 && this.settings.confirmEndTurn;
    if (idle || buyable.length) {
      let close = () => {};
      const best = buyable.reduce<UnitDef | null>((a, d) => (!a || d.cost > a.cost ? d : a), null);
      const box = h(
        'div',
        { class: 'confirm', 'data-testid': 'end-turn-warning' },
        h('h2', {}, buyable.length ? 'Unspent gold' : 'End turn?'),
        buyable.length
          ? h(
              'p',
              { class: 'gold-warning' },
              `You still have ${p.mana} gold, enough to summon ${best!.name} (${best!.cost})`,
              buyable.length > 1 ? ` or ${buyable.length - 1} other option${buyable.length > 2 ? 's' : ''}` : '',
              '.',
            )
          : null,
        idle ? h('p', {}, `${ready} unit${ready > 1 ? 's have' : ' has'} not acted yet.`) : null,
        buyable.length
          ? h(
              'label',
              { class: 'mute-gold' },
              h('input', {
                type: 'checkbox',
                'data-testid': 'mute-gold',
                onchange: (e: Event) => (p.muteGoldWarning = (e.target as HTMLInputElement).checked || undefined),
              }),
              " Don't warn me about unspent gold again this game",
            )
          : null,
        h(
          'div',
          { class: 'row' },
          buyable.length
            ? button('Back to summon', () => {
                close();
                this.setMode({ kind: 'idle' });
                this.openSummon();
              }, 'gold', { 'data-testid': 'warn-summon' })
            : null,
          button(buyable.length ? 'End turn anyway' : 'End Turn', () => {
            close();
            void this.run({ type: 'endTurn' });
          }, 'primary', { 'data-testid': 'confirm-end' }),
          button('Keep playing', () => close(), '', { 'data-testid': 'warn-back' }),
        ),
      );
      close = modal(box, { dismissable: true });
      return;
    }
    void this.run({ type: 'endTurn' });
  }

  // ------------------------------------------------------------------ turns

  private async startTurn(initial: boolean): Promise<void> {
    if (this.destroyed) return;
    this.refresh();
    if (this.state.status !== 'playing') {
      this.showGameOver();
      return;
    }
    const p = currentPlayer(this.state);
    this.undoStack = [];
    if (p.kind === 'ai') {
      this.renderer.follow = this.settings.followAI;
      if (this.state.fog && !this.state.players.some((x) => x.kind === 'human' && x.alive)) this.renderer.setViewer(null);
      this.mode = { kind: 'locked' };
      this.renderer.highlights = emptyHighlights();
      this.updateActions();
      await this.runAiTurn();
      return;
    }
    const humans = this.state.players.filter((x) => x.kind === 'human' && x.alive).length;
    if (humans > 1 || (initial && this.state.round > 1)) await this.handoff();
    if (this.destroyed) return;
    this.renderer.follow = true;
    if (this.state.fog) this.renderer.setViewer(teamOf(this.state, p.id));
    this.mode = { kind: 'idle' };
    this.skipped.clear();
    this.refresh();
    const mine = this.state.units.filter((u) => u.owner === p.id && !u.acted);
    const champ = mine.find((u) => getDef(u.defId).archetype === 'commander') ?? mine[0];
    if (champ) {
      if (this.compact) this.closeUpView();
      this.renderer.focus(champ, this.compact);
      if (this.settings.autoSelect) this.setMode({ kind: 'selected', unit: champ });
    }
  }

  /** Phones: zoom in so tiles are big enough to tap (about seven tiles across). */
  private closeUpView(): void {
    const r = this.renderer;
    const w = r.canvas.clientWidth;
    const want = Math.min(1.4, Math.max(0.6, w / (TW * 7)));
    if (r.zoom < want) r.zoomAt(want / r.zoom, w / 2, r.canvas.clientHeight / 2);
  }

  private handoff(): Promise<void> {
    const p = currentPlayer(this.state);
    return new Promise((resolve) => {
      let close = () => {};
      const box = h(
        'div',
        { class: 'handoff', style: `--c:${p.color}` },
        h('div', { class: 'handoff-banner' }, `Round ${this.state.round}`),
        h('h2', {}, `${p.name}, take command`),
        h('p', { class: 'muted' }, `Gold ${p.mana} · VP ${p.vp}`),
        button('Begin Turn', () => {
          close();
          resolve();
        }, 'primary', { 'data-testid': 'begin-turn' }),
      );
      close = modal(box, { cls: 'opaque' });
    });
  }

  private async runAiTurn(): Promise<void> {
    const pid = this.state.current;
    for (let guard = 0; guard < 300; guard++) {
      if (this.destroyed || this.state.status !== 'playing' || this.state.current !== pid) break;
      let cmd = aiNextCommand(this.state, pid);
      let res = applyCommand(this.state, cmd);
      if (!res.ok) {
        cmd = { type: 'endTurn' };
        res = applyCommand(this.state, cmd);
      }
      await this.renderer.play(res.events);
      if (this.destroyed) return;
      this.afterEvents(res.events);
      if (cmd.type === 'endTurn') break;
      if (this.renderer.speed < 4) await new Promise((r) => setTimeout(r, 60 / Math.max(0.25, this.renderer.speed)));
    }
    if (this.state.current === pid && this.state.status === 'playing') {
      const res = applyCommand(this.state, { type: 'endTurn' });
      await this.renderer.play(res.events);
      this.afterEvents(res.events);
    }
    if (this.renderer.speed >= 4) this.renderer.speed = this.settings.animSpeed;
    await this.startTurn(false);
  }

  private showGameOver(): void {
    if (this.gameOverShown) return;
    this.gameOverShown = true;
    this.mode = { kind: 'locked' };
    this.renderer.highlights = emptyHighlights();
    this.updateActions();
    storage.clearAutosave();
    if (this.hooks.onGameOver?.(this.state)) return;
    const s = this.state;
    const names = s.winners.map((w) => s.players[w].name).join(' & ') || 'Nobody';
    const humanWon = s.winners.some((w) => s.players[w].kind === 'human');
    let close = () => {};
    const box = h(
      'div',
      { class: 'gameover', 'data-testid': 'gameover' },
      h('h2', { class: humanWon ? 'victory' : 'defeat' }, humanWon ? 'VICTORY' : s.players.some((p) => p.kind === 'human') ? 'DEFEAT' : 'Match Over'),
      h('p', { class: 'big' }, `${names} ${s.winners.length > 1 ? 'win' : 'wins'}.`),
      h('p', { class: 'muted' }, s.winReason),
      h(
        'table',
        { class: 'scores' },
        h('tr', {}, h('th', {}, 'Summoner'), h('th', {}, 'Champion'), h('th', {}, 'VP'), h('th', {}, 'Units'), h('th', {}, 'Status')),
        [...s.players]
          .sort((a, b) => b.vp - a.vp)
          .map((p) =>
            h(
              'tr',
              {},
              h('td', {}, h('span', { class: 'dot', style: `background:${p.color}` }), ' ', p.name),
              h('td', {}, getDef(p.champion).name),
              h('td', {}, String(p.vp)),
              h('td', {}, String(s.units.filter((u) => u.owner === p.id).length)),
              h('td', {}, s.winners.includes(p.id) ? 'Victor' : p.alive ? 'Standing' : 'Eliminated'),
            ),
          ),
      ),
      h('div', { class: 'row' }, button('View battlefield', () => close()), button('Back to title', () => {
        close();
        this.hooks.onQuit();
      }, 'primary')),
    );
    close = modal(box);
  }

  // ------------------------------------------------------------------ panels

  openSummon(): void {
    if (!this.isHumanTurn() || this.mode.kind === 'locked') return;
    const s = this.state;
    const p = currentPlayer(s);
    if (!s.structures.some((st) => st.kind === 'nexus' && st.owner === p.id)) {
      toast('You need to own a Nexus to summon. Capture one with your champion.');
      return;
    }
    const opts = summonOptions(s, p.id);
    let close = () => {};
    const groups = new Map<string, typeof opts>();
    for (const o of opts) {
      const key = o.def.id === p.champion ? 'Respawn your champion' : o.def.tier === 0 ? 'Second champion \u00b7 unlocked by a finished ladder' : REGIONS[o.def.region].name;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(o);
    }
    const body = h(
      'div',
      { class: 'summon-panel', 'data-testid': 'summon-panel' },
      h('h2', {}, 'Shop · Summon at a Nexus'),
      h('p', { class: 'muted' }, `Gold available: ${p.mana}. Summoning a region's highest unlocked unit raises your mastery.`),
      h(
        'div',
        { class: 'row left' },
        button(`Champion items (${(p.items ?? []).length}/${MAX_ITEMS})`, () => {
          close();
          this.openShop();
        }, 'gold', { 'data-testid': 'open-items' }),
      ),
    );
    for (const [name, list] of groups) {
      const region = list[0].def.region;
      const lvl = region !== 'neutral' ? allegianceLevel(p, region) : null;
      body.append(h('h3', { style: `color:${REGIONS[region].primary}` }, name, lvl !== null && list[0].def.tier !== 0 ? h('small', {}, ` · mastery ${lvl}`) : null));
      const grid = h('div', { class: 'summon-grid' });
      for (const o of list) {
        const d = o.def;
        const affordable = p.mana >= d.cost;
        const tiles = summonTiles(s, p.id, d).length;
        const disabled = !!o.locked || !affordable || tiles === 0;
        const raises = region !== 'neutral' && d.tier === lvl && lvl! < allegianceCap(p);
        grid.append(
          h(
            'button',
            {
              class: `summon-card ${disabled ? 'disabled' : ''} ${raises ? 'raises' : ''}`,
              type: 'button',
              'data-unit': d.id,
              title: o.locked ?? (!affordable ? 'Not enough gold' : tiles === 0 ? 'No free tile next to your Nexus' : d.lore),
              onclick: () => {
                if (disabled) {
                  toast(o.locked ?? (!affordable ? 'Not enough gold.' : 'No free tile next to your Nexus.'));
                  return;
                }
                close();
                this.setMode({ kind: 'summon', def: d });
              },
            },
            h('img', { src: unitIcon(d, p.color, 44), width: 44, height: 44, alt: '' }),
            h('span', { class: 'sc-name' }, d.name),
            h('span', { class: 'sc-meta' }, o.locked ? (d.tier === 0 ? '🔒 ladder' : `🔒 tier ${d.tier}`) : `🪙 ${d.cost}`, raises ? ' ▲' : ''),
            h('span', { class: 'sc-stats' }, `⚔${d.attack} ⛨${d.defense} ➶${d.move}${d.maxRange > 1 ? ` ◎${d.minRange}-${d.maxRange}` : ''}`),
          ),
        );
      }
      body.append(grid);
    }
    body.append(h('div', { class: 'row' }, button('Close', () => close())));
    close = modal(body, { dismissable: true });
  }

  /** Item shop: champion items, bought at your Nexus (or while your champion is dead). */
  openShop(): void {
    if (!this.isHumanTurn() || this.mode.kind === 'locked') return;
    const s = this.state;
    const p = currentPlayer(s);
    const owned = p.items ?? [];
    let close = () => {};
    const where = canShop(s, p.id) ? 'Your champion is at the Nexus: the shop is open.' : 'Bring your champion to (or next to) one of your Nexuses to shop. A dead champion can shop anywhere.';
    const body = h(
      'div',
      { class: 'shop-panel', 'data-testid': 'shop-panel' },
      h('h2', {}, `Item Shop · ${getDef(p.champion).name}`),
      h('p', { class: 'muted' }, `Gold: ${p.mana}. Slots: ${owned.length}/${MAX_ITEMS}. Items stay with your champion through death. ${where}`),
      h(
        'div',
        { class: 'item-slots' },
        Array.from({ length: MAX_ITEMS }, (_, i) => {
          const it = owned[i] ? ITEM_BY_ID[owned[i]] : null;
          return h('div', { class: `item-slot ${it ? 'full' : ''}`, title: it ? `${it.name}: ${it.text}` : 'Empty slot' }, it ? it.icon : '');
        }),
      ),
    );
    const grid = h('div', { class: 'shop-grid' });
    for (const it of ITEMS) {
      const why = buyBlocker(s, p.id, it.id);
      grid.append(
        h(
          'button',
          {
            class: `item-card ${why ? 'disabled' : ''} ${owned.includes(it.id) ? 'owned' : ''}`,
            type: 'button',
            'data-item': it.id,
            title: why ?? it.text,
            onclick: () => {
              if (why) {
                toast(why);
                return;
              }
              close();
              void this.run({ type: 'buy', item: it.id });
            },
          },
          h('span', { class: 'item-icon' }, it.icon),
          h('span', { class: 'item-name' }, it.name),
          h('span', { class: 'item-cost' }, `\uD83E\uDE99 ${it.cost}`),
          h('span', { class: 'item-text' }, it.text),
        ),
      );
    }
    body.append(grid, h('div', { class: 'row' }, button('Close', () => close())));
    close = modal(body, { dismissable: true });
  }

  private openMenu(): void {
    let close = () => {};
    const speed = h(
      'select',
      {
        onchange: (e: Event) => {
          this.settings.animSpeed = Number((e.target as HTMLSelectElement).value);
          this.renderer.speed = this.settings.animSpeed;
          storage.saveSettings(this.settings);
        },
      },
      [
        ['0.5', 'Slow'],
        ['1', 'Normal'],
        ['2', 'Fast'],
        ['0', 'Instant'],
      ].map(([v, l]) => h('option', { value: v, selected: Number(v) === this.settings.animSpeed }, l)),
    );
    const confirm = h('input', {
      type: 'checkbox',
      checked: this.settings.confirmEndTurn,
      onchange: (e: Event) => {
        this.settings.confirmEndTurn = (e.target as HTMLInputElement).checked;
        storage.saveSettings(this.settings);
      },
    });
    const autoSel = h('input', {
      type: 'checkbox',
      checked: this.settings.autoSelect,
      onchange: (e: Event) => {
        this.settings.autoSelect = (e.target as HTMLInputElement).checked;
        storage.saveSettings(this.settings);
      },
    });
    const toggle = (key: 'sound' | 'music' | 'voice' | 'weather' | 'dayNight' | 'followAI', label: string, apply: () => void) =>
      h(
        'label',
        { class: 'setting' },
        h('input', {
          type: 'checkbox',
          checked: this.settings[key],
          'data-setting': key,
          onchange: (e: Event) => {
            this.settings[key] = (e.target as HTMLInputElement).checked;
            storage.saveSettings(this.settings);
            apply();
          },
        }),
        ` ${label}`,
      );
    const applyAudio = () => audio.configure(this.settings.sound, this.settings.voice, this.settings.voiceName);
    const applyMusic = () => audio.music(this.settings.music, this.settings.musicVolume);
    const vol = h('input', {
      type: 'range',
      min: '0',
      max: '1',
      step: '0.05',
      value: String(this.settings.musicVolume),
      'data-testid': 'music-volume',
      oninput: (e: Event) => {
        this.settings.musicVolume = Number((e.target as HTMLInputElement).value);
        storage.saveSettings(this.settings);
        applyMusic();
      },
    });
    const box = h(
      'div',
      { class: 'menu' },
      h('h2', {}, 'Menu'),
      button('Resume', () => close(), 'primary'),
      button('Save game', () => {
        storage.saveSlot(this.state);
        toast('Game saved.');
        close();
      }),
      button('How to play', () => {
        close();
        this.hooks.showRules();
      }),
      button('Re-centre map (Home)', () => {
        this.renderer.fit();
        close();
      }),
      h('label', { class: 'setting' }, 'Animation speed ', speed),
      h('label', { class: 'setting' }, confirm, ' Confirm ending turn with idle units'),
      h('label', { class: 'setting' }, autoSel, ' Auto-select the next unit after each action'),
      toggle('followAI', 'Camera follows enemy moves', () => undefined),
      toggle('sound', 'Sound effects', applyAudio),
      toggle('music', 'Music', applyMusic),
      h('label', { class: 'setting' }, 'Music volume ', vol),
      toggle('voice', 'Announcer voice', applyAudio),
      this.voicePicker(),
      toggle('weather', 'Weather effects', () => (this.renderer.showWeather = this.settings.weather)),
      toggle('dayNight', 'Day / night cycle', () => (this.renderer.showDayNight = this.settings.dayNight)),
      button('Quit to title', () => {
        storage.autosave(this.state);
        close();
        this.hooks.onQuit();
      }, 'danger'),
    );
    close = modal(box, { dismissable: true });
  }

  /** Announcer voice dropdown (natural-sounding voices listed first) with a preview button. */
  private voicePicker(): HTMLElement {
    const sel = h('select', { 'data-testid': 'voice-select' }) as HTMLSelectElement;
    const fill = () => {
      const list = audio.voices();
      sel.replaceChildren(h('option', { value: '' }, 'Best available'), ...list.map((v) => h('option', { value: v.name }, v.name)));
      sel.value = list.some((v) => v.name === this.settings.voiceName) ? this.settings.voiceName : '';
    };
    fill();
    // Chrome loads its voice list asynchronously.
    window.speechSynthesis?.addEventListener('voiceschanged', fill, { once: true });
    sel.addEventListener('change', () => {
      this.settings.voiceName = sel.value;
      storage.saveSettings(this.settings);
      audio.configure(this.settings.sound, this.settings.voice, this.settings.voiceName);
      audio.say('First blood!', true);
    });
    const test = button('Test', () => audio.say('An enemy has been slain.', true));
    return h('label', { class: 'setting' }, 'Voice ', sel, ' ', test);
  }

  // ------------------------------------------------------------------ keyboard

  private onKey(e: KeyboardEvent): void {
    if (document.querySelector('.overlay')) {
      if (e.key === 'Escape') {
        const ov = document.querySelectorAll('.overlay');
        const last = ov[ov.length - 1] as HTMLElement;
        if (!last.classList.contains('opaque') && !last.querySelector('.gameover')) last.remove();
      }
      return;
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    const r = this.renderer;
    const step = 60;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      this.undo();
      return;
    }
    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        r.pan(-step, 0);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        r.pan(step, 0);
        break;
      case 'ArrowUp':
        r.pan(0, -step);
        break;
      case 'ArrowDown':
        r.pan(0, step);
        break;
      case '+':
      case '=':
        r.zoomAt(1.15, r.canvas.clientWidth / 2, r.canvas.clientHeight / 2);
        break;
      case '-':
        r.zoomAt(1 / 1.15, r.canvas.clientWidth / 2, r.canvas.clientHeight / 2);
        break;
      case 'f':
      case 'F':
        if (!this.fortify()) r.fit();
        break;
      case 'Home':
        r.fit();
        break;
      case '[':
      case 'q':
      case 'Q':
        this.rotateView(-1);
        break;
      case ']':
        this.rotateView(1);
        break;
      case 'PageUp':
        e.preventDefault();
        this.tiltView(0.07);
        break;
      case 'PageDown':
        e.preventDefault();
        this.tiltView(-0.07);
        break;
      case 'Escape':
        this.cancel();
        break;
      case ' ':
        e.preventDefault();
        if (this.isHumanTurn() && this.mode.kind !== 'locked' && !this.readyUnits().length) toast('All units have acted. Press E to end your turn.');
        else this.skipUnit();
        break;
      case 'Tab':
        e.preventDefault();
        this.selectNext();
        break;
      case 'Enter':
        e.preventDefault();
        this.toggleReady();
        break;
      case 'e':
      case 'E':
        this.requestEndTurn();
        break;
      case 's':
      case 'S':
        if (this.mode.kind === 'idle' || this.mode.kind === 'selected') this.openSummon();
        break;
      case 'w':
      case 'W':
        if (this.mode.kind === 'moved') void this.commit(this.mode.unit, this.mode.dest, { kind: 'wait' });
        else r.pan(0, -step);
        break;
      case 'c':
      case 'C':
        if (this.mode.kind === 'moved' && canCaptureAt(this.state, this.mode.unit, this.mode.dest)) void this.commit(this.mode.unit, this.mode.dest, { kind: 'capture' });
        break;
      case 'r':
      case 'R':
        this.tryUlt();
        break;
      case 'b':
      case 'B':
        if (this.mode.kind === 'idle' || this.mode.kind === 'selected') this.openShop();
        break;
      case 'x':
      case 'X':
        if (this.mode.kind === 'moved') {
          const m = this.mode;
          const t = demolishTargets(this.state, { ...m.unit, x: m.dest.x, y: m.dest.y }, m.dest)[0];
          if (t) void this.commit(m.unit, m.dest, { kind: 'demolish', x: t.x, y: t.y });
        }
        break;
      case 'm':
      case 'M':
        this.minimap.parentElement?.classList.toggle('collapsed');
        break;
    }
  }

  private readyUnits(): Unit[] {
    return this.state.units.filter((u) => u.owner === this.state.current && !u.acted);
  }

  /** Turns the board view a quarter turn and remembers the angle. */
  private rotateView(steps: number): void {
    this.renderer.rotate(steps);
    this.saveRotation();
  }

  private saveRotation(): void {
    this.settings.rotation = this.renderer.rotation;
    storage.saveSettings(this.settings);
    this.updateCompass();
  }

  private updateCompass(): void {
    this.compassEl.textContent = `${this.renderer.rotation * 90}\u00B0`;
    this.tiltEl.textContent = `${Math.round((Math.asin(Math.min(1, this.renderer.tilt)) * 180) / Math.PI)}\u00B0`;
  }

  private toggleReady(): void {
    if (!this.isHumanTurn()) return;
    this.showReady = !this.showReady;
    if (this.showReady && !this.readyUnits().length) toast('All units have acted. Press E to end your turn.');
    this.refresh();
  }
}
