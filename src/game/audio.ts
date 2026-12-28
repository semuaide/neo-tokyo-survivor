class Sfx {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  muted = localStorage.getItem("nts-mute") === "1";
  last: Record<string, number> = {};
  noiseBuf: AudioBuffer | null = null;
  musicT = 0;
  musicOn = false;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  setMuted(m: boolean) {
    this.muted = m;
    localStorage.setItem("nts-mute", m ? "1" : "0");
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
  ok(k: string, gap: number) {
    if (!this.ctx || this.muted) return false;
    const n = this.ctx.currentTime;
    if ((this.last[k] ?? -1) + gap > n) return false;
    this.last[k] = n;
    return true;
  }
  tone(f0: number, f1: number, dur: number, type: OscillatorType = "square", vol = 0.12, delay = 0) {
    const c = this.ctx!; const t = c.currentTime + delay;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master!); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur: number, f0: number, f1: number, vol = 0.15, delay = 0, type: BiquadFilterType = "bandpass") {
    const c = this.ctx!; const t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master!); s.start(t); s.stop(t + dur + 0.02);
  }
  pew() { if (this.ok("pew", 0.07)) this.tone(1100, 260, 0.09, "square", 0.035); }
  zap() { if (this.ok("zap", 0.1)) { this.noise(0.18, 5000, 900, 0.16); this.tone(1800, 120, 0.14, "sawtooth", 0.05); } }
  hit() { if (this.ok("hit", 0.05)) this.tone(320, 140, 0.05, "triangle", 0.06); }
  ko() { if (this.ok("ko", 0.06)) { this.noise(0.14, 2400, 300, 0.12, 0, "lowpass"); this.tone(500, 90, 0.12, "sine", 0.1); } }
  xp(n: number) { if (this.ok("xp", 0.04)) { const f = 900 + Math.min(n, 24) * 30; this.tone(f, f * 1.5, 0.07, "sine", 0.06); } }
  dash() { if (this.ok("dash", 0.1)) { this.noise(0.28, 400, 4000, 0.25); this.tone(200, 900, 0.2, "sine", 0.08); } }
  nova() { if (this.ok("nova", 0.2)) { this.tone(160, 30, 0.5, "sine", 0.3); this.noise(0.5, 3000, 100, 0.25, 0, "lowpass"); } }
  hurt() { if (this.ok("hurt", 0.2)) { this.tone(220, 70, 0.2, "sawtooth", 0.12); } }
  level() { if (this.ok("lvl", 0.2)) [0, 4, 7, 12, 16].forEach((s, i) => { const f = 440 * Math.pow(2, s / 12); this.tone(f, f, 0.16, "square", 0.06, i * 0.06); this.tone(f / 2, f / 2, 0.2, "triangle", 0.08, i * 0.06); }); }
  pick() { if (this.ok("pick", 0.1)) { this.tone(660, 1320, 0.15, "triangle", 0.12); this.tone(990, 1980, 0.2, "sine", 0.08, 0.06); } }
  siren() { if (this.ok("siren", 1)) for (let i = 0; i < 3; i++) { this.tone(440, 880, 0.35, "sawtooth", 0.07, i * 0.7); this.tone(880, 440, 0.35, "sawtooth", 0.07, i * 0.7 + 0.35); } }
  meow() {
    if (!this.ok("meow", 0.25)) return;
    const c = this.ctx!; const t = c.currentTime;
    const o = c.createOscillator(); const g = c.createGain(); const f = c.createBiquadFilter();
    o.type = "sawtooth"; f.type = "bandpass"; f.Q.value = 3;
    o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(880, t + 0.1); o.frequency.exponentialRampToValueAtTime(480, t + 0.32);
    f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2200, t + 0.1); f.frequency.linearRampToValueAtTime(800, t + 0.32);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(f); f.connect(g); g.connect(this.master!); o.start(t); o.stop(t + 0.36);
    this.tone(1568, 1568, 0.12, "sine", 0.06, 0.05); this.tone(2093, 2093, 0.16, "sine", 0.05, 0.12);
  }
  slash() { if (this.ok("slash", 0.08)) { this.noise(0.2, 6000, 600, 0.22); this.tone(1400, 200, 0.18, "sawtooth", 0.06); } }
  warn() { if (this.ok("warn", 0.3)) { this.tone(700, 700, 0.1, "square", 0.05); this.tone(700, 700, 0.1, "square", 0.05, 0.15); } }
  beam() { if (this.ok("beam", 0.2)) { this.tone(120, 60, 0.6, "sawtooth", 0.12); this.noise(0.6, 1500, 200, 0.2, 0, "lowpass"); } }
  fanfare() {
    if (!this.ok("fan", 1)) return;
    const seq = [0, 4, 7, 12, 7, 12, 16, 19];
    seq.forEach((s, i) => { const f = 392 * Math.pow(2, s / 12); this.tone(f, f, i === seq.length - 1 ? 0.8 : 0.18, "square", 0.06, i * 0.09); this.tone(f / 2, f / 2, 0.25, "triangle", 0.1, i * 0.09); });
    this.noise(0.8, 800, 6000, 0.08, 0.6);
  }
  lose() { if (this.ok("lose", 1)) [0, -3, -7, -12].forEach((s, i) => { const f = 440 * Math.pow(2, s / 12); this.tone(f, f * 0.97, 0.25, "triangle", 0.12, i * 0.16); }); }
  click() { if (this.ok("click", 0.05)) this.tone(800, 1200, 0.05, "square", 0.04); }
  core() { if (this.ok("core", 0.5)) [0, 7, 12, 19, 24].forEach((s, i) => { const f = 523 * Math.pow(2, s / 12); this.tone(f, f, 0.3, "sine", 0.1, i * 0.07); }); }

  // light synthwave pulse during combat
  step = 0;
  music(dt: number, intense: boolean) {
    if (!this.ctx || this.muted) return;
    this.musicT -= dt;
    if (this.musicT > 0) return;
    this.musicT += intense ? 0.13 : 0.15;
    if (this.musicT < 0) this.musicT = 0.13;
    const roots = [55, 55, 43.65, 49];
    const bar = Math.floor(this.step / 16) % 4;
    const root = roots[bar];
    const s = this.step % 16;
    if (s % 2 === 0) this.tone(root * (s % 4 === 2 ? 2 : 1), root * (s % 4 === 2 ? 2 : 1), 0.12, "sawtooth", 0.035);
    if (s % 4 === 0) this.tone(140, 40, 0.12, "sine", 0.12);
    if (s % 4 === 2) this.noise(0.04, 8000, 6000, 0.03, 0, "highpass");
    const arp = [0, 7, 12, 15, 12, 7, 3, 7];
    if (s % 2 === 1) { const f = root * 8 * Math.pow(2, arp[(s >> 1) % 8] / 12); this.tone(f, f, 0.08, "triangle", 0.025); }
    this.step++;
  }
}
export const sfx = new Sfx();
