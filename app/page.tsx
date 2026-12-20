"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The Connections Web is a Zettelkasten note view (Daniel's decision,
// 2026-12-19): every verse is a note. The view shows the note (reference
// and full text), the trail of notes visited to reach it, its links
// onward, and — where the quotation data carries direction — the notes
// that link to it ("Linked from"). Static — no animation, no physics —
// so it stays light and steady on a small tablet.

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
      <div className="inter-strip" aria-label="Word by word">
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

const refKey = (r: VerseRef) => `${r.book}.${r.chapter}.${r.verse}`;

export default function Home() {
  const [links, setLinks] = useState<ChapterLink[]>([]);
  const [books, setBooks] = useState<{ code: string; name: string; chapters: number }[]>([]);
  const [bookCode, setBookCode] = useState("GEN");
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState<{ v: number; text: string }[]>([]);
  // Whether the current chapter's text is loading, loaded, or failed. While
  // it loads or after it fails the reader shows a plain status line, never
  // placeholder scripture under the chapter heading.
  const [verseState, setVerseState] = useState<"loading" | "ok" | "error">("loading");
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
  // Way back: the first jump away from the reading position (a "Chapter"
  // button on a card or in the connections view) remembers where the reader
  // was; a bar at the top of the reader takes them back there, scroll
  // position included. Further jumps keep the original starting point.
  const [returnTo, setReturnTo] = useState<{ code: string; ch: number; y: number } | null>(null);
  const pendingReturn = useRef<{ code: string; ch: number; y: number } | null>(null);
  const goBack = () => {
    if (!returnTo) return;
    const r = returnTo;
    setReturnTo(null);
    if (r.code === bookCode && r.ch === chapter) { window.scrollTo({ top: r.y }); return; }
    pendingReturn.current = r;
    setBookCode(r.code);
    setChapter(r.ch);
  };
  const goVerse = (code: string, ch: number, v: number) => {
    if (!returnTo) setReturnTo({ code: bookCode, ch: chapter, y: window.scrollY });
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
  const [tags, setTags] = useState<Record<string, { verse: number; icon: string; kind: string; name: string; match?: string; detail: string; key: string; strongs?: string }[]>>({});
  const [tagRefs, setTagRefs] = useState<Record<string, [string, number, number][]>>({});
  const [openTag, setOpenTag] = useState<{ icon: string; kind: string; name: string; match?: string; detail: string; strongs?: string; refs: [string, number, number][] } | null>(null);
  const [tagIndex, setTagIndex] = useState(0);
  const [tagOrigin, setTagOrigin] = useState("");
  const [tagText, setTagText] = useState("");
  type TagLike = { icon: string; kind: string; name: string; match?: string; detail: string; key: string; strongs?: string };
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
    setVerseState("loading");
    fetch(`/data/bsb/${bookCode}.json`).then((r) => r.json()).then((d) => {
      setBookName(d.name);
      setChapterCount(Object.keys(d.chapters).length);
      const list = d.chapters[String(chapter)] ?? [];
      setVerses(list);
      setVerseState(list.length > 0 ? "ok" : "error");
      const pr = pendingReturn.current;
      if (pr && pr.code === bookCode && pr.ch === chapter) { pendingReturn.current = null; window.setTimeout(() => window.scrollTo({ top: pr.y }), 50); }
    }).catch(() => { setVerses([]); setVerseState("error"); });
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
  // ——— Connections Web: the Zettelkasten note view ———
  // A static, per-verse note view at every width. The note is the verse
  // (reference and full text); below it, the trail of verses visited
  // since the web opened, then the verse's links onward listed openly
  // under group headings, then — where the quotation data carries
  // direction — a "Linked from" section of backlinks. No animation, no physics. Only the per-book
  // data files the app already loads are used (quotations, tags,
  // tag-refs, bsb); nothing is fetched for the whole Bible at once.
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
  const [webTexts, setWebTexts] = useState<Record<string, string>>({});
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
  useEffect(() => {
    if (!webCentre) { setWebGroups([]); setWebBackGroups([]); setWebCentreText(""); setWebTexts({}); return; }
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
        const m = linkByType.get(type);
        if (m && m.size > 0) groups.push({ id: `q-${type}`, label: "This verse quotes", badge: "Quote", colour: TYPE_COLOURS[type] ?? "#e9dfc8", nodes: [...m.values()] });
        const b = backByType.get(type);
        if (b && b.size > 0) backGroups.push({ id: `b-${type}`, label: "Quoted here", badge: "Quote", colour: TYPE_COLOURS[type] ?? "#e9dfc8", nodes: [...b.values()] });
      }
      // Catalogue entries pinned at this verse: Parallels first, then the
      // rest. A group's verses are the other verses carrying the same entry.
      const here = ((bookTags?.[String(chapter)] ?? []) as { verse: number; icon: string; kind: string; name: string; key: string }[]).filter((t) => t.verse === verse);
      const sameEvent = (k: string) => k === "Parallels" || k === "Same words";
      const ordered = [...here.filter((t) => sameEvent(t.kind)), ...here.filter((t) => !sameEvent(t.kind))];
      const seenKeys = new Set<string>();
      for (const t of ordered) {
        if (seenKeys.has(t.key)) continue;
        seenKeys.add(t.key);
        const siblings = [...new Map(((refs?.[t.key] ?? []) as [string, number, number][])
          .map(([b, c, v]) => ({ book: b, chapter: c, verse: v } as VerseRef))
          .filter((r) => refKey(r) !== refKey(webCentre))
          .map((r) => [refKey(r), r] as [string, VerseRef])).values()];
        if (siblings.length === 0) continue;
        groups.push({ id: `t-${t.key}`, label: sameEvent(t.kind) ? t.name : `${t.kind}: ${t.name}`, badge: `${t.icon} ${t.kind === "Parallels" ? "Same event" : t.kind}`, colour: sameEvent(t.kind) ? "#c9dde8" : "#e9dfc8", nodes: siblings });
      }
      setWebGroups(groups);
      setWebBackGroups(backGroups);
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
  }, [webGroups, webBackGroups, webCentre, loadBook]);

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

  // One group of the note's links, presented openly as a Zettelkasten
  // note presents them: the group heading, then every verse card beneath
  // it in full — no collapsed rows, no caps, nothing truncated. Tapping
  // a card travels the web to that verse and appends it to the trail.
  const renderWebGroup = (g: WebGroup) => (
    <div key={g.id} className="web-note-group">
      <div className="web-group-head">
        <span className="web-group-title">{g.label}</span>
        <span className="web-group-count">{g.nodes.length}</span>
      </div>
      {g.nodes.map((n) => (
        <button key={refKey(n)} type="button" className="web-card" style={{ background: g.colour }} onClick={() => travelWeb(n)}>
          <span className="web-badge">{g.badge}</span>
          <span className="web-node-ref">{refLabel(n)}</span>
          <span className="web-snippet">{webTexts[refKey(n)] ?? ""}</span>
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
          {returnTo && (
            <div className="return-bar">
              <button type="button" className="nav-btn" onClick={goBack}>◀ Back to {books.find((b) => b.code === returnTo.code)?.name ?? returnTo.code} {returnTo.ch}, where you were reading</button>
            </div>
          )}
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
                    <button className="verse-link aleph" title={`Word by word: ${bookName} ${chapter}:${verse.v}`}
                      aria-label={`Word by word for verse ${verse.v}`}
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
            {verses.length === 0 && (
              <p className="text">{verseState === "error" ? "This chapter could not be loaded. Check your connection and try again." : "Loading…"}</p>
            )}
          </div>
          {verses.length > 0 && (
            <div className="chapter-foot">
              <button type="button" className="nav-btn" disabled={!prevChap} onClick={() => goChapter(prevChap)}>◀ Previous chapter</button>
              <button type="button" className="nav-btn" disabled={!nextChap} onClick={() => goChapter(nextChap)}>Next chapter ▶</button>
            </div>
          )}
          <div className="sources">
            <p>Bible text: Berean Standard Bible (public domain).</p>
            <p>Word meanings: Strong's Concordance (1890). Word by word: King James wording with Strong's numbers; the earlier build did not record where this data came from.</p>
            <p>Same event: A. T. Robertson, A Harmony of the Gospels (1922). Same words: passages written word for word in two places.</p>
            <p>Quotes: New Testament verses that quote the Old Testament, kept only where the shared words can be seen.</p>
            <p>Names, places, kings, people and measures are marked where the name itself stands in the Berean Standard Bible text. Modern sizes for measures are approximate.</p>
          </div>
        </section>

      </main>

      {webCentre && (
        <div className="map-backdrop" onClick={closeWeb}>
          <div className="map-modal web-modal" role="dialog" aria-modal="true" aria-label="Connections web" onClick={(e) => e.stopPropagation()}>
            <div className="map-head">
              <span>{refLabel(webCentre)} · connections</span>
              <button className="map-close" onClick={closeWeb}>Close</button>
            </div>
            <div className="web-trail" aria-label="Trail">
              {webTrail.map((r, i) => (
                <span key={`${refKey(r)}-${i}`} className="web-trail-step">
                  {i > 0 && <span className="web-trail-sep" aria-hidden="true">→</span>}
                  <button type="button" className="web-trail-chip" aria-current={i === webTrailIdx ? "true" : undefined}
                    onClick={() => webGoTo(i)}>{refLabel(r)}</button>
                </span>
              ))}
            </div>
            <div className="web-note">
              <div className="web-centre-card">
                <div className="web-centre-ref">{refLabel(webCentre)}</div>
                <p>{webCentreText}</p>
              </div>
              {webGroups.length === 0 && webBackGroups.length === 0 && <p className="web-note-empty">No connections are recorded for this verse.</p>}
              {webGroups.map(renderWebGroup)}
              {webBackGroups.length > 0 && (
                <div className="web-backlinks">
                  <div className="web-section-head">Verses that quote this one</div>
                  {webBackGroups.map(renderWebGroup)}
                </div>
              )}
            </div>
            <div className="web-nav">
              <button className="web-btn" disabled={webTrailIdx === 0} onClick={webBack}>◀ Back</button>
              <button className="web-btn" disabled={webTrailIdx >= webTrail.length - 1} onClick={webFwd}>Forward ▶</button>
              <button className="web-btn" disabled={webTrailIdx === 0} onClick={webToOrigin}>Back to {webOrigin ? refLabel(webOrigin) : "origin"}</button>
              <button className="web-btn" onClick={() => { goVerse(webCentre.book, webCentre.chapter, webCentre.verse); closeWeb(); }}>Chapter</button>
            </div>
          </div>
        </div>
      )}

      {interVerse !== null && interlinear[String(chapter)]?.[String(interVerse)] && (
        <div className="transmission-backdrop" onClick={() => setInterVerse(null)}>
          <div className="transmission interlinear" role="dialog" aria-modal="true" aria-label={`Word by word ${bookName} ${chapter}:${interVerse}`} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label="Close word by word" onClick={() => setInterVerse(null)}>×</button>
            <div className="signal-line">▸ Word by word (King James wording)</div>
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
                {tagInter && (openTag.kind === "Original word" || openTag.kind === "Names of God") && (
                  <InterlinearStrip defs={strongs} words={tagInter} isHit={(w, i) => {
                    const s = openTag.strongs;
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
            <div className="signal-line">▸ Every verse with this word · Strong's {occStrong}</div>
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
