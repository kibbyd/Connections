"use client";

import { useEffect, useRef, useState } from "react";
import { centre, catalogues } from "../lib/data";

// The board: passages as nodes in 3D space, red thread pathways between them.
// Only the neighbourhood renders, never the whole Bible at once,
// so it stays light on a small tablet. Drag to turn the board, tap a page.

interface Placed { id: string; label: string; x: number; y: number; z: number; centre?: boolean; type?: string; }
const TYPE_COLOURS: Record<string, string> = { QUOTE: "#f2d492", FULFILMENT: "#b7d7c5", REFERENCE: "#c9cbe8", PERSON: "#e8c9c9", PLACE: "#c9dde8", ALLUSION: "#e8dcc9" };
interface InterWord { english: string; inflected: string; transliteration: string; strongs: string; root: string; rootTransliteration: string; morphology: string; pos: string; }
interface ChapterLink { book: string; chapter: number; fromVerse: number; toVerse: number; kind?: string; type?: string; pairs?: [number, number][]; }

const normStrong = (s: string) => s.replace(/^([HG])0+(?=\d)/, "$1");

// A verse's interlinear as a compact strip under the verse: every token shows
// its English gloss, the original-language word and its Strong's number — the
// same data and visual language as the א modal, laid out to sit in a card.
// isHit picks out the connecting token where the data itself names it
// (a tag's Strong's number, or the channel's Strong's number); where the data
// names no word, nothing is highlighted rather than guessing one.
// The connecting word's definition is shown by default: when the strip's
// verse changes, the first hit token is selected, so its Strong's definition
// — the same text the א modal shows for that Strong's number — is already
// open in the panel under the strip, no tap needed. Where the data names no
// connecting word (no hit), nothing is selected and no panel opens.
// Tapping a token swaps the panel to that word; tapping the selected word
// closes it. A token whose Strong's number has no definition entry shows
// nothing.
function InterlinearStrip({ words, isHit, defs }: { words: InterWord[]; isHit?: (w: InterWord, i: number) => boolean; defs?: Record<string, { definition: string; kjv: string }> }) {
  const [sel, setSel] = useState<number | null>(null);
  const hitRef = useRef(isHit);
  hitRef.current = isHit;
  useEffect(() => {
    const hit = hitRef.current;
    const at = hit ? words.findIndex((w, i) => hit(w, i)) : -1;
    setSel(at >= 0 ? at : null);
  }, [words]);
  const defOf = (w: InterWord) => {
    if (!defs || !w.strongs) return undefined;
    if (defs[w.strongs]) return defs[w.strongs];
    const n = normStrong(w.strongs);
    const key = Object.keys(defs).find((k) => normStrong(k) === n);
    return key ? defs[key] : undefined;
  };
  const selWord = sel !== null ? words[sel] : undefined;
  const selDef = selWord ? defOf(selWord) : undefined;
  return (
    <>
      <div className="inter-strip" aria-label="Interlinear">
        {words.map((w, i) => (
          <button type="button" key={i} aria-pressed={sel === i}
            className={`inter-tok${isHit?.(w, i) ? " inter-hit" : ""}${sel === i ? " inter-sel" : ""}`}
            onClick={() => setSel(sel === i ? null : i)}>
            <span className="it-english">{w.english}</span>
            <span className="it-original" dir="auto">{w.inflected}</span>
            {(w.transliteration || w.strongs) && (
              <span className="it-meta">{[w.transliteration, w.strongs].filter(Boolean).join(" · ")}</span>
            )}
          </button>
        ))}
      </div>
      {selWord && selDef && (
        <div className="inter-def">
          <span className="id-strong">{selWord.strongs}</span> {selDef.definition}
          {selDef.kjv && <div className="inter-kjv">KJV: {selDef.kjv}</div>}
        </div>
      )}
    </>
  );
}

function place(centreLabel: string, links: ChapterLink[], nameOf: (code: string) => string): Placed[] {
  const placed: Placed[] = [{ id: "centre", label: centreLabel, x: 0, y: 0, z: 0, centre: true }];
  links.forEach((link, i) => {
    const angle = (i / Math.max(links.length, 1)) * Math.PI * 2;
    const ring = 1 + (i % 2) * 0.45;
    placed.push({
      id: `${link.book}.${link.chapter}.${link.fromVerse}.${link.toVerse}`,
      label: `${nameOf(link.book)} ${link.chapter}:${link.toVerse}`,
      x: Math.cos(angle) * ring,
      y: Math.sin(angle) * ring * 0.72,
      z: Math.sin(angle * 2) * 0.55,
      type: link.type ?? "QUOTE",
    });
  });
  return placed;
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState<{ title: string; ref: string; text: string; sourceRef: string; sourceText: string; link?: ChapterLink } | null>(null);
  const [links, setLinks] = useState<ChapterLink[]>([]);
  const [catalogue, setCatalogue] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapVerse, setMapVerse] = useState<number | null>(null);
  const [columns, setColumns] = useState<string[]>(["quotations"]);
  const [books, setBooks] = useState<{ code: string; name: string; chapters: number }[]>([]);
  const [bookCode, setBookCode] = useState("GEN");
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState<{ v: number; text: string }[]>([]);
  const [bookName, setBookName] = useState("Genesis");
  const [chapterCount, setChapterCount] = useState(50);
  const [interlinear, setInterlinear] = useState<Record<string, Record<string, InterWord[]>>>({});
  const [interVerse, setInterVerse] = useState<number | null>(null);
  const [strongs, setStrongs] = useState<Record<string, { definition: string; kjv: string }>>({});
  const [occurrences, setOccurrences] = useState<Record<string, [string, number, number][]>>({});
  const [occStrong, setOccStrong] = useState<string | null>(null);
  const [cataloguesIndex, setCataloguesIndex] = useState<{ slug: string; title: string; rule: string; entries: { name: string; detail: string; refs: [string, number, number][] }[] }[]>([]);
  const [tags, setTags] = useState<Record<string, { verse: number; icon: string; kind: string; name: string; match?: string; detail: string; key: string }[]>>({});
  const [tagRefs, setTagRefs] = useState<Record<string, [string, number, number][]>>({});
  const [openTag, setOpenTag] = useState<{ icon: string; kind: string; name: string; match?: string; detail: string; refs: [string, number, number][] } | null>(null);
  const [tagIndex, setTagIndex] = useState(0);
  const [tagOrigin, setTagOrigin] = useState("");
  const [tagText, setTagText] = useState("");
  type TagLike = { icon: string; kind: string; name: string; match?: string; detail: string; key: string };
  const openTagCard = (t: TagLike, verse: number, home?: [string, number, number]) => { const refs = tagRefs[t.key] ?? [[bookCode, chapter, verse] as [string, number, number]]; setOpenTag({ ...t, refs }); setTagOrigin(`${bookName} ${chapter}:${verse}`); const [hc, hch, hv] = home ?? [bookCode, chapter, verse] as [string, number, number]; const at = refs.findIndex(([c, ch, v]) => c === hc && ch === hch && v === hv); setTagIndex(at >= 0 ? at : 0); };
  // A word carrying several entries: the card steps the ENTRIES pinned to
  // that word (each shown at the tapped verse), not the entry's own refs.
  const [tagGroup, setTagGroup] = useState<TagLike[] | null>(null);
  const [tagGroupIndex, setTagGroupIndex] = useState(0);
  const tagHome = useRef<[string, number, number]>(["GEN", 1, 1]);
  const openTagGroup = (ts: TagLike[], verse: number) => { tagHome.current = [bookCode, chapter, verse]; setTagGroup(ts); setTagGroupIndex(0); openTagCard(ts[0], verse); };
  const stepTagGroup = (dir: number) => { if (!tagGroup) return; const next = tagGroupIndex + dir; if (next < 0 || next >= tagGroup.length) return; setTagGroupIndex(next); openTagCard(tagGroup[next], tagHome.current[2], tagHome.current); };
  const closeTag = () => { setOpenTag(null); setTagGroup(null); setTagGroupIndex(0); };
  const [occIndex, setOccIndex] = useState(0);
  const [occOrigin, setOccOrigin] = useState<string>("");
  const [occText, setOccText] = useState<string>("");
  const bookCache = useRef<Record<string, any>>({});
  const [entryStrongs, setEntryStrongs] = useState<Record<string, string>>({});
  const [tagInter, setTagInter] = useState<InterWord[] | null>(null);
  const [occInter, setOccInter] = useState<InterWord[] | null>(null);
  const interCache = useRef<Record<string, Promise<Record<string, Record<string, InterWord[]>>>>>({});
  const loadInter = (code: string) => {
    if (!interCache.current[code]) {
      interCache.current[code] = fetch(`/data/interlinear/${code}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    }
    return interCache.current[code];
  };

  useEffect(() => {
    fetch("/data/bsb/index.json").then((r) => r.json()).then((d) => setBooks(d.books)).catch(() => {});
  }, []);
  useEffect(() => { setOpen(null); setInterVerse(null); }, [bookCode, chapter]);
  useEffect(() => {
    fetch("/data/strongs.json").then((r) => r.json()).then(setStrongs).catch(() => {});
    Promise.all(["H", "G"].map((x) => fetch(`/data/strongs-occurrences-${x}.json`).then((r) => r.json()).catch(() => ({}))))
      .then(([h, g]) => setOccurrences({ ...h, ...g }));
  }, []);
  useEffect(() => {
    fetch(`/data/tags/${bookCode}.json`).then((r) => r.ok ? r.json() : {}).then(setTags).catch(() => setTags({}));
    fetch(`/data/tag-refs/${bookCode}.json`).then((r) => r.ok ? r.json() : {}).then(setTagRefs).catch(() => setTagRefs({}));
    fetch(`/data/interlinear/${bookCode}.json`).then((r) => (r.ok ? r.json() : {})).then(setInterlinear).catch(() => setInterlinear({}));
  }, [bookCode]);
  useEffect(() => {
    fetch(`/data/bsb/${bookCode}.json`).then((r) => r.json()).then((d) => {
      setBookName(d.name);
      setChapterCount(Object.keys(d.chapters).length);
      setVerses(d.chapters[String(chapter)] ?? []);
    }).catch(() => setVerses([]));
  }, [bookCode, chapter]);
  useEffect(() => {
    fetch(`/data/quotations/${bookCode}.json`).then((r) => r.json()).then((d) => {
      const seen = new Set<string>();
      const list: ChapterLink[] = (d[String(chapter)] ?? [])
        .map((l: ChapterLink) => ({ ...l, fromVerse: l.pairs?.[0]?.[0] ?? l.fromVerse, toVerse: l.pairs?.[0]?.[1] ?? l.toVerse }))
        .filter((l: ChapterLink) => !(l.book === bookCode && l.chapter === chapter))
        .filter((l: ChapterLink) => {
          const key = `${l.book}.${l.chapter}.${l.fromVerse}.${l.toVerse}.${l.type ?? ""}`;
          if (seen.has(key)) return false;
          seen.add(key); return true;
        })
        .slice(0, 14);
      setLinks(list);
    }).catch(() => setLinks([]));
  }, [bookCode, chapter]);
  useEffect(() => {
    if (!openTag) return;
    const ref = openTag.refs[tagIndex];
    if (!ref) return;
    const [code, ch, v] = ref;
    const show = (d: any) => setTagText((d.chapters[String(ch)] ?? []).find((x: { v: number }) => x.v === v)?.text ?? "");
    if (bookCache.current[code]) show(bookCache.current[code]);
    else fetch(`/data/bsb/${code}.json`).then((r) => r.json()).then((d) => { bookCache.current[code] = d; show(d); }).catch(() => setTagText(""));
  }, [openTag, tagIndex]);
  useEffect(() => {
    if (!occStrong) return;
    const ref = (occurrences[occStrong] ?? [])[occIndex];
    if (!ref) return;
    const [code, ch, v] = ref;
    const show = (d: any) => setOccText((d.chapters[String(ch)] ?? []).find((x: { v: number }) => x.v === v)?.text ?? "");
    if (bookCache.current[code]) show(bookCache.current[code]);
    else fetch(`/data/bsb/${code}.json`).then((r) => r.json()).then((d) => { bookCache.current[code] = d; show(d); }).catch(() => setOccText(""));
  }, [occStrong, occIndex, occurrences]);
  useEffect(() => {
    fetch("/data/catalogues/definitions.json").then((r) => r.json()).then((d) => {
      const map: Record<string, string> = {};
      for (const e of d.definitions ?? []) if (e.term && e.strongs) map[`Definitions:${e.term}`] = e.strongs;
      setEntryStrongs((prev) => ({ ...prev, ...map }));
    }).catch(() => {});
    fetch("/data/catalogues/names_of_god.json").then((r) => r.json()).then((d) => {
      const map: Record<string, string> = {};
      for (const e of d.names ?? []) if (e.name && e.strongs) map[`Names of God:${e.name}`] = e.strongs;
      setEntryStrongs((prev) => ({ ...prev, ...map }));
    }).catch(() => {});
  }, []);
  useEffect(() => {
    const ref = openTag?.refs[tagIndex];
    if (!openTag || !ref) { setTagInter(null); return; }
    let live = true;
    loadInter(ref[0]).then((d) => { if (live) setTagInter(d?.[String(ref[1])]?.[String(ref[2])] ?? null); }).catch(() => {});
    return () => { live = false; };
  }, [openTag, tagIndex]);
  useEffect(() => {
    const ref = occStrong ? (occurrences[occStrong] ?? [])[occIndex] : undefined;
    if (!occStrong || !ref) { setOccInter(null); return; }
    let live = true;
    loadInter(ref[0]).then((d) => { if (live) setOccInter(d?.[String(ref[1])]?.[String(ref[2])] ?? null); }).catch(() => {});
    return () => { live = false; };
  }, [occStrong, occIndex, occurrences]);
  const state = useRef({ rotY: 0.4, rotX: 0.25, dragging: false, hover: false, lastX: 0, lastY: 0, moved: 0, hits: [] as { id: string; x: number; y: number; r: number }[] });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const nameOf = (code: string) => books.find((b) => b.code === code)?.name ?? code;
    const boardLinks = mapVerse === null ? links : links.filter((l) => l.fromVerse === mapVerse);
    const placed = place(mapVerse === null ? `${bookName} ${chapter}` : `${bookName} ${chapter}:${mapVerse}`, boardLinks, nameOf);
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
      for (const link of boardLinks) {
        const a = pts.get("centre")!, b = pts.get(`${link.book}.${link.chapter}.${link.fromVerse}.${link.toVerse}`)!;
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
        ctx.fillStyle = isCentre ? "#f5eedd" : (TYPE_COLOURS[p.type ?? "QUOTE"] ?? "#e9dfc8");
        ctx.strokeStyle = isCentre ? "#6fd3e7" : "#8a7d5c";
        ctx.lineWidth = isCentre ? 2 : 1;
        ctx.beginPath();
        ctx.roundRect(pt.x - pw / 2, pt.y - ph / 2, pw, ph, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#c0392b";
        ctx.beginPath(); ctx.arc(pt.x, pt.y - ph / 2 + 7, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1c1a14";
        const words = p.label.split(" ");
        const longest = Math.max(...words.map((w) => w.length));
        const size = Math.min(11 * pt.persp, (pw * 1.7) / Math.max(longest, 1));
        ctx.font = `${Math.max(8, size)}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        words.forEach((word, i) => ctx.fillText(word, pt.x, pt.y - 4 + i * 13 * pt.persp));
        if (!isCentre && p.type) {
          ctx.fillStyle = "#8a2f23";
          ctx.font = `bold ${Math.max(7, 8 * pt.persp)}px ui-monospace, monospace`;
          ctx.fillText(p.type, pt.x, pt.y - 4 + words.length * 13 * pt.persp + 4);
        }
        state.current.hits.push({ id: p.id, x: pt.x, y: pt.y, r: Math.max(pw * 0.75, 44) });
      }
      if (!state.current.dragging && !state.current.hover) state.current.rotY += 0.0016;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [links, bookName, chapter, books, mapOpen, mapVerse]);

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
    const link = links.find((l) => `${l.book}.${l.chapter}.${l.fromVerse}.${l.toVerse}` === hit.id);
    if (!link) return;
    openLink(link);
  };
  const openLink = (link: ChapterLink) => {
    const targetName = books.find((b) => b.code === link.book)?.name ?? link.book;
    fetch(`/data/bsb/${link.book}.json`).then((r) => r.json()).then((d) => {
      const verse = (d.chapters[String(link.chapter)] ?? []).find((v: { v: number }) => v.v === link.toVerse);
      const source = verses.find((v) => v.v === link.fromVerse);
      setOpen({
        title: `${targetName} ${link.chapter}:${link.toVerse}`,
        ref: `${targetName} ${link.chapter}:${link.toVerse}`,
        text: verse?.text ?? "",
        sourceRef: `${bookName} ${chapter}:${link.fromVerse}`,
        sourceText: source?.text ?? "",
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
            {verses.map((verse) => {
              const verseLinks = links.filter((l) => l.fromVerse === verse.v);
              return (
                <p key={verse.v}>
                  {verseLinks.length > 0 && (
                    <button className="verse-link" title={`Connections: ${bookName} ${chapter}:${verse.v}`}
                      aria-label={`Connections for verse ${verse.v}`}
                      onClick={() => { setMapVerse(verse.v); setMapOpen(true); }}>🔗</button>
                  )}
                  {(tags[String(chapter)] ?? []).filter((t) => t.verse === verse.v && !(t.match && verse.text.includes(t.match))).map((t, i) => (
                    <button key={i} className="verse-link tag-icon" title={`${t.kind}: ${t.name}`}
                      aria-label={`${t.kind}: ${t.name}`} onClick={() => { setTagGroup(null); openTagCard(t, verse.v); }}>{t.icon}</button>
                  ))}
                  {interlinear[String(chapter)]?.[String(verse.v)] && (
                    <button className="verse-link aleph" title={`Interlinear: ${bookName} ${chapter}:${verse.v}`}
                      aria-label={`Interlinear for verse ${verse.v}`}
                      onClick={() => setInterVerse(verse.v)}>א</button>
                  )}
                  <sup>{verse.v}</sup>{(() => {
                    const pinned = (tags[String(chapter)] ?? []).filter((t) => t.verse === verse.v && t.match && verse.text.includes(t.match));
                    if (pinned.length === 0) return verse.text;
                    const spots: { at: number; end: number; t: (typeof pinned)[number] }[] = [];
                    for (const t of pinned) {
                      const m = new RegExp(`\\b${(t.match as string).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).exec(verse.text);
                      if (m) spots.push({ at: m.index, end: m.index + m[0].length, t });
                    }
                    if (spots.length === 0) return verse.text;
                    // Group tags by the word occurrence they anchor to: several
                    // entries can pin to the same word (e.g. Kings and Family on
                    // a king's name, two Definitions sharing a Strong's). The
                    // word renders once, its entries' icons clustered behind
                    // it, and tapping steps those entries. A spot overlapping
                    // an already-grouped span (a shorter match inside a phrase
                    // match) joins that group instead of printing the word a
                    // second time. This is the one rendering path every book
                    // uses, so the grouping applies Bible-wide.
                    spots.sort((a, b) => a.at - b.at || (b.end - b.at) - (a.end - a.at));
                    const groups: { at: number; end: number; ts: (typeof pinned)[number][] }[] = [];
                    for (const s of spots) {
                      const g = groups[groups.length - 1];
                      if (g && s.at < g.end) { if (!g.ts.some((x) => x.key === s.t.key)) g.ts.push(s.t); }
                      else groups.push({ at: s.at, end: s.end, ts: [s.t] });
                    }
                    const parts: React.ReactNode[] = [];
                    let last = 0;
                    groups.forEach((g, i) => {
                      parts.push(verse.text.slice(last, g.at));
                      const label = g.ts.map((t) => `${t.kind}: ${t.name}`).join(" · ");
                      parts.push(<button key={i} className="marked-word" title={label}
                        aria-label={label} onClick={() => { if (g.ts.length > 1) openTagGroup(g.ts, verse.v); else { setTagGroup(null); openTagCard(g.ts[0], verse.v); } }}><span className="mw-icons" aria-hidden="true">{[...new Set(g.ts.map((t) => t.icon))].map((icon, j) => <span key={j} className="mw-glyph">{icon}</span>)}</span><span className="mw-text">{verse.text.slice(g.at, g.end)}</span></button>);
                      last = g.end;
                    });
                    parts.push(verse.text.slice(last));
                    return parts;
                  })()}
                </p>
              );
            })}
            {verses.length === 0 && <p className="text">{centre.text}</p>}
          </div>
        </section>

      </main>

      {mapOpen && (
        <div className="map-backdrop" onClick={() => setMapOpen(false)}>
          <div className="map-modal" role="dialog" aria-modal="true" aria-label="Connections map" onClick={(e) => e.stopPropagation()}>
            <div className="map-head">
              <span>{bookName} {chapter}{mapVerse !== null ? `:${mapVerse}` : ""} · connections</span>
              <button className="map-close" onClick={() => setMapOpen(false)}>Close map</button>
            </div>
            <section className="board-wrap" aria-label="Connection board">
              <canvas ref={canvasRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerEnter={() => { state.current.hover = true; }} onPointerLeave={() => { state.current.hover = false; }} />
              <div className="board-hint">DRAG TO TURN THE BOARD · TAP A PAGE TO RECEIVE ITS TRANSMISSION</div>
            </section>
          </div>
        </div>
      )}

      {interVerse !== null && interlinear[String(chapter)]?.[String(interVerse)] && (
        <div className="transmission-backdrop" onClick={() => setInterVerse(null)}>
          <div className="transmission interlinear" role="dialog" aria-modal="true" aria-label={`Interlinear ${bookName} ${chapter}:${interVerse}`} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close interlinear" onClick={() => setInterVerse(null)}>×</button>
            <div className="signal-line">▸ Interlinear</div>
            <h3>{bookName} {chapter}:{interVerse}</h3>
            <p className="t-text">{interlinear[String(chapter)][String(interVerse)].map((w) => w.english).join(" ")}</p>
            <div className="inter-stack">
              {interlinear[String(chapter)][String(interVerse)].map((w, i) => (
                <div key={i} className="inter-card">
                  <div className="inter-card-top">
                    <span className="inter-english">{w.english}</span>
                    <span className="inter-original" dir="auto">{w.inflected}</span>
                  </div>
                  <div className="inter-card-lines">
                    {w.transliteration && <span><em>{w.transliteration}</em></span>}
                    {w.root && <span dir="auto">{w.root}{w.rootTransliteration ? ` · ${w.rootTransliteration}` : ""}</span>}
                    {(w.strongs || w.pos) && <span>{[w.strongs, w.pos].filter(Boolean).join(" · ")}</span>}
                    {w.morphology && <span className="inter-meta">{w.morphology}</span>}
                  </div>
                  {w.strongs && strongs[w.strongs] && (
                    <div className="inter-definition">
                      <button className="strong-link" onClick={() => { setOccStrong(w.strongs); setOccOrigin(`${bookName} ${chapter}:${interVerse}`); const list = occurrences[w.strongs] ?? []; const at = list.findIndex(([c, ch, v]) => c === bookCode && ch === chapter && v === interVerse); setOccIndex(at >= 0 ? at : 0); }}>{w.strongs} · {(occurrences[w.strongs] ?? []).length} verses</button> {strongs[w.strongs].definition}
                      {strongs[w.strongs].kjv && <div className="inter-kjv">KJV: {strongs[w.strongs].kjv}</div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {openTag && (
        <div className="transmission-backdrop" onClick={() => closeTag()}>
          <div className="transmission" role="dialog" aria-modal="true" aria-label={openTag.name} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close" onClick={() => closeTag()}>×</button>
            <div className="signal-line">{openTag.icon} {openTag.kind.toUpperCase()}</div>
            <p className="t-text"><strong>{openTag.name}</strong>{openTag.detail ? ` — ${openTag.detail}` : ""}</p>
            {(() => { const ref = openTag.refs[tagIndex]; return ref ? (
              <div>
                <div className="occ-ref-line">{books.find((b) => b.code === ref[0])?.name ?? ref[0]} {ref[1]}:{ref[2]} · {tagIndex + 1} of {openTag.refs.length}{tagGroup && tagGroup.length > 1 ? ` · entry ${tagGroupIndex + 1} of ${tagGroup.length} on this word` : ""}</div>
                <p className="t-text occ-verse">{tagText}</p>
                {tagInter && (openTag.kind === "Definitions" || openTag.kind === "Names of God") && (
                  <InterlinearStrip defs={strongs} words={tagInter} isHit={(w, i) => {
                    const s = entryStrongs[`${openTag.kind}:${openTag.name}`];
                    if (s) return !!w.strongs && normStrong(w.strongs) === normStrong(s);
                    if (!openTag.match) return false;
                    const m = openTag.match.toLowerCase();
                    const hit = (x: InterWord) => m.includes(" ")
                      ? x.english.toLowerCase().includes(m)
                      : x.english.toLowerCase().split(/[^a-z'’-]+/).includes(m);
                    return i === tagInter.findIndex(hit);
                  }} />
                )}
                <div className="occ-nav">
                  <button className="occ-btn" disabled={tagGroup && tagGroup.length > 1 ? tagGroupIndex === 0 : tagIndex === 0} onClick={() => { if (tagGroup && tagGroup.length > 1) stepTagGroup(-1); else setTagIndex(tagIndex - 1); }}>◀ Previous</button>
                  <button className="occ-btn" onClick={() => closeTag()}>Back to {tagOrigin}</button>
                  <button className="occ-btn" onClick={() => { setBookCode(ref[0]); setChapter(ref[1]); closeTag(); }}>Chapter</button>
                  <button className="occ-btn" disabled={tagGroup && tagGroup.length > 1 ? tagGroupIndex >= tagGroup.length - 1 : tagIndex >= openTag.refs.length - 1} onClick={() => { if (tagGroup && tagGroup.length > 1) stepTagGroup(1); else setTagIndex(tagIndex + 1); }}>Next ▶</button>
                </div>
              </div>) : null; })()}
          </div>
        </div>
      )}

      {occStrong && (
        <div className="transmission-backdrop" onClick={() => setOccStrong(null)}>
          <div className="transmission interlinear tv" role="dialog" aria-modal="true" aria-label={`Verses with ${occStrong}`} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close occurrences" onClick={() => setOccStrong(null)}>×</button>
            <div className="signal-line">▸ CHANNEL · {occStrong}</div>
            <h3>{(occurrences[occStrong] ?? []).length} verses</h3>
            {strongs[occStrong] && <p className="t-text">{strongs[occStrong].definition}</p>}
            {(() => { const list = occurrences[occStrong] ?? []; const ref = list[occIndex]; return ref ? (
              <div className="occ-channel">
                <div className="occ-ref-line">{books.find((b) => b.code === ref[0])?.name ?? ref[0]} {ref[1]}:{ref[2]} · {occIndex + 1} of {list.length}</div>
                <p className="t-text occ-verse">{occText}</p>
                {occInter && (
                  <InterlinearStrip defs={strongs} words={occInter} isHit={(w) => !!w.strongs && normStrong(w.strongs) === normStrong(occStrong)} />
                )}
                <div className="occ-nav">
                  <button className="occ-btn" disabled={occIndex === 0} onClick={() => setOccIndex(occIndex - 1)}>◀ Previous</button>
                  <button className="occ-btn" onClick={() => setOccStrong(null)}>Back to {occOrigin}</button>
                  <button className="occ-btn" onClick={() => { setBookCode(ref[0]); setChapter(ref[1]); setOccStrong(null); setInterVerse(null); }}>Chapter</button>
                  <button className="occ-btn" disabled={occIndex >= list.length - 1} onClick={() => setOccIndex(occIndex + 1)}>Next ▶</button>
                </div>
                <div className="occ-guide">
                  {list.reduce<{ code: string; refs: { ch: number; v: number; i: number }[] }[]>((groups, [code, ch, v], i) => {
                    const last = groups[groups.length - 1];
                    if (last && last.code === code) last.refs.push({ ch, v, i });
                    else groups.push({ code, refs: [{ ch, v, i }] });
                    return groups;
                  }, []).map((g) => (
                    <div key={g.code} className="occ-book">
                      <div className="occ-book-name">{books.find((b) => b.code === g.code)?.name ?? g.code}</div>
                      <div className="occ-refs">
                        {g.refs.map(({ ch, v, i }) => (
                          <button key={i} className={`occ-ref${i === occIndex ? " occ-current" : ""}`} onClick={() => setOccIndex(i)}>{ch}:{v}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>) : null; })()}
          </div>
        </div>
      )}

      {open && (
        <div className="transmission-backdrop" onClick={() => setOpen(null)}>
          <div className="transmission" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close transmission" onClick={() => setOpen(null)}>×</button>
            <div className="signal-line">▸ Transmission received{open.link?.type ? <span className="type-badge">{open.link.type}</span> : null}</div>
            <h3>{open.title}</h3>
            <div className="t-verse">
              <div className="t-ref">{open.sourceRef}</div>
              <p className="t-text">{open.sourceText}</p>
            </div>
            <div className="t-thread" aria-hidden="true" />
            <div className="t-verse">
              <div className="t-ref">{open.ref}</div>
              <p className="t-text">{open.text}</p>
            </div>
            {open.link && (
              <p className="t-kind">
                {open.link.type === "FULFILMENT"
                  ? `${open.link.kind === "quotes" ? open.sourceRef : open.ref} records this as fulfilled.`
                  : open.link.type === "REFERENCE"
                    ? `${open.link.kind === "quotes" ? open.sourceRef : open.ref} names ${open.link.kind === "quotes" ? open.ref : open.sourceRef} as its source.`
                    : open.link.type === "ALLUSION"
                      ? `The wording of ${open.sourceRef} echoes ${open.ref}, without naming it.`
                      : open.link.kind === "quotes"
                        ? `${open.sourceRef} quotes ${open.ref}.`
                        : `${open.sourceRef} is quoted in ${open.ref}.`}
              </p>
            )}
            {open.link && (
              <button className="close" onClick={() => {
                setBookCode(open.link!.book); setChapter(open.link!.chapter); setOpen(null); setMapOpen(false);
              }}>Chapter</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
