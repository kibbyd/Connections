#!/usr/bin/env python3
"""Places marking, reviewed 2026-12-18. Daniel's method: check the supplied
catalogue against the text first, implement only what the text delivers.

Review of places.json (119 entries): every reference resolves; 106 names stand
in their own reference verse. The other 13 are adjectival forms or other names
in BSB (Arabian, Ethiopian, Peniel for Penuel, Sela for Petra, Magadan for
Magdala). Entries whose name never stands in the BSB text at all are NOT
marked: Persepolis, Perea, Magdala, Petra.

A place is marked at every mention of its name, with the icon centred behind
the word. Name collisions held apart in EXCLUDE: the same string naming a
person or a different place (Dan the tribe — held out entirely; Hebron the
Levite in the genealogies; Sheba son of Bichri in 2 Samuel 20; Cush, Canaan,
Midian, Tarshish, Moab, Edom the persons in Genesis; Jezreel Hosea's son).
BSB form correction: Bethhoron is written Beth-horon.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORM = {"Bethhoron": "Beth-horon"}
EXCLUDE = {  # name -> set of (book, chapter) where the string is not this place
 "Hebron": {("EXO",6),("NUM",3),("1CH",6),("1CH",23)},
 "Sheba": {("GEN",10),("GEN",25),("1CH",1),("2SA",20)},
 "Cush": {("GEN",10),("1CH",1)},
 "Canaan": {("GEN",9),("GEN",10),("1CH",1)},
 "Midian": {("GEN",25),("1CH",1)},
 "Tarshish": {("GEN",10),("1CH",1),("1CH",7)},
 "Moab": {("GEN",19)},
 "Edom": {("GEN",25),("GEN",36)},
 "Jezreel": {("HOS",1)},
 "Ai": {("JER",49)},
}
HOLD_OUT = {"Persepolis", "Perea", "Magdala", "Petra", "Dan"}

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jas","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

cat = json.loads((ROOT/"public/data/catalogues/places.json").read_text())
by_name = {}
for p in cat["places"]:
    by_name.setdefault(p["name"], p)  # Babylon appears twice; one mark set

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
                if pat.search(v["text"]): refs.append([code, ch, v["v"]])
    refs.sort(key=lambda r: (order[r[0]], r[1], r[2]))
    if refs: results[name] = (p, surface, refs)
    else: empty.append(name)
print("marked:", len(results), "total tags:", sum(len(r[2]) for r in results.values()))
print("no mentions in BSB text:", empty)

for p in cat["places"]:
    if p["name"] in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[p["name"]][2]]
(ROOT/"public/data/catalogues/places.json").write_text(json.dumps(cat, indent=1))

by_book = {}
for name, (p, surface, refs) in results.items():
    detail = p.get("category", "")
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u2316", "kind": "Places", "name": name, "match": surface, "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != "Places"]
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
