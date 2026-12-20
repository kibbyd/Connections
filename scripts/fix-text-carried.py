#!/usr/bin/env python3
"""Hold the app's connection data to the design rule: only connections the
text itself carries, or that a named, published source records; no added
meaning; plain words. Run after the build-*.py scripts. Safe to run again.

What it does (2026-12-20, on Daniel's "fix it all"):

1. Definitions -> "Original word". The old entries put theological titles
   ("God is Spirit", "I AM (ego eimi)") on every verse holding a Greek or
   Hebrew word, and quoted "defining" verses in another translation. Each
   mark now names the word itself (e.g. "pneuma · πνεῦμα") and its Strong's
   number; entries that shared one Strong's number become one mark set; the
   card shows Strong's own definition, credited.
2. Quotations: only pairs typed QUOTE are kept (the pairs that passed the
   shared-wording check in build-direct-quotes.py). The Allusion, Reference
   and Fulfilment pairs, which were typed by hand after failing that check,
   and four untyped pairs, are removed.
3. Parallels: the old 214 sets named no source. Gospel sets are rebuilt from
   A. T. Robertson's Harmony of the Gospels (1922), see
   robertson_sections.py. Passages written twice word for word are kept as
   "Same words", minus two sets that are not the same text (Deut 6 / 11,
   Balaam's four oracles). The Samuel / Kings / Chronicles sets are taken
   out until they are checked against Crockett's harmony (1897).
4. Commentary with no source: Daily Life is removed; Names of God glosses
   lose added comments; Covenants are kept only on verses whose text says
   "covenant"; parable themes, miracle types and a loaded prayer note go.
5. Family: Jesus no longer includes Bar-Jesus (Acts 13:6), another man.
6. Card labels in plain words (no raw codes such as "religious_groups").
"""
import json, pathlib, re, collections, importlib.util

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
report = collections.Counter()

# ---------- BSB text ----------
index = json.loads((DATA / "bsb/index.json").read_text())
ORDER = {b["code"]: i for i, b in enumerate(index["books"])}
NAME = {b["code"]: b["name"] for b in index["books"]}
BSB = {}
for code in ORDER:
    d = json.loads((DATA / f"bsb/{code}.json").read_text())
    BSB[code] = {int(ch): {v["v"]: v["text"] for v in vs} for ch, vs in d["chapters"].items()}
canon = lambda r: (ORDER[r[0]], r[1], r[2])

def exists(code, ch, v):
    return v in BSB.get(code, {}).get(ch, {})

# ---------- load tags + refs ----------
tags = {}
for f in sorted((DATA / "tags").glob("*.json")):
    tags[f.stem] = json.loads(f.read_text())
refs = {}
for f in sorted((DATA / "tag-refs").glob("*.json")):
    for k, v in json.loads(f.read_text()).items():
        refs[k] = [tuple(x) for x in v]

def all_tags():
    for code, chs in tags.items():
        for ch, ts in chs.items():
            for t in ts:
                yield code, int(ch), t

def drop_tags(pred):
    n = 0
    for code, chs in tags.items():
        for ch in list(chs):
            keep = [t for t in chs[ch] if not pred(code, int(ch), t)]
            n += len(chs[ch]) - len(keep)
            chs[ch] = keep
            if not keep:
                del chs[ch]
    return n

def add_tag(code, ch, t):
    lst = tags.setdefault(code, {}).setdefault(str(ch), [])
    if any(x["key"] == t["key"] and x["verse"] == t["verse"] for x in lst):
        return
    lst.append(t)

# ---------- 1. Definitions -> Original word ----------
norm = lambda s: s[0].upper() + str(int(s[1:]))
strongs = json.loads((DATA / "strongs.json").read_text())
defs = json.loads((DATA / "catalogues/definitions.json").read_text())["definitions"]
term_strong = {e["term"]: norm(e["strongs"]) for e in defs if e.get("strongs")}
strong_word = {}
for e in defs:
    if not e.get("strongs"):
        continue
    s = norm(e["strongs"])
    lemma = strongs.get(s, {}).get("lemma", "")
    translit = strongs.get(s, {}).get("translit", "")
    if not translit:  # Strong's gives no transliteration for Hebrew: use the
        # catalogue's, but only when its word is a single word (not a phrase)
        m = re.match(r"\s*(\S+)\s*\((\S+)\)\s*$", e.get("original", ""))
        translit = m.group(2) if m else ""
    strong_word.setdefault(s, f"{translit} · {lemma}" if translit and lemma else (lemma or s))

def word_detail(s):
    d = strongs.get(s, {})
    text = (d.get("definition") or "").strip()
    return f"Strong's {s}: {text}" if text else f"Strong's {s}"

new_refs = collections.defaultdict(set)
moved = []
for code, ch, t in all_tags():
    if t["kind"] == "Definitions":
        moved.append((code, ch, t))
for code, ch, t in moved:
    s = term_strong.get(t["name"])
    if not s:
        report["definitions tag without Strong's (dropped)"] += 1
        continue
    key = f"Original word:{s}"
    for r in refs.get(t["key"], []):
        new_refs[key].add(tuple(r))
    nt = {"verse": t["verse"], "icon": "§", "kind": "Original word", "name": strong_word[s],
          "detail": word_detail(s), "key": key, "strongs": s}
    if t.get("match"):
        nt["match"] = t["match"]
    add_tag(code, ch, nt)
old_def_keys = {t["key"] for _, _, t in moved}
report["Definitions verse-tags replaced"] = drop_tags(lambda c, ch, t: t["kind"] == "Definitions")
for k in old_def_keys:
    refs.pop(k, None)
for k, v in new_refs.items():
    refs[k] = sorted(v, key=canon)
report["Original word mark sets"] = len(new_refs)

# Names of God: carry the Strong's number on the tag (the app no longer
# reads the catalogue for it) and drop comments added to the gloss.
names = json.loads((DATA / "catalogues/names_of_god.json").read_text())["names"]
name_strong = {e["name"]: norm(e["strongs"]) for e in names if e.get("strongs")}
GLOSS_FIX = {"God (plural of majesty)": "God", "Father (intimate)": "Father",
             "The LORD, I AM": "The LORD"}
for code, ch, t in all_tags():
    if t["kind"] == "Names of God":
        if t["name"] in name_strong:
            t["strongs"] = name_strong[t["name"]]
        for old, new in GLOSS_FIX.items():
            if t.get("detail", "").startswith(old):
                t["detail"] = new + t["detail"][len(old):]
                report["Names of God glosses fixed"] += 1

# ---------- 2. Quotations: QUOTE only ----------
for f in sorted((DATA / "quotations").glob("*.json")):
    d = json.loads(f.read_text())
    out = {}
    for ch, ls in d.items():
        keep = []
        for l in ls:
            if l.get("type") == "QUOTE":
                keep.append(l)
            else:
                report[f"quote links removed ({l.get('type') or 'untyped'}, both directions)"] += len(l.get("pairs") or [1])
        if keep:
            out[ch] = keep
    if out:
        f.write_text(json.dumps(out, separators=(",", ":")))
    else:
        f.unlink()
        report["quotation files emptied"] += 1

# ---------- 3. Parallels ----------
par_keys = {t["key"] for _, _, t in all_tags() if t["kind"] == "Parallels"}
report["old Parallels verse-tags removed"] = drop_tags(lambda c, ch, t: t["kind"] == "Parallels")
for k in par_keys:
    refs.pop(k, None)

def parse_passage(code, spec):
    """'21:1-11,14-17' / '3:19-20;4:14' / '7:31-8:9' / '24-25' -> verses."""
    out = []
    if ":" not in spec:  # whole chapters
        a, _, b = spec.partition("-")
        for ch in range(int(a), int(b or a) + 1):
            out += [(code, ch, v) for v in sorted(BSB[code].get(ch, {}))]
        return out
    for part in spec.split(";"):
        ch_s, _, rest = part.partition(":")
        ch = int(ch_s)
        for piece in rest.split(","):
            m = re.match(r"^(\d+)(?:-(?:(\d+):)?(\d+))?$", piece.strip())
            v1 = int(m.group(1))
            if m.group(3) is None:
                out.append((code, ch, v1))
            elif m.group(2):  # cross-chapter range
                ch2, v2 = int(m.group(2)), int(m.group(3))
                for c in range(ch, ch2 + 1):
                    for v in sorted(BSB[code].get(c, {})):
                        if (c, v) >= (ch, v1) and (c, v) <= (ch2, v2):
                            out.append((code, c, v))
                ch = ch2
            else:
                out += [(code, ch, v) for v in range(v1, int(m.group(3)) + 1)]
    return out

spec = importlib.util.spec_from_file_location("rs", ROOT / "scripts/robertson_sections.py")
rs = importlib.util.module_from_spec(spec); spec.loader.exec_module(rs)

def tag_set(kind, key, name, detail, icon, verses):
    verses = sorted({v for v in verses if exists(*v)}, key=canon)
    refs[key] = verses
    for code, ch, v in verses:
        add_tag(code, ch, {"verse": v, "icon": icon, "kind": kind, "name": name, "detail": detail, "key": key})
    return len(verses)

ROB = "Source: A. T. Robertson, A Harmony of the Gospels (1922), section {}."
for sec, line in rs.SECTIONS.items():
    passages = [p.strip().split(" ", 1) for p in line.split("|")]
    verses, books = [], []
    for code, sp in passages:
        verses += parse_passage(code, sp)
        if NAME[code] not in books:
            books.append(NAME[code])
    joined = ", ".join(books[:-1]) + " and " + books[-1] if len(books) > 1 else books[0]
    n = tag_set("Parallels", f"Parallels:Robertson {sec}", f"Same event in {joined}",
                ROB.format(sec), "⇄", verses)
    report["Robertson sets"] += 1
    report["Robertson verse-tags"] += n

par = json.loads((DATA / "catalogues/parallel_passages.json").read_text())["parallel_sets"]
CODE3 = {"Gen":"GEN","Exo":"EXO","Num":"NUM","Deu":"DEU","1Sa":"1SA","2Sa":"2SA","1Ki":"1KI","2Ki":"2KI",
         "1Ch":"1CH","2Ch":"2CH","Ezr":"EZR","Neh":"NEH","Psa":"PSA","Isa":"ISA","Jer":"JER","Mic":"MIC","Oba":"OBA"}
NOT_SAME_TEXT = {"identical-016", "identical-017"}  # Deut 6 / Deut 11; Balaam's four oracles
for s in par:
    if s["category"] != "identical":
        report["Samuel/Kings/Chronicles + old gospel sets set aside"] += 1
        continue
    if s["id"] in NOT_SAME_TEXT:
        report["'identical' sets dropped (not the same text)"] += 1
        continue
    verses, places = [], []
    for p in s["passages"]:
        m = re.match(r"([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:-(?:(\d+)\.)?(\d+))?$", p["reference"])
        code = CODE3[m.group(1)]
        ch, v1 = int(m.group(2)), int(m.group(3))
        if m.group(5) is None:
            sp = f"{ch}:{v1}"
        elif m.group(4):
            sp = f"{ch}:{v1}-{m.group(4)}:{m.group(5)}"
        else:
            sp = f"{ch}:{v1}-{m.group(5)}"
        got = parse_passage(code, sp)
        verses += got
        chs = sorted({c for _, c, _ in got})
        book = "Psalm" if code == "PSA" and len(chs) == 1 else NAME[code]
        places.append(f"{book} {chs[0]}" if len(chs) == 1 else f"{book} {chs[0]}-{chs[-1]}")
    places = list(dict.fromkeys(places))
    name = "Same words in " + ", ".join(places[:-1]) + " and " + places[-1]
    n = tag_set("Same words", f"Same words:{s['id']}", name,
                "The same words are written in each of these places.", "⇄", verses)
    report["Same words sets"] += 1
    report["Same words verse-tags"] += n

# ---------- 4. Commentary with no source ----------
dl = {t["key"] for _, _, t in all_tags() if t["kind"] == "DailyLife"}
report["Daily Life verse-tags removed"] = drop_tags(lambda c, ch, t: t["kind"] == "DailyLife")
for k in dl:
    refs.pop(k, None)

says_covenant = lambda c, ch, v: "covenant" in BSB.get(c, {}).get(ch, {}).get(v, "").lower()
report["Covenant tags removed (verse does not say covenant)"] = drop_tags(
    lambda c, ch, t: t["kind"] == "Covenants" and not says_covenant(c, ch, t["verse"]))
for k in [k for k in refs if k.startswith("Covenants:")]:
    refs[k] = [r for r in refs[k] if says_covenant(*r)]
    if not refs[k]:
        del refs[k]

COVENANT_NAMES = {"Deuteronomic Covenant": "Covenant in the land of Moab", "Davidic Covenant": "Covenant with David",
                  "Salt Covenant": "Covenant of salt", "New Covenant": "New covenant"}
for code, ch, t in all_tags():
    if t["kind"] == "Covenants" and t["name"] in COVENANT_NAMES:
        t["name"] = COVENANT_NAMES[t["name"]]; report["covenant names in the text's words"] += 1
    if t["kind"] in ("Parables of Jesus", "Miracles of Jesus") and t.get("detail"):
        t["detail"] = ""
        report[f"{t['kind']} theme/type labels removed"] += 1
    if t["kind"] == "Prayers" and "pagans" in t.get("detail", ""):
        t["detail"] = t["detail"].replace("Intermarriage with pagans", "Marriage with the peoples of the land")
        report["prayer notes reworded"] += 1

# ---------- 5. Family: Jesus without Bar-Jesus ----------
report["Bar-Jesus removed from Family: Jesus"] = drop_tags(
    lambda c, ch, t: t["key"] == "Family:Jesus" and (c, ch, t["verse"]) == ("ACT", 13, 6))
refs["Family:Jesus"] = [r for r in refs["Family:Jesus"] if tuple(r) != ("ACT", 13, 6)]

# ---------- 6. Plain labels ----------
PEOPLES = {"religious_groups": "Religious group", "israelites": "The people of Israel",
           "empires": "Empire", "canaan": "People of Canaan", "neighbors": "Neighboring people",
           "subclasses": "A group within society", "nt_era": "People of New Testament times"}
KINGS = {"United Kingdom": "King over all Israel (before the split)",
         "Southern Kingdom": "King of Judah (the southern kingdom)",
         "Northern Kingdom": "King of Israel (the northern kingdom)"}
for code, ch, t in all_tags():
    if t["kind"] == "Peoples" and t.get("detail") in PEOPLES:
        t["detail"] = PEOPLES[t["detail"]]; report["Peoples labels in plain words"] += 1
    if t["kind"] == "Kings" and t.get("detail") in KINGS:
        t["detail"] = KINGS[t["detail"]]; report["Kings labels in plain words"] += 1

# ---------- write ----------
for code, chs in tags.items():
    for ch in chs:
        chs[ch].sort(key=lambda t: t["verse"])
    ordered = {ch: chs[ch] for ch in sorted(chs, key=int)}
    (DATA / f"tags/{code}.json").write_text(json.dumps(ordered, ensure_ascii=False, separators=(",", ":")))
for code, chs in tags.items():
    keys = {t["key"] for ts in chs.values() for t in ts}
    out = {k: [list(r) for r in refs[k]] for k in sorted(keys) if k in refs}
    (DATA / f"tag-refs/{code}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))

for k, v in sorted(report.items()):
    print(f"{k}: {v}")
