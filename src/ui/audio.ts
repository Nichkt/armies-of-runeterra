/**
 * Sound effects (royalty-free Pixabay samples, with synthesized fallbacks), background music
 * (Riot Games Music "Sessions: Diana", creator-safe) and a speech-synthesis announcer.
 * All best-effort: browsers without audio support simply stay silent.
 */
export type Sfx =
  | 'step'
  | 'slash'
  | 'heavy'
  | 'arrow'
  | 'gun'
  | 'magic'
  | 'explode'
  | 'hit'
  | 'death'
  | 'capture'
  | 'summon'
  | 'ult'
  | 'ultImpact'
  | 'stun'
  | 'shield'
  | 'turret'
  | 'rank'
  | 'gold'
  | 'turn'
  | 'click'
  | 'heal'
  | 'poison'
  | 'demolish'
  | 'victory'
  | 'defeat';

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let soundOn = true;
let voiceOn = true;
let lastStep = 0;

const BASE = `${import.meta.env.BASE_URL}audio/`;
/** Effects that have a recorded sample; the rest (rapid UI ticks, footsteps) stay synthesized. */
const SAMPLED: Sfx[] = [
  'slash', 'heavy', 'arrow', 'gun', 'magic', 'explode', 'hit', 'death', 'capture', 'summon', 'ult', 'ultImpact',
  'stun', 'shield', 'turret', 'rank', 'gold', 'turn', 'heal', 'poison', 'demolish', 'victory', 'defeat',
];
/** Combat sounds get a little random pitch so repeated hits don't sound copy-pasted. */
const VARY = new Set<Sfx>(['slash', 'heavy', 'arrow', 'gun', 'magic', 'hit', 'death', 'turret', 'explode', 'gold']);
const GAIN: Partial<Record<Sfx, number>> = { victory: 0.8, defeat: 0.8, turn: 0.6, gold: 0.7, poison: 0.7, death: 0.8 };
const samples = new Map<Sfx, AudioBuffer>();
let samplesRequested = false;

function loadSamples(a: AudioContext): void {
  if (samplesRequested || typeof fetch !== 'function') return;
  samplesRequested = true;
  for (const name of SAMPLED) {
    fetch(`${BASE}${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => a.decodeAudioData(b))
      .then((buf) => samples.set(name, buf))
      .catch(() => undefined);
  }
}

function playSample(name: Sfx): boolean {
  const buf = samples.get(name);
  if (!buf || !ac || !master) return false;
  const src = ac.createBufferSource();
  src.buffer = buf;
  if (VARY.has(name)) src.playbackRate.value = 0.92 + Math.random() * 0.16;
  const g = ac.createGain();
  g.gain.value = GAIN[name] ?? 1;
  src.connect(g).connect(master);
  src.start();
  return true;
}

// ------------------------------------------------------------------ music

export const MUSIC_TRACKS = [
  { file: 'elysian', title: 'Elysian', artist: 'Laxcity' },
  { file: 'forest-lullaby', title: 'Forest Lullaby', artist: 'BID\u00d8' },
  { file: 'hyperions-tale', title: "Hyperion's Tale.", artist: 'chromonicci' },
  { file: 'polaris', title: 'Polaris.', artist: 'chromonicci' },
  { file: 'fragments', title: 'Fragments', artist: 'Idealism' },
  { file: 'space-birds', title: 'Space Birds', artist: 'Gemp' },
  { file: 'phases-of-my-life', title: 'Phases of my Life', artist: 'Sofasound' },
  { file: 'lunarize', title: 'Lunarize', artist: 'goosetaf' },
  { file: 'melt', title: 'Melt', artist: 'goosetaf' },
  { file: 'moonphaze', title: 'Moonphaze', artist: 'suteki' },
  { file: 'floral-cosmos', title: 'Floral Cosmos', artist: 'Gemp' },
  { file: 'knowhere', title: 'Knowhere', artist: 'Gill Chang' },
  { file: 'ever-fall', title: 'Ever Fall', artist: 'Toyko' },
  { file: 'last-time', title: 'Last Time', artist: 'Laxcity' },
  { file: 'macrocosm', title: 'Macrocosm', artist: 'Forhill' },
  { file: 'cosmos', title: 'Cosmos', artist: 'Dilip x Otxhello' },
  { file: 'high-tide', title: 'High Tide', artist: 'Kupla' },
  { file: 'space-immersion', title: 'Space Immersion', artist: 'BID\u00d8' },
  { file: 'moonlight', title: 'Moonlight', artist: 'Sofasound' },
  { file: 'solar-system', title: 'Solar System', artist: 'Engelwood' },
];
let musicOn = true;
let musicVol = 0.35;
let musicEl: HTMLAudioElement | null = null;
let order: number[] = [];
let unlocked = false;

function nextTrack(): void {
  if (!musicEl) return;
  if (!order.length) {
    order = MUSIC_TRACKS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  musicEl.src = `${BASE}music/${MUSIC_TRACKS[order.shift()!].file}.mp3`;
  void musicEl.play().catch(() => undefined);
}

function syncMusic(): void {
  if (typeof Audio === 'undefined') return;
  if (!musicOn || !unlocked) {
    musicEl?.pause();
    return;
  }
  if (!musicEl) {
    musicEl = new Audio();
    musicEl.preload = 'auto';
    musicEl.addEventListener('ended', nextTrack);
    musicEl.volume = musicVol;
    nextTrack();
    return;
  }
  musicEl.volume = musicVol;
  if (musicEl.paused) void musicEl.play().catch(() => undefined);
}

/** Browsers only allow audio after a user gesture: start music (and warm up effects) on the first one. */
function unlock(): void {
  if (unlocked) return;
  unlocked = true;
  ['pointerdown', 'keydown'].forEach((t) => window.removeEventListener(t, unlock, true));
  syncMusic();
  context();
}
if (typeof window !== 'undefined') ['pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, unlock, true));

function context(): AudioContext | null {
  if (!soundOn) return null;
  if (!ac) {
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.35;
      master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      loadSamples(ac);
    } catch {
      ac = null;
      return null;
    }
  }
  if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
  return ac;
}

function env(g: GainNode, t: number, peak: number, attack: number, dur: number): void {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, peak = 0.4, delay = 0): void {
  const a = context();
  if (!a || !master) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, peak, 0.01, dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, freq: number, q: number, peak = 0.5, type: BiquadFilterType = 'bandpass', delay = 0, sweep?: number): void {
  const a = context();
  if (!a || !master || !noiseBuf) return;
  const t = a.currentTime + delay;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
  f.Q.value = q;
  const g = a.createGain();
  env(g, t, peak, 0.005, dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

const RECIPES: Record<Sfx, () => void> = {
  step: () => noise(0.06, 300, 1.5, 0.12, 'lowpass'),
  slash: () => noise(0.16, 2500, 2, 0.4, 'bandpass', 0, 6000),
  heavy: () => {
    noise(0.22, 900, 1, 0.5, 'lowpass', 0, 200);
    tone('triangle', 120, 50, 0.2, 0.4);
  },
  arrow: () => noise(0.18, 4000, 6, 0.25, 'bandpass', 0, 1500),
  gun: () => {
    noise(0.12, 1800, 0.8, 0.6, 'lowpass', 0, 300);
    tone('square', 160, 60, 0.08, 0.2);
  },
  magic: () => {
    tone('sine', 500, 1400, 0.25, 0.25);
    tone('triangle', 750, 2100, 0.2, 0.12, 0.05);
  },
  explode: () => {
    noise(0.6, 600, 0.7, 0.8, 'lowpass', 0, 60);
    tone('sine', 90, 30, 0.5, 0.5);
  },
  hit: () => {
    noise(0.08, 1200, 1, 0.35, 'lowpass');
    tone('square', 180, 90, 0.07, 0.12);
  },
  death: () => {
    tone('sawtooth', 220, 55, 0.45, 0.18);
    noise(0.35, 500, 1, 0.25, 'lowpass', 0.05, 100);
  },
  capture: () => {
    tone('triangle', 523, 523, 0.15, 0.25);
    tone('triangle', 659, 659, 0.15, 0.25, 0.1);
    tone('triangle', 784, 784, 0.3, 0.25, 0.2);
  },
  summon: () => {
    tone('sine', 300, 900, 0.4, 0.25);
    noise(0.4, 3000, 3, 0.12, 'bandpass', 0, 8000);
  },
  ult: () => {
    tone('sawtooth', 70, 440, 0.7, 0.28);
    tone('sine', 140, 880, 0.8, 0.3, 0.05);
    tone('triangle', 55, 55, 0.9, 0.35);
    noise(0.9, 400, 0.8, 0.35, 'lowpass', 0.1, 5000);
  },
  ultImpact: () => {
    noise(1.1, 900, 0.6, 0.9, 'lowpass', 0, 40);
    tone('sine', 70, 25, 0.9, 0.7);
    tone('sawtooth', 180, 40, 0.5, 0.2, 0.02);
    noise(0.5, 4000, 1, 0.3, 'highpass', 0.05);
  },
  stun: () => {
    [1568, 1976, 2349].forEach((f, i) => tone('sine', f, f * 0.98, 0.18, 0.1, i * 0.07));
    tone('triangle', 300, 120, 0.25, 0.2);
  },
  shield: () => {
    tone('sine', 400, 900, 0.4, 0.2);
    tone('triangle', 800, 1600, 0.3, 0.1, 0.06);
    noise(0.3, 6000, 2, 0.08, 'bandpass');
  },
  turret: () => {
    tone('square', 1400, 300, 0.25, 0.15);
    noise(0.2, 5000, 4, 0.2, 'bandpass');
  },
  rank: () => {
    tone('triangle', 660, 660, 0.12, 0.25);
    tone('triangle', 880, 880, 0.12, 0.25, 0.1);
    tone('triangle', 1320, 1320, 0.25, 0.25, 0.2);
  },
  gold: () => {
    tone('square', 1320, 1320, 0.07, 0.12);
    tone('square', 1760, 1760, 0.18, 0.12, 0.07);
  },
  turn: () => tone('sine', 392, 392, 0.4, 0.2),
  click: () => tone('square', 900, 700, 0.04, 0.08),
  heal: () => tone('sine', 600, 1200, 0.35, 0.2),
  poison: () => noise(0.25, 800, 8, 0.25, 'bandpass', 0, 300),
  demolish: () => {
    RECIPES.explode();
    noise(0.9, 300, 0.6, 0.6, 'lowpass', 0.15, 40);
  },
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.5, 0.3, i * 0.15)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone('sawtooth', f, f * 0.98, 0.5, 0.15, i * 0.2)),
};

let preferredVoice = '';

/** Rank voices so neural/"Natural" ones win over the old robotic SAPI/eSpeak voices. */
function voiceScore(v: SpeechSynthesisVoice): number {
  const n = v.name.toLowerCase();
  let s = 0;
  if (/natural|neural|online|premium|enhanced|wavenet/.test(n)) s += 100;
  if (/^google/.test(n)) s += 60;
  if (/samantha|daniel|karen|moira|serena|arthur|alex/.test(n)) s += 40;
  if (/espeak|robot|zira|desktop/.test(n)) s -= 50;
  if (/en-(gb|us)/i.test(v.lang)) s += 10;
  if (/guy|ryan|christopher|eric|davis|andrew|brian|thomas|daniel|male/.test(n)) s += 5;
  if (!v.localService) s += 3;
  return s;
}

/** Turn a shouty banner ("TURRET DEMOLISHED!") into a sentence a voice reads with natural stress. */
function phrase(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim().toLowerCase();
  const out = t.replace(/(^|[.!?]\s+)([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());
  return /[.!?]$/.test(out) ? out : out + '.';
}

export const audio = {
  configure(sound: boolean, voice: boolean, voiceName = ''): void {
    soundOn = sound;
    voiceOn = voice;
    preferredVoice = voiceName;
    if (!voice) window.speechSynthesis?.cancel();
  },
  /** Background music on/off and volume (0-1). */
  music(on: boolean, volume = musicVol): void {
    musicOn = on;
    musicVol = Math.max(0, Math.min(1, volume));
    syncMusic();
  },
  /** The track playing right now, for a "now playing" credit. */
  nowPlaying(): (typeof MUSIC_TRACKS)[number] | null {
    if (!musicEl || musicEl.paused) return null;
    return MUSIC_TRACKS.find((t) => musicEl!.src.endsWith(`/${t.file}.mp3`)) ?? null;
  },
  /** English voices, most natural-sounding first. */
  voices(): SpeechSynthesisVoice[] {
    if (!('speechSynthesis' in window)) return [];
    return window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang.toLowerCase().startsWith('en'))
      .sort((a, b) => voiceScore(b) - voiceScore(a));
  },
  play(name: Sfx): void {
    if (!soundOn) return;
    if (name === 'step') {
      const now = performance.now();
      if (now - lastStep < 90) return;
      lastStep = now;
    }
    try {
      context();
      if (playSample(name)) return;
      RECIPES[name]();
    } catch {
      /* audio is best-effort */
    }
  },
  /** The announcer reads a banner aloud ("First blood!"). */
  say(text: string, force = false): void {
    if ((!voiceOn && !force) || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.pending) synth.cancel();
      const u = new SpeechSynthesisUtterance(phrase(text));
      // Natural pitch and pacing: heavy pitch-shifting is what made it sound robotic.
      u.rate = 0.98;
      u.pitch = 1;
      u.volume = 0.95;
      const list = audio.voices();
      const v = list.find((x) => x.name === preferredVoice) ?? list[0];
      if (v) {
        u.voice = v;
        u.lang = v.lang;
      }
      synth.speak(u);
    } catch {
      /* speech is best-effort */
    }
  },
};
