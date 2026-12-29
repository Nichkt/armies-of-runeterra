/**
 * Attack animations: every unit gets an attack look matched to its model's weapon
 * (a sword swings, a bow looses an arrow, a drake breathes, a ship fires its cannons...).
 * Effects are drawn in board space by the renderer.
 */
import type { UnitDef } from '../core/types';

export type AttackStyle =
  // melee
  | 'slash'
  | 'heavy'
  | 'thrust'
  | 'bash'
  | 'claw'
  | 'bite'
  | 'flurry'
  | 'smash'
  // ranged
  | 'arrow'
  | 'bolt'
  | 'dart'
  | 'bullet'
  | 'pistols'
  | 'shotgun'
  | 'cannon'
  | 'grenade'
  | 'bombs'
  | 'spit'
  | 'magic'
  | 'missiles'
  | 'beam'
  | 'breath'
  | 'throw'
  | 'boomerang'
  | 'hook'
  | 'wail'
  | 'mend';

export interface AttackLook {
  style: AttackStyle;
  color: string;
}

const MELEE = new Set<AttackStyle>(['slash', 'heavy', 'thrust', 'bash', 'claw', 'bite', 'flurry', 'smash']);
export const isMelee = (s: AttackStyle) => MELEE.has(s);

const W = '#f4f1e8';
const G = '#ffd76a';
const VOID = '#c44aff';
const MIST = '#3ddc97';
const HEX = '#4ad0ff';
const CHEM = '#9eff3a';
const ICE = '#9fe0ff';
const BLOOD = '#ff3a3a';
const SAND = '#ffd75a';

/** Hand-matched to each model in m3/looks.ts and m3/champions.ts, keyed by the id without its region prefix. */
const LOOKS: Record<string, [AttackStyle, string]> = {
  // champions
  teemo: ['dart', '#9be05a'],
  tristana: ['cannon', '#ffb347'],
  lulu: ['magic', '#e08aff'],
  'miss-fortune': ['pistols', G],
  gangplank: ['bullet', '#ff9a3a'],
  illaoi: ['smash', '#7ad85a'],
  garen: ['heavy', G],
  lux: ['beam', '#fff2a0'],
  'jarvan-iv': ['thrust', G],
  ashe: ['arrow', ICE],
  sejuani: ['smash', ICE],
  braum: ['bash', ICE],
  kaisa: ['missiles', VOID],
  malzahar: ['beam', '#a04aff'],
  chogath: ['bite', VOID],
  yasuo: ['slash', '#cfeeff'],
  ahri: ['magic', '#ff7ae0'],
  irelia: ['flurry', '#ffb0d0'],
  darius: ['heavy', '#e23a3a'],
  katarina: ['flurry', BLOOD],
  swain: ['magic', '#e23a3a'],
  caitlyn: ['bullet', '#ffe28a'],
  jayce: ['magic', '#6ad0ff'],
  vi: ['bash', '#ff7ab0'],
  thresh: ['hook', MIST],
  hecarim: ['thrust', MIST],
  kalista: ['throw', MIST],
  azir: ['magic', SAND],
  nasus: ['heavy', '#c070ff'],
  sivir: ['boomerang', G],
  jinx: ['cannon', '#ff7ae0'],
  ekko: ['bash', '#3ddcd0'],
  singed: ['breath', CHEM],
  // jungle
  raptor: ['claw', '#ffd0a0'],
  'murk-wolf': ['bite', W],
  'scuttle-crab': ['claw', W],
  krug: ['smash', W],
  gromp: ['spit', CHEM],
  'rift-herald': ['smash', VOID],
  'elemental-drake': ['breath', '#ff7a2a'],
  'baron-nashor': ['spit', VOID],
  // bandle city
  'yordle-scout': ['slash', W],
  'bandle-gunner': ['bullet', G],
  'poro-rider': ['thrust', W],
  'megling-tinkerer': ['bash', W],
  'glider-squadron': ['bombs', '#ffb347'],
  'yordle-hexer': ['magic', '#ff7ae0'],
  'fae-trickster': ['magic', '#ffb0ff'],
  'bombardier-balloon': ['bombs', '#ffb347'],
  'primal-yordle': ['smash', W],
  'hextech-mech-yordle': ['bash', HEX],
  'bandlewood-spirit': ['magic', '#9eff9a'],
  // bilgewater
  deckhand: ['slash', W],
  harpoonist: ['throw', W],
  gunslinger: ['pistols', G],
  'powder-monkey': ['grenade', '#ffb347'],
  'buhru-shaman': ['magic', '#3ad0c0'],
  'bounty-hunter': ['slash', W],
  'serpent-hunter': ['thrust', W],
  'jaull-fish-rider': ['thrust', W],
  'cannon-barge': ['cannon', '#ffb347'],
  'dread-corsair': ['cannon', '#ffb347'],
  'sea-serpent': ['bite', '#7ad0ff'],
  // demacia
  militia: ['thrust', W],
  ranger: ['arrow', W],
  'dauntless-vanguard': ['slash', W],
  mageseeker: ['slash', '#9fd8ff'],
  'silverwing-diver': ['claw', W],
  'petricite-warden': ['smash', W],
  'lightshield-lancer': ['thrust', G],
  'cavalry-knight': ['slash', W],
  battlesmith: ['bash', G],
  'silverwing-raptor': ['thrust', G],
  'sentinel-colossus': ['smash', G],
  // freljord
  'avarosan-trapper': ['arrow', ICE],
  'winters-claw-raider': ['heavy', W],
  drakehound: ['bite', W],
  frostcaller: ['magic', '#8fe0ff'],
  'iceborn-legion': ['thrust', ICE],
  'troll-brute': ['smash', W],
  'elnuk-rider': ['thrust', W],
  'ursine-warrior': ['claw', '#9fd8ff'],
  yeti: ['smash', ICE],
  'ice-golem': ['smash', '#8fe0ff'],
  'frost-drake': ['breath', ICE],
  // icathia
  'icathian-rebel': ['thrust', W],
  voidling: ['bite', VOID],
  'void-grub': ['bite', VOID],
  'kohari-mage': ['magic', VOID],
  'xersai-burrower': ['bite', VOID],
  riftwalker: ['missiles', VOID],
  'void-hunter': ['claw', VOID],
  'unspeakable-spawn': ['spit', '#a04aff'],
  'icathian-siege-priest': ['beam', SAND],
  'void-herald': ['beam', VOID],
  'xersai-queen': ['bite', VOID],
  // ionia
  'kinkou-initiate': ['flurry', W],
  'navori-brawler': ['bash', '#ffb0c0'],
  'ionian-archer': ['arrow', '#7af0d0'],
  'spirit-fox': ['claw', '#ff9ae8'],
  'shadow-order-assassin': ['claw', BLOOD],
  'placidium-monk': ['bash', SAND],
  'wuju-master': ['slash', CHEM],
  'lotus-mage': ['magic', '#ff9ae8'],
  'spirit-walker': ['magic', '#9fd8ff'],
  'vastayan-chimera': ['bite', W],
  'spirit-dragon': ['breath', '#8fd8e8'],
  // noxus
  legionnaire: ['slash', W],
  'trifarian-archer': ['bolt', W],
  'reckless-trifarian': ['heavy', BLOOD],
  'crimson-disciple': ['magic', BLOOD],
  'noxian-drakehound': ['bite', W],
  'black-rose-mage': ['magic', '#a04aff'],
  'basilisk-rider': ['thrust', W],
  'minotaur-reaver': ['smash', BLOOD],
  'siege-ballista': ['bolt', W],
  'crimson-hemomancer': ['magic', '#ff2a2a'],
  'darkin-herald': ['heavy', '#e23a3a'],
  // piltover
  enforcer: ['bash', W],
  'clockwork-sentry': ['bullet', HEX],
  'sheriffs-marksman': ['bullet', HEX],
  'hextech-gunner': ['cannon', HEX],
  'hex-drone': ['beam', HEX],
  'academy-arcanist': ['magic', HEX],
  engineer: ['bash', W],
  'hextech-walker': ['cannon', HEX],
  airship: ['bombs', '#ffb347'],
  'hextech-golem': ['smash', HEX],
  'hexcore-titan': ['beam', HEX],
  // shadow isles
  mistwalker: ['slash', MIST],
  skeleton: ['slash', W],
  ghoul: ['claw', MIST],
  shade: ['claw', MIST],
  'mist-banshee': ['wail', MIST],
  'spectral-rider': ['thrust', MIST],
  'harrowing-revenant': ['heavy', MIST],
  'dread-knight': ['heavy', MIST],
  chainwarden: ['hook', MIST],
  'vile-feaster': ['bite', MIST],
  'ruined-wraith': ['heavy', MIST],
  // shurima
  'desert-skirmisher': ['thrust', W],
  'sand-soldier': ['thrust', SAND],
  'baccai-mystic': ['magic', SAND],
  'sun-disc-priest': ['beam', SAND],
  'ruin-runner': ['slash', W],
  'emperors-guard': ['thrust', SAND],
  brackern: ['claw', '#c8a0ff'],
  'sand-wraith': ['claw', '#e8c070'],
  'baccai-shaman': ['magic', '#3ad0c0'],
  'sun-colossus': ['smash', SAND],
  'ascended-warrior': ['heavy', SAND],
  // zaun
  chempunk: ['bash', W],
  'shimmer-addict': ['claw', '#d080ff'],
  grenadier: ['grenade', CHEM],
  'augmented-brawler': ['bash', CHEM],
  gearwright: ['bash', W],
  'firelight-glider': ['slash', '#ffaa3c'],
  'chem-baron-enforcer': ['shotgun', '#ffb347'],
  'mutated-beast': ['bite', CHEM],
  'chemtech-tank': ['breath', CHEM],
  'sump-leviathan': ['spit', CHEM],
  'chemtech-juggernaut': ['smash', CHEM],
};

function bareId(def: UnitDef): string {
  return def.id.startsWith(`${def.region}-`) ? def.id.slice(def.region.length + 1) : def.id;
}

/** How a unit attacks: the style fits its model's weapon. */
export function attackLook(def: UnitDef): AttackLook {
  const hit = LOOKS[bareId(def)];
  if (hit) return { style: hit[0], color: hit[1] };
  const magic = def.abilities.includes('magic');
  if (def.maxRange > 1) return { style: magic ? 'magic' : def.abilities.includes('siege') ? 'cannon' : 'arrow', color: magic ? '#c8a0ff' : W };
  if (magic) return { style: 'magic', color: '#c8a0ff' };
  switch (def.shape) {
    case 'beast':
    case 'bug':
    case 'serpent':
      return { style: 'bite', color: W };
    case 'bird':
    case 'crab':
      return { style: 'claw', color: W };
    case 'golem':
    case 'colossus':
    case 'blob':
      return { style: 'smash', color: W };
    case 'dragon':
      return { style: 'breath', color: '#ff7a2a' };
    case 'ship':
    case 'cannon':
      return { style: 'cannon', color: '#ffb347' };
    case 'rider':
      return { style: 'thrust', color: W };
    default:
      return { style: 'slash', color: W };
  }
}

/** Height (board px above the tile centre) of a unit's weapon or chest. */
export function bodyHeight(def: UnitDef): number {
  let h = 24;
  if (def.shape === 'yordle') h = 16;
  else if (def.archetype === 'titan' || ['colossus', 'dragon', 'serpent', 'ship', 'golem'].includes(def.shape)) h = 40;
  else if (def.shape === 'machine' || def.shape === 'rider') h = 30;
  if (def.abilities.includes('flying')) h += 12;
  return h;
}

/** Bigger projectiles and impacts for siege engines and titans. */
export function fxScale(def: UnitDef): number {
  return def.archetype === 'titan' || def.archetype === 'siege' ? 1.5 : def.archetype === 'monster' || def.archetype === 'commander' ? 1.2 : 1;
}

// ---------------------------------------------------------------------------- effects

export interface P {
  x: number;
  y: number;
}

export interface Fx {
  start: number;
  dur: number;
  /** Drawn under the units (ground shockwaves). */
  ground?: boolean;
  draw: (ctx: CanvasRenderingContext2D, p: number) => void;
}

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp01(a)})`;
}

function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1): void {
  if (r <= 0 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba('#ffffff', a));
  g.addColorStop(0.35, rgba(color, a * 0.9));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Point along a (possibly arcing) flight path. */
function along(a: P, b: P, p: number, arc: number): P {
  return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p - arc * 4 * p * (1 - p) };
}

/** Deterministic pseudo-random in [0, 1). */
function rnd(seed: number, i: number): number {
  const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Pixels per millisecond for each projectile. */
const SPEED: Partial<Record<AttackStyle, number>> = {
  bullet: 1.6,
  pistols: 1.5,
  shotgun: 1.4,
  bolt: 1.1,
  dart: 0.9,
  arrow: 0.75,
  throw: 0.8,
  hook: 0.8,
  boomerang: 0.65,
  magic: 0.55,
  missiles: 0.5,
  mend: 0.5,
  cannon: 0.5,
  spit: 0.5,
  grenade: 0.42,
  wail: 0.45,
};

/** Flight / channel time in ms (before the speed setting) for a ranged style. */
export function travelTime(style: AttackStyle, a: P, b: P): number {
  if (style === 'beam') return 230;
  if (style === 'breath') return 340;
  if (style === 'bombs') return 420;
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return Math.max(130, d / (SPEED[style] ?? 0.7));
}

/** The projectile, beam or breath travelling from a to b. */
export function projectileFx(style: AttackStyle, a: P, b: P, color: string, scale: number, seed: number): (ctx: CanvasRenderingContext2D, p: number) => void {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / d;
  const uy = (b.y - a.y) / d;
  const nx = -uy;
  const ny = ux;
  const s = scale;
  const tracer = (ctx: CanvasRenderingContext2D, p: number, ox: number, oy: number, len: number, width: number) => {
    if (p < 0 || p > 1) return;
    const head = along(a, b, p, 0);
    const tail = along(a, b, Math.max(0, p - len / d), 0);
    const g = ctx.createLinearGradient(tail.x + ox, tail.y + oy, head.x + ox, head.y + oy);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(1, rgba(color, 1));
    ctx.strokeStyle = g;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tail.x + ox, tail.y + oy);
    ctx.lineTo(head.x + ox, head.y + oy);
    ctx.stroke();
    glowDot(ctx, head.x + ox, head.y + oy, 3.5 * s, color);
  };
  const muzzle = (ctx: CanvasRenderingContext2D, p: number) => {
    if (p > 0.3) return;
    const f = 1 - p / 0.3;
    glowDot(ctx, a.x + ux * 6, a.y + uy * 6, 12 * s * f, '#ffcf5a', f);
  };
  const orientedLine = (ctx: CanvasRenderingContext2D, p: number, arc: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    const q = along(a, b, p, arc);
    const q2 = along(a, b, Math.min(1, p + 0.02), arc);
    const ang = Math.atan2(q2.y - q.y, q2.x - q.x) || Math.atan2(uy, ux);
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(ang);
    ctx.scale(s, s);
    draw(ctx);
    ctx.restore();
  };
  switch (style) {
    case 'arrow':
    case 'bolt':
    case 'dart':
    case 'throw': {
      const arc = style === 'arrow' ? d * 0.22 : style === 'throw' ? d * 0.12 : d * 0.04;
      return (ctx, p) =>
        orientedLine(ctx, p, arc, (c) => {
          const L = style === 'throw' ? 24 : style === 'bolt' ? 13 : style === 'dart' ? 8 : 16;
          const shaft = style === 'dart' ? color : style === 'throw' ? '#8a6a44' : '#d8c8a0';
          c.strokeStyle = 'rgba(0,0,0,0.6)';
          c.lineWidth = style === 'bolt' ? 4 : 3;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(-L, 0);
          c.lineTo(0, 0);
          c.stroke();
          c.strokeStyle = shaft;
          c.lineWidth = style === 'bolt' ? 2.4 : 1.6;
          c.beginPath();
          c.moveTo(-L, 0);
          c.lineTo(0, 0);
          c.stroke();
          c.fillStyle = style === 'dart' ? color : '#e8ecf0';
          c.beginPath();
          c.moveTo(4, 0);
          c.lineTo(-2, -2.6);
          c.lineTo(-2, 2.6);
          c.closePath();
          c.fill();
          if (style === 'arrow' || style === 'bolt') {
            c.fillStyle = color;
            c.fillRect(-L, -2.2, 4, 1.6);
            c.fillRect(-L, 0.6, 4, 1.6);
          }
          if (style === 'throw') glowDot(c, 0, 0, 6, color, 0.7);
        });
    }
    case 'bullet':
      return (ctx, p) => {
        muzzle(ctx, p);
        tracer(ctx, p, 0, 0, 40, 2.4 * s);
      };
    case 'pistols':
      return (ctx, p) => {
        muzzle(ctx, p);
        tracer(ctx, p * 1.35, nx * 4, ny * 4, 34, 2.2);
        tracer(ctx, p * 1.35 - 0.35, -nx * 4, -ny * 4, 34, 2.2);
      };
    case 'shotgun':
      return (ctx, p) => {
        muzzle(ctx, p);
        for (let i = -2; i <= 2; i++) tracer(ctx, p, nx * i * 7 * p, ny * i * 7 * p, 22, 1.8);
      };
    case 'cannon':
    case 'grenade':
    case 'spit': {
      const arc = style === 'cannon' ? d * 0.3 : style === 'grenade' ? d * 0.5 + 20 : d * 0.3;
      return (ctx, p) => {
        if (style === 'cannon') muzzle(ctx, p);
        for (let k = 1; k <= 5; k++) {
          const tp = p - k * 0.05;
          if (tp <= 0) break;
          const q = along(a, b, tp, arc);
          ctx.fillStyle = style === 'spit' ? rgba(color, 0.5 - k * 0.08) : `rgba(200,200,200,${0.4 - k * 0.07})`;
          ctx.beginPath();
          ctx.arc(q.x, q.y, (style === 'spit' ? 3 : 2.5 + k * 0.8) * s, 0, TAU);
          ctx.fill();
        }
        const q = along(a, b, p, arc);
        if (style === 'spit') {
          glowDot(ctx, q.x, q.y, 9 * s, color, 0.8);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(q.x, q.y, 4.2 * s, 0, TAU);
          ctx.fill();
          return;
        }
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(p * 14);
        ctx.fillStyle = style === 'grenade' ? '#3a3a2e' : '#26262a';
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, (style === 'grenade' ? 4 : 4.8) * s, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(-1.4 * s, -1.4 * s, 1.4 * s, 0, TAU);
        ctx.fill();
        if (style === 'grenade') {
          ctx.fillStyle = color;
          ctx.fillRect(-1.5 * s, -6.5 * s, 3 * s, 2.5 * s);
          glowDot(ctx, 0, -7.5 * s, 4, '#ffcf5a', 0.6 + 0.4 * Math.sin(p * 60));
        }
        ctx.restore();
      };
    }
    case 'bombs':
      return (ctx, p) => {
        for (let i = 0; i < 3; i++) {
          const tp = clamp01((p - i * 0.15) / 0.7);
          if (tp <= 0 || tp >= 1) continue;
          const x = b.x + (i - 1) * 11;
          const y = b.y - 150 + 150 * tp * tp;
          ctx.fillStyle = '#26262a';
          ctx.beginPath();
          ctx.ellipse(x, y, 3.6 * s, 5 * s, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = color;
          ctx.fillRect(x - 2.5 * s, y - 7 * s, 5 * s, 2 * s);
        }
      };
    case 'magic':
    case 'mend':
      return (ctx, p) => {
        for (let k = 6; k >= 0; k--) {
          const tp = p - k * 0.035;
          if (tp <= 0) continue;
          const q = along(a, b, tp, d * 0.08);
          const w = Math.sin(tp * TAU * 1.5) * 4;
          glowDot(ctx, q.x + nx * w, q.y + ny * w, (10 - k * 1.1) * s, color, 1 - k * 0.13);
        }
        if (style === 'mend') {
          const q = along(a, b, p, d * 0.08);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(q.x - 1, q.y - 4, 2, 8);
          ctx.fillRect(q.x - 4, q.y - 1, 8, 2);
        }
      };
    case 'missiles':
      return (ctx, p) => {
        for (let i = 0; i < 5; i++) {
          const tp = clamp01((p - i * 0.08) / 0.68);
          if (tp <= 0 || tp >= 1) continue;
          const bend = Math.sin(tp * Math.PI) * (i - 2) * 14;
          const q = along(a, b, tp, 10);
          glowDot(ctx, q.x + nx * bend, q.y + ny * bend, 7 * s, color);
        }
      };
    case 'beam':
      return (ctx, p) => {
        const w = Math.sin(p * Math.PI) * 9 * s;
        ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(color, 0.35);
        ctx.lineWidth = w * 2.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.strokeStyle = rgba(color, 0.95);
        ctx.lineWidth = w;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = w * 0.35;
        ctx.stroke();
        glowDot(ctx, a.x, a.y, 12 * s * Math.sin(p * Math.PI), color);
        glowDot(ctx, b.x, b.y, 16 * s * Math.sin(p * Math.PI), color);
      };
    case 'breath':
      return (ctx, p) => {
        for (let i = 0; i < 28; i++) {
          const tp = p * 1.7 - i / 28;
          if (tp <= 0 || tp >= 1) continue;
          const spread = (rnd(seed, i) - 0.5) * 26 * tp * s;
          const q = along(a, b, tp, 0);
          glowDot(ctx, q.x + nx * spread, q.y + ny * spread, (4 + 9 * tp) * s, color, 0.85 * (1 - tp * 0.6));
        }
      };
    case 'boomerang':
      return (ctx, p) => {
        const q = along(a, b, p, d * 0.06);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.scale(s, s * 0.6);
        ctx.rotate(p * 30);
        ctx.fillStyle = color;
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          ctx.rotate(TAU / 3);
          ctx.beginPath();
          ctx.moveTo(0, -2);
          ctx.quadraticCurveTo(10, -4, 13, 2);
          ctx.quadraticCurveTo(7, 0, 0, 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        glowDot(ctx, q.x, q.y, 6, color, 0.5);
      };
    case 'hook':
      return (ctx, p) => {
        const q = along(a, b, p, 0);
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(30,40,36,0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
        ctx.strokeStyle = rgba(color, 0.9);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(Math.atan2(uy, ux));
        ctx.strokeStyle = '#c8d0cc';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(-3, 0, 6, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.restore();
        glowDot(ctx, q.x, q.y, 9, color, 0.6);
        glowDot(ctx, a.x, a.y, 8, color, 0.5);
      };
    case 'wail':
      return (ctx, p) => {
        for (let i = 0; i < 3; i++) {
          const tp = clamp01((p - i * 0.15) / 0.7);
          if (tp <= 0 || tp >= 1) continue;
          const q = along(a, b, tp, 0);
          ctx.strokeStyle = rgba(color, 0.9 * (1 - tp * 0.5));
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(q.x, q.y, 6 + 10 * tp, (6 + 10 * tp) * 0.8, Math.atan2(uy, ux), -1.1, 1.1);
          ctx.stroke();
        }
      };
    default:
      return () => undefined;
  }
}

export type ImpactKind = 'slash' | 'heavy' | 'thrust' | 'bash' | 'claw' | 'bite' | 'flurry' | 'smash' | 'pierce' | 'spark' | 'explode' | 'splat' | 'burst' | 'mend';

/** What the hit looks like at the target for each attack style. */
export function impactFor(style: AttackStyle): ImpactKind {
  switch (style) {
    case 'slash':
    case 'heavy':
    case 'thrust':
    case 'bash':
    case 'claw':
    case 'bite':
    case 'flurry':
    case 'smash':
    case 'mend':
      return style;
    case 'arrow':
    case 'bolt':
    case 'dart':
    case 'throw':
    case 'boomerang':
    case 'hook':
      return 'pierce';
    case 'bullet':
    case 'pistols':
    case 'shotgun':
      return 'spark';
    case 'cannon':
    case 'grenade':
    case 'bombs':
      return 'explode';
    case 'spit':
      return 'splat';
    default:
      return 'burst';
  }
}

export const IMPACT_MS: Record<ImpactKind, number> = {
  slash: 300,
  heavy: 420,
  thrust: 280,
  bash: 360,
  claw: 340,
  bite: 360,
  flurry: 420,
  smash: 520,
  pierce: 260,
  spark: 240,
  explode: 520,
  splat: 420,
  burst: 380,
  mend: 600,
};

/** Screen-shake strength for heavy hits. */
export const IMPACT_SHAKE: Partial<Record<ImpactKind, number>> = { heavy: 3, smash: 5, explode: 4, bash: 1.5 };

/**
 * The hit effect centred on the target's body at b; `ground` is the target's tile centre.
 * `dir` is +1 when the attacker is to the left of the target on screen.
 */
export function impactFx(kind: ImpactKind, b: P, ground: P, color: string, dir: number, scale: number, seed: number): Fx['draw'] {
  const s = scale;
  const crescent = (ctx: CanvasRenderingContext2D, p: number, R: number, from: number, sweep: number, rot: number) => {
    const end = from + sweep * Math.min(1, p * 2.4);
    const a = 1 - clamp01((p - 0.35) / 0.65);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(dir, 1);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.arc(0, 0, R, from, end);
    ctx.arc(R * 0.22, R * 0.12, R * 0.8, end, from, true);
    ctx.closePath();
    ctx.fillStyle = rgba(color, 0.75 * a);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, R, from, end);
    ctx.stroke();
    ctx.restore();
  };
  const sparks = (ctx: CanvasRenderingContext2D, p: number, n: number, len: number, col: string) => {
    const a = 1 - p;
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + rnd(seed, i) * 0.6;
      const r0 = len * 0.3 * easeOut(p) * s;
      const r1 = len * easeOut(p) * s;
      ctx.moveTo(b.x + Math.cos(ang) * r0, b.y + Math.sin(ang) * r0);
      ctx.lineTo(b.x + Math.cos(ang) * r1, b.y + Math.sin(ang) * r1);
    }
    ctx.stroke();
  };
  const ring = (ctx: CanvasRenderingContext2D, p: number, r: number, col: string, w: number) => {
    ctx.strokeStyle = rgba(col, 1 - p);
    ctx.lineWidth = w * (1 - p * 0.6);
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, r * easeOut(p) * s, r * 0.5 * easeOut(p) * s, 0, 0, TAU);
    ctx.stroke();
  };
  const dust = (ctx: CanvasRenderingContext2D, p: number, n: number, r: number) => {
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU;
      const rr = r * easeOut(p) * s;
      ctx.fillStyle = `rgba(150,130,100,${0.45 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(ground.x + Math.cos(ang) * rr, ground.y + Math.sin(ang) * rr * 0.5 - p * 8, (3 + 5 * p) * s, 0, TAU);
      ctx.fill();
    }
  };
  switch (kind) {
    case 'slash':
      return (ctx, p) => crescent(ctx, p, 20 * s, -2.6, 2.9, 0);
    case 'heavy':
      return (ctx, p) => {
        crescent(ctx, p, 30 * s, -2.9, 3.2, 0.25);
        if (p > 0.25) dust(ctx, (p - 0.25) / 0.75, 6, 26);
      };
    case 'thrust':
      return (ctx, p) => {
        const a = 1 - p;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(dir, 1);
        const x0 = -34 * (1 - easeOut(Math.min(1, p * 3)));
        ctx.strokeStyle = rgba(color, a);
        ctx.lineWidth = 3.5 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0 - 26, 4);
        ctx.lineTo(x0 + 10, -1);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
        if (p > 0.2) sparks(ctx, (p - 0.2) / 0.8, 6, 14, color);
      };
    case 'bash':
      return (ctx, p) => {
        glowDot(ctx, b.x, b.y, 16 * s * (1 - p), color, 1 - p);
        sparks(ctx, p, 8, 18, '#ffffff');
        ring(ctx, p, 22, color, 3);
      };
    case 'claw':
      return (ctx, p) => {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(dir * s, s);
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const tp = clamp01((p - i * 0.1) / 0.35);
          const a = 1 - clamp01((p - 0.45) / 0.55);
          const x = -6 + i * 6;
          ctx.strokeStyle = rgba(color, a);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x - 6, -14);
          ctx.lineTo(x - 6 + 12 * tp, -14 + 26 * tp);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${a})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      };
    case 'bite':
      return (ctx, p) => {
        const close = Math.min(1, p / 0.35);
        const a = 1 - clamp01((p - 0.5) / 0.5);
        const gap = 14 * (1 - easeOut(close)) * s;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.strokeStyle = `rgba(0,0,0,${a * 0.7})`;
        ctx.lineWidth = 1;
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const x = b.x - 12 * s + i * 8 * s;
            const y = b.y + sgn * (gap + 2);
            ctx.moveTo(x, y);
            ctx.lineTo(x + 4 * s, y - sgn * 8 * s);
            ctx.lineTo(x + 8 * s, y);
          }
          ctx.fill();
          ctx.stroke();
        }
        if (p > 0.35) sparks(ctx, (p - 0.35) / 0.65, 7, 16, color === '#f4f1e8' ? '#ff4a3a' : color);
      };
    case 'flurry':
      return (ctx, p) => {
        for (let i = 0; i < 4; i++) {
          const tp = clamp01((p - i * 0.14) / 0.45);
          if (tp <= 0 || tp >= 1) continue;
          const rot = rnd(seed, i) * TAU;
          ctx.save();
          ctx.translate(b.x + (rnd(seed, i + 9) - 0.5) * 14, b.y + (rnd(seed, i + 17) - 0.5) * 12);
          ctx.rotate(rot);
          ctx.strokeStyle = rgba(color, 1 - tp);
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-14 * s, 0);
          ctx.lineTo(-14 * s + 28 * s * easeOut(tp), 0);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${1 - tp})`;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }
      };
    case 'smash':
      return (ctx, p) => {
        ring(ctx, p, 44, color, 4);
        if (p > 0.1) ring(ctx, (p - 0.1) / 0.9, 30, '#ffffff', 2);
        dust(ctx, p, 9, 36);
        ctx.strokeStyle = `rgba(40,28,18,${0.8 * (1 - p)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const ang = rnd(seed, i) * TAU;
          let x = ground.x;
          let y = ground.y;
          ctx.moveTo(x, y);
          for (let k = 0; k < 3; k++) {
            x += Math.cos(ang + (rnd(seed, i * 3 + k) - 0.5)) * 7 * s;
            y += Math.sin(ang + (rnd(seed, i * 3 + k) - 0.5)) * 3.5 * s;
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      };
    case 'pierce':
      return (ctx, p) => {
        glowDot(ctx, b.x, b.y, 9 * s * (1 - p), color, 1 - p);
        sparks(ctx, p, 5, 12, '#ffffff');
      };
    case 'spark':
      return (ctx, p) => {
        glowDot(ctx, b.x, b.y, 10 * s * (1 - p), '#ffcf5a', 1 - p);
        sparks(ctx, p, 7, 13, '#ffe28a');
      };
    case 'explode':
      return (ctx, p) => {
        const r = (8 + 22 * easeOut(p)) * s;
        const c = ground.y - 6;
        if (p < 0.6) {
          glowDot(ctx, ground.x, c, r * 1.3, '#ff8a2a', 1 - p / 0.6);
          glowDot(ctx, ground.x, c, r * 0.7, '#ffe28a', 1 - p / 0.6);
        }
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * TAU + rnd(seed, i);
          ctx.fillStyle = `rgba(70,64,60,${0.55 * (1 - p)})`;
          ctx.beginPath();
          ctx.arc(ground.x + Math.cos(ang) * r * 0.7, c + Math.sin(ang) * r * 0.4 - p * 16, (4 + 7 * p) * s, 0, TAU);
          ctx.fill();
        }
        ring(ctx, p, 36, color, 3);
      };
    case 'splat':
      return (ctx, p) => {
        glowDot(ctx, b.x, b.y, 14 * s * (1 - p), color, 1 - p);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * TAU + rnd(seed, i);
          const rr = 18 * easeOut(p) * s;
          ctx.fillStyle = rgba(color, 0.9 * (1 - p));
          ctx.beginPath();
          ctx.arc(b.x + Math.cos(ang) * rr, b.y + Math.sin(ang) * rr * 0.7 + p * p * 14, 2.6 * s, 0, TAU);
          ctx.fill();
        }
      };
    case 'burst':
      return (ctx, p) => {
        glowDot(ctx, b.x, b.y, 22 * s * easeOut(Math.min(1, p * 2)) * (1 - p), color, 1 - p);
        sparks(ctx, p, 10, 22, color);
        ring(ctx, p, 20, color, 2);
      };
    case 'mend':
      return (ctx, p) => {
        glowDot(ctx, b.x, b.y, 20 * (1 - p), '#7dff9a', 0.8 * (1 - p));
        for (let i = 0; i < 6; i++) {
          const tp = clamp01(p * 1.3 - i * 0.06);
          const x = b.x + (rnd(seed, i) - 0.5) * 26;
          const y = b.y + 10 - tp * 34;
          ctx.fillStyle = `rgba(160,255,180,${1 - tp})`;
          ctx.fillRect(x - 1, y - 4, 2, 8);
          ctx.fillRect(x - 4, y - 1, 8, 2);
        }
      };
  }
}
