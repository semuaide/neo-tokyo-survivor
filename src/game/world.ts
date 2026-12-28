import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { C, G, canvasTex, flatRing, floorGlow, glowMat, group, halo, haloTex, mat, mesh, neon, seeded } from "./kit";

export const ARENA_R = 13;

function skyTexture() {
  return canvasTex(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#05030f");
    g.addColorStop(0.28, "#120a33");
    g.addColorStop(0.42, "#2a0f55");
    g.addColorStop(0.5, "#7a1d7e");
    g.addColorStop(0.54, "#c2357f");
    g.addColorStop(0.6, "#2a1048");
    g.addColorStop(1, "#0a0618");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = seeded(7);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(220,230,255,${0.2 + r() * 0.7})`;
      const s = r() * 1.6 + 0.4;
      c.fillRect(r() * w, r() * h * 0.4, s, s);
    }
  });
}

function windowTexture(seed: number, tint: string[]) {
  return canvasTex(128, 256, (c, w, h) => {
    const r = seeded(seed);
    c.fillStyle = "#000"; c.fillRect(0, 0, w, h);
    const style = seed % 3;
    for (let y = 4; y < h; y += 10) {
      const rowOn = r() < 0.55;
      for (let x = 4; x < w; x += style === 1 ? 30 : 12) {
        if (rowOn && r() < 0.62) {
          c.fillStyle = tint[Math.floor(r() * tint.length)];
          c.globalAlpha = 0.45 + r() * 0.55;
          c.fillRect(x, y, style === 1 ? 26 : style === 2 ? 3 : 8, style === 2 ? 8 : 4);
        }
      }
    }
    c.globalAlpha = 1;
    c.fillStyle = tint[0];
    c.fillRect(0, 0, 3, h);
    c.fillRect(w - 3, 0, 3, h);
  });
}

function floorTexture() {
  return canvasTex(1024, 1024, (c, w, h) => {
    const r = seeded(11);
    c.fillStyle = "#0d0b1e"; c.fillRect(0, 0, w, h);
    const n = 16, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 14 + r() * 12;
      c.fillStyle = `rgb(${v},${v * 0.85},${v * 2.1})`;
      c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      c.strokeStyle = "rgba(120,140,255,0.10)";
      c.strokeRect(i * s + 8, j * s + 8, s - 16, s - 16);
    }
  });
}

function circuitTexture() {
  return canvasTex(1024, 1024, (c, w, h) => {
    const r = seeded(21);
    c.fillStyle = "#000"; c.fillRect(0, 0, w, h);
    const n = 16, s = w / n;
    c.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      c.strokeStyle = i % 4 === 0 ? "rgba(34,232,255,0.75)" : "rgba(34,232,255,0.22)";
      c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, h); c.stroke();
      c.strokeStyle = i % 4 === 0 ? "rgba(255,43,214,0.7)" : "rgba(120,90,255,0.2)";
      c.beginPath(); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke();
    }
    c.lineWidth = 3;
    for (let k = 0; k < 70; k++) {
      let x = Math.floor(r() * n) * s + s / 2, y = Math.floor(r() * n) * s + s / 2;
      c.strokeStyle = k % 2 ? "rgba(255,43,214,0.85)" : "rgba(34,232,255,0.85)";
      c.fillStyle = c.strokeStyle;
      c.beginPath(); c.moveTo(x, y);
      for (let q = 0; q < 3; q++) {
        const d = Math.floor(r() * 4);
        const len = s * (0.5 + Math.floor(r() * 2));
        if (d === 0) x += len; else if (d === 1) x -= len; else if (d === 2) y += len; else { x += len * 0.7; y += len * 0.7; }
        c.lineTo(x, y);
      }
      c.stroke();
      c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill();
    }
  });
}

function signTexture(text: string, color: string, vertical = false, icon = 0) {
  const w = vertical ? 128 : 384, h = vertical ? 384 : 128;
  return canvasTex(w, h, (c) => {
    c.fillStyle = "rgba(10,4,30,0.55)"; c.fillRect(0, 0, w, h);
    c.strokeStyle = color; c.lineWidth = 6; c.shadowColor = color; c.shadowBlur = 18;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = color;
    c.textAlign = "center"; c.textBaseline = "middle";
    if (vertical) {
      c.font = "900 64px Orbitron, sans-serif";
      [...text].slice(0, 4).forEach((ch, i) => c.fillText(ch, w / 2, 64 + i * 86));
    } else if (icon === 1) {
      c.beginPath(); c.arc(70, 64, 34, 0, Math.PI * 2); c.stroke();
      c.font = "900 46px Orbitron, sans-serif"; c.fillText(text, 230, 66);
    } else {
      c.font = "900 54px Orbitron, sans-serif"; c.fillText(text, w / 2, 66);
    }
    c.shadowBlur = 0;
    c.fillStyle = "rgba(0,0,0,0.25)";
    for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
  });
}

function barrierTexture() {
  const t = canvasTex(256, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.25, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = 2;
    for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 28) {
      c.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.lineTo(x + 16 + Math.cos(a) * 13, y + 14 + Math.sin(a) * 13); }
      c.closePath(); c.stroke();
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(18, 1);
  return t;
}

export class World {
  scene = new THREE.Scene();
  city = new THREE.Group();
  pad = new THREE.Group();
  barrier: THREE.Mesh;
  barrierMat: THREE.MeshBasicMaterial;
  edge: THREE.Mesh;
  signs: THREE.Mesh[] = [];
  traffic: { o: THREE.Object3D; a: number; r: number; y: number; sp: number }[] = [];
  drones: { o: THREE.Group; a: number; r: number; y: number; sp: number }[] = [];
  embers: THREE.Points;
  emberV: Float32Array;
  floorMat: THREE.MeshStandardMaterial;
  key: THREE.DirectionalLight;
  t = 0;

  constructor(renderer: THREE.WebGLRenderer) {
    const s = this.scene;
    s.fog = new THREE.FogExp2(0x2a1452, 0.011);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 16), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
    sky.renderOrder = -10;
    s.add(sky);

    // environment for reflections
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x3a2a78, side: THREE.BackSide }));
    env.add(envSky);
    const panel = (col: number, x: number, y: number, z: number, w = 6, h = 1) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(4), side: THREE.DoubleSide }));
      p.position.set(x, y, z); p.lookAt(0, 0, 0); env.add(p);
    };
    panel(C.cyan, -8, 3, 2); panel(C.magenta, 8, 3, -2); panel(C.gold, 0, 8, 4, 4, 2); panel(C.violet, 0, 2, -8, 8, 1.5); panel(C.cyan, 3, 6, -6, 2, 4);
    s.environment = pm.fromScene(env, 0.03).texture;
    s.environmentIntensity = 1.1;
    pm.dispose();

    s.add(new THREE.HemisphereLight(0x8a7cff, 0x1a0a30, 1.3));
    this.key = new THREE.DirectionalLight(0xffc46a, 2.2);
    this.key.position.set(6, 14, 10);
    s.add(this.key);
    const rimC = new THREE.DirectionalLight(C.cyan, 2.4); rimC.position.set(-10, 6, -8); s.add(rimC);
    const rimM = new THREE.DirectionalLight(C.magenta, 2.2); rimM.position.set(10, 5, -8); s.add(rimM);

    // Rooftop arena
    const ft = floorTexture();
    const ct = circuitTexture();
    this.floorMat = new THREE.MeshStandardMaterial({ map: ft, emissiveMap: ct, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.28, metalness: 0.55 });
    const floor = mesh(new THREE.CircleGeometry(ARENA_R + 1.2, 72).rotateX(-Math.PI / 2), this.floorMat, s);
    floor.receiveShadow = true;
    const body = mat(0x15102c, { roughness: 0.5, metalness: 0.6 });
    mesh(new THREE.CylinderGeometry(ARENA_R + 1.2, ARENA_R + 0.6, 60, 72, 1, true), body, s, 0, -30, 0);
    const lip = mesh(new THREE.TorusGeometry(ARENA_R + 1.2, 0.18, 8, 96), neon(C.cyan), s, 0, 0.05, 0);
    lip.rotation.x = Math.PI / 2;
    const lip2 = mesh(new THREE.TorusGeometry(ARENA_R + 1.15, 0.12, 6, 96), neon(C.magenta), s, 0, -1.4, 0);
    lip2.rotation.x = Math.PI / 2;

    this.edge = flatRing(ARENA_R - 0.25, ARENA_R, C.magenta, 0.9, s);
    flatRing(ARENA_R - 1.0, ARENA_R - 0.92, C.cyan, 0.5, s);
    this.barrierMat = new THREE.MeshBasicMaterial({ map: barrierTexture(), color: C.magenta, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.barrier = mesh(new THREE.CylinderGeometry(ARENA_R + 0.6, ARENA_R + 0.6, 2.6, 96, 1, true), this.barrierMat, s, 0, 1.3, 0);
    this.barrier.renderOrder = 3;

    // pylons
    const pylonM = mat(0x221a44, { metalness: 0.7, roughness: 0.3 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const p = group(s, Math.cos(a) * (ARENA_R + 0.8), 0, Math.sin(a) * (ARENA_R + 0.8));
      p.rotation.y = -a;
      mesh(G.rbox(0.6, 2.4, 0.6, 0.1), pylonM, p, 0, 1.2, 0);
      const col = i % 2 ? C.cyan : C.magenta;
      mesh(G.box(0.66, 0.12, 0.66), neon(col), p, 0, 2.3, 0);
      mesh(G.box(0.12, 1.6, 0.64), neon(col), p, -0.3, 1.2, 0);
      halo(col, 1.8, 0.7, p, 0, 2.6, 0);
      mesh(G.oct(0.22), neon(col), p, 0, 2.75, 0);
    }

    // center pad
    s.add(this.pad);
    const padM = mat(0x1c1640, { metalness: 0.7, roughness: 0.25 });
    mesh(G.cyl(3.4, 3.6, 0.08, 48), padM, this.pad, 0, 0.04, 0);
    const r1 = flatRing(3.25, 3.45, C.cyan, 1, this.pad); r1.position.y = 0.1;
    const r2 = flatRing(2.5, 2.58, C.magenta, 0.9, this.pad); r2.position.y = 0.1;
    const r3 = flatRing(1.2, 1.26, C.gold, 0.8, this.pad); r3.position.y = 0.1;
    const pg = floorGlow(C.cyan, 9, 0.35, this.pad); pg.position.y = 0.11;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tick = mesh(G.box(0.5, 0.02, 0.08), neon(i % 2 ? C.magenta : C.cyan), this.pad, Math.cos(a) * 2.9, 0.1, Math.sin(a) * 2.9);
      tick.rotation.y = -a;
    }

    s.add(this.city);
    this.buildCity();

    // embers
    const N = 260;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    this.emberV = new Float32Array(N);
    const palette = [C.cyan, C.magenta, C.gold, C.violet].map((c) => new THREE.Color(c));
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 26;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 16; pos[i * 3 + 2] = Math.sin(a) * r;
      const c = palette[i % 4]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      this.emberV[i] = 0.6 + Math.random() * 1.6;
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    eg.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.embers = new THREE.Points(eg, new THREE.PointsMaterial({ size: 0.28, map: haloTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.embers.frustumCulled = false;
    s.add(this.embers);
  }

  buildCity() {
    const r = seeded(42);
    const tints = [
      ["#22e8ff", "#7af4ff", "#ff2bd6"],
      ["#ff2bd6", "#ff8ae8", "#9b5cff"],
      ["#ffc23a", "#ffe08a", "#22e8ff"],
      ["#9b5cff", "#22e8ff", "#ff4fa3"],
    ];
    const buckets: THREE.BufferGeometry[][] = tints.map(() => []);
    const neonB = new Map<number, THREE.BufferGeometry[]>();
    const addNeon = (col: number, g: THREE.BufferGeometry) => { if (!neonB.has(col)) neonB.set(col, []); neonB.get(col)!.push(g); };
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry: number) => {
      const g = new THREE.BoxGeometry(w, h, d);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(w / 6)), uv.getY(i) * Math.max(1, Math.round(h / 12)));
      g.rotateY(ry); g.translate(x, y, z);
      return g;
    };
    const plain = (w: number, h: number, d: number, x: number, y: number, z: number, ry: number) => {
      const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y, z); return g;
    };
    const neonCols = [C.cyan, C.magenta, C.gold, C.violet, C.pink];
    const signWords = ["NEO", "TOKYO", "VOLT", "CYBER", "NOVA", "DATA", "SYNC", "AURA"];
    const signCols = ["#22e8ff", "#ff4fd8", "#ffc23a"];
    const signTex = signWords.map((w, i) => signTexture(w, signCols[i % 3], i % 4 === 3, i % 2));
    let si = 0;
    const rings = [[30, 38, 16], [44, 56, 24], [64, 84, 32]];
    rings.forEach(([r0, r1, count], ri) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + r() * 0.12;
        const d = r0 + r() * (r1 - r0);
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        const w = 4 + r() * 5, dep = 4 + r() * 4;
        const top = (ri === 0 ? -10 : -2) + r() * (ri === 0 ? 18 : 34) + ri * 8;
        const base = -60;
        const h = top - base;
        const ry = -a + Math.PI / 2;
        const k = Math.floor(r() * 4);
        buckets[k].push(box(w, h, dep, x, base + h / 2, z, ry));
        const nc = neonCols[Math.floor(r() * neonCols.length)];
        addNeon(nc, plain(w + 0.15, 0.25, dep + 0.15, x, top, z, ry));
        if (r() < 0.6) {
          const w2 = w * 0.6, h2 = 3 + r() * 8;
          buckets[k].push(box(w2, h2, dep * 0.6, x, top + h2 / 2, z, ry));
          addNeon(nc, plain(w2 + 0.1, 0.2, dep * 0.6 + 0.1, x, top + h2, z, ry));
          if (r() < 0.6) {
            addNeon(C.red, plain(0.25, 6, 0.25, x, top + h2 + 3, z, 0));
            halo(C.red, 2.5, 0.8, this.city, x, top + h2 + 6, z);
          }
        }
        // vertical neon strip on the inner face
        const fx = x - Math.cos(a) * (dep / 2 + 0.05), fz = z - Math.sin(a) * (dep / 2 + 0.05);
        if (r() < 0.7) addNeon(nc, plain(0.3, Math.min(h, 30), 0.1, fx, top - Math.min(h, 30) / 2, fz, ry));
        if (ri < 2 && r() < 0.8) {
          const idx = si++ % signTex.length;
          const vert = idx % 4 === 3;
          const sw = vert ? 2.6 : 7.5, sh = vert ? 7.8 : 2.5;
          const sm = new THREE.MeshBasicMaterial({ map: signTex[idx], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false });
          const sg = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sm);
          const off = dep / 2 + 1.2;
          sg.position.set(x - Math.cos(a) * off, top + (vert ? -3 : 2.2), z - Math.sin(a) * off);
          sg.lookAt(0, sg.position.y, 0);
          this.city.add(sg);
          this.signs.push(sg);
          halo(new THREE.Color(signCols[idx % 3]).getHex(), 7, 0.25, this.city, sg.position.x, sg.position.y, sg.position.z);
        }
      }
    });
    buckets.forEach((b, i) => {
      const t = windowTexture(100 + i, tints[i]);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      const m = new THREE.MeshStandardMaterial({ color: 0x1b1538, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.95, roughness: 0.4, metalness: 0.5 });
      this.city.add(new THREE.Mesh(mergeGeometries(b), m));
    });
    neonB.forEach((b, col) => {
      const m = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
      this.city.add(new THREE.Mesh(mergeGeometries(b), m));
    });

    // floating holo billboards ringing the arena
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const idx = (i * 3) % signTex.length;
      const vert = idx % 4 === 3;
      const sm = new THREE.MeshBasicMaterial({ map: signTex[idx], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false });
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(vert ? 1.8 : 5.2, vert ? 5.4 : 1.75), sm);
      sg.position.set(Math.cos(a) * 24, 6 + (i % 3) * 2.2, Math.sin(a) * 24);
      sg.lookAt(0, sg.position.y, 0);
      this.city.add(sg); this.signs.push(sg);
      halo(new THREE.Color(signCols[idx % 3]).getHex(), 6, 0.3, this.city, sg.position.x, sg.position.y, sg.position.z);
    }
    // giant holo moon / ring in the sky
    const moon = group(this.city, 18, 40, -120);
    const disc = mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (c, w) => {
      const g = c.createLinearGradient(0, 0, 0, w); g.addColorStop(0, "#ffc23a"); g.addColorStop(0.55, "#ff2bd6"); g.addColorStop(1, "#7a2bff");
      c.fillStyle = g; c.fillRect(0, 0, w, w);
      c.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 7; i++) c.fillRect(0, 140 + i * 17, w, 3 + i * 1.6);
    }), transparent: true, fog: false, toneMapped: false, opacity: 0.9 }), moon);
    disc.renderOrder = -5;
    const mh = halo(C.magenta, 70, 0.35, moon, 0, 0, -2);
    (mh.material as THREE.SpriteMaterial).fog = false;
    moon.lookAt(0, 0, 0);

    // traffic streaks
    for (let i = 0; i < 26; i++) {
      const col = neonCols[i % neonCols.length];
      const o = group(this.city);
      mesh(G.box(0.18, 0.18, 2.6), neon(col), o);
      const tr = mesh(G.box(0.1, 0.1, 6), glowMat(col, 0.35), o, 0, 0, -3.5);
      tr.renderOrder = 4;
      halo(col, 1.4, 0.9, o, 0, 0, 1.3);
      this.traffic.push({ o, a: r() * Math.PI * 2, r: 20 + r() * 30, y: 3 + r() * 22, sp: (0.08 + r() * 0.12) * (i % 2 ? 1 : -1) });
    }
    // sky drones
    for (let i = 0; i < 8; i++) {
      const o = group(this.city);
      mesh(G.rbox(1.1, 0.35, 1.1, 0.12), mat(0x2a2450, { metalness: 0.7 }), o);
      const col = i % 2 ? C.cyan : C.magenta;
      for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        mesh(G.cyl(0.35, 0.35, 0.05), neon(col), o, dx * 0.7, 0.2, dz * 0.7);
      }
      halo(col, 2.2, 0.7, o, 0, -0.3, 0);
      this.drones.push({ o, a: r() * Math.PI * 2, r: 18 + r() * 10, y: 6 + r() * 8, sp: 0.05 + r() * 0.05 });
    }
  }

  update(dt: number) {
    this.t += dt;
    const t = this.t;
    this.barrierMat.opacity = 0.4 + Math.sin(t * 3) * 0.15;
    this.barrierMat.map!.offset.x = t * 0.03;
    (this.edge.material as THREE.MeshBasicMaterial).opacity = 0.7 + Math.sin(t * 3) * 0.25;
    this.floorMat.emissiveIntensity = 0.8 + Math.sin(t * 1.5) * 0.12;
    this.signs.forEach((s, i) => {
      (s.material as THREE.MeshBasicMaterial).opacity = (Math.sin(t * 13 + i * 3) > 0.97 ? 0.4 : 1);
    });
    for (const v of this.traffic) {
      v.a += v.sp * dt;
      v.o.position.set(Math.cos(v.a) * v.r, v.y, Math.sin(v.a) * v.r);
      v.o.rotation.y = -v.a + (v.sp > 0 ? 0 : Math.PI);
    }
    for (const d of this.drones) {
      d.a += d.sp * dt;
      d.o.position.set(Math.cos(d.a) * d.r, d.y + Math.sin(t * 2 + d.a) * 0.4, Math.sin(d.a) * d.r);
      d.o.rotation.y = t;
    }
    const p = this.embers.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + this.emberV[i] * dt;
      if (y > 16) y = 0;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(t + i) * 0.004);
    }
    p.needsUpdate = true;
  }
}
