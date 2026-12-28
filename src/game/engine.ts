import * as THREE from "three";
import { World } from "./world";
import { Neko, Ronin } from "./chars";
import { Game, Hooks, ModeId } from "./game";
import { C, floorGlow, glowMat, mesh } from "./kit";
import { AdaptiveState } from "./adaptive";

export class Engine {
  renderer: THREE.WebGLRenderer;
  world: World;
  camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  game: Game | null = null;
  paused = false;
  frozen = false;
  hidden = false;
  menuRonin = new Ronin();
  menuNeko = new Neko();
  menuGroup = new THREE.Group();
  mode: ModeId = "survivor";
  t = 0;
  raf = 0;
  last = performance.now();
  onFrame?: (g: Game | null) => void;
  beams: THREE.Mesh[] = [];

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.world = new World(this.renderer);
    this.world.scene.add(this.menuGroup);
    this.menuGroup.add(this.menuRonin.root, this.menuNeko.root);
    this.menuRonin.root.position.set(-1.0, 0.08, 0);
    this.menuNeko.root.position.set(1.1, 0.08, 0.4);
    this.menuNeko.root.scale.setScalar(1.05);
    for (const [x, col] of [[-1.0, C.cyan], [1.1, C.magenta]] as const) {
      const b = mesh(new THREE.CylinderGeometry(0.9, 1.1, 6, 24, 1, true), glowMat(col, 0.07), this.menuGroup, x, 3, 0);
      this.beams.push(b);
      const f = floorGlow(col, 3, 0.5, this.menuGroup); f.position.set(x, 0.12, 0);
    }
    this.resize();
    window.addEventListener("resize", this.resize);
    this.loop();
  }
  resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.setFov();
  };
  setFov() {
    const p = this.camera.aspect < 1;
    this.camera.fov = this.game ? (p ? 58 : 50) : (p ? 55 : 45);
    this.camera.updateProjectionMatrix();
  }
  start(mode: ModeId, hooks: Hooks, adapt: AdaptiveState | null = null) {
    this.stop();
    this.menuGroup.visible = false;
    this.world.pad.visible = false;
    this.world.city.rotation.y = 0;
    this.game = new Game(this.world, mode, hooks, this.camera, adapt);
    this.setFov();
    this.game.placeCam(1);
    this.paused = false;
    return this.game;
  }
  stop() {
    this.game?.dispose();
    this.game = null;
    this.menuGroup.visible = true;
    this.world.pad.visible = true;
    this.paused = false;
    this.frozen = false;
    this.setFov();
  }
  menuUpdate(dt: number) {
    this.t += dt;
    const t = this.t;
    this.world.city.rotation.y += dt * 0.04;
    this.menuRonin.update(dt, 0, 0, 0);
    this.menuNeko.update(dt, 0, 0, 0);
    this.menuRonin.root.rotation.y = 0.35 + Math.sin(t * 0.8) * 0.12;
    this.menuNeko.root.rotation.y = -0.45 + Math.sin(t * 0.9 + 1) * 0.15;
    const focusNeko = this.mode === "neko";
    this.menuRonin.root.position.z += ((focusNeko ? -0.6 : 0.3) - this.menuRonin.root.position.z) * Math.min(1, dt * 4);
    this.menuNeko.root.position.z += ((focusNeko ? 0.9 : 0.2) - this.menuNeko.root.position.z) * Math.min(1, dt * 4);
    this.beams.forEach((b, i) => ((b.material as THREE.MeshBasicMaterial).opacity = 0.05 + Math.sin(t * 2 + i) * 0.025));
    const p = this.camera.aspect < 1;
    const a = Math.sin(t * 0.25) * 0.18;
    const d = p ? 9.2 : 7.5;
    this.camera.position.set(Math.sin(a) * d + 0.1, p ? 2.3 : 2.4, Math.cos(a) * d);
    this.camera.lookAt(0.1, p ? 0.6 : 1.0, 0);
  }
  loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.frozen) {
      this.world.update(dt);
      if (this.game) { if (!this.paused) this.game.update(dt); }
      else this.menuUpdate(dt);
    }
    this.onFrame?.(this.game);
    if (!this.hidden) this.renderer.render(this.world.scene, this.camera);
  };
  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
  }
}
