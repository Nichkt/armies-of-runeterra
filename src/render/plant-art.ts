import type { PlantKind } from '../core/types';

/**
 * Runeterran plants, drawn procedurally at a tile's ground centre (x, y). `grow` 0..1 scales a
 * sprouting plant; `t` is seconds for idle sway and glow; `flat` squashes ground shapes to the camera tilt.
 */
export function drawPlant(ctx: CanvasRenderingContext2D, kind: PlantKind, x: number, y: number, t: number, flat: number, grow = 1, seed = 0): void {
  ctx.save();
  ctx.translate(x, y);
  // Ground shadow.
  ctx.save();
  ctx.scale(1, flat);
  ctx.beginPath();
  ctx.ellipse(0, 0, 15 * grow, 13 * grow, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fill();
  ctx.restore();
  if (grow < 1) ctx.scale(grow, grow);
  const sway = Math.sin(t * 1.7 + seed) * 0.05;
  if (kind === 'honeyfruit') honeyfruit(ctx, t, sway, seed);
  else if (kind === 'blastcone') blastcone(ctx, t, sway, seed);
  else scryer(ctx, t, sway, seed);
  ctx.restore();
}

/** A sprout marking where a used plant will grow back. */
export function drawSprout(ctx: CanvasRenderingContext2D, kind: PlantKind, x: number, y: number, t: number, flat: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.save();
  ctx.scale(1, flat);
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(70,45,25,0.6)';
  ctx.fill();
  ctx.restore();
  const tip = kind === 'honeyfruit' ? '#e8b030' : kind === 'blastcone' ? '#ff7a2a' : '#b98cff';
  const s = Math.sin(t * 2) * 0.08;
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.rotate(d * 0.5 + s);
    leaf(ctx, 0, -1, 3, 8, '#5fa33a', '#3d7226');
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, -8, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = tip;
  ctx.fill();
  ctx.restore();
}

function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, edge: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - w, y - h * 0.55, x, y - h);
  ctx.quadraticCurveTo(x + w, y - h * 0.55, x, y);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** A broad leafy bush with a drooping stalk of golden, glowing fruit. */
function honeyfruit(ctx: CanvasRenderingContext2D, t: number, sway: number, seed: number): void {
  // Base leaves fanning out.
  const leaves = 7;
  for (let i = 0; i < leaves; i++) {
    const a = -1.25 + (i / (leaves - 1)) * 2.5;
    ctx.save();
    ctx.rotate(a * 0.9 + sway * (i % 2 ? 1 : -1));
    leaf(ctx, 0, 0, 5.5, 15 + (i % 3) * 2, i % 2 ? '#4f9a35' : '#62b043', '#2f6a20');
    ctx.restore();
  }
  // Arching stalk.
  ctx.save();
  ctx.rotate(sway * 1.5);
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.quadraticCurveTo(2, -26, 11, -22);
  ctx.strokeStyle = '#6e8a2c';
  ctx.lineWidth = 2;
  ctx.stroke();
  const pulse = 0.55 + 0.25 * Math.sin(t * 2.4 + seed);
  glow(ctx, 10, -16, 16, '255,200,80', 0.35 * pulse);
  const fruit: [number, number, number][] = [
    [8, -18, 3.6],
    [13, -17, 3.4],
    [10, -13, 3.8],
    [15, -12.5, 3.1],
    [6, -12, 3],
  ];
  for (const [fx, fy, r] of fruit) {
    const g = ctx.createRadialGradient(fx - r * 0.4, fy - r * 0.4, 0.5, fx, fy, r);
    g.addColorStop(0, '#fff3b0');
    g.addColorStop(0.45, '#f6b52e');
    g.addColorStop(1, '#b86a10');
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,45,5,0.8)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  ctx.restore();
}

/** A bulbous teal pod on a short neck, crowned by a fiery cone that pulses like it's about to burst. */
function blastcone(ctx: CanvasRenderingContext2D, t: number, sway: number, seed: number): void {
  // Spiky ground leaves.
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate(-1.3 + i * 0.52 + sway);
    leaf(ctx, 0, 0, 3.5, 11, '#2f7f6a', '#1c4f42');
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(sway);
  const breathe = 1 + Math.sin(t * 3.1 + seed) * 0.04;
  // Neck.
  ctx.fillStyle = '#3d8a5a';
  ctx.fillRect(-2, -10, 4, 10);
  // Pod.
  ctx.save();
  ctx.translate(0, -17);
  ctx.scale(breathe, breathe);
  const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 10);
  g.addColorStop(0, '#9ff0d6');
  g.addColorStop(0.5, '#2fae95');
  g.addColorStop(1, '#14594f');
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#0d3c35';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Ribs.
  ctx.strokeStyle = 'rgba(10,60,50,0.55)';
  for (const rx of [-4, 0, 4]) {
    ctx.beginPath();
    ctx.ellipse(rx * 0.6, 0, Math.abs(rx) * 0.6 + 1.5, 7.5, 0, -Math.PI / 2, Math.PI / 2, rx < 0);
    ctx.stroke();
  }
  ctx.restore();
  // Fiery cone on top.
  const heat = 0.6 + 0.4 * Math.sin(t * 5 + seed);
  glow(ctx, 0, -28, 12, '255,140,40', 0.45 * heat);
  ctx.beginPath();
  ctx.moveTo(-5, -24);
  ctx.lineTo(0, -35 - heat * 2);
  ctx.lineTo(5, -24);
  ctx.closePath();
  const cg = ctx.createLinearGradient(0, -36, 0, -24);
  cg.addColorStop(0, '#fff1a0');
  cg.addColorStop(0.5, '#ff9a2a');
  cg.addColorStop(1, '#c2400e');
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = '#6a2008';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

/** A tall stem topped by a glowing violet bloom, with motes drifting up from it. */
function scryer(ctx: CanvasRenderingContext2D, t: number, sway: number, seed: number): void {
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate(-1 + i * 0.5 + sway);
    leaf(ctx, 0, 0, 3, 10, '#4a6d9a', '#2b4466');
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(sway * 1.8);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-3, -16, 0, -30);
  ctx.strokeStyle = '#3f6b4c';
  ctx.lineWidth = 2;
  ctx.stroke();
  const pulse = 0.6 + 0.4 * Math.sin(t * 2 + seed);
  glow(ctx, 0, -32, 18, '180,130,255', 0.4 * pulse);
  // Petals.
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate(0, -31);
    ctx.rotate((i / 6) * Math.PI * 2 + t * 0.4);
    ctx.scale(1, 0.75);
    leaf(ctx, 0, 0, 3.4, 9, i % 2 ? '#a77bff' : '#c9a6ff', '#5a3a9a');
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, -31, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#f5ecff';
  ctx.fill();
  // Drifting motes.
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.45 + i / 4 + seed * 0.13) % 1;
    const mx = Math.sin(ph * 6 + i * 2) * 7;
    const my = -32 - ph * 22;
    ctx.globalAlpha = 1 - ph;
    ctx.beginPath();
    ctx.arc(mx, my, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = '#e4d2ff';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
