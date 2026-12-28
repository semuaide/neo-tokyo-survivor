import * as THREE from "three";
import { glowMat, haloTex } from "./kit";

export class Particles {
  n = 900;
  pos: Float32Array; col: Float32Array; vel: Float32Array; life: Float32Array; max: Float32Array; base: Float32Array;
  pts: THREE.Points;
  i = 0;
  constructor(parent: THREE.Object3D) {
    this.pos = new Float32Array(this.n * 3); this.col = new Float32Array(this.n * 3); this.base = new Float32Array(this.n * 3);
    this.vel = new Float32Array(this.n * 3); this.life = new Float32Array(this.n); this.max = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) this.pos[i * 3 + 1] = -100;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.42, map: haloTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 6;
    parent.add(this.pts);
  }
  burst(x: number, y: number, z: number, color: number, count: number, speed = 6, life = 0.5) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.i; this.i = (this.i + 1) % this.n;
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 - 0.2, s = speed * (0.3 + Math.random() * 0.8);
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = Math.cos(a) * Math.cos(e) * s; this.vel[i * 3 + 1] = Math.sin(e) * s + 1.5; this.vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * s;
      const w = Math.random() < 0.25;
      this.base[i * 3] = w ? 1 : c.r; this.base[i * 3 + 1] = w ? 1 : c.g; this.base[i * 3 + 2] = w ? 1 : c.b;
      this.life[i] = this.max[i] = life * (0.5 + Math.random() * 0.7);
    }
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const j = i * 3;
      if (this.life[i] <= 0) { this.pos[j + 1] = -100; continue; }
      this.vel[j + 1] -= 9 * dt;
      const d = 1 - Math.min(0.9, dt * 2.5);
      this.vel[j] *= d; this.vel[j + 2] *= d;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] = Math.max(0.05, this.pos[j + 1] + this.vel[j + 1] * dt); this.pos[j + 2] += this.vel[j + 2] * dt;
      const f = this.life[i] / this.max[i];
      this.col[j] = this.base[j] * f; this.col[j + 1] = this.base[j + 1] * f; this.col[j + 2] = this.base[j + 2] * f;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
  }
}

interface Timed { o: THREE.Object3D; t: number; d: number; fn: (k: number, o: THREE.Object3D) => void; }

export class Fx {
  list: Timed[] = [];
  shards: { o: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
  shardG = new THREE.TetrahedronGeometry(0.14);
  shardM = new Map<number, THREE.MeshBasicMaterial>();
  constructor(public parent: THREE.Object3D) {}
  add(o: THREE.Object3D, d: number, fn: (k: number, o: THREE.Object3D) => void) {
    this.parent.add(o); fn(0, o); this.list.push({ o, t: 0, d, fn });
  }
  ring(x: number, z: number, color: number, r0: number, r1: number, d = 0.4, y = 0.15, thick = 0.18) {
    const m = new THREE.Mesh(new THREE.RingGeometry(1 - thick, 1, 48).rotateX(-Math.PI / 2), glowMat(color, 1));
    m.position.set(x, y, z); m.renderOrder = 5;
    this.add(m, d, (k) => { const s = r0 + (r1 - r0) * (1 - (1 - k) * (1 - k)); m.scale.set(s, 1, s); (m.material as THREE.MeshBasicMaterial).opacity = 1 - k; });
  }
  sphere(x: number, y: number, z: number, color: number, r1: number, d = 0.35) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), glowMat(color, 0.3));
    m.position.set(x, y, z);
    this.add(m, d, (k) => { m.scale.setScalar(0.2 + r1 * k); (m.material as THREE.MeshBasicMaterial).opacity = 0.3 * (1 - k); });
  }
  shatter(x: number, y: number, z: number, color: number, n: number, scale = 1) {
    let m = this.shardM.get(color);
    if (!m) { m = new THREE.MeshBasicMaterial({ color, toneMapped: false }); this.shardM.set(color, m); }
    for (let i = 0; i < n; i++) {
      const o = new THREE.Mesh(this.shardG, m);
      o.position.set(x, y, z); o.scale.setScalar(scale * (0.6 + Math.random()));
      this.parent.add(o);
      this.shards.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * 9, 3 + Math.random() * 5, (Math.random() - 0.5) * 9), t: 0.6 });
    }
  }
  lightning(pts: THREE.Vector3[], color: number, d = 0.22) {
    const g = new THREE.Group();
    const core = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = glowMat(color, 0.55);
    const build = () => {
      g.clear();
      for (let s = 0; s < pts.length - 1; s++) {
        const a = pts[s], b = pts[s + 1];
        const len = a.distanceTo(b);
        const steps = Math.max(3, Math.floor(len * 2.2));
        let prev = a.clone();
        for (let i = 1; i <= steps; i++) {
          const p = a.clone().lerp(b, i / steps);
          if (i < steps) { p.x += (Math.random() - 0.5) * 0.7; p.y += (Math.random() - 0.5) * 0.6; p.z += (Math.random() - 0.5) * 0.7; }
          const dir = p.clone().sub(prev); const l = dir.length();
          const mid = prev.clone().addScaledVector(dir, 0.5);
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          const c1 = new THREE.Mesh(segG, core); c1.position.copy(mid); c1.quaternion.copy(q); c1.scale.set(0.045, l + 0.05, 0.045);
          const c2 = new THREE.Mesh(segG, glow); c2.position.copy(mid); c2.quaternion.copy(q); c2.scale.set(0.16, l + 0.1, 0.16);
          g.add(c1, c2);
          if (i % 3 === 1) {
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
            sp.position.copy(p); sp.scale.setScalar(0.9); g.add(sp);
          }
          prev = p;
        }
      }
    };
    build();
    let flick = 0;
    this.add(g, d, (k) => {
      if (k > 0.4 && flick === 0) { flick = 1; build(); }
      core.opacity = 1 - k * 0.7; glow.opacity = 0.55 * (1 - k);
    });
  }
  slashArc(x: number, z: number, ang: number, color: number, r = 2.2) {
    const g = new THREE.Group(); g.position.set(x, 0.8, z); g.rotation.y = ang;
    const m1 = glowMat(color, 0.9), m2 = glowMat(0xffffff, 1);
    for (let i = 0; i < 3; i++) {
      const a = new THREE.Mesh(new THREE.RingGeometry(r * 0.7 + i * 0.25, r * 0.8 + i * 0.25, 24, 1, -1.1, 2.2).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), i === 1 ? m2 : m1);
      g.add(a);
    }
    this.add(g, 0.28, (k) => { g.scale.setScalar(0.6 + k * 0.7); m1.opacity = 0.9 * (1 - k); m2.opacity = 1 - k; });
  }
  update(dt: number) {
    this.list = this.list.filter((f) => {
      f.t += dt;
      const k = Math.min(1, f.t / f.d);
      f.fn(k, f.o);
      if (k >= 1) { this.parent.remove(f.o); return false; }
      return true;
    });
    this.shards = this.shards.filter((s) => {
      s.t -= dt;
      s.v.y -= 16 * dt;
      s.o.position.addScaledVector(s.v, dt);
      if (s.o.position.y < 0.1) { s.o.position.y = 0.1; s.v.y *= -0.4; s.v.x *= 0.6; s.v.z *= 0.6; }
      s.o.rotation.x += dt * 10; s.o.rotation.z += dt * 7;
      if (s.t < 0.2) s.o.scale.multiplyScalar(0.9);
      if (s.t <= 0) { this.parent.remove(s.o); return false; }
      return true;
    });
  }
}
const segG = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
