/**
 * Low-poly 3D modelling primitives (RuneScape / Armies of Gielinor style): flat-shaded meshes built
 * from a handful of facets. Models are authored with feet at the origin, facing +X, Y up, with a
 * human standing about 38 units tall. Their right hand is +Z, which is the side the camera sees.
 */
import * as THREE from 'three';

export type V3 = [number, number, number];
export type Kind = 'matte' | 'metal' | 'glow' | 'shiny';

let ghostAlpha: number | null = null;
let ghostTint: THREE.Color | null = null;

/** Every material created inside `fn` is translucent and tinted: used for spirits and wraiths. */
export function ghostly<T>(tint: string, alpha: number, fn: () => T): T {
  const prevA = ghostAlpha;
  const prevT = ghostTint;
  ghostAlpha = alpha;
  ghostTint = new THREE.Color(tint);
  try {
    return fn();
  } finally {
    ghostAlpha = prevA;
    ghostTint = prevT;
  }
}

const matCache = new Map<string, THREE.Material>();

export function mat(color: string, kind: Kind = 'matte'): THREE.Material {
  const key = `${color}|${kind}|${ghostAlpha ?? ''}|${ghostTint?.getHexString() ?? ''}`;
  let m = matCache.get(key);
  if (m) return m;
  const c = new THREE.Color(color);
  if (ghostTint && kind !== 'glow') c.lerp(ghostTint, 0.45);
  if (kind === 'glow') {
    m = new THREE.MeshBasicMaterial({ color: c });
  } else if (kind === 'metal' || kind === 'shiny') {
    m = new THREE.MeshPhongMaterial({
      color: c,
      flatShading: true,
      shininess: kind === 'metal' ? 70 : 40,
      specular: new THREE.Color(kind === 'metal' ? 0x9a9a9a : 0x555555),
    });
  } else {
    m = new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  }
  if (ghostAlpha !== null) {
    m.transparent = true;
    m.opacity = kind === 'glow' ? Math.min(1, ghostAlpha + 0.3) : ghostAlpha;
    m.depthWrite = kind !== 'glow';
  }
  matCache.set(key, m);
  return m;
}

/** Translucent additive-ish material for auras, flames and magic. */
export function haloMat(color: string, opacity = 0.45): THREE.Material {
  const key = `halo|${color}|${opacity}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    matCache.set(key, m);
  }
  return m;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

function place(o: THREE.Object3D, pos?: V3, rot?: V3, scale?: V3): void {
  if (pos) o.position.set(pos[0], pos[1], pos[2]);
  if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) o.scale.set(scale[0], scale[1], scale[2]);
}

function mesh(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, pos?: V3, rot?: V3, scale?: V3): THREE.Mesh {
  const x = new THREE.Mesh(g, m);
  place(x, pos, rot, scale);
  parent.add(x);
  return x;
}

export function group(parent: THREE.Object3D, pos?: V3, rot?: V3, scale?: V3): THREE.Group {
  const g = new THREE.Group();
  place(g, pos, rot, scale);
  parent.add(g);
  return g;
}

type Col = string | THREE.Material;
const M = (c: Col, kind: Kind = 'matte') => (typeof c === 'string' ? mat(c, kind) : c);

/** Box: w along X (depth/forward), h along Y, d along Z (width). Centred at pos. */
export function box(p: THREE.Object3D, w: number, h: number, d: number, c: Col, pos: V3, rot?: V3, kind?: Kind): THREE.Mesh {
  return mesh(p, geo('box', () => new THREE.BoxGeometry(1, 1, 1)), M(c, kind), pos, rot, [w, h, d]);
}

/** Cylinder/frustum along Y, centred at pos. */
export function cyl(p: THREE.Object3D, rTop: number, rBot: number, h: number, c: Col, pos: V3, rot?: V3, seg = 7, kind?: Kind, scale?: V3): THREE.Mesh {
  const g = geo(`cyl|${rTop}|${rBot}|${seg}`, () => new THREE.CylinderGeometry(rTop, rBot, 1, seg));
  const m = mesh(p, g, M(c, kind), pos, rot);
  m.scale.set(scale?.[0] ?? 1, h * (scale?.[1] ?? 1), scale?.[2] ?? 1);
  return m;
}

export function cone(p: THREE.Object3D, r: number, h: number, c: Col, pos: V3, rot?: V3, seg = 6, kind?: Kind): THREE.Mesh {
  const m = mesh(p, geo(`cone|${seg}`, () => new THREE.ConeGeometry(1, 1, seg)), M(c, kind), pos, rot);
  m.scale.set(r, h, r);
  return m;
}

/** Faceted sphere. detail 0 = icosahedron (20 faces), 1 = 80 faces. */
export function ball(p: THREE.Object3D, r: number, c: Col, pos: V3, scale?: V3, detail = 1, kind?: Kind, rot?: V3): THREE.Mesh {
  const m = mesh(p, geo(`ico|${detail}`, () => new THREE.IcosahedronGeometry(1, detail)), M(c, kind), pos, rot);
  m.scale.set(r * (scale?.[0] ?? 1), r * (scale?.[1] ?? 1), r * (scale?.[2] ?? 1));
  return m;
}

/** Upper half-sphere cap (hair, helmets, domes). */
export function dome(p: THREE.Object3D, r: number, c: Col, pos: V3, scale?: V3, kind?: Kind, rot?: V3, frac = 0.5): THREE.Mesh {
  const g = geo(`dome|${frac}`, () => new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * frac));
  const m = mesh(p, g, M(c, kind), pos, rot);
  m.scale.set(r * (scale?.[0] ?? 1), r * (scale?.[1] ?? 1), r * (scale?.[2] ?? 1));
  (m.material as THREE.Material).side = THREE.DoubleSide;
  return m;
}

export function torus(p: THREE.Object3D, r: number, tube: number, c: Col, pos: V3, rot?: V3, arc = Math.PI * 2, kind?: Kind): THREE.Mesh {
  const g = geo(`torus|${r}|${tube}|${arc.toFixed(3)}`, () => new THREE.TorusGeometry(r, tube, 4, 12, arc));
  return mesh(p, g, M(c, kind), pos, rot);
}

const UP = new THREE.Vector3(0, 1, 0);

/** Tapered limb from a to b. */
export function limb(p: THREE.Object3D, a: V3, b: V3, rA: number, rB: number, c: Col, seg = 6, kind?: Kind): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length() || 0.001;
  const g = geo(`limb|${rA}|${rB}|${seg}`, () => new THREE.CylinderGeometry(rB, rA, 1, seg));
  const m = mesh(p, g, M(c, kind));
  m.scale.set(1, len, 1);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return m;
}

/** Joint sphere plus limb. */
export function bone(p: THREE.Object3D, a: V3, b: V3, rA: number, rB: number, c: Col, kind?: Kind): void {
  limb(p, a, b, rA, rB, c, 6, kind);
  ball(p, rB, c, b, undefined, 0, kind);
}

/** Flat 2D outline extruded in Z (shields, wings, blades, flags). Points are in the XY plane. */
export function slab(p: THREE.Object3D, pts: [number, number][], depth: number, c: Col, pos: V3, rot?: V3, kind?: Kind, scale?: V3): THREE.Mesh {
  const key = `slab|${depth}|${pts.map((q) => q.join(',')).join(';')}`;
  const g = geo(key, () => {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const e = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    e.translate(0, 0, -depth / 2);
    return e;
  });
  return mesh(p, g, M(c, kind), pos, rot, scale);
}

/** Lathe a profile ([radius, y] pairs) around Y: vases, domes, towers, bells. */
export function lathe(p: THREE.Object3D, prof: [number, number][], c: Col, pos: V3, seg = 8, kind?: Kind, scale?: V3, rot?: V3): THREE.Mesh {
  const key = `lathe|${seg}|${prof.map((q) => q.join(',')).join(';')}`;
  const g = geo(key, () => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg));
  const m = mesh(p, g, M(c, kind), pos, rot, scale);
  (m.material as THREE.Material).side = THREE.DoubleSide;
  return m;
}

/** Glowing translucent disc or ring on the ground (auras, magic circles). */
export function halo(p: THREE.Object3D, r: number, color: string, y = 0.3, opacity = 0.4): THREE.Mesh {
  const g = geo('halo', () => new THREE.RingGeometry(0.55, 1, 20));
  const m = mesh(p, g, haloMat(color, opacity), [0, y, 0], [-Math.PI / 2, 0, 0]);
  m.scale.set(r, r, r);
  return m;
}

/** Soft translucent glow ball (orbs, eyes, magic). */
export function glowBall(p: THREE.Object3D, r: number, color: string, pos: V3): void {
  ball(p, r, color, pos, undefined, 1, 'glow');
  const h = mesh(p, geo('ico|1', () => new THREE.IcosahedronGeometry(1, 1)), haloMat(color, 0.28), pos);
  h.scale.set(r * 1.9, r * 1.9, r * 1.9);
}

/** Simple colour helpers. */
export function shade(hex: string, f: number): string {
  const c = new THREE.Color(hex);
  if (f >= 0) c.lerp(new THREE.Color('#ffffff'), f);
  else c.lerp(new THREE.Color('#000000'), -f);
  return `#${c.getHexString()}`;
}

export function mix(a: string, b: string, t: number): string {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
}
