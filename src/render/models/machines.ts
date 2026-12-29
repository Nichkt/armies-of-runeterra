/** Constructs: golems, mechs, ships, siege engines, colossi. Feet at (0,0), facing right. */
import { ball, curve, flat, glow, limb, paint, polyPath, rgba, shade } from '../paint';
import { human, type H, type K } from './kit';

export type GolemKind = 'petricite' | 'ice' | 'hextech' | 'sun' | 'krug';

export function golem(k: K, kind: GolemKind, size = 1): void {
  const { ctx } = k;
  const P = {
    petricite: { body: '#d8d4c8', seam: '#9fd8ff', trim: k.st.accent },
    ice: { body: '#a8d0e8', seam: '#e8f8ff', trim: '#ffffff' },
    hextech: { body: '#c9a75a', seam: '#4ad0ff', trim: '#2a4a7a' },
    sun: { body: '#d9a93a', seam: '#fff2a0', trim: '#2a7ea8' },
    krug: { body: '#8a8070', seam: '#ffb03a', trim: '#6a6050' },
  }[kind];
  ctx.save();
  ctx.scale(size, size);
  glow(ctx, 0, -20, 22, P.seam, 0.2);
  // Back arm.
  limb(ctx, [-8, -30, -13, -22, -12, -12], shade(P.body, -0.35), 6);
  ball(ctx, -12, -11, 3.8, 3.4, shade(P.body, -0.35), 0.9);
  // Legs: chunky blocks.
  for (const [x, c] of [[-4, shade(P.body, -0.3)], [4, P.body]] as const) {
    polyPath(ctx, [x - 3.4, -15, x + 3.4, -15, x + 4, -1, x - 4, -1]);
    paint(ctx, c, x - 4, -15, x + 4, -1, 1);
  }
  // Torso.
  polyPath(ctx, [-11, -14, -13, -30, -7, -37, 8, -37, 13, -30, 11, -14]);
  paint(ctx, P.body, -13, -37, 13, -14, 1.1);
  if (kind === 'ice') {
    for (let i = 0; i < 4; i++) flat(ctx, [-9 + i * 5, -35, -7 + i * 5, -44 - (i % 2) * 4, -5 + i * 5, -35], '#e8f8ff', 0.7);
  }
  if (kind === 'hextech') {
    for (const x of [-8, 8]) ball(ctx, x, -32, 3.4, 3.4, shade(P.body, -0.1), 0.8);
    limb(ctx, [-11, -22, 11, -22], P.trim, 2, false);
  }
  if (kind === 'sun') {
    ctx.beginPath();
    ctx.arc(0, -42, 9, Math.PI, 0);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#ffd75a';
    ctx.stroke();
    glow(ctx, 0, -42, 14, '#ffd75a', 0.45);
  }
  // Core.
  glow(ctx, 0, -25, 7, P.seam, 1);
  ball(ctx, 0, -25, 3, 3, shade(P.seam, 0.4), 0.6);
  // Seams.
  ctx.strokeStyle = rgba(P.seam, 0.8);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-10, -18);
  ctx.lineTo(-5, -22);
  ctx.moveTo(10, -18);
  ctx.lineTo(5, -22);
  ctx.moveTo(-6, -33);
  ctx.lineTo(-2, -28);
  ctx.stroke();
  // Head (small, sunk).
  polyPath(ctx, [-2, -37, -2, -42, 6, -43, 7, -37]);
  paint(ctx, shade(P.body, 0.08), -2, -43, 7, -37, 0.9);
  ctx.fillStyle = P.seam;
  ctx.fillRect(2.5, -40.6, 3.4, 1.4);
  glow(ctx, 4, -40, 3.4, P.seam, 0.9);
  // Front arm.
  limb(ctx, [8, -31, 14, -24, 14, -13], P.body, 6.4);
  ball(ctx, 14, -11, 4.2, 3.8, shade(P.body, 0.05), 0.9);
  if (kind === 'petricite') {
    polyPath(ctx, [9, -30, 16, -30, 17, -22, 10, -22]);
    paint(ctx, k.team, 9, -30, 17, -22, 0.8);
  } else ball(ctx, 11, -31, 4, 3.4, shade(P.body, 0.05), 0.9);
  ctx.restore();
}

export type MechKind = 'mechyordle' | 'sentry' | 'drone' | 'walker' | 'tank' | 'titan' | 'juggernaut' | 'chemtank' | 'turret';

export function mech(k: K, kind: MechKind, pilot?: H): void {
  const { ctx } = k;
  const brass = kind === 'chemtank' || kind === 'juggernaut' ? '#6c6a5a' : k.st.metal;
  const g = kind === 'chemtank' || kind === 'juggernaut' ? '#9eff3a' : kind === 'mechyordle' ? '#ff7ae0' : '#4ad0ff';
  switch (kind) {
    case 'drone': {
      ctx.save();
      ctx.translate(0, -6);
      limb(ctx, [-10, -16, 10, -16], '#3a3a3a', 1.2);
      for (const x of [-10, 10]) {
        ctx.beginPath();
        ctx.ellipse(x, -18, 6, 1.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(200,220,240,0.6)';
        ctx.fill();
      }
      ball(ctx, 0, -12, 6, 5, brass, 1);
      glow(ctx, 3, -12, 5, g, 1);
      ball(ctx, 3, -12, 2, 2, shade(g, 0.4), 0.6);
      limb(ctx, [-2, -8, -3, -4], '#3a3a3a', 0.8);
      limb(ctx, [2, -8, 3, -4], '#3a3a3a', 0.8);
      ctx.restore();
      return;
    }
    case 'sentry':
    case 'turret': {
      // Clockwork sentry: barrel body on tripod.
      for (const x of [-6, 0, 6]) limb(ctx, [0, -10, x, -0.5], '#4a4a4a', 1.4);
      polyPath(ctx, [-6, -10, -5, -22, 5, -22, 6, -10]);
      paint(ctx, brass, -6, -22, 6, -10, 1);
      ball(ctx, 0, -24, 6, 4.6, shade(brass, 0.1), 0.9);
      limb(ctx, [3, -23, 13, -25], '#3a3a3a', 2.6);
      glow(ctx, 2, -24, 4, g, 1);
      ctx.beginPath();
      ctx.arc(-1, -16, 3, 0, Math.PI * 2);
      ctx.strokeStyle = shade(brass, -0.4);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      flat(ctx, [-6, -16, -6, -19, -9, -18], k.team, 0.6);
      return;
    }
    case 'walker':
    case 'mechyordle':
    case 'juggernaut':
    case 'titan': {
      const sz = kind === 'titan' ? 1.4 : kind === 'juggernaut' ? 1.3 : kind === 'walker' ? 1.05 : 0.95;
      ctx.save();
      ctx.scale(sz, sz);
      // Legs.
      limb(ctx, [-4, -14, -9, -8, -6, -1], shade(brass, -0.35), 3.6);
      limb(ctx, [4, -14, 9, -8, 7, -1], shade(brass, -0.1), 3.8);
      flat(ctx, [-10, -1, -2, -1, -3, 0.6, -10, 0.6], '#3a3a3a', 0.6);
      flat(ctx, [3, -1, 12, -1, 11, 0.6, 3, 0.6], '#3a3a3a', 0.6);
      // Back arm.
      limb(ctx, [-8, -26, -13, -18, -12, -12], shade(brass, -0.3), 4.2);
      // Hull.
      const top = kind === 'titan' ? -40 : -32;
      polyPath(ctx, [-10, -14, -11, top + 6, -6, top, 7, top, 11, top + 6, 10, -14]);
      paint(ctx, kind === 'mechyordle' ? '#d98a2e' : brass, -11, top, 11, -14, 1.1);
      limb(ctx, [-10, -18, 10, -18], k.team, 2.2, false);
      if (kind === 'titan') {
        glow(ctx, 0, -27, 12, g, 0.9);
        ball(ctx, 0, -27, 4.4, 4.4, '#bff4ff', 0.6);
        for (const x of [-11, 11]) {
          ball(ctx, x, top + 3, 5, 4, shade(brass, 0.05), 0.9);
        }
      }
      if (kind === 'juggernaut') {
        for (const x of [-7, -3]) {
          polyPath(ctx, [x - 2, top - 8, x + 2, top - 8, x + 2, top + 2, x - 2, top + 2]);
          paint(ctx, '#5e5a4c', x - 2, top - 8, x + 2, top + 2, 0.7);
          ctx.fillStyle = rgba(g, 0.9);
          ctx.fillRect(x - 1.2, top - 6, 2.4, 6);
        }
        for (let i = 0; i < 3; i++) flat(ctx, [4 + i * 2, top, 5 + i * 2, top - 5, 6.5 + i * 2, top], '#4a4a3a', 0.6);
        glow(ctx, 0, -24, 6, g, 0.8);
      }
      // Cockpit / pilot.
      if (kind === 'mechyordle' || kind === 'walker') {
        ctx.beginPath();
        ctx.ellipse(2, top - 1, 7, 6, 0, Math.PI, 0);
        ctx.fillStyle = 'rgba(170,230,255,0.4)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(18,12,8,0.8)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        if (pilot) {
          ctx.save();
          ctx.translate(2, top + 12);
          human(k, { ...pilot, seated: true, s: 0.6 });
          ctx.restore();
        }
      } else {
        polyPath(ctx, [-1, top, -1, top - 6, 7, top - 7, 8, top]);
        paint(ctx, shade(brass, 0.08), -1, top - 7, 8, top, 0.9);
        ctx.fillStyle = g;
        ctx.fillRect(3, top - 4.6, 4, 1.4);
        glow(ctx, 5, top - 4, 4, g, 0.9);
      }
      // Front arm: cannon / claw.
      limb(ctx, [8, -27, 13, -20, 14, -15], brass, 4.4);
      polyPath(ctx, [11, -19, 22, -21, 22.5, -15, 11, -13]);
      paint(ctx, shade(brass, -0.05), 11, -21, 22, -13, 0.9);
      glow(ctx, 23, -18, 4.5, g, 0.95);
      ctx.restore();
      return;
    }
    case 'tank':
    case 'chemtank': {
      // Treads.
      polyPath(ctx, [-16, -1, -18, -5, -16, -9, 16, -9, 18, -5, 16, -1]);
      paint(ctx, '#3a3a36', -18, -9, 18, -1, 1);
      for (let i = 0; i < 6; i++) ball(ctx, -13 + i * 5.2, -5, 2, 2, '#5a5a54', 0.6);
      // Hull.
      polyPath(ctx, [-15, -9, -13, -18, 12, -18, 16, -9]);
      paint(ctx, brass, -15, -18, 16, -9, 1);
      limb(ctx, [-14, -12, 15, -12], k.team, 2, false);
      // Tanks of chem.
      for (const x of [-11, -6]) {
        polyPath(ctx, [x - 2, -18, x - 2, -26, x + 2, -26, x + 2, -18]);
        paint(ctx, '#5e5a4c', x - 2, -26, x + 2, -18, 0.7);
        ctx.fillStyle = rgba(g, 0.9);
        ctx.fillRect(x - 1.2, -24, 2.4, 5);
      }
      // Turret.
      ball(ctx, 3, -21, 7, 5, shade(brass, 0.1), 1);
      limb(ctx, [7, -22, 20, -25], '#3a3a36', 3.2);
      glow(ctx, 21, -25, 4, g, 0.9);
      return;
    }
  }
}

export type ShipKind = 'balloon' | 'barge' | 'airship' | 'corsair';

export function ship(k: K, kind: ShipKind): void {
  const { ctx } = k;
  if (kind === 'balloon') {
    // Basket.
    polyPath(ctx, [-6, -6, 6, -6, 5, 0, -5, 0]);
    paint(ctx, '#a0703a', -6, -6, 6, 0, 0.9);
    for (const x of [-5, 5]) limb(ctx, [x, -6, x * 1.6, -18], '#5a3a24', 0.6, false);
    ctx.save();
    ctx.translate(0, -6);
    human(k, { s: 0.45, ears: 'yordle', bigHead: 1.4, head: 'goggles', weapon: 'grenade' });
    ctx.restore();
    ball(ctx, 0, -28, 13, 13, k.team, 1.1);
    for (const x of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.ellipse(0, -28, Math.abs(x) + 2, 13, 0, -Math.PI / 2, Math.PI / 2, x < 0);
      ctx.strokeStyle = rgba('#ffffff', 0.3);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    limb(ctx, [-12, -24, 12, -24], k.st.cloth, 1.6, false);
    return;
  }
  if (kind === 'airship') {
    ctx.save();
    ctx.translate(0, -6);
    // Envelope.
    ctx.beginPath();
    ctx.ellipse(0, -28, 20, 8, 0, 0, Math.PI * 2);
    paint(ctx, '#d8c8a0', -20, -36, 20, -20, 1.1);
    for (let i = -2; i <= 2; i++) limb(ctx, [i * 7, -35.5, i * 7.5, -20.5], rgba('#8a7a5a', 0.6), 0.7, false);
    flat(ctx, [-20, -28, -27, -36, -25, -28, -27, -20], k.team, 0.8);
    // Gondola.
    for (const x of [-8, 8]) limb(ctx, [x, -21, x * 0.8, -12], '#5a4a3a', 0.6, false);
    polyPath(ctx, [-12, -12, 12, -12, 9, -5, -10, -5]);
    paint(ctx, k.st.metal, -12, -12, 12, -5, 1);
    for (let i = 0; i < 4; i++) ball(ctx, -7 + i * 4.5, -9, 1.2, 1.2, '#4ad0ff', 0.4);
    ctx.beginPath();
    ctx.arc(-14, -9, 3.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 1;
    ctx.stroke();
    glow(ctx, -14, -9, 5, '#4ad0ff', 0.6);
    ctx.restore();
    return;
  }
  // Barge / corsair: hull on water.
  ctx.beginPath();
  ctx.ellipse(0, -1, 22, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = kind === 'corsair' ? 'rgba(61,220,151,0.35)' : 'rgba(170,220,235,0.5)';
  ctx.fill();
  polyPath(ctx, [-19, -10, 20, -10, 15, -1, -15, -1]);
  paint(ctx, kind === 'corsair' ? '#2a3430' : '#6a4426', -19, -10, 20, -1, 1.1);
  limb(ctx, [-18, -9, 19, -9], kind === 'corsair' ? '#4f5f5c' : '#d9b44a', 1.2, false);
  // Mast + sail.
  limb(ctx, [-2, -10, -2, -40], '#4a3020', 1.4);
  ctx.beginPath();
  ctx.moveTo(-1, -38);
  ctx.quadraticCurveTo(10, -30, -1, -14);
  ctx.closePath();
  paint(ctx, kind === 'corsair' ? '#3a4a44' : '#ece0c4', -1, -38, 9, -14, 0.9);
  ctx.beginPath();
  ctx.moveTo(-3, -36);
  ctx.quadraticCurveTo(-13, -27, -3, -16);
  ctx.closePath();
  paint(ctx, kind === 'corsair' ? '#26332f' : k.team, -12, -36, -3, -16, 0.9);
  flat(ctx, [-2, -40, 6, -42, -2, -44], k.team, 0.6);
  if (kind === 'barge') {
    for (const x of [6, 12]) {
      limb(ctx, [x, -11, x + 6, -15], '#2a2a2a', 3);
      ball(ctx, x - 0.5, -11, 2.4, 2, '#3a3a3a', 0.7);
    }
  } else {
    for (const x of [-12, 8, 14]) glow(ctx, x, -6, 3, '#3ddc97', 0.9);
    ctx.save();
    ctx.translate(10, -10);
    human(k, { s: 0.55, head: 'tricorn', ghost: '#3ddc97', top: '#26332f', robe: '#26332f', eyes: '#3ddc97', skin: '#a8d8c0', weapon: 'sword' });
    ctx.restore();
  }
}

export function ballista(k: K): void {
  const { ctx } = k;
  for (const x of [-8, 8]) {
    ctx.beginPath();
    ctx.arc(x, -5, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#4a3020';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(18,12,8,0.82)';
    ctx.stroke();
    limb(ctx, [x - 3, -5, x + 3, -5], '#2a1a10', 0.7, false);
  }
  polyPath(ctx, [-14, -8, 12, -8, 12, -12, -14, -12]);
  paint(ctx, '#6a4426', -14, -12, 12, -8, 1);
  limb(ctx, [-12, -12, 18, -18], '#5a3a24', 2.2);
  curve(ctx, [10, -26, 14, -17, 10, -8], '#3a3a3a', 1.8);
  limb(ctx, [10, -26, -6, -15, 10, -8], '#d8c8a8', 0.5, false);
  limb(ctx, [-6, -15, 22, -19], '#c8ccd0', 1);
  flat(ctx, [22, -21, 26, -19.5, 22, -17], '#e8ecf0', 0.5);
  flat(ctx, [-14, -12, -14, -22, -6, -19], k.team, 0.8);
  limb(ctx, [-14, -12, -14, -24], '#4a3020', 0.9);
}

export type ColossusKind = 'sentinel' | 'darkin' | 'ascended' | 'wraith';

export function colossus(k: K, kind: ColossusKind): void {
  const { ctx } = k;
  const base: Record<ColossusKind, H> = {
    sentinel: { s: 1.45, armor: 3, top: '#d8d4c8', metal: '#e8e4d8', helm: '#d8d4c8', head: 'greathelm', weapon: 'greatsword', glow: '#9fd8ff', off: 'kite', tabard: true, wings: 'light', wingColor: '#f2f0e8', aura: '#9fd8ff' },
    darkin: { s: 1.45, armor: 3, top: '#4a1a1a', metal: '#5a2a2a', head: 'hornhelm', eyes: '#ff3a3a', weapon: 'greatsword', glow: '#ff3a3a', wings: 'bat', wingColor: '#5a1a1a', aura: '#ff2a2a', cape: true, skin: '#8a3a3a' },
    ascended: { s: 1.4, armor: 2, top: '#d9a93a', metal: '#d9a93a', head: 'falcon', eyes: '#7ae0ff', weapon: 'sunstaff', sash: true, legs: '#ece0c4', wings: 'feather', wingColor: '#e8c46a', aura: '#ffd75a', skin: '#b47a4c' },
    wraith: { s: 1.35, top: '#26332f', robe: '#2a4a40', head: 'crown', helm: '#4f5f5c', ghost: '#3ddc97', eyes: '#3ddc97', weapon: 'greatsword', metal: '#3ddc97', glow: '#3ddc97', skin: '#a8d8c0', aura: '#3ddc97', hover: 4, cape: '#1a2a26' },
  };
  if (kind === 'sentinel') {
    // Statue base.
    polyPath(ctx, [-12, 0, -10, -5, 10, -5, 12, 0]);
    paint(ctx, '#bfb8a8', -12, -5, 12, 0, 1);
    ctx.save();
    ctx.translate(0, -5);
    human(k, base[kind]);
    ctx.restore();
    return;
  }
  human(k, base[kind]);
}

/** Small decorative extras placed next to a model (e.g. engineer's turret). */
export function sidekick(k: K, what: 'turret' | 'gears' | 'poros'): void {
  const { ctx } = k;
  ctx.save();
  if (what === 'turret') {
    ctx.translate(-12, 2);
    ctx.scale(0.55, 0.55);
    mech(k, 'turret');
  } else if (what === 'gears') {
    for (const [x, y, r] of [[-12, -4, 3.2], [-8, -1, 2.2]] as const) {
      ball(ctx, x, y, r, r, '#b8a070', 0.8);
      ctx.fillStyle = '#3a3226';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ball(ctx, -12, -3, 3.4, 3, '#f2f0ec', 0.8);
    ball(ctx, -10.5, -3, 1, 0.8, '#ff8aa0', 0);
  }
  ctx.restore();
}
