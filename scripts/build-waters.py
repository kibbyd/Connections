#!/usr/bin/env python3
"""Waters marking, reviewed 2026-12-19. Daniel's method: check the supplied
catalogue against the text first, implement only what the text delivers.

Review of waters.json (32 entries): every reference resolves. Findings:
- BSB writes three names differently from the catalogue: Abana is "Abanah"
  (2Ki 5:12), Chebar is "Kebar" (Ezekiel), Engedi is "En-gedi". Marked under
  the BSB forms, as Places did for Beth-horon.
- Tigris and Hiddekel are one river under two names; the text delivers each
  spelling once (Hiddekel Gen 2:14, Tigris Dan 10:4), so each entry is marked
  at its own mention.
- Four entries name a sea the text phrases in full: "Sea of Galilee",
  "Sea of Chinnereth", "Sea of Tiberias", "Lake of Gennesaret". The bare
  names mostly name something else (Galilee the region, Chinnereth the city
  and district, Tiberias the city in Joh 6:23, Gennesaret the land in
  Mat 14 / Mrk 6), so these are marked on the full phrase only.
- The three pools the catalogue itself flags restricted are named for their
  city, and the bare name is the city almost everywhere (Gibeon 38 mentions,
  Hebron 69, Samaria 114). They are marked only at the verses where the text
  names the pool itself: Gibeon 2Sa 2:13 and Jer 41:12 ("the great pool in
  Gibeon"), Hebron 2Sa 4:12, Samaria 1Ki 22:38.
- Collisions held apart in EXCLUDE: Kanah in Jos 19 is a town in Asher, not
  the brook; Siloam in Luk 13 is the tower and its district, not the pool
  (the pool is Joh 9:7, 9:11).
No entry is held out: all 32 stand in the BSB text in a deliverable form.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORM = {"Abana": "Abanah", "Chebar": "Kebar", "Engedi": "En-gedi",
        "Galilee": "Sea of Galilee", "Chinnereth": "Sea of Chinnereth",
        "Tiberias": "Sea of Tiberias", "Gennesaret": "Lake of Gennesaret"}
EXCLUDE = {  # name -> set of (book, chapter) where the string is not this water
 "Kanah": {("JOS", 19)},
 "Siloam": {("LUK", 13)},
}
ONLY = {  # name -> set of (book, chapter, verse): mark only where the pool itself is named
 "Gibeon": {("2SA", 2, 13), ("JER", 41, 12)},
 "Hebron": {("2SA", 4, 12)},
 "Samaria": {("1KI", 22, 38)},
}
HOLD_OUT = set()

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jas","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

cat = json.loads((ROOT/"public/data/catalogues/waters.json").read_text())
by_name = {}
for p in cat["waters"]:
    by_name.setdefault(p["name"], p)

results, empty = {}, []
for name, p in by_name.items():
    if name in HOLD_OUT: continue
    surface = FORM.get(name, name)
    pat = re.compile(r"\b" + re.escape(surface) + r"\b")
    refs = []
    for code, d in books.items():
        for chs, vs in d["chapters"].items():
            ch = int(chs)
            if (code, ch) in EXCLUDE.get(name, set()): continue
            for v in vs:
                if name in ONLY and (code, ch, v["v"]) not in ONLY[name]: continue
                if pat.search(v["text"]): refs.append([code, ch, v["v"]])
    refs.sort(key=lambda r: (order[r[0]], r[1], r[2]))
    if refs: results[name] = (p, surface, refs)
    else: empty.append(name)
print("marked:", len(results), "total tags:", sum(len(r[2]) for r in results.values()))
print("no mentions in BSB text:", empty)
for name, (p, surface, refs) in sorted(results.items()):
    print(f"  {name:12s} as {surface!r}: {len(refs)}")

for p in cat["waters"]:
    if p["name"] in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[p["name"]][2]]
(ROOT/"public/data/catalogues/waters.json").write_text(json.dumps(cat, indent=1))

by_book = {}
for name, (p, surface, refs) in results.items():
    detail = p.get("category", "")
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u2248", "kind": "Waters", "name": name, "match": surface, "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != "Waters"]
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
