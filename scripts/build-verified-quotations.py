#!/usr/bin/env python3
"""Board quotation layer from the old app's verified_connections.json.

Only SCRIPTURE_QUOTE edges: a New Testament verse quoting an Old Testament
passage, recorded in the old app's verified dictionary. Every edge is
checked here against the BSB book/chapter/verse counts; anything that does
not resolve is dropped and reported, never presented. Opinion stays out:
same-person and genealogy edges are separate types, not mixed in.

Output: public/data/quotations/<BOOK>.json (chapter -> linked chapters,
each with its verse pairs), replacing the footnote-derived layer.
"""
import collections, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "data-legacy" / "verified_connections.json"
OUT = ROOT / "public" / "data" / "quotations"
CODE = {"Gen":"GEN","Exo":"EXO","Lev":"LEV","Num":"NUM","Deu":"DEU","Jos":"JOS","Jdg":"JDG","Rut":"RUT",
"1Sa":"1SA","2Sa":"2SA","1Ki":"1KI","2Ki":"2KI","1Ch":"1CH","2Ch":"2CH","Ezr":"EZR","Neh":"NEH","Est":"EST",
"Job":"JOB","Psa":"PSA","Pro":"PRO","Ecc":"ECC","Son":"SNG","Isa":"ISA","Jer":"JER","Lam":"LAM","Eze":"EZK",
"Dan":"DAN","Hos":"HOS","Joe":"JOL","Amo":"AMO","Oba":"OBA","Jon":"JON","Mic":"MIC","Nah":"NAM","Hab":"HAB",
"Zep":"ZEP","Hag":"HAG","Zec":"ZEC","Mal":"MAL","Mat":"MAT","Mar":"MRK","Luk":"LUK","Joh":"JHN","Act":"ACT",
"Rom":"ROM","1Co":"1CO","2Co":"2CO","Gal":"GAL","Eph":"EPH","Php":"PHP","Col":"COL","1Th":"1TH","2Th":"2TH",
"1Ti":"1TI","2Ti":"2TI","Tit":"TIT","Phm":"PHM","Heb":"HEB","Jas":"JAS","1Pe":"1PE","2Pe":"2PE","1Jo":"1JN",
"2Jo":"2JN","3Jo":"3JN","Jud":"JUD","Rev":"REV","Jam":"JAS"}
# verse counts per chapter from BSB data
verses = {}
for f in (ROOT/"public"/"data"/"bsb").glob("*.json"):
    if f.name=="index.json": continue
    d=json.loads(f.read_text())
    verses[d["code"]]={int(ch):max(v["v"] for v in vs) for ch,vs in d["chapters"].items()}
def parse(ref):
    m=re.match(r"([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)",ref)
    if not m: return None
    code=CODE.get(m.group(1)); ch,vs=int(m.group(2)),int(m.group(3))
    if not code or ch not in verses.get(code,{}) or vs>verses[code][ch]: return None
    return code,ch,vs
data=json.loads(SRC.read_text())["connections"]
edges=set(); dropped=[]
for src,links in data.items():
    for link in links:
        if link.get("type")!="SCRIPTURE_QUOTE": continue
        a,b=parse(src),parse(link["target"])
        if not a or not b:
            dropped.append((src,link["target"])); continue
        # source holds both directions; normalise so the New Testament
        # verse is the one quoting, the Old Testament verse the quoted
        OT = {"GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL"}
        if a[0] in OT and b[0] not in OT:
            a, b = b, a
        edges.add((a,b))
print(f"quote edges kept={len(edges)} dropped={len(dropped)} {dropped[:5]}")
by_book=collections.defaultdict(lambda: collections.defaultdict(dict))
for (ab,ac,av),(bb,bc,bv) in sorted(edges):
    for (sb,sc,sv,db,dc,dv,kind) in [(ab,ac,av,bb,bc,bv,"quotes"),(bb,bc,bv,ab,ac,av,"quoted-by")]:
        entry=by_book[sb][str(sc)].setdefault((db,dc),{"book":db,"chapter":dc,"kind":kind,"pairs":[]})
        if [sv,dv] not in entry["pairs"]: entry["pairs"].append([sv,dv])
OUT.mkdir(parents=True,exist_ok=True)
for old in OUT.glob("*.json"): old.unlink()
for book,chapters in by_book.items():
    out={ch:sorted(v.values(),key=lambda e:-len(e["pairs"])) for ch,v in chapters.items()}
    (OUT/f"{book}.json").write_text(json.dumps(out,separators=(",",":")))
print(f"{len(by_book)} books -> {OUT}")
