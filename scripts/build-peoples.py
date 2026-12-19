#!/usr/bin/env python3
"""Peoples & cultures marking, reviewed 2026-12-19. Daniel's method: check the
supplied catalogue against the text first, implement only what the text
delivers.

Review of peoples_cultures.json (51 entries). The catalogue mixes four kinds
of entry, and they do not all deliver the same way:

- Named peoples and groups (gentilic or collective names that stand in the
  text): delivered at every genuine mention, below.
- 12 customs entries (Hospitality Laws, Levirate Marriage, Betrothal &
  Marriage, Kinsman-Redeemer, Burial & Mourning, Clean & Unclean, Firstborn
  Rights, Gleaning Rights, City of Refuge, Sandal Ceremony, Foot Washing,
  Anointing with Oil) are practices, not peoples: no people stands in the
  text under these names, so they are NOT word-marked (held out below).
- Essenes: the name never stands in the BSB text (0 mentions) and the
  catalogue entry itself carries no references. Not marked.
- "Samaritans (as Social Outcasts)" is the Samaritans entry again under a
  subclass heading: one mark set serves both entries (the Places Babylon
  and Mountains Olivet merges).

Surface-form rule for the named peoples: the gentilic forms (Moabites /
Moabite, Edomites / Edomite, ...) are what name the people. The bare
ancestor/land name (Moab, Edom, Canaan, Egypt, Assyria, Babylon, Persia,
Aram, Israel) is NOT marked for a people: it names the land or the man at
least as often, and the land forms already carry their Places marks. Where
BSB delivers a people under a different name than the catalogue's, the
text's name is used (the Beth-horon / En-gedi correction pattern):
- Babylonians: "Babylonians" stands only 3x (all Eze 23); the people stand
  throughout as "Chaldeans" (71x) / "Chaldean" (4x). No collision: where
  other versions call Daniel's astrologer class "Chaldeans", BSB writes
  "astrologers", so every BSB "Chaldeans" names the people.
- Phoenicians: "Phoenicians" never stands; BSB names the people "Sidonians"
  (13x; the singular never stands). Tyre-side mentions are phrases ("men of
  Tyre") and are not marked.
- Arameans (Syrians): BSB never writes "Syrians"; it writes "Arameans"
  (51x) / "Aramean" (13x) — the catalogue's own first name.
- Assyrians: only the plural stands (11x); "the Assyrian" never stands, and
  "Assyria" / "king of Assyria" is the land/empire form (Places).
- Proselytes: "proselyte(s)" never stands in BSB; the text delivers the
  class as "convert(s) to Judaism" at exactly four verses (Mat 23:15,
  Act 2:11, Act 6:5, Act 13:43). ONLY those four: the other "convert"
  verses (Rom 16:5, 1Co 16:15, 1Ti 3:6) are converts to Christ.
- Greeks (Hellenists): delivered as "Greeks" / "Greek". "Hellenists" never
  stands; BSB's Hellenists are the "Grecian Jews" (Act 6:1, 9:29) — Jews,
  not this entry. "Greek" naming the language is excluded verse by verse
  (Joh 19:20, Act 21:37, Rev 9:11).
- Israelites (Hebrews): "Israelites" (573x), "Hebrews" (20x), "Hebrew"
  (31x). "Hebrew" naming the language is excluded verse by verse (the
  Rabshakeh passages and the "in Hebrew is called" verses — 15 verses).
  Bare "Israel" is not marked: it is the patriarch, the land and the
  kingdom as often as the people, and the gentilic forms deliver the entry.
- Jews (Judeans): "Jews", "Jew", "Jewish", and "Judeans" (2Ki 25:25, its
  only occurrence).
- Zealots: the plural never stands; the entry is delivered by the singular
  epithet "Zealot", which stands exactly 4x, all of Simon (Mat 10:4,
  Mar 3:18, Luk 6:15, Act 1:13).
- Persians and Medes (one entry, two peoples): "Persians", "Persian",
  "Medes", "Mede" — the gentilics only; "Persia" / "Media" are the land.
- Ethiopians (Cushites): "Cushites", "Cushite", plus "Ethiopian(s)" where
  BSB uses it (Jer 13:23, Act 8:27).

Groups named by an office or class word (matched case-insensitively, the
verse's own form recorded):
- Scribes: "scribes" / "scribe" at every mention — the word always names
  the office (Ezra, Shaphan, Baruch; the army scribe of 2Ki 25:19 rides
  along as the same titled office).
- Levites: "Levites" / "Levite" / "Levitical" — the adjective's 15 uses
  all name the Levite order (Levitical priests, families, singers,
  priesthood, property).
- Priests (Kohanim): "priests" / "priest" at every mention (~800 verses).
  Breadth call, flagged: the word also names foreign priests (of Baal, of
  Midian, Melchizedek) — but it always names someone exercising the
  priesthood the entry describes, as Zion's poetic uses rode along in
  Mountains.
- Sanhedrin: the word stands 21x and names the council throughout.
- Tax Collectors (Publicans): the phrases "tax collectors" / "tax
  collector" throughout (Dan 11:20's prophesied tax collector rides along).

Subclasses — where the class word also names something else, the other
thing is held apart, as persons and towns were in Places:
- Shepherds: the singular is NOT marked — its 62 uses are mostly God
  (Psa 23:1, Isa 40:11), Christ (Joh 10), or a ruler, not the occupation.
  The plural is marked only where it names the occupation: the prophetic
  leader-metaphor chapters are excluded whole (Isa 56, 63; Jer 3, 6, 10,
  12, 22, 23, 25, 50; Eze 34; Zec 10, 11; Mic 5; Nah 3), plus three verses
  where the plural is not the class: 2Ki 10:12 (a place name, Beth-eked of
  the Shepherds), Act 20:28 and 1Pe 5:2 (the verb "be shepherds").
  18 verses remain (Genesis herdsmen at the well and before Pharaoh,
  Exo 2, 1Sa 25:7, Son 1:8, Isa 31:4, Jer 33:12, Amo 1:2, Zep 2:6, Luk 2).
- Lepers: "lepers" / "leper" / "leprous" — "leprous" stands only 5x, all
  of persons except Exo 4:6 (Moses' hand), which is excluded.
- Fishermen: "fishermen" and "fishers" (the "fishers of men" verses name
  the class to its own members; Jer 16:16's sent fishermen ride along).
- Widows and Orphans: "widows" / "widow" / "fatherless" / "orphans" /
  "orphan" — "fatherless" is BSB's usual rendering for the orphan
  (38 of the 45 orphan-side mentions). Joh 14:18 ("I will not leave you
  as orphans") rides along, flagged: the word names the class, used
  figuratively of the disciples.
- Slaves and Servants: delivered on the unambiguous class terms "slaves",
  "slave", "maidservant" (44x), "manservant" (10x). Bare "servant(s)" is
  NOT marked: the same word names court officials ("servants of Pharaoh"),
  honoured individuals ("Moses My servant"), the Servant of Isaiah, and
  polite self-reference ("your servant"), so the class cannot be marked
  by that word without tagging what the entry is not about.
- Sinners and Prostitutes: "sinners" / "sinner" at every mention — in the
  Gospels the recognised social label, elsewhere people characterised as
  sinners; both are the text's own use of the word. "prostitute(s)" is
  marked except where the word is a verb for idolatry or a personified
  city (the Nebo-god pattern): Exo 34:15,16; Lev 20:6; Num 15:39;
  Deu 31:16; 2Ch 21:11,13; Isa 23:17 (Tyre), 57:3; Jer 2:20, 3:3, 3:6;
  Eze 16 and 23 (Jerusalem and Samaria personified); Hos 4:15; Mic 1:7;
  Rev 17, 19:2 (Babylon personified). Hos 1:2 (Gomer) is kept: a real
  woman in a symbolic marriage.
- God-Fearers: no single surface names this class — BSB calls Jews and
  Israelite elders "God-fearing" too (Exo 18:21, Act 2:5, Act 8:2). The
  class of Gentile sympathisers stands under its phrases at eight Acts
  verses, marked ONLY there (the Nebo / pools precedent): Act 10:2 and
  10:22 ("God-fearing", Cornelius), Act 13:16 and 13:26 ("Gentiles who
  fear God"), Act 16:14 and 18:7 ("a worshiper of God", Lydia and Titus
  Justus), Act 17:4 ("God-fearing Greeks"), Act 17:17 ("God-fearing
  Gentiles"). Act 8:27 (the Ethiopian eunuch, in the catalogue's refs)
  carries no class word and is not pinned — nothing pinned by invention.

Matching is case-insensitive for the class words; the form recorded for
each verse is the word as the verse itself writes it, earliest in the
verse where several forms stand.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORM = {  # entry name -> surface forms that genuinely name the people
 "Israelites (Hebrews)": ["Israelites", "Hebrews", "Hebrew"],
 "Jews (Judeans)": ["Jews", "Jew", "Jewish", "Judeans"],
 "Egyptians": ["Egyptians", "Egyptian"],
 "Canaanites": ["Canaanites", "Canaanite"],
 "Philistines": ["Philistines", "Philistine"],
 "Assyrians": ["Assyrians"],
 "Babylonians": ["Babylonians", "Chaldeans", "Chaldean"],
 "Persians and Medes": ["Persians", "Persian", "Medes", "Mede"],
 "Moabites": ["Moabites", "Moabite"],
 "Ammonites": ["Ammonites", "Ammonite"],
 "Edomites": ["Edomites", "Edomite"],
 "Midianites": ["Midianites", "Midianite"],
 "Amalekites": ["Amalekites", "Amalekite"],
 "Phoenicians": ["Sidonians"],
 "Arameans (Syrians)": ["Arameans", "Aramean"],
 "Pharisees": ["Pharisees", "Pharisee"],
 "Sadducees": ["Sadducees"],
 "Zealots": ["Zealot"],
 "Scribes": ["scribes", "scribe"],
 "Levites": ["Levites", "Levite", "Levitical"],
 "Priests (Kohanim)": ["priests", "priest"],
 "Sanhedrin": ["Sanhedrin"],
 "Herodians": ["Herodians"],
 "Romans": ["Romans", "Roman"],
 "Greeks (Hellenists)": ["Greeks", "Greek"],
 "Samaritans": ["Samaritans", "Samaritan"],
 "Ishmaelites": ["Ishmaelites", "Ishmaelite"],
 "Ethiopians (Cushites)": ["Cushites", "Cushite", "Ethiopians", "Ethiopian"],
 "Tax Collectors (Publicans)": ["tax collectors", "tax collector"],
 "Shepherds": ["shepherds"],
 "Lepers (Those with Skin Diseases)": ["lepers", "leper", "leprous"],
 "Fishermen": ["fishermen", "fishers"],
 "Widows and Orphans": ["widows", "widow", "fatherless", "orphans", "orphan"],
 "Slaves and Servants": ["slaves", "slave", "maidservant", "manservant"],
 "Sinners and Prostitutes": ["sinners", "sinner", "prostitutes", "prostitute"],
}
EXCLUDE = {  # name -> set of (book, chapter) where the string is not this people
 "Shepherds": {("ISA", 56), ("ISA", 63), ("JER", 3), ("JER", 6), ("JER", 10),
               ("JER", 12), ("JER", 22), ("JER", 23), ("JER", 25), ("JER", 50),
               ("EZK", 34), ("ZEC", 10), ("ZEC", 11), ("MIC", 5), ("NAM", 3)},
}
EXCLUDE_VERSES = {  # name -> set of (book, chapter, verse) held apart
 "Israelites (Hebrews)": {("2KI", 18, 26), ("2KI", 18, 28), ("2CH", 32, 18),
               ("ISA", 36, 11), ("ISA", 36, 13), ("JHN", 5, 2), ("JHN", 19, 13),
               ("JHN", 19, 17), ("JHN", 19, 20), ("JHN", 20, 16),
               ("ACT", 21, 40), ("ACT", 22, 2), ("ACT", 26, 14),
               ("REV", 9, 11), ("REV", 16, 16)},  # "Hebrew" = the language
 "Greeks (Hellenists)": {("JHN", 19, 20), ("ACT", 21, 37),
               ("REV", 9, 11)},  # "Greek" = the language
 "Shepherds": {("2KI", 10, 12), ("ACT", 20, 28), ("1PE", 5, 2)},
 "Lepers (Those with Skin Diseases)": {("EXO", 4, 6)},  # Moses' hand
 "Sinners and Prostitutes": {("EXO", 34, 15), ("EXO", 34, 16), ("LEV", 20, 6),
               ("NUM", 15, 39), ("DEU", 31, 16), ("2CH", 21, 11), ("2CH", 21, 13),
               ("ISA", 23, 17), ("ISA", 57, 3), ("JER", 2, 20), ("JER", 3, 3),
               ("JER", 3, 6), ("EZK", 16, 17), ("EZK", 16, 30), ("EZK", 16, 31),
               ("EZK", 16, 33), ("EZK", 16, 35), ("EZK", 23, 43), ("EZK", 23, 44),
               ("HOS", 4, 15), ("MIC", 1, 7), ("REV", 17, 1), ("REV", 17, 5),
               ("REV", 17, 15), ("REV", 17, 16), ("REV", 19, 2)},
}
ONLY_FORMS = {  # name -> {(book, chapter, verse): surface}: mark only these verses
 "Proselytes (Converts to Judaism)": {("MAT", 23, 15): "convert",
               ("ACT", 2, 11): "converts", ("ACT", 6, 5): "convert",
               ("ACT", 13, 43): "converts"},
 "God-Fearers": {("ACT", 10, 2): "God-fearing", ("ACT", 10, 22): "God-fearing",
               ("ACT", 13, 16): "fear God", ("ACT", 13, 26): "fear God",
               ("ACT", 16, 14): "worshiper of God", ("ACT", 17, 4): "God-fearing",
               ("ACT", 17, 17): "God-fearing", ("ACT", 18, 7): "worshiper of God"},
}
MERGED = {"Samaritans (as Social Outcasts)": "Samaritans"}
HOLD_OUT = {"Essenes", "Hospitality Laws", "Levirate Marriage",
            "Betrothal & Marriage", "Kinsman-Redeemer (Goel)",
            "Burial & Mourning", "Clean & Unclean (Purity Laws)",
            "Firstborn Rights (Birthright)", "Gleaning Rights",
            "City of Refuge", "Sandal Ceremony", "Foot Washing",
            "Anointing with Oil"}

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jas","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

cat = json.loads((ROOT/"public/data/catalogues/peoples_cultures.json").read_text())
by_name = {}
for p in cat["peoples"]:
    by_name.setdefault(p["name"], p)

def verse_text(code, ch, v):
    for vs in books[code]["chapters"][str(ch)]:
        if vs["v"] == v: return vs["text"]
    return ""

results, empty = {}, {}
for name, p in by_name.items():
    if name in HOLD_OUT or name in MERGED: continue
    found = {}  # (code, ch, v) -> surface as written in that verse
    if name in ONLY_FORMS:
        for (code, ch, v), surface in ONLY_FORMS[name].items():
            m = re.search(r"\b" + re.escape(surface) + r"\b",
                          verse_text(code, ch, v), re.IGNORECASE)
            if m: found[(code, ch, v)] = m.group(0)
    else:
        pats = [re.compile(r"\b" + re.escape(s) + r"\b", re.IGNORECASE)
                for s in FORM[name]]
        for code, d in books.items():
            for chs, vs in d["chapters"].items():
                ch = int(chs)
                if (code, ch) in EXCLUDE.get(name, set()): continue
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
    refs = sorted(found, key=lambda r: (order[r[0]], r[1], r[2]))
    if refs: results[name] = (p, found, refs)
    else: empty[name] = p
for alias, target in MERGED.items():
    if target in results:
        results[alias] = (by_name[alias], results[target][1], results[target][2])
    else:
        empty[alias] = by_name[alias]
print("marked:", len([n for n in results if n not in MERGED]),
      "entries (+" + str(len(MERGED)) + " merged) total tags:",
      sum(len(r[2]) for n, r in results.items() if n not in MERGED))
print("no deliverable mentions:", sorted(empty))
for name, (p, found, refs) in sorted(results.items()):
    if name in MERGED:
        print(f"  {name:38s} merged into {MERGED[name]} mark set: {len(refs)}")
    else:
        print(f"  {name:38s}: {len(refs)}")

for p in cat["peoples"]:
    if p["name"] in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[p["name"]][2]]
(ROOT/"public/data/catalogues/peoples_cultures.json").write_text(json.dumps(cat, indent=1))

by_book = {}
for name, (p, found, refs) in results.items():
    if name in MERGED: continue
    detail = p.get("category", "")
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u265F", "kind": "Peoples", "name": name, "match": found[(c, ch, v)], "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != "Peoples"]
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
