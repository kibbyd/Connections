#!/usr/bin/env python3
"""Direct-quote layer, checked pair by pair.

Source entries: ot_nt_quotations.json (236 entries, compiled from bible.ca,
CCEL, kalvesmaki.com, blueletterbible.org). An entry is presented only if
the quotation is visible in the text itself: a shared run of at least four
words in sequence, or half the shorter passage's content words shared.
Everything else stays in the check report, unpresented.
Output: public/data/quotations/<BOOK>.json, kind quotes/quoted-by, type QUOTE.
"""
import collections, json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
CODE = {"Gen":"GEN","Exo":"EXO","Lev":"LEV","Num":"NUM","Deu":"DEU","Jos":"JOS","Jdg":"JDG","Rut":"RUT",
"1Sa":"1SA","2Sa":"2SA","1Ki":"1KI","2Ki":"2KI","1Ch":"1CH","2Ch":"2CH","Ezr":"EZR","Neh":"NEH","Est":"EST",
"Job":"JOB","Psa":"PSA","Pro":"PRO","Ecc":"ECC","Son":"SNG","Isa":"ISA","Jer":"JER","Lam":"LAM","Eze":"EZK",
"Dan":"DAN","Hos":"HOS","Joe":"JOL","Amo":"AMO","Oba":"OBA","Jon":"JON","Mic":"MIC","Nah":"NAM","Hab":"HAB",
"Zep":"ZEP","Hag":"HAG","Zec":"ZEC","Mal":"MAL","Mat":"MAT","Mar":"MRK","Luk":"LUK","Joh":"JHN","Act":"ACT",
"Rom":"ROM","1Co":"1CO","2Co":"2CO","Gal":"GAL","Eph":"EPH","Php":"PHP","Col":"COL","1Th":"1TH","2Th":"2TH",
"1Ti":"1TI","2Ti":"2TI","Tit":"TIT","Phm":"PHM","Heb":"HEB","Jas":"JAS","Jam":"JAS","1Pe":"1PE","2Pe":"2PE",
"1Jo":"1JN","2Jo":"2JN","3Jo":"3JN","Jud":"JUD","Rev":"REV"}
texts={}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name=="index.json": continue
    d=json.loads(f.read_text())
    for ch,vs in d["chapters"].items():
        for v in vs: texts[(d["code"],int(ch),v["v"])]=v["text"]
def parse(ref):
    m=re.match(r"([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:-(\d+))?$",ref.strip())
    if not m or m.group(1) not in CODE: return []
    code,ch,v1=CODE[m.group(1)],int(m.group(2)),int(m.group(3))
    v2=int(m.group(4)) if m.group(4) else v1
    return [(code,ch,v) for v in range(v1,v2+1)]
def words(refs): return re.findall(r"[a-z']+"," ".join(texts.get(r,"") for r in refs).lower())
STOP=set("the and of to in is was were are be been it its he she they them his her their that this with for from as at by on not but who which when then than so into".split())
def longest_run(a,b):
    best=0
    for i in range(len(a)):
        for j in range(len(b)):
            n=0
            while i+n<len(a) and j+n<len(b) and a[i+n]==b[j+n]: n+=1
            best=max(best,n)
    return best
data=json.loads((ROOT/"public/data/catalogues/ot_nt_quotations.json").read_text())
kept=[]; held=[]
for entry in data["quotations"]:
    ot=parse(entry["ot"])
    for nt_ref in entry["nt"]:
        nt=parse(nt_ref)
        if not ot or not nt or any(r not in texts for r in ot+nt):
            held.append((entry["ot"],nt_ref,"unresolved")); continue
        wa,wb=words(ot),words(nt)
        run=longest_run(wa,wb)
        ca={w for w in wa if w not in STOP and len(w)>2}; cb={w for w in wb if w not in STOP and len(w)>2}
        overlap=len(ca&cb)/max(1,min(len(ca),len(cb)))
        if run>=4 or overlap>=0.5:
            kept.append((ot,nt,run,round(overlap,2)))
        else:
            held.append((entry["ot"],nt_ref,f"run={run} overlap={overlap:.2f}"))
print(f"direct quotes kept={len(kept)} held for checking={len(held)}")
for h in held: print(" held:",h)
by_book=collections.defaultdict(lambda: collections.defaultdict(dict))
for ot,nt,run,ov in kept:
    (ob,oc,ovv),(nb,nc,nv)=ot[0],nt[0]
    for sb,sc,sv,db,dc,dv,kind in [(nb,nc,nv,ob,oc,ovv,"quotes"),(ob,oc,ovv,nb,nc,nv,"quoted-by")]:
        by_book[sb][str(sc)][(db,dc)]={"book":db,"chapter":dc,"kind":kind,"type":"QUOTE","pairs":[[sv,dv]]}
OUT=ROOT/"public/data/quotations"; OUT.mkdir(parents=True,exist_ok=True)
for old in OUT.glob("*.json"): old.unlink()
for book,chapters in by_book.items():
    (OUT/f"{book}.json").write_text(json.dumps({ch:list(v.values()) for ch,v in chapters.items()},separators=(",",":")))
print(len(by_book),"books")
