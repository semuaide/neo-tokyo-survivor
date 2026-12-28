import { useMemo, useState } from "react";
import data from "../data/books.json";
import { Icon } from "./icons";
import { sfx } from "../game/audio";

export interface Book { id: number; title: string; author: string; category: string; summary: string; chapters: { title: string; summary: string; takeaway: string }[] }
export const BOOKS = data as Book[];
const KEY = "neo-archive-v1-tema";
export function loadUnlocked(): number[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "number") : []; } catch { return []; }
}
export function saveUnlocked(ids: number[]) { localStorage.setItem(KEY, JSON.stringify(ids)); }
export function unlockNext(cur: number[], n: number) {
  const left = BOOKS.filter((b) => !cur.includes(b.id));
  // shuffle deterministically-ish across categories
  const out: Book[] = [];
  const pool = [...left];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

const PAL = [["#22e8ff", "#0b2a5a"], ["#ff4fd8", "#3a0a4a"], ["#ffc23a", "#4a1a0a"], ["#9dff3a", "#0a3a2a"], ["#b48cff", "#1e0a4a"], ["#ff6a6a", "#3a0a1e"]];
export function Cover({ b, locked, big }: { b: Book; locked?: boolean; big?: boolean }) {
  const [c1, c2] = PAL[b.id % PAL.length];
  const pat = b.id % 4;
  const [failed, setFailed] = useState(false);
  const photo = !locked && !failed;
  return (
    <div className={"book-card" + (big ? " big" : "")}>
      <div className={"cover" + (locked ? " locked" : "") + (photo ? " photo" : "")} style={{ ["--c1" as string]: c1, ["--c2" as string]: c2 }}>
        {photo ? (
          <img className="cover-img" src={"./covers/" + b.id + ".jpg"} alt={"Sampul " + b.title} loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />
        ) : (
          <svg className="cover-art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden>
            {pat === 0 && [10, 20, 30, 40].map((r) => <circle key={r} cx="50" cy="52" r={r} fill="none" stroke={c1} strokeOpacity={1 - r / 50} strokeWidth="1.5" />)}
            {pat === 1 && Array.from({ length: 8 }, (_, i) => <path key={i} d={"M0 " + (20 + i * 9) + " L50 " + (8 + i * 9) + " L100 " + (20 + i * 9)} fill="none" stroke={c1} strokeOpacity={0.9 - i * 0.1} strokeWidth="1.5" />)}
            {pat === 2 && Array.from({ length: 12 }, (_, i) => <rect key={i} x={8 + i * 7.2} y={80 - ((i * 37 + b.id * 13) % 50) - 10} width="4" height={((i * 37 + b.id * 13) % 50) + 10} fill={c1} fillOpacity="0.7" />)}
            {pat === 3 && <><path d="M50 14 84 34v40L50 94 16 74V34z" fill="none" stroke={c1} strokeWidth="2" /><path d="M50 30 70 42v24L50 78 30 66V42z" fill={c1} fillOpacity="0.35" stroke={c1} /></>}
            <path d="M0 0h18M0 0v18M100 140H82M100 140v-18" stroke={c1} strokeWidth="3" />
          </svg>
        )}
        {!photo && <div className="cover-id">#{String(b.id).padStart(2, "0")}</div>}
        {locked ? <div className="cover-lock"><Icon n="lock" s={22} /><span>TERKUNCI</span></div> : !photo ? (
          <div className="cover-txt"><b>{b.title}</b><small>{b.author}</small></div>
        ) : null}
      </div>
      {!locked && (
        <div className="cover-cap"><b>{b.title}</b><small>{b.author}</small></div>
      )}
    </div>
  );
}

export function Reader({ b, onClose }: { b: Book; onClose: () => void }) {
  const [c1] = PAL[b.id % PAL.length];
  return (
    <div className="reader-wrap" onClick={onClose}>
      <div className="reader" style={{ ["--c1" as string]: c1 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={b.title}>
        <div className="reader-grip" />
        <button className="icon-btn reader-x" aria-label="Tutup" onClick={onClose}><Icon n="close" /></button>
        <div className="reader-head">
          <Cover b={b} />
          <div>
            <span className="tag">{b.category}</span>
            <h2>{b.title}</h2>
            <p className="author">{b.author}</p>
          </div>
        </div>
        <p className="reader-sum">{b.summary}</p>
        <h3 className="reader-h3"><Icon n="book" s={16} /> Kerangka &amp; Ringkasan Bab</h3>
        <ol className="chapters">
          {b.chapters.map((c, i) => (
            <li key={i}>
              <span className="ch-n">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h4>{c.title}</h4>
                <p>{c.summary}</p>
                <p className="take"><b>Inti:</b> {c.takeaway}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function Vault({ unlocked, fresh, onClose }: { unlocked: number[]; fresh: number[]; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Semua");
  const [open, setOpen] = useState<Book | null>(null);
  const cats = useMemo(() => ["Semua", "Terbuka", ...Array.from(new Set(BOOKS.map((b) => b.category)))], []);
  const list = BOOKS.filter((b) => {
    const u = unlocked.includes(b.id);
    if (cat === "Terbuka" && !u) return false;
    if (cat !== "Semua" && cat !== "Terbuka" && b.category !== cat) return false;
    if (q) { const s = q.toLowerCase(); return u && (b.title + " " + b.author + " " + b.category).toLowerCase().includes(s); }
    return true;
  }).sort((a, b) => Number(unlocked.includes(b.id)) - Number(unlocked.includes(a.id)) || Number(fresh.includes(b.id)) - Number(fresh.includes(a.id)) || a.id - b.id);
  return (
    <div className="vault">
      <header className="vault-head">
        <button className="icon-btn" aria-label="Kembali" onClick={onClose}><Icon n="back" /></button>
        <div className="vault-title"><small>BRANKAS HOLOGRAFIK</small><h1>NEO-ARCHIVE</h1></div>
        <div className="vault-count"><b>{unlocked.length}</b>/{BOOKS.length}</div>
      </header>
      <div className="vault-prog"><i style={{ width: (unlocked.length / BOOKS.length) * 100 + "%" }} /></div>
      {fresh.length > 0 && (
        <div className="vault-fresh"><Icon n="core" s={18} /><span><b>Kapsul Data terbuka!</b> {fresh.length} buku baru masuk ke Neo-Archive.</span></div>
      )}
      {unlocked.length === 0 && <div className="vault-fresh"><Icon n="lock" s={18} /><span>Menangkan satu ronde untuk membuka Kapsul Data berisi 3–4 buku.</span></div>}
      <label className="search"><Icon n="search" s={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari judul atau penulis…" /></label>
      <div className="chips">{cats.map((c) => <button key={c} className={"chip" + (c === cat ? " on" : "")} onClick={() => { sfx.click(); setCat(c); }}>{c}</button>)}</div>
      <div className="shelf">
        {list.map((b) => {
          const u = unlocked.includes(b.id);
          return (
            <button key={b.id} className={"slot" + (fresh.includes(b.id) ? " fresh" : "")} disabled={!u} onClick={() => { sfx.click(); setOpen(b); }} aria-label={u ? b.title : "Buku terkunci"}>
              <Cover b={b} locked={!u} />
              {fresh.includes(b.id) && <span className="new">BARU</span>}
            </button>
          );
        })}
        {list.length === 0 && <p className="empty">Tidak ada buku yang cocok.</p>}
      </div>
      {open && <Reader b={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
