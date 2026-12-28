import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Engine } from "./game/engine";
import { Game, MODES, ModeId, RunStats } from "./game/game";
import { UPGRADES, UpDef } from "./game/upgrades";
import { sfx } from "./game/audio";
import { Icon } from "./ui/icons";
import { AdaptResult, loadAdaptive, levelOf, recordRun } from "./game/adaptive";
import { BOOKS, Book, Cover, Reader, Vault, loadUnlocked, saveUnlocked, unlockNext } from "./ui/books";

type Hud = ReturnType<Game["hud"]>;
type Screen = "menu" | "play" | "end";
const ADAPT_KEY = "neo-tokyo-adaptive-v1";

export default function App() {
  const cv = useRef<HTMLCanvasElement>(null);
  const numLayer = useRef<HTMLDivElement>(null);
  const eng = useRef<Engine | null>(null);
  const [screen, setScreen] = useState<Screen>("menu");
  const [mode, setMode] = useState<ModeId>("survivor");
  const [hud, setHud] = useState<Hud | null>(null);
  const [cards, setCards] = useState<UpDef[] | null>(null);
  const [banner, setBanner] = useState<{ t: string; s: string; c: string; k: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(sfx.muted);
  const [unlocked, setUnlocked] = useState<number[]>(loadUnlocked);
  const [result, setResult] = useState<{ win: boolean; st: RunStats; books: Book[] } | null>(null);
  const [vault, setVault] = useState(false);
  const [fresh, setFresh] = useState<number[]>([]);
  const [reading, setReading] = useState<Book | null>(null);
  const [adapt, setAdapt] = useState<AdaptResult | null>(null);
  const [adaptLv, setAdaptLv] = useState(() => levelOf(loadAdaptive(ADAPT_KEY)));
  const [joy, setJoy] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const joyId = useRef<number | null>(null);
  const joyO = useRef({ x: 0, y: 0 });
  const keys = useRef(new Set<string>());
  const unlockedRef = useRef(unlocked);
  unlockedRef.current = unlocked;

  useEffect(() => {
    const e = new Engine(cv.current!);
    eng.current = e;
    if (location.search.includes("uji")) (window as unknown as { __neo: Engine }).__neo = e;
    const pool: HTMLDivElement[] = [];
    const v = new THREE.Vector3();
    let acc = 0;
    e.onFrame = (g) => {
      const L = numLayer.current;
      if (!L) return;
      const nums = g ? g.nums : [];
      while (pool.length < nums.length) { const d = document.createElement("div"); d.className = "dmg"; L.appendChild(d); pool.push(d); }
      for (let i = 0; i < pool.length; i++) {
        const d = pool[i], n = nums[i];
        if (!n) { d.style.display = "none"; continue; }
        v.set(n.x, n.y + n.t * 1.6, n.z).project(e.camera);
        const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
        const pop = n.t < 0.1 ? 1.5 - n.t * 5 : 1;
        d.style.display = "block";
        d.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${pop * (n.crit ? 1.3 : 1)})`;
        d.style.opacity = String(Math.min(1, (0.75 - n.t) * 4));
        d.style.color = n.crit && !n.text ? "#ffd23a" : n.color;
        const txt = n.text ?? (n.crit ? n.v + "!" : String(n.v));
        if (d.textContent !== txt) d.textContent = txt;
      }
      if (g && ++acc % 3 === 0) setHud(g.hud());
    };
    return () => e.dispose();
  }, []);

  useEffect(() => { if (eng.current) eng.current.mode = mode; }, [mode]);
  useEffect(() => { if (eng.current) eng.current.hidden = vault; }, [vault]);

  const start = useCallback(() => {
    sfx.unlock(); sfx.click();
    setResult(null); setCards(null); setPaused(false); setBanner(null); setFresh([]);
    setAdapt(null);
    const g = eng.current!.start(mode, {
      levelUp: () => { /* skill aktif otomatis; tidak ada modal, joystick tetap aktif */ },
      banner: (t, s, c) => setBanner({ t, s, c, k: performance.now() }),
      end: (win, st) => {
        const progress = st.mode === "boss" ? 1 - st.bossLeft : Math.min(1, st.time / (MODES[st.mode].dur || 60));
        const hpR = Math.max(0, st.hp / st.maxHp);
        const perf = win ? Math.min(1, 0.35 + hpR * 0.45 + Math.min(st.combo, 60) / 60 * 0.2) : Math.min(1, progress * 0.6 + Math.min(st.combo, 40) / 40 * 0.2);
        const ar = recordRun(ADAPT_KEY, { win, perf, progress: win ? 1 : progress });
        setAdapt(ar); setAdaptLv(ar.level);
        let books: Book[] = [];
        {
          // Menang: 3-4 buku. Kalah: tetap dapat 1 buku hiburan.
          const n = win ? (st.core || st.combo >= 60 ? 4 : 3) : 1;
          books = unlockNext(unlockedRef.current, n);
          const next = [...unlockedRef.current, ...books.map((b) => b.id)];
          saveUnlocked(next); setUnlocked(next); setFresh(books.map((b) => b.id));
          if (win) sfx.fanfare();
        }
        setCards(null);
        setResult({ win, st, books });
        setScreen("end");
      },
    }, loadAdaptive(ADAPT_KEY));
    setHud(g.hud());
    setScreen("play");
  }, [mode]);

  const toMenu = () => { sfx.click(); eng.current!.stop(); setScreen("menu"); setCards(null); setPaused(false); setResult(null); setBanner(null); setHud(null); };

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 2200);
    return () => clearTimeout(t);
  }, [banner]);


  useEffect(() => {
    const sync = () => {
      const g = eng.current?.game; if (!g || joyId.current !== null) return;
      const k = keys.current;
      let x = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
      let z = (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0);
      const l = Math.hypot(x, z); if (l) { x /= l; z /= l; }
      g.input = { x, z };
    };
    const dn = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      const e = eng.current; if (!e?.game) return;
      if (k === " ") { ev.preventDefault(); e.game.dash(); return; }
      if (k === "escape" || k === "p") { setPaused((p) => { e.paused = !p; return !p; }); return; }
      if (["1", "2", "3"].includes(k)) { setCards((c) => { if (c) { const u = c[+k - 1]; if (u) { e.game!.apply(u.id); return null; } } return c; }); return; }
      keys.current.add(k); sync();
    };
    const up = (ev: KeyboardEvent) => { keys.current.delete(ev.key.toLowerCase()); sync(); };
    addEventListener("keydown", dn); addEventListener("keyup", up);
    return () => { removeEventListener("keydown", dn); removeEventListener("keyup", up); };
  }, []);

  const R = 52;
  const onDown = (ev: React.PointerEvent) => {
    sfx.unlock();
    if (joyId.current !== null || screen !== "play" || cards || paused) return;
    joyId.current = ev.pointerId;
    (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
    joyO.current = { x: ev.clientX, y: ev.clientY };
    setJoy({ x: ev.clientX, y: ev.clientY, dx: 0, dy: 0 });
  };
  const onMove = (ev: React.PointerEvent) => {
    if (ev.pointerId !== joyId.current) return;
    let dx = ev.clientX - joyO.current.x, dy = ev.clientY - joyO.current.y;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    setJoy({ ...joyO.current, dx, dy });
    const g = eng.current?.game;
    if (g) g.input = { x: dx / R, z: dy / R };
  };
  const onUp = (ev: React.PointerEvent) => {
    if (ev.pointerId !== joyId.current) return;
    joyId.current = null; setJoy(null);
    const g = eng.current?.game; if (g) g.input = { x: 0, z: 0 };
  };

  const toggleMute = () => { sfx.unlock(); sfx.setMuted(!muted); setMuted(!muted); };
  const M = MODES[mode];

  return (
    <div className="app">
      <canvas ref={cv} className="stage" />
      <div className="vignette" />
      <div ref={numLayer} className="nums" style={{ display: screen === "play" ? "block" : "none" }} />

      {screen === "menu" && !vault && (
        <div className="menu">
          <div className="menu-top">
            <span className="gh-badge"><i />SEMUAIDE GITHUB</span>
            <span className="kicker"><i /> ARENA ATAP NEO-TOKYO</span>
            <h1 className="logo"><span>NEO-TOKYO</span><b>SURVIVOR</b></h1>
            <p className="tagline">Bertahan, tingkatkan senjata, buka buku legendaris!</p>
            <span className="adapt-chip" title="Tingkat kesulitan menyesuaikan kemampuanmu"><i />Tingkat Adaptif {adaptLv}/10</span>
          </div>
          <button className="icon-btn mute-menu" aria-label="Suara" onClick={toggleMute}><Icon n={muted ? "mute" : "sound"} /></button>
          <div className="dock" style={{ ["--m" as string]: M.color }}>
            <div className="modes" role="tablist">
              {(Object.keys(MODES) as ModeId[]).map((id) => (
                <button key={id} role="tab" aria-selected={mode === id} aria-label={MODES[id].name} className={"mode" + (mode === id ? " on" : "")} style={{ ["--c" as string]: MODES[id].color }} onClick={() => { sfx.unlock(); sfx.click(); setMode(id); }}>
                  <Icon n={id} s={22} />
                  <span>{MODES[id].short}</span>
                  <small>{MODES[id].dur ? MODES[id].dur + " dtk" : "Duel"}</small>
                </button>
              ))}
            </div>
            <div className="mode-desc"><b>{M.name}</b><span>{M.desc}</span></div>
            <button className="go" onClick={start}><Icon n="chain" s={20} /> MULAI BERTARUNG</button>
            <button className="arch" onClick={() => { sfx.unlock(); sfx.click(); setFresh([]); setVault(true); }}>
              <Icon n="book" s={18} /> Neo-Archive <b>{unlocked.length} / {BOOKS.length} Buku</b>
            </button>
          </div>
        </div>
      )}

      {screen === "play" && hud && (
        <div className="hud">
          <div className="hurt" style={{ opacity: hud.hurt * 0.8 }} />
          <div className="touch" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          <div className="xpbar"><i style={{ width: hud.xp * 100 + "%" }} /><span>LV {hud.level}</span></div>
          <div className="hud-top">
            <div className="hud-l">
              <div className="hp"><Icon n="heart" s={14} w={2.5} /><div className="hpbar"><i style={{ width: (hud.hp / hud.maxHp) * 100 + "%" }} /></div><b>{Math.ceil(hud.hp)}</b></div>
              <div className="stats">
                <span className="lv">LV {hud.level}</span>
                <span><Icon n="skull" s={13} /> {hud.kills}</span>
                <span className="score">{hud.score.toLocaleString("id-ID")}</span>
                {hud.shield > 0 && <span className="sh"><Icon n="shield" s={13} /> {hud.shield}</span>}
                {hud.core && <span className="cr"><Icon n="core" s={13} /></span>}
              </div>
            </div>
            <div className="timer"><small>{mode === "boss" ? "DUEL" : "SISA WAKTU"}</small><b>{mode === "boss" ? Math.floor(hud.time) : Math.ceil(hud.time)}</b></div>
            <div className="hud-r">
              <button className="icon-btn" aria-label="Suara" onClick={toggleMute}><Icon n={muted ? "mute" : "sound"} s={18} /></button>
              <button className="icon-btn" aria-label="Jeda" onClick={() => { eng.current!.paused = true; setPaused(true); }}><Icon n="pause" s={18} w={3} /></button>
            </div>
          </div>
          {hud.boss >= 0 && (
            <div className="bossbar"><div className="boss-name"><Icon n="boss" s={14} /> {hud.bossName}<b>{Math.ceil(hud.boss * 100)}%</b></div><div className="boss-track"><i style={{ width: hud.boss * 100 + "%" }} /></div></div>
          )}
          <div className="uplist" style={{ top: hud.boss >= 0 ? 150 : 100 }}>
            {UPGRADES.filter((u) => hud.ups[u.id] > 0).map((u) => <span key={u.id} style={{ color: u.color, borderColor: u.color }}><Icon n={u.icon} s={14} /><em>{hud.ups[u.id]}</em></span>)}
          </div>
          {hud.combo >= 3 && (
            <div className="combo" style={{ top: hud.boss >= 0 ? 150 : 104 }}><small>COMBO</small><b>x{hud.combo}!</b></div>
          )}
          {banner && <div className="banner" key={banner.k} style={{ ["--c" as string]: banner.c }}><b>{banner.t}</b><span>{banner.s}</span></div>}

          <div className={"joy" + (joy ? " on" : "")} style={joy ? { left: joy.x, top: joy.y } : undefined}>
            <div className="joy-knob" style={{ transform: `translate(${joy?.dx ?? 0}px,${joy?.dy ?? 0}px)` }} />
            {!joy && <small>GESER</small>}
          </div>
          <button className={"dash" + (hud.dash >= 1 ? " ready" : "")} aria-label="Dash" onPointerDown={(e) => { e.stopPropagation(); sfx.unlock(); eng.current?.game?.dash(); }}>
            <svg viewBox="0 0 100 100" className="dash-ring"><circle cx="50" cy="50" r="45" className="bg" /><circle cx="50" cy="50" r="45" className="fg" strokeDasharray={283} strokeDashoffset={283 * (1 - hud.dash)} /></svg>
            <span>⚡</span><b>DASH</b>
          </button>
        </div>
      )}

      {paused && screen === "play" && (
        <div className="modal">
          <div className="panel">
            <h2>JEDA</h2>
            <button className="go" onClick={() => { eng.current!.paused = false; setPaused(false); }}>LANJUTKAN</button>
            <button className="arch" onClick={toMenu}>Kembali ke Menu</button>
          </div>
        </div>
      )}

      {screen === "end" && result && !vault && (
        <div className={"end " + (result.win ? "win" : "lose")}>
          {result.win ? (
            <>
              <div className="capsule-stage">
                <div className="rays" />
                <div className="capsule"><div className="cap-top" /><div className="cap-core"><Icon n="core" s={44} /></div><div className="cap-bot" /></div>
              </div>
              <small className="end-k">{result.st.mode === "boss" ? "MEGA CYBER-GOLEM TUMBANG!" : "KAMU BERHASIL BERTAHAN!"}</small>
              <h2 className="end-t">KAPSUL DATA TERBUKA</h2>
              <p className="end-s">{result.books.length ? `${result.books.length} buku best seller baru masuk ke Neo-Archive` : "Semua " + BOOKS.length + " buku sudah kamu koleksi!"}</p>
              <div className="reveal">
                {result.books.map((b, i) => <div key={b.id} style={{ animationDelay: 500 + i * 160 + "ms" }}><Cover b={b} /></div>)}
              </div>
            </>
          ) : (
            <>
              <small className="end-k">SINYAL TERPUTUS</small>
              <h2 className="end-t">KAMU TUMBANG</h2>
              <p className="end-s">{result.books.length ? "Hadiah hiburan: 1 buku baru terbuka untukmu!" : "Semua " + BOOKS.length + " buku sudah kamu koleksi!"}</p>
              {result.books.length > 0 && (
                <div className="consolation">
                  {result.books.map((b) => (
                    <button key={b.id} className="consolation-card" onClick={() => { sfx.click(); setReading(b); }} aria-label={"Baca ringkasan " + b.title}>
                      <Cover b={b} />
                      <span className="consolation-info">
                        <em>BUKU HIBURAN</em>
                        <b>{b.title}</b>
                        <small>{b.author}</small>
                        <i>Ketuk untuk baca ringkasan &amp; kerangka bab →</i>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {adapt && (
            <div className={"adapt-note " + adapt.dir} role="status">
              <b>{adapt.dir === "up" ? "▲ " : adapt.dir === "down" ? "♥ " : "✦ "}{adapt.title}</b>
              <span>{adapt.sub}</span>
              <small>Tingkat Adaptif {adapt.level}/10</small>
            </div>
          )}
          <div className="end-stats">
            <div><b>{result.st.kills}</b><small>Musuh</small></div>
            <div><b>{result.st.level}</b><small>Level</small></div>
            <div><b>x{result.st.combo}</b><small>Kombo</small></div>
            <div><b>{result.st.score.toLocaleString("id-ID")}</b><small>Skor</small></div>
          </div>
          <div className="end-btns">
            {result.win && <button className="go" onClick={() => { sfx.click(); setVault(true); }}><Icon n="book" s={18} /> BUKA NEO-ARCHIVE</button>}
            <div className="row">
              <button className={result.win ? "arch" : "go"} onClick={start}>MAIN LAGI</button>
              <button className="arch" onClick={toMenu}>Menu</button>
            </div>
          </div>
        </div>
      )}

      {vault && <Vault unlocked={unlocked} fresh={fresh} onClose={() => { setVault(false); if (screen === "end") toMenu(); }} />}
      {reading && <Reader b={reading} onClose={() => setReading(null)} />}
    </div>
  );
}
