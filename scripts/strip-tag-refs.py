#!/usr/bin/env python3
"""Move each tag entry's refs list out of the per-verse tags into a per-book
refs map (public/data/tag-refs/<BOOK>.json, key "Kind:Name"), so a name with
hundreds of mentions is stored once per book instead of once per verse.
The app resolves refs from the map when a card opens."""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
outdir = ROOT/"public/data/tag-refs"; outdir.mkdir(exist_ok=True)
for f in sorted((ROOT/"public/data/tags").glob("*.json")):
    d = json.loads(f.read_text())
    # Seed from the existing refs map: entries stripped on an earlier run no
    # longer carry inline refs, and their refs must survive this run.
    existing = outdir/f.name
    refs_map = json.loads(existing.read_text()) if existing.exists() else {}
    for ch, es in d.items():
        for t in es:
            key = f"{t['kind']}:{t['name']}"
            if "refs" in t:
                refs_map[key] = t.pop("refs")
            t["key"] = key
    f.write_text(json.dumps(d, separators=(",", ":")))
    (outdir/f.name).write_text(json.dumps(refs_map, separators=(",", ":")))
print("stripped")
