import * as THREE from "three";
import { ARENA_R, World } from "./world";
import { EnemyKind, EnemyModel, Hero, Neko, Ronin, makeEnemy } from "./chars";
import { C, G, clamp, floorGlow, glowMat, group, halo, lerp, mesh, neon, pick, rand } from "./kit";
import { Fx, Particles } from "./fx";
import { UPGRADES, UpDef, UpId } from "./upgrades";
import { sfx } from "./audio";
import { AdaptiveState, liveMul } from "./adaptive";

export type ModeId = "survivor" | "neko" | "boss";
export const MODES: Record<ModeId, { name: string; short: string; dur: number; desc: string; color: string }> = {
  survivor: { name: "Cyber Survivor", short: "Survivor", dur: 60, desc: "Bertahan 60 detik dari gelombang monster siber. Kalahkan Mini-Boss demi Inti Data!", color: "#22e8ff" },
  neko: { name: "Mecha-Neko Blitz", short: "Mecha-Neko", dur: 45, desc: "Jadi kucing siber super cepat! Dash menembus musuh untuk Cakaran Listrik.", color: "#ff4fd8" },
  boss: { name: "Overdrive Boss Rush", short: "Boss Rush", dur: 0, desc: "Duel langsung lawan MEGA CYBER-GOLEM. Hindari zona merah dan habisi HP-nya!", color: "#ffc23a" },
};

interface Enemy {
  kind: EnemyKind; m: EnemyModel; x: number; z: number; hp: number; max: number; r: number; sp: number; dmg: number;
  t: number; flash: number; kx: number; kz: number; orbitCd: number; hop: number; dead: boolean; spawn: number; dashHit: number;
  bar?: THREE.Mesh;
}
interface Bolt { o: THREE.Group; x: number; z: number; vx: number; vz: number; life: number; dmg: number; pierce: number; hit: Set<Enemy> }
interface Gem { o: THREE.Group; x: number; z: number; v: number; t: number; pull: boolean; core?: boolean }
interface Zone { o: THREE.Group; fill: THREE.Mesh; kind: "beam" | "ring"; x: number; z: number; ang: number; t: number; warn: number; act: number; fired: boolean; r: number; w: number; len: number; beam?: THREE.Object3D }
export interface DmgNum { x: number; y: number; z: number; v: number; t: number; crit: boolean; color: string; id: number; text?: string }

export interface Hooks {
  levelUp(cards: UpDef[]): void;
  end(win: boolean, stats: RunStats): void;
  banner(text: string, sub: string, color: string): void;
}
export interface RunStats { mode: ModeId; kills: number; level: number; combo: number; time: number; core: boolean; score: number; hits: number; maxHp: number; hp: number; bossLeft: number }

export class Game {
  root = new THREE.Group();
  hero: Hero;
  px = 0; pz = 0; vx = 0; vz = 0; face = 0;
  hp = 100; maxHp = 100; shield = 0;
  inv = 0;
  dashT = 0; dashCd = 0; dashMax = 1.6; dashX = 0; dashZ = 1;
  input = { x: 0, z: 0 };
  enemies: Enemy[] = [];
  bolts: Bolt[] = [];
  gems: Gem[] = [];
  zones: Zone[] = [];
  nums: DmgNum[] = [];
  numId = 0;
  fx: Fx; parts: Particles;
  time = 0;
  level = 1; xp = 0; need = 6;
  kills = 0; combo = 0; comboT = 0; bestCombo = 0; score = 0;
  ups: Record<UpId, number> = { chain: 0, orbit: 0, spread: 0, nova: 0, magnet: 0, shield: 0 };
  fireT = 0; chainT = 1; novaT = 2; spawnT = 0.5;
  blades: THREE.Group[] = [];
  bladeA = 0;
  choosing = false; pending = 0;
  over = false;
  shake = 0;
  boss: Enemy | null = null;
  bossT = 1.5; bossPhase = 0;
  miniSpawned = false;
  core = false;
  ghosts: { o: THREE.Group; t: number }[] = [];
  ghostT = 0;
  camPos = new THREE.Vector3();
  camLook = new THREE.Vector3();
  auto = false;
  autoPick = false;
  hurtFlash = 0;
  wave = 1;
  bossXp = 0;
  speed: number;
  dmgMul = 1;
  adapt: AdaptiveState | null = null;
  flow = 0;
  liveToastCd = 0;
  liveUpShown = false;
  liveDownShown = false;
  hits = 0;

  /** Pengali tantangan langsung: skill tersimpan + flow saat ini. */
  get ch() { return this.adapt ? liveMul(this.adapt, this.flow) : 1; }

  constructor(public world: World, public mode: ModeId, public hooks: Hooks, public camera: THREE.PerspectiveCamera, adapt: AdaptiveState | null = null) {
    this.adapt = adapt;
    world.scene.add(this.root);
    this.fx = new Fx(this.root);
    this.parts = new Particles(this.root);
    this.hero = mode === "neko" ? new Neko() : new Ronin();
    if (mode === "neko") this.hero.root.scale.setScalar(1.25);
    this.root.add(this.hero.root);
    this.speed = mode === "neko" ? 9.5 : 6.8;
    this.dashMax = mode === "neko" ? 0.8 : 1.5;
    if (mode === "neko") { this.ups.orbit = 1; this.need = 7; }
    if (mode === "survivor") { this.ups.orbit = 1; }
    if (mode === "boss") {
      this.ups.orbit = 2; this.ups.spread = 1; this.ups.chain = 1;
      this.need = 10; this.maxHp = this.hp = 130;
      this.pz = 5;
      this.boss = this.spawn("boss", 0, -5);
      this.face = Math.PI;
      setTimeout(() => { if (!this.over) { this.hooks.banner("MEGA CYBER-GOLEM", "Hindari zona merah & habisi HP-nya!", "#ff2a4a"); sfx.siren(); } }, 50);
    } else {
      setTimeout(() => { if (!this.over) this.hooks.banner(mode === "neko" ? "MECHA-NEKO BLITZ!" : "GELOMBANG 1", mode === "neko" ? "Dash tembus musuh untuk Cakaran Listrik!" : "Bertahan 60 detik!", MODES[mode].color); }, 50);
      for (let i = 0; i < 7; i++) this.spawnEdge("slime");
    }
    this.syncBlades();
    this.camLook.set(this.px, 0, this.pz);
    this.placeCam(1);
  }

  get dur() { return MODES[this.mode].dur; }

  syncBlades() {
    while (this.blades.length < this.ups.orbit) {
      const b = group(this.root);
      const col = this.mode === "neko" ? C.magenta : (this.blades.length % 2 ? C.magenta : C.cyan);
      const blade = mesh(G.oct(0.5), neon(0xf0fdff), b); blade.scale.set(0.25, 0.12, 1.3);
      const g2 = mesh(G.oct(0.6), glowMat(col, 0.6), b); g2.scale.set(0.5, 0.25, 1.4);
      halo(col, 1.6, 0.8, b);
      const trail = mesh(new THREE.RingGeometry(2.38, 2.52, 20, 1, 0, 0.7).rotateX(-Math.PI / 2), glowMat(col, 0.3), this.root);
      b.userData.trail = trail;
      this.blades.push(b);
    }
  }

  spawnEdge(kind: EnemyKind) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = rand(8, 12);
      let x = this.px + Math.cos(a) * d, z = this.pz + Math.sin(a) * d;
      const rr = Math.hypot(x, z);
      if (rr > ARENA_R - 0.8) { x *= (ARENA_R - 0.8) / rr; z *= (ARENA_R - 0.8) / rr; }
      if (Math.hypot(x - this.px, z - this.pz) < 5 && i < 9) continue;
      return this.spawn(kind, x, z);
    }
    return this.spawn(kind, 0, 0);
  }

  spawn(kind: EnemyKind, x: number, z: number) {
    const m = makeEnemy(kind, Math.floor(Math.random() * 2));
    const scale = (1 + this.time / 45) * (0.85 + 0.15 * this.ch);
    const S = {
      slime: { hp: 20, r: 0.55, sp: 3.2, dmg: 8 },
      drone: { hp: 16, r: 0.5, sp: 5.4, dmg: 8 },
      brute: { hp: 120, r: 0.95, sp: 2.1, dmg: 15 },
      mini: { hp: 550, r: 1.5, sp: 2.1, dmg: 16 },
      boss: { hp: 7500, r: 2.0, sp: 1.6, dmg: 20 },
    }[kind];
    const hp0 = kind === "boss" || kind === "mini" ? S.hp : S.hp * scale;
    const bossK = kind === "boss" || kind === "mini" ? this.ch : 1;
    const hp = hp0 * bossK;
    const e: Enemy = { kind, m, x, z, hp, max: hp, r: S.r, sp: S.sp * rand(0.9, 1.1) * (0.9 + 0.1 * this.ch), dmg: Math.round(S.dmg * (0.75 + 0.25 * this.ch)), t: rand(0, 10), flash: 0, kx: 0, kz: 0, orbitCd: 0, hop: rand(0, 1), dead: false, spawn: 0, dashHit: 0 };
    m.root.position.set(x, 0, z);
    m.root.scale.setScalar(0.01);
    this.root.add(m.root);
    if (kind === "brute" || kind === "mini") {
      const bg = mesh(G.box(1.2, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x100820 }), m.root, 0, m.height + 0.4, 0);
      const bar = mesh(G.box(1.2, 0.12, 0.08), neon(kind === "mini" ? C.magenta : C.gold), bg);
      e.bar = bar;
    }
    this.enemies.push(e);
    this.fx.ring(x, z, m.color, 0.2, S.r * 2.2, 0.4);
    return e;
  }

  nearest(x: number, z: number, range: number, skip?: Set<Enemy>) {
    let best: Enemy | null = null, bd = range;
    for (const e of this.enemies) {
      if (e.dead || e.spawn < 0.5 || skip?.has(e)) continue;
      const d = Math.hypot(e.x - x, e.z - z) - e.r * 0.5;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  dash() {
    if (this.dashCd > 0 || this.over || this.choosing) return;
    let dx = this.input.x, dz = this.input.z;
    const l = Math.hypot(dx, dz);
    if (l < 0.1) { dx = Math.sin(this.face); dz = Math.cos(this.face); } else { dx /= l; dz /= l; }
    this.dashX = dx; this.dashZ = dz;
    this.dashT = this.mode === "neko" ? 0.24 : 0.2;
    this.dashCd = this.dashMax;
    this.inv = Math.max(this.inv, 0.45);
    this.face = Math.atan2(dx, dz);
    const col = this.mode === "neko" ? C.magenta : C.cyan;
    this.fx.ring(this.px, this.pz, col, 0.4, 3, 0.35);
    this.parts.burst(this.px, 1, this.pz, col, 24, 6, 0.4);
    sfx.dash();
    if (this.mode === "neko") sfx.meow();
    // dash burst knockback
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < 2.5 + e.r && e.kind !== "boss") { e.kx += ((e.x - this.px) / (d || 1)) * 8; e.kz += ((e.z - this.pz) / (d || 1)) * 8; }
    }
  }

  ghost() {
    const col = this.mode === "neko" ? (Math.random() < 0.5 ? C.magenta : C.cyan) : C.cyan;
    const g = new THREE.Group();
    const m = glowMat(col, 0.45);
    if (this.mode === "neko") {
      mesh(G.sph(0.42, 10), m, g, 0, 0.62, 0).scale.set(0.95, 0.85, 1.3);
      mesh(G.sph(0.46, 10), m, g, 0, 1.17, 0.38);
      for (const s of [-1, 1]) mesh(G.cone(0.16, 0.35, 4), m, g, s * 0.28, 1.6, 0.36);
    } else {
      mesh(G.cap(0.3, 0.6), m, g, 0, 1.35, 0);
      mesh(G.sph(0.28, 10), m, g, 0, 2.15, 0);
      for (const s of [-1, 1]) mesh(G.cap(0.12, 0.6), m, g, s * 0.17, 0.5, 0);
    }
    g.position.set(this.px, 0, this.pz); g.rotation.y = this.face;
    this.root.add(g);
    this.ghosts.push({ o: g, t: 0.35 });
  }

  damage(e: Enemy, amt: number, kx = 0, kz = 0, color = "#ffffff") {
    if (e.dead) return;
    const crit = Math.random() < 0.15;
    const v = Math.round(amt * this.dmgMul * (crit ? 1.8 : 1) * rand(0.9, 1.1));
    e.hp -= v;
    if (e.flash <= -0.12 || e.kind === "slime" || e.kind === "drone") e.flash = 0.07;
    const kb = e.kind === "boss" ? 0 : e.kind === "mini" ? 0.1 : e.kind === "brute" ? 0.3 : 1;
    e.kx += kx * kb; e.kz += kz * kb;
    if (this.nums.length < 16 && (crit || e.kind !== "boss" || Math.random() < 0.3) && !this.nums.some((n) => n.t < 0.25 && Math.abs(n.x - e.x) < 1.2 && Math.abs(n.z - e.z) < 1.2)) this.nums.push({ x: e.x + rand(-0.5, 0.5), y: Math.min(e.m.height, 4) + 0.3 + rand(0, 0.4), z: e.z, v, t: 0, crit, color, id: this.numId++ });
    sfx.hit();
    if (e.kind === "boss") {
      this.bossXp += v;
      if (this.bossXp > 420) { this.bossXp = 0; for (let i = 0; i < 3; i++) this.dropGem(e.x + rand(-2, 2), e.z + rand(-2, 2), 4); }
    }
    if (e.hp <= 0) this.kill(e);
  }

  kill(e: Enemy) {
    e.dead = true;
    this.kills++;
    this.combo++; this.comboT = 1.6; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.score += Math.round(10 * (1 + this.combo / 10) * (e.kind === "brute" ? 5 : e.kind === "mini" ? 50 : 1));
    const y = e.m.height * 0.5;
    const big = e.kind === "brute" ? 2 : e.kind === "mini" ? 4 : e.kind === "boss" ? 7 : 1;
    this.parts.burst(e.x, y, e.z, e.m.color, 18 * big, 6 + big, 0.5);
    this.fx.shatter(e.x, y, e.z, e.m.color, 6 * big, 0.8 + big * 0.3);
    this.fx.ring(e.x, e.z, e.m.color, 0.3, 1.6 * big, 0.3);
    sfx.ko();
    if (big > 1) this.shake = Math.max(this.shake, 0.15 * big);
    if (e.kind === "slime" || e.kind === "drone") this.dropGem(e.x, e.z, 1);
    if (e.kind === "brute") for (let i = 0; i < 3; i++) this.dropGem(e.x + rand(-1, 1), e.z + rand(-1, 1), 4);
    if (e.kind === "mini") {
      this.dropGem(e.x, e.z, 0, true);
      for (let i = 0; i < 6; i++) this.dropGem(e.x + rand(-2, 2), e.z + rand(-2, 2), 3);
      this.hooks.banner("MINI-BOSS TUMBANG!", "Ambil Inti Data Siber!", "#ffc23a");
      this.fx.sphere(e.x, 1.5, e.z, C.gold, 6, 0.6);
    }
    if (e.kind === "boss") {
      this.fx.sphere(e.x, 3, e.z, C.red, 12, 0.9);
      this.fx.sphere(e.x, 3, e.z, C.gold, 8, 0.7);
      this.score += 5000;
      this.core = true;
      this.finish(true);
    }
    this.root.remove(e.m.root);
  }

  dropGem(x: number, z: number, v: number, core = false) {
    const o = group(this.root, x, 0, z);
    const col = core ? C.gold : v > 1 ? C.magenta : C.lime;
    const s = core ? 0.55 : v > 1 ? 0.32 : 0.2;
    const c = mesh(G.oct(s), neon(col), o, 0, 0.5, 0);
    c.scale.y = 1.4;
    halo(col, s * 6, 0.8, o, 0, 0.5, 0);
    floorGlow(col, s * 5, 0.4, o);
    if (core) {
      const r = mesh(G.tor(0.8, 0.04), neon(C.cyan), o, 0, 0.9, 0);
      r.rotation.x = 1.2;
      mesh(G.cyl(0.5, 0.8, 8, 16), glowMat(C.gold, 0.18), o, 0, 4, 0);
    }
    this.gems.push({ o, x, z, v, t: 0, pull: false, core });
  }

  gainXp(v: number) {
    this.xp += v;
    sfx.xp(this.combo);
    while (this.xp >= this.need) {
      this.xp -= this.need;
      this.level++;
      this.need = Math.round(this.mode === "boss" ? 12 + this.level * 4 : 10 + this.level * 10);
      this.hp = Math.min(this.maxHp, this.hp + 8);
      this.pending++;
      this.dmgMul += 0.03;
    }
    if (this.pending > 0 && !this.choosing) this.openLevel();
  }

  cards(): UpDef[] {
    const pool = UPGRADES.filter((u) => this.ups[u.id] < u.max);
    const out: UpDef[] = [];
    const w = pool.map((u) => ({ u, w: u.id === "shield" ? (this.hp < this.maxHp * 0.6 ? 2.5 : 0.3) : u.id === "magnet" ? 0.6 : this.ups[u.id] === 0 ? 1.8 : 1 }));
    while (out.length < 3 && w.length) {
      const tot = w.reduce((a, b) => a + b.w, 0);
      let r = Math.random() * tot, i = 0;
      for (; i < w.length - 1; i++) { r -= w[i].w; if (r <= 0) break; }
      out.push(w.splice(i, 1)[0].u);
    }
    return out;
  }

  openLevel() {
    this.pending--;
    const cards = this.cards();
    sfx.level();
    this.fx.ring(this.px, this.pz, C.gold, 0.5, 5, 0.5);
    this.parts.burst(this.px, 1.2, this.pz, C.gold, 40, 7, 0.7);
    // Skill naik otomatis: permainan tidak pernah dijeda oleh pop-up level.
    if (!cards.length) return;
    const chosen = this.pickAuto(cards);
    this.apply(chosen.id);
    this.hooks.banner("⚡ LEVEL " + this.level + " · " + chosen.name.toUpperCase(), "LV " + this.ups[chosen.id] + " AKTIF OTOMATIS", chosen.color);
  }

  pickAuto(cards: UpDef[]): UpDef {
    if (this.hp < this.maxHp * 0.55) {
      const heal = cards.find((c) => c.id === "shield");
      if (heal) return heal;
    }
    const fresh = cards.filter((c) => this.ups[c.id] === 0 && c.id !== "shield");
    const rest = cards.filter((c) => c.id !== "shield");
    const pool = fresh.length ? fresh : rest.length ? rest : cards;
    const low = Math.min(...pool.map((c) => this.ups[c.id]));
    return pick(pool.filter((c) => this.ups[c.id] === low));
  }

  apply(id: UpId) {
    this.ups[id]++;
    if (id === "shield") { this.hp = Math.min(this.maxHp, this.hp + 40); this.shield += 2; }
    if (id === "chain") this.chainT = 0.1;
    if (id === "nova") this.novaT = 0.2;
    this.syncBlades();
    this.choosing = false;
    this.inv = Math.max(this.inv, 0.8);
    sfx.pick();
    if (this.pending > 0) this.openLevel();
  }

  hurt(d: number) {
    if (this.inv > 0 || this.over) return;
    if (this.shield > 0) {
      this.shield--; this.inv = 0.6;
      this.fx.ring(this.px, this.pz, C.cyan, 0.5, 3, 0.3);
      sfx.zap();
      return;
    }
    this.hp -= d;
    this.hits++;
    this.combo = 0;
    this.inv = 0.7;
    this.hurtFlash = 1;
    this.shake = Math.max(this.shake, 0.3);
    sfx.hurt();
    this.nums.push({ x: this.px, y: 2.6, z: this.pz, v: -d, t: 0, crit: false, color: "#ff4a6a", id: this.numId++ });
    if (this.hp <= 0) { this.hp = 0; this.finish(false); }
  }

  finish(win: boolean) {
    if (this.over) return;
    this.over = true;
    if (win) {
      for (const e of this.enemies) if (!e.dead) { e.dead = true; this.parts.burst(e.x, 0.8, e.z, e.m.color, 12, 6); this.root.remove(e.m.root); }
      for (const z of this.zones) this.root.remove(z.o);
      this.zones = [];
      // any uncollected core still counts on victory
      if (this.gems.some((g) => g.core)) this.core = true;
    } else sfx.lose();
    const stats: RunStats = { mode: this.mode, kills: this.kills, level: this.level, combo: this.bestCombo, time: this.time, core: this.core, score: this.score, hits: this.hits, maxHp: this.maxHp, hp: this.hp, bossLeft: this.boss ? Math.max(0, this.boss.hp / this.boss.max) : 0 };
    setTimeout(() => this.hooks.end(win, stats), win ? 1100 : 700);
  }

  fireBolt(ang: number, dmg: number) {
    const col = this.mode === "neko" ? C.pink : C.cyan;
    const o = group(this.root, this.px, 1.1, this.pz);
    const c = mesh(G.sph(0.13, 8), neon(0xffffff), o); c.scale.z = 2.4;
    const g = mesh(G.sph(0.24, 8), glowMat(col, 0.6), o); g.scale.z = 2.6;
    halo(col, 1.1, 0.9, o);
    o.rotation.y = ang;
    const sp = 22;
    this.bolts.push({ o, x: this.px + Math.sin(ang) * 0.5, z: this.pz + Math.cos(ang) * 0.5, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, life: 0.7, dmg, pierce: this.ups.spread >= 3 ? 1 : 0, hit: new Set() });
  }

  chain() {
    const L = this.ups.chain;
    const first = this.nearest(this.px, this.pz, 9);
    if (!first) return;
    const hit = new Set<Enemy>();
    const pts = [new THREE.Vector3(this.px, 1.3, this.pz)];
    let cur: Enemy | null = first;
    for (let i = 0; i < 2 + L && cur; i++) {
      hit.add(cur);
      pts.push(new THREE.Vector3(cur.x, Math.min(2.5, cur.m.height * 0.55), cur.z));
      this.damage(cur, 14 + L * 6, 0, 0, "#9ff4ff");
      this.parts.burst(cur.x, 1, cur.z, C.cyan, 8, 4, 0.3);
      cur = this.nearest(cur.x, cur.z, 5.5, hit);
    }
    this.fx.lightning(pts, 0x5ad8ff, 0.28);
    sfx.zap();
  }

  nova() {
    const L = this.ups.nova;
    const R = 4 + L * 0.8;
    this.fx.ring(this.px, this.pz, C.violet, 0.5, R, 0.45, 0.3, 0.06);
    this.fx.ring(this.px, this.pz, C.cyan, 0.3, R * 0.8, 0.4, 0.6, 0.04);
    this.parts.burst(this.px, 0.8, this.pz, C.violet, 40, R * 2.2, 0.5);
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < R + e.r) this.damage(e, 20 + L * 10, ((e.x - this.px) / (d || 1)) * 12, ((e.z - this.pz) / (d || 1)) * 12, "#d2b8ff");
    }
    this.shake = Math.max(this.shake, 0.25);
    sfx.nova();
  }

  catSlash(e: Enemy) {
    e.dashHit = 0.5;
    const ang = Math.atan2(this.dashX, this.dashZ);
    this.fx.slashArc(e.x, e.z, ang, C.magenta, 2.0);
    this.fx.slashArc(e.x, e.z, ang + 1.2, C.cyan, 1.5);
    this.fx.sphere(e.x, 0.8, e.z, C.magenta, 1.6, 0.25);
    this.parts.burst(e.x, 0.8, e.z, C.magenta, 26, 8, 0.45);
    for (const o of this.enemies) {
      const d = Math.hypot(o.x - e.x, o.z - e.z);
      if (d < 2.6 + o.r) { o.dashHit = Math.max(o.dashHit, 0.4); this.damage(o, 40, this.dashX * 6, this.dashZ * 6, "#ff8ae8"); }
    }
    this.combo += 1;
    this.shake = Math.max(this.shake, 0.18);
    sfx.slash();
    if (Math.random() < 0.35) sfx.meow();
    if (this.nums.length < 44 && Math.random() < 0.3) this.nums.push({ x: e.x, y: 3.4, z: e.z, v: 0, t: 0, crit: true, color: "#ff8ae8", id: this.numId++, text: "CAKAR!" });
  }

  addZone(kind: "beam" | "ring", x: number, z: number, ang: number, warn = 1.1, r = 3.2) {
    const o = group(this.root, x, 0.06, z);
    const len = 30, w = 2.2;
    let fill: THREE.Mesh;
    const edgeM = glowMat(0xff2040, 1), fillM = glowMat(0xff2040, 0.5);
    if (kind === "beam") {
      o.rotation.y = ang;
      const base = mesh(new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2).translate(0, 0, len / 2), glowMat(0xff2040, 0.28), o);
      base.renderOrder = 4;
      for (const s of [-1, 1]) mesh(G.box(0.16, 0.06, len), edgeM, o, s * w / 2, 0.02, len / 2);
      fill = mesh(new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2).translate(0, 0, len / 2), fillM, o, 0, 0.01, 0);
      for (let i = 2; i < len; i += 2.5) {
        const ch = mesh(G.box(w * 0.6, 0.03, 0.12), edgeM, o, 0, 0.02, i);
        ch.rotation.y = 0;
      }
    } else {
      mesh(new THREE.RingGeometry(r - 0.15, r, 48).rotateX(-Math.PI / 2), edgeM, o, 0, 0.02, 0);
      mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), glowMat(0xff2040, 0.25), o);
      fill = mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), fillM, o, 0, 0.01, 0);
    }
    this.zones.push({ o, fill, kind, x, z, ang, t: 0, warn, act: 0.45, fired: false, r, w, len });
  }

  bossAttack(b: Enemy) {
    const ang = Math.atan2(this.px - b.x, this.pz - b.z);
    const rage = b.hp < b.max * 0.5;
    const p = this.bossPhase++ % 3;
    sfx.warn();
    if (p === 0) {
      this.addZone("beam", b.x, b.z, ang);
      if (rage) { this.addZone("beam", b.x, b.z, ang + 0.5); this.addZone("beam", b.x, b.z, ang - 0.5); }
    } else if (p === 1) {
      this.addZone("ring", this.px, this.pz, 0, 1.1, 3);
      for (let i = 0; i < (rage ? 4 : 2); i++) this.addZone("ring", this.px + rand(-5, 5), this.pz + rand(-5, 5), 0, 1.3 + i * 0.1, 2.4);
    } else {
      this.addZone("ring", b.x, b.z, 0, 1.2, 6);
      for (let i = 0; i < 4; i++) this.addZone("beam", b.x, b.z, ang + Math.PI / 4 + i * Math.PI / 2, 1.4);
    }
  }

  inZone(z: Zone, x: number, y: number) {
    const dx = x - z.x, dz = y - z.z;
    if (z.kind === "ring") return Math.hypot(dx, dz) < z.r;
    const fx = Math.sin(z.ang), fz = Math.cos(z.ang);
    const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
    return along > 0 && along < z.len && side < z.w / 2 + 0.2;
  }

  updateZones(dt: number) {
    this.zones = this.zones.filter((z) => {
      z.t += dt;
      const k = Math.min(1, z.t / z.warn);
      if (!z.fired) {
        if (z.kind === "beam") z.fill.scale.set(k, 1, 1); else z.fill.scale.set(k, 1, k);
        (z.fill.material as THREE.MeshBasicMaterial).opacity = 0.4 + Math.abs(Math.sin(z.t * 14)) * 0.35;
        if (z.t >= z.warn) {
          z.fired = true;
          sfx.beam();
          this.shake = Math.max(this.shake, 0.3);
          if (z.kind === "beam") {
            const b = group(z.o);
            const c1 = mesh(G.cyl(0.35, 0.35, z.len, 10), neon(0xffe0e6), b, 0, 1, z.len / 2); c1.rotation.x = Math.PI / 2;
            const c2 = mesh(G.cyl(1.0, 1.0, z.len, 12), glowMat(C.red, 0.5), b, 0, 1, z.len / 2); c2.rotation.x = Math.PI / 2;
            z.beam = b;
          } else {
            this.fx.ring(z.x, z.z, C.red, 0.5, z.r * 1.2, 0.4, 0.3);
            const col = mesh(G.cyl(z.r, z.r, 3, 32), glowMat(C.red, 0.4), z.o, 0, 1.5, 0);
            z.beam = col;
            this.parts.burst(z.x, 0.5, z.z, C.red, 20, 7, 0.5);
          }
        }
      } else {
        const a = (z.t - z.warn) / z.act;
        if (z.beam) { z.beam.scale.set(1 - a * 0.8, 1 - a * 0.8, 1); if (z.kind === "ring") z.beam.scale.set(1, 1 - a, 1); }
        if (a < 0.6 && this.inZone(z, this.px, this.pz)) this.hurt(18);
        if (a >= 1) { this.root.remove(z.o); return false; }
      }
      return true;
    });
  }

  autopilot() {
    // flee from enemies and zones, drift toward gems
    let fx = 0, fz = 0;
    for (const e of this.enemies) {
      const dx = this.px - e.x, dz = this.pz - e.z, d = Math.hypot(dx, dz) || 1;
      const want = e.kind === "boss" ? 7 : 3.5;
      if (d < want + e.r) { fx += (dx / d) * (want + e.r - d); fz += (dz / d) * (want + e.r - d); }
    }
    for (const z of this.zones) {
      if (this.inZone(z, this.px, this.pz)) {
        if (z.kind === "ring") { const dx = this.px - z.x, dz = this.pz - z.z, d = Math.hypot(dx, dz) || 1; fx += dx / d * 6; fz += dz / d * 6; }
        else { const sx = Math.cos(z.ang), sz = -Math.sin(z.ang); const s = Math.sign((this.px - z.x) * sx + (this.pz - z.z) * sz) || 1; fx += sx * s * 6; fz += sz * s * 6; }
        if (z.t > z.warn * 0.6) { this.input.x = fx; this.input.z = fz; this.dash(); }
      }
    }
    const g = this.gems[0];
    if (g && Math.hypot(fx, fz) < 0.5) { const dx = g.x - this.px, dz = g.z - this.pz, d = Math.hypot(dx, dz) || 1; fx += dx / d; fz += dz / d; }
    fx -= this.px * 0.08; fz -= this.pz * 0.08;
    fx += Math.cos(this.time * 0.7) * 0.6; fz += Math.sin(this.time * 0.7) * 0.6;
    const l = Math.hypot(fx, fz) || 1;
    this.input.x = fx / l; this.input.z = fz / l;
    if (this.mode === "neko" && this.dashCd <= 0) {
      const e = this.nearest(this.px, this.pz, 5);
      if (e) { const d = Math.hypot(e.x - this.px, e.z - this.pz) || 1; this.input.x = (e.x - this.px) / d; this.input.z = (e.z - this.pz) / d; this.dash(); }
    }
  }

  spawnLogic(dt: number) {
    this.spawnT -= dt;
    const t = this.time;
    if (this.mode === "boss") {
      if (this.spawnT <= 0) {
        this.spawnT = 2.2;
        if (this.enemies.length < 14) { this.spawnEdge("slime"); this.spawnEdge(Math.random() < 0.5 ? "drone" : "slime"); }
      }
      return;
    }
    const w = Math.floor(t / 15) + 1;
    if (w !== this.wave && t < this.dur - 1) {
      this.wave = w;
      if (!(this.mode === "survivor" && w === 4)) this.hooks.banner(`GELOMBANG ${w}`, w === 2 ? "Drone Volt mulai berdatangan!" : "Musuh makin ganas!", "#ff4fd8");
    }
    if (this.mode === "survivor" && t >= 45 && !this.miniSpawned) {
      this.miniSpawned = true;
      this.boss = this.spawnEdge("mini");
      this.hooks.banner("MINI-BOSS MUNCUL!", "Jatuhkan dia untuk merebut Inti Data Siber!", "#ff2a4a");
      sfx.siren();
      this.shake = 0.4;
    }
    if (this.spawnT > 0) return;
    const cap = this.mode === "neko" ? 46 : 34;
    this.spawnT = Math.max(0.3, ((this.mode === "neko" ? 0.5 : 0.6) - t * 0.005) / this.ch);
    if (this.enemies.length >= cap) return;
    const n = t < 10 ? 1 : 2 + Math.floor(t / 30);
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      const kind: EnemyKind = t > 12 && r < 0.08 + t * 0.0015 ? "brute" : t > 6 && r < 0.4 ? "drone" : "slime";
      this.spawnEdge(kind);
    }
  }

  update(dt: number) {
    if (this.adapt && !this.over) {
      const hpR = this.hp / this.maxHp;
      const pace = this.dur ? clamp(this.time / this.dur, 0, 1) : clamp(1 - (this.boss ? this.boss.hp / this.boss.max : 1), 0, 1);
      // dominasi: HP tinggi, jarang kena, kombo panjang; kesulitan: HP rendah atau sering kena
      let target = (hpR - 0.55) * 1.6 + clamp(this.combo / 40, 0, 0.6) - clamp(this.hits / Math.max(6, this.time / 3), 0, 1) * 0.6;
      if (this.time < 6) target *= 0.3;
      target = clamp(target, -1, 1);
      this.flow += (target - this.flow) * Math.min(1, dt * 0.35);
      this.liveToastCd -= dt;
      if (this.liveToastCd <= 0 && this.time > 10) {
        if (this.flow > 0.6 && !this.liveUpShown && pace > 0.25) {
          this.liveUpShown = true; this.liveToastCd = 8;
          this.hooks.banner("Tingkat Adaptif Naik", "Kamu mendominasi — musuh sedikit lebih ganas!", "#ffc23a");
        } else if (this.flow < -0.6 && !this.liveDownShown) {
          this.liveDownShown = true; this.liveToastCd = 8;
          this.hooks.banner("Santai saja!", "Musuh sedikit melambat — atur napas dan bangkit!", "#9dff3a");
        }
      }
    }
    if (this.choosing) return;
    this.fx.update(dt);
    this.parts.update(dt);
    this.nums = this.nums.filter((n) => (n.t += dt) < 0.75);
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3);
    if (this.over) { this.hero.update(dt, 0, 0, 0); this.placeCam(dt); return; }
    this.time += dt;
    if (this.auto) this.autopilot();
    sfx.music(dt, this.mode !== "survivor");

    // movement
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.inv = Math.max(0, this.inv - dt);
    const sp = this.speed * (1 + this.ups.magnet * 0.1);
    if (this.dashT > 0) {
      this.dashT -= dt;
      const ds = this.mode === "neko" ? 30 : 26;
      this.vx = this.dashX * ds; this.vz = this.dashZ * ds;
      this.ghostT -= dt;
      if (this.ghostT <= 0) { this.ghost(); this.ghostT = 0.05; }
      if (this.mode === "neko") {
        this.parts.burst(this.px - this.dashX, 0.6, this.pz - this.dashZ, Math.random() < 0.5 ? C.cyan : C.magenta, 2, 1.5, 0.3);
        for (const e of this.enemies) if (!e.dead && e.dashHit <= 0 && Math.hypot(e.x - this.px, e.z - this.pz) < e.r + 1.0) this.catSlash(e);
      }
    } else {
      const tx = this.input.x * sp, tz = this.input.z * sp;
      const k = Math.min(1, dt * 14);
      this.vx = lerp(this.vx, tx, k); this.vz = lerp(this.vz, tz, k);
    }
    this.px += this.vx * dt; this.pz += this.vz * dt;
    const pr = Math.hypot(this.px, this.pz), lim = ARENA_R - 0.7;
    if (pr > lim) { this.px *= lim / pr; this.pz *= lim / pr; }
    const mv = Math.hypot(this.vx, this.vz);
    const target = this.nearest(this.px, this.pz, 11);
    let want = this.face;
    if (this.dashT > 0) want = Math.atan2(this.dashX, this.dashZ);
    else if (target && this.mode !== "neko") want = Math.atan2(target.x - this.px, target.z - this.pz);
    else if (mv > 0.5) want = Math.atan2(this.vx, this.vz);
    else if (target) want = Math.atan2(target.x - this.px, target.z - this.pz);
    let da = want - this.face; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.face += da * Math.min(1, dt * 14);
    this.hero.root.position.set(this.px, 0, this.pz);
    this.hero.root.rotation.y = this.face;
    this.hero.update(dt, mv, this.vx, this.vz);
    this.hero.shield.visible = this.shield > 0;
    this.hero.body.visible = !(this.inv > 0 && this.dashT <= 0 && this.hurtFlash > 0 && Math.floor(this.time * 20) % 2 === 0);

    this.ghosts = this.ghosts.filter((g) => {
      g.t -= dt;
      const m = (g.o.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, g.t / 0.35) * 0.3;
      if (g.t <= 0) { this.root.remove(g.o); return false; }
      return true;
    });

    this.spawnLogic(dt);

    // weapons
    this.fireT -= dt;
    if (this.fireT <= 0 && target) {
      this.fireT = this.mode === "boss" ? 0.26 : 0.28 - Math.min(0.08, this.level * 0.01);
      const ang = Math.atan2(target.x - this.px, target.z - this.pz);
      const n = 1 + this.ups.spread * 2 > 7 ? 7 : 1 + this.ups.spread * 2;
      for (let i = 0; i < n; i++) this.fireBolt(ang + (i - (n - 1) / 2) * 0.16, 10 + this.ups.spread * 2);
      this.hero.fire();
      sfx.pew();
    }
    if (this.ups.chain) { this.chainT -= dt; if (this.chainT <= 0) { this.chainT = Math.max(0.6, 1.5 - this.ups.chain * 0.18); this.chain(); } }
    if (this.ups.nova) { this.novaT -= dt; if (this.novaT <= 0) { this.novaT = Math.max(1.8, 4 - this.ups.nova * 0.45); this.nova(); } }

    this.bolts = this.bolts.filter((b) => {
      b.life -= dt; b.x += b.vx * dt; b.z += b.vz * dt;
      b.o.position.set(b.x, 1.1, b.z);
      let dead = b.life <= 0;
      if (!dead) for (const e of this.enemies) {
        if (e.dead || b.hit.has(e)) continue;
        if (Math.abs(e.x - b.x) < e.r + 0.3 && Math.abs(e.z - b.z) < e.r + 0.3 && Math.hypot(e.x - b.x, e.z - b.z) < e.r + 0.3) {
          b.hit.add(e);
          this.damage(e, b.dmg, b.vx * 0.12, b.vz * 0.12);
          this.parts.burst(b.x, 1.1, b.z, C.cyan, 5, 4, 0.25);
          if (b.pierce-- <= 0) { dead = true; break; }
        }
      }
      if (dead) this.root.remove(b.o);
      return !dead;
    });

    this.bladeA += dt * (3.6 + this.ups.orbit * 0.2);
    const orbR = 2.45;
    this.blades.forEach((b, i) => {
      const a = this.bladeA + (i / this.blades.length) * Math.PI * 2;
      const x = this.px + Math.cos(a) * orbR, z = this.pz + Math.sin(a) * orbR;
      b.position.set(x, 0.9, z);
      b.rotation.y = -a;
      const tr = b.userData.trail as THREE.Mesh;
      tr.position.set(this.px, 0.9, this.pz);
      tr.rotation.y = -a;
      for (const e of this.enemies) {
        if (!e.dead && e.orbitCd <= 0 && Math.hypot(e.x - x, e.z - z) < e.r + 0.6) {
          e.orbitCd = 0.35;
          const d = Math.hypot(e.x - this.px, e.z - this.pz) || 1;
          this.damage(e, 12 + this.ups.orbit * 3, ((e.x - this.px) / d) * 6, ((e.z - this.pz) / d) * 6, "#ff9ae8");
          this.parts.burst(x, 0.9, z, C.magenta, 6, 5, 0.3);
        }
      }
    });

    // enemies
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.t += dt; e.orbitCd -= dt; e.dashHit -= dt;
      e.spawn = Math.min(1, e.spawn + dt * 3);
      e.m.root.scale.setScalar(Math.max(0.01, e.spawn < 1 ? e.spawn * (1 + Math.sin(e.spawn * Math.PI) * 0.3) : 1));
      const dx = this.px - e.x, dz = this.pz - e.z, d = Math.hypot(dx, dz) || 1;
      let s = e.sp;
      if (e.kind === "slime") {
        e.hop += dt * 2.2;
        const h = e.hop % 1;
        const air = h < 0.6 ? Math.sin((h / 0.6) * Math.PI) : 0;
        e.m.body.position.y = air * 0.7;
        const sq = h >= 0.6 ? Math.sin(((h - 0.6) / 0.4) * Math.PI) * 0.25 : -0.1 * air;
        e.m.body.scale.set(1 + sq, 1 - sq, 1 + sq);
        s *= h < 0.6 ? 1.6 : 0.1;
      } else if (e.kind === "drone") {
        s *= 0.6 + Math.max(0, Math.sin(e.t * 3)) * 1.1;
      } else if (e.kind === "boss" || e.kind === "mini") {
        if (d < e.r + 2.5) s = 0;
        this.bossT -= dt;
        if (this.bossT <= 0 && e.spawn >= 1) {
          this.bossT = (e.kind === "boss" ? (e.hp < e.max / 2 ? 1.9 : 2.5) : 3.2) / this.ch;
          if (e.kind === "boss") this.bossAttack(e);
          else { sfx.warn(); this.addZone("ring", this.px, this.pz, 0, 1.0, 2.6); }
        }
      }
      e.x += (dx / d) * s * dt + e.kx * dt;
      e.z += (dz / d) * s * dt + e.kz * dt;
      e.kx *= Math.max(0, 1 - dt * 8); e.kz *= Math.max(0, 1 - dt * 8);
      const er = Math.hypot(e.x, e.z);
      if (er > ARENA_R - 0.3) { e.x *= (ARENA_R - 0.3) / er; e.z *= (ARENA_R - 0.3) / er; }
      e.m.root.position.set(e.x, 0, e.z);
      e.m.body.rotation.y = Math.atan2(dx, dz);
      e.m.anim(e.t, dt);
      if (e.flash > 0) {
        e.flash -= dt;
        const on = e.flash > 0;
        e.m.mats.forEach((m, i) => {
          m.userData.ei ??= m.emissiveIntensity;
          if (on) { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = e.kind === "boss" || e.kind === "mini" ? 0.2 : e.kind === "slime" ? 0.25 : 0.35; }
          else { m.emissive.copy(e.m.base[i]); m.emissiveIntensity = m.userData.ei; }
        });
      } else e.flash -= dt;
      if (e.bar) { const f = Math.max(0.001, e.hp / e.max); e.bar.scale.x = f; e.bar.position.x = -(1 - f) * 0.6; }
      if (d < e.r + 0.45 && e.spawn >= 1) {
        if (this.mode === "neko" && this.dashT > 0) continue;
        this.hurt(e.dmg);
        if (e.kind !== "boss") { e.kx -= (dx / d) * 5; e.kz -= (dz / d) * 5; }
      }
    }
    // separation
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      const a = es[i], b = es[j];
      const dx = b.x - a.x, dz = b.z - a.z, rr = a.r + b.r;
      if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
      const d = Math.hypot(dx, dz) || 0.01;
      if (d < rr) { const p = (rr - d) / 2 / d; a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p; }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.over) return;

    this.updateZones(dt);

    // gems
    const mag = 4.2 + this.ups.magnet * 1.6 + (this.mode === "boss" ? 4 : 0);
    this.gems = this.gems.filter((g) => {
      g.t += dt;
      const dx = this.px - g.x, dz = this.pz - g.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < mag || (g.core && d < 6) || g.t > 8) g.pull = true;
      if (g.pull) { const s = 10 + g.t * 2; const st = Math.min(d, s * dt + 0.05); g.x += (dx / d) * st; g.z += (dz / d) * st; }
      g.o.position.set(g.x, Math.sin(g.t * 4) * 0.1, g.z);
      g.o.children[0].rotation.y += dt * 4;
      if (d < 0.7) {
        this.root.remove(g.o);
        if (g.core) { this.core = true; sfx.core(); this.hooks.banner("INTI DATA SIBER!", "Bonus +1 buku saat kamu menang!", "#ffc23a"); this.parts.burst(this.px, 1.5, this.pz, C.gold, 60, 8, 0.8); }
        else this.gainXp(g.v);
        return false;
      }
      return true;
    });

    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    if (this.dur && this.time >= this.dur) this.finish(true);
    this.placeCam(dt);
  }

  placeCam(dt: number) {
    const aspect = this.camera.aspect;
    const portrait = aspect < 1;
    const tx = clamp(this.px, -8, 8), tz = clamp(this.pz, -8, 8);
    const k = dt >= 1 ? 1 : Math.min(1, dt * 5);
    this.camLook.x = lerp(this.camLook.x, tx, k);
    this.camLook.z = lerp(this.camLook.z, tz, k);
    const boss = this.mode === "boss" ? 1.25 : 1;
    const dist = (portrait ? 10.5 : 9.5) * boss;
    const h = (portrait ? 10.5 : 8.5) * boss;
    this.camPos.set(this.camLook.x, h, this.camLook.z + dist);
    const s = this.shake * 0.6;
    this.camera.position.set(this.camPos.x + rand(-s, s), this.camPos.y + rand(-s, s), this.camPos.z);
    this.camera.lookAt(this.camLook.x, 0.5, this.camLook.z - (this.mode === "boss" ? 3 : 1.2));
  }

  hud() {
    const b = this.boss && !this.boss.dead ? this.boss : null;
    return {
      hp: this.hp, maxHp: this.maxHp, shield: this.shield, level: this.level, xp: this.xp / this.need,
      time: this.dur ? Math.max(0, this.dur - this.time) : this.time, kills: this.kills, combo: this.combo, score: this.score,
      dash: 1 - this.dashCd / this.dashMax, boss: b ? b.hp / b.max : -1, bossName: b ? (b.kind === "boss" ? "MEGA CYBER-GOLEM" : "MINI-BOSS") : "",
      core: this.core, hurt: this.hurtFlash, ups: { ...this.ups }, wave: this.wave,
    };
  }

  dispose() { this.over = true; this.world.scene.remove(this.root); }
}
