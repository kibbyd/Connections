#!/usr/bin/env python3
"""Definitions marking, reviewed 2026-12-19. Daniel's method: check the
supplied catalogue against the text first, implement only what the text
delivers.

Review of definitions.json (67 entries). Each entry names a term, gives
its Strong's word, and defines it by quoting scripture (the quoted texts
are ESV wordings; the app text is BSB, so every surface form below was
checked against BSB, not against the catalogue's quotations). The mark
is the term itself standing in the BSB text. Detail carried on each tag
is the catalogue's own definition text, verbatim, composed from its
scripture_definitions as "text (verse)" — nothing rewritten, nothing
added.

THE FLOOD QUESTION, answered per entry below with counts. This
catalogue's terms are core vocabulary, so several entries are large by
design — the mark is the term, and the term is common. The largest:
Sin 670, Righteousness 261, Faith 229, Love (agape, NT) 233,
Love (ahavah, OT) 207, Wisdom 198, Steadfast Love 187, The Flesh 179,
Hope 172, The World (NT) 165, Peace (shalom, OT) 156, Truth 146,
Grace 127, The Church 108, Gospel 97, Peace (eirene, NT) 90.
Each is flagged again in the delivery report. Where a word's mentions
split between the defined sense and another sense, the precedents of
the earlier catalogues govern: phrase pinning, ONLY-restriction to the
verses where the defined sense stands, EXCLUDE lists, and masking of a
longer phrase that merely contains the word. Nothing is marked where
the word does not carry the defined sense.

Language split where two entries share one English word (the
catalogue's own Strong's numbers draw the line, and the testaments are
where the two languages run):
- Love (agape) G0026 takes the NT forms of love; Love (ahavah) H0160
  takes the OT forms. In both, the word "loving" inside BSB's chesed
  phrase "loving devotion" is masked out first — it belongs to
  Steadfast Love, not to either love entry.
- Peace G1515 (eirene) takes NT "peace"; Peace (shalom) H7965 takes
  OT "peace", with "peace offerings" (the shelamim sacrifices, a
  different thing) and the "hold/held ... peace" idiom (= be silent)
  masked out: 156 of 236 OT verses remain.

Breadth calls (the word always names the thing, so every mention is
marked — the Priests / Sabbath / Zion precedent):
- Sin: sin/sins/sinned/sinning/sinful at 670 verses. sinner/sinners
  are NOT here — Peoples already marks them as the people.
- Righteousness (261), Truth (146; "truthful" is a different form and
  is not marked), Hope family (172), Grace (127; "gracious" not
  marked), Gospel (97), The Church (108), Judgment (224 — mishpat:
  God's judgments, decisions and ordinances, including the
  "breastpiece of judgment" named for it), The Flesh (179 — literal
  flesh and "all flesh" ride along; the word always names flesh),
  Redemption (27 — Leviticus 25's land and family redemption is the
  same goel institution), The Mystery (34 — Daniel's revealed secrets
  ride along), Confession family (50).

Delimitations and BSB-form corrections:
- Faith (pistis): NT "faith" at every mention (228) plus Hab 2:4.
  The other 12 OT stands of "faith" are all "break/breach of faith"
  (ma'al, treachery — Exo 21:8, Deu 32:51, Jos 22, Mal 2...) and do
  not carry the defined sense; held apart.
- Steadfast Love (chesed): BSB renders chesed "loving devotion"
  (186 verses) — that phrase is the surface form, plus the one verse
  where BSB itself writes "steadfast love" (Psa 144:2). 187 tags.
- Wisdom: "wisdom" at every mention except Jas 3:15 and Jas 3:17,
  which the two specific wisdom entries below carry (the Measures
  named-hours precedent). 198 tags.
- Fear of the LORD: the phrase stands 22x (BSB more often uses the
  verb "fear the LORD", which is not the defined noun phrase).
- Repentance: the noun only (22); the verb family "repent..." (49)
  is not the metanoia noun and is not marked.
- Blessed / Happy (esher, H0835): delivered OT-only on the beatitude
  forms "blessed is / blessed are" (46) — the forms that pronounce
  the happy state over a person. Held apart: "Blessed be..." (the
  barak formula, a different word) and the NT beatitudes (Mat 5 etc.),
  which are makarios, a different word with no entry of its own.
- The World (kosmos): NT "world" only (165). OT "world" (40) is
  tebel, the earth as place, not the kosmos the entry defines.
- Fellowship: "fellowship" with "fellowship offerings" masked out
  (the peace-offering name, not koinonia): 13 verses.
- Abide (menO): the "abide" family stands 22x and is marked; but at
  the entry's own defining verses BSB renders menO "remain", so
  Joh 15:4 ("Remain"), Joh 15:5 ("remains") and 1Jo 2:28 ("remain")
  are pinned ONLY under the text's own words (the Festivals Trumpets
  precedent). 25 tags.
- Baptism: the whole word family (baptism/baptisms/baptize/
  baptizes/baptized/baptizing), 70 verses; "Baptist" is a title,
  not the rite, and is not a form.
- The LORD is My Shepherd: "my shepherd" except Isa 44:28 (Cyrus is
  God's "My shepherd") and Zec 13:7 (God's companion, struck) —
  neither is the LORD being the speaker's shepherd. Gen 48:15 and
  Psa 23:1 remain.
- The LORD is My Rock: "my rock" at all 16 mentions — every one
  names God.

Phrase entries (the phrase is the term; marked wherever it stands):
God is Love (1Jo 4:8, 4:16), God is Light (1Jo 1:5), God is Spirit
(Joh 4:24 — BSB capitalises "Spirit"), Eternal Life (43), Fruit of
the Spirit (Gal 5:22 only), Wages of Sin (Rom 6:23 only), The Lord's
Supper (1Co 11:20 only), Born Again (3), God is Jealous ("a jealous
God", 6), This is the Antichrist ("antichrist(s)", the word's only
4 verses), I AM the Bread of Life (Joh 6:35, 6:48), I AM the Good
Shepherd (Joh 10:11, 10:14), I AM the Light of the World (Joh 8:12,
9:5 — Mat 5:14 excluded: there the disciples, not Jesus, are called
the light of the world).

ONLY-restricted entries (the term has no delimitable surface form in
BSB, so it is delivered only at the verses where the defined sense
itself stands, under the text's own words — the Trumpets / Eighth
Day / penny-verse precedent):
- The Word (logos): "word" stands 601x in every sense. ONLY Joh 1:1
  and Joh 1:14, the entry's references, on "the Word". (Rev 19:13
  "Word of God" and 1Jo 1:1 "Word of life" are not catalogue
  references and are not marked.)
- The Way: ONLY Joh 14:6 ("the way") and the six Acts verses where
  BSB capitalises the movement's name "the Way" (Act 9:2, 19:9,
  19:23, 22:4 — "this Way" — 24:14, 24:22).
- The Life: ONLY Joh 14:6 and Joh 11:25, on "the life".
- I AM (ego eimi): "I am" is unmarkable in general. ONLY the entry's
  references: Joh 8:58 ("I am") and Joh 8:24 ("I am He").
- I AM the Door: BSB renders thyra "gate", not "door". ONLY Joh 10:7
  and Joh 10:9, on "the gate".
- I AM the True Vine: ONLY Joh 15:1 ("true vine") and Joh 15:5
  ("the vine").
- I AM the Resurrection and the Life: the phrase stands once,
  Joh 11:25 (delivered by form).
- God is a Consuming Fire: ONLY Deu 4:24, Deu 9:3 and the entry's
  Heb 12:29, on "consuming fire". Held apart: Exo 24:17 (the glory's
  appearance "like a consuming fire"), 2Sa 22:9 / Psa 18:8 (fire
  from His mouth), Psa 50:3, Isa 30:27, 30:30, 33:14 (judgment
  imagery) — the phrase there describes fire, not the statement
  "God is a consuming fire".
- God is Faithful: the phrase "God is faithful" (1Co 10:13,
  2Co 1:18) plus ONLY 1Co 1:9 ("faithful" — "God, who has called
  you..., is faithful") and Deu 7:9 ("the faithful God"). 4 tags.
- God is Holy: "holy" stands 537x in every sense. ONLY the entry's
  references: Isa 6:3 ("Holy") and 1Pe 1:15-16 ("holy").
- God is Merciful (rachum): BSB splits the word between "merciful"
  (Deu 4:31, "a merciful God") and "compassionate" (Psa 103:8).
  ONLY the entry's two references, each under the word BSB uses
  there. (Exo 34:6's "compassionate and gracious" is the same
  pairing but is not a catalogue reference for this entry.)
- Greatest Commandment: the phrase "greatest commandment" stands
  only at Mat 22:38; Mat 22:36, the question itself, is pinned ONLY
  on "greatest". 2 tags.
- This is Love (defined): ONLY 1Jo 3:16 ("By this we know what love
  is") and 1Jo 4:10 ("love consists in this"), on "love".
- The Love of God (obedience): ONLY 1Jo 5:3 ("the love of God") and
  2Jo 1:6 ("this is love"), on those forms.
- This is the Victory: ONLY 1Jo 5:4, on "the victory".
- This is the Will of God: BSB never writes the catalogue's wording;
  ONLY its references under BSB's: 1Th 4:3 and 1Th 5:18, on
  "God's will".
- This is the Testimony: ONLY 1Jo 5:11 ("this is that testimony"),
  on "testimony".
- This is the Commandment: ONLY 1Jo 3:23, on "His commandment".
- What the LORD Requires: ONLY Mic 6:8, on "require".
- Wisdom from Above: the phrase stands at Jas 3:17 (by form).
- Earthly Wisdom: ONLY Jas 3:15, on "wisdom" ("Such wisdom... is
  earthly").

BSB renders three entries' terms by other words entirely; each is
delivered only where the text's own rendering stands:
- Propitiation (hilasmos): BSB writes "atoning sacrifice". ONLY
  Rom 3:25, 1Jo 2:2 and 1Jo 4:10, on "atoning sacrifice".
- Sanctification (hagiasmos): "sanctification" stands once
  (2Th 2:13) and is marked there. At the entry's references BSB
  renders the word "holy/holiness" (1Th 4:3, Heb 12:14), which
  cannot be marked for this entry without flooding God's-holy and
  holy-place uses; not delivered there, and flagged in the report.
- Adoption (huiothesia): "adoption" stands 4x (Rom 8:23, 9:4,
  Gal 4:5, Eph 1:5) and is marked. The entry's first reference,
  Rom 8:15, BSB renders "the Spirit of sonship" — the word does not
  stand and is not marked.
- Justification (dikaiOsis): the noun "justification" stands 5x,
  but Ezk 16:52 (making her sisters appear righteous) and Act 19:40
  (an excuse for the riot) are other senses. ONLY Rom 4:25, 5:16
  and 5:18 — the dikaiOsis verses (5:16 is the entry's own 5:18
  context).

No entry is held out entirely: all 67 stand in the BSB text in a
deliverable form. No two entries are merged — the phrase entries and
their parent terms are distinct catalogue entries with distinct
defining texts (the Passover / Unleavened Bread precedent), even
where they share a verse (Joh 14:6 carries Truth, The Way and
The Life on three different words).

Matching is case-insensitive on the text with catalogue phrases
masked where stated; the form recorded for each verse is the word
as the verse itself writes it, earliest in the verse where several
forms stand. Detail is the catalogue's definition text verbatim.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORM = {  # entry term -> surface forms that genuinely name the term
 "Faith": ["faith"],
 "Love (agape)": ["loves", "loved", "loving", "love"],
 "Sin": ["sins", "sinned", "sinning", "sinful", "sin"],
 "Truth": ["truth"],
 "Eternal Life": ["eternal life"],
 "Grace": ["grace"],
 "Hope": ["hopes", "hoped", "hoping", "hope"],
 "Repentance": ["repentance"],
 "Fear of the LORD": ["fear of the LORD"],
 "Wisdom": ["wisdom"],
 "Gospel": ["gospel"],
 "Fruit of the Spirit": ["fruit of the Spirit"],
 "Pure Religion": ["religion"],
 "Wages of Sin": ["wages of sin"],
 "Steadfast Love (chesed)": ["loving devotion", "steadfast love"],
 "Righteousness": ["righteousness"],
 "Peace": ["peace"],
 "Peace (shalom)": ["peace"],
 "Judgment": ["judgments", "judgment"],
 "The World": ["world"],
 "The Flesh": ["flesh"],
 "I AM the Bread of Life": ["bread of life"],
 "I AM the Light of the World": ["light of the world"],
 "I AM the Good Shepherd": ["good shepherd"],
 "I AM the Resurrection and the Life": ["resurrection and the life"],
 "God is Love": ["God is love"],
 "God is Light": ["God is light"],
 "God is Spirit": ["God is spirit"],
 "God is Jealous": ["jealous God"],
 "God is Faithful": ["God is faithful"],
 "This is the Antichrist": ["antichrists", "antichrist"],
 "Baptism": ["baptisms", "baptism", "baptized", "baptizing", "baptizes", "baptize"],
 "The Lord's Supper": ["Lord\u2019s Supper", "Lord's Supper"],
 "The Church": ["churches", "church"],
 "The Mystery": ["mysteries", "mystery"],
 "Adoption": ["adoption"],
 "Sanctification": ["sanctification"],
 "Redemption": ["redemption"],
 "Born Again": ["born again"],
 "Abide": ["abides", "abided", "abiding", "abide"],
 "Fellowship": ["fellowship"],
 "Confession": ["confession", "confessing", "confessed", "confesses", "confess"],
 "Wisdom from Above": ["wisdom from above"],
 "Blessed / Happy": ["blessed is", "blessed are"],
}
TESTAMENT = {  # term -> only this testament's books carry the bare word
 "Faith": "NT", "Love (agape)": "NT", "Peace": "NT", "The World": "NT",
 "Love (ahavah)": "OT", "Peace (shalom)": "OT", "Blessed / Happy": "OT",
}
FORM_OT = {  # the OT half of the language split (same forms, OT books)
 "Love (ahavah)": ["loves", "loved", "loving", "love"],
}
MASK = {  # term -> regex spans blanked (length-preserving) before matching
 "Love (agape)": [r"loving devotion"],
 "Love (ahavah)": [r"loving devotion"],
 "Peace (shalom)": [r"peace offerings?", r"\b(?:hold|held)\b[^.]*?\bpeace\b"],
 "Fellowship": [r"fellowship offerings?"],
}
EXCLUDE_VERSES = {  # term -> set of (book, chapter, verse) held apart
 "Wisdom": {("JAS", 3, 15), ("JAS", 3, 17)},
 "I AM the Light of the World": {("MAT", 5, 14)},
 "The LORD is My Shepherd": {("ISA", 44, 28), ("ZEC", 13, 7)},
}
FORM_EXTRA = {  # terms whose forms live outside FORM (phrase/ONLY hybrids)
 "The LORD is My Shepherd": ["my shepherd"],
 "The LORD is My Rock": ["my rock"],
}
ONLY_FORMS = {  # term -> {(book, chapter, verse): surface}: only these verses
 "Faith": {("HAB", 2, 4): "faith"},
 "The Word": {("JHN", 1, 1): "the Word", ("JHN", 1, 14): "The Word"},
 "The Way": {("JHN", 14, 6): "the way", ("ACT", 9, 2): "the Way",
             ("ACT", 19, 9): "the Way", ("ACT", 19, 23): "the Way",
             ("ACT", 22, 4): "Way", ("ACT", 24, 14): "the Way",
             ("ACT", 24, 22): "the Way"},
 "The Life": {("JHN", 14, 6): "the life", ("JHN", 11, 25): "the life"},
 "I AM (ego eimi)": {("JHN", 8, 58): "I am", ("JHN", 8, 24): "I am He"},
 "I AM the Door": {("JHN", 10, 7): "the gate", ("JHN", 10, 9): "the gate"},
 "I AM the True Vine": {("JHN", 15, 1): "true vine", ("JHN", 15, 5): "the vine"},
 "God is a Consuming Fire": {("DEU", 4, 24): "consuming fire",
             ("DEU", 9, 3): "consuming fire", ("HEB", 12, 29): "consuming fire"},
 "God is Faithful": {("1CO", 1, 9): "faithful", ("DEU", 7, 9): "faithful God"},
 "God is Holy": {("ISA", 6, 3): "Holy", ("1PE", 1, 15): "holy",
             ("1PE", 1, 16): "holy"},
 "God is Merciful": {("DEU", 4, 31): "merciful God", ("PSA", 103, 8): "compassionate"},
 "Greatest Commandment": {("MAT", 22, 36): "greatest"},
 "This is Love (defined)": {("1JN", 3, 16): "love", ("1JN", 4, 10): "love"},
 "The Love of God (obedience)": {("1JN", 5, 3): "the love of God",
             ("2JN", 1, 6): "love"},
 "This is the Victory": {("1JN", 5, 4): "the victory"},
 "This is the Will of God": {("1TH", 4, 3): "God\u2019s will",
             ("1TH", 5, 18): "God\u2019s will"},
 "This is the Testimony": {("1JN", 5, 11): "testimony"},
 "This is the Commandment": {("1JN", 3, 23): "His commandment"},
 "What the LORD Requires": {("MIC", 6, 8): "require"},
 "Earthly Wisdom": {("JAS", 3, 15): "wisdom"},
 "Abide": {("JHN", 15, 4): "Remain", ("JHN", 15, 5): "remains",
             ("1JN", 2, 28): "remain"},
 "Propitiation": {("ROM", 3, 25): "atoning sacrifice",
             ("1JN", 2, 2): "atoning sacrifice", ("1JN", 4, 10): "atoning sacrifice"},
 "Justification": {("ROM", 4, 25): "justification", ("ROM", 5, 16): "justification",
             ("ROM", 5, 18): "justification"},
}
FORM.update(FORM_OT)
FORM.update(FORM_EXTRA)
# "Greatest Commandment" also carries its one standing phrase:
FORM["Greatest Commandment"] = ["greatest commandment"]

NT = {"MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL",
      "1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN",
      "3JN","JUD","REV"}

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jam","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

cat = json.loads((ROOT/"public/data/catalogues/definitions.json").read_text())
entries = cat["definitions"]
by_term = {p["term"]: p for p in entries}

def detail_of(p):
    return " ".join(f"{d['text']} ({d['verse']})"
                    for d in p["scripture_definitions"])

def verse_text(code, ch, v):
    for vs in books[code]["chapters"][str(ch)]:
        if vs["v"] == v: return vs["text"]
    return ""

def masked(text, term):
    for pat in MASK.get(term, []):
        text = re.sub(pat, lambda m: " " * len(m.group(0)), text, flags=re.IGNORECASE)
    return text

results, empty = {}, {}
for p in entries:
    term = p["term"]
    found = {}
    test = TESTAMENT.get(term)
    pats = [re.compile(r"\b" + re.escape(s) + r"\b", re.IGNORECASE)
            for s in FORM.get(term, [])]
    if pats:
        for code, d in books.items():
            if test == "NT" and code not in NT: continue
            if test == "OT" and code in NT: continue
            for chs, vs in d["chapters"].items():
                ch = int(chs)
                for v in vs:
                    if (code, ch, v["v"]) in EXCLUDE_VERSES.get(term, set()):
                        continue
                    t = masked(v["text"], term)
                    best = None
                    for pat in pats:
                        m = pat.search(t)
                        if m and (best is None or m.start() < best.start()
                                  or (m.start() == best.start()
                                      and len(m.group(0)) > len(best.group(0)))):
                            best = m
                    if best:
                        found[(code, ch, v["v"])] = v["text"][best.start():best.end()]
    for (code, ch, v), surface in ONLY_FORMS.get(term, {}).items():
        m = re.search(r"\b" + re.escape(surface) + r"\b",
                      verse_text(code, ch, v), re.IGNORECASE)
        if m: found[(code, ch, v)] = m.group(0)
    refs = sorted(found, key=lambda r: (order[r[0]], r[1], r[2]))
    if refs: results[term] = (p, found, refs)
    else: empty[term] = p
print("marked:", len(results), "entries total tags:",
      sum(len(r[2]) for r in results.values()))
print("no deliverable mentions:", sorted(empty))
for term, (p, found, refs) in sorted(results.items(), key=lambda kv: -len(kv[1][2])):
    print(f"  {term:38s}: {len(refs)}")

for p in entries:
    if p["term"] in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[p["term"]][2]]
(ROOT/"public/data/catalogues/definitions.json").write_text(json.dumps(cat, indent=1, ensure_ascii=False))

by_book = {}
for term, (p, found, refs) in results.items():
    detail = detail_of(p)
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u00a7", "kind": "Definitions", "name": term, "match": found[(c, ch, v)], "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != "Definitions"]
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
