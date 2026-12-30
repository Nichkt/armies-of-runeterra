/**
 * Renders 3D models into cached 2D sprites with an isometric orthographic camera (30° elevation,
 * 45° azimuth, which matches the board's 2:1 projection), then adds a dark ink outline like
 * Armies of Gielinor's figures. One shared WebGL context does all the work.
 */
import * as THREE from 'three';
import { oilPaint } from '../oil';

/** Logical pixels per model unit (a 38-unit human is ~45 px tall on a 64 px tile). */
export const PX = 1.3626;

let renderer: THREE.WebGLRenderer | null = null;
let failed = false;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);

{
  const el = (30 * Math.PI) / 180;
  const az = (45 * Math.PI) / 180;
  const d = 600;
  camera.position.set(Math.cos(el) * Math.cos(az) * d, Math.sin(el) * d, Math.cos(el) * Math.sin(az) * d);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x5a5060, 2.1));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  // From the upper left of the screen (screen-left is world -X/+Z).
  sun.position.set(-120, 260, 220);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x9ab8ff, 0.7);
  rim.position.set(200, 120, -220);
  scene.add(rim);
}

function getRenderer(): THREE.WebGLRenderer | null {
  if (renderer || failed) return renderer;
  try {
    const canvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false });
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
  } catch {
    failed = true;
    renderer = null;
  }
  return renderer;
}

export interface Frame {
  /** Logical size of the sprite box. */
  w: number;
  h: number;
  /** Where the model's origin (feet) lands, in logical px from the top-left. */
  ax: number;
  ay: number;
  /** Supersampling factor of the output canvas. */
  res: number;
  /** Extra uniform scale of the model. */
  scale?: number;
  /** Outline width in output pixels (0 = none). */
  outline?: number;
  /** Turn the model about its vertical axis (radians), e.g. PI for a back view. */
  yaw?: number;
  /** Oil-paint brush radius in output pixels (0 = off; default scales with res). */
  paint?: number;
}

/** Builds a model with `build`, renders it once and returns a canvas of size (w·res × h·res). */
export function renderModel(build: (root: THREE.Group) => void, f: Frame): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = Math.round(f.w * f.res);
  out.height = Math.round(f.h * f.res);
  const r = getRenderer();
  if (!r) return out;
  const root = new THREE.Group();
  const s = f.scale ?? 1;
  root.scale.set(s, s, s);
  build(root);
  if (f.yaw) root.rotation.y = f.yaw;
  scene.add(root);
  const px = PX;
  camera.left = -f.ax / px;
  camera.right = (f.w - f.ax) / px;
  camera.top = f.ay / px;
  camera.bottom = -(f.h - f.ay) / px;
  camera.updateProjectionMatrix();
  // Render at a higher internal resolution, then downsample for smooth edges.
  const ss = 2;
  r.setSize(out.width * ss, out.height * ss, false);
  r.render(scene, camera);
  scene.remove(root);
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Downsample once, then brush it over with the oil filter for a hand-painted look.
  const src = document.createElement('canvas');
  src.width = out.width;
  src.height = out.height;
  const srcCtx = src.getContext('2d', { willReadFrequently: true })!;
  srcCtx.imageSmoothingEnabled = true;
  srcCtx.imageSmoothingQuality = 'high';
  srcCtx.drawImage(r.domElement, 0, 0, out.width, out.height);
  const brush = f.paint ?? Math.max(1, Math.round(f.res * 0.8));
  if (brush > 0) oilPaint(src, brush, 0.85);
  const o = f.outline ?? 0;
  if (o > 0) {
    // Ink outline: a dark silhouette stamped around the model, then the model on top.
    const sil = document.createElement('canvas');
    sil.width = out.width;
    sil.height = out.height;
    const sc = sil.getContext('2d')!;
    sc.drawImage(src, 0, 0);
    sc.globalCompositeOperation = 'source-in';
    sc.fillStyle = 'rgba(16,10,6,0.9)';
    sc.fillRect(0, 0, sil.width, sil.height);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.drawImage(sil, Math.cos(a) * o, Math.sin(a) * o);
    }
  }
  ctx.drawImage(src, 0, 0);
  if (o > 0) {
    // Sun-side rim light: the silhouette minus itself shifted toward the light leaves a thin upper-left edge.
    const rim = document.createElement('canvas');
    rim.width = out.width;
    rim.height = out.height;
    const rc = rim.getContext('2d')!;
    rc.drawImage(src, 0, 0);
    rc.globalCompositeOperation = 'source-in';
    rc.fillStyle = 'rgba(255,244,214,0.5)';
    rc.fillRect(0, 0, rim.width, rim.height);
    rc.globalCompositeOperation = 'destination-out';
    const sh = Math.max(1, o * 0.8);
    rc.drawImage(src, sh, sh);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.drawImage(rim, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  disposeTree(root);
  return out;
}

/** Geometries and materials are shared through caches in base.ts, so only drop the scene graph. */
function disposeTree(root: THREE.Object3D): void {
  root.clear();
}

export function webglAvailable(): boolean {
  return !!getRenderer();
}
