"use client";

import { createPortal } from "react-dom";
import { createContext, useContext, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { kindLabel, originalLanguage, wordSort, cleanEnglish, cleanOriginal, WORD_NUMBER_NOTE } from "../lib/labels";
import HistoryList, { type HistoryEntry } from "./history";
import Icon from "./icons";
import { catalogueNeighbors, catalogueCardRefs, catalogueRefKey, catalogueRoutesReady, lineageNeighbors, type CatalogueRouteBook, type CatalogueRef } from "../lib/catalogue-routes";

const TYPE_COLOURS: Record<string, string> = { QUOTE: "#f2d492", FULFILMENT: "#b7d7c5", REFERENCE: "#c9cbe8", PERSON: "#e8c9c9", PLACE: "#c9dde8", ALLUSION: "#e8dcc9" };
export interface InterWord { english: string; inflected: string; transliteration: string; strongs: string; root: string; rootTransliteration: string; morphology: string; pos: string; }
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
          {selDef.kjv && <div className="inter-kjv">{`In the King James Bible: ${selDef.kjv}`}</div>}
          <div className="inter-kjv">{`Word no. ${selWord.strongs}`}</div>
        </div>
      )}
    </>
  );
}

export interface VerseRef { book: string; chapter: number; verse: number; }
interface WebGroup { id: string; label: string; icon: string; badge: string; colour: string; nodes: VerseRef[]; }

function revealStudyCard(card: HTMLElement | null | undefined) {
  const list = card?.closest<HTMLElement>(".study-deck-list");
  if (!card) return;
  if (list && getComputedStyle(list).overflowY === "auto") {
    list.scrollTo({top: list.scrollTop + card.getBoundingClientRect().top - list.getBoundingClientRect().top});
  } else card.scrollIntoView({block:"start"});
}
const toTop = (e: React.MouseEvent) => revealStudyCard(e.currentTarget.closest<HTMLElement>(".study-card"));
// The mark that opens word by word: a letter from the verse's own alphabet.
// Aramaic is written in the same letters as Hebrew.
const LOADING = "Loading…";
const NOT_LOADED = "This verse could not be loaded. Check your connection and try again.";

const refKey = (r: VerseRef) => `${r.book}.${r.chapter}.${r.verse}`;


export type BookInfo = { code: string; name: string; chapters: number };
export type TagLike = { icon: string; kind: string; name: string; match?: string; detail: string; key: string };
export type CardSpec =
  | { type: "web" | "interlinear" | "history"; ref: VerseRef }
  | { type: "tag"; origin: VerseRef; tags: TagLike[]; refs: Record<string, CatalogueRef[]> }
  | { type: "occurrence"; strong: string; origin: VerseRef; start: VerseRef };
export type CardInstance = CardSpec & { id: number; anchor: VerseRef };
type CardContext = {
  books: BookInfo[];
  history: Record<string, HistoryEntry[]>;
  strongs: Record<string, StrongEntry>;
  occurrences: Record<string, CatalogueRef[]>;
  entryStrongs: Record<string, string>;
  refLabel: (r: VerseRef) => string;
  goVerse: (r: VerseRef) => void;
  openCard: (spec: CardSpec) => void;
  open3D: (r: VerseRef) => void;
};

const toRef = ([book, chapter, verse]: CatalogueRef): VerseRef => ({ book, chapter, verse });
const toTuple = ({book, chapter, verse}: VerseRef): CatalogueRef => [book, chapter, verse];

// A cache shared by all card instances. Readers and cards may change books
// independently; a response for one reference must never overwrite another.
const resources = new Map<string, Promise<any>>();
function loadResource<T>(url: string): Promise<T | null> {
  if (!resources.has(url)) {
    const pending = fetch(url).then(r => r.ok ? r.json() : Promise.reject(new Error("Unavailable")))
      .catch(() => { resources.delete(url); return null; });
    resources.set(url, pending);
  }
  return resources.get(url)! as Promise<T | null>;
}
function useResource<T>(url: string | null): { data: T | null; loaded: boolean } {
  const [value, setValue] = useState<{ url: string; data: T | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    loadResource<T>(url).then(data => { if (live) setValue({ url, data }); });
    return () => { live = false; };
  }, [url]);
  return { data: url && value?.url === url ? value.data : null, loaded: !url || value?.url === url };
}
type BookData = { chapters: Record<string, {v: number; text: string}[]> };
type InterData = Record<string, Record<string, InterWord[]>>;
function useVerseText(ref: VerseRef | null) {
  const {data, loaded} = useResource<BookData>(ref ? `/data/bsb/${ref.book}.json` : null);
  return ref ? (data?.chapters?.[String(ref.chapter)] ?? []).find(v => v.v === ref.verse)?.text ?? (loaded ? NOT_LOADED : LOADING) : "";
}
function useVerseInter(ref: VerseRef | null): InterWord[] | null {
  const {data} = useResource<InterData>(ref ? `/data/interlinear/${ref.book}.json` : null);
  return ref ? data?.[String(ref.chapter)]?.[String(ref.verse)] ?? null : null;
}
function sameRef(a: VerseRef, b: VerseRef) {
  return refKey(a) === refKey(b);
}

const ReturnToReading = createContext<{back: () => void; next: () => void}>({back: () => {}, next: () => {}});
function StudyFrame({title, className = "", children, tools, onClose, scrollKey}: {
  title: string; className?: string; children: ReactNode; tools?: ReactNode; onClose: () => void; scrollKey?: string;
}) {
  const reading = useContext(ReturnToReading);
  const card = useRef<HTMLElement>(null);
  const previousKey = useRef(scrollKey);
  useEffect(() => {
    if (previousKey.current !== scrollKey) revealStudyCard(card.current);
    previousKey.current = scrollKey;
  }, [scrollKey]);
  return (
    <article ref={card} className={`study-card ${className}`} role="dialog" aria-label={title} aria-modal="false">
      <header className="study-card-head">
        <strong className="study-card-title">{title}</strong>
        <div className="study-card-actions">
          <button type="button" className="study-reading" onClick={reading.back}>Back to reading</button>
          <button type="button" className="study-continue" onClick={reading.next}>Continue reading</button>
          <button type="button" className="study-close" aria-label="Close" onClick={onClose}>Close</button>
        </div>
      </header>
      <div className="study-card-content">
        <div className="study-card-scroll">{children}{tools && <footer className="study-card-footer">{tools}</footer>}</div>
      </div>
    </article>
  );
}

// Word-by-word stepping remains local to the card's original chapter, even
// if the chapter picker changes underneath it.
function WordCard({spec, ctx, onClose}: {spec: Extract<CardSpec,{type:"web"|"interlinear"|"history"}>; ctx: CardContext; onClose: () => void}) {
  const [ref, setRef] = useState(spec.ref);
  const {data: interData, loaded} = useResource<InterData>(`/data/interlinear/${ref.book}.json`);
  const {data: book} = useResource<BookData>(`/data/bsb/${ref.book}.json`);
  const inter = interData?.[String(ref.chapter)]?.[String(ref.verse)];
  const interList = (book?.chapters?.[String(ref.chapter)] ?? []).map(v => v.v).filter(v => interData?.[String(ref.chapter)]?.[String(v)]);
  const interIdx = interList.indexOf(ref.verse);
  return (
    <StudyFrame title={`Word by word, ${ctx.refLabel(ref)}`} className="transmission interlinear" onClose={onClose}>
      <div className="signal-line">Word by word · {originalLanguage(ctx.books.findIndex(b => b.code === ref.book), ref.book, ref.chapter, ref.verse)}</div>
      <h3>{ctx.refLabel(ref)}</h3>
      <div className="occ-nav">
        <button className="occ-btn" disabled={interIdx <= 0} onClick={() => { if (interIdx > 0) setRef({...ref, verse: interList[interIdx - 1]}); }}><Icon name="prev" /> Previous verse</button>
        <button className="occ-btn" disabled={interIdx < 0 || interIdx >= interList.length - 1} onClick={() => { if (interIdx >= 0 && interIdx < interList.length - 1) setRef({...ref, verse: interList[interIdx + 1]}); }}>Next verse <Icon name="next" /></button>
      </div>
      <p className="plain-note">Word by word, in older English wording. The words can differ from the verse you were reading.</p>
      {!inter && <p className="plain-note">{loaded ? NOT_LOADED : LOADING}</p>}
      {inter && <>
        <p className="t-text">{inter.map(w => cleanEnglish(w.english)).join(" ")}</p>
        <p className="plain-note">{WORD_NUMBER_NOTE}</p>
        <div className="inter-stack">
          {inter.map((w, i) => (
            <div key={i} className="inter-card">
              <div className="inter-card-top">
                <span className="inter-english">{cleanEnglish(w.english)}</span>
                <span className="inter-original" dir="auto">{cleanOriginal(w.inflected)}</span>
              </div>
              <div className="inter-card-lines">
                {w.transliteration && <span><em>{w.transliteration}</em></span>}
                {w.root && <span className="inter-dictionary">{"Dictionary form: "}<bdi dir="auto">{w.root}</bdi>{w.rootTransliteration ? ` (${w.rootTransliteration})` : ""}</span>}
                {wordSort(w.pos, w.morphology) && <span>{wordSort(w.pos, w.morphology)}</span>}
              </div>
              {w.strongs && ctx.strongs[w.strongs] && (
                <div className="inter-definition">
                  <StrongMeaning entry={ctx.strongs[w.strongs]} />
                  {ctx.strongs[w.strongs].kjv && <div className="inter-kjv">{`In the King James Bible: ${ctx.strongs[w.strongs].kjv}`}</div>}
                  <div className="inter-kjv">{`Word no. ${w.strongs} · `}<button className="strong-link" onClick={() => ctx.openCard({type:"occurrence", strong:w.strongs, origin:ref, start:ref})}>Every verse with this word ({(ctx.occurrences[w.strongs] ?? []).length})</button></div>
                </div>
              )}
            </div>
          ))}
        </div>
      </>}
    </StudyFrame>
  );
}

function HistoryCard({spec, ctx, onClose}: {spec: Extract<CardSpec,{type:"web"|"interlinear"|"history"}>; ctx: CardContext; onClose: () => void}) {
  const ref = spec.ref;
  const text = useVerseText(ref);
  return (
    <StudyFrame title={`History for ${ctx.refLabel(ref)}`} className="transmission" onClose={onClose}>
      <div className="signal-line">HISTORY</div>
      <div className="occ-ref-line">{ctx.refLabel(ref)}</div>
      <p className="t-text occ-verse">{text}</p>
      <HistoryList entries={ctx.history[refKey(ref)] ?? []} here={refKey(ref)} refLabel={ctx.refLabel} onGo={ctx.goVerse} />
      <div className="occ-nav">
        <button className="occ-btn" onClick={() => ctx.goVerse(ref)}>{`Back to ${ctx.refLabel(ref)}`}</button>
      </div>
    </StudyFrame>
  );
}

function RefGuide({refs, index, setIndex, books}: {refs: CatalogueRef[]; index: number; setIndex: (i: number) => void; books: BookInfo[]}) {
  return (
    <div className="occ-guide">
      {refs.reduce<{code: string; refs: {ch: number; v: number; i: number}[] }[]>((groups, [code, ch, v], i) => {
        const last = groups[groups.length - 1];
        if (last && last.code === code) last.refs.push({ch, v, i});
        else groups.push({code, refs: [{ch, v, i}]});
        return groups;
      }, []).map(g => (
        <div key={g.code} className="occ-book">
          <div className="occ-book-name">{books.find(b => b.code === g.code)?.name ?? g.code}</div>
          <div className="occ-refs">
            {g.refs.map(({ch, v, i}) => (
              <button key={i} className={`occ-ref${i === index ? " occ-current" : ""}`} onClick={e => { setIndex(i); toTop(e); }}>{ch}:{v}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function TagCard({spec, ctx, onClose}: {spec: Extract<CardSpec,{type:"tag"}>; ctx: CardContext; onClose: () => void}) {
  const [groupIdx, setGroupIdx] = useState(0);
  const [current, setCurrent] = useState<CatalogueRef>(toTuple(spec.origin));
  const tag = spec.tags[groupIdx];
  const ref = toRef(current);
  const tagText = useVerseText(ref);
  const tagInter = useVerseInter(ref);
  const {data: cardRoutes} = useResource<CatalogueRouteBook>(`/data/catalogue-routes/${ref.book}.json`);
  const cardRouteBook = cardRoutes ?? {};
  const {data: masterRefs} = useResource<Record<string, CatalogueRef[]>>(`/data/tag-refs/${spec.origin.book}.json`);
  const refs = catalogueCardRefs(cardRouteBook, tag.key, current, masterRefs?.[tag.key] ?? spec.refs[tag.key] ?? [toTuple(spec.origin)]);
  const tagIndex = refs.findIndex(r => catalogueRefKey(r) === catalogueRefKey(current));
  const setTagIndex = (i: number) => { if (refs[i]) setCurrent(refs[i]); };
  const group = spec.tags.length > 1;
  const stepGroup = (dir: number) => {
    const next = groupIdx + dir;
    if (next < 0 || next >= spec.tags.length) return;
    setGroupIdx(next);
    setCurrent(toTuple(spec.origin));
  };
  const s = tag.kind === "Names of God" && tag.detail.includes("Every verse with this word") ? normStrong(ctx.entryStrongs[`${tag.kind}:${tag.name}`] ?? "") : "";
  const list = s ? ctx.occurrences[s] ?? [] : [];
  return (
    <StudyFrame title={tag.name} className="transmission" onClose={onClose}>
      <div className="signal-line"><Icon name={tag.kind} /> {kindLabel(tag.kind, tag.detail).toUpperCase()}</div>
      {group && <p className="plain-note">This word has {spec.tags.length} cards. Card {groupIdx + 1}.</p>}
      <p className="t-text"><strong>{tag.name}</strong>{tag.detail && <span className="card-note">{tag.detail}</span>}</p>
      {!catalogueRoutesReady(cardRouteBook) && <p className="plain-note">Related verses are unavailable until the connection data loads.</p>}
      {list.length > 0 && <button className="occ-btn" onClick={() => ctx.openCard({type:"occurrence", strong:s, origin:spec.origin, start:ref})}>Every verse with this word ({list.length})</button>}
      <div className="occ-ref-line">{ctx.refLabel(ref)}{refs.length > 1 ? ` · verse ${tagIndex + 1} of ${refs.length}` : ""}</div>
      <p className="t-text occ-verse">{tagText}</p>
      {tagInter && (tag.kind === "Definitions" || tag.kind === "Names of God") && (
        <InterlinearStrip defs={ctx.strongs} words={tagInter} isHit={(w, i) => {
          const word = ctx.entryStrongs[`${tag.kind}:${tag.name}`];
          if (word) return !!w.strongs && normStrong(w.strongs) === normStrong(word);
          if (!tag.match) return false;
          const m = tag.match.toLowerCase();
          const hit = (x: InterWord) => m.includes(" ")
            ? x.english.toLowerCase().includes(m)
            : x.english.toLowerCase().split(/[^a-z'’-]+/).includes(m);
          return i === tagInter.findIndex(hit);
        }} />
      )}
      <div className="occ-nav">
        <button className="occ-btn" disabled={group ? groupIdx === 0 : tagIndex <= 0} onClick={() => group ? stepGroup(-1) : setTagIndex(tagIndex - 1)}><Icon name="prev" /> Previous</button>
        {!sameRef(ref, spec.origin) && <button className="occ-btn" onClick={() => ctx.goVerse(spec.origin)}>{`Back to ${ctx.refLabel(spec.origin)}`}</button>}
        <button className="occ-btn" onClick={() => ctx.goVerse(ref)}>Read this chapter</button>
        <button className="occ-btn" disabled={group ? groupIdx >= spec.tags.length - 1 : tagIndex < 0 || tagIndex >= refs.length - 1} onClick={() => group ? stepGroup(1) : setTagIndex(tagIndex + 1)}>Next <Icon name="next" /></button>
      </div>
      {!group && refs.length > 1 && <RefGuide refs={refs} index={tagIndex} setIndex={setTagIndex} books={ctx.books} />}
    </StudyFrame>
  );
}

function OccurrenceCard({spec, ctx, onClose}: {spec: Extract<CardSpec,{type:"occurrence"}>; ctx: CardContext; onClose: () => void}) {
  const list = ctx.occurrences[spec.strong] ?? [];
  // The chosen ref (rather than a global list index) is stable if data loads
  // after the card opens or other cards step to a different occurrence.
  const [current, setCurrent] = useState<VerseRef>(spec.start);
  const found = list.findIndex(r => sameRef(toRef(r), current));
  const index = found < 0 ? 0 : found;
  const ref = list[index] ? toRef(list[index]) : null;
  const occText = useVerseText(ref);
  const occInter = useVerseInter(ref);
  const setOccIndex = (i: number) => { if (list[i]) setCurrent(toRef(list[i])); };
  const entry = ctx.strongs[spec.strong];
  return (
    <StudyFrame title="Every verse with this word" className="transmission interlinear tv" onClose={onClose}>
      <div className="signal-line">Every verse with this word</div>
      <h3>{entry?.lemma ? <><span dir="auto">{entry.lemma}</span>{entry.translit ? ` (${entry.translit})` : ""} · </> : null}{list.length} verses</h3>
      <p className="plain-note">{`Word no. ${spec.strong}. ${WORD_NUMBER_NOTE}`}</p>
      {entry?.definition && <p className="t-text"><StrongMeaning entry={entry} /></p>}
      {ref && <>
        <div className="occ-channel">
          <div className="occ-ref-line">{ctx.refLabel(ref)} · verse {index + 1} of {list.length}</div>
          <p className="t-text occ-verse">{occText}</p>
          {occInter && <InterlinearStrip defs={ctx.strongs} words={occInter} isHit={w => !!w.strongs && normStrong(w.strongs) === normStrong(spec.strong)} />}
          <div className="occ-nav">
            <button className="occ-btn" disabled={index === 0} onClick={() => setOccIndex(index - 1)}><Icon name="prev" /> Previous</button>
            {!sameRef(ref, spec.origin) && <button className="occ-btn" onClick={() => ctx.goVerse(spec.origin)}>{`Back to ${ctx.refLabel(spec.origin)}`}</button>}
            <button className="occ-btn" onClick={() => ctx.goVerse(ref)}>Read this chapter</button>
            <button className="occ-btn" disabled={index >= list.length - 1} onClick={() => setOccIndex(index + 1)}>Next <Icon name="next" /></button>
          </div>
          <RefGuide refs={list} index={index} setIndex={setOccIndex} books={ctx.books} />
        </div>
      </>}
    </StudyFrame>
  );
}

function WebCard({spec, ctx, onClose}: {spec: Extract<CardSpec,{type:"web"|"interlinear"|"history"}>; ctx: CardContext; onClose: () => void}) {
  const [webCentre, setWebCentre] = useState<VerseRef>(spec.ref);
  const [webTrail, setWebTrail] = useState<VerseRef[]>([spec.ref]);
  const [webTrailIdx, setWebTrailIdx] = useState(0);
  const [webGroups, setWebGroups] = useState<WebGroup[]>([]);
  const [webBackGroups, setWebBackGroups] = useState<WebGroup[]>([]);
  const [webCentreText, setWebCentreText] = useState("");
  const [webLoaded, setWebLoaded] = useState(false);
  const [webRoutesAvailable, setWebRoutesAvailable] = useState(false);
  const [webTexts, setWebTexts] = useState<Record<string, string>>({});
  const bookCache = useRef<Record<string, BookData>>({});
  const loadBook = useCallback((code: string): Promise<BookData | null> => {
    if (bookCache.current[code]) return Promise.resolve(bookCache.current[code]);
    return loadResource<BookData>(`/data/bsb/${code}.json`).then(d => {
      if (d) bookCache.current[code] = d;
      return d;
    });
  }, []);
  const loadFile = (url: string): Promise<any> => loadResource(url).then(d => d ?? {});
  const travelWeb = (r: VerseRef) => {
    if (sameRef(r, webCentre)) return;
    const next = [...webTrail.slice(0, webTrailIdx + 1), r];
    setWebTrail(next); setWebTrailIdx(next.length - 1); setWebCentre(r);
  };
  const webGoTo = (i: number) => {
    const target = webTrail[i]; if (!target || i === webTrailIdx) return;
    setWebTrailIdx(i); setWebCentre(target);
  };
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
      loadFile(`/data/quotations/${book}.json`),
      loadFile(`/data/tags/${book}.json`),
      loadFile(`/data/tag-refs/${book}.json`),
      loadFile(`/data/catalogue-routes/${book}.json`),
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

  const renderWebGroup = (g: WebGroup) => (
    <div key={g.id} className="web-note-group">
      <div className="web-group-head">
        <span className="web-group-title"><Icon name={g.icon} /> {g.label}</span>
        <span className="web-group-count">{g.nodes.length} {g.nodes.length === 1 ? "verse" : "verses"}</span>
      </div>
      {g.nodes.map((n) => (
        <button key={refKey(n)} type="button" className="web-card" style={{ background: g.colour }} onClick={() => travelWeb(n)}>
          <span className="web-badge"><Icon name={g.icon} /> {g.badge}</span>
          <span className="web-node-ref">{ctx.refLabel(n)}</span>
          <span className="web-snippet">{webTexts[refKey(n)] ?? LOADING}</span>
        </button>
      ))}
    </div>
  );


  const tools = (
    <div className="web-nav">
      <button className="web-btn" onClick={() => ctx.goVerse(webCentre)}>Read this chapter</button>
      <button className="web-btn" onClick={() => ctx.open3D(webCentre)}>Open in 3D</button>
    </div>
  );
  return (
    <StudyFrame title={`Connections for ${ctx.refLabel(webCentre)}`} className="map-modal web-modal" tools={tools} onClose={onClose} scrollKey={refKey(webCentre)}>
      {webTrail.length > 1 && <div className="web-trail" aria-label="Verses visited">
        <span>Verses visited:</span>{webTrail.map((r, i) => (
          <span key={`${refKey(r)}-${i}`} className="web-trail-step">
            {i > 0 && <span className="web-trail-sep" aria-hidden="true"><Icon name="to" /></span>}
            <button type="button" className="web-trail-chip" aria-current={i === webTrailIdx ? "true" : undefined}
              onClick={() => webGoTo(i)}>{ctx.refLabel(r)}</button>
          </span>
        ))}
      </div>}
      <div className="web-note" key={refKey(webCentre)}>
        <div className="web-centre-card">
          <div className="web-centre-ref">{ctx.refLabel(webCentre)}</div>
          <p>{webCentreText}</p>
        </div>
        {!webLoaded && <p className="web-note-empty">Loading connections…</p>}
        {webLoaded && !webRoutesAvailable && <p className="web-note-empty">Catalogue connections could not be loaded. Close and reopen this card after checking your connection.</p>}
        {webLoaded && webRoutesAvailable && webGroups.length === 0 && webBackGroups.length === 0 && !ctx.history[refKey(webCentre)] && <p className="web-note-empty">No connections are recorded for this verse.</p>}
        {ctx.history[refKey(webCentre)] && (
          <div className="web-note-group">
            <div className="web-group-head"><span className="web-group-title">History</span></div>
            <div className="web-history">
              <HistoryList entries={ctx.history[refKey(webCentre)]} here={refKey(webCentre)} refLabel={ctx.refLabel} onGo={ctx.goVerse} />
            </div>
          </div>
        )}
        {webGroups.map(renderWebGroup)}
        {webBackGroups.length > 0 && (
          <div className="web-backlinks">{webBackGroups.map(renderWebGroup)}</div>
        )}
      </div>
    </StudyFrame>
  );
}

export default function StudyCardDeck({cards, books, history, goVerse, openCard, closeCard, open3D, returnToReading, continueReading, readingBook, readingChapter, chapterReady}: {
  cards: CardInstance[]; books: BookInfo[]; history: Record<string, HistoryEntry[]>;
  goVerse: (r: VerseRef) => void; openCard: (spec: CardSpec, anchor?: VerseRef) => void;
  closeCard: (id: number) => void; open3D: (r: VerseRef) => void; returnToReading: (anchor: VerseRef) => void;
  continueReading: (anchor: VerseRef) => void; readingBook: string; readingChapter: number; chapterReady: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  // A stable portal host belongs to a card instance, not to a chapter or
  // viewport. Move only its host between the verse's inline slot and the
  // archive/desktop column; the React card and its local state never remount.
  const hosts = useRef(new Map<number, HTMLDivElement>());
  for (const spec of cards) {
    if (!hosts.current.has(spec.id)) {
      const host = document.createElement("div");
      host.className = "study-card-host";
      host.dataset.cardId = String(spec.id);
      hosts.current.set(spec.id, host);
    }
  }
  const latest = cards[cards.length - 1]?.id;
  const lastAdded = useRef<number | undefined>(undefined);
  const reveal = (index: number) => revealStudyCard(hosts.current.get(cards[index]?.id)?.firstElementChild as HTMLElement | undefined);
  useLayoutEffect(() => {
    const media = window.matchMedia("(max-width: 979px)");
    const relocate = () => {
      const archive = listRef.current;
      for (const [id, host] of hosts.current) {
        if (!cards.some(c => c.id === id)) { host.remove(); hosts.current.delete(id); }
      }
      if (!archive) return;
      for (const spec of cards) {
        const host = hosts.current.get(spec.id);
        if (!host) continue;
        const ref = spec.anchor;
        const inline = media.matches && ref.book === readingBook && ref.chapter === readingChapter
          ? document.getElementById(`study-inline-${ref.book}-${ref.chapter}-${ref.verse}`) : null;
        const target = inline ?? archive;
        // A new card from the same verse belongs immediately under that verse,
        // not after a possibly enormous earlier card. Old cards stay mounted
        // below it. In the archive/desktop column keep the existing order.
        if (host.parentElement !== target) {
          if (inline) target.insertBefore(host, target.firstChild);
          else target.appendChild(host);
        }
      }
    };
    relocate();
    if (media.addEventListener) media.addEventListener("change", relocate);
    else media.addListener(relocate);
    return () => { if (media.removeEventListener) media.removeEventListener("change", relocate); else media.removeListener(relocate); };
  }, [cards, readingBook, readingChapter, chapterReady]);
  useEffect(() => {
    if (latest === undefined || latest === lastAdded.current) return;
    if (lastAdded.current === undefined || latest > lastAdded.current) {
      const frame = requestAnimationFrame(() => {
        const card = hosts.current.get(latest)?.firstElementChild as HTMLElement | undefined;
        if (card?.closest(".study-inline-slot")) {
          // Opening at the source verse never jumps to a distant chapter end.
          // Reveal only the adjacent header if it is below the screen.
          card.querySelector(".study-card-head")?.scrollIntoView({block:"nearest"});
        } else revealStudyCard(card);
      });
      lastAdded.current = latest;
      return () => cancelAnimationFrame(frame);
    }
    lastAdded.current = latest;
  }, [latest, cards.length]);
  const {data: strongs} = useResource<Record<string, StrongEntry>>(cards.length ? "/data/strongs.json" : null);
  const {data: occH} = useResource<Record<string, CatalogueRef[]>>(cards.length ? "/data/strongs-occurrences-H.json" : null);
  const {data: occG} = useResource<Record<string, CatalogueRef[]>>(cards.length ? "/data/strongs-occurrences-G.json" : null);
  const {data: defEntries} = useResource<{definitions: {term: string; strongs?: string}[]}>(cards.length ? "/data/catalogues/definitions.json" : null);
  const {data: nameEntries} = useResource<{names: {name: string; strongs?: string}[]}>(cards.length ? "/data/catalogues/names_of_god.json" : null);
  const entryStrongs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const e of defEntries?.definitions ?? []) if (e.term && e.strongs) map[`Definitions:${e.term}`] = e.strongs;
    for (const e of nameEntries?.names ?? []) if (e.name && e.strongs) map[`Names of God:${e.name}`] = e.strongs;
    return map;
  }, [defEntries, nameEntries]);
  const occurrences = useMemo(() => ({...(occH ?? {}), ...(occG ?? {})}), [occH, occG]);
  // All open cards keep component identity and state as their hosts move.
  // Only an explicit Close action removes an instance.
  if (cards.length === 0) return null;
  const ctx: CardContext = {
    books, history, strongs: strongs ?? {}, occurrences, entryStrongs,
    refLabel: r => `${books.find(b => b.code === r.book)?.name ?? r.book} ${r.chapter}:${r.verse}`,
    goVerse, openCard, open3D,
  };
  const label = (spec: CardInstance) => spec.type === "tag"
    ? `${spec.tags[0]?.name ?? "Marked word"} – ${ctx.refLabel(spec.origin)}`
    : spec.type === "occurrence" ? `Every verse with ${ctx.strongs[spec.strong]?.translit ?? spec.strong}`
    : `${spec.type === "interlinear" ? "Original words" : spec.type === "web" ? "Connections" : "History"} – ${ctx.refLabel(spec.ref)}`;
  return (
    <>
    <aside className="study-deck" id="study-cards" aria-label="Open study cards" data-multiple={cards.length > 1 ? "true" : "false"}>
      <div className="study-deck-head">
        <span>Study cards ({cards.length})</span>
        <select aria-label="Go to open card" className="study-card-picker" value="" onChange={e => {if(e.target.value !== "") reveal(Number(e.target.value));}}>
          <option value="">Go to card</option>
          {cards.map((spec,i) => <option key={spec.id} value={i}>{label(spec)}</option>)}
        </select>
      </div>
      <div className="study-deck-list" ref={listRef} />
    </aside>
    {cards.map(spec => {
      const onClose = () => closeCard(spec.id);
      const cardCtx = {...ctx, openCard: (nested: CardSpec) => openCard(nested, spec.anchor)};
      const child = spec.type === "web" ? <WebCard spec={spec} ctx={cardCtx} onClose={onClose} />
        : spec.type === "interlinear" ? <WordCard spec={spec} ctx={cardCtx} onClose={onClose} />
        : spec.type === "history" ? <HistoryCard spec={spec} ctx={cardCtx} onClose={onClose} />
        : spec.type === "tag" ? <TagCard spec={spec} ctx={cardCtx} onClose={onClose} />
        : spec.type === "occurrence" ? <OccurrenceCard spec={spec} ctx={cardCtx} onClose={onClose} />
        : null;
      return createPortal(<ReturnToReading.Provider value={{back: () => returnToReading(spec.anchor), next: () => continueReading(spec.anchor)}}>{child}</ReturnToReading.Provider>, hosts.current.get(spec.id)!, String(spec.id));
    })}
    </>
  );
}
