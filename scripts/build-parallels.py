#!/usr/bin/env python3
"""Parallel passages wiring, reviewed 2026-12-19. Daniel's method: check
the supplied catalogue against the text first, implement only what the
text delivers. This is the first PASSAGE-LEVEL catalogue: entries are sets
of passages recording the same account, so nothing is word-marked — every
verse of every listed passage carries the verse-start icon, and the tag's
refs are the entry's full verse set, so the card steps through the
parallel passages with the app's channel behaviour.

Review of parallel_passages.json (214 entries, 542 passages):

RESOLUTION: every passage reference parses and every chapter exists.
Three endpoint verses are absent from the BSB text itself — the verses
modern critical texts omit, which BSB also omits: Mat 17:21 (syn-126
"Healing of Boy with Demon" cites Mat.17.14-21), Mar 11:26 (syn-186
"Cursing the Fig Tree" cites Mar.11.20-26), Luk 23:17 (syn-233 "Jesus or
Barabbas" cites Luk.23.17-23). Those passages are wired on the verses
that exist; the catalogue data is NOT altered — the absent verses are
reported here and to Daniel, not silently corrected.

NO intra-entry duplicates: no entry covers the same verse twice.

OVERLAPS BETWEEN ENTRIES (reported, not merged — Daniel decides what
counts): kc-029 "Queen of Sheba Visits" is a strict subset of kc-002
"Solomon's Wealth and Wisdom"; syn-174 "Teaching on Divorce (repeated)"
is a strict subset of syn-050 "Teaching on Divorce" — the catalogue
itself names syn-174 a repeat. 22 entry pairs share at least one verse;
the largest: identical-005 x kc-023 (Hezekiah accounts, 81 verses),
syn-147 x syn-196 (the two Woes sets, 35), kc-013 x kc-014
(Jehoshaphat / Micaiah, 34), identical-006 x kc-027 (Fall of Jerusalem,
24). Overlapping verses carry one tag per entry, as the catalogue gives
them.

DETAIL on each card: the catalogue's own words only — the category
description from the file's _meta (e.g. "Events recorded in Matthew,
Mark, and/or Luke"), plus the entry's own note where it carries one
(identical-004, identical-017). Nothing added.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
ICON = "\u21c4"  # ⇄
KIND = "Parallels"

CODE = {"Gen":"GEN","Exo":"EXO","Lev":"LEV","Num":"NUM","Deu":"DEU","Jos":"JOS","Jdg":"JDG","Rut":"RUT","1Sa":"1SA","2Sa":"2SA","1Ki":"1KI","2Ki":"2KI","1Ch":"1CH","2Ch":"2CH","Ezr":"EZR","Neh":"NEH","Est":"EST","Job":"JOB","Psa":"PSA","Pro":"PRO","Ecc":"ECC","Son":"SNG","Isa":"ISA","Jer":"JER","Lam":"LAM","Eze":"EZK","Dan":"DAN","Hos":"HOS","Joe":"JOL","Amo":"AMO","Oba":"OBA","Jon":"JON","Mic":"MIC","Nah":"NAM","Hab":"HAB","Zep":"ZEP","Hag":"HAG","Zec":"ZEC","Mal":"MAL","Mat":"MAT","Mar":"MRK","Luk":"LUK","Joh":"JHN","Act":"ACT","Rom":"ROM","1Co":"1CO","2Co":"2CO","Gal":"GAL","Eph":"EPH","Php":"PHP","Col":"COL","1Th":"1TH","2Th":"2TH","1Ti":"1TI","2Ti":"2TI","Tit":"TIT","Phm":"PHM","Heb":"HEB","Jas":"JAS","Jam":"JAS","1Pe":"1PE","2Pe":"2PE","1Jo":"1JN","2Jo":"2JN","3Jo":"3JN","Jud":"JUD","Rev":"REV"}
REF = re.compile(r"^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:-(?:(\d+)\.)?(\d+))?$")

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
verses_of = {code: {int(ch): sorted(v["v"] for v in vs) for ch, vs in d["chapters"].items()}
             for code, d in books.items()}

def expand(ref):
    """Expand a passage reference to the verses that exist in BSB.
    Returns (verses, absent_endpoints)."""
    m = REF.match(ref.strip())
    assert m and m.group(1) in CODE, f"unparseable {ref!r}"
    code = CODE[m.group(1)]
    c1, v1 = int(m.group(2)), int(m.group(3))
    if m.group(5) is None: c2, v2 = c1, v1
    elif m.group(4) is not None: c2, v2 = int(m.group(4)), int(m.group(5))
    else: c2, v2 = c1, int(m.group(5))
    absent = []
    if v1 not in verses_of[code][c1]: absent.append((code, c1, v1))
    if v2 not in verses_of[code][c2]: absent.append((code, c2, v2))
    out = []
    ch = c1
    while ch <= c2:
        vs = verses_of[code][ch]
        lo = v1 if ch == c1 else vs[0]
        hi = v2 if ch == c2 else vs[-1]
        out.extend((code, ch, v) for v in vs if lo <= v <= hi)
        ch += 1
    return out, absent

cat = json.loads((ROOT/"public/data/catalogues/parallel_passages.json").read_text())
catdesc = cat["_meta"]["categories"]

results = {}
absent_report = []
for e in cat["parallel_sets"]:
    allv = []
    for p in e["passages"]:
        vs, absent = expand(p["reference"])
        allv.extend(vs)
        for a in absent: absent_report.append((e["id"], p["reference"], a))
    refs = sorted(set(allv), key=lambda r: (order[r[0]], r[1], r[2]))
    detail = catdesc[e["category"]]
    if e.get("note"): detail += " \u00b7 " + e["note"]
    results[e["id"]] = (e["name"], detail, refs)

print("entries wired:", len(results), "of", len(cat["parallel_sets"]))
print("total tags:", sum(len(r[2]) for r in results.values()))
print("absent endpoint verses (in catalogue, not in BSB):")
for eid, ref, (c, ch, v) in absent_report: print(f"  {eid} {ref}: {c} {ch}:{v} absent")
empty = [eid for eid, r in results.items() if not r[2]]
print("entries with zero deliverable verses:", empty)

by_book = {}
for eid, (name, detail, refs) in results.items():
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": ICON, "kind": KIND, "name": name,
             "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != KIND]
        if len(kept) != len(d[ch]): changed = True
        d[ch] = kept
        if not d[ch]: del d[ch]
    for ch, entries in by_book.get(code, {}).items():
        d.setdefault(ch, []).extend(entries)
        d[ch].sort(key=lambda t: t["verse"]); changed = True
    if changed:
        d = {ch: d[ch] for ch in sorted(d, key=lambda x: int(x))}
        f.write_text(json.dumps(d, separators=(",", ":")))
for code, chs in by_book.items():
    f = ROOT/f"public/data/tags/{code}.json"
    if not f.exists():
        d = {ch: sorted(es, key=lambda t: t["verse"]) for ch, es in sorted(chs.items(), key=lambda x: int(x[0]))}
        f.write_text(json.dumps(d, separators=(",", ":")))
print("tags rewritten")
