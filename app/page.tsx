"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { catalogues } from "../lib/data";
import { kindLabel, originalLanguage, wordSort, cleanEnglish, cleanOriginal, WORD_NUMBER_NOTE } from "../lib/labels";
import Web3D from "./web3d";
import HistoryList, { type HistoryEntry } from "./history";
import Icon, { Letter } from "./icons";
import { useCleanFold } from "./fold";
import { catalogueNeighbors, catalogueCardRefs, catalogueRefKey, catalogueRoutesReady, lineageNeighbors, type CatalogueRouteBook, type CatalogueRef } from "../lib/catalogue-routes";

// The Connections Web is a Zettelkasten note view (Daniel's decision,
// 2026-12-19): every verse is a note. The view shows the note (reference
// and full text), the trail of notes visited to reach it, its links
// onward, and — where the quotation data carries direction — the notes
// that link to it ("Linked from"). Static — no animation, no physics —
// so it stays light and steady on a small tablet.

const TYPE_COLOURS: Record<string, string> = { QUOTE: "#f2d492", FULFILMENT: "#b7d7c5", REFERENCE: "#c9cbe8", PERSON: "#e8c9c9", PLACE: "#c9dde8", ALLUSION: "#e8dcc9" };
interface InterWord { english: string; inflected: string; transliteration: string; strongs: string; root: string; rootTransliteration: string; morphology: string; pos: string; }
interface StrongEntry { lemma?: string; translit?: string; definition?: string; definitionCitation?: string; definitionSourceUrl?: string; kjv: string; }

// Only display sourced meanings. Keep the word and its KJV renderings even
// when the approved review found no supported standalone meaning.
function StrongMeaning({ entry }: { entry?: StrongEntry }) {
  if (!entry?.definition || !entry.definitionCitation) return null;
  return (
    <>
      <span>{entry.definition}</span>
      <span className="inter-kjv" style={{ display: "block" }}>
        {entry.definitionSourceUrl ? (
          <a href={entry.definitionSourceUrl} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>{entry.definitionCitation}</a>
        ) : entry.definitionCitation}
        {" · "}<a href="/data/strongs-LICENSE.txt" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>Source terms</a>
      </span>
    </>
  );
}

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
function InterlinearStrip({ words, isHit, defs }: { words: InterWord[]; isHit?: (w: InterWord, i: number) => boolean; defs?: Record<string, StrongEntry> }) {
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
      <div className="inter-strip" aria-label="Word by word">
        {words.map((w, i) => (
          <button type="button" key={i} aria-pressed={sel === i}
            className={`inter-tok${isHit?.(w, i) ? " inter-hit" : ""}${sel === i ? " inter-sel" : ""}`}
            onClick={() => setSel(sel === i ? null : i)}>
            <span className="it-english">{cleanEnglish(w.english)}</span>
            <span className="it-original" dir="auto">{cleanOriginal(w.inflected)}</span>
            {w.transliteration && <span className="it-meta">{w.transliteration}</span>}
          </button>
        ))}
      </div>
      {selWord && selDef && (
        <div className="inter-def">
          <StrongMeaning entry={selDef} />
          {selDef.kjv && <div className="inter-kjv">In the King James Bible: {selDef.kjv}</div>}
          <div className="inter-kjv">Word no. {selWord.strongs}</div>
        </div>
      )}
    </>
  );
}

interface VerseRef { book: string; chapter: number; verse: number; }
interface WebGroup { id: string; label: string; icon: string; badge: string; colour: string; nodes: VerseRef[]; }

const toTop = (e: React.MouseEvent) => e.currentTarget.closest(".transmission")?.scrollTo({ top: 0 });
// The mark that opens word by word: a letter from the verse's own alphabet.
// Aramaic is written in the same letters as Hebrew.
const languageLetter = (language: string) => language === "Greek" ? "Ω" : "א";
const LOADING = "Loading…";
const NOT_LOADED = "This verse could not be loaded. Check your connection and try again.";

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
  const [catalogue, setCatalogue] = useState<string | null>(null);
  const [columns, setColumns] = useState<string[]>(["quotations"]);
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
  const jumpToVerse = (v: number) => {
    const el = document.getElementById(`v-${v}`);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    setHlVerse(v);
    window.setTimeout(() => setHlVerse((h) => (h === v ? null : h)), 2400);
  };
  const goVerse = (code: string, ch: number, v: number) => {
    if (code === bookCode && ch === chapter) { jumpToVerse(v); return; }
    pendingVerse.current = v;
    setBookCode(code);
    setChapter(ch);
  };
  const interlinear = useBookFile<Record<string, Record<string, InterWord[]>>>("interlinear", bookCode);
  const [interVerse, setInterVerse] = useState<number | null>(null);
  const [strongs, setStrongs] = useState<Record<string, StrongEntry>>({});
  const [occurrences, setOccurrences] = useState<Record<string, [string, number, number][]>>({});
  const [occStrong, setOccStrong] = useState<string | null>(null);
  const [cataloguesIndex, setCataloguesIndex] = useState<{ slug: string; title: string; rule: string; entries: { name: string; detail: string; refs: [string, number, number][] }[] }[]>([]);
  const tags = useBookFile<Record<string, { verse: number; icon: string; kind: string; name: string; match?: string; detail: string; key: string }[]>>("tags", bookCode);
  const tagRefs = useBookFile<Record<string, CatalogueRef[]>>("tag-refs", bookCode);
  const routeBook = useBookFile<CatalogueRouteBook>("catalogue-routes", bookCode);
  const [openTag, setOpenTag] = useState<{ icon: string; kind: string; name: string; match?: string; detail: string; key: string; refs: CatalogueRef[] } | null>(null);
  const [tagCurrent, setTagCurrent] = useState<CatalogueRef | null>(null);
  const currentCardRouteBook = useBookFile<CatalogueRouteBook>("catalogue-routes", tagCurrent?.[0] ?? bookCode);
  const cardRouteBook = tagCurrent?.[0] === bookCode ? routeBook : currentCardRouteBook;
  const [tagOrigin, setTagOrigin] = useState("");
  const [tagText, setTagText] = useState("");
  type TagLike = { icon: string; kind: string; name: string; match?: string; detail: string; key: string };
  const currentTagRefs = openTag && tagCurrent
    ? catalogueCardRefs(cardRouteBook, openTag.key, tagCurrent, tagRefs[openTag.key] ?? openTag.refs)
    : [];
  const tagIndex = tagCurrent ? currentTagRefs.findIndex((r) => catalogueRefKey(r) === catalogueRefKey(tagCurrent)) : -1;
  const setTagIndex = (i: number) => { if (currentTagRefs[i]) setTagCurrent(currentTagRefs[i]); };
  const openTagCard = (t: TagLike, verse: number, home?: CatalogueRef) => {
    const from: CatalogueRef = home ?? [bookCode, chapter, verse];
    const refs = tagRefs[t.key] ?? [from];
    setOpenTag({ ...t, refs });
    setTagOrigin(`${bookName} ${chapter}:${verse}`);
    setTagCurrent(from);
  };
  // A word carrying several entries: the card steps the ENTRIES pinned to
  // that word (each shown at the tapped verse), not the entry's own refs.
  const [tagGroup, setTagGroup] = useState<TagLike[] | null>(null);
  const [tagGroupIndex, setTagGroupIndex] = useState(0);
  const tagHome = useRef<[string, number, number]>(["GEN", 1, 1]);
  const openTagGroup = (ts: TagLike[], verse: number) => { tagHome.current = [bookCode, chapter, verse]; setTagGroup(ts); setTagGroupIndex(0); openTagCard(ts[0], verse); };
  const stepTagGroup = (dir: number) => { if (!tagGroup) return; const next = tagGroupIndex + dir; if (next < 0 || next >= tagGroup.length) return; setTagGroupIndex(next); openTagCard(tagGroup[next], tagHome.current[2], tagHome.current); };
  // History: what sources outside the Bible record beside a verse. It has its
  // own file and never mixes with the verse-to-verse connections.
  const [history, setHistory] = useState<Record<string, HistoryEntry[]>>({});
  const [histVerse, setHistVerse] = useState<VerseRef | null>(null);
  useEffect(() => {
    fetch("/data/history.json").then((r) => r.json()).then((d: { entries: HistoryEntry[] }) => {
      const at: Record<string, HistoryEntry[]> = {};
      for (const e of d.entries) for (const [b, c, v] of e.verses) (at[`${b}.${c}.${v}`] ??= []).push(e);
      setHistory(at);
    }).catch(() => {});
  }, []);
  const closeTag = () => { setOpenTag(null); setTagCurrent(null); setTagGroup(null); setTagGroupIndex(0); };
  const [occIndex, setOccIndex] = useState(0);
  const [occOrigin, setOccOrigin] = useState<string>("");
  const [occText, setOccText] = useState<string>("");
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
  useEffect(() => { setInterVerse(null); }, [bookCode, chapter]);
  useEffect(() => {
    fetch("/data/strongs.json").then((r) => r.json()).then(setStrongs).catch(() => {});
    Promise.all(["H", "G"].map((x) => fetch(`/data/strongs-occurrences-${x}.json`).then((r) => r.json()).catch(() => ({}))))
      .then(([h, g]) => setOccurrences({ ...h, ...g }));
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
  useEffect(() => {
    if (!openTag) return;
    const ref = tagCurrent;
    if (!ref) return;
    const [code, ch, v] = ref;
    const show = (d: any) => setTagText((d.chapters[String(ch)] ?? []).find((x: { v: number }) => x.v === v)?.text ?? "");
    if (bookCache.current[code]) show(bookCache.current[code]);
    else {
      setTagText(LOADING);
      let live = true;
      fetch(`/data/bsb/${code}.json`).then((r) => r.json()).then((d) => { bookCache.current[code] = d; if (live) show(d); }).catch(() => { if (live) setTagText(NOT_LOADED); });
      return () => { live = false; };
    }
  }, [openTag, tagCurrent]);
  useEffect(() => {
    if (!occStrong) return;
    const ref = (occurrences[occStrong] ?? [])[occIndex];
    if (!ref) return;
    const [code, ch, v] = ref;
    const show = (d: any) => setOccText((d.chapters[String(ch)] ?? []).find((x: { v: number }) => x.v === v)?.text ?? "");
    if (bookCache.current[code]) show(bookCache.current[code]);
    else {
      setOccText(LOADING);
      let live = true;
      fetch(`/data/bsb/${code}.json`).then((r) => r.json()).then((d) => { bookCache.current[code] = d; if (live) show(d); }).catch(() => { if (live) setOccText(NOT_LOADED); });
      return () => { live = false; };
    }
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
    const ref = tagCurrent;
    if (!openTag || !ref) { setTagInter(null); return; }
    let live = true;
    loadInter(ref[0]).then((d) => { if (live) setTagInter(d?.[String(ref[1])]?.[String(ref[2])] ?? null); }).catch(() => {});
    return () => { live = false; };
  }, [openTag, tagCurrent]);
  useEffect(() => {
    const ref = occStrong ? (occurrences[occStrong] ?? [])[occIndex] : undefined;
    if (!occStrong || !ref) { setOccInter(null); return; }
    let live = true;
    loadInter(ref[0]).then((d) => { if (live) setOccInter(d?.[String(ref[1])]?.[String(ref[2])] ?? null); }).catch(() => {});
    return () => { live = false; };
  }, [occStrong, occIndex, occurrences]);
  // ——— Connections Web: the Zettelkasten note view ———
  // A static, per-verse note view at every width. The note is the verse
  // (reference and full text); below it, the trail of verses visited
  // since the web opened, then the verse's links onward listed openly
  // under group headings, then — where the quotation data carries
  // direction — a "Linked from" section of backlinks. No animation, no physics. Only the per-book
  // data files the app already loads are used (quotations, tags,
  // tag-refs, catalogue-routes, bsb); nothing is fetched for the whole Bible at once.
  const [webCentre, setWebCentre] = useState<VerseRef | null>(null);
  const [webOrigin, setWebOrigin] = useState<VerseRef | null>(null);
  // The trail: every verse visited since the web opened, in visit order,
  // with the reader's position in it. Back/Forward move the position;
  // travelling to a new verse truncates the trail past the position and
  // appends, the way a browser's history does. The trail renders as
  // tappable chips, so the reader always sees where they are and how
  // they got here.
  const [webTrail, setWebTrail] = useState<VerseRef[]>([]);
  const [webTrailIdx, setWebTrailIdx] = useState(0);
  const [webGroups, setWebGroups] = useState<WebGroup[]>([]);
  const [webBackGroups, setWebBackGroups] = useState<WebGroup[]>([]);
  const [webCentreText, setWebCentreText] = useState("");
  const [webLoaded, setWebLoaded] = useState(false);
  const [webRoutesAvailable, setWebRoutesAvailable] = useState(false);
  const [webTexts, setWebTexts] = useState<Record<string, string>>({});
  const quoteCache = useRef<Record<string, Promise<any>>>({});
  const webTagCache = useRef<Record<string, Promise<any>>>({});
  const webTagRefCache = useRef<Record<string, Promise<any>>>({});
  const webRouteCache = useRef<Record<string, Promise<any>>>({});
  const loadBook = useCallback((code: string): Promise<any> => {
    if (bookCache.current[code]) return Promise.resolve(bookCache.current[code]);
    return fetch(`/data/bsb/${code}.json`).then((r) => r.json()).then((d) => { bookCache.current[code] = d; return d; }).catch(() => null);
  }, []);
  const loadCached = (cache: React.MutableRefObject<Record<string, Promise<any>>>, url: string) => {
    if (!cache.current[url]) cache.current[url] = fetch(url).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    return cache.current[url];
  };
  const refLabel = (r: VerseRef) => `${books.find((b) => b.code === r.book)?.name ?? r.book} ${r.chapter}:${r.verse}`;
  // Links are presented openly, as a Zettelkasten note presents its
  // links (Daniel's correction, 2026-12-19): group headings with their
  // verse cards listed beneath in full — no collapsed rows, no
  // open/close state. The reader scrolls the note; the trail at the top
  // is their orientation.
  const openWeb = (r: VerseRef) => { setWebOrigin(r); setWebTrail([r]); setWebTrailIdx(0); setWebCentre(r); };
  const travelWeb = (r: VerseRef) => { if (!webCentre || refKey(r) === refKey(webCentre)) return; const next = [...webTrail.slice(0, webTrailIdx + 1), r]; setWebTrail(next); setWebTrailIdx(next.length - 1); setWebCentre(r); };
  const webGoTo = (i: number) => { const target = webTrail[i]; if (!target || i === webTrailIdx) return; setWebTrailIdx(i); setWebCentre(target); };
  const webBack = () => webGoTo(webTrailIdx - 1);
  const webFwd = () => webGoTo(webTrailIdx + 1);
  const webToOrigin = () => webGoTo(0);
  const closeWeb = () => { setWebCentre(null); setWebTrail([]); setWebTrailIdx(0); };
  // The 3D web opens over the reader from the connections window, at that
  // window's verse. Leaving it lands back on the same verse in the reader.
  const [web3d, setWeb3d] = useState<VerseRef | null>(null);
  const openWeb3d = (r: VerseRef) => { setWeb3d(r); closeWeb(); };
  const closeWeb3d = useCallback(() => { if (web3d) goVerse(web3d.book, web3d.chapter, web3d.verse); setWeb3d(null); }, [web3d, bookCode, chapter]);
  // Overlays answer to Esc and to the Android back gesture: opening the
  // first overlay pushes one history entry, the back gesture closes the
  // topmost overlay instead of leaving the app, and closing the last
  // overlay through the UI pops that entry again.
  const interCard = useRef<HTMLDivElement>(null);
  const histCard = useRef<HTMLDivElement>(null);
  useCleanFold(interCard, interVerse);
  useCleanFold(histCard, histVerse);
  const anyOverlay = !!(web3d || webCentre || interVerse !== null || openTag || occStrong || histVerse);
  const overlayPushed = useRef(false);
  const popClose = useRef(false);
  const closeTop = useCallback(() => {
    if (web3d) { closeWeb3d(); return; }
    if (occStrong) { setOccStrong(null); return; }
    if (openTag) { closeTag(); return; }
    if (interVerse !== null) { setInterVerse(null); return; }
    if (histVerse) { setHistVerse(null); return; }
    if (webCentre) closeWeb();
  }, [occStrong, openTag, interVerse, histVerse, webCentre, web3d, closeWeb3d]);
  useEffect(() => {
    if (anyOverlay && !overlayPushed.current) { overlayPushed.current = true; window.history.pushState({ stOverlay: true }, ""); }
    else if (!anyOverlay && overlayPushed.current) { overlayPushed.current = false; if (!popClose.current) window.history.back(); popClose.current = false; }
  }, [anyOverlay]);
  useEffect(() => {
    const onPop = () => { if (overlayPushed.current) { popClose.current = true; closeTop(); } };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeTop(); };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("popstate", onPop); window.removeEventListener("keydown", onKey); };
  }, [closeTop]);
  useEffect(() => {
    if (!webCentre) { setWebGroups([]); setWebBackGroups([]); setWebCentreText(""); setWebTexts({}); return; }
    let live = true;
    const { book, chapter, verse } = webCentre;
    // The verse's own words come first and on their own: they don't wait for
    // the connections, so the box at the top is never a reference with no text.
    const words = (bsb: any) => (bsb?.chapters?.[String(chapter)] ?? []).find((x: { v: number }) => x.v === verse)?.text ?? NOT_LOADED;
    setWebCentreText(bookCache.current[book] ? words(bookCache.current[book]) : LOADING);
    loadBook(book).then((bsb) => { if (live) setWebCentreText(words(bsb)); });
    setWebGroups([]); setWebBackGroups([]); setWebLoaded(false); setWebRoutesAvailable(false);
    Promise.all([
      loadCached(quoteCache, `/data/quotations/${book}.json`),
      loadCached(webTagCache, `/data/tags/${book}.json`),
      loadCached(webTagRefCache, `/data/tag-refs/${book}.json`),
      loadCached(webRouteCache, `/data/catalogue-routes/${book}.json`),
    ]).then(([quotes, bookTags, refs, approvedRoutes]) => {
      if (!live) return;
      const groups: WebGroup[] = [];
      const backGroups: WebGroup[] = [];
      // Direct-quote connections touching this verse, grouped by their
      // type — and split by the direction the quotation files themselves
      // carry. Every entry names its kind: "quotes" (this verse's book
      // quotes the entry's book) or "quoted-by" (this verse's book is
      // quoted by the entry's book), and the same pair is stored in both
      // books' files. So "quotes" pairs are this verse's links onward,
      // and "quoted-by" pairs are backlinks — verses that link TO this
      // verse. The direction is the files' own; nothing is inferred.
      const linkByType = new Map<string, Map<string, VerseRef>>();
      const backByType = new Map<string, Map<string, VerseRef>>();
      for (const l of (quotes?.[String(chapter)] ?? []) as ChapterLink[]) {
        for (const [from, to] of l.pairs ?? [[l.fromVerse, l.toVerse]]) {
          if (from !== verse) continue;
          const target: VerseRef = { book: l.book, chapter: l.chapter, verse: to };
          if (refKey(target) === refKey(webCentre)) continue;
          const type = l.type ?? "QUOTE";
          const byType = l.kind === "quoted-by" ? backByType : linkByType;
          if (!byType.has(type)) byType.set(type, new Map());
          byType.get(type)!.set(refKey(target), target);
        }
      }
      for (const type of ["QUOTE", "FULFILMENT", "REFERENCE", "ALLUSION"]) {
        const reference = type === "REFERENCE";
        const onwardLabel = reference ? "Reference" : "Quotes";
        const backwardLabel = reference ? "Referenced in" : "Quoted in";
        const icon = reference ? "link" : "quote";
        const m = linkByType.get(type);
        if (m && m.size > 0) groups.push({ id: `q-${type}`, label: onwardLabel, icon, badge: onwardLabel, colour: TYPE_COLOURS[type] ?? "#e9dfc8", nodes: [...m.values()] });
        const b = backByType.get(type);
        if (b && b.size > 0) backGroups.push({ id: `b-${type}`, label: backwardLabel, icon, badge: backwardLabel, colour: TYPE_COLOURS[type] ?? "#e9dfc8", nodes: [...b.values()] });
      }
      // Catalogue entries pinned at this verse: Parallels first, then the
      // rest. A group's verses are the other verses carrying the same entry.
      const here = ((bookTags?.[String(chapter)] ?? []) as { verse: number; icon: string; kind: string; name: string; detail: string; key: string }[]).filter((t) => t.verse === verse);
      const ordered = [...here.filter((t) => t.kind === "Parallels"), ...here.filter((t) => t.kind !== "Parallels")];
      const seenKeys = new Set<string>();
      for (const t of ordered) {
        if (seenKeys.has(t.key)) continue;
        seenKeys.add(t.key);
        const siblings = catalogueNeighbors(approvedRoutes, t.key, [book, chapter, verse], refs?.[t.key] ?? [])
          .map(([b, c, v]) => ({ book: b, chapter: c, verse: v }));
        if (siblings.length === 0) continue;
        const what = kindLabel(t.kind, t.detail);
        groups.push({ id: `t-${t.key}`, label: `${what}: ${t.name}`, icon: t.kind, badge: what, colour: t.kind === "Parallels" ? "#c9dde8" : "#e9dfc8", nodes: siblings });
      }
      // Only the reviewed exact textual genealogy edges, never the removed
      // family-list aggregate. Keep the reviewed shared names visible.
      const byLineage = new Map<string, VerseRef[]>();
      for (const [b, c, v, evidence] of lineageNeighbors(approvedRoutes, [book, chapter, verse])) {
        if (!byLineage.has(evidence)) byLineage.set(evidence, []);
        byLineage.get(evidence)!.push({ book: b, chapter: c, verse: v });
      }
      for (const [evidence, nodes] of byLineage) groups.push({ id: `lineage-${evidence}`, label: `Lineage: ${evidence}`, icon: "Family", badge: "Lineage", colour: "#e8c9c9", nodes });
      setWebGroups(groups);
      setWebBackGroups(backGroups);
      setWebRoutesAvailable(catalogueRoutesReady(approvedRoutes));
      setWebLoaded(true);
    }).catch(() => {});
    return () => { live = false; };
  }, [webCentre, loadBook]);

  useEffect(() => {
    if (!webCentre) return;
    // Full text for EVERY verse in EVERY group, links and backlinks
    // alike: groups list all of their verses openly (Family: Jesus has
    // 1,378 siblings at some centres), and every card shows its verse
    // untruncated.
    const wanted = new Map<string, VerseRef>();
    for (const g of [...webGroups, ...webBackGroups]) for (const n of g.nodes) wanted.set(refKey(n), n);
    // Each verse shows as soon as its own book is in, not when the last book
    // of the longest list is; a book that fails says so on its cards.
    const byBook = new Map<string, VerseRef[]>();
    for (const r of wanted.values()) { if (!byBook.has(r.book)) byBook.set(r.book, []); byBook.get(r.book)!.push(r); }
    let live = true;
    const textsOf = (code: string) => {
      const d = bookCache.current[code];
      return Object.fromEntries((byBook.get(code) ?? []).map((r) => [refKey(r),
        (d?.chapters?.[String(r.chapter)] ?? []).find((x: { v: number }) => x.v === r.verse)?.text ?? NOT_LOADED]));
    };
    const codes = [...byBook.keys()];
    setWebTexts(Object.assign({}, ...codes.filter((c) => bookCache.current[c]).map(textsOf)));
    for (const c of codes) if (!bookCache.current[c]) loadBook(c).then(() => { if (live) setWebTexts((was) => ({ ...was, ...textsOf(c) })); });
    return () => { live = false; };
  }, [webGroups, webBackGroups, webCentre, loadBook]);

  const active = catalogues.find((c) => c.id === catalogue);
  // Previous/next chapter, rolling over book boundaries at the ends.
  const bookIdx = books.findIndex((b) => b.code === bookCode);
  const prevChap = chapter > 1 ? { code: bookCode, ch: chapter - 1 } : bookIdx > 0 ? { code: books[bookIdx - 1].code, ch: books[bookIdx - 1].chapters } : null;
  const nextChap = chapter < chapterCount ? { code: bookCode, ch: chapter + 1 } : bookIdx >= 0 && bookIdx < books.length - 1 ? { code: books[bookIdx + 1].code, ch: 1 } : null;
  const goChapter = (t: { code: string; ch: number } | null) => { if (!t) return; setBookCode(t.code); setChapter(t.ch); window.scrollTo({ top: 0 }); };
  // Verses in this chapter that carry interlinear data, for modal stepping.
  const interList = verses.map((v) => v.v).filter((v) => interlinear[String(chapter)]?.[String(v)]);
  const interIdx = interVerse !== null ? interList.indexOf(interVerse) : -1;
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

  // One group of the note's links, presented openly as a Zettelkasten
  // note presents them: the group heading, then every verse card beneath
  // it in full — no collapsed rows, no caps, nothing truncated. Tapping
  // a card travels the web to that verse and appends it to the trail.
  const renderWebGroup = (g: WebGroup) => (
    <div key={g.id} className="web-note-group">
      <div className="web-group-head">
        <span className="web-group-title"><Icon name={g.icon} /> {g.label}</span>
        <span className="web-group-count">{g.nodes.length} {g.nodes.length === 1 ? "verse" : "verses"}</span>
      </div>
      {g.nodes.map((n) => (
        <button key={refKey(n)} type="button" className="web-card" style={{ background: g.colour }} onClick={() => travelWeb(n)}>
          <span className="web-badge"><Icon name={g.icon} /> {g.badge}</span>
          <span className="web-node-ref">{refLabel(n)}</span>
          <span className="web-snippet">{webTexts[refKey(n)] ?? LOADING}</span>
        </button>
      ))}
    </div>
  );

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
            <select aria-label="Verse" value="" onChange={(e) => { const v = Number(e.target.value); if (v) jumpToVerse(v); }}>
              <option value="">Verse</option>
              {verses.map((v) => <option key={v.v} value={v.v}>Verse {v.v}</option>)}
            </select>
            <button type="button" className="nav-btn" disabled={!prevChap} onClick={() => goChapter(prevChap)}><Icon name="prev" /> Prev</button>
            <button type="button" className="nav-btn" disabled={!nextChap} onClick={() => goChapter(nextChap)}>Next <Icon name="next" /></button>
          </div>
          <div className="ref">{`${bookName} ${chapter} · Berean Standard Bible`}</div>
          <h2>{`${bookName} ${chapter}`}</h2>
          <div className="verses">
            {verses.map((verse) => {
              return (
                <p key={verse.v} id={`v-${verse.v}`} className={hlVerse === verse.v ? "verse-hl" : undefined}>
                  {connectedVerses.has(verse.v) && (
                    <button className="verse-link" title={`Connections: ${bookName} ${chapter}:${verse.v}`}
                      aria-label={`Connections for verse ${verse.v}`}
                      onClick={() => openWeb({ book: bookCode, chapter, verse: verse.v })}><Icon name="link" /></button>
                  )}
                  {(tags[String(chapter)] ?? []).filter((t) => t.verse === verse.v && !(t.match && verse.text.includes(t.match))).map((t, i) => (
                    <button key={i} className="verse-link tag-icon" title={`${kindLabel(t.kind, t.detail)}: ${t.name}`}
                      aria-label={`${kindLabel(t.kind, t.detail)}: ${t.name}`} onClick={() => { setTagGroup(null); openTagCard(t, verse.v); }}><Icon name={t.kind} /></button>
                  ))}
                  {interlinear[String(chapter)]?.[String(verse.v)] && (
                    <button className="verse-link aleph" title={`Word by word: ${bookName} ${chapter}:${verse.v}`}
                      aria-label={`${originalLanguage(bookIdx, bookCode, chapter, verse.v)}, word by word, verse ${verse.v}`}
                      onClick={() => setInterVerse(verse.v)}><Letter>{languageLetter(originalLanguage(bookIdx, bookCode, chapter, verse.v))}</Letter></button>
                  )}
                  {history[`${bookCode}.${chapter}.${verse.v}`] && (
                    <button className="verse-link aleph hist-mark" title={`History: ${bookName} ${chapter}:${verse.v}`}
                      aria-label={`History for verse ${verse.v}`}
                      onClick={() => setHistVerse({ book: bookCode, chapter, verse: verse.v })}><Icon name="history" /></button>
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
                      const open = () => { if (g.ts.length > 1) openTagGroup(g.ts, verse.v); else { setTagGroup(null); openTagCard(g.ts[0], verse.v); } };
                      parts.push(<span key={i} className="marked-word" role="button" tabIndex={0} title={label} aria-label={label} onClick={open}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}><span className="mw-head"><span className="mw-icons" aria-hidden="true">{[...new Set(g.ts.map((t) => t.kind))].map((k) => <Icon key={k} name={k} />)}</span>{words[0]}</span>{words.slice(1).join("")}</span>);
                      last = g.end;
                    });
                    parts.push(verse.text.slice(last));
                    return parts;
                  })()}
                </p>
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

      </main>

      {webCentre && (
        <div className="map-backdrop" onClick={closeWeb}>
          <div className="map-modal web-modal" role="dialog" aria-modal="true" aria-label={`Connections for ${refLabel(webCentre)}`} onClick={(e) => e.stopPropagation()}>
            <div className="map-head">
              <span>Connections for {refLabel(webCentre)}</span>
              <button className="map-close" onClick={closeWeb}>Close</button>
            </div>
            <div className="web-trail" aria-label="Trail">
              {webTrail.map((r, i) => (
                <span key={`${refKey(r)}-${i}`} className="web-trail-step">
                  {i > 0 && <span className="web-trail-sep" aria-hidden="true"><Icon name="to" /></span>}
                  <button type="button" className="web-trail-chip" aria-current={i === webTrailIdx ? "true" : undefined}
                    onClick={() => webGoTo(i)}>{refLabel(r)}</button>
                </span>
              ))}
            </div>
            <div className="web-note" key={refKey(webCentre)}>
              <div className="web-centre-card">
                <div className="web-centre-ref">{refLabel(webCentre)}</div>
                <p>{webCentreText}</p>
              </div>
              {!webLoaded && <p className="web-note-empty">Loading connections…</p>}
              {webLoaded && !webRoutesAvailable && <p className="web-note-empty">Catalogue connections could not be loaded. Reopen the connections after checking your connection.</p>}
              {webLoaded && webRoutesAvailable && webGroups.length === 0 && webBackGroups.length === 0 && !history[refKey(webCentre)] && <p className="web-note-empty">No connections are recorded for this verse.</p>}
              {history[refKey(webCentre)] && (
                <div className="web-note-group">
                  <div className="web-group-head"><span className="web-group-title">History</span></div>
                  <div className="web-history">
                    <HistoryList entries={history[refKey(webCentre)]} here={refKey(webCentre)} refLabel={refLabel} onGo={travelWeb} />
                  </div>
                </div>
              )}
              {webGroups.map(renderWebGroup)}
              {webBackGroups.length > 0 && (
                <div className="web-backlinks">
                  {webBackGroups.map(renderWebGroup)}
                </div>
              )}
            </div>
            <div className="web-nav">
              <button className="web-btn" disabled={webTrailIdx === 0} onClick={webBack}><Icon name="prev" /> Back</button>
              <button className="web-btn" disabled={webTrailIdx >= webTrail.length - 1} onClick={webFwd}>Forward <Icon name="next" /></button>
              <button className="web-btn" disabled={webTrailIdx === 0} onClick={webToOrigin}>Back to {webOrigin ? refLabel(webOrigin) : "origin"}</button>
              <button className="web-btn" onClick={() => { goVerse(webCentre.book, webCentre.chapter, webCentre.verse); closeWeb(); }}>Read this chapter</button>
              <button className="web-btn" onClick={() => openWeb3d(webCentre)}>Open in 3D</button>
            </div>
          </div>
        </div>
      )}

      {interVerse !== null && interlinear[String(chapter)]?.[String(interVerse)] && (
        <div className="transmission-backdrop word-backdrop" onClick={() => setInterVerse(null)}>
          <div ref={interCard} className="transmission interlinear" role="dialog" aria-modal="true" aria-label={`Word by word, ${bookName} ${chapter}:${interVerse}`} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close" onClick={() => setInterVerse(null)}><Letter>×</Letter></button>
            <div className="signal-line">Word by word · {originalLanguage(bookIdx, bookCode, chapter, interVerse)}</div>
            <h3>{`${bookName} ${chapter}:${interVerse}`}</h3>
            <div className="occ-nav">
              <button className="occ-btn" disabled={interIdx <= 0} onClick={() => { if (interIdx > 0) setInterVerse(interList[interIdx - 1]); }}><Icon name="prev" /> Previous</button>
              <button className="occ-btn" disabled={interIdx < 0 || interIdx >= interList.length - 1} onClick={() => { if (interIdx >= 0 && interIdx < interList.length - 1) setInterVerse(interList[interIdx + 1]); }}>Next <Icon name="next" /></button>
            </div>
            <p className="plain-note">Word by word, in older English wording. The words can differ from the verse you were reading.</p>
            <p className="t-text">{interlinear[String(chapter)][String(interVerse)].map((w) => cleanEnglish(w.english)).join(" ")}</p>
            <p className="plain-note">{WORD_NUMBER_NOTE}</p>
            <div className="inter-stack">
              {interlinear[String(chapter)][String(interVerse)].map((w, i) => (
                <div key={i} className="inter-card">
                  <div className="inter-card-top">
                    <span className="inter-english">{cleanEnglish(w.english)}</span>
                    <span className="inter-original" dir="auto">{cleanOriginal(w.inflected)}</span>
                  </div>
                  <div className="inter-card-lines">
                    {w.transliteration && <span><em>{w.transliteration}</em></span>}
                    {w.root && <span>Dictionary form: <span dir="auto">{w.root}</span>{w.rootTransliteration ? ` (${w.rootTransliteration})` : ""}</span>}
                    {wordSort(w.pos, w.morphology) && <span>{wordSort(w.pos, w.morphology)}</span>}
                  </div>
                  {w.strongs && strongs[w.strongs] && (
                    <div className="inter-definition">
                      <StrongMeaning entry={strongs[w.strongs]} />
                      {strongs[w.strongs].kjv && <div className="inter-kjv">In the King James Bible: {strongs[w.strongs].kjv}</div>}
                      <div className="inter-kjv">Word no. {w.strongs} · <button className="strong-link" onClick={() => { setOccStrong(w.strongs); setOccOrigin(`${bookName} ${chapter}:${interVerse}`); const list = occurrences[w.strongs] ?? []; const at = list.findIndex(([c, ch, v]) => c === bookCode && ch === chapter && v === interVerse); setOccIndex(at >= 0 ? at : 0); }}>Every verse with this word ({(occurrences[w.strongs] ?? []).length})</button></div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {histVerse && history[refKey(histVerse)] && (
        <div className="transmission-backdrop" onClick={() => setHistVerse(null)}>
          <div ref={histCard} className="transmission" role="dialog" aria-modal="true" aria-label={`History for ${refLabel(histVerse)}`} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close" onClick={() => setHistVerse(null)}><Letter>×</Letter></button>
            <div className="signal-line">HISTORY</div>
            <div className="occ-ref-line">{refLabel(histVerse)}</div>
            <p className="t-text occ-verse">{verses.find((x) => x.v === histVerse.verse)?.text ?? ""}</p>
            <HistoryList entries={history[refKey(histVerse)]} here={refKey(histVerse)} refLabel={refLabel}
              onGo={(r) => { setHistVerse(null); goVerse(r.book, r.chapter, r.verse); }} />
            <div className="occ-nav">
              <button className="occ-btn" onClick={() => setHistVerse(null)}>Back to {refLabel(histVerse)}</button>
            </div>
          </div>
        </div>
      )}

      {openTag && (
        <div className="transmission-backdrop" onClick={() => closeTag()}>
          <div className="transmission" role="dialog" aria-modal="true" aria-label={openTag.name} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close" onClick={() => closeTag()}><Letter>×</Letter></button>
            <div className="signal-line"><Icon name={openTag.kind} /> {kindLabel(openTag.kind, openTag.detail).toUpperCase()}</div>
            {tagGroup && tagGroup.length > 1 && <p className="plain-note">This word has {tagGroup.length} cards. Card {tagGroupIndex + 1}.</p>}
            <p className="t-text"><strong>{openTag.name}</strong>{openTag.detail && <span className="card-note">{openTag.detail}</span>}</p>
            {!catalogueRoutesReady(cardRouteBook) && <p className="plain-note">Related verses are unavailable until the connection data loads.</p>}
            {(() => {
              // A name written in thousands of verses has one card and a way to
              // every verse, so one verse never looks like the only one.
              const s = openTag.kind === "Names of God" && openTag.detail.includes("Every verse with this word") ? normStrong(entryStrongs[`${openTag.kind}:${openTag.name}`] ?? "") : "";
              const list = s ? occurrences[s] ?? [] : [];
              if (list.length === 0) return null;
              const ref = tagCurrent;
              return <button className="occ-btn" onClick={() => { const at = ref ? list.findIndex(([c, ch, v]) => c === ref[0] && ch === ref[1] && v === ref[2]) : -1; setOccOrigin(tagOrigin); setOccIndex(at >= 0 ? at : 0); setOccStrong(s); }}>Every verse with this word ({list.length})</button>;
            })()}
            {(() => { const ref = tagCurrent; return ref ? (
              <div>
                <div className="occ-ref-line">{books.find((b) => b.code === ref[0])?.name ?? ref[0]} {ref[1]}:{ref[2]}{currentTagRefs.length > 1 ? ` · verse ${tagIndex + 1} of ${currentTagRefs.length}` : ""}</div>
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
                  <button className="occ-btn" disabled={tagGroup && tagGroup.length > 1 ? tagGroupIndex === 0 : tagIndex === 0} onClick={() => { if (tagGroup && tagGroup.length > 1) stepTagGroup(-1); else setTagIndex(tagIndex - 1); }}><Icon name="prev" /> Previous</button>
                  <button className="occ-btn" onClick={() => closeTag()}>Back to {tagOrigin}</button>
                  <button className="occ-btn" onClick={() => { goVerse(ref[0], ref[1], ref[2]); closeTag(); }}>Read this chapter</button>
                  <button className="occ-btn" disabled={tagGroup && tagGroup.length > 1 ? tagGroupIndex >= tagGroup.length - 1 : tagIndex >= currentTagRefs.length - 1} onClick={() => { if (tagGroup && tagGroup.length > 1) stepTagGroup(1); else setTagIndex(tagIndex + 1); }}>Next <Icon name="next" /></button>
                </div>
                {!tagGroup && currentTagRefs.length > 1 && (
                  <div className="occ-guide">
                    {currentTagRefs.reduce<{ code: string; refs: { ch: number; v: number; i: number }[] }[]>((groups, [code, ch, v], i) => {
                      const last = groups[groups.length - 1];
                      if (last && last.code === code) last.refs.push({ ch, v, i });
                      else groups.push({ code, refs: [{ ch, v, i }] });
                      return groups;
                    }, []).map((g) => (
                      <div key={g.code} className="occ-book">
                        <div className="occ-book-name">{books.find((b) => b.code === g.code)?.name ?? g.code}</div>
                        <div className="occ-refs">
                          {g.refs.map(({ ch, v, i }) => (
                            <button key={i} className={`occ-ref${i === tagIndex ? " occ-current" : ""}`} onClick={(e) => { setTagIndex(i); toTop(e); }}>{ch}:{v}</button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>) : null; })()}
          </div>
        </div>
      )}

      {occStrong && (
        <div className="transmission-backdrop word-backdrop" onClick={() => setOccStrong(null)}>
          <div className="transmission interlinear tv" role="dialog" aria-modal="true" aria-label="Every verse with this word" onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close" onClick={() => setOccStrong(null)}><Letter>×</Letter></button>
            <div className="signal-line">Every verse with this word</div>
            <h3>{strongs[occStrong]?.lemma ? <><span dir="auto">{strongs[occStrong].lemma}</span>{strongs[occStrong].translit ? ` (${strongs[occStrong].translit})` : ""} · </> : null}{(occurrences[occStrong] ?? []).length} verses</h3>
            <p className="plain-note">Word no. {occStrong}. {WORD_NUMBER_NOTE}</p>
            {strongs[occStrong]?.definition && <p className="t-text"><StrongMeaning entry={strongs[occStrong]} /></p>}
            {(() => { const list = occurrences[occStrong] ?? []; const ref = list[occIndex]; return ref ? (
              <div className="occ-channel">
                <div className="occ-ref-line">{books.find((b) => b.code === ref[0])?.name ?? ref[0]} {ref[1]}:{ref[2]} · verse {occIndex + 1} of {list.length}</div>
                <p className="t-text occ-verse">{occText}</p>
                {occInter && (
                  <InterlinearStrip defs={strongs} words={occInter} isHit={(w) => !!w.strongs && normStrong(w.strongs) === normStrong(occStrong)} />
                )}
                <div className="occ-nav">
                  <button className="occ-btn" disabled={occIndex === 0} onClick={() => setOccIndex(occIndex - 1)}><Icon name="prev" /> Previous</button>
                  <button className="occ-btn" onClick={() => setOccStrong(null)}>Back to {occOrigin}</button>
                  <button className="occ-btn" onClick={() => { goVerse(ref[0], ref[1], ref[2]); setOccStrong(null); setInterVerse(null); }}>Read this chapter</button>
                  <button className="occ-btn" disabled={occIndex >= list.length - 1} onClick={() => setOccIndex(occIndex + 1)}>Next <Icon name="next" /></button>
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
                          <button key={i} className={`occ-ref${i === occIndex ? " occ-current" : ""}`} onClick={(e) => { setOccIndex(i); toTop(e); }}>{ch}:{v}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>) : null; })()}
          </div>
        </div>
      )}

      {web3d && <Web3D verse={refKey(web3d)} onClose={closeWeb3d} />}
    </div>
  );
}
