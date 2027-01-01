// What sources outside the Bible record beside a verse. Each record is one
// sentence saying what that source says, with where to find it. Nothing here
// says what a verse means.
export interface HistoryEntry {
  id: string;
  group: "found" | "writer" | "origin";
  title: string;
  verses: [string, number, number][];
  // What the Bible text itself says or leaves unsaid at this point.
  bible?: string;
  records: { text: string; ref: string; source?: { text: string; edition: string } }[];
  // A find goes in only with all four: where it is now, who found it, when,
  // and where that is published.
  find?: { held: string; by: string; when: string; published: string };
  sources?: string[];
}
interface VerseRef { book: string; chapter: number; verse: number; }

const GROUPS: Record<HistoryEntry["group"], string> = {
  found: "Something found",
  writer: "An early writer",
  origin: "Where an idea began",
};

export default function HistoryList({ entries, here, refLabel, onGo }: { entries: HistoryEntry[]; here: string; refLabel: (r: VerseRef) => string; onGo: (r: VerseRef) => void }) {
  return (
    <>
      {entries.map((e) => {
        const others = e.verses.map(([book, chapter, verse]) => ({ book, chapter, verse })).filter((r) => `${r.book}.${r.chapter}.${r.verse}` !== here);
        return (
          <section key={e.id} className="hist-entry">
            <div className="hist-kind">{GROUPS[e.group]}</div>
            <h4 className="hist-title">{e.title}</h4>
            {e.bible && <p className="hist-bible">{e.bible}</p>}
            {e.records.map((r, i) => (
              <div key={i} className="hist-record">
                <p>{r.text}</p>
                {r.source ? (
                  <details className="hist-source">
                    <summary className="hist-ref">{r.ref}</summary>
                    <p className="hist-source-text">{r.source.text}</p>
                    <p className="hist-ref">{r.source.edition}</p>
                  </details>
                ) : <p className="hist-ref">{r.ref}</p>}
              </div>
            ))}
            {e.find && (
              <dl className="hist-find">
                <dt>Where it is now</dt><dd>{e.find.held}</dd>
                <dt>Who found it</dt><dd>{e.find.by}</dd>
                <dt>When</dt><dd>{e.find.when}</dd>
                <dt>Published in</dt><dd>{e.find.published}</dd>
                {!!e.sources?.length && (
                  <>
                    <dt>Sources</dt>
                    <dd>
                      {e.sources.map((url, i) => (
                        <div key={url}><a href={url} target="_blank" rel="noopener noreferrer">Source {i + 1}: {new URL(url).hostname.replace(/^www\./, "")}</a></div>
                      ))}
                    </dd>
                  </>
                )}
              </dl>
            )}
            {others.length > 0 && (
              <div className="hist-also">
                <span>Also beside</span>
                {others.map((r) => (
                  <button type="button" key={refLabel(r)} className="occ-ref" onClick={() => onGo(r)}>{refLabel(r)}</button>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
