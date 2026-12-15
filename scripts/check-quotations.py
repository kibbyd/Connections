#!/usr/bin/env python3
"""Check ot_nt_quotations.json entry by entry against the text.

Each entry claims an OT passage is quoted in NT verse(s). We check:
- both references resolve in the BSB text (verse exists)
- wording overlap between the passages (shared content words)
Low overlap does not prove a false claim (quotations can follow the
Septuagint, or be partial), so entries are flagged for hand checking
against Blue Letter Bible / Logos, never silently kept or dropped.
Output: data-legacy/quotation-check-report.json + printed summary.
"""
import json, pathlib, re, collections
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
    if not m: return None
    code=CODE.get(m.group(1))
    if not code: return None
    ch,v1=int(m.group(2)),int(m.group(3)); v2=int(m.group(4)) if m.group(4) else v1
    return [(code,ch,v) for v in range(v1,v2+1)]
STOP=set("the and of to in is was were are be been it its he she they them his her their that this with for from as at by on not but who which when then than so into out up down over".split())
def words(refs):
    out=set()
    for r in refs: out|=set(w for w in re.findall(r"[a-z']+",texts.get(r,"").lower()) if w not in STOP and len(w)>2)
    return out
data=json.loads((ROOT/"public/data/catalogues/ot_nt_quotations.json").read_text())
report=[]
for entry in data["quotations"]:
    ot=parse(entry["ot"]) or []
    for nt_ref in entry["nt"]:
        nt=parse(nt_ref) or []
        missing=[r for r in ot+nt if r not in texts]
        wo,wn=words(ot),words(nt)
        overlap=round(len(wo&wn)/max(1,min(len(wo),len(wn))),2)
        report.append({"ot":entry["ot"],"nt":nt_ref,"overlap":overlap,
                       "missing":[f"{c}.{ch}.{v}" for c,ch,v in missing],
                       "shared":sorted(wo&wn)[:12]})
report.sort(key=lambda r:r["overlap"])
(ROOT/"data-legacy").mkdir(exist_ok=True)
(ROOT/"data-legacy/quotation-check-report.json").write_text(json.dumps(report,indent=1))
print("entries",len(data["quotations"]),"pairs",len(report))
print("missing verses:",[r for r in report if r["missing"]])
for band in [(0,.15),(.15,.3),(.3,.5),(.5,1.01)]:
    print(band,sum(1 for r in report if band[0]<=r["overlap"]<band[1]))
print("lowest 12:")
for r in report[:12]: print(r["overlap"],r["ot"],"->",r["nt"],"shared:",r["shared"])
