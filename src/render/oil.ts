/**
 * Painterly "oil" filter: a Kuwahara filter (each pixel takes the mean colour of whichever of its
 * four neighbouring quadrants is the most uniform). It flattens texture into brush-like patches
 * while keeping edges crisp. Integral images make it O(pixels) regardless of the radius, and
 * sums are alpha-weighted so transparent sprite borders don't bleed dark fringes.
 */
export function oilPaint(canvas: HTMLCanvasElement, radius: number, strength = 1): void {
  const W = canvas.width;
  const H = canvas.height;
  if (W < 4 || H < 4 || radius < 1) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  let img: ImageData;
  try {
    img = ctx.getImageData(0, 0, W, H);
  } catch {
    return;
  }
  oilPaintData(img.data, W, H, radius, strength);
  ctx.putImageData(img, 0, 0);
}

export function oilPaintData(d: Uint8ClampedArray, W: number, H: number, radius: number, strength = 1): void {
  const S = W + 1;
  const n = S * (H + 1);
  const sa = new Float64Array(n);
  const sr = new Float64Array(n);
  const sg = new Float64Array(n);
  const sb = new Float64Array(n);
  const sl = new Float64Array(n);
  const sl2 = new Float64Array(n);
  for (let y = 0; y < H; y++) {
    let ra = 0;
    let rr = 0;
    let rg = 0;
    let rb = 0;
    let rl = 0;
    let rl2 = 0;
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      const a = d[o + 3] / 255;
      const r = d[o];
      const g = d[o + 1];
      const b = d[o + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      ra += a;
      rr += a * r;
      rg += a * g;
      rb += a * b;
      rl += a * l;
      rl2 += a * l * l;
      const i = (y + 1) * S + x + 1;
      const u = y * S + x + 1;
      sa[i] = sa[u] + ra;
      sr[i] = sr[u] + rr;
      sg[i] = sg[u] + rg;
      sb[i] = sb[u] + rb;
      sl[i] = sl[u] + rl;
      sl2[i] = sl2[u] + rl2;
    }
  }
  const box = (arr: Float64Array, x0: number, y0: number, x1: number, y1: number) => arr[y1 * S + x1] - arr[y0 * S + x1] - arr[y1 * S + x0] + arr[y0 * S + x0];
  const R = radius;
  const k = Math.max(0, Math.min(1, strength));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      if (d[o + 3] === 0) continue;
      let best = Infinity;
      let br = 0;
      let bg = 0;
      let bb = 0;
      for (let q = 0; q < 4; q++) {
        const x0 = Math.max(0, q & 1 ? x : x - R);
        const x1 = Math.min(W, q & 1 ? x + R + 1 : x + 1);
        const y0 = Math.max(0, q & 2 ? y : y - R);
        const y1 = Math.min(H, q & 2 ? y + R + 1 : y + 1);
        const a = box(sa, x0, y0, x1, y1);
        if (a < 0.5) continue;
        const ml = box(sl, x0, y0, x1, y1) / a;
        const v = box(sl2, x0, y0, x1, y1) / a - ml * ml;
        if (v < best) {
          best = v;
          br = box(sr, x0, y0, x1, y1) / a;
          bg = box(sg, x0, y0, x1, y1) / a;
          bb = box(sb, x0, y0, x1, y1) / a;
        }
      }
      if (best === Infinity) continue;
      d[o] += (br - d[o]) * k;
      d[o + 1] += (bg - d[o + 1]) * k;
      d[o + 2] += (bb - d[o + 2]) * k;
    }
  }
}
