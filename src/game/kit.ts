import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const C = {
  cyan: 0x22e8ff,
  magenta: 0xff2bd6,
  pink: 0xff4fa3,
  gold: 0xffc23a,
  lime: 0x9dff3a,
  red: 0xff2a4a,
  violet: 0x9b5cff,
  white: 0xf2f6ff,
};

export function rand(a: number, b: number) { return a + Math.random() * (b - a); }
export function pick<T>(a: T[]): T { return a[Math.floor(Math.random() * a.length)]; }
export function clamp(v: number, a: number, b: number) { return v < a ? a : v > b ? b : v; }
export function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(k: string, f: () => THREE.BufferGeometry) {
  let g = geoCache.get(k);
  if (!g) { g = f(); geoCache.set(k, g); }
  return g;
}
export const G = {
  box: (w: number, h: number, d: number) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  rbox: (w: number, h: number, d: number, r = 0.08) => cached(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.001))),
  sph: (r: number, s = 16) => cached(`s${r},${s}`, () => new THREE.SphereGeometry(r, s, Math.max(8, (s * 0.75) | 0))),
  cyl: (t: number, b: number, h: number, s = 16) => cached(`c${t},${b},${h},${s}`, () => new THREE.CylinderGeometry(t, b, h, s)),
  cone: (r: number, h: number, s = 12) => cached(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s)),
  cap: (r: number, l: number) => cached(`p${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 12)),
  tor: (r: number, t: number, arc = Math.PI * 2) => cached(`t${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 8, 40, arc)),
  oct: (r: number) => cached(`o${r}`, () => new THREE.OctahedronGeometry(r, 0)),
};

export function mat(color: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.35, ...o });
}
const neonCache = new Map<number, THREE.MeshBasicMaterial>();
export function neon(color: number) {
  let m = neonCache.get(color);
  if (!m) { m = new THREE.MeshBasicMaterial({ color, toneMapped: false }); neonCache.set(color, m); }
  return m;
}
export function glowMat(color: number, opacity = 0.6) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  parent?.add(o);
  return o;
}
export function group(parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
}

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const c = cv.getContext("2d")!;
  draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let haloT: THREE.Texture | null = null;
export function haloTex() {
  if (!haloT) haloT = canvasTex(128, 128, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, "rgba(255,255,255,0.75)");
    g.addColorStop(0.45, "rgba(255,255,255,0.22)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  return haloT;
}
let ringT: THREE.Texture | null = null;
export function ringTex() {
  if (!ringT) ringT = canvasTex(128, 128, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, w * 0.2, w / 2, w / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.7, "rgba(255,255,255,0.15)");
    g.addColorStop(0.86, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  return ringT;
}
let shadowT: THREE.Texture | null = null;
export function shadowTex() {
  if (!shadowT) shadowT = canvasTex(64, 64, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "rgba(0,0,0,0.75)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  return shadowT;
}

export function halo(color: number, size: number, opacity = 0.8, parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.set(size, size, 1);
  s.position.set(x, y, z);
  parent?.add(s);
  return s;
}
const planeG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export function floorGlow(color: number, size: number, opacity = 0.5, parent?: THREE.Object3D, ring = false) {
  const m = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: ring ? ringTex() : haloTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.scale.set(size, 1, size);
  m.position.y = 0.04;
  m.renderOrder = 2;
  parent?.add(m);
  return m;
}
export function blobShadow(size: number, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.8 }));
  m.scale.set(size, 1, size);
  m.position.y = 0.02;
  m.renderOrder = 1;
  parent?.add(m);
  return m;
}
export function flatRing(r0: number, r1: number, color: number, opacity = 0.8, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64).rotateX(-Math.PI / 2), glowMat(color, opacity));
  m.position.y = 0.05;
  parent?.add(m);
  return m;
}
