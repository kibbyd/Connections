"use client";

import { useEffect, useRef, useState } from "react";
import { centre, catalogues } from "../lib/data";

// The board: passages as nodes in 3D space, red thread pathways between them.
// Only the neighbourhood renders, never the whole Bible at once,
// so it stays light on a small tablet. Drag to turn the board, tap a page.

interface Placed { id: string; label: string; x: number; y: number; z: number; centre?: boolean; }
interface ChapterLink { book: string; chapter: number; votes?: number; fromVerse: number; toVerse: number; bestVotes?: number; kind?: string; }

function place(centreLabel: string, links: ChapterLink[], nameOf: (code: string) => string): Placed[] {
  const placed: Placed[] = [{ id: "centre", label: centreLabel, x: 0, y: 0, z: 0, centre: true }];
  links.forEach((link, i) => {
    const angle = (i / Math.max(links.length, 1)) * Math.PI * 2;
    const ring = 1 + (i % 2) * 0.45;
    placed.push({
      id: `${link.book}.${link.chapter}`,
      label: `${nameOf(link.book)} ${link.chapter}`,
      x: Math.cos(angle) * ring,
      y: Math.sin(angle) * ring * 0.72,
      z: Math.sin(angle * 2) * 0.55,
    });
  });
  return placed;
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState<{ title: string; ref: string; text: string; link?: ChapterLink } | null>(null);
  const [links, setLinks] = useState<ChapterLink[]>([]);
  const [layer, setLayer] = useState<"quotations" | "readers">("quotations");
  const [catalogue, setCatalogue] = useState<string | null>(null);
  const [books, setBooks] = useState<{ code: string; name: string; chapters: number }[]>([]);
  const [bookCode, setBookCode] = useState("GEN");
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState<{ v: number; text: string }[]>([]);
  const [bookName, setBookName] = useState("Genesis");
  const [chapterCount, setChapterCount] = useState(50);

  useEffect(() => {
    fetch("/data/bsb/index.json").then((r) => r.json()).then((d) => setBooks(d.books)).catch(() => {});
  }, []);
  useEffect(() => {
    fetch(`/data/bsb/${bookCode}.json`).then((r) => r.json()).then((d) => {
      setBookName(d.name);
      setChapterCount(Object.keys(d.chapters).length);
      setVerses(d.chapters[String(chapter)] ?? []);
    }).catch(() => setVerses([]));
  }, [bookCode, chapter]);
  useEffect(() => {
    const file = layer === "quotations" ? "quotations" : "connections";
    fetch(`/data/${file}/${bookCode}.json`).then((r) => r.json()).then((d) => {
      const seen = new Set<string>();
      const list: ChapterLink[] = (d[String(chapter)] ?? [])
        .filter((l: ChapterLink) => !(l.book === bookCode && l.chapter === chapter))
        .filter((l: ChapterLink) => {
          const key = `${l.book}.${l.chapter}`;
          if (seen.has(key)) return false;
          seen.add(key); return true;
        })
        .slice(0, 10);
      setLinks(list);
    }).catch(() => setLinks([]));
  }, [bookCode, chapter, layer]);
  const state = useRef({ rotY: 0.4, rotX: 0.25, dragging: false, lastX: 0, lastY: 0, moved: 0, hits: [] as { id: string; x: number; y: number; r: number }[] });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const nameOf = (code: string) => books.find((b) => b.code === code)?.name ?? code;
    const placed = place(`${bookName} ${chapter}`, links, nameOf);
    let raf = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const { rotY, rotX } = state.current;
      const scale = Math.min(w, h) * 0.34;
      const project = (p: Placed) => {
        const cy = Math.cos(rotY), sy = Math.sin(rotY);
        const cx = Math.cos(rotX), sx = Math.sin(rotX);
        const x1 = p.x * cy + p.z * sy;
        const z1 = -p.x * sy + p.z * cy;
        const y1 = p.y * cx - z1 * sx;
        const z2 = p.y * sx + z1 * cx;
        const persp = 3.2 / (3.2 + z2);
        return { x: w / 2 + x1 * scale * persp, y: h / 2 + y1 * scale * persp, z: z2, persp };
      };
      const pts = new Map(placed.map((p) => [p.id, project(p)]));
      // pathways
      ctx.lineWidth = 1.4;
      for (const link of links) {
        const a = pts.get("centre")!, b = pts.get(`${link.book}.${link.chapter}`)!;
        if (!b) continue;
        ctx.strokeStyle = "rgba(192,57,43,0.75)";
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      // pages, far to near
      const sorted = [...placed].sort((a, b) => pts.get(b.id)!.z - pts.get(a.id)!.z);
      state.current.hits = [];
      for (const p of sorted) {
        const pt = pts.get(p.id)!;
        const isCentre = !!p.centre;
        const pw = (isCentre ? 92 : 68) * pt.persp;
        const ph = pw * 1.28;
        ctx.fillStyle = isCentre ? "#f5eedd" : "#e9dfc8";
        ctx.strokeStyle = isCentre ? "#6fd3e7" : "#8a7d5c";
        ctx.lineWidth = isCentre ? 2 : 1;
        ctx.beginPath();
        ctx.roundRect(pt.x - pw / 2, pt.y - ph / 2, pw, ph, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#c0392b";
        ctx.beginPath(); ctx.arc(pt.x, pt.y - ph / 2 + 7, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1c1a14";
        ctx.font = `${Math.max(10, 11 * pt.persp)}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        const words = p.label.split(" ");
        words.forEach((word, i) => ctx.fillText(word, pt.x, pt.y - 4 + i * 13 * pt.persp));
        state.current.hits.push({ id: p.id, x: pt.x, y: pt.y, r: pw * 0.62 });
      }
      if (!state.current.dragging) state.current.rotY += 0.0016;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [links, bookName, chapter, books]);

  const onDown = (e: React.PointerEvent) => {
    state.current.dragging = true; state.current.moved = 0;
    state.current.lastX = e.clientX; state.current.lastY = e.clientY;
  };
  const onMove = (e: React.PointerEvent) => {
    const s = state.current;
    if (!s.dragging) return;
    const dx = e.clientX - s.lastX, dy = e.clientY - s.lastY;
    s.moved += Math.abs(dx) + Math.abs(dy);
    s.rotY += dx * 0.008; s.rotX = Math.max(-1, Math.min(1, s.rotX + dy * 0.006));
    s.lastX = e.clientX; s.lastY = e.clientY;
  };
  const onUp = (e: React.PointerEvent) => {
    const s = state.current;
    s.dragging = false;
    if (s.moved > 6) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const hit = [...s.hits].reverse().find((hit) => Math.hypot(hit.x - x, hit.y - y) < hit.r);
    if (!hit || hit.id === "centre") return;
    const link = links.find((l) => `${l.book}.${l.chapter}` === hit.id);
    if (!link) return;
    const targetName = books.find((b) => b.code === link.book)?.name ?? link.book;
    fetch(`/data/bsb/${link.book}.json`).then((r) => r.json()).then((d) => {
      const verse = (d.chapters[String(link.chapter)] ?? []).find((v: { v: number }) => v.v === link.toVerse);
      setOpen({
        title: `${targetName} ${link.chapter}`,
        ref: `${targetName} ${link.chapter}:${link.toVerse} · Berean Standard Bible`,
        text: verse?.text ?? "",
        link,
      });
    }).catch(() => {});
  };

  const active = catalogues.find((c) => c.id === catalogue);

  return (
    <div className="console">
      <header className="bar">
        <h1>STRAIGHT TRUTH</h1>
        <span className="tag">AN UNVEILED STUDY GUIDE · NO TELLING, JUST SHOWING</span>
      </header>

      <nav className="access" aria-label="Access menu">
        {catalogues.map((c) => (
          <button key={c.id} aria-pressed={catalogue === c.id}
            onClick={() => setCatalogue(catalogue === c.id ? null : c.id)}>
            {c.icon} {c.label}
          </button>
        ))}
      </nav>
      {active && (
        <div className="catalogue-rule">
          <b>{active.label}.</b> Inclusion rule, stated: {active.rule}
        </div>
      )}

      <main>
        <section className="reader">
          <div className="picker">
            <select aria-label="Book" value={bookCode}
              onChange={(e) => { setBookCode(e.target.value); setChapter(1); }}>
              {books.length === 0 && <option value="GEN">Genesis</option>}
              {books.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
            </select>
            <select aria-label="Chapter" value={chapter}
              onChange={(e) => setChapter(Number(e.target.value))}>
              {Array.from({ length: chapterCount }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>Chapter {n}</option>
              ))}
            </select>
          </div>
          <div className="ref">{bookName} {chapter} · Berean Standard Bible</div>
          <h2>{bookName} {chapter}</h2>
          <div className="verses">
            {verses.map((verse) => (
              <p key={verse.v}><sup>{verse.v}</sup>{verse.text}</p>
            ))}
            {verses.length === 0 && <p className="text">{centre.text}</p>}
          </div>
          <div className="lens">
            <b>THE LENS</b>
            <br />
            The board defaults to quotations the Bible itself draws — one passage
            citing another. Reader-voted pathways are a separate layer, labelled
            as a poll. Nothing here tells you what it means.
          </div>
        </section>

        <section className="board-wrap" aria-label="Connection board">
          <canvas ref={canvasRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} />
          <div className="board-hint">DRAG TO TURN THE BOARD · TAP A PAGE TO RECEIVE ITS TRANSMISSION</div>
        </section>
      </main>

      <footer>
        Passages are nodes. Connections are pathways. A catalogue entry is a claim, so it
        carries its evidence and its inclusion rule. The buttons and menus are the power;
        this design admits it.
      </footer>

      {open && (
        <div className="transmission-backdrop" onClick={() => setOpen(null)}>
          <div className="transmission" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="signal-line">▸ Transmission received · pathway</div>
            <h3>{open.title}</h3>
            <div className="t-ref">{open.ref}</div>
            <p className="t-text">{open.text}</p>
            {open.link && (
              <div className="evidence">
                <b>WHY THIS IS CONNECTED</b>
                {open.link.kind ? (
                  <>
                    <br />{open.link.kind === "quotes"
                      ? <>{bookName} {chapter}:{open.link.fromVerse} quotes {open.title}:{open.link.toVerse}.</>
                      : <>{bookName} {chapter}:{open.link.fromVerse} is quoted in {open.title}:{open.link.toVerse}.</>}
                    <br /><br />
                    <b>THE LENS</b>
                    <br />A connection the Bible itself draws: the Berean Standard Bible notes this
                    verse as cited there. No poll, no opinion. Shown, not interpreted.
                  </>
                ) : (
                  <>
                    <br />{bookName} {chapter}:{open.link.fromVerse} and {open.title}:{open.link.toVerse} are
                    linked by {open.link.bestVotes} reader votes; this chapter pair carries {open.link.votes} in total.
                    <br /><br />
                    <b>THE LENS</b>
                    <br />Reader pathways from OpenBible.info cross-references (CC BY). Votes show how
                    many readers judged the verses belong together — a poll, labelled as one.
                  </>
                )}
              </div>
            )}
            {open.link && (
              <button className="close" onClick={() => {
                setBookCode(open.link!.book); setChapter(open.link!.chapter); setOpen(null);
              }}>Read this chapter</button>
            )}
            <button className="close" onClick={() => setOpen(null)}>Close transmission</button>
          </div>
        </div>
      )}
    </div>
  );
}
