#!/usr/bin/env python3
"""Festivals marking, reviewed 2026-12-19. Daniel's method: check the
supplied catalogue against the text first, implement only what the text
delivers.

Review of festivals.json (12 + 2 post-exilic = 14 entries): every catalogue
reference resolves. The generic word "feast" is never marked — only the
full phrases that name a festival. What the BSB text delivers, per entry:

- Passover: "Passover" stands 73x and always names the festival or its own
  lamb/sacrifice (the entry's first observance). Marked at every mention.
- Unleavened Bread: BSB writes "Feast of Unleavened Bread" (16x). Luk 22:7
  names the same festival "the day of Unleavened Bread" — marked ONLY
  there under the shorter form.
- Firstfruits: "firstfruits" stands 31x. Marked where it names the
  firstfruits offering/institution (22x, including the sheaf of Lev 23:10
  and the "day of firstfruits" of Num 28:26). Held apart where the word
  names a person or people metaphorically (the Peoples prostitute-
  personification precedent): Deu 21:17 and Psa 105:36 ("firstfruits of
  his/their vigor" — the firstborn), Jer 2:3 (Israel), Hos 9:10 (the
  fathers), Rom 8:23 (of the Spirit), 1Co 15:20, 15:23 (Christ),
  Jas 1:18 (believers), Rev 14:4 (the 144,000).
- Weeks/Pentecost: "Feast of Weeks" (5x), "Pentecost" (3x, NT), and
  "Feast of Harvest" at Exo 23:16 — the catalogue's own Weeks reference
  under its harvest name. 9 tags.
- Trumpets: the festival has no proper name in BSB. Delivered ONLY at its
  two institution verses under the text's own trumpet phrases: Lev 23:24
  ("announced by trumpet blasts") and Num 29:1 ("a day for you to sound
  the trumpets"). Rev 8:13 (the apocalyptic trumpets) and Heb 12:19 (the
  Sinai trumpet) are not the festival and are not marked.
- Day of Atonement: "Day of Atonement" stands exactly 3x (Lev 23:27,
  23:28, 25:9). Bare "atonement" is never marked.
- Tabernacles/Booths: BSB always writes "Feast of Tabernacles" (10x);
  "Booths" never stands. Plus "Feast of Ingathering" (Exo 23:16, 34:22),
  the same festival under its other name in the catalogue's references.
- Eighth Day Assembly: the name never stands; the text delivers the day
  as "the eighth day" of Tabernacles. Marked ONLY at Lev 23:36, Lev 23:39,
  Num 29:35 and Neh 8:18. 2Ch 7:9 is held apart: its eighth-day assembly
  closes the altar dedication, as the verse itself says.
- Sabbath: "Sabbath" / "Sabbaths" at every mention (144 verses). Breadth
  call, flagged: the word covers the weekly day (the entry itself —
  Lev 23:3 heads the festival list with it), festival Sabbaths (the Day
  of Atonement is "a Sabbath of complete rest", Lev 23:32) and the land's
  sabbath years (Lev 25-26) — but it always names the Sabbath rest, as
  "priest" always named the priesthood in Peoples.
- New Moon: "New Moon" / "New Moons" at every mention (24 verses,
  case-insensitive — Num 28:14 writes it lowercase); the word always
  names the monthly observance.
- Sabbath Year: the name (Shemitah) never stands. Delivered ONLY at the
  institution's own verses under the text's own phrases: Exo 23:11 and
  Lev 25:4 ("seventh year"), Lev 25:5 ("year of complete rest"),
  Lev 26:34-35 (the land enjoying its "Sabbaths" — the missed sabbath
  years), Deu 15:1 ("seven years" debt release), Deu 15:9 ("year of
  release"), Deu 31:10 ("year of remission"), Neh 10:31 ("seventh year"),
  2Ch 36:21 (the land's "Sabbath rest").
- Year of Jubilee: "Jubilee" stands 19x, always the year. Marked at every
  mention.
- Purim: "Purim" stands 5x (Est 9). "Pur" — the lot the days are named
  from — is not the festival and is not marked.
- Hanukkah (Dedication): delivered as "Feast of Dedication" at its only
  verse, Joh 10:22 — exactly as the catalogue's note states.

No entry is held out entirely and no two entries are one festival:
Passover and Unleavened Bread stay separate mark sets (Luk 22:1 names
them together in speech, but they are distinct entries with distinct
observances, and each is pinned on its own phrase).

Matching is case-insensitive; the form recorded for each verse is the
word as the verse itself writes it, earliest in the verse where several
forms stand. Detail carried on each tag is the catalogue's "type" (its
category field).
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORM = {  # entry name -> surface forms that genuinely name the festival
 "Passover (Pesach)": ["Passover"],
 "Unleavened Bread (Chag HaMatzot)": ["Feast of Unleavened Bread"],
 "Firstfruits (Bikkurim)": ["firstfruits"],
 "Weeks/Pentecost (Shavuot)": ["Feast of Weeks", "Feast of Harvest", "Pentecost"],
 "Day of Atonement (Yom Kippur)": ["Day of Atonement"],
 "Tabernacles/Booths (Sukkot)": ["Feast of Tabernacles", "Feast of Ingathering"],
 "Sabbath (Shabbat)": ["Sabbath", "Sabbaths"],
 "New Moon (Rosh Chodesh)": ["New Moon", "New Moons"],
 "Year of Jubilee (Yovel)": ["Jubilee"],
 "Purim": ["Purim"],
 "Hanukkah (Dedication)": ["Feast of Dedication"],
}
EXCLUDE_VERSES = {  # name -> set of (book, chapter, verse) held apart
 "Firstfruits (Bikkurim)": {("DEU", 21, 17), ("PSA", 105, 36), ("JER", 2, 3),
               ("HOS", 9, 10), ("ROM", 8, 23), ("1CO", 15, 20),
               ("1CO", 15, 23), ("JAS", 1, 18), ("REV", 14, 4)},
}
ONLY_FORMS = {  # name -> {(book, chapter, verse): surface}: mark only these verses
 "Unleavened Bread (Chag HaMatzot)": {("LUK", 22, 7): "Unleavened Bread"},
 "Trumpets (Yom Teruah)": {("LEV", 23, 24): "trumpet blasts",
               ("NUM", 29, 1): "sound the trumpets"},
 "Eighth Day Assembly (Shemini Atzeret)": {("LEV", 23, 36): "eighth day",
               ("LEV", 23, 39): "eighth day", ("NUM", 29, 35): "eighth day",
               ("NEH", 8, 18): "eighth day"},
 "Sabbath Year (Shemitah)": {("EXO", 23, 11): "seventh year",
               ("LEV", 25, 4): "seventh year",
               ("LEV", 25, 5): "year of complete rest",
               ("LEV", 26, 34): "Sabbaths", ("LEV", 26, 35): "Sabbaths",
               ("DEU", 15, 1): "seven years", ("DEU", 15, 9): "year of release",
               ("DEU", 31, 10): "year of remission",
               ("NEH", 10, 31): "seventh year", ("2CH", 36, 21): "Sabbath rest"},
}
MERGED = {}
HOLD_OUT = set()

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jas","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

cat = json.loads((ROOT/"public/data/catalogues/festivals.json").read_text())
by_name = {}
for p in cat["festivals"] + cat.get("post_exilic_festivals", []):
    by_name.setdefault(p["name"], p)

def verse_text(code, ch, v):
    for vs in books[code]["chapters"][str(ch)]:
        if vs["v"] == v: return vs["text"]
    return ""

results, empty = {}, {}
for name, p in by_name.items():
    if name in HOLD_OUT or name in MERGED: continue
    found = {}  # (code, ch, v) -> surface as written in that verse
    pats = [re.compile(r"\b" + re.escape(s) + r"\b", re.IGNORECASE)
            for s in FORM.get(name, [])]
    if pats:
        for code, d in books.items():
            for chs, vs in d["chapters"].items():
                ch = int(chs)
                for v in vs:
                    if (code, ch, v["v"]) in EXCLUDE_VERSES.get(name, set()):
                        continue
                    best = None
                    for pat in pats:
                        m = pat.search(v["text"])
                        if m and (best is None or m.start() < best.start()
                                  or (m.start() == best.start()
                                      and len(m.group(0)) > len(best.group(0)))):
                            best = m
                    if best: found[(code, ch, v["v"])] = best.group(0)
    for (code, ch, v), surface in ONLY_FORMS.get(name, {}).items():
        m = re.search(r"\b" + re.escape(surface) + r"\b",
                      verse_text(code, ch, v), re.IGNORECASE)
        if m: found[(code, ch, v)] = m.group(0)
    refs = sorted(found, key=lambda r: (order[r[0]], r[1], r[2]))
    if refs: results[name] = (p, found, refs)
    else: empty[name] = p
for alias, target in MERGED.items():
    if target in results:
        results[alias] = (by_name[alias], results[target][1], results[target][2])
    else:
        empty[alias] = by_name[alias]
print("marked:", len([n for n in results if n not in MERGED]),
      "entries total tags:",
      sum(len(r[2]) for n, r in results.items() if n not in MERGED))
print("no deliverable mentions:", sorted(empty))
for name, (p, found, refs) in sorted(results.items()):
    if name in MERGED:
        print(f"  {name:38s} merged into {MERGED[name]} mark set: {len(refs)}")
    else:
        print(f"  {name:38s}: {len(refs)}")

for p in cat["festivals"] + cat.get("post_exilic_festivals", []):
    if p["name"] in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[p["name"]][2]]
(ROOT/"public/data/catalogues/festivals.json").write_text(json.dumps(cat, indent=1, ensure_ascii=False))

by_book = {}
for name, (p, found, refs) in results.items():
    if name in MERGED: continue
    detail = p.get("type", "")
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u2756", "kind": "Festivals", "name": name, "match": found[(c, ch, v)], "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != "Festivals"]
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
