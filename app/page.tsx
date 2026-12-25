"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { kindLabel, originalLanguage } from "../lib/labels";
import Web3D from "./web3d";
import { type HistoryEntry } from "./history";
import Icon from "./icons";
import StudyCardDeck, { type CardSpec, type CardInstance, type InterWord, type VerseRef, type TagLike } from "./study-cards";
import { catalogueNeighbors, lineageNeighbors, type CatalogueRouteBook, type CatalogueRef } from "../lib/catalogue-routes";

// The Connections Web is a Zettelkasten note view (Daniel's decision,
// 2026-12-19): every verse is a note. The view shows the note (reference
// and full text), the trail of notes visited to reach it, its links
// onward, and — where the quotation data carries direction — the notes
// that link to it ("Linked from"). Static — no animation, no physics —
// so it stays light and steady on a small tablet.

interface ChapterLink { book: string; chapter: number; fromVerse: number; toVerse: number; kind?: string; type?: string; pairs?: [number, number][]; }
const refKey = (r: VerseRef) => `${r.book}.${r.chapter}.${r.verse}`;

const NO_VERSES: { v: number; text: string }[] = [];

// One book's data file. Until the chosen book's own file is here it is empty,
// so the last book's marks never show on this book's text.
const NOTHING = {};
function useBookFile<T extends object>(kind: string, code: string): T {
  const [file, setFile] = useState<{ code: string; data: T } | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/data/${kind}/${code}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((data) => { if (live) setFile({ code, data: data as T }); });
    return () => { live = false; };
  }, [kind, code]);
  return file?.code === code ? file.data : (NOTHING as T);
}

export default function Home() {
  const [books, setBooks] = useState<{ code: string; name: string; chapters: number }[]>([]);
  const [bookCode, setBookCode] = useState("GEN");
  const [chapter, setChapter] = useState(1);
  // Raw quotation entries for this chapter, pairs intact: the connections
  // test below reads every pair, the way the web itself does.
  const links = useBookFile<Record<string, ChapterLink[]>>("quotations", bookCode)[String(chapter)] ?? [];
  // The books read so far. The heading, the text and the marks all come from
  // the book and chapter chosen now, so one never stands over another's.
  const bookCache = useRef<Record<string, any>>({});
  const [, setBooksRead] = useState(0);
  const [failedBook, setFailedBook] = useState<string | null>(null);
  const verses: { v: number; text: string }[] = bookCache.current[bookCode]?.chapters[String(chapter)] ?? NO_VERSES;
  // Whether the current chapter's text is loading, loaded, or failed. While
  // it loads or after it fails the reader shows a plain status line, never
  // placeholder scripture under the chapter heading.
  const verseState = verses.length > 0 ? "ok" : bookCache.current[bookCode] || failedBook === bookCode ? "error" : "loading";
  const { name: bookName, chapters: chapterCount } = books.find((b) => b.code === bookCode) ?? { name: "Genesis", chapters: 50 };
  // Verse jump: verses carry anchors (id `v-N`); jumping scrolls the verse
  // to the middle of the screen and highlights it briefly. A jump aimed at
  // another chapter is held in pendingVerse until that chapter's verses load.
  const [hlVerse, setHlVerse] = useState<number | null>(null);
  const pendingVerse = useRef<number | null>(null);
  const readingRef = useRef<VerseRef | null>(null);
  const [studyMenu, setStudyMenu] = useState<string | null>(null);
  const jumpToVerse = (v: number) => {
    const el = document.getElementById(`v-${v}`);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    readingRef.current = { book: bookCode, chapter, verse: v };
    setHlVerse(v);
    window.setTimeout(() => setHlVerse((h) => (h === v ? null : h)), 2400);
  };
  const goVerse = (code: string, ch: number, v: number) => {
    setStudyMenu(null);
    if (code === bookCode && ch === chapter) { jumpToVerse(v); return; }
    pendingVerse.current = v;
    setBookCode(code);
    setChapter(ch);
  };
  const interlinear = useBookFile<Record<string, Record<string, InterWord[]>>>("interlinear", bookCode);
  const tags = useBookFile<Record<string, { verse: number; icon: string; kind: string; name: string; match?: string; detail: string; key: string }[]>>("tags", bookCode);
  const tagRefs = useBookFile<Record<string, CatalogueRef[]>>("tag-refs", bookCode);
  const routeBook = useBookFile<CatalogueRouteBook>("catalogue-routes", bookCode);
  const [cards, setCards] = useState<CardInstance[]>([]);
  const cardCounter = useRef(0);
  const openCard = (spec: CardSpec, anchor?: VerseRef) => {
    const id = ++cardCounter.current;
    setCards(previous => [...previous, {...spec, id, anchor: anchor ?? ("ref" in spec ? spec.ref : spec.origin)}]);
  };
  const closeCard = (id: number) => setCards(previous => previous.filter(c => c.id !== id));
  // Capture the full source reference and the catalogue membership at open
  // time. Later reader navigation never changes an existing card's origin.
  const openFromReader = (spec: CardSpec, verse: number) => {
    readingRef.current = { book: bookCode, chapter, verse };
    setStudyMenu(null);
    openCard(spec, readingRef.current);
  };
  const returnToReading = (anchor?: VerseRef) => {
    const last = anchor && anchor.book === bookCode && anchor.chapter === chapter ? anchor : readingRef.current;
    jumpToVerse(last && last.book === bookCode && last.chapter === chapter ? last.verse : verses[0]?.v ?? 1);
  };
  const continueReading = (anchor: VerseRef) => {
    if (anchor.book !== bookCode || anchor.chapter !== chapter) return;
    const next = verses.find(v => v.v > anchor.verse);
    if (next) jumpToVerse(next.v); else document.querySelector(".chapter-foot")?.scrollIntoView({block:"start"});
  };
  const openTagCard = (t: TagLike, verse: number) => openTagGroup([t], verse);
  const openTagGroup = (ts: TagLike[], verse: number) => {
    const origin = {book: bookCode, chapter, verse};
    const refs = Object.fromEntries(ts.map(t => [t.key, tagRefs[t.key] ?? [[bookCode, chapter, verse] as CatalogueRef]]));
    openFromReader({type:"tag", origin, tags:ts, refs}, verse);
  };
  const openWeb = (ref: VerseRef) => openFromReader({type:"web", ref}, ref.verse);
  // History has its own data, independent of the verse links.
  const [history, setHistory] = useState<Record<string, HistoryEntry[]>>({});
  useEffect(() => {
    fetch("/data/history.json").then((r) => r.json()).then((d: { entries: HistoryEntry[] }) => {
      const at: Record<string, HistoryEntry[]> = {};
      for (const e of d.entries) for (const [b, c, v] of e.verses) (at[`${b}.${c}.${v}`] ??= []).push(e);
      setHistory(at);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    fetch("/data/bsb/index.json").then((r) => r.json()).then((d) => setBooks(d.books)).catch(() => {});
  }, []);
  useEffect(() => {
    if (bookCache.current[bookCode]) return;
    setFailedBook(null);
    fetch(`/data/bsb/${bookCode}.json`).then((r) => r.json()).then((d) => {
      bookCache.current[bookCode] = d;
      setBooksRead((n) => n + 1);
    }).catch(() => setFailedBook(bookCode));
  }, [bookCode]);
  useEffect(() => {
    if (pendingVerse.current === null) return;
    const v = pendingVerse.current;
    if (!verses.some((x) => x.v === v)) return;
    pendingVerse.current = null;
    jumpToVerse(v);
  }, [verses]);
  // Keep the existing, separate 3D overlay behavior. Opening it does not
  // close the source connections card. Other cards are nonmodal and are
  // closed only by their own explicit close button.
  const [web3d, setWeb3d] = useState<VerseRef | null>(null);
  const openWeb3d = (r: VerseRef) => setWeb3d(r);
  const closeWeb3d = useCallback(() => { if (web3d) goVerse(web3d.book, web3d.chapter, web3d.verse); setWeb3d(null); }, [web3d, bookCode, chapter]);
  const overlayPushed = useRef(false);
  const popClose = useRef(false);
  useEffect(() => {
    if (web3d && !overlayPushed.current) { overlayPushed.current = true; window.history.pushState({ stOverlay: true }, ""); }
    else if (!web3d && overlayPushed.current) { overlayPushed.current = false; if (!popClose.current) window.history.back(); popClose.current = false; }
  }, [web3d]);
  useEffect(() => {
    const onPop = () => { if (web3d && overlayPushed.current) { popClose.current = true; closeWeb3d(); } };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && web3d) closeWeb3d(); };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("popstate", onPop); window.removeEventListener("keydown", onKey); };
  }, [web3d, closeWeb3d]);
  // Previous/next chapter, rolling over book boundaries at the ends.
  const bookIdx = books.findIndex((b) => b.code === bookCode);
  const prevChap = chapter > 1 ? { code: bookCode, ch: chapter - 1 } : bookIdx > 0 ? { code: books[bookIdx - 1].code, ch: books[bookIdx - 1].chapters } : null;
  const nextChap = chapter < chapterCount ? { code: bookCode, ch: chapter + 1 } : bookIdx >= 0 && bookIdx < books.length - 1 ? { code: books[bookIdx + 1].code, ch: 1 } : null;
  const goChapter = (t: { code: string; ch: number } | null) => { if (!t) return; setStudyMenu(null); setBookCode(t.code); setChapter(t.ch); window.scrollTo({ top: 0 }); };
  // The link mark shows only where a real verse-to-verse connection exists
  // (Daniel's rule, 2026-12-19) — the same test the web applies when it
  // builds its groups: a quotation pair touching the verse and landing on
  // another verse, or a catalogue entry pinned at the verse whose refs
  // reach at least one other verse (a Parallels entry included). A verse
  // whose only marks are singleton entries — an entry recorded at this
  // verse alone, like Elohim at Genesis 1:1 — gets no link mark; its marked word
  // still opens the entry card as before.
  const connectedVerses = new Set<number>();
  for (const l of links) {
    for (const [from, to] of l.pairs ?? [[l.fromVerse, l.toVerse]]) {
      if (from === undefined || to === undefined) continue;
      if (l.book === bookCode && l.chapter === chapter && to === from) continue;
      connectedVerses.add(from);
    }
  }
  for (const t of tags[String(chapter)] ?? []) {
    const refs = tagRefs[t.key];
    if (!refs) continue;
    if (catalogueNeighbors(routeBook, t.key, [bookCode, chapter, t.verse], refs).length > 0) connectedVerses.add(t.verse);
  }
  for (const verse of verses) {
    if (lineageNeighbors(routeBook, [bookCode, chapter, verse.v]).length > 0) connectedVerses.add(verse.v);
  }

  return (
    <div className={`console${cards.length ? " with-study-cards" : ""}`}>
      <header className="bar">
        <h1>STRAIGHT TRUTH</h1>
        <span className="tag"><span className="tag-part">AN UNVEILED STUDY GUIDE</span><span className="tag-divider"> · </span><span className="tag-part">NO TELLING, JUST SHOWING</span></span>
      </header>

      <main className={cards.length ? "reader-with-study" : undefined}>
        <section className="reader">
          <div className="picker">
            <select aria-label="Book" value={bookCode}
              onChange={(e) => { setBookCode(e.target.value); setChapter(1); setStudyMenu(null); }}>
              {books.length === 0 && <option value="GEN">Genesis</option>}
              {books.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
            </select>
            <select aria-label="Chapter" value={chapter}
              onChange={(e) => { setChapter(Number(e.target.value)); setStudyMenu(null); }}>
              {Array.from({ length: chapterCount }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>Chapter {n}</option>
              ))}
            </select>
            <select aria-label="Verse" value="" onChange={(e) => { const v = Number(e.target.value); if (v) jumpToVerse(v); }}>
              <option value="">Go to verse</option>
              {verses.map((v) => <option key={v.v} value={v.v}>Verse {v.v}</option>)}
            </select>

          </div>
          <div className="ref">{`${bookName} ${chapter} · Berean Standard Bible`}</div>
          <h2>{`${bookName} ${chapter}`}</h2>
          {cards.length > 0 && <button type="button" className="reading-cards-link" onClick={() => document.getElementById("study-cards")?.scrollIntoView({block:"start"})}>Study cards ({cards.length})</button>}
          <p className="reader-hint">Tap Study to explore a verse, or tap a marked word.</p>
          <div className="verses">
            {verses.map((verse) => {
              const menuId = `study-${bookCode}-${chapter}-${verse.v}`;
              const menuOpen = studyMenu === menuId;
              const unanchored = (tags[String(chapter)] ?? []).filter(t => t.verse === verse.v && !(t.match && verse.text.includes(t.match)));
              const hasWords = !!interlinear[String(chapter)]?.[String(verse.v)];
              const hasHistory = !!history[`${bookCode}.${chapter}.${verse.v}`];
              const canStudy = connectedVerses.has(verse.v) || unanchored.length > 0 || hasWords || hasHistory;
              return (
                <Fragment key={verse.v}><p id={`v-${verse.v}`} className={hlVerse === verse.v ? "verse-hl" : undefined}>
                  {canStudy && <>
                    <button type="button" className="verse-study-toggle" aria-label={`Study verse ${verse.v}`} aria-controls={menuId} aria-expanded={menuOpen} onClick={() => setStudyMenu(menuOpen ? null : menuId)}>Study</button>
                    <span className="verse-study-actions" id={menuId} role="group" aria-label={`Study options for verse ${verse.v}`} hidden={!menuOpen}>
                      {connectedVerses.has(verse.v) && <button type="button" className="study-option" aria-label={`Connections for verse ${verse.v}`} onClick={() => openWeb({book:bookCode,chapter,verse:verse.v})}>Connections</button>}
                      {hasWords && <button type="button" className="study-option" aria-label={`${originalLanguage(bookIdx,bookCode,chapter,verse.v)}, word by word, verse ${verse.v}`} onClick={() => openFromReader({type:"interlinear",ref:{book:bookCode,chapter,verse:verse.v}},verse.v)}>Original words</button>}
                      {hasHistory && <button type="button" className="study-option" aria-label={`History for verse ${verse.v}`} onClick={() => openFromReader({type:"history",ref:{book:bookCode,chapter,verse:verse.v}},verse.v)}>History</button>}
                      {unanchored.map((t,i) => <button key={i} type="button" className="study-option" aria-label={`${kindLabel(t.kind,t.detail)}: ${t.name}`} onClick={() => openTagCard(t,verse.v)}>{t.name}</button>)}
                    </span>
                  </>}
                  <sup>{verse.v}</sup><span className="verse-copy">{(() => {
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
                    // word renders once, its entries' icons just before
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
                      const label = g.ts.map((t) => `${kindLabel(t.kind, t.detail)}: ${t.name}`).join(" · ");
                      // The icon and the first word stay on one line.
                      const words = verse.text.slice(g.at, g.end).split(/(?= )/);
                      // Text that can be tapped, not a button box: it wraps with the
                      // sentence and keeps its comma. The icon comes first, in its
                      // own space, tied to the word so a line never splits them.
                      const open = () => openTagGroup(g.ts, verse.v);
                      parts.push(<span key={i} className="marked-word" role="button" tabIndex={0} title={label} aria-label={label} onClick={open}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}><span className="mw-head"><span className="mw-icons" aria-hidden="true">{[...new Set(g.ts.map((t) => t.kind))].map((k) => <Icon key={k} name={k} />)}</span><span className="mw-first">{words[0]}</span></span><span className="mw-rest">{words.slice(1).join("")}</span></span>);
                      last = g.end;
                    });
                    parts.push(verse.text.slice(last));
                    return parts;
                  })()}</span>
                </p><div className="study-inline-slot" id={`study-inline-${bookCode}-${chapter}-${verse.v}`} /></Fragment>
              );
            })}
            {verses.length === 0 && (
              <p className="text">{verseState === "error" ? "This chapter could not be loaded. Check your connection and try again." : "Loading…"}</p>
            )}
          </div>
          {verses.length > 0 && (
            <div className="chapter-foot">
              <button type="button" className="nav-btn" disabled={!prevChap} onClick={() => goChapter(prevChap)}><Icon name="prev" /> Previous chapter</button>
              <button type="button" className="nav-btn" disabled={!nextChap} onClick={() => goChapter(nextChap)}>Next chapter <Icon name="next" /></button>
            </div>
          )}
        </section>

        <StudyCardDeck cards={cards} books={books} history={history}
          goVerse={(r) => goVerse(r.book, r.chapter, r.verse)} openCard={openCard}
          closeCard={closeCard} open3D={openWeb3d} returnToReading={returnToReading}
          continueReading={continueReading} readingBook={bookCode} readingChapter={chapter} chapterReady={verses.length > 0} />
      </main>

      {web3d && <Web3D verse={refKey(web3d)} onClose={closeWeb3d} />}
    </div>
  );
}
