#!/usr/bin/env python3
"""Definitions marking, REBUILT 2026-12-19 on Daniel's correction:
definitions are linked by the ORIGINAL-LANGUAGE word — the entry's
Strong's number — not by the English surface word. The same English
word can render different original words that do not mean the same
thing, so English-word anchoring (the superseded build of the same
date) linked verses that do not carry the defined word at all.

Method:
- Each catalogue entry carries exactly one Strong's number. The
  entry's mark set is every verse where THAT Strong's word occurs,
  taken from the app's own occurrence indexes
  (public/data/strongs-occurrences-H.json / -G.json), which are
  derived from the interlinear data.
- The in-text anchor (`match`) is the English word in the BSB verse
  that carries that Strong's number, resolved from the interlinear
  alignment for that verse: the gloss of the token(s) bearing the
  Strong's number supplies the candidate English word(s); a candidate
  is accepted only if it actually stands in the BSB verse text. The
  recorded match is the BSB text's own surface form.
- If no gloss candidate stands in the BSB verse (BSB renders the word
  by an English word the gloss does not offer — e.g. menO glossed
  "abide" where BSB writes "remain"), the occurrence is HELD OUT and
  counted, never anchored by a guessed equivalent.
- Entries sharing a Strong's number therefore share a mark set; that
  is the catalogue's own data (its phrase entries carry the Strong's
  of their head word) and is flagged in the delivery report, not
  silently merged — each entry keeps its own tags and detail.
- Detail on each tag is the catalogue's own definition text,
  verbatim, composed from its scripture_definitions as
  "text (verse)" — nothing rewritten, nothing added.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent

def norm_key(s):
    """Catalogue/index Strong's -> canonical 'H123'/'G456' (unpadded)."""
    s = str(s).strip().upper()
    return s[0] + str(int(s[1:]))

occ = {}
for lang in ("H", "G"):
    d = json.loads((ROOT/f"public/data/strongs-occurrences-{lang}.json").read_text())
    for k, v in d.items():
        occ[norm_key(k)] = [tuple(x) for x in v]

interlinear = {}
for f in (ROOT/"public/data/interlinear").glob("*.json"):
    interlinear[f.stem] = json.loads(f.read_text())

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jam","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

def verse_text(code, ch, v):
    for vs in books[code]["chapters"][str(ch)]:
        if vs["v"] == v: return vs["text"]
    return ""

# Gloss adjuncts: pronouns/articles/prepositions that ride along in a
# token's gloss ("ye abide", "In the beginning") but are not the word
# carrying the Strong's number. Be-verb forms are kept: for eimi they
# ARE the carrying word.
ADJUNCT = {"the","a","an","ye","thou","thy","thee","it","he","she","we",
           "they","him","her","his","hers","its","my","mine","your","yours",
           "our","ours","their","theirs","in","of","to","and","for","with",
           "by","from","that","this","these","those","i","me","us","them",
           "who","whom","which","when","as","at","on","unto","upon",
           "but","so","then","now","also","even","not","no","nor","or",
           "if","while","because","therefore","however","there","here",
           "should","would","shall","will","may","might","must","can",
           "could","do","does","did","have","has","had","let","per"}
BE = {"am","is","are","was","were","be","been","being"}

def gloss_candidates(gloss, key=None):
    """Content words of the gloss only. The carrying item is one BSB
    word; gloss phrases and adjuncts (pronouns, modals, auxiliaries)
    are never the anchor — an earlier pass let 'But' and 'should'
    anchor verses where the gloss word itself did not stand. Be-verb
    forms count as content only for G1510 (eimi), where they ARE the
    word; elsewhere a stray 'is' in a gloss chunk belongs to the
    copula, not to the token's word."""
    g = gloss.replace("\u2019", "'")
    words = re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?", g)
    # Per-Strong's allowances: for G1510 the be-forms ARE the word
    # (incl. 2-letter 'am'); for G2307 (thelema) the noun 'will' is
    # the word, though 'will' is a modal adjunct everywhere else.
    allow = {"G1510": BE, "G2307": {"will"}}
    keep = [w for w in words
            if w.lower() in allow.get(key or "", set())
            or (w.lower() not in ADJUNCT and w.lower() not in BE
                and len(w) >= 3)]
    # longest first; ties -> later in the gloss (head word usually last)
    keep.sort(key=lambda w: (len(w), words.index(w) if w in words else 0))
    seen, out = set(), []
    for c in reversed(keep):
        if c.lower() not in seen: seen.add(c.lower()); out.append(c)
    return out

def find_anchor(code, ch, v, key, text):
    """Return the BSB surface word carrying `key` in this verse, or None."""
    tokens = interlinear.get(code, {}).get(str(ch), {}).get(str(v), [])
    mine = [t for t in tokens if t.get("strongs") and norm_key(t["strongs"]) == key]
    if not mine: return None
    ntext = text.replace("\u2019", "'")
    for t in mine:
        for cand in gloss_candidates(t.get("english", ""), key):
            m = re.search(r"\b" + re.escape(cand) + r"\b", ntext, re.IGNORECASE)
            if m: return text[m.start():m.end()]
    return None

cat = json.loads((ROOT/"public/data/catalogues/definitions.json").read_text())
entries = cat["definitions"]

results, held_entries, held_counts = {}, {}, {}
shared = {}
for p in entries:
    if p.get("strongs"): shared.setdefault(norm_key(p["strongs"]), []).append(p["term"])
for p in entries:
    term = p["term"]
    if not p.get("strongs"):
        held_entries[term] = "no Strong's number in catalogue data"
        continue
    key = norm_key(p["strongs"])
    verses = sorted(set(occ.get(key, [])),
                    key=lambda r: (order[r[0]], r[1], r[2]))
    if not verses:
        held_entries[term] = f"{p['strongs']} absent from occurrence indexes"
        continue
    found, held = {}, 0
    for code, ch, v in verses:
        anchor = find_anchor(code, ch, v, key, verse_text(code, ch, v))
        if anchor is None: held += 1
        else: found[(code, ch, v)] = anchor
    refs = sorted(found, key=lambda r: (order[r[0]], r[1], r[2]))
    results[term] = (p, key, found, refs)
    held_counts[term] = held

print("entries marked:", len(results), "of", len(entries))
print("total tags:", sum(len(r[3]) for r in results.values()))
print("occurrences held out (unresolvable anchor):",
      sum(held_counts.values()))
print("entries held out entirely:", held_entries)
print("shared Strong's:", {k: v for k, v in shared.items() if len(v) > 1})
for term, (p, key, found, refs) in sorted(results.items(), key=lambda kv: -len(kv[1][3])):
    print(f"  {term:38s} {p['strongs']:6s}: {len(refs):4d} marked, {held_counts[term]} held")

def detail_of(p):
    return " ".join(f"{d['text']} ({d['verse']})"
                    for d in p["scripture_definitions"])

for p in entries:
    if p["term"] in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[p["term"]][3]]
(ROOT/"public/data/catalogues/definitions.json").write_text(
    json.dumps(cat, indent=1, ensure_ascii=False))

by_book = {}
for term, (p, key, found, refs) in results.items():
    detail = detail_of(p)
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": "\u00a7", "kind": "Definitions", "name": term,
             "match": found[(c, ch, v)], "detail": detail, "refs": refs})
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
