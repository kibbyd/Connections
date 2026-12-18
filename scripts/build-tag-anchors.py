#!/usr/bin/env python3
"""Give every catalogue tag an in-text anchor (`match`) where the verse itself
carries the word the icon marks, so the renderer can pin the icon beside that
word instead of at the front of the verse. Verified per verse against the BSB
text: if no candidate anchor actually stands in the verse, the tag keeps no
match and stays at the front of the verse. Kings already carry match from
build-kings-reigning.py and are left alone."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text())
    books[d["code"]] = d

def verse_text(code, ch, v):
    d = books.get(code)
    if not d: return ""
    for vv in d["chapters"].get(str(ch), []):
        if vv["v"] == v: return vv["text"]
    return ""

COVENANT_PEOPLE = {"Davidic Covenant":"David","Noahic Covenant":"Noah","Abrahamic Covenant":"Abraham",
 "Mosaic Covenant (Sinai)":"Moses","Adamic Covenant":"Adam","Priestly Covenant (Phinehas)":"Phinehas",
 "Covenant with Levi":"Levi","Salt Covenant":"salt","New Covenant":"new covenant"}

def candidates(t):
    kind, name, detail = t["kind"], t["name"], t.get("detail","")
    if kind == "Prophets":
        return [name]
    if kind == "Prayers":
        person = detail.split("·")[0].strip()
        return [person, name.split("'")[0]]
    if kind == "Names of God":
        core = detail.split("·")[0].strip()
        core = re.sub(r"\s*\([^)]*\)\s*$", "", core)
        out = [name, core]
        if core.startswith("The "): out.append(core[4:])
        if "," in core: out.append(core.split(",")[0].strip())
        if name == "Abba": out.insert(0, "Abba")
        if name == "I AM": out.append("I am")
        if name == "YHWH (Yahweh)": out += ["LORD", "I AM"]
        return out
    if kind == "Covenants":
        out = []
        if name in COVENANT_PEOPLE: out.append(COVENANT_PEOPLE[name])
        out.append("covenant")
        return out
    if kind in ("Miracles of Jesus", "Parables of Jesus"):
        return ["Jesus"]
    return [name]

def find_surface(text, cand):
    m = re.search(r"\b" + re.escape(cand) + r"\b", text, flags=re.IGNORECASE)
    return m.group(0) if m else None

stats = {}
for f in sorted((ROOT/"public/data/tags").glob("*.json")):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch, es in d.items():
        for t in es:
            if t["kind"] == "Kings" or t.get("match"): continue
            text = verse_text(code, int(ch), t["verse"])
            if not text: continue
            hit = None
            for cand in candidates(t):
                hit = find_surface(text, cand)
                if hit: break
            key = t["kind"]
            stats.setdefault(key, [0,0])
            stats[key][1] += 1
            if hit:
                t["match"] = hit
                stats[key][0] += 1
                changed = True
    if changed:
        f.write_text(json.dumps(d, separators=(",", ":")))
for k, (a, b) in sorted(stats.items()):
    print(f"{k}: pinned {a}/{b}")
