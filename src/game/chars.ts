import * as THREE from "three";
import { C, G, blobShadow, floorGlow, glowMat, group, halo, mat, mesh, neon } from "./kit";

export interface Hero {
  root: THREE.Group;
  body: THREE.Group;
  update(dt: number, speed: number, vx: number, vz: number): void;
  fire(): void;
  shield: THREE.Mesh;
}

function makeShield(parent: THREE.Object3D, r: number, y: number) {
  const s = mesh(G.sph(r, 20), glowMat(C.cyan, 0.18), parent, 0, y, 0);
  s.visible = false;
  return s;
}

export class Ronin implements Hero {
  root = new THREE.Group();
  body = new THREE.Group();
  torso: THREE.Group; head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group;
  scarf: THREE.Group[] = [];
  drone: THREE.Group;
  core: THREE.Mesh;
  shield: THREE.Mesh;
  t = 0; ph = 0; kick = 0; lean = 0; side = 0;
  blade: THREE.Group;

  constructor() {
    const r = this.root;
    r.add(this.body);
    blobShadow(1.8, r);
    floorGlow(C.cyan, 2.6, 0.45, r, true);
    const jacket = mat(0x2a44b8, { roughness: 0.35, metalness: 0.35, emissive: 0x0a1440 });
    const jacket2 = mat(0x3d5ee0, { roughness: 0.3, metalness: 0.4, emissive: 0x0c1848 });
    const dark = mat(0x23264a, { roughness: 0.5, metalness: 0.3 });
    const armor = mat(0xc9d4f2, { roughness: 0.25, metalness: 0.7 });
    const skin = mat(0xf0c2a0, { roughness: 0.6, metalness: 0 });
    const hair = mat(0x2a3470, { roughness: 0.35, metalness: 0.3, emissive: 0x0a0e2a });
    const cyan = neon(C.cyan), mag = neon(C.magenta);

    const b = this.body;
    // legs
    const leg = (x: number) => {
      const l = group(b, x, 0.95, 0);
      mesh(G.cap(0.13, 0.32), dark, l, 0, -0.25, 0);
      mesh(G.rbox(0.22, 0.16, 0.24, 0.05), armor, l, 0, -0.48, 0.03);
      mesh(G.cap(0.11, 0.28), jacket, l, 0, -0.68, 0);
      mesh(G.rbox(0.26, 0.18, 0.4, 0.07), dark, l, 0, -0.86, 0.06);
      mesh(G.box(0.27, 0.03, 0.41), cyan, l, 0, -0.93, 0.06);
      mesh(G.box(0.03, 0.3, 0.05), cyan, l, x > 0 ? 0.12 : -0.12, -0.25, 0);
      return l;
    };
    this.legL = leg(-0.17); this.legR = leg(0.17);

    this.torso = group(b, 0, 0.95, 0);
    const t = this.torso;
    mesh(G.rbox(0.56, 0.24, 0.36, 0.08), dark, t, 0, 0.05, 0);
    mesh(G.box(0.58, 0.05, 0.38), mag, t, 0, 0.15, 0);
    const chest = mesh(G.rbox(0.66, 0.62, 0.4, 0.14), jacket, t, 0, 0.48, 0);
    chest.scale.set(1, 1, 1);
    mesh(G.rbox(0.5, 0.3, 0.44, 0.1), jacket2, t, 0, 0.66, 0);
    // jacket tails
    for (const sx of [-1, 1]) {
      const tail = mesh(G.rbox(0.28, 0.5, 0.08, 0.03), jacket, t, sx * 0.17, -0.12, -0.2);
      tail.rotation.x = 0.18; tail.rotation.z = sx * 0.12;
      mesh(G.box(0.28, 0.04, 0.1), cyan, tail, 0, -0.24, 0);
      const lapel = mesh(G.box(0.05, 0.5, 0.04), cyan, t, sx * 0.2, 0.48, 0.21);
      lapel.rotation.z = sx * -0.2;
    }
    // core
    mesh(G.cyl(0.13, 0.13, 0.06, 6), armor, t, 0, 0.52, 0.21).rotation.x = Math.PI / 2;
    this.core = mesh(G.oct(0.09), neon(C.cyan), t, 0, 0.52, 0.26);
    halo(C.cyan, 0.7, 0.9, t, 0, 0.52, 0.32);
    // backpack
    mesh(G.rbox(0.42, 0.46, 0.18, 0.06), dark, t, 0, 0.5, -0.27);
    for (const sx of [-1, 1]) {
      mesh(G.cyl(0.06, 0.07, 0.36), armor, t, sx * 0.13, 0.48, -0.38);
      halo(C.magenta, 0.4, 0.9, t, sx * 0.13, 0.28, -0.38);
    }
    // collar
    const collar = mesh(G.cyl(0.3, 0.26, 0.16, 16), jacket2, t, 0, 0.84, 0);
    collar.scale.z = 0.85;
    const cr = mesh(G.tor(0.28, 0.035), mag, t, 0, 0.92, 0);
    cr.rotation.x = Math.PI / 2; cr.scale.y = 0.85;

    // scarf chain
    const sc = group(t, 0.18, 0.9, -0.18); sc.rotation.y = -0.9;
    let parent: THREE.Object3D = sc;
    for (let i = 0; i < 8; i++) {
      const seg = group(parent, 0, 0, i === 0 ? 0 : -0.16);
      const w = 0.26 - i * 0.02;
      mesh(G.box(w, 0.05, 0.18), i % 2 ? mag : neon(0xff7ae8), seg, 0, 0, -0.08);
      this.scarf.push(seg);
      parent = seg;
    }
    halo(C.magenta, 0.6, 0.6, parent, 0, 0, -0.1);

    // arms
    const arm = (sx: number) => {
      const a = group(t, sx * 0.42, 0.7, 0);
      mesh(G.sph(0.17), armor, a, 0, 0.02, 0).scale.set(1.1, 0.8, 1);
      mesh(G.box(0.3, 0.03, 0.3), cyan, a, 0, 0.1, 0);
      mesh(G.cap(0.1, 0.24), jacket, a, 0, -0.2, 0);
      mesh(G.rbox(0.2, 0.26, 0.2, 0.06), armor, a, 0, -0.48, 0);
      mesh(G.box(0.22, 0.04, 0.22), cyan, a, 0, -0.55, 0);
      mesh(G.sph(0.09), dark, a, 0, -0.66, 0);
      return a;
    };
    this.armL = arm(-1); this.armR = arm(1);
    // energy katana
    this.blade = group(this.armR, 0, -0.66, 0.05);
    mesh(G.cyl(0.03, 0.03, 0.25), dark, this.blade, 0, 0, 0.05).rotation.x = Math.PI / 2;
    mesh(G.box(0.16, 0.05, 0.05), armor, this.blade, 0, 0, 0.18);
    mesh(G.box(0.04, 0.08, 1.0), neon(0xbff8ff), this.blade, 0, 0, 0.7);
    mesh(G.box(0.1, 0.16, 1.05), glowMat(C.cyan, 0.4), this.blade, 0, 0, 0.7);
    halo(C.cyan, 0.9, 0.5, this.blade, 0, 0, 0.8);
    this.blade.rotation.x = 0.9;
    // left hand orb
    halo(C.cyan, 0.55, 0.9, this.armL, 0, -0.72, 0.08);

    // head
    this.head = group(t, 0, 1.0, 0);
    const h = this.head;
    mesh(G.sph(0.27, 20), skin, h, 0, 0.2, 0).scale.set(0.95, 1.05, 1);
    mesh(G.sph(0.3, 20), hair, h, 0, 0.3, -0.04).scale.set(1, 0.9, 1.02);
    // spiky hair
    const spikes: [number, number, number, number, number][] = [
      [0, 0.55, 0.05, 0.3, 0], [0.16, 0.5, 0, 0.2, -0.5], [-0.16, 0.5, 0, 0.2, 0.5],
      [0.08, 0.5, -0.18, -0.6, -0.2], [-0.1, 0.48, -0.2, -0.7, 0.3], [0.22, 0.36, -0.12, -0.3, -1], [-0.22, 0.36, -0.12, -0.3, 1],
      [0.05, 0.45, 0.22, 1.1, -0.2],
    ];
    for (const [x, y, z, rx, rz] of spikes) {
      const s = mesh(G.cone(0.1, 0.32, 6), hair, h, x, y, z);
      s.rotation.set(rx, 0, rz);
    }
    const streak = mesh(G.cone(0.05, 0.3, 5), cyan, h, 0.12, 0.52, 0.12);
    streak.rotation.set(0.6, 0, -0.4);
    // visor
    const visor = mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.12, 20, 1, true, -1.2, 2.4), new THREE.MeshBasicMaterial({ color: C.cyan, toneMapped: false, side: THREE.DoubleSide }), h, 0, 0.22, 0.01);
    visor.renderOrder = 1;
    mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 20, 1, true, -1.2, 2.4), new THREE.MeshBasicMaterial({ color: 0xe8fdff, toneMapped: false, side: THREE.DoubleSide }), h, 0, 0.23, 0.01);
    halo(C.cyan, 0.8, 0.55, h, 0, 0.22, 0.3);
    // mask
    mesh(G.rbox(0.3, 0.1, 0.2, 0.05), jacket2, h, 0, 0.05, 0.17);
    for (const sx of [-1, 1]) {
      mesh(G.cyl(0.08, 0.08, 0.06), armor, h, sx * 0.29, 0.22, 0).rotation.z = Math.PI / 2;
      mesh(G.cyl(0.04, 0.04, 0.07), mag, h, sx * 0.3, 0.22, 0).rotation.z = Math.PI / 2;
    }

    // holo drone sidekick
    this.drone = group(r, 0.95, 2.2, -0.2);
    const d = this.drone;
    mesh(G.sph(0.17), armor, d).scale.set(1.2, 0.85, 1.1);
    mesh(G.sph(0.08), cyan, d, 0, 0, 0.16);
    const dr = mesh(G.tor(0.27, 0.02), mag, d); dr.rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) mesh(G.box(0.18, 0.03, 0.12), dark, d, sx * 0.28, 0, 0);
    halo(C.cyan, 0.9, 0.6, d);
    this.shield = makeShield(r, 1.35, 1.1);
  }

  fire() { this.kick = 1; }

  update(dt: number, speed: number, vx: number, vz: number) {
    this.t += dt;
    const mv = Math.min(1, speed / 5);
    this.ph += dt * (4 + speed * 2.2);
    const sw = Math.sin(this.ph) * 0.8 * mv;
    this.legL.rotation.x = sw; this.legR.rotation.x = -sw;
    this.kick = Math.max(0, this.kick - dt * 6);
    this.armL.rotation.x = -1.2 - this.kick * 0.4 + Math.sin(this.t * 3) * 0.05;
    this.armL.rotation.z = -0.15;
    this.armR.rotation.x = -sw * 0.6 - 0.25;
    this.armR.rotation.z = 0.2;
    this.lean += (mv * 0.28 - this.lean) * Math.min(1, dt * 10);
    this.side += (vx * 0.02 - this.side) * Math.min(1, dt * 8);
    this.body.rotation.x = this.lean;
    this.body.rotation.z = -this.side * 0 + Math.sin(this.ph) * 0.04 * mv;
    this.body.position.y = Math.abs(Math.sin(this.ph)) * 0.08 * mv + Math.sin(this.t * 2.5) * 0.015;
    this.torso.rotation.y = sw * 0.15;
    this.head.rotation.y = Math.sin(this.t * 1.3) * 0.12 * (1 - mv);
    this.scarf.forEach((s, i) => {
      s.rotation.x = (i === 0 ? -0.35 + mv * 0.4 : 0.06) + Math.sin(this.t * 8 - i * 0.8) * (0.12 + mv * 0.1);
      s.rotation.y = Math.sin(this.t * 5 - i) * 0.15;
    });
    this.core.rotation.y += dt * 4;
    this.drone.position.set(0.95 + Math.sin(this.t * 1.2) * 0.15, 2.25 + Math.sin(this.t * 2.4) * 0.12, -0.25 - vz * 0.02);
    this.drone.children[2].rotation.y += dt * 3;
  }
}

export class Neko implements Hero {
  root = new THREE.Group();
  body = new THREE.Group();
  head: THREE.Group;
  legs: THREE.Group[] = [];
  tail: THREE.Group[] = [];
  ears: THREE.Group[] = [];
  shield: THREE.Mesh;
  t = 0; ph = 0; kick = 0; lean = 0;
  torso: THREE.Group;

  constructor() {
    const r = this.root;
    r.add(this.body);
    blobShadow(1.8, r);
    floorGlow(C.magenta, 2.6, 0.5, r, true);
    const white = mat(0xf4f6ff, { roughness: 0.3, metalness: 0.2, emissive: 0x1a1a2a });
    const chrome = mat(0xd8e0f8, { roughness: 0.25, metalness: 0.6 });
    const magenta = mat(0xff3cb8, { roughness: 0.3, metalness: 0.3, emissive: 0x5a0040 });
    const dark = mat(0x1c1640, { roughness: 0.3, metalness: 0.4 });
    const cyan = neon(C.cyan), pink = neon(0xff5fc8);

    this.torso = group(this.body, 0, 0.62, 0);
    const t = this.torso;
    mesh(G.sph(0.42, 20), white, t).scale.set(0.95, 0.85, 1.3);
    mesh(G.sph(0.36, 18), magenta, t, 0, 0.1, -0.05).scale.set(1.05, 0.75, 1.15);
    mesh(G.box(0.08, 0.05, 0.8), cyan, t, 0, 0.37, -0.05);
    // chest plate
    mesh(G.sph(0.26, 16), white, t, 0, -0.02, 0.34).scale.set(1, 0.95, 0.7);
    mesh(G.oct(0.08), pink, t, 0, -0.02, 0.54);
    halo(C.magenta, 0.5, 0.9, t, 0, -0.02, 0.6);
    // collar
    const col = mesh(G.tor(0.3, 0.05), magenta, t, 0, 0.22, 0.32);
    col.rotation.x = Math.PI / 2 - 0.5;
    mesh(G.sph(0.07), neon(C.gold), t, 0, 0.12, 0.6);
    // jet pods
    for (const sx of [-1, 1]) {
      mesh(G.cyl(0.08, 0.1, 0.4), chrome, t, sx * 0.36, 0.12, -0.2).rotation.x = Math.PI / 2;
      halo(C.cyan, 0.45, 0.9, t, sx * 0.36, 0.12, -0.45);
    }
    // legs
    for (const [x, z] of [[-0.22, 0.3], [0.22, 0.3], [-0.22, -0.3], [0.22, -0.3]]) {
      const l = group(t, x, -0.15, z);
      mesh(G.cap(0.1, 0.22), white, l, 0, -0.17, 0);
      mesh(G.cyl(0.11, 0.11, 0.08), magenta, l, 0, -0.22, 0);
      mesh(G.sph(0.13), chrome, l, 0, -0.38, 0.04).scale.set(1, 0.7, 1.2);
      mesh(G.box(0.14, 0.03, 0.05), cyan, l, 0, -0.36, 0.19);
      this.legs.push(l);
    }
    // head
    this.head = group(t, 0, 0.55, 0.38);
    const h = this.head;
    mesh(G.sph(0.46, 24), white, h).scale.set(1.12, 0.95, 0.95);
    mesh(G.sph(0.47, 20), magenta, h, 0, 0.02, -0.1).scale.set(1.12, 0.8, 0.85);
    mesh(G.oct(0.07), cyan, h, 0, 0.3, 0.36);
    // visor face plate
    mesh(G.sph(0.4, 20), dark, h, 0, 0.04, 0.13).scale.set(1.05, 0.55, 0.88);
    for (const sx of [-1, 1]) {
      const eye = mesh(G.sph(0.1, 12), cyan, h, sx * 0.17, 0.04, 0.45);
      eye.scale.set(0.85, 1.25, 0.4);
      mesh(G.sph(0.03, 8), neon(0xffffff), h, sx * 0.17 + 0.03, 0.09, 0.49);
      halo(C.cyan, 0.45, 0.7, h, sx * 0.17, 0.04, 0.5);
      // blush
      mesh(G.sph(0.05, 8), pink, h, sx * 0.3, -0.1, 0.4).scale.set(1.3, 0.6, 0.4);
      // whiskers
      for (let i = 0; i < 2; i++) {
        const w = mesh(G.box(0.3, 0.015, 0.015), pink, h, sx * 0.55, -0.1 - i * 0.07, 0.25);
        w.rotation.z = sx * (i ? -0.15 : 0.12);
      }
      // ear
      const e = group(h, sx * 0.27, 0.32, 0.02); e.scale.setScalar(1.2);
      e.rotation.z = -sx * 0.35;
      mesh(G.cone(0.18, 0.38, 4), white, e, 0, 0.15, 0).rotation.y = Math.PI / 4;
      mesh(G.cone(0.1, 0.24, 4), magenta, e, 0, 0.12, 0.08).rotation.y = Math.PI / 4;
      const tip = mesh(G.cone(0.1, 0.2, 4), pink, e, 0, 0.36, 0);
      tip.rotation.y = Math.PI / 4;
      mesh(G.cone(0.14, 0.26, 4), glowMat(0xff5fc8, 0.35), e, 0, 0.38, 0).rotation.y = Math.PI / 4;
      halo(0xff5fc8, 0.55, 0.8, e, 0, 0.4, 0);
      this.ears.push(e);
    }
    mesh(G.sph(0.035, 8), pink, h, 0, -0.08, 0.47);
    // tail
    let parent: THREE.Object3D = group(t, 0, 0.12, -0.5);
    for (let i = 0; i < 7; i++) {
      const s = group(parent, 0, 0, i === 0 ? 0 : -0.14);
      const rr = 0.09 - i * 0.006;
      mesh(G.sph(rr, 10), i < 2 ? chrome : (i % 2 ? pink : cyan), s);
      mesh(G.sph(rr * 1.8, 8), glowMat(i % 2 ? C.magenta : C.cyan, 0.25), s);
      this.tail.push(s);
      parent = s;
    }
    halo(C.magenta, 0.8, 0.8, parent);
    this.shield = makeShield(r, 1.2, 0.8);
  }

  fire() { this.kick = 1; }

  update(dt: number, speed: number, _vx: number, _vz: number) {
    this.t += dt;
    const mv = Math.min(1, speed / 6);
    this.ph += dt * (6 + speed * 2.4);
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.9 * mv; });
    this.kick = Math.max(0, this.kick - dt * 6);
    this.lean += (mv * 0.15 - this.lean) * Math.min(1, dt * 10);
    this.body.rotation.x = this.lean;
    this.body.position.y = Math.abs(Math.sin(this.ph)) * 0.12 * mv;
    this.head.rotation.z = Math.sin(this.t * 2) * 0.08;
    this.head.rotation.x = -this.kick * 0.15;
    this.tail.forEach((s, i) => {
      s.rotation.x = (i === 0 ? 0.9 - mv * 0.6 : 0.12) + Math.sin(this.t * 4 - i * 0.6) * 0.08;
      s.rotation.y = Math.sin(this.t * 5 - i * 0.7) * 0.25;
    });
    this.ears.forEach((e, i) => { e.rotation.x = Math.sin(this.t * 3 + i) * 0.06 - mv * 0.2; });
  }
}

// ---------- enemies ----------
export type EnemyKind = "slime" | "drone" | "brute" | "mini" | "boss";

export interface EnemyModel {
  root: THREE.Group;
  body: THREE.Group;
  mats: THREE.MeshStandardMaterial[];
  base: THREE.Color[];
  anim(t: number, dt: number): void;
  color: number;
  height: number;
}

function track(list: THREE.MeshStandardMaterial[], m: THREE.MeshStandardMaterial) { list.push(m); return m; }

export function makeEnemy(kind: EnemyKind, variant = 0): EnemyModel {
  const root = new THREE.Group();
  const body = group(root);
  const mats: THREE.MeshStandardMaterial[] = [];
  let anim: (t: number, dt: number) => void = () => {};
  let color = C.magenta as number, height = 1;

  if (kind === "slime") {
    color = variant % 2 ? C.lime : C.magenta;
    const m = track(mats, mat(color, { emissive: color, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }));
    const blob = mesh(G.sph(0.5, 18), m, body, 0, 0.42, 0);
    blob.scale.set(1.1, 0.85, 1.1);
    const inner = mesh(G.oct(0.18), neon(0xffffff), body, 0, 0.45, 0);
    for (const sx of [-1, 1]) {
      mesh(G.sph(0.09, 8), neon(0x100820), body, sx * 0.17, 0.52, 0.48).scale.set(1, 1.3, 0.5);
      mesh(G.sph(0.03, 6), neon(0xffffff), body, sx * 0.17 + 0.02, 0.56, 0.53);
    }
    mesh(G.cyl(0.02, 0.02, 0.25, 6), neon(color), body, 0, 0.95, 0);
    mesh(G.sph(0.07, 8), neon(C.gold), body, 0, 1.1, 0);
    halo(color, 2.0, 0.45, body, 0, 0.5, 0);
    floorGlow(color, 1.8, 0.4, root);
    anim = (t) => { inner.rotation.y = t * 3; };
    height = 1.1;
  } else if (kind === "drone") {
    color = C.red;
    const m = track(mats, mat(0x5a6090, { metalness: 0.5, roughness: 0.3, emissive: 0x1a1030 }));
    const hull = mesh(G.cone(0.55, 1.0, 3), m, body, 0, 0, 0);
    hull.rotation.x = Math.PI / 2; hull.scale.set(1.3, 1, 0.6);
    const edge = mesh(G.cone(0.6, 1.08, 3), glowMat(C.red, 0.45), body);
    edge.rotation.x = Math.PI / 2; edge.scale.set(1.3, 1, 0.62);
    mesh(G.sph(0.22, 12), m, body, 0, 0.12, -0.05);
    mesh(G.sph(0.13, 10), neon(0xff3050), body, 0, 0.2, 0.12);
    halo(C.red, 1.3, 1, body, 0, 0.22, 0.18);
    for (const sx of [-1, 1]) mesh(G.box(0.06, 0.06, 0.8), neon(C.red), body, sx * 0.3, 0.05, -0.05).rotation.y = -sx * 0.55;
    for (const sx of [-1, 1]) {
      halo(C.cyan, 0.5, 0.9, body, sx * 0.45, 0, -0.5);
      mesh(G.box(0.08, 0.08, 0.3), neon(C.cyan), body, sx * 0.45, 0, -0.45);
    }
    body.position.y = 1.3;
    floorGlow(C.red, 1.4, 0.35, root);
    anim = (t) => { body.position.y = 1.3 + Math.sin(t * 6) * 0.12; body.rotation.z = Math.sin(t * 4) * 0.2; };
    height = 1.8;
  } else {
    const big = kind === "boss" ? 2.3 : kind === "mini" ? 1.7 : 1;
    color = kind === "boss" ? C.red : C.violet;
    const purple = track(mats, mat(kind === "boss" ? 0x6a2aa8 : 0x7a40d0, { metalness: 0.45, roughness: 0.3, emissive: 0x24084a }));
    const gold = track(mats, mat(0xe0a020, { metalness: 0.8, roughness: 0.25, emissive: 0x2a1800 }));
    const dark = track(mats, mat(0x2e2850, { metalness: 0.5, roughness: 0.4 }));
    const glow = kind === "boss" ? C.red : kind === "mini" ? C.magenta : C.gold;
    const g = group(body);
    g.scale.setScalar(big);
    const legs: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const l = group(g, sx * 0.3, 0.75, 0);
      mesh(G.rbox(0.36, 0.7, 0.4, 0.08), dark, l, 0, -0.35, 0);
      mesh(G.rbox(0.42, 0.2, 0.55, 0.06), purple, l, 0, -0.66, 0.06);
      mesh(G.rbox(0.3, 0.2, 0.1, 0.03), gold, l, 0, -0.3, 0.22);
      legs.push(l);
    }
    const torso = group(g, 0, 0.8, 0);
    mesh(G.rbox(1.1, 0.85, 0.75, 0.16), purple, torso, 0, 0.45, 0);
    mesh(G.rbox(0.9, 0.25, 0.8, 0.08), gold, torso, 0, 0.75, 0);
    mesh(G.oct(0.18), neon(glow), torso, 0, 0.42, 0.4);
    halo(glow, 1.2, 0.9, torso, 0, 0.42, 0.5);
    const head = group(torso, 0, 1.05, 0.05);
    mesh(G.rbox(0.55, 0.42, 0.5, 0.1), dark, head);
    mesh(G.box(0.42, 0.08, 0.05), neon(kind === "brute" ? C.cyan : C.red), head, 0, 0.03, 0.26);
    halo(kind === "brute" ? C.cyan : C.red, 0.8, 0.8, head, 0, 0.03, 0.32);
    for (const sx of [-1, 1]) {
      const horn = mesh(G.cone(0.07, kind === "brute" ? 0.25 : 0.5, 6), gold, head, sx * 0.25, 0.25, 0);
      horn.rotation.z = -sx * 0.5;
    }
    const arms: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const a = group(torso, sx * 0.75, 0.75, 0);
      mesh(G.sph(0.32, 12), gold, a).scale.set(1.1, 0.8, 1);
      mesh(G.rbox(0.32, 0.6, 0.34, 0.08), purple, a, sx * 0.05, -0.4, 0);
      mesh(G.rbox(0.42, 0.38, 0.42, 0.1), dark, a, sx * 0.05, -0.85, 0.05);
      mesh(G.box(0.44, 0.06, 0.44), neon(glow), a, sx * 0.05, -0.8, 0.05);
      if (kind !== "brute") {
        const sp = mesh(G.cone(0.1, 0.4, 6), neon(glow), a, sx * 0.1, 0.35, 0);
        sp.rotation.z = -sx * 0.4;
      }
      arms.push(a);
    }
    if (kind === "boss") {
      const ring = mesh(G.tor(0.9, 0.03), neon(C.red), torso, 0, 0.7, -0.5);
      const crown = mesh(G.oct(0.2), neon(C.gold), head, 0, 0.55, 0);
      halo(C.gold, 1, 0.9, head, 0, 0.55, 0);
      for (const sx of [-1, 1]) {
        mesh(G.cyl(0.12, 0.15, 0.7), dark, torso, sx * 0.45, 1.05, -0.3).rotation.x = Math.PI / 2;
        halo(C.red, 0.6, 1, torso, sx * 0.45, 1.05, 0.08);
      }
      anim = (t) => {
        ring.rotation.z = t * 1.5; crown.rotation.y = t * 2;
        legs[0].rotation.x = Math.sin(t * 3) * 0.25; legs[1].rotation.x = -Math.sin(t * 3) * 0.25;
        arms[0].rotation.x = -0.3 + Math.sin(t * 3) * 0.2; arms[1].rotation.x = -0.3 - Math.sin(t * 3) * 0.2;
      };
    } else {
      anim = (t) => {
        legs[0].rotation.x = Math.sin(t * 5) * 0.4; legs[1].rotation.x = -Math.sin(t * 5) * 0.4;
        arms[0].rotation.x = -Math.sin(t * 5) * 0.4; arms[1].rotation.x = Math.sin(t * 5) * 0.4;
      };
    }
    floorGlow(color, 2.6 * big, 0.4, root, true);
    blobShadow(2.2 * big, root);
    height = 2.3 * big;
  }
  return { root, body, mats, base: mats.map((m) => m.emissive.clone()), anim, color, height };
}
