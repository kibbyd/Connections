#!/usr/bin/env python3
"""Kings marking, Daniel's rule (2026-12-17): the crown icon sits beside a king's
name at every mention where he was reigning at that point in the account —
including the Chronicles retelling. Mentions before his reign, after it,
in genealogies, psalm headings, dating formulas and later look-backs stay unmarked.

Method: a reign window per king = the books/chapters that narrate his reign.
A mention counts when the king's name appears in a verse inside his window.
Windows are chapter-level, with a verse floor on a few accession chapters.
"""
import json, pathlib, re, glob

ROOT = pathlib.Path(__file__).resolve().parent.parent

# (book, first chapter, last chapter) — optional 4th element: first verse in first chapter
W = {
 "Saul": [("1SA",11,31,15),("1CH",10,10)],
 "David": [("2SA",2,24),("1KI",1,2),("1CH",11,29)],
 "Solomon": [("1KI",1,11,39),("2CH",1,9)],
 "Jeroboam": [("1KI",12,14,20),("2CH",10,13)],
 "Nadab": [("1KI",15,15)],
 "Baasha": [("1KI",15,16)],
 "Elah": [("1KI",16,16)],
 "Zimri": [("1KI",16,16)],
 "Omri": [("1KI",16,16)],
 "Ahab": [("1KI",16,22),("2CH",18,18)],
 "Ahaziah": [("1KI",22,22),("2KI",1,1)],
 "Joram": [("2KI",3,9)],
 "Jehu": [("2KI",9,10)],
 "Jehoahaz": [("2KI",13,13)],
 "Jehoash": [("2KI",13,14),("2CH",25,25)],
 "Zechariah": [("2KI",15,15)],
 "Shallum": [("2KI",15,15)],
 "Menahem": [("2KI",15,15)],
 "Pekahiah": [("2KI",15,15)],
 "Pekah": [("2KI",15,16),("2CH",28,28),("ISA",7,7)],
 "Hoshea": [("2KI",17,17)],
 "Rehoboam": [("1KI",12,12),("1KI",14,14),("2CH",10,12)],
 "Abijam": [("1KI",15,15),("2CH",13,13)],
 "Asa": [("1KI",15,15),("2CH",14,16)],
 "Jehoshaphat": [("1KI",22,22),("2KI",3,3),("2CH",17,21)],
 "Jehoram": [("2KI",8,8),("2CH",21,21)],
 "Athaliah": [("2KI",11,11),("2CH",22,23)],
 "Joash": [("2KI",11,12),("2CH",23,24)],
 "Amaziah": [("2KI",14,14),("2CH",25,25)],
 "Azariah": [("2KI",15,15)],
 "Uzziah": [("2CH",26,26)],
 "Jotham": [("2KI",15,15),("2CH",27,27)],
 "Ahaz": [("2KI",16,16),("2CH",28,28),("ISA",7,7)],
 "Hezekiah": [("2KI",18,20),("2CH",29,32),("ISA",36,39)],
 "Manasseh": [("2KI",21,21),("2CH",33,33)],
 "Amon": [("2KI",21,21),("2CH",33,33)],
 "Josiah": [("2KI",22,23),("2CH",34,35)],
 "Jehoiakim": [("2KI",23,24),("2CH",36,36),("JER",22,22),("JER",26,26),("JER",36,36),("DAN",1,1)],
 "Jehoiachin": [("2KI",24,24),("2CH",36,36),("JER",22,22)],
 "Jeconiah": [("JER",22,22),("JER",24,24),("JER",27,27),("JER",28,28),("JER",29,29),("JER",37,37)],
 "Zedekiah": [("2KI",24,25),("2CH",36,36),("JER",21,21),("JER",24,24),("JER",27,29),("JER",32,32),("JER",34,34),("JER",37,39),("JER",44,44),("JER",49,49),("JER",51,52)],
 "Pharaoh": [("GEN",12,12),("GEN",39,47),("EXO",1,14)],
 "Shishak": [("1KI",11,11),("1KI",14,14),("2CH",12,12)],
 "Neco": [("2KI",23,23),("2CH",35,35),("JER",46,46)],
 "Hophra": [("JER",37,37),("JER",44,44)],
 "Nebuchadnezzar": [("2KI",24,25),("2CH",36,36),("JER",21,52),("EZK",26,26),("EZK",29,30),("EZK",32,32),("DAN",1,4)],
 "Belshazzar": [("DAN",5,5),("DAN",7,8)],
 "Cyrus": [("2CH",36,36),("EZR",1,6),("DAN",6,6),("DAN",10,10)],
 "Darius": [("EZR",4,6),("HAG",1,2),("ZEC",1,1),("ZEC",7,7),("DAN",6,6),("DAN",9,9),("DAN",11,11)],
 "Ahasuerus": [("EST",1,10)],
 "Artaxerxes": [("EZR",4,4),("EZR",6,8),("NEH",1,2),("NEH",5,5),("NEH",13,13)],
 "Sennacherib": [("2KI",18,19),("2CH",32,32),("ISA",36,37)],
 "Esarhaddon": [("2KI",19,19),("ISA",37,37)],
 "Shalmaneser": [("2KI",17,18)],
 "Tiglathpileser": [("2KI",15,16),("2CH",28,28)],
 "Sargon": [("ISA",20,20)],
 "Pul": [("2KI",15,15)],
 "Benhadad": [("1KI",15,15),("1KI",20,20),("2KI",6,8),("2KI",13,13)],
 "Hazael": [("2KI",8,10),("2KI",12,13),("2CH",22,22)],
 "Rezin": [("2KI",15,16),("ISA",7,8)],
 "Balak": [("NUM",22,24)],
 "Eglon": [("JDG",3,3)],
 "Mesha": [("2KI",3,3)],
 "Zebah": [("JDG",8,8)],
 "Zalmunna": [("JDG",8,8)],
 "Cushanrishathaim": [("JDG",3,3)],
 "Nahash": [("1SA",11,11),("2SA",10,10),("1CH",19,19)],
 "Hanun": [("2SA",10,10),("1CH",19,19)],
 "Baalis": [("JER",40,41)],
 "Achish": [("1SA",21,21),("1SA",27,27),("1SA",29,29),("1KI",2,2)],
 "Abimelech": [("GEN",20,20),("GEN",26,26)],
 "Hiram": [("2SA",5,5),("1KI",5,5),("1KI",9,10),("1CH",14,14),("2CH",2,2),("2CH",8,9)],
 "Hadad": [("1KI",11,11)],
 "Hadadezer": [("2SA",8,8),("2SA",10,10),("1CH",18,19)],
 "Toi": [("2SA",8,8)],
 "Tou": [("1CH",18,18)],
 "Talmai": [("2SA",3,3),("2SA",13,13)],
 "Adoni-zedek": [("JOS",10,10)],
 "Hoham": [("JOS",10,10)],
 "Piram": [("JOS",10,10)],
 "Japhia": [("JOS",10,10)],
 "Debir": [("JOS",10,10)],
 "Horam": [("JOS",10,10)],
 "Jabin": [("JOS",11,11),("JDG",4,4)],
 "Jobab": [("JOS",11,11)],
 "Og": [("NUM",21,21),("DEU",3,3)],
 "Sihon": [("NUM",21,21),("DEU",1,3)],
 "Melchizedek": [("GEN",14,14)],
 "Chedorlaomer": [("GEN",14,14)],
 "Amraphel": [("GEN",14,14)],
 "Arioch": [("GEN",14,14)],
 "Tidal": [("GEN",14,14)],
 "Bera": [("GEN",14,14)],
 "Birsha": [("GEN",14,14)],
 "Shinab": [("GEN",14,14)],
 "Shemeber": [("GEN",14,14)],
 "Bela": [("GEN",36,36)],
 "Husham": [("GEN",36,36)],
 "Samlah": [("GEN",36,36)],
 "Shaul": [("GEN",36,36)],
 "Baal-hanan": [("GEN",36,36)],
 "Hadar": [("GEN",36,36)],
 "Agag": [("1SA",15,15)],
 "Tirhakah": [("2KI",19,19),("ISA",37,37)],
 "Lemuel": [("PRO",31,31)],
 "Herod": [("MAT",2,2),("MAT",14,14),("MRK",6,6),("MRK",8,8),("LUK",1,1),("LUK",3,3),("LUK",9,9),("LUK",13,13),("LUK",23,23),("ACT",4,4),("ACT",13,13)],
 "Agrippa": [("ACT",25,26)],
 "Aretas": [("2CO",11,11)],
}

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text())
    books[d["code"]] = d

def in_window(code, ch, v, wins):
    for w in wins:
        if w[0] != code: continue
        if w[1] <= ch <= w[2]:
            if len(w) > 3 and ch == w[1] and v < w[3]: continue
            return True
    return False

MATCH = {"Hadar": "Hadad", "Tiglathpileser": "Tiglath-pileser", "Benhadad": "Ben-hadad", "Cushanrishathaim": "Cushan-rishathaim"}

cat = json.loads((ROOT/"public/data/catalogues/kings_refined.json").read_text())
results = {}
total = 0
for k in cat["kings"]:
    name = k["name"]
    wins = W.get(name)
    if not wins:
        print("NO WINDOW:", name); continue
    pat = re.compile(r"\b" + re.escape(MATCH.get(name, name)) + r"\b")
    refs = []
    for code, d in books.items():
        for chs, vs in d["chapters"].items():
            ch = int(chs)
            for v in vs:
                if in_window(code, ch, v["v"], wins) and pat.search(v["text"]):
                    refs.append([code, ch, v["v"]])
    # canonical order
    order = {b["code"]: i for i, b in enumerate(json.loads((ROOT/"public/data/bsb/index.json").read_text())["books"])}
    refs.sort(key=lambda r: (order[r[0]], r[1], r[2]))
    if name == "Hadar":
        refs = [["GEN", 36, 39]]
    results[name] = (k.get("kingdom",""), refs)
    total += len(refs)
    print(name, len(refs))
print("TOTAL reigning-mention tags:", total)

# 1) update catalogue references, in the catalogue's own ref style
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jas","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}
for k in cat["kings"]:
    if k["name"] in results:
        k["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[k["name"]][1]]
(ROOT/"public/data/catalogues/kings_refined.json").write_text(json.dumps(cat, indent=1))

# 2) rewrite tags files: strip Kings entries, add new ones
by_book = {}
for name, (kingdom, refs) in results.items():
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u265b", "kind": "Kings", "name": name, "detail": kingdom, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != "Kings"]
        if len(kept) != len(d[ch]): changed = True
        d[ch] = kept
        if not d[ch]: del d[ch]
    for ch, entries in by_book.get(code, {}).items():
        d.setdefault(ch, []).extend(entries)
        d[ch].sort(key=lambda t: t["verse"])
        changed = True
    if changed:
        d = {ch: d[ch] for ch in sorted(d, key=lambda x: int(x))}
        f.write_text(json.dumps(d, separators=(",", ":")))
# books with kings tags but no existing tags file
for code, chs in by_book.items():
    f = ROOT/f"public/data/tags/{code}.json"
    if not f.exists():
        d = {ch: sorted(es, key=lambda t: t["verse"]) for ch, es in sorted(chs.items(), key=lambda x: int(x[0]))}
        f.write_text(json.dumps(d, separators=(",", ":")))
print("tags rewritten")
