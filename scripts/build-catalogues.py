#!/usr/bin/env python3
"""Catalogue columns: each catalogue states its inclusion rule, every entry
carries its evidence reference, and references must resolve in the BSB text."""
import json, pathlib, re
ROOT=pathlib.Path(__file__).resolve().parent.parent
CODE={"Gen":"GEN","Exo":"EXO","Lev":"LEV","Num":"NUM","Deu":"DEU","Jos":"JOS","Jdg":"JDG","Rut":"RUT","1Sa":"1SA","2Sa":"2SA","1Ki":"1KI","2Ki":"2KI","1Ch":"1CH","2Ch":"2CH","Ezr":"EZR","Neh":"NEH","Est":"EST","Job":"JOB","Psa":"PSA","Pro":"PRO","Ecc":"ECC","Son":"SNG","Isa":"ISA","Jer":"JER","Lam":"LAM","Eze":"EZK","Dan":"DAN","Hos":"HOS","Joe":"JOL","Amo":"AMO","Oba":"OBA","Jon":"JON","Mic":"MIC","Nah":"NAM","Hab":"HAB","Zep":"ZEP","Hag":"HAG","Zec":"ZEC","Mal":"MAL","Mat":"MAT","Mar":"MRK","Luk":"LUK","Joh":"JHN","Act":"ACT","Rom":"ROM","1Co":"1CO","2Co":"2CO","Gal":"GAL","Eph":"EPH","Php":"PHP","Col":"COL","1Th":"1TH","2Th":"2TH","1Ti":"1TI","2Ti":"2TI","Tit":"TIT","Phm":"PHM","Heb":"HEB","Jas":"JAS","Jam":"JAS","1Pe":"1PE","2Pe":"2PE","1Jo":"1JN","2Jo":"2JN","3Jo":"3JN","Jud":"JUD","Rev":"REV"}
texts=set()
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name=="index.json": continue
    d=json.loads(f.read_text())
    for ch,vs in d["chapters"].items():
        for v in vs: texts.add((d["code"],int(ch),v["v"]))
def parse(ref):
    m=re.match(r"([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:-(\d+))?$",str(ref).strip())
    if not m or m.group(1) not in CODE: return None
    return [CODE[m.group(1)],int(m.group(2)),int(m.group(3))]
SPECS=[
 ("kings","Kings","kings_refined.json","kings","A person the historical books record as king, with the verse that records it."),
 ("prophets","Prophets","prophets.json","prophets","A prophet named in the text, with the verse that names them."),
 ("miracles","Miracles of Jesus","miracles_jesus.json","miracles","A miracle the Gospels record Jesus doing, with its primary account."),
 ("parables","Parables of Jesus","parables_jesus.json","parables","A parable the Gospels record Jesus telling, with its primary account."),
 ("prayers","Prayers","prayers_bible.json","prayers","A prayer recorded in the text, with the passage that records it."),
 ("names","Names of God","names_of_god.json","names","A name or title the text uses for God, with a verse using it."),
 ("covenants","Covenants","covenants.json","covenants","A covenant the text records, with the passage that states it."),
 ("places","Places","places.json","places","A place the text names, marked at every mention of its name."),
 ("waters","Waters","waters.json","waters","A body of water the text names, marked at every mention of its name."),
 ("mountains","Mountains","mountains.json","mountains","A mountain or hill country the text names, marked at every genuine mention of its name."),
 ("peoples","Peoples & Cultures","peoples_cultures.json","peoples","A people or group the text names, marked at every genuine mention of its name."),
 ("festivals","Festivals","festivals.json","festivals","A festival or sacred time the text names, marked at every genuine mention of its name."),
 ("measures","Measures","biblical_measures.json","measures","A weight, measure or coin the text names, marked at every genuine mention of its name."),
 ("definitions","Definitions","definitions.json","definitions","A term the text itself defines in scripture, marked at every genuine mention of the term."),
 ("family","Family Trees","family_trees.json","persons","A person in the family lines the text records, marked at every mention honestly assignable to them."),
 ("parallels","Parallel Passages","parallel_passages.json","parallel_sets","The same event or text recorded in two or more passages, with every passage that records it."),
]
PREF=re.compile(r"^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:-(?:(\d+)\.)?(\d+))?$")
chmax={}
for code,ch,v in texts: chmax[(code,ch)]=max(chmax.get((code,ch),0),v)
def expand_passage(ref):
    m=PREF.match(str(ref).strip())
    if not m or m.group(1) not in CODE: return []
    code=CODE[m.group(1)]; c1,v1=int(m.group(2)),int(m.group(3))
    if m.group(5) is None: c2,v2=c1,v1
    elif m.group(4) is not None: c2,v2=int(m.group(4)),int(m.group(5))
    else: c2,v2=c1,int(m.group(5))
    out=[]; ch=c1
    while ch<=c2:
        lo=v1 if ch==c1 else 1
        hi=v2 if ch==c2 else chmax.get((code,ch),0)
        out.extend([code,ch,v] for v in range(lo,hi+1) if (code,ch,v) in texts)
        ch+=1
    return out
def parallel_detail(e,catdesc):
    detail=catdesc.get(e.get("category",""),"")
    if e.get("note"): detail=(detail+" \u00b7 "+e["note"]) if detail else e["note"]
    return detail
def measure_detail(e):
    parts=[]
    if e.get("metric") is not None: parts.append(f"{e['metric']} {e['metric_unit']}")
    if e.get("imperial") is not None and e.get("imperial_unit")!=e.get("metric_unit"): parts.append(f"{e['imperial']} {e['imperial_unit']}")
    equiv=parts[0]+(f" ({parts[1]})" if len(parts)>1 else "") if parts else ""
    notes=e.get("notes","")
    return f"\u2248{equiv} \u2014 {notes}" if equiv else notes
def family_detail(e,names):
    def rel(rid):
        if rid in names: return names[rid]
        if rid=="pharaoh_daughter": return "Pharaoh's daughter"
        return rid.split("_")[0].capitalize()
    parts=[]
    if e.get("father"): parts.append(f"Father: {rel(e['father'])}")
    if e.get("mother"): parts.append(f"Mother: {rel(e['mother'])}")
    sp=e.get("spouses") or []
    if sp: parts.append(("Spouse: " if len(sp)==1 else "Spouses: ")+", ".join(rel(s) for s in sp))
    ch=e.get("children") or []
    if ch: parts.append("Children: "+", ".join(rel(c) for c in ch))
    return " \u00b7 ".join(parts)
out=[]; dropped=0
for slug,title,file,key,rule in SPECS:
    d=json.loads((ROOT/f"public/data/catalogues/{file}").read_text())
    entries=[]
    items=d[key]
    fam_names={p["id"]:p["name"] for p in items} if slug=="family" else {}
    if slug=="festivals": items=items+(d.get("post_exilic_festivals") or [])
    for e in items:
        if slug=="parallels":
            parsed=[]
            for p in e.get("passages") or []: parsed.extend(expand_passage(p["reference"]))
            seen=set(); parsed=[r for r in parsed if not (tuple(r) in seen or seen.add(tuple(r)))]
            border={b["code"]:i for i,b in enumerate(json.loads((ROOT/"public/data/bsb/index.json").read_text())["books"])}
            parsed.sort(key=lambda r:(border[r[0]],r[1],r[2]))
            if not parsed: dropped+=1; continue
            entries.append({"name":e.get("name",""),"detail":parallel_detail(e,d.get("_meta",{}).get("categories",{})),"refs":parsed})
            continue
        refs=e.get("references") or ([e["reference"]] if e.get("reference") else [])
        parsed=[p for p in (parse(r) for r in refs) if p and tuple(p) in texts]
        if not parsed: dropped+=1; continue
        detail=measure_detail(e) if slug=="measures" else family_detail(e,fam_names) if slug=="family" else " · ".join(str(e[k]) for k in ("kingdom","category","theme","person","meaning","context") if e.get(k))
        entries.append({"name":e.get("name",""),"detail":detail,"refs":parsed})
    out.append({"slug":slug,"title":title,"rule":rule,"entries":entries})
    print(slug,len(entries))
print("dropped unresolved",dropped)
(ROOT/"public/data/catalogues-index.json").write_text(json.dumps(out,separators=(",",":")))
