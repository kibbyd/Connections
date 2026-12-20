"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { centre, catalogues } from "../lib/data";
import { placeRingNodes } from "./web-layout";

// The Connections Web: one verse at the centre, the verses it connects to
// in fixed positions around it, tap to travel. Static — no animation, no
// physics — so it stays light and steady on a small tablet.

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

interface VerseRef { book: string; chapter: number; verse: number; }
interface WebGroup { id: string; label: string; badge: string; colour: string; nodes: VerseRef[]; }

// Connections Web ring caps: at most this many of a group's verses are
// candidates for the ring around the centre, and at most this many nodes
// on the ring in total. The rest sit behind a "+N more" node that opens
// the group's full list. These caps govern only which verses are offered
// to the ring — opened groups and lists always show ALL of a group's
// verses, and every card shows its verse's full text: nothing in the web
// is truncated (Daniel, 2026-12-19).
const WEB_PER_GROUP = 6;
const WEB_TOTAL = 18;

// Estimated rendered size of a ring node card, in px. Cards carry the
// full verse text, so heights vary: the estimate counts lines from the
// text length at deliberately few characters per line (16 for the verse
// text, 14 for the bold reference), so it errs tall — the fit-test in
// ./web-layout then reserves at least the card's real height, and the
// ring's no-overlap guarantee holds. The estimate and the CSS agree on
// the ceiling: a card's height is capped at 34rem in globals.css
// (.web-node max-height), and the estimate caps at the same 34rem; only
// the very longest verses reach it, and those almost never fit the ring
// anyway — they appear in full in the overflow list.
const estNodePx = (text: string, ref: string, rem: number) => {
  const textLines = Math.max(1, Math.ceil(text.length / 16));
  const refLines = Math.max(1, Math.ceil(ref.length / 14));
  // .web-node chrome, in rem: vertical padding 1.4 + badge ~1.0 + two
  // 0.3 gaps + border ~0.125 = 3.125; reference lines at 0.92rem × 1.25;
  // text lines at 0.8rem × 1.35.
  const hRem = Math.min(3.125 + 1.15 * refLines + 1.08 * textLines, 34);
  return { w: 9.2 * rem, h: hRem * rem };
};

const refKey = (r: VerseRef) => `${r.book}.${r.chapter}.${r.verse}`;

// One row of the web's expanded group list: the reference plus the verse's
// own text, loaded per book on demand. Tapping travels the web to it.
function WebRow({ target, loadBook, nameOf, onGo }: { target: VerseRef; loadBook: (code: string) => Promise<any>; nameOf: (code: string) => string; onGo: (r: VerseRef) => void }) {
  const [text, setText] = useState("");
  useEffect(() => {
    let live = true;
    loadBook(target.book).then((d) => {
      if (live) setText((d?.chapters?.[String(target.chapter)] ?? []).find((x: { v: number }) => x.v === target.verse)?.text ?? "");
    }).catch(() => {});
    return () => { live = false; };
  }, [target, loadBook]);
  return (
    <button type="button" className="web-row" onClick={() => onGo(target)}>
      <span className="web-row-ref">{nameOf(target.book)} {target.chapter}:{target.verse}</span>
      <span className="web-row-text">{text}</span>
    </button>
  );
}

export default function Home() {
  const [links, setLinks] = useState<ChapterLink[]>([]);
  const [catalogue, setCatalogue] = useState<string | null>(null);
  const [columns, setColumns] = useState<string[]>(["quotations"]);
  const [books, setBooks] = useState<{ code: string; name: string; chapters: number }[]>([]);
  const [bookCode, setBookCode] = useState("GEN");
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState<{ v: number; text: string }[]>([]);
  const [bookName, setBookName] = useState("Genesis");
  const [chapterCount, setChapterCount] = useState(50);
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
  useEffect(() => { setInterVerse(null); }, [bookCode, chapter]);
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
    if (pendingVerse.current === null) return;
    const v = pendingVerse.current;
    if (!verses.some((x) => x.v === v)) return;
    pendingVerse.current = null;
    jumpToVerse(v);
  }, [verses]);
  useEffect(() => {
    // Raw quotation entries for this chapter, pairs intact: the 🔗 test
    // below reads every pair, the way the web itself does.
    fetch(`/data/quotations/${bookCode}.json`).then((r) => r.json()).then((d) => {
      setLinks(d[String(chapter)] ?? []);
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
  // ——— Connections Web (prototype) ———
  // A static, per-verse web: the centre verse, the verses it connects to in
  // fixed computed positions around it, tap one to travel — the web redraws
  // (statically) around the new centre. No animation, no physics: positions
  // are a pure function of the node list, rendered once. Only the per-book
  // data files the app already loads are used (quotations, tags, tag-refs,
  // bsb); nothing is fetched for the whole Bible at once.
  const [webCentre, setWebCentre] = useState<VerseRef | null>(null);
  const [webOrigin, setWebOrigin] = useState<VerseRef | null>(null);
  const [webHistory, setWebHistory] = useState<VerseRef[]>([]);
  const [webGroups, setWebGroups] = useState<WebGroup[]>([]);
  const [webCentreText, setWebCentreText] = useState("");
  const [webTexts, setWebTexts] = useState<Record<string, string>>({});
  const [webList, setWebList] = useState<{ label: string; groups: WebGroup[] } | null>(null);
  const quoteCache = useRef<Record<string, Promise<any>>>({});
  const webTagCache = useRef<Record<string, Promise<any>>>({});
  const webTagRefCache = useRef<Record<string, Promise<any>>>({});
  const loadBook = useCallback((code: string): Promise<any> => {
    if (bookCache.current[code]) return Promise.resolve(bookCache.current[code]);
    return fetch(`/data/bsb/${code}.json`).then((r) => r.json()).then((d) => { bookCache.current[code] = d; return d; }).catch(() => null);
  }, []);
  const loadCached = (cache: React.MutableRefObject<Record<string, Promise<any>>>, url: string) => {
    if (!cache.current[url]) cache.current[url] = fetch(url).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    return cache.current[url];
  };
  const refLabel = (r: VerseRef) => `${books.find((b) => b.code === r.book)?.name ?? r.book} ${r.chapter}:${r.verse}`;
  const [webForward, setWebForward] = useState<VerseRef[]>([]);
  // Accordion state (Daniel's direction, 2026-12-19): the web's groups are
  // collapsed rows by default — badge, label, count — tap to open, tap
  // again or use the section's Close to shut, one group open at a time.
  // Both reset whenever the centre verse changes, so the web always opens
  // with everything closed.
  const [webOpenGroup, setWebOpenGroup] = useState<string | null>(null);
  const [webListOpen, setWebListOpen] = useState<string | null>(null);
  const openWebList = (list: { label: string; groups: WebGroup[] }) => { setWebListOpen(null); setWebList(list); };
  const openWeb = (r: VerseRef) => { setWebOrigin(r); setWebHistory([]); setWebForward([]); setWebList(null); setWebOpenGroup(null); setWebListOpen(null); setWebCentre(r); };
  const travelWeb = (r: VerseRef) => { if (!webCentre || refKey(r) === refKey(webCentre)) return; setWebHistory((h) => [...h, webCentre]); setWebForward([]); setWebList(null); setWebOpenGroup(null); setWebListOpen(null); setWebCentre(r); };
  const webBack = () => { const prev = webHistory[webHistory.length - 1]; if (!prev || !webCentre) return; setWebForward((f) => [...f, webCentre]); setWebHistory(webHistory.slice(0, -1)); setWebList(null); setWebOpenGroup(null); setWebListOpen(null); setWebCentre(prev); };
  const webFwd = () => { const nxt = webForward[webForward.length - 1]; if (!nxt || !webCentre) return; setWebHistory((h) => [...h, webCentre]); setWebForward(webForward.slice(0, -1)); setWebList(null); setWebOpenGroup(null); setWebListOpen(null); setWebCentre(nxt); };
  const webToOrigin = () => { if (!webOrigin) return; setWebHistory([]); setWebForward([]); setWebList(null); setWebOpenGroup(null); setWebListOpen(null); setWebCentre(webOrigin); };
  const closeWeb = () => { setWebCentre(null); setWebList(null); setWebHistory([]); setWebForward([]); setWebOpenGroup(null); setWebListOpen(null); };
  // Overlays answer to Esc and to the Android back gesture: opening the
  // first overlay pushes one history entry, the back gesture closes the
  // topmost overlay instead of leaving the app, and closing the last
  // overlay through the UI pops that entry again.
  const anyOverlay = !!(webCentre || interVerse !== null || openTag || occStrong);
  const overlayPushed = useRef(false);
  const popClose = useRef(false);
  const closeTop = useCallback(() => {
    if (occStrong) { setOccStrong(null); return; }
    if (openTag) { closeTag(); return; }
    if (interVerse !== null) { setInterVerse(null); return; }
    if (webCentre) closeWeb();
  }, [occStrong, openTag, interVerse, webCentre]);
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
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const f = () => setNarrow(window.innerWidth <= 700);
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);

  // Measured stage and centre-card sizes for the web's ring placement
  // (tablet widths and up — below that the web is a stacked list and no
  // placement is needed). Ring positions are fit-tested against these
  // real sizes in ./web-layout, so nodes can never overlap each other or
  // the centre card the way the order-only ellipse did.
  const stageRef = useRef<HTMLDivElement | null>(null);
  const centreRef = useRef<HTMLDivElement | null>(null);
  const [webDims, setWebDims] = useState<{ sw: number; sh: number; cw: number; ch: number } | null>(null);
  useEffect(() => {
    if (!webCentre || webList || narrow) { setWebDims(null); return; }
    const stage = stageRef.current;
    const centreEl = centreRef.current;
    if (!stage || !centreEl) return;
    const read = () => {
      const next = { sw: stage.offsetWidth, sh: stage.offsetHeight, cw: centreEl.offsetWidth, ch: centreEl.offsetHeight };
      setWebDims((prev) => (prev && prev.sw === next.sw && prev.sh === next.sh && prev.cw === next.cw && prev.ch === next.ch ? prev : next));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(stage);
    ro.observe(centreEl);
    return () => ro.disconnect();
  }, [webCentre, webList, narrow, webCentreText]);

  useEffect(() => {
    if (!webCentre) { setWebGroups([]); setWebCentreText(""); setWebTexts({}); return; }
    let live = true;
    const { book, chapter, verse } = webCentre;
    Promise.all([
      loadBook(book),
      loadCached(quoteCache, `/data/quotations/${book}.json`),
      loadCached(webTagCache, `/data/tags/${book}.json`),
      loadCached(webTagRefCache, `/data/tag-refs/${book}.json`),
    ]).then(([bsb, quotes, bookTags, refs]) => {
      if (!live) return;
      setWebCentreText((bsb?.chapters?.[String(chapter)] ?? []).find((x: { v: number }) => x.v === verse)?.text ?? "");
      const groups: WebGroup[] = [];
      // Direct-quote connections touching this verse, grouped by their type.
      const byType = new Map<string, Map<string, VerseRef>>();
      for (const l of (quotes?.[String(chapter)] ?? []) as ChapterLink[]) {
        for (const [from, to] of l.pairs ?? [[l.fromVerse, l.toVerse]]) {
          if (from !== verse) continue;
          const target: VerseRef = { book: l.book, chapter: l.chapter, verse: to };
          if (refKey(target) === refKey(webCentre)) continue;
          const type = l.type ?? "QUOTE";
          if (!byType.has(type)) byType.set(type, new Map());
          byType.get(type)!.set(refKey(target), target);
        }
      }
      for (const type of ["QUOTE", "FULFILMENT", "REFERENCE", "ALLUSION"]) {
        const m = byType.get(type);
        if (m && m.size > 0) groups.push({ id: `q-${type}`, label: type, badge: type, colour: TYPE_COLOURS[type] ?? "#e9dfc8", nodes: [...m.values()] });
      }
      // Catalogue entries pinned at this verse: Parallels first, then the
      // rest. A group's verses are the other verses carrying the same entry.
      const here = ((bookTags?.[String(chapter)] ?? []) as { verse: number; icon: string; kind: string; name: string; key: string }[]).filter((t) => t.verse === verse);
      const ordered = [...here.filter((t) => t.kind === "Parallels"), ...here.filter((t) => t.kind !== "Parallels")];
      const seenKeys = new Set<string>();
      for (const t of ordered) {
        if (seenKeys.has(t.key)) continue;
        seenKeys.add(t.key);
        const siblings = [...new Map(((refs?.[t.key] ?? []) as [string, number, number][])
          .map(([b, c, v]) => ({ book: b, chapter: c, verse: v } as VerseRef))
          .filter((r) => refKey(r) !== refKey(webCentre))
          .map((r) => [refKey(r), r] as [string, VerseRef])).values()];
        if (siblings.length === 0) continue;
        groups.push({ id: `t-${t.key}`, label: `${t.kind}: ${t.name}`, badge: `${t.icon} ${t.kind}`, colour: t.kind === "Parallels" ? "#c9dde8" : "#e9dfc8", nodes: siblings });
      }
      setWebGroups(groups);
    }).catch(() => {});
    return () => { live = false; };
  }, [webCentre, loadBook]);

  useEffect(() => {
    if (!webCentre) return;
    // Full text for EVERY verse in EVERY group: opened accordion groups
    // list all of a group's verses (Family: Jesus has 1,378 siblings at
    // some centres), and every card shows its verse untruncated.
    const wanted = new Map<string, VerseRef>();
    for (const g of webGroups) for (const n of g.nodes) wanted.set(refKey(n), n);
    let live = true;
    Promise.all([...new Set([...wanted.values()].map((r) => r.book))].map((c) => loadBook(c))).then(() => {
      if (!live) return;
      const out: Record<string, string> = {};
      for (const [k, r] of wanted) {
        const d = bookCache.current[r.book];
        out[k] = (d?.chapters?.[String(r.chapter)] ?? []).find((x: { v: number }) => x.v === r.verse)?.text ?? "";
      }
      setWebTexts(out);
    }).catch(() => {});
    return () => { live = false; };
  }, [webGroups, webCentre, loadBook]);

  // Web layout. Candidate nodes are built with the ring caps (at most
  // WEB_PER_GROUP verses per group, at most WEB_TOTAL nodes in all, the
  // remainder behind "+N more" nodes). On tablet widths and up the
  // candidates go on a ring around the centre card, but every position is
  // FIT-TESTED against the measured stage and centre sizes (./web-layout)
  // using each node's own estimated height — nodes carry the full verse
  // text, so heights vary, and a candidate that cannot be placed without
  // overlapping another card or the centre is folded into an overflow
  // "+N more" list instead, where it appears in full. The order-only
  // ellipse this replaces piled the cards into the middle of the stage on
  // narrow screens. Below tablet width there is no ring at all: the
  // centre card sits on top and the groups stack beneath it. Everything
  // is computed once per centre verse, never animated.
  type PlacedNode = { key: string; x: number; y: number; colour: string; badge: string; label: string; target?: VerseRef; list?: { label: string; groups: WebGroup[] }; group?: WebGroup };
  const webCandidates: PlacedNode[] = [];
  if (webCentre) {
    let budget = WEB_TOTAL;
    const rest: WebGroup[] = [];
    for (const g of webGroups) {
      if (budget <= 0) { rest.push(g); continue; }
      const shown = g.nodes.slice(0, Math.min(WEB_PER_GROUP, budget));
      for (const n of shown) webCandidates.push({ key: `${g.id}-${refKey(n)}`, x: 0, y: 0, colour: g.colour, badge: g.badge, label: refLabel(n), target: n, group: g });
      budget -= shown.length;
      if (g.nodes.length > shown.length) {
        if (budget > 0) { webCandidates.push({ key: `${g.id}-more`, x: 0, y: 0, colour: g.colour, badge: g.badge, label: `+${g.nodes.length - shown.length} more`, list: { label: g.label, groups: [g] } }); budget -= 1; }
        else rest.push({ ...g, nodes: g.nodes.slice(shown.length) });
      }
    }
    if (rest.length > 0) webCandidates.push({ key: "rest-more", x: 0, y: 0, colour: "#e9dfc8", badge: "More", label: `+${rest.reduce((a, g) => a + g.nodes.length, 0)} more`, list: { label: "More connections", groups: rest } });
  }
  const placedNodes: PlacedNode[] = [];
  if (webCentre && !narrow && webDims) {
    const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const dims = { stageW: webDims.sw, stageH: webDims.sh, centreW: webDims.cw, centreH: webDims.ch };
    // Each candidate's own estimated size: verse nodes from their full
    // text, "+N more" nodes from their short label lines.
    const sizeOf = (n: PlacedNode) => n.target
      ? estNodePx(webTexts[refKey(n.target)] ?? "", n.label, remPx)
      : estNodePx("Tap to see all", n.label, remPx);
    const overflow: WebGroup[] = [];
    const addOverflow = (n: PlacedNode) => {
      if (n.target && n.group) {
        const ex = overflow.find((g) => g.id === n.group!.id);
        if (ex) { if (!ex.nodes.some((m) => refKey(m) === refKey(n.target!))) ex.nodes = [...ex.nodes, n.target]; }
        else overflow.push({ ...n.group, nodes: [n.target] });
      } else if (n.list) {
        for (const g of n.list.groups) if (!overflow.some((o) => o.id === g.id)) overflow.push(g);
      }
    };
    let cands = [...webCandidates];
    for (let guard = 0; guard < 64; guard++) {
      const wantMore = overflow.length > 0;
      const trial: PlacedNode[] = wantMore
        ? [...cands, { key: "overflow-more", x: 0, y: 0, colour: "#e9dfc8", badge: "More", label: `+${overflow.reduce((a, g) => a + g.nodes.length, 0)} more`, list: { label: "More connections", groups: overflow } }]
        : cands;
      const pos = placeRingNodes({ ...dims, nodes: trial.map(sizeOf) });
      const unplaced = trial.filter((_, i) => !pos[i]);
      if (unplaced.length === 0) {
        trial.forEach((n, i) => placedNodes.push({ ...n, x: pos[i]!.x, y: pos[i]!.y }));
        break;
      }
      if (wantMore && !pos[pos.length - 1]) {
        // The overflow "more" node itself has no room: give up the last
        // placed verse node into the overflow and try again.
        const lastVerse = [...trial.slice(0, -1)].reverse().find((n) => n.target);
        if (!lastVerse) break;
        addOverflow(lastVerse);
        cands = cands.filter((n) => n.key !== lastVerse.key);
        continue;
      }
      // Move everything that did not fit into the overflow; the next pass
      // re-places the rest and finds a slot for the overflow "more" node.
      for (const u of unplaced) addOverflow(u);
      const placedKeys = new Set(trial.filter((_, i) => pos[i]).map((n) => n.key));
      cands = cands.filter((n) => placedKeys.has(n.key));
    }
  }

  const active = catalogues.find((c) => c.id === catalogue);
  // Previous/next chapter, rolling over book boundaries at the ends.
  const bookIdx = books.findIndex((b) => b.code === bookCode);
  const prevChap = chapter > 1 ? { code: bookCode, ch: chapter - 1 } : bookIdx > 0 ? { code: books[bookIdx - 1].code, ch: books[bookIdx - 1].chapters } : null;
  const nextChap = chapter < chapterCount ? { code: bookCode, ch: chapter + 1 } : bookIdx >= 0 && bookIdx < books.length - 1 ? { code: books[bookIdx + 1].code, ch: 1 } : null;
  const goChapter = (t: { code: string; ch: number } | null) => { if (!t) return; setBookCode(t.code); setChapter(t.ch); window.scrollTo({ top: 0 }); };
  // Verses in this chapter that carry interlinear data, for modal stepping.
  const interList = verses.map((v) => v.v).filter((v) => interlinear[String(chapter)]?.[String(v)]);
  const interIdx = interVerse !== null ? interList.indexOf(interVerse) : -1;
  // The 🔗 shows only where a real verse-to-verse connection exists
  // (Daniel's rule, 2026-12-19) — the same test the web applies when it
  // builds its groups: a quotation pair touching the verse and landing on
  // another verse, or a catalogue entry pinned at the verse whose refs
  // reach at least one other verse (a Parallels entry included). A verse
  // whose only marks are singleton entries — an entry recorded at this
  // verse alone, like Elohim at Genesis 1:1 — gets no 🔗; its marked word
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
    if (refs.some(([b, c, v]) => !(b === bookCode && c === chapter && v === t.verse))) connectedVerses.add(t.verse);
  }

  // The web's sticky close bar (Daniel, 2026-12-19): while an accordion
  // group is open, a bar pinned at the top of the web view names the open
  // group and closes it, no matter how far the reader has scrolled into
  // the group. It renders only while a group is open, as a bar above the
  // scroll area — it never covers content. In the group list, a list
  // holding a single group shows that group open, so its bar closes the
  // list itself (back to the web); in a multi-group list it closes just
  // the open group.
  const webOpenGroupObj = webOpenGroup ? webGroups.find((g) => g.id === webOpenGroup) ?? null : null;
  const webListOpenObj = webList
    ? webList.groups.length === 1
      ? webList.groups[0]
      : webListOpen
        ? webList.groups.find((g) => g.id === webListOpen) ?? null
        : null
    : null;
  const closeWebListGroup = () => { if (webList && webList.groups.length === 1) setWebList(null); else setWebListOpen(null); };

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
            <button type="button" className="nav-btn" disabled={!prevChap} onClick={() => goChapter(prevChap)}>◀ Prev</button>
            <button type="button" className="nav-btn" disabled={!nextChap} onClick={() => goChapter(nextChap)}>Next ▶</button>
          </div>
          <div className="ref">{bookName} {chapter} · Berean Standard Bible</div>
          <h2>{bookName} {chapter}</h2>
          <div className="verses">
            {verses.map((verse) => {
              return (
                <p key={verse.v} id={`v-${verse.v}`} className={hlVerse === verse.v ? "verse-hl" : undefined}>
                  {connectedVerses.has(verse.v) && (
                    <button className="verse-link" title={`Connections: ${bookName} ${chapter}:${verse.v}`}
                      aria-label={`Connections for verse ${verse.v}`}
                      onClick={() => openWeb({ book: bookCode, chapter, verse: verse.v })}>🔗</button>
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
          {verses.length > 0 && (
            <div className="chapter-foot">
              <button type="button" className="nav-btn" disabled={!prevChap} onClick={() => goChapter(prevChap)}>◀ Previous chapter</button>
              <button type="button" className="nav-btn" disabled={!nextChap} onClick={() => goChapter(nextChap)}>Next chapter ▶</button>
            </div>
          )}
        </section>

      </main>

      {webCentre && (
        <div className="map-backdrop" onClick={closeWeb}>
          <div className="map-modal web-modal" role="dialog" aria-modal="true" aria-label="Connections web" onClick={(e) => e.stopPropagation()}>
            <div className="map-head">
              <span>{refLabel(webCentre)} · connections</span>
              <button className="map-close" onClick={closeWeb}>Close</button>
            </div>
            {!webList ? (
              <>
                {narrow && webOpenGroupObj && (
                  <div className="web-sticky-bar">
                    <span className="web-sticky-label">{webOpenGroupObj.badge} · {webOpenGroupObj.label}</span>
                    <button type="button" className="web-sticky-close" onClick={() => setWebOpenGroup(null)}>Close</button>
                  </div>
                )}
                {narrow ? (
                  <div className="web-narrow">
                    <div className="web-centre-card">
                      <div className="web-centre-ref">{refLabel(webCentre)}</div>
                      <p>{webCentreText}</p>
                    </div>
                    {webGroups.length === 0 && <p className="web-narrow-empty">No connections are recorded for this verse.</p>}
                    {webGroups.map((g) => {
                      const open = webOpenGroup === g.id;
                      return (
                        <div key={g.id} className="web-narrow-group">
                          <button type="button" className="web-acc-head" aria-expanded={open}
                            onClick={() => setWebOpenGroup(open ? null : g.id)}>
                            <span className="web-acc-title">{g.badge} · {g.label}</span>
                            <span className="web-acc-count">{g.nodes.length} {open ? "▾" : "▸"}</span>
                          </button>
                          {open && (
                            <>
                              {g.nodes.map((n) => (
                                <button key={refKey(n)} type="button" className="web-narrow-card" style={{ background: g.colour }} onClick={() => travelWeb(n)}>
                                  <span className="web-badge">{g.badge}</span>
                                  <span className="web-node-ref">{refLabel(n)}</span>
                                  <span className="web-snippet">{webTexts[refKey(n)] ?? ""}</span>
                                </button>
                              ))}
                              <button type="button" className="web-acc-close" aria-label={`Close ${g.label}`} onClick={() => setWebOpenGroup(null)}>Close</button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="web-stage" ref={stageRef}>
                    <svg className="web-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      {placedNodes.map((n) => (
                        <line key={n.key} x1={50} y1={50} x2={n.x} y2={n.y} stroke={n.colour} strokeOpacity={0.65} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                      ))}
                    </svg>
                    <div className="web-centre" ref={centreRef}>
                      <div className="web-centre-ref">{refLabel(webCentre)}</div>
                      <p>{webCentreText}</p>
                    </div>
                    {placedNodes.map((n) => (
                      <button key={n.key} type="button"
                        className={`web-node${n.list ? " web-more" : ""}`}
                        style={{ left: `${n.x}%`, top: `${n.y}%`, background: n.list ? undefined : n.colour }}
                        onClick={() => { if (n.target) travelWeb(n.target); else if (n.list) openWebList(n.list); }}>
                        <span className="web-badge">{n.badge}</span>
                        <span className="web-node-ref">{n.label}</span>
                        {n.target && <span className="web-snippet">{webTexts[refKey(n.target)] ?? ""}</span>}
                        {n.list && <span className="web-snippet">Tap to see all</span>}
                      </button>
                    ))}
                    {webGroups.length === 0 && <p className="web-empty">No connections are recorded for this verse.</p>}
                  </div>
                )}
                <div className="web-nav">
                  <button className="web-btn" disabled={webHistory.length === 0} onClick={webBack}>◀ Back</button>
                  <button className="web-btn" disabled={webForward.length === 0} onClick={webFwd}>Forward ▶</button>
                  <button className="web-btn" disabled={webHistory.length === 0} onClick={webToOrigin}>Back to {webOrigin ? refLabel(webOrigin) : "origin"}</button>
                  <button className="web-btn" onClick={() => { goVerse(webCentre.book, webCentre.chapter, webCentre.verse); closeWeb(); }}>Chapter</button>
                </div>
              </>
            ) : (
              <>
                {webListOpenObj && (
                  <div className="web-sticky-bar">
                    <span className="web-sticky-label">{webListOpenObj.badge} · {webListOpenObj.label}</span>
                    <button type="button" className="web-sticky-close" onClick={closeWebListGroup}>Close</button>
                  </div>
                )}
                <div className="web-list">
                  <div className="web-list-head">{webList.label}</div>
                  {webList.groups.map((g) => {
                    // A list holding a single group is that group's own
                    // "+N more" list — the reader tapped to see it, so it
                    // shows open. With several groups, each is a collapsed
                    // accordion row, one open at a time.
                    const open = webList.groups.length === 1 || webListOpen === g.id;
                    return (
                      <div key={g.id}>
                        {webList.groups.length > 1 && (
                          <button type="button" className="web-acc-head" aria-expanded={open}
                            onClick={() => setWebListOpen(open ? null : g.id)}>
                            <span className="web-acc-title">{g.badge} · {g.label}</span>
                            <span className="web-acc-count">{g.nodes.length} {open ? "▾" : "▸"}</span>
                          </button>
                        )}
                        {open && (
                          <>
                            {g.nodes.map((n) => (
                              <WebRow key={refKey(n)} target={n} loadBook={loadBook} nameOf={(c) => books.find((b) => b.code === c)?.name ?? c} onGo={travelWeb} />
                            ))}
                            {webList.groups.length > 1 && (
                              <button type="button" className="web-acc-close" aria-label={`Close ${g.label}`} onClick={() => setWebListOpen(null)}>Close</button>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="web-nav">
                  <button className="web-btn" onClick={() => setWebList(null)}>◀ Back to web</button>
                  <button className="web-btn" disabled={webForward.length === 0} onClick={webFwd}>Forward ▶</button>
                  <button className="web-btn" disabled={webHistory.length === 0} onClick={webToOrigin}>Back to {webOrigin ? refLabel(webOrigin) : "origin"}</button>
                  <button className="web-btn" onClick={() => { goVerse(webCentre.book, webCentre.chapter, webCentre.verse); closeWeb(); }}>Chapter</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {interVerse !== null && interlinear[String(chapter)]?.[String(interVerse)] && (
        <div className="transmission-backdrop" onClick={() => setInterVerse(null)}>
          <div className="transmission interlinear" role="dialog" aria-modal="true" aria-label={`Interlinear ${bookName} ${chapter}:${interVerse}`} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close interlinear" onClick={() => setInterVerse(null)}>×</button>
            <div className="signal-line">▸ Interlinear</div>
            <h3>{bookName} {chapter}:{interVerse}</h3>
            <div className="occ-nav">
              <button className="occ-btn" disabled={interIdx <= 0} onClick={() => { if (interIdx > 0) setInterVerse(interList[interIdx - 1]); }}>◀ Previous</button>
              <button className="occ-btn" disabled={interIdx < 0 || interIdx >= interList.length - 1} onClick={() => { if (interIdx >= 0 && interIdx < interList.length - 1) setInterVerse(interList[interIdx + 1]); }}>Next ▶</button>
            </div>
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
                  <button className="occ-btn" onClick={() => { goVerse(ref[0], ref[1], ref[2]); closeTag(); }}>Chapter</button>
                  <button className="occ-btn" disabled={tagGroup && tagGroup.length > 1 ? tagGroupIndex >= tagGroup.length - 1 : tagIndex >= openTag.refs.length - 1} onClick={() => { if (tagGroup && tagGroup.length > 1) stepTagGroup(1); else setTagIndex(tagIndex + 1); }}>Next ▶</button>
                </div>
                {!tagGroup && openTag.refs.length > 1 && (
                  <div className="occ-guide">
                    {openTag.refs.reduce<{ code: string; refs: { ch: number; v: number; i: number }[] }[]>((groups, [code, ch, v], i) => {
                      const last = groups[groups.length - 1];
                      if (last && last.code === code) last.refs.push({ ch, v, i });
                      else groups.push({ code, refs: [{ ch, v, i }] });
                      return groups;
                    }, []).map((g) => (
                      <div key={g.code} className="occ-book">
                        <div className="occ-book-name">{books.find((b) => b.code === g.code)?.name ?? g.code}</div>
                        <div className="occ-refs">
                          {g.refs.map(({ ch, v, i }) => (
                            <button key={i} className={`occ-ref${i === tagIndex ? " occ-current" : ""}`} onClick={() => setTagIndex(i)}>{ch}:{v}</button>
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
                  <button className="occ-btn" onClick={() => { goVerse(ref[0], ref[1], ref[2]); setOccStrong(null); setInterVerse(null); }}>Chapter</button>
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

    </div>
  );
}
