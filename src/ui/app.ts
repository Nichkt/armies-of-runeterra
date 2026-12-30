import { createGame, type GameSetup, type PlayerSetup } from '../core/game';
import type { AiLevel, GameState, MapTheme, PlayableRegionId, RegionId } from '../core/types';
import { CAMPAIGN_BLURB, CAMPAIGN_TITLE, MISSIONS, type Mission, MISSION_BY_ID } from '../data/campaign';
import { MAPS, MAP_BY_ID, type MapDef } from '../data/maps';
import { RANDOM_THEMES, randomMap } from '../data/random-map';
import { PLAYABLE_REGIONS, REGIONS, MAJOR_RIVALS, PLAYER_COLORS } from '../data/regions';
import { TERRAIN } from '../data/terrain';
import { CHAMPIONS_BY_REGION, championsFor } from '../data/champions';
import { ABILITY_INFO, REGION_UNITS } from '../data/units';
import { mapPreview } from '../render/terrain';
import { unitIcon } from '../render/sprites';
import { button, clear, h, modal, toast } from './dom';
import { GameScreen } from './game-screen';
import { audio } from './audio';
import { storage } from './storage';
import { Coach, tutorialGame } from './tutorial';
import { HeroLineup, TitleBattle } from './title-scene';

const DISCLAIMER =
  "Armies of Runeterra is a non-commercial fan project. It isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, League of Legends and Runeterra are trademarks or registered trademarks of Riot Games, Inc. Gameplay is inspired by Jagex's FunOrb title Armies of Gielinor. All art is drawn procedurally in code.";

type Kind = 'human' | AiLevel | 'off';

interface SeatConfig {
  name: string;
  kind: Kind;
  regions: PlayableRegionId[];
  champion: string;
}

function randomChampion(regions: readonly PlayableRegionId[]): string {
  const pool = championsFor(regions);
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export class App {
  private root: HTMLElement;
  private game: GameScreen | null = null;
  private scene: { destroy(): void }[] = [];

  constructor(root: HTMLElement) {
    this.root = root;
    const st = storage.settings();
    audio.configure(st.sound, st.voice, st.voiceName);
    audio.music(st.music, st.musicVolume);
  }

  /** Corner toggle for the background music; shows the current track while it plays. */
  private musicToggle(): HTMLElement {
    const label = () => {
      const st = storage.settings();
      const t = audio.nowPlaying();
      return st.music ? `\u266a ${t ? `${t.title} \u00b7 ${t.artist}` : 'Music on'}` : '\u266a Music off';
    };
    const btn = button(label(), () => {
      const st = storage.settings();
      st.music = !st.music;
      storage.saveSettings(st);
      audio.music(st.music, st.musicVolume);
      btn.textContent = label();
    }, 'music-toggle', { 'data-testid': 'music-toggle', title: 'Background music: Riot Games Music, Sessions: Diana' });
    const timer = window.setInterval(() => {
      if (!btn.isConnected) window.clearInterval(timer);
      else btn.textContent = label();
    }, 1000);
    return btn;
  }

  private reset(): void {
    this.game?.destroy();
    this.game = null;
    this.scene.forEach((s) => s.destroy());
    this.scene = [];
    document.querySelectorAll('.overlay').forEach((o) => o.remove());
    clear(this.root);
  }

  // ------------------------------------------------------------------ title

  title(): void {
    this.reset();
    const auto = storage.loadAutosave();
    const slot = storage.loadSlot();
    const bg = h('canvas', { class: 'title-bg' }) as HTMLCanvasElement;
    const lineup = h('canvas', { class: 'title-lineup' }) as HTMLCanvasElement;
    const caption = h('div', { class: 'title-caption' });
    this.root.append(
      h(
        'div',
        { class: 'title-screen' },
        bg,
        h('div', { class: 'title-shade' }),
        h(
          'div',
          { class: 'title-front' },
          h(
            'div',
            { class: 'title-left' },
            h('h1', { class: 'logo' }, h('small', {}, 'Armies of'), h('span', {}, 'Runeterra')),
            h('div', { class: 'logo-rule' }, h('i', {})),
            h('p', { class: 'tagline' }, 'Command a nation, summon an army, march on the world.'),
            h(
              'div',
              { class: 'title-menu' },
              auto ? button(`Continue: ${auto.mapName}, round ${auto.round}`, () => this.play(auto), 'primary', { 'data-testid': 'continue' }) : null,
              button('Skirmish', () => this.skirmish(), auto ? '' : 'primary', { 'data-testid': 'skirmish' }),
              button('Campaign', () => this.campaign(), '', { 'data-testid': 'campaign' }),
              button(storage.settings().tutorialDone ? 'Tutorial' : 'Tutorial (new? start here)', () => this.tutorial(), '', { 'data-testid': 'tutorial' }),
              slot ? button(`Load saved game (${slot.mapName}, round ${slot.round})`, () => this.play(slot)) : null,
              button('Codex', () => this.codex(), '', { 'data-testid': 'codex' }),
              button('How to play', () => this.rules(), '', { 'data-testid': 'rules' }),
            ),
          ),
          lineup,
        ),
        caption,
        this.musicToggle(),
        h('p', { class: 'disclaimer' }, DISCLAIMER),
      ),
    );
    this.scene.push(new HeroLineup(lineup));
    try {
      this.scene.push(new TitleBattle(bg, (t) => (caption.textContent = t)));
    } catch {
      /* the backdrop is decorative */
    }
  }

  // ------------------------------------------------------------------ skirmish

  skirmish(): void {
    this.reset();
    let mapId = MAPS[0].id;
    let random: MapDef | null = null;
    let randomSeed = Math.floor(Math.random() * 1e6);
    let randomSize = 2;
    let fog = false;
    let jungle = true;
    let plants = true;
    let theme: MapTheme | '' = '';
    const currentMap = () => random ?? MAP_BY_ID[mapId];
    const rollRandom = () => {
      random = randomMap(randomSeed, randomSize);
      vpTarget = random.vpTarget;
      turnLimit = random.turnLimit;
      if (seats.filter((s) => s.kind !== 'off').length > random.maxPlayers) seats.forEach((s, i) => i >= random!.maxPlayers && (s.kind = 'off'));
    };
    const seats: SeatConfig[] = [];
    const shuffled = [...PLAYABLE_REGIONS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < 8; i++) {
      const regions = (i > 0 && Math.random() < 0.5 ? [0, 1] : [0]).map((j) => shuffled[(i * 2 + j) % shuffled.length]);
      seats.push({
        name: i === 0 ? 'Summoner' : `Bot ${i}`,
        kind: i === 0 ? 'human' : i === 1 ? 'normal' : 'off',
        regions,
        champion: i === 0 ? championsFor(regions)[0].id : randomChampion(regions),
      });
    }
    const fixChampion = (seat: SeatConfig) => {
      if (!championsFor(seat.regions).some((c) => c.id === seat.champion)) seat.champion = randomChampion(seat.regions);
    };
    let vpTarget = MAPS[0].vpTarget;
    let turnLimit = MAPS[0].turnLimit;

    const mapsEl = h('div', { class: 'map-grid' });
    const seatsEl = h('div', { class: 'seats' });
    const optsEl = h('div', { class: 'options' });

    const renderMaps = () => {
      clear(mapsEl);
      const randomPreview = random
        ? mapPreview(createGame({ mapId: random.id, map: random, seed: 1, players: Array.from({ length: random.maxPlayers }, (_, i) => ({ name: `P${i}`, kind: 'ai' as const, regions: ['demacia' as PlayableRegionId] })) }), 5)
        : h('div', { class: 'map-preview random-preview' }, '??');
      randomPreview.className = random ? 'map-preview' : 'map-preview random-preview';
      mapsEl.append(
        h(
          'button',
          {
            type: 'button',
            class: `map-card ${random ? 'selected' : ''}`,
            'data-map': 'random',
            onclick: () => {
              if (random) randomSeed = Math.floor(Math.random() * 1e6);
              rollRandom();
              renderMaps();
              renderSeats();
              renderOpts();
            },
          },
          randomPreview,
          h('b', {}, random ? random.name : 'Random map'),
          h('span', { class: 'muted' }, random ? `${random.maxPlayers} players · click again to reroll` : 'A fresh, mirrored battlefield in a random region.'),
        ),
      );
      for (const m of MAPS) {
        const preview = mapPreview(
          createGame({ mapId: m.id, seed: 1, players: Array.from({ length: m.maxPlayers }, (_, i) => ({ name: `P${i}`, kind: 'ai' as const, regions: ['demacia' as PlayableRegionId] })) }),
          5,
        );
        preview.className = 'map-preview';
        mapsEl.append(
          h(
            'button',
            {
              type: 'button',
              class: `map-card ${!random && m.id === mapId ? 'selected' : ''}`,
              'data-map': m.id,
              onclick: () => {
                mapId = m.id;
                random = null;
                vpTarget = m.vpTarget;
                turnLimit = m.turnLimit;
                const active = seats.filter((s) => s.kind !== 'off').length;
                if (active > m.maxPlayers) seats.forEach((s, i) => i >= m.maxPlayers && (s.kind = 'off'));
                renderMaps();
                renderSeats();
                renderOpts();
              },
            },
            preview,
            h('b', {}, m.name),
            h('span', { class: 'muted' }, `${m.maxPlayers} players · ${m.description}`),
          ),
        );
      }
    };

    const renderSeats = () => {
      clear(seatsEl);
      const map = currentMap();
      for (let i = 0; i < map.maxPlayers; i++) {
        const seat = seats[i];
        const kindSel = h(
          'select',
          {
            'data-testid': `seat-kind-${i}`,
            onchange: (e: Event) => {
              seat.kind = (e.target as HTMLSelectElement).value as Kind;
              renderSeats();
            },
          },
          (
            [
              ['human', 'Human'],
              ['easy', 'AI · Easy'],
              ['normal', 'AI · Normal'],
              ['hard', 'AI · Hard'],
              ...(i >= 2 ? [['off', 'Closed']] : []),
            ] as [Kind, string][]
          ).map(([v, l]) => h('option', { value: v, selected: seat.kind === v }, l)),
        );
        // One required region and an optional second; only single-region armies can reach the tier-11 finale.
        const regionSels = [0, 1].map((j) =>
          h(
            'select',
            {
              class: `region-select${j === 1 ? ' second' : ''}`,
              disabled: seat.kind === 'off',
              title: j === 1 ? 'Optional second region. Two-region armies cap mastery at 10 and cannot summon either final unit.' : 'Main region',
              onchange: (e: Event) => {
                const v = (e.target as HTMLSelectElement).value as PlayableRegionId | '';
                if (j === 0) {
                  seat.regions = [v as PlayableRegionId, ...seat.regions.slice(1).filter((r) => r !== v)];
                } else {
                  seat.regions = v && v !== seat.regions[0] ? [seat.regions[0], v] : [seat.regions[0]];
                }
                fixChampion(seat);
                renderSeats();
              },
            },
            j === 1 ? h('option', { value: '', selected: seat.regions.length < 2 }, '\u2014 none (unlocks tier 11) \u2014') : null,
            PLAYABLE_REGIONS.filter((pr) => j === 0 || pr !== seat.regions[0]).map((pr) => h('option', { value: pr, selected: pr === seat.regions[j] }, `${REGIONS[pr].glyph} ${REGIONS[pr].name}`)),
          ),
        );
        seatsEl.append(
          h(
            'div',
            { class: `seat ${seat.kind === 'off' ? 'off' : ''}` },
            h('span', { class: 'dot', style: `background:${PLAYER_COLORS[i]}` }),
            h('input', {
              value: seat.name,
              maxlength: 18,
              disabled: seat.kind === 'off',
              oninput: (e: Event) => (seat.name = (e.target as HTMLInputElement).value),
            }),
            kindSel,
            this.champButton(seat.champion, seat.kind === 'off', i, (id) => {
              seat.champion = id;
              renderSeats();
            }, seat.regions),
            h('span', { class: 'regions' }, regionSels, h('span', { class: 'plus-neutral', title: 'Everyone can also recruit jungle and epic monsters' }, '+ Jungle')),
            button('🎲', () => {
              const pool = [...PLAYABLE_REGIONS].sort(() => Math.random() - 0.5);
              seat.regions = pool.slice(0, Math.random() < 0.5 ? 1 : 2);
              fixChampion(seat);
              renderSeats();
            }, 'small', { title: 'Random regions', disabled: seat.kind === 'off' }),
          ),
        );
      }
      const rivals = MAJOR_RIVALS.map(([a, b]) => `${REGIONS[a].name} ↔ ${REGIONS[b].name}`).join(', ');
      seatsEl.append(h('p', { class: 'muted small' }, `Rivalries: ${rivals}. Raising mastery with one lowers your mastery with its rival. The Shadow Isles weaken every other mastery slightly.`));
    };

    const renderOpts = () => {
      clear(optsEl);
      if (random) {
        optsEl.append(
          h(
            'label',
            {},
            'Map size ',
            h(
              'select',
              {
                onchange: (e: Event) => {
                  randomSize = Number((e.target as HTMLSelectElement).value);
                  rollRandom();
                  renderMaps();
                  renderSeats();
                  renderOpts();
                },
              },
              h('option', { value: 2, selected: randomSize === 2 }, 'Duel (2)'),
              h('option', { value: 4, selected: randomSize === 4 }, 'Four-way (2-4)'),
            ),
          ),
        );
      }
      optsEl.append(
        h(
          'label',
          { title: 'Only tiles your units and buildings can see are shown. Forests act as brush that hides units inside.' },
          h('input', { type: 'checkbox', 'data-testid': 'opt-fog', checked: fog, onchange: (e: Event) => (fog = (e.target as HTMLInputElement).checked) }),
          ' Fog of war',
        ),
        h(
          'label',
          { title: 'Baron Nashor, the Drake, Rift Herald and small camps spawn on the map. Slay them for buffs and gold: the Drake gives gold and a stacking attack bonus, and Baron\u2019s Hand of Baron lasts the rest of the game.' },
          h('input', { type: 'checkbox', 'data-testid': 'opt-jungle', checked: jungle, onchange: (e: Event) => (jungle = (e.target as HTMLInputElement).checked) }),
          ' Jungle camps',
        ),
        h(
          'label',
          { title: 'Honeyfruit heals, Blast Cones hurt nearby enemies and Scryer\'s Blooms shield and reveal. Any unit can use one by ending its move on it.' },
          h('input', { type: 'checkbox', 'data-testid': 'opt-plants', checked: plants, onchange: (e: Event) => (plants = (e.target as HTMLInputElement).checked) }),
          ' Plants',
        ),
        h(
          'label',
          {},
          'Look ',
          h(
            'select',
            { 'data-testid': 'opt-theme', onchange: (e: Event) => (theme = (e.target as HTMLSelectElement).value as MapTheme | '') },
            h('option', { value: '', selected: theme === '' }, 'Map default'),
            ...RANDOM_THEMES.map((t) => h('option', { value: t, selected: theme === t }, REGIONS[t].name)),
          ),
        ),
        h('label', {}, 'VP target ', h('input', { type: 'number', min: 200, step: 100, value: vpTarget, oninput: (e: Event) => (vpTarget = Number((e.target as HTMLInputElement).value) || vpTarget) })),
        h('label', {}, 'Turn limit ', h('input', { type: 'number', min: 5, max: 200, value: turnLimit, oninput: (e: Event) => (turnLimit = Number((e.target as HTMLInputElement).value) || turnLimit) })),
      );
    };

    const start = () => {
      const map = currentMap();
      const active = seats.slice(0, map.maxPlayers).filter((s) => s.kind !== 'off');
      if (active.length < 2) return toast('At least two summoners are needed.');
      for (const s of active) if (s.regions.length < 1 || s.regions.length > 2 || new Set(s.regions).size !== s.regions.length) return toast(`${s.name} must pick one or two different regions.`);
      const players: PlayerSetup[] = active.map((s, i) => ({
        name: s.name.trim() || `Player ${i + 1}`,
        kind: s.kind === 'human' ? 'human' : 'ai',
        aiLevel: s.kind === 'human' ? undefined : (s.kind as AiLevel),
        regions: s.regions,
        champion: s.champion,
        color: PLAYER_COLORS[seats.indexOf(s)],
      }));
      this.play(createGame({ mapId: map.id, map, players, vpTarget, turnLimit, fog, jungle, plants, theme: theme || undefined }));
    };

    renderMaps();
    renderSeats();
    renderOpts();
    this.root.append(
      h(
        'div',
        { class: 'screen setup-screen' },
        h('div', { class: 'screen-head' }, button('← Back', () => this.title()), h('h1', {}, 'Skirmish')),
        h('h2', {}, 'Battlefield'),
        mapsEl,
        h('h2', {}, 'Summoners & Champion Select'),
        h('p', { class: 'muted small setup-help' }, 'Each summoner picks one or two regions to recruit from and locks in one champion from them. A single-region army can master its region all the way to the tier-11 finale; a two-region army has more variety but caps at mastery 10. Only champions can take Nexuses, Turrets and Inhibitors. Summoners take turns in order; later summoners start with +25 VP per earlier one.'),
        seatsEl,
        h('h2', {}, 'Rules'),
        optsEl,
        h('div', { class: 'row end' }, button('Enter the Rift', start, 'primary big', { 'data-testid': 'start' })),
      ),
    );
  }

  // ------------------------------------------------------------------ champ select

  private champButton(champId: string, disabled: boolean, seat: number, onPick: (id: string) => void, regions: PlayableRegionId[]): HTMLElement {
    const def = championsFor(regions).find((c) => c.id === champId) ?? championsFor(regions)[0];
    return h(
      'button',
      {
        type: 'button',
        class: 'champ-pick',
        disabled,
        title: 'Champion select',
        'data-testid': `champ-${seat}`,
        onclick: () => this.champSelect(regions, def.id, onPick),
      },
      h('img', { src: unitIcon(def, REGIONS[def.region].secondary, 40), width: 40, height: 40, alt: '' }),
      h('span', {}, h('b', {}, def.name), h('small', { class: 'muted' }, def.title ?? '')),
    );
  }

  private champSelect(regions: PlayableRegionId[], current: string, onPick: (id: string) => void): void {
    let picked = current;
    let close = () => {};
    const detail = h('div', { class: 'champ-detail' });
    const grid = h('div', { class: 'champ-grid' });
    const render = () => {
      clear(grid);
      clear(detail);
      for (const r of regions) {
        for (const c of CHAMPIONS_BY_REGION[r]) {
          grid.append(
            h(
              'button',
              {
                type: 'button',
                class: `champ-tile ${c.id === picked ? 'selected' : ''}`,
                style: `--c:${REGIONS[r].primary}`,
                'data-champ': c.id,
                onclick: () => {
                  picked = c.id;
                  render();
                },
              },
              h('img', { src: unitIcon(c, REGIONS[r].secondary, 72), width: 72, height: 72, alt: '' }),
              h('b', {}, c.name),
              h('small', {}, `${REGIONS[r].glyph} ${REGIONS[r].name}`),
            ),
          );
        }
      }
      const d = championsFor(regions).find((c) => c.id === picked)!;
      detail.append(
        h('h3', {}, d.name, ' ', h('small', { class: 'muted' }, d.title ?? '')),
        h('div', { class: 'stats' }, h('span', {}, `⚔ ${d.attack}`), h('span', {}, `⛨ ${d.defense}`), h('span', {}, `➶ ${d.move} ${d.moveType}`), h('span', {}, `◎ ${d.maxRange > 1 ? `${d.minRange}–${d.maxRange}` : 1}`)),
        h('div', { class: 'abilities' }, d.abilities.map((a) => h('span', { class: 'ability', title: ABILITY_INFO[a].text }, ABILITY_INFO[a].name))),
        d.ult ? h('p', { class: 'ult-line' }, h('b', {}, `R · ${d.ult.name}`), ` (cooldown ${d.ult.cooldown}) `, h('span', { class: 'muted' }, d.ult.text)) : '',
        h('p', { class: 'lore small' }, d.lore),
      );
    };
    render();
    close = modal(
      h(
        'div',
        { class: 'champ-select', 'data-testid': 'champ-select' },
        h('h2', {}, 'Choose your champion!'),
        grid,
        detail,
        h(
          'div',
          { class: 'row end' },
          button('Cancel', () => close()),
          button('Lock In', () => {
            onPick(picked);
            close();
          }, 'primary big', { 'data-testid': 'lock-in' }),
        ),
      ),
      { dismissable: true },
    );
  }

  // ------------------------------------------------------------------ play

  tutorial(): void {
    this.play(tutorialGame(), undefined, true);
  }

  play(state: GameState, mission?: Mission, tutorial = false): void {
    this.reset();
    const host = h('div', { class: 'game-host' });
    this.root.append(host);
    const coach = tutorial
      ? new Coach(this.root, () => {
          const st = storage.settings();
          st.tutorialDone = true;
          storage.saveSettings(st);
        })
      : null;
    this.game = new GameScreen(host, state, {
      onRefresh: coach ? (g) => coach.update(g) : undefined,
      objectiveText: mission?.objectiveText,
      onQuit: () => this.title(),
      showRules: () => this.rulesModal(),
      onGameOver: mission ? (s) => this.missionEnd(mission, s) : undefined,
    });
    (window as unknown as { aor: unknown }).aor = { game: this.game, app: this };
  }

  // ------------------------------------------------------------------ campaign

  campaign(): void {
    this.reset();
    const progress = storage.campaign();
    const list = h('div', { class: 'missions' });
    MISSIONS.forEach((m, i) => {
      const done = progress.completed.includes(m.id);
      const unlocked = i === 0 || progress.completed.includes(MISSIONS[i - 1].id) || done;
      const reg = REGIONS[m.region];
      list.append(
        h(
          'button',
          {
            type: 'button',
            class: `mission ${done ? 'done' : ''} ${unlocked ? '' : 'locked'}`,
            'data-mission': m.id,
            style: `--c:${reg.primary}`,
            onclick: () => (unlocked ? this.briefing(m) : toast('Complete the previous mission first.')),
          },
          h('span', { class: 'mission-num' }, String(i + 1)),
          h('span', { class: 'mission-body' }, h('b', {}, m.title), h('span', { class: 'muted' }, `${reg.glyph} ${reg.name} · ${m.objectiveText}`)),
          h('span', { class: 'mission-state' }, done ? '✔' : unlocked ? '▶' : '🔒'),
        ),
      );
    });
    this.root.append(
      h(
        'div',
        { class: 'screen campaign-screen' },
        h('div', { class: 'screen-head' }, button('← Back', () => this.title()), h('h1', {}, CAMPAIGN_TITLE)),
        h('p', { class: 'lore' }, CAMPAIGN_BLURB),
        list,
        h(
          'div',
          { class: 'row end' },
          button('Reset progress', () => {
            if (confirm('Reset all campaign progress?')) {
              storage.resetCampaign();
              this.campaign();
            }
          }, 'danger small'),
        ),
      ),
    );
  }

  private briefing(m: Mission): void {
    this.reset();
    const reg = REGIONS[m.region];
    const you = m.setup.players[0];
    const foes = m.setup.players.slice(1);
    const begin = () => {
      const setup: GameSetup = { ...m.setup, campaignMissionId: m.id };
      this.play(createGame(setup), m);
    };
    this.root.append(
      h(
        'div',
        { class: 'screen briefing', style: `--c:${reg.primary}` },
        h('div', { class: 'screen-head' }, button('← Campaign', () => this.campaign()), h('h1', {}, m.title)),
        h('div', { class: 'region-banner' }, h('span', { class: 'glyph' }, reg.glyph), h('div', {}, h('b', {}, reg.name), h('div', { class: 'muted' }, reg.motto))),
        m.intro.map((p) => h('p', { class: 'lore' }, p)),
        h('div', { class: 'objective-box' }, h('b', {}, 'Objective: '), m.objectiveText, m.setup.turnLimit ? h('span', { class: 'muted' }, ` (within ${m.setup.turnLimit} rounds)`) : null),
        h(
          'div',
          { class: 'forces' },
          h('div', {}, h('h3', {}, 'Your allegiances'), you.regions.map((r) => h('div', { style: `color:${REGIONS[r].primary}` }, `${REGIONS[r].glyph} ${REGIONS[r].name}`))),
          h(
            'div',
            {},
            h('h3', {}, 'Forces in the field'),
            foes.map((f, i) => h('div', {}, h('span', { class: 'dot', style: `background:${PLAYER_COLORS[i + 1]}` }), ` ${f.name}`, (f.team ?? i + 1) === 0 ? ' (ally)' : '')),
          ),
        ),
        h('div', { class: 'row end' }, button('Begin Mission', begin, 'primary big', { 'data-testid': 'begin-mission' })),
      ),
    );
  }

  private missionEnd(m: Mission, s: GameState): boolean {
    const won = s.winners.some((w) => s.players[w].team === 0);
    if (won) storage.completeMission(m.id);
    const idx = MISSIONS.indexOf(m);
    const next = MISSIONS[idx + 1];
    let close = () => {};
    const box = h(
      'div',
      { class: 'gameover', 'data-testid': 'gameover' },
      h('h2', {}, won ? 'Mission Complete' : 'Mission Failed'),
      h('p', { class: 'muted' }, s.winReason),
      won ? h('p', { class: 'lore' }, m.outro) : h('p', {}, 'Regroup and try again, Summoner.'),
      won && !next ? h('p', { class: 'lore' }, 'The World Rune shard is safe, and Runeterra endures. The Rune Wars Reborn are over. For now.') : null,
      h(
        'div',
        { class: 'row' },
        button('View battlefield', () => close()),
        won && next ? button('Next mission', () => this.briefing(MISSION_BY_ID[next.id]), 'primary') : null,
        !won ? button('Retry', () => this.briefing(m), 'primary') : null,
        button('Campaign', () => this.campaign()),
      ),
    );
    close = modal(box);
    return true;
  }

  // ------------------------------------------------------------------ codex

  codex(tab: RegionId | 'abilities' | 'terrain' = 'demacia'): void {
    this.reset();
    const tabs: [RegionId | 'abilities' | 'terrain', string][] = [
      ...PLAYABLE_REGIONS.map((r) => [r, `${REGIONS[r].glyph} ${REGIONS[r].name}`] as [RegionId, string]),
      ['neutral', `${REGIONS.neutral.glyph} The Jungle`],
      ['abilities', 'Abilities'],
      ['terrain', 'Terrain'],
    ];
    const body = h('div', { class: 'codex-body' });
    if (tab === 'abilities') {
      body.append(h('h2', {}, 'Abilities'));
      for (const info of Object.values(ABILITY_INFO)) body.append(h('div', { class: 'codex-row' }, h('b', {}, info.name), h('span', {}, info.text)));
    } else if (tab === 'terrain') {
      body.append(h('h2', {}, 'Terrain'));
      const table = h('table', { class: 'terrain-table' }, h('tr', {}, h('th', {}, 'Terrain'), h('th', {}, 'Cover'), h('th', {}, 'Foot'), h('th', {}, 'Mounted'), h('th', {}, 'Amphibious'), h('th', {}, 'Burrow'), h('th', {}, 'Flying'), h('th', {}, '')));
      const c = (n: number) => (n === Infinity ? '—' : String(n));
      for (const t of Object.values(TERRAIN)) {
        table.append(h('tr', {}, h('td', {}, h('b', {}, t.name)), h('td', {}, '★'.repeat(t.defense) || '–'), h('td', {}, c(t.cost.foot)), h('td', {}, c(t.cost.mounted)), h('td', {}, c(t.cost.amphibious)), h('td', {}, c(t.cost.burrow)), h('td', {}, c(t.cost.flying)), h('td', { class: 'muted' }, t.description)));
      }
      body.append(table, h('p', { class: 'muted' }, 'Structures give +1 cover. Flying units never benefit from cover.'));
    } else {
      const reg = REGIONS[tab];
      body.append(
        h('div', { class: 'region-banner', style: `--c:${reg.primary}` }, h('span', { class: 'glyph' }, reg.glyph), h('div', {}, h('h2', {}, reg.name), h('i', {}, reg.motto))),
        h('p', { class: 'lore' }, reg.lore),
      );
      const units = tab === 'neutral' ? REGION_UNITS.neutral : [...CHAMPIONS_BY_REGION[tab], ...REGION_UNITS[tab]];
      const grid = h('div', { class: 'codex-units' });
      for (const u of units) {
        grid.append(
          h(
            'div',
            { class: 'codex-unit' },
            h('img', { src: unitIcon(u, reg.secondary, 72), width: 72, height: 72, alt: '' }),
            h(
              'div',
              {},
              h('div', { class: 'unit-name' }, u.name, h('small', { class: 'muted' }, u.tier ? ` · tier ${u.tier}` : ` · ${u.title ?? 'champion'}`)),
              h('div', { class: 'stats' }, h('span', {}, `◆ ${u.cost}`), h('span', {}, `⚔ ${u.attack}`), h('span', {}, `⛨ ${u.defense}`), h('span', {}, `➶ ${u.move} ${u.moveType}`), h('span', {}, `◎ ${u.maxRange > 1 ? `${u.minRange}–${u.maxRange}` : 1}`)),
              u.abilities.length ? h('div', { class: 'abilities' }, u.abilities.map((a) => h('span', { class: 'ability', title: ABILITY_INFO[a].text }, ABILITY_INFO[a].name))) : null,
              u.ult ? h('div', { class: 'ult-line' }, h('b', {}, `R · ${u.ult.name}`), ` (cooldown ${u.ult.cooldown}) `, h('span', { class: 'muted' }, u.ult.text)) : null,
              h('p', { class: 'muted small' }, u.lore),
            ),
          ),
        );
      }
      body.append(grid);
      if (tab === 'neutral') body.append(h('p', { class: 'muted' }, 'Jungle and epic monsters can be recruited by any summoner. Each needs your highest mastery to reach its tier.'));
    }
    this.root.append(
      h(
        'div',
        { class: 'screen codex-screen' },
        h('div', { class: 'screen-head' }, button('← Back', () => this.title()), h('h1', {}, 'Codex')),
        h('div', { class: 'codex' }, h('nav', { class: 'codex-tabs' }, tabs.map(([id, label]) => button(label, () => this.codex(id), id === tab ? 'active' : ''))), body),
      ),
    );
  }

  // ------------------------------------------------------------------ rules

  private rulesContent(): HTMLElement {
    return h(
      'div',
      { class: 'rules' },
      h('h2', {}, 'How to Play'),
      h('p', {}, 'Armies of Runeterra is a turn-based strategy game for 2 to 8 summoners. Lock in a champion, take turrets, summon armies from the eleven nations of Runeterra, and destroy the enemy Nexus.'),
      h('h3', {}, 'Winning'),
      h('ul', {}, h('li', {}, 'Ace every rival: a summoner with no units and no Nexus is eliminated.'), h('li', {}, 'Reach the victory point (VP) target.'), h('li', {}, 'Or have the most VP when the turn limit is reached.')),
      h('h3', {}, 'Your turn'),
      h(
        'ol',
        {},
        h('li', {}, 'At the start of your turn you gain gold and VP from every structure you own: Nexus +20 gold / +50 VP, Turret +10 / +25, Inhibitor +15 / +75. Income is halved while an enemy unit stands on the structure.'),
        h('li', {}, 'Each unit may move and then act once: attack, mend, capture, cast an ultimate or wait. Click a unit, click a blue tile, then choose an action. Click a red enemy to move and attack in one go.'),
        h('li', {}, 'Summon new units on or next to a Nexus you own. Summoned units act next turn.'),
        h('li', {}, 'Press End Turn (E) when you are done. Use "Ready units" (Enter) to mark every unit that has not acted yet.'),
      ),
      h('h3', {}, 'Champions'),
      h('p', {}, 'Every summoner locks in one champion from their regions (two champions per region). Champions capture a Nexus, Turret or Inhibitor at once; regular units take three turns (start the capture, hold it through your next turn, and the structure is yours at the start of the turn after if the unit is still standing there). Complete a region\u2019s mastery ladder and that region\u2019s other champion joins your summon list as a second champion (one at a time). Each champion has an ultimate (R) with a cooldown in turns: strikes, executes, area blasts, piercing beams, multi-target volleys, quakes around the champion, or heals for nearby allies. Many also stun (the target loses its next turn and cannot counter-attack), shield the champion, drain health, or refund their cooldown on a kill. If your champion is slain, respawn them at a Nexus for 40 gold.'),
      h('h3', {}, 'Plants'),
      h('p', {}, 'Honeyfruit (heal 3 HP), Blast Cones (2 damage to adjacent enemies) and Scryer\u2019s Blooms (a shield and a burst of vision) grow on the map. Any unit, not just your champion, uses one by ending its move on it. Used plants grow back after 4 rounds.'),
      h('h3', {}, 'Mastery'),
      h('p', {}, 'You recruit from one or two regions plus the jungle. Mastery caps at 10 with two regions; only a single-region army can reach mastery 11 and summon its final unit. Each region starts at mastery 2, so you can summon its tier 1 and 2 units. Summon a unit of your current mastery tier to raise it, unlocking the next unit. Jungle and epic monsters need your best mastery to reach their tier. Rival regions (Demacia–Noxus, Ionia–Noxus, Piltover–Zaun, Shurima–Icathia) lose mastery when you favour their enemy, and favouring the Shadow Isles weakens all your other masteries a little.'),
      h('h3', {}, 'Combat'),
      h('p', {}, 'Every unit has 10 HP, except Baron Nashor, a 40 HP monster whose lair covers 2×2 tiles. Damage depends on attack, the defender’s defense and cover from terrain, and the attacker’s remaining HP. Wounded units hit softer. If the defender survives and the attacker is within its range, it strikes back. Hover an enemy while a unit is selected to see a forecast.'),
      h('h3', {}, 'Special terrain'),
      h('p', {}, 'Inhibitors are ancient Hexgates: they teleport your units between Inhibitors you own. Black Mist gives Shadow Isles units extra cover. Chem Sludge poisons any non-Zaunite ground unit that ends its turn there. Units heal 2 HP per turn on your own structures (back to fountain!).'),
      h('h3', {}, 'Controls'),
      h(
        'ul',
        {},
        h('li', {}, 'SPACE: select the next unit that hasn’t acted. ENTER: toggle Ready units markers.'),
        h('li', {}, 'E: end turn. S: summon. W: wait. C: capture. R: ultimate. Esc or right-click: cancel.'),
        h('li', {}, 'Arrow keys or drag: pan the map. Mouse wheel or +/-: zoom. F: fit map.'),
        h('li', {}, 'Hold the middle mouse button (or right-drag, or Shift+drag) and move left/right to turn the map, up/down to tilt it, all the way to top-down. The camera keeps the angle you leave it at. [ and ] turn 45°. Shift+wheel also tilts.'),
        h('li', {}, 'Touch: one finger pans, pinch zooms, twist two fingers to turn, and drag two fingers up or down to tilt, like Google Maps.'),
      ),
      h('p', { class: 'disclaimer' }, DISCLAIMER),
    );
  }

  rules(): void {
    this.reset();
    this.root.append(h('div', { class: 'screen rules-screen' }, h('div', { class: 'screen-head' }, button('← Back', () => this.title())), this.rulesContent()));
  }

  private rulesModal(): void {
    let close = () => {};
    close = modal(h('div', { class: 'rules-modal' }, this.rulesContent(), h('div', { class: 'row end' }, button('Close', () => close(), 'primary'))), { dismissable: true });
  }
}
