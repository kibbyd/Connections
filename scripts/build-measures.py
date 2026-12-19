#!/usr/bin/env python3
"""Measures marking, reviewed 2026-12-19. Daniel's method: check the
supplied catalogue against the text first, implement only what the text
delivers.

Review of biblical_measures.json (49 entries). The catalogue lists some
units twice — once as a weight and once as a currency (Gerah, Bekah,
Shekel of Silver / Shekel of Gold beside Shekel, Mina beside Mina
(Maneh), Talent of Silver / Talent of Gold beside Talent) — and lists
the kor twice (Homer (Kor) for dry goods, Cor for liquids). One word in
the text names the one unit, so each such group shares ONE mark set
under the weight/dry entry (the Places Babylon and Mountains Olivet
merges); every entry in the group carries the shared references.

What the BSB text delivers, per entry:

Length
- Cubit: "cubit(s)" at every mention (161 verses). Held apart: the three
  long-cubit verses of Ezekiel (40:5, 41:8, 43:13), where the unit in
  view is the long cubit — they carry the Long Cubit mark instead.
- Long Cubit (Royal): delivered ONLY at Eze 40:5, 41:8, 43:13, the only
  verses where "long cubits" stands.
- Span: "span" names the measure at Exo 28:16, Exo 39:9, 1Sa 17:4,
  Isa 40:12 (the span of God's hand — the unit itself, used of God;
  kept and flagged) and Eze 43:13 ("a rim of one span"). Held apart:
  Psa 61:6 (the verb "span"), Isa 23:15 ("the span of a king's life" —
  a lifespan, not the unit), Act 1:3 ("a span of forty days" — a
  duration idiom, not the unit).
- Handbreadth: "handbreadth(s)" at every mention (8 verses); Psa 39:5's
  days "as handbreadths" names the unit used figuratively and rides
  along (the Zion breadth precedent).
- Finger: the word is a body part everywhere except Jer 52:21, where
  "four fingers thick" is a thickness in fingers. Delivered ONLY there.
- Reed (Rod): BSB never writes "measuring reed"; it writes "measuring
  rod" — the reed of six cubits under its BSB name. "measuring rod"
  stands 5x (Eze 40:3, 40:5, 42:16; Rev 11:1, 21:15), always the
  measuring instrument. Bare "reed" is the plant or a splintered staff
  and is never marked.
- Fathom: the verb "fathom" (Job, Ecclesiastes, 1Co 13:2) is not the
  measure. The plural "fathoms" stands once, Act 27:28 (the two
  soundings). Marked there.
- Stadion (Furlong): BSB writes "stadia" at Rev 14:20 and Rev 21:16,
  and renders the same Greek measure "miles" at the catalogue's own
  references Luk 24:13 and Joh 6:19, and at Joh 11:18. Delivered on
  both forms. Mat 5:41 is held apart — its "mile" is the Roman mile.
- Roman Mile: delivered ONLY at Mat 5:41, the one verse where BSB's
  "mile" renders the milion; the other "miles" verses are stadia.
- Sabbath Day's Journey: the phrase stands once, Act 1:12. Marked there.
- Day's Journey: the text's forms are "a day's journey" (Num 11:31,
  1Ki 19:4), "three-day journey" (Gen 30:36, Exo 3:18, 5:3, 8:27,
  Num 10:33, Jon 3:3) and "eleven-day journey" (Deu 1:2). Act 1:12 is
  held apart — its journey phrase is the Sabbath day's journey.

Dry volume
- Omer: "omer(s)" at every mention (6 verses, all Exo 16).
- Seah: "seah(s)" stands 6x (Gen 18:6, 1Sa 25:18, 1Ki 18:32, 2Ki 7).
  The catalogue's NT reference renders the same measure "three
  measures of flour" — delivered ONLY at Mat 13:33 and Luk 13:21 under
  that phrase (the Festivals Trumpets precedent).
- Ephah: "ephah(s)" at every mention except where Ephah is a person:
  Gen 25:4 and 1Ch 1:33 (the son of Midian), 1Ch 2:46 and 2:47 (the
  concubine of Caleb, the son of Jahdai), Isa 60:6 (the people/land
  paired with Midian). 44 verses marked.
- Lethek (Half Homer): BSB writes the name "lethech" — the form
  correction (the Beth-horon / En-gedi pattern). Hos 3:2 only.
- Homer (Kor): "homer(s)" and "cor(s)" — one unit under its two names;
  the liquid Cor entry shares this mark set. Luk 16:6-7 (a catalogue
  reference for both Bath and this entry) renders the units "measures"
  and is not delivered — the word there names no unit.
- Cab (Kab): "cab" stands once, 2Ki 6:25 ("a quarter cab"). Marked.

Liquid volume
- Log: "log" is the measure at Lev 14:10, 12, 15, 21, 24. Held apart:
  Exo 15:25 and 2Ki 6:2, where the log is a piece of wood (the tree
  shown to Moses; building timber at the Jordan).
- Hin: "hin(s)" at every mention (19 verses).
- Bath: "bath(s)" at every mention except the names Bath-shua
  (1Ch 2:3) and Bath-rabbim (Sng 7:4), which the hyphen lets the bare
  word touch. 11 verses marked. Luk 16:6 not delivered (see Homer).
- Metretes (Firkin): the name never stands; BSB renders the quantity at
  the catalogue's one reference as "twenty or thirty gallons".
  Delivered ONLY at Joh 2:6 under "gallons".

Weight and currency (merged groups as above)
- Gerah: "gerah(s)" at every mention (5 verses).
- Bekah (Half Shekel): BSB writes "beka" — form correction. Gen 24:22
  and Exo 38:26.
- Shekel: "shekel(s)" at every mention (95 verses); the Shekel of
  Silver and Shekel of Gold entries share this set — their phrases
  ("shekels of silver", "shekels of gold") are this word at work.
- Mina (Maneh): "mina(s)" at every mention (10 verses), including the
  parable of the minas (Luk 19) — the coin in story form; the currency
  Mina entry shares the set.
- Talent: "talent(s)" at every mention (45 verses), including the
  parables of Mat 18 and Mat 25 — the talent there is the money-weight
  itself in story form, as the minas are; flagged as the breadth call
  of this catalogue. Talent of Silver and Talent of Gold share the set.
- Litra (Roman Pound): BSB renders the litra "a pint" at Joh 12:3 and
  "pounds" (seventy-five of them, for the hundred litrai) at
  Joh 19:39. Delivered ONLY at those two verses under the text's own
  words. Rev 16:21's "hundred pounds" is a talent-weight in BSB's
  rendering, not the litra, and is not marked.
- Lepton (Mite): the name never stands. BSB delivers the widow's coins
  as "two small copper coins" at Mar 12:42 and Luk 21:2, and the
  lepton itself as "the very last penny" at Luk 12:59. Delivered ONLY
  at those three verses under the text's own phrases.
- Quadrans (Farthing): BSB renders it "the last penny" at Mat 5:26 —
  delivered ONLY there. The catalogue's other reference, Mar 12:42,
  names no quadrans in BSB (the coins there are the lepta, above).
- Assarion (Penny): BSB's "penny" is the assarion at Mat 10:29 and
  Luk 12:6 ("two pennies") — delivered ONLY at those two verses. The
  "penny" of Mat 5:26 is the quadrans and of Luk 12:59 the lepton;
  each penny-verse is assigned to its own coin, none double-marked.
- Denarius: "denarius" / "denarii" at every mention (16 verses).
- Drachma: BSB renders it "silver coins" at Luk 15:8 and "my lost coin"
  at Luk 15:9. Delivered ONLY at those two verses under the text's own
  words.
- Didrachmon (Half Shekel): BSB writes "two-drachma" — Mat 17:24 only.
- Stater (Shekel): BSB writes "a four-drachma coin" — Mat 17:27 only,
  under that phrase.

Time
- Watch (Night): delivered on the phrases that name a night division:
  "morning watch" (Exo 14:24, 1Sa 11:11), "middle watch" (Jdg 7:19),
  "watch of the night" (Psa 90:4, Mat 14:25, Mat 24:43, Mar 6:48,
  Luk 12:38) and "watches of the night" (Psa 63:6, Lam 2:19) —
  10 verses. Mar 13:35 (a catalogue reference) lists the watches
  without the word "watch" and is not delivered. "Keep watch",
  "watchman" and guard-duty uses are never marked.
- Hour: "hour(s)" stands in 82 verses and names the unit at 48 of
  them — clock hours, durations ("one hour", "half an hour", "about
  an hour later") and time points ("that very hour"). Held apart, two
  groups:
  (a) verses whose only hour is one of the named hours — third, sixth
      or ninth — which carry the named-hour entries below instead
      (15 verses; Act 10:30's only hour is "this, the ninth hour", so
      it belongs to the Ninth Hour alone);
  (b) the appointed-time idiom, where "the hour" is Jesus' appointed
      time or an appointed epoch, not the unit: Joh 2:4, 5:25, 5:28,
      7:30, 8:20, 12:23, 12:27, 13:1, 16:4, 16:25, 16:32, 17:1,
      Mat 26:45, Mar 14:35, Mar 14:41, Luk 22:53, Rom 13:11,
      1Jn 2:18, Rev 14:7 (19 verses). Rev 3:10's "hour of testing" is
      kept, flagged: a defined coming period the text measures as an
      hour.
- Third Hour: "third hour" at Mat 20:3, Mar 15:25, Act 2:15 and
  Act 23:23 ("of the night").
- Sixth Hour: "sixth hour" at Mat 20:5, Mat 27:45, Mar 15:33,
  Luk 23:44, Joh 4:6, Joh 19:14, Act 10:9.
- Ninth Hour: "ninth hour" at Mat 20:5, Mat 27:45, Mat 27:46,
  Mar 15:33, Mar 15:34, Luk 23:44, Act 3:1, Act 10:3, Act 10:30
  (Mat 27:45, Mar 15:33 and Luk 23:44 run "from the sixth hour until
  the ninth hour" and carry both named-hour marks).

Area
- Yoke (Acre): BSB renders the tsemed "acre(s)" at exactly the
  catalogue's two references: 1Sa 14:14 ("half an acre") and
  Isa 5:10 ("ten acres"). Delivered ONLY there.
- Cubit Squared: HELD OUT. No area word stands in the text — its one
  reference (1Ki 6:2) gives the temple's size in cubits of length and
  width; there is no surface form to mark, and none is invented. The
  entry stays in the catalogue index on its resolving reference (the
  Places Dan precedent).

Detail carried on each tag is the catalogue's own equivalence and
notes, composed from its metric / imperial / notes fields as given.
Matching is case-insensitive; the form recorded for each verse is the
word as the verse itself writes it, earliest in the verse where
several forms stand.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORM = {  # entry name -> surface forms that genuinely name the measure
 "Cubit": ["cubits", "cubit"],
 "Span": ["span"],
 "Handbreadth": ["handbreadths", "handbreadth"],
 "Reed (Rod)": ["measuring rod"],
 "Fathom": ["fathoms"],
 "Stadion (Furlong)": ["stadia", "miles", "mile"],
 "Sabbath Day's Journey": ["Sabbath day\u2019s journey", "Sabbath day's journey"],
 "Day's Journey": ["three-day journey", "eleven-day journey",
                   "day\u2019s journey", "day's journey"],
 "Omer": ["omers", "omer"],
 "Seah": ["seahs", "seah"],
 "Ephah": ["ephahs", "ephah"],
 "Lethek (Half Homer)": ["lethech"],
 "Homer (Kor)": ["homers", "homer", "cors", "cor"],
 "Cab (Kab)": ["cab"],
 "Log": ["log"],
 "Hin": ["hins", "hin"],
 "Bath": ["baths", "bath"],
 "Gerah": ["gerahs", "gerah"],
 "Bekah (Half Shekel)": ["beka"],
 "Shekel": ["shekels", "shekel"],
 "Mina (Maneh)": ["minas", "mina"],
 "Talent": ["talents", "talent"],
 "Denarius": ["denarii", "denarius"],
 "Didrachmon (Half Shekel)": ["two-drachma"],
 "Watch (Night)": ["watches of the night", "watch of the night",
                   "morning watch", "middle watch"],
 "Third Hour": ["third hour"],
 "Sixth Hour": ["sixth hour"],
 "Ninth Hour": ["ninth hour"],
}
EXCLUDE_VERSES = {  # name -> set of (book, chapter, verse) held apart
 "Cubit": {("EZK", 40, 5), ("EZK", 41, 8), ("EZK", 43, 13)},
 "Span": {("PSA", 61, 6), ("ISA", 23, 15), ("ACT", 1, 3)},
 "Stadion (Furlong)": {("MAT", 5, 41)},
 "Day's Journey": {("ACT", 1, 12)},
 "Ephah": {("GEN", 25, 4), ("1CH", 1, 33), ("1CH", 2, 46), ("1CH", 2, 47),
           ("ISA", 60, 6)},
 "Log": {("EXO", 15, 25), ("2KI", 6, 2)},
 "Bath": {("1CH", 2, 3), ("SNG", 7, 4)},
}
ONLY_FORMS = {  # name -> {(book, chapter, verse): surface}: mark only these verses
 "Long Cubit (Royal)": {("EZK", 40, 5): "long cubits",
               ("EZK", 41, 8): "long cubits", ("EZK", 43, 13): "long cubits"},
 "Finger": {("JER", 52, 21): "fingers"},
 "Roman Mile": {("MAT", 5, 41): "mile"},
 "Seah": {("MAT", 13, 33): "measures of flour",
               ("LUK", 13, 21): "measures of flour"},
 "Metretes (Firkin)": {("JHN", 2, 6): "gallons"},
 "Litra (Roman Pound)": {("JHN", 12, 3): "pint", ("JHN", 19, 39): "pounds"},
 "Lepton (Mite)": {("MRK", 12, 42): "small copper coins",
               ("LUK", 21, 2): "small copper coins",
               ("LUK", 12, 59): "penny"},
 "Quadrans (Farthing)": {("MAT", 5, 26): "penny"},
 "Assarion (Penny)": {("MAT", 10, 29): "penny", ("LUK", 12, 6): "pennies"},
 "Drachma": {("LUK", 15, 8): "silver coins", ("LUK", 15, 9): "coin"},
 "Stater (Shekel)": {("MAT", 17, 27): "four-drachma coin"},
 "Yoke (Acre)": {("1SA", 14, 14): "acre", ("ISA", 5, 10): "acres"},
}
# (name, category) of an alias entry -> (name, category) of the entry
# whose mark set it shares
MERGED = {
 ("Gerah", "currency"): ("Gerah", "weight"),
 ("Bekah", "currency"): ("Bekah (Half Shekel)", "weight"),
 ("Shekel of Silver", "currency"): ("Shekel", "weight"),
 ("Shekel of Gold", "currency"): ("Shekel", "weight"),
 ("Mina", "currency"): ("Mina (Maneh)", "weight"),
 ("Talent of Silver", "currency"): ("Talent", "weight"),
 ("Talent of Gold", "currency"): ("Talent", "weight"),
 ("Cor", "volume_liquid"): ("Homer (Kor)", "volume_dry"),
}
HOLD_OUT = {("Cubit Squared", "area")}
HOUR_IDIOM = {("JHN", 2, 4), ("JHN", 5, 25), ("JHN", 5, 28), ("JHN", 7, 30),
              ("JHN", 8, 20), ("JHN", 12, 23), ("JHN", 12, 27), ("JHN", 13, 1),
              ("JHN", 16, 4), ("JHN", 16, 25), ("JHN", 16, 32),
              ("JHN", 17, 1), ("MAT", 26, 45), ("MRK", 14, 35), ("MRK", 14, 41),
              ("LUK", 22, 53), ("ROM", 13, 11), ("1JN", 2, 18), ("REV", 14, 7)}
NAMED_HOUR = {"third", "sixth", "ninth"}

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jas","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

cat = json.loads((ROOT/"public/data/catalogues/biblical_measures.json").read_text())
entries = cat["measures"]
by_key = {(p["name"], p["category"]): p for p in entries}

def detail_of(p):
    parts = []
    if p.get("metric") is not None:
        parts.append(f"{p['metric']} {p['metric_unit']}")
    if p.get("imperial") is not None and p.get("imperial_unit") != p.get("metric_unit"):
        parts.append(f"{p['imperial']} {p['imperial_unit']}")
    equiv = parts[0] + (f" ({parts[1]})" if len(parts) > 1 else "") if parts else ""
    notes = p.get("notes", "")
    return f"\u2248{equiv} \u2014 {notes}" if equiv else notes

def verse_text(code, ch, v):
    for vs in books[code]["chapters"][str(ch)]:
        if vs["v"] == v: return vs["text"]
    return ""

hour_pat = re.compile(r"\bhours?\b", re.IGNORECASE)
def hour_found():
    """Generic Hour: mark a verse when some 'hour' in it is not one of the
    named hours; the recorded form is that plain hour as written."""
    found = {}
    for code, d in books.items():
        for chs, vs in d["chapters"].items():
            ch = int(chs)
            for v in vs:
                if (code, ch, v["v"]) in HOUR_IDIOM: continue
                for m in hour_pat.finditer(v["text"]):
                    before = re.search(r"(\w+)\s+$", v["text"][:m.start()])
                    if before and before.group(1).lower() in NAMED_HOUR:
                        continue
                    found[(code, ch, v["v"])] = m.group(0)
                    break
    return found

results, empty = {}, {}
primaries = []
for p in entries:
    key = (p["name"], p["category"])
    if key in HOLD_OUT or key in MERGED: continue
    primaries.append(key)
for key in primaries:
    p = by_key[key]
    name = p["name"]
    found = {}
    if name == "Hour":
        found = hour_found()
    else:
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
    if refs: results[key] = (p, found, refs)
    else: empty[key] = p
for alias, target in MERGED.items():
    if target in results:
        results[alias] = (by_key[alias], results[target][1], results[target][2])
    else:
        empty[alias] = by_key[alias]
print("marked:", len([k for k in results if k not in MERGED]),
      "entries (+" + str(len(MERGED)) + " merged) total tags:",
      sum(len(r[2]) for k, r in results.items() if k not in MERGED))
print("no deliverable mentions:", sorted(empty))
for key, (p, found, refs) in sorted(results.items()):
    if key in MERGED:
        print(f"  {p['name']:28s} [{p['category']}] merged into {MERGED[key][0]} mark set: {len(refs)}")
    else:
        print(f"  {p['name']:28s} [{p['category']}]: {len(refs)}")

for p in entries:
    key = (p["name"], p["category"])
    if key in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[key][2]]
(ROOT/"public/data/catalogues/biblical_measures.json").write_text(json.dumps(cat, indent=1, ensure_ascii=False))

by_book = {}
for key, (p, found, refs) in results.items():
    if key in MERGED: continue
    detail = detail_of(p)
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u2696", "kind": "Measures", "name": p["name"], "match": found[(c, ch, v)], "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != "Measures"]
        if len(kept) != len(d[ch]): changed = True
        d[ch] = kept
        if not d[ch]: del d[ch]
    for ch, entries_ in by_book.get(code, {}).items():
        d.setdefault(ch, []).extend(entries_)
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
