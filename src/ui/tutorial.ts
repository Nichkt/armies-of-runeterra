import { createGame } from '../core/game';
import { CHAMPIONS_BY_REGION } from '../data/champions';
import type { GameState } from '../core/types';
import { button, clear, h } from './dom';
import type { GameScreen } from './game-screen';

/** Scripted first match: Demacia (you) against an easy Noxian AI, coached step by step. */
export function tutorialGame(): GameState {
  return createGame({
    mapId: 'fields-of-valor',
    seed: 7,
    players: [
      { name: 'You', kind: 'human', regions: ['demacia'], champion: (CHAMPIONS_BY_REGION.demacia.find((c) => c.name === 'Garen') ?? CHAMPIONS_BY_REGION.demacia[0]).id },
      { name: 'Noxus', kind: 'ai', aiLevel: 'easy', regions: ['noxus'] },
    ],
    fog: false,
    jungle: false,
    vpTarget: 2000,
    turnLimit: 30,
  });
}

interface Step {
  title: string;
  text: string;
  /** Step completes when this becomes true. Steps without one wait for "Next". */
  done?(s: GameState, g: GameScreen): boolean;
  /** Allow moving on even if the goal isn't met (situational steps). */
  skippable?: boolean;
}

const ME = 0;
const mine = (s: GameState) => s.units.filter((u) => u.owner === ME);
const champId = (s: GameState) => s.players[ME].champion;

const STEPS: Step[] = [
  {
    title: 'Welcome, Summoner',
    text: 'This short tutorial walks you through a duel. Drag the board (or use the arrow keys) to look around, scroll to zoom, and hold the middle mouse button (or twist two fingers) to turn and tilt the view. The minimap in the corner jumps the camera when clicked.',
  },
  {
    title: 'Select your champion',
    text: 'Garen stands beside your Nexus. Click him to select him: blue tiles show where he can move, red ones what he can attack.',
    done: (_s, g) => g.modeKind === 'selected' || g.modeKind === 'moved',
  },
  {
    title: 'Move and give orders',
    text: 'Click a blue tile to plan a move (the path shows how much movement is left), then press Wait (W) or click the tile again. Made a mistake? Ctrl+Z undoes plain moves.',
    done: (s) => mine(s).some((u) => u.acted),
  },
  {
    title: 'Capture a turret',
    text: 'Turrets (white towers) pay +10 gold and +25 VP each turn, and once captured they fire on one enemy within 2 tiles at the start of your turn. Move any unit onto one and press Capture (C). It may take a turn or two to get there; press E to end your turn.',
    done: (s) => s.structures.some((st) => st.kind === 'village' && st.owner === ME),
    skippable: true,
  },
  {
    title: 'Summon an army',
    text: 'Open Summon (S) and recruit a unit onto a gold tile next to your Nexus. Recruiting a region\u2019s highest unlocked tier raises your mastery and unlocks stronger units.',
    done: (s) => mine(s).some((u) => u.defId !== champId(s)),
    skippable: true,
  },
  {
    title: 'End your turn',
    text: 'When every unit has orders, the End Turn button glows. Units still waiting are listed by "Ready units" (Enter) and Tab cycles through them. Press E to end the turn.',
    done: (s) => s.round > 1,
  },
  {
    title: 'Fight',
    text: 'Select a unit and hover an enemy: the forecast shows damage dealt and taken. Ranged units show their range after moving. Cover (forest, hills, structures) cuts the damage you take.',
    done: (s) => s.units.some((u) => u.owner !== ME && u.hp < 10) || s.log.some((l) => /slain|defeated|killed/i.test(l)),
    skippable: true,
  },
  {
    title: 'Itemise',
    text: 'Press B for the item shop. Items make your champion stronger and are bought while he stands at (or next to) your Nexus, or while he is dead and waiting to respawn.',
    done: (s) => (s.players[ME].items ?? []).length > 0,
    skippable: true,
  },
  {
    title: 'You\u2019re ready',
    text: 'Win by reaching the VP target or by destroying every enemy. Champions rank up from experience, and in skirmish you can turn on fog of war and jungle camps (Drake, Herald and Baron). Good luck on the Rift!',
  },
];

/** The coach panel shown over the board during the tutorial. */
export class Coach {
  private el: HTMLElement;
  private i = 0;
  private screen: GameScreen | null = null;

  constructor(
    host: HTMLElement,
    private onFinish: () => void,
  ) {
    this.el = h('div', { class: 'coach', 'data-testid': 'coach' });
    host.append(this.el);
    this.render();
  }

  update(g: GameScreen): void {
    this.screen = g;
    const s = g.gameState;
    let moved = false;
    while (this.i < STEPS.length - 1) {
      const d = STEPS[this.i].done;
      if (!d || !d(s, g)) break;
      this.i++;
      moved = true;
    }
    if (moved) this.render();
  }

  private advance(): void {
    if (this.i >= STEPS.length - 1) {
      this.el.remove();
      this.onFinish();
      return;
    }
    this.i++;
    this.render();
    if (this.screen) this.update(this.screen);
  }

  private render(): void {
    const st = STEPS[this.i];
    clear(this.el);
    const last = this.i === STEPS.length - 1;
    this.el.append(
      h('div', { class: 'coach-step' }, `Tutorial ${this.i + 1}/${STEPS.length}`),
      h('h3', {}, st.title),
      h('p', {}, st.text),
      h(
        'div',
        { class: 'row' },
        !st.done || last ? button(last ? 'Finish' : 'Next', () => this.advance(), 'primary small', { 'data-testid': 'coach-next' }) : null,
        st.done && st.skippable ? button('Skip step', () => this.advance(), 'small', { 'data-testid': 'coach-skip' }) : null,
        st.done && !st.skippable ? h('span', { class: 'muted small' }, 'Do this to continue\u2026') : null,
      ),
    );
  }
}
