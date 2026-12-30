import { deserialize, serialize } from '../core/game';
import type { GameState } from '../core/types';

const AUTOSAVE = 'aor.save';
const SLOT = 'aor.slot';
const CAMPAIGN = 'aor.campaign';
const SETTINGS = 'aor.settings';

export interface Settings {
  animSpeed: number;
  confirmEndTurn: boolean;
  /** Civ-style: select the next unit needing orders after each action. */
  autoSelect: boolean;
  /** Board view turn in quarter turns (0-4, fractional = any angle). */
  rotation: number;
  /** Synthesized sound effects. */
  sound: boolean;
  /** Background music. */
  music: boolean;
  /** Music volume, 0-1. */
  musicVolume: number;
  /** Announcer voice (speech synthesis) for banners. */
  voice: boolean;
  /** Chosen announcer voice name ('' = best available). */
  voiceName: string;
  /** Ambient weather particles. */
  weather: boolean;
  /** Cosmetic day/night cycle. */
  dayNight: boolean;
  /** Camera follows AI moves. */
  followAI: boolean;
  /** Camera pitch: tile height / width (0.5 = classic isometric). */
  tilt: number;
  /** The tutorial has been offered/finished. */
  tutorialDone: boolean;
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage full or disabled: saving is best-effort */
  }
}

function loadState(key: string): GameState | null {
  const raw = read(key);
  if (!raw) return null;
  try {
    return deserialize(raw);
  } catch {
    return null;
  }
}

export const storage = {
  autosave(state: GameState): void {
    write(AUTOSAVE, state.status === 'playing' ? serialize(state) : null);
  },
  loadAutosave: () => loadState(AUTOSAVE),
  clearAutosave: () => write(AUTOSAVE, null),
  saveSlot(state: GameState): void {
    write(SLOT, serialize(state));
  },
  loadSlot: () => loadState(SLOT),
  campaign(): { completed: string[] } {
    try {
      const c = JSON.parse(read(CAMPAIGN) ?? '{}');
      return { completed: Array.isArray(c.completed) ? c.completed : [] };
    } catch {
      return { completed: [] };
    }
  },
  completeMission(id: string): void {
    const c = storage.campaign();
    if (!c.completed.includes(id)) c.completed.push(id);
    write(CAMPAIGN, JSON.stringify(c));
  },
  resetCampaign: () => write(CAMPAIGN, null),
  settings(): Settings {
    const d: Settings = { animSpeed: 1, confirmEndTurn: true, autoSelect: true, rotation: 0, tilt: 0.5, sound: true, music: true, musicVolume: 0.35, voice: true, voiceName: '', weather: true, dayNight: true, followAI: true, tutorialDone: false };
    try {
      return { ...d, ...JSON.parse(read(SETTINGS) ?? '{}') };
    } catch {
      return d;
    }
  },
  saveSettings: (s: Settings) => write(SETTINGS, JSON.stringify(s)),
};
