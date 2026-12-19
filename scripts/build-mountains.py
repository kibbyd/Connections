#!/usr/bin/env python3
"""Mountains marking, reviewed 2026-12-19. Daniel's method: check the supplied
catalogue against the text first, implement only what the text delivers.

Review of mountains.json (30 entries): every reference resolves, and 29 names
stand at their own reference verse. Findings:
- "Olivet" never stands in the BSB text (0 mentions); the text always writes
  "Mount of Olives" (14 verses). The catalogue's Olivet and Olives entries are
  one mountain under two names, so they share one mark set on the full phrase,
  as Places merged Babylon's city and region entries into one mark set.
- Entries the text delivers under a fuller phrase, because the bare name
  usually names something else: Gilead ("Mount Gilead" / "hill country of
  Gilead" — the bare name is the person or the region 85 of 91 times), Seir
  ("Mount Seir" — bare Seir is the Horite, his descendants, or the land),
  Hor ("Mount Hor" — bare matches also hit Hor-haggidgad), Bashan ("Mount
  Bashan", Psa 68:15 only — the other 52 mentions are the region), Ephraim
  ("hill country of Ephraim" — the bare name is the man or the tribe),
  Judah ("hill country of Judah" — the bare name is the man or the tribe),
  Baalah ("Mount Baalah" — bare Baalah is the town, Jos 15:9-10, 15:29,
  1Ch 13:6), Heres ("Mount Heres" — Jdg 8:13 is the Ascent of Heres, a pass,
  and is not marked).
- ONLY (the pool precedent from Waters): Nebo is marked only where the
  mountain stands — Num 33:47, Deu 32:49, Deu 34:1. The other 11 mentions are
  the town in Moab, the clan of Nebo, the god Nebo (Isa 46:1), or the official
  Nebo-sarsekim (Jer 39:3). Ararat is marked only at Gen 8:4; the other three
  mentions name the kingdom/land of Ararat (2Ki 19:37, Isa 37:38, Jer 51:27).
- Collisions held apart in EXCLUDE: Carmel the town in Judah and "of Carmel"
  naming Nabal's town (Jos 15, 1Sa 15, 1Sa 25, 1Sa 27, 1Sa 30, 2Sa 2, 2Sa 3,
  1Ch 3); Tabor the Levitical town (1Ch 6) and the Oak of Tabor, a landmark
  near Bethel, not the mountain (1Sa 10); Zalmon the Ahohite, one of David's
  mighty men (2Sa 23).
- Marked at every mention of the bare name, the string always denoting the
  mountain or its range: Sinai, Horeb, Moriah, Zion, Hermon, Pisgah, Ebal,
  Gerizim, Gilboa, Lebanon, Halak, Mizar, Perazim, Jearim, Gaash. Zion rides
  as Jerusalem's hill — the text's poetic uses of Zion for the city and its
  people ride along, as city names did in Places. Lebanon is the range and
  its cedar country throughout.
No entry is held out: all 30 stand in the BSB text in a deliverable form.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORM = {"Olives": "Mount of Olives",
        "Gilead": ["Mount Gilead", "hill country of Gilead"],
        "Seir": "Mount Seir", "Hor": "Mount Hor", "Bashan": "Mount Bashan",
        "Ephraim": "hill country of Ephraim", "Judah": "hill country of Judah",
        "Baalah": "Mount Baalah", "Heres": "Mount Heres"}
EXCLUDE = {  # name -> set of (book, chapter) where the string is not this mountain
 "Carmel": {("JOS", 15), ("1SA", 15), ("1SA", 25), ("1SA", 27), ("1SA", 30),
            ("2SA", 2), ("2SA", 3), ("1CH", 3)},
 "Tabor": {("1SA", 10), ("1CH", 6)},
 "Zalmon": {("2SA", 23)},
}
ONLY = {  # name -> set of (book, chapter, verse): mark only where the mountain itself stands
 "Nebo": {("NUM", 33, 47), ("DEU", 32, 49), ("DEU", 34, 1)},
 "Ararat": {("GEN", 8, 4)},
}
MERGED = {"Olivet": "Olives"}  # entries delivered through another entry's mark set
HOLD_OUT = set()

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jas","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

cat = json.loads((ROOT/"public/data/catalogues/mountains.json").read_text())
by_name = {}
for p in cat["mountains"]:
    by_name.setdefault(p["name"], p)

results, empty = {}, {}
for name, p in by_name.items():
    if name in HOLD_OUT: continue
    if name in MERGED: continue
    surfaces = FORM.get(name, name)
    if isinstance(surfaces, str): surfaces = [surfaces]
    pats = [(s, re.compile(r"\b" + re.escape(s) + r"\b")) for s in surfaces]
    found = {}  # (code, ch, v) -> surface matched in that verse
    for code, d in books.items():
        for chs, vs in d["chapters"].items():
            ch = int(chs)
            if (code, ch) in EXCLUDE.get(name, set()): continue
            for v in vs:
                if name in ONLY and (code, ch, v["v"]) not in ONLY[name]: continue
                for s, pat in pats:
                    if pat.search(v["text"]):
                        found[(code, ch, v["v"])] = s
                        break
    refs = sorted(found, key=lambda r: (order[r[0]], r[1], r[2]))
    if refs: results[name] = (p, found, refs)
    else: empty[name] = p
for alias, target in MERGED.items():
    if target in results:
        results[alias] = (by_name[alias], results[target][1], results[target][2])
    else:
        empty[alias] = by_name[alias]
print("marked:", len(results), "total tags:",
      sum(len(r[2]) for n, r in results.items() if n not in MERGED))
print("no mentions in BSB text:", sorted(empty))
for name, (p, found, refs) in sorted(results.items()):
    if name in MERGED:
        print(f"  {name:12s} merged into {MERGED[name]} mark set: {len(refs)}")
    else:
        print(f"  {name:12s}: {len(refs)}")

for p in cat["mountains"]:
    if p["name"] in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[p["name"]][2]]
(ROOT/"public/data/catalogues/mountains.json").write_text(json.dumps(cat, indent=1))

by_book = {}
for name, (p, found, refs) in results.items():
    if name in MERGED: continue
    detail = p.get("category", "")
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u25B2", "kind": "Mountains", "name": name, "match": found[(c, ch, v)], "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != "Mountains"]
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
