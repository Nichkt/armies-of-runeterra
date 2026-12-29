import { aiNextCommand } from '../ai/ai';
import { previewAttack, coverStars } from '../core/combat';
import { applyCommand } from '../core/game';
import { reachable, pathTo } from '../core/pathfinding';
import {
  allegianceLevel,
  ALLEGIANCE_PER_LEVEL,
  attackTargets,
  canCaptureAt,
  currentPlayer,
  healTargets,
  idx,
  incomeFor,
  structureAt,
  summonOptions,
  summonTiles,
  terrainAt,
  unitAt,
  unitById,
} from '../core/queries';
import type { Command, GameEvent, GameState, Point, Unit, UnitDef } from '../core/types';
import { REGIONS } from '../data/regions';
import { TERRAIN } from '../data/terrain';
import { ABILITY_INFO, getDef } from '../data/units';
import { emptyHighlights, Renderer } from '../render/renderer';
import { unitIcon } from '../render/sprites';
import { button, clear, h, modal, toast } from './dom';
import { storage } from './storage';

export interface GameHooks {
  objectiveText?: string;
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
  | { kind: 'locked' };

const STRUCT_NAME = { nexus: 'Nexus', village: 'Village', hexgate: 'Hexgate' } as const;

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
  };
  private destroyed = false;
  private cycleIndex = 0;
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);
  private drag: { x: number; y: number; camX: number; camY: number; moved: boolean } | null = null;
  private settings = storage.settings();
  private gameOverShown = false;
  private pendingEndTurn = false;

  constructor(root: HTMLElement, state: GameState, hooks: GameHooks) {
    this.root = root;
    this.state = state;
    this.hooks = hooks;
    this.build();
    window.addEventListener('keydown', this.keyHandler);
    this.refresh();
    void this.startTurn(true);
  }

  destroy(): void {
    this.destroyed = true;
    this.renderer.destroy();
    window.removeEventListener('keydown', this.keyHandler);
  }

  get gameState(): GameState {
    return this.state;
  }

  // ------------------------------------------------------------------ layout

  private build(): void {
    clear(this.root);
    const canvas = h('canvas', { class: 'board-canvas', 'data-testid': 'board' });
    const endBtn = button('End Turn (E)', () => this.requestEndTurn(), 'primary', { 'data-testid': 'end-turn' });
    const summonBtn = button('Summon (S)', () => this.openSummon(), '', { 'data-testid': 'summon' });
    const top = h('div', { class: 'hud-stats' });
    const actions = h('div', { class: 'actionbar' });
    const info = h('section', { class: 'panel info' });
    const allegiance = h('section', { class: 'panel allegiance' });
    const players = h('section', { class: 'panel players' });
    const log = h('section', { class: 'panel log' });
    const screen = h(
      'div',
      { class: 'game' },
      h('header', { class: 'topbar' }, top, h('div', { class: 'top-buttons' }, summonBtn, endBtn, button('Menu', () => this.openMenu(), '', { 'data-testid': 'menu' }))),
      h('div', { class: 'game-main' }, h('div', { class: 'board' }, canvas, actions), h('aside', { class: 'side' }, info, allegiance, players, log)),
    );
    this.root.append(screen);
    this.els = { top, info, allegiance, players, log, actions, endBtn, summonBtn };
    this.renderer = new Renderer(canvas, this.state);
    this.renderer.speed = this.settings.animSpeed;

    canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
    canvas.addEventListener('mouseleave', () => {
      this.renderer.hover = null;
      this.drag = null;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 1) this.drag = { x: e.clientX, y: e.clientY, camX: this.renderer.camX, camY: this.renderer.camY, moved: false };
    });
    canvas.addEventListener('mouseup', (e) => {
      const d = this.drag;
      this.drag = null;
      if (e.button === 0 && (!d || !d.moved)) this.onClick(e);
    });
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.cancel();
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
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
      h('span', { class: 'chip', style: `--c:${p.color}` }, h('span', { class: 'dot' }), p.name, p.kind === 'ai' ? h('small', {}, ` (AI ${p.aiLevel})`) : null),
      h('span', { class: 'stat', title: 'Round / turn limit' }, `Round ${s.round}/${s.turnLimit}`),
      h('span', { class: 'stat mana', title: 'Mana (+income next turn)', 'data-testid': 'mana' }, `◆ ${p.mana}`, h('small', {}, ` +${inc.mana}`)),
      h('span', { class: 'stat vp', title: 'Victory points (+per turn)' }, `★ ${p.vp}`, s.objective.kind === 'standard' ? h('small', {}, ` / ${s.vpTarget}`) : null),
      h('span', { class: 'objective', title: 'Objective' }, this.objectiveText()),
    );
    this.els.endBtn.disabled = !human || s.status !== 'playing';
    this.els.summonBtn.disabled = !human || s.status !== 'playing';

    clear(this.els.allegiance);
    this.els.allegiance.append(h('h3', {}, `${p.name}: Allegiance`));
    for (const r of p.regions) {
      const lvl = allegianceLevel(p, r);
      const pts = p.allegiance[r] ?? 0;
      const frac = lvl >= 11 ? 1 : (pts % ALLEGIANCE_PER_LEVEL) / ALLEGIANCE_PER_LEVEL;
      const reg = REGIONS[r];
      this.els.allegiance.append(
        h(
          'div',
          { class: 'alg', title: `${reg.name}: units up to tier ${lvl} unlocked. Summon a tier-${lvl} unit to raise it.` },
          h('span', { class: 'alg-name', style: `color:${reg.primary}` }, `${reg.glyph} ${reg.name}`),
          h('span', { class: 'alg-bar' }, h('span', { style: `width:${Math.round(((lvl - 2 + frac) / 9) * 100)}%;background:${reg.primary}` })),
          h('span', { class: 'alg-lvl' }, String(lvl)),
        ),
      );
    }

    clear(this.els.players);
    this.els.players.append(h('h3', {}, 'Commanders'));
    for (const pl of s.players) {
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
    this.els.log.append(h('h3', {}, 'Chronicle'));
    const list = h('div', { class: 'log-list' });
    for (const line of s.log.slice(-40)) list.append(h('div', {}, line));
    this.els.log.append(list);
    list.scrollTop = list.scrollHeight;

    this.updateInfo();
    this.updateActions();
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
    const tile = this.renderer.hover ?? (this.mode.kind === 'selected' || this.mode.kind === 'moved' ? this.mode.unit : null);
    if (!tile) {
      el.append(h('h3', {}, 'Battlefield'), h('p', { class: 'muted' }, 'Hover a tile or unit for details. Click your units to command them.'));
      return;
    }
    const unit = unitAt(s, tile.x, tile.y);
    if (unit) el.append(this.unitCard(unit));
    const forecast = this.forecastFor(tile);
    if (forecast) el.append(forecast);
    const t = TERRAIN[terrainAt(s, tile.x, tile.y)];
    const st = structureAt(s, tile.x, tile.y);
    el.append(
      h(
        'div',
        { class: 'tile-info' },
        h('b', {}, t.name),
        ` · cover ${'★'.repeat(t.defense + (st ? 1 : 0)) || 'none'}`,
        h('div', { class: 'muted' }, t.description),
        st
          ? h(
              'div',
              {},
              h('b', {}, STRUCT_NAME[st.kind]),
              ` · ${st.owner === null ? 'unclaimed' : s.players[st.owner].name}`,
              h('div', { class: 'muted' }, st.kind === 'nexus' ? 'Summon units here. +20 mana, +50 VP per turn.' : st.kind === 'village' ? '+10 mana, +25 VP per turn.' : 'Teleport between your Hexgates. +15 mana, +75 VP per turn.'),
            )
          : null,
      ),
    );
  }

  private unitCard(unit: Unit): HTMLElement {
    const def = getDef(unit.defId);
    const owner = this.state.players[unit.owner];
    const reg = REGIONS[def.region];
    const range = def.maxRange > 1 ? `${def.minRange}–${def.maxRange}` : '1';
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
          h('div', { class: 'unit-name' }, def.name, unit.boss ? h('span', { class: 'boss-tag' }, ' CHAMPION') : null),
          h('div', { class: 'muted' }, `${def.tier ? `${reg.name} · tier ${def.tier}` : 'Commander'} · ${owner.name}`),
          h('div', { class: 'hpbar' }, h('span', { style: `width:${unit.hp * 10}%` }), h('em', {}, `${unit.hp}/10 HP`)),
        ),
      ),
      h(
        'div',
        { class: 'stats' },
        h('span', { title: 'Attack' }, `⚔ ${def.attack}`),
        h('span', { title: 'Defense' }, `⛨ ${def.defense}`),
        h('span', { title: 'Move' }, `➶ ${def.move} ${def.moveType}`),
        h('span', { title: 'Range' }, `◎ ${range}`),
        h('span', { title: 'Cover here' }, `★ ${coverStars(this.state, unit)}`),
      ),
      def.abilities.length
        ? h(
            'div',
            { class: 'abilities' },
            def.abilities.map((a) => h('span', { class: 'ability', title: ABILITY_INFO[a].text }, ABILITY_INFO[a].name)),
          )
        : null,
      unit.acted && unit.owner === this.state.current ? h('div', { class: 'muted' }, 'Has acted this turn.') : null,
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
      if (canCaptureAt(this.state, m.unit, m.dest)) el.append(button('Capture (C)', () => this.commit(m.unit, m.dest, { kind: 'capture' }), 'gold', { 'data-testid': 'capture' }));
      if (this.renderer.highlights.attack.size) el.append(h('span', { class: 'hint' }, 'Click a red target to attack'));
      if (this.renderer.highlights.heal.size) el.append(h('span', { class: 'hint' }, 'Click a green ally to mend'));
      el.append(button('Wait (W)', () => this.commit(m.unit, m.dest, { kind: 'wait' }), '', { 'data-testid': 'wait' }));
      el.append(button('Cancel (Esc)', () => this.cancel()));
    } else if (m.kind === 'selected') {
      el.append(h('span', { class: 'hint' }, 'Click a blue tile to move, a red enemy to attack, or the unit itself to act in place.'));
      el.append(button('Cancel (Esc)', () => this.cancel()));
    } else if (m.kind === 'summon') {
      el.append(h('span', { class: 'hint' }, `Place ${m.def.name} on a gold tile.`));
      el.append(button('Cancel (Esc)', () => this.cancel()));
    } else if (m.kind === 'locked' && !this.isHumanTurn() && this.state.status === 'playing') {
      el.append(h('span', { class: 'hint' }, `${currentPlayer(this.state).name} is thinking…`));
      el.append(button(this.renderer.speed >= 4 ? 'Normal speed' : 'Fast forward', () => {
        this.renderer.speed = this.renderer.speed >= 4 ? this.settings.animSpeed : 4;
        this.updateActions();
      }));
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
    } else if (mode.kind === 'moved') {
      const u = mode.unit;
      const p = mode.dest;
      hl.selected = p;
      const ghost = { ...u, x: p.x, y: p.y };
      const moved = p.x !== u.x || p.y !== u.y;
      for (const t of attackTargets(s, ghost, p, moved)) hl.attack.add(idx(s, t.x, t.y));
      for (const t of healTargets(s, ghost, p)) hl.heal.add(idx(s, t.x, t.y));
      if (canCaptureAt(s, u, p)) hl.capture.add(idx(s, p.x, p.y));
      const route = pathTo(s, u, p);
      if (route && !route.teleport) hl.path = route.path;
    } else if (mode.kind === 'summon') {
      for (const t of summonTiles(s, s.current, mode.def)) hl.summon.add(idx(s, t.x, t.y));
    }
    this.renderer.highlights = hl;
    this.updateInfo();
    this.updateActions();
  }

  private cancel(): void {
    const m = this.mode;
    if (m.kind === 'moved') this.setMode({ kind: 'selected', unit: m.unit });
    else if (m.kind === 'selected' || m.kind === 'summon') this.setMode({ kind: 'idle' });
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

  private onMouseMove(e: MouseEvent): void {
    if (this.drag) {
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) this.drag.moved = true;
      if (this.drag.moved) {
        this.renderer.camX = this.drag.camX - dx;
        this.renderer.camY = this.drag.camY - dy;
        this.renderer.clampCamera();
      }
    }
    const t = this.renderer.tileAt(e.clientX, e.clientY);
    const prev = this.renderer.hover;
    if (t?.x === prev?.x && t?.y === prev?.y) return;
    this.renderer.hover = t;
    if (this.mode.kind === 'selected' && t) {
      const k = idx(this.state, t.x, t.y);
      if (this.renderer.highlights.move.has(k)) {
        const route = pathTo(this.state, this.mode.unit, t);
        this.renderer.highlights.path = route && !route.teleport ? route.path : [];
      } else this.renderer.highlights.path = [];
    }
    this.updateInfo();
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
      this.setMode({ kind: 'idle' });
      return;
    }
    // idle
    if (clicked && clicked.owner === s.current && !clicked.acted) {
      this.setMode({ kind: 'selected', unit: clicked });
      return;
    }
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
    const res = applyCommand(this.state, cmd);
    if (!res.ok) {
      toast(res.error ?? 'Not allowed.');
      return false;
    }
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
      }
    }
    return true;
  }

  private afterEvents(events: GameEvent[]): void {
    storage.autosave(this.state);
    for (const e of events) {
      if (e.type === 'eliminated') toast(`${this.state.players[e.player].name} has been eliminated!`, 3000);
    }
    this.refresh();
    if (this.state.status === 'ended') this.showGameOver();
  }

  private requestEndTurn(): void {
    if (!this.isHumanTurn()) return;
    if (this.mode.kind === 'locked') {
      this.pendingEndTurn = true;
      return;
    }
    const ready = this.state.units.filter((u) => u.owner === this.state.current && !u.acted).length;
    if (ready && this.settings.confirmEndTurn) {
      let close = () => {};
      const box = h(
        'div',
        { class: 'confirm' },
        h('h2', {}, 'End turn?'),
        h('p', {}, `${ready} unit${ready > 1 ? 's have' : ' has'} not acted yet.`),
        h(
          'div',
          { class: 'row' },
          button('End Turn', () => {
            close();
            void this.run({ type: 'endTurn' });
          }, 'primary', { 'data-testid': 'confirm-end' }),
          button('Keep playing', () => close()),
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
    if (p.kind === 'ai') {
      this.mode = { kind: 'locked' };
      this.renderer.highlights = emptyHighlights();
      this.updateActions();
      await this.runAiTurn();
      return;
    }
    const humans = this.state.players.filter((x) => x.kind === 'human' && x.alive).length;
    if (humans > 1 || (initial && this.state.round > 1)) await this.handoff();
    if (this.destroyed) return;
    this.mode = { kind: 'idle' };
    this.refresh();
    const warlord = this.state.units.find((u) => u.owner === p.id && !u.acted);
    if (warlord) this.renderer.focus(warlord);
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
        h('p', { class: 'muted' }, `Mana ${p.mana} · VP ${p.vp}`),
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
      h('h2', {}, humanWon ? 'Victory!' : s.players.some((p) => p.kind === 'human') ? 'Defeat' : 'Battle Over'),
      h('p', { class: 'big' }, `${names} ${s.winners.length > 1 ? 'win' : 'wins'}.`),
      h('p', { class: 'muted' }, s.winReason),
      h(
        'table',
        { class: 'scores' },
        h('tr', {}, h('th', {}, 'Commander'), h('th', {}, 'VP'), h('th', {}, 'Units'), h('th', {}, 'Status')),
        [...s.players]
          .sort((a, b) => b.vp - a.vp)
          .map((p) =>
            h(
              'tr',
              {},
              h('td', {}, h('span', { class: 'dot', style: `background:${p.color}` }), ' ', p.name),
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
      toast('You need to own a Nexus to summon. Capture one with your Warlord.');
      return;
    }
    const opts = summonOptions(s, p.id);
    let close = () => {};
    const groups = new Map<string, typeof opts>();
    for (const o of opts) {
      const key = o.def.tier === 0 ? 'Command' : REGIONS[o.def.region].name;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(o);
    }
    const body = h('div', { class: 'summon-panel', 'data-testid': 'summon-panel' }, h('h2', {}, 'Summon at a Nexus'), h('p', { class: 'muted' }, `Mana available: ${p.mana}. Summoning a region's highest unlocked unit raises your allegiance.`));
    for (const [name, list] of groups) {
      const region = list[0].def.region;
      const lvl = region !== 'neutral' ? allegianceLevel(p, region) : null;
      body.append(h('h3', { style: `color:${REGIONS[region].primary}` }, name, lvl !== null && list[0].def.tier !== 0 ? h('small', {}, ` · allegiance ${lvl}`) : null));
      const grid = h('div', { class: 'summon-grid' });
      for (const o of list) {
        const d = o.def;
        const affordable = p.mana >= d.cost;
        const tiles = summonTiles(s, p.id, d).length;
        const disabled = !!o.locked || !affordable || tiles === 0;
        const raises = region !== 'neutral' && d.tier === lvl && lvl! < 11;
        grid.append(
          h(
            'button',
            {
              class: `summon-card ${disabled ? 'disabled' : ''} ${raises ? 'raises' : ''}`,
              type: 'button',
              'data-unit': d.id,
              title: o.locked ?? (!affordable ? 'Not enough mana' : tiles === 0 ? 'No free tile next to your Nexus' : d.lore),
              onclick: () => {
                if (disabled) {
                  toast(o.locked ?? (!affordable ? 'Not enough mana.' : 'No free tile next to your Nexus.'));
                  return;
                }
                close();
                this.setMode({ kind: 'summon', def: d });
              },
            },
            h('img', { src: unitIcon(d, p.color, 44), width: 44, height: 44, alt: '' }),
            h('span', { class: 'sc-name' }, d.name),
            h('span', { class: 'sc-meta' }, o.locked ? `🔒 tier ${d.tier}` : `◆ ${d.cost}`, raises ? ' ▲' : ''),
            h('span', { class: 'sc-stats' }, `⚔${d.attack} ⛨${d.defense} ➶${d.move}${d.maxRange > 1 ? ` ◎${d.minRange}-${d.maxRange}` : ''}`),
          ),
        );
      }
      body.append(grid);
    }
    body.append(h('div', { class: 'row' }, button('Close', () => close())));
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
      button('Re-centre map (F)', () => {
        this.renderer.fit();
        close();
      }),
      h('label', { class: 'setting' }, 'Animation speed ', speed),
      h('label', { class: 'setting' }, confirm, ' Confirm ending turn with idle units'),
      button('Quit to title', () => {
        storage.autosave(this.state);
        close();
        this.hooks.onQuit();
      }, 'danger'),
    );
    close = modal(box, { dismissable: true });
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
        r.fit();
        break;
      case 'Escape':
        this.cancel();
        break;
      case ' ':
        e.preventDefault();
        this.cycleUnits();
        break;
      case 'Enter':
        e.preventDefault();
        this.cueUnits();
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
    }
  }

  private readyUnits(): Unit[] {
    return this.state.units.filter((u) => u.owner === this.state.current && !u.acted);
  }

  private cycleUnits(): void {
    if (!this.isHumanTurn() || this.mode.kind === 'locked') return;
    const ready = this.readyUnits();
    if (!ready.length) {
      toast('All units have acted. Press E to end your turn.');
      return;
    }
    this.cycleIndex = (this.cycleIndex + 1) % ready.length;
    const u = ready[this.cycleIndex];
    this.renderer.focus(u);
    this.setMode({ kind: 'selected', unit: unitById(this.state, u.id)! });
  }

  private cueUnits(): void {
    const s = this.state;
    const set = new Set(this.readyUnits().map((u) => idx(s, u.x, u.y)));
    this.renderer.highlights.cue = set;
    setTimeout(() => {
      if (this.renderer.highlights.cue === set) this.renderer.highlights.cue = new Set();
    }, 2000);
  }
}
