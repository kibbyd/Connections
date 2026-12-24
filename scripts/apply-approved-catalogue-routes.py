#!/usr/bin/env python3
"""Apply Daniel's approved 2026-12-23 Tasks 2, 3, 5, reproducibly.

Run on the clean audited snapshot a89a63c, supplying the exact privately
reviewed correction package directory (with its original manifest.json).
Do not bundle the review package here. The source text, dictionary, quotation
records, all remaining catalogue cards and other data are outside this script's
authority. Without --write it checks the manifest and prints the proposed counts.
"""
from __future__ import annotations

import argparse
import collections
import csv
import hashlib
import itertools
import json
import pathlib
import re
import subprocess

BASELINE = "a89a63c9a9d6940ac85ce93ea0f475c707a3a174"
ROOT = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument("review", type=pathlib.Path, help="extracted revised review package")
ap.add_argument("--write", action="store_true", help="apply data changes, not a push or deployment")
args = ap.parse_args()
assert subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", "HEAD"], text=True).strip() == BASELINE, "run on audited source commit"
D = ROOT / "public/data"
review = args.review
read = lambda p: json.loads(p.read_text(encoding="utf-8"))
manifest = read(review / "manifest.json")
assert manifest["snapshot"] == BASELINE
evidence_files = {
    "link-removals/02-catalogue-removal-list.csv",
    "link-removals/03-parallel-cross-telling-corrections.csv",
    "link-removals/03-parallel-same-telling-removals.csv",
    "link-removals/03-parallel-lineage-reclassifications.csv",
    "link-removals/03-parallel-retained-event-pairs.csv",
    "sets-family/aggregate-pairs-to-remove.csv",
    "sets-family/genealogy-pairs-preserve.csv",
    "sets-family/exact-records.json",
}
sha_manifest = {f["path"]: f for f in manifest["files"]}
for name in evidence_files:
    bytes_ = (review / name).read_bytes()
    assert len(bytes_) == sha_manifest[name]["bytes"], name
    assert hashlib.sha256(bytes_).hexdigest() == sha_manifest[name]["sha256"], name

books = [b["code"] for b in read(D / "bsb/index.json")["books"]]
book_order = {b: i for i, b in enumerate(books)}
bsb_refs = set()
for b in books:
    for ch, vs in read(D / f"bsb/{b}.json")["chapters"].items():
        bsb_refs.update((b, int(ch), v["v"]) for v in vs)

def ref(s):
    b, c, v = re.fullmatch(r"([0-9A-Z]+) (\d+):(\d+)", s).groups()
    r = (b, int(c), int(v))
    assert r in bsb_refs, r
    return r

def order(r):
    return book_order[r[0]], r[1], r[2]

def pair(a, b):
    assert a != b
    return tuple(sorted((a, b), key=order))

def load_rows(name):
    with (review / name).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

def carrier_pairs(rows):
    out = {(r["Carrier key"], *pair(ref(r["Verse A"]), ref(r["Verse B"]))) for r in rows}
    assert len(out) == len(rows)
    return out

unsupported = carrier_pairs(load_rows("link-removals/02-catalogue-removal-list.csv"))
failed = carrier_pairs(load_rows("link-removals/03-parallel-cross-telling-corrections.csv"))
same = carrier_pairs(load_rows("link-removals/03-parallel-same-telling-removals.csv"))
reclass_rows = load_rows("link-removals/03-parallel-lineage-reclassifications.csv")
reclass = carrier_pairs(reclass_rows)
retained = carrier_pairs(load_rows("link-removals/03-parallel-retained-event-pairs.csv"))
aggregate = carrier_pairs(load_rows("sets-family/aggregate-pairs-to-remove.csv"))
assert (len(unsupported), len(failed), len(same), len(reclass), len(retained), len(aggregate)) == (236490, 59170, 61463, 29, 4923, 33365)
assert len(unsupported & failed) == 16224
assert len(unsupported | failed | same) == 340899
assert not reclass & (unsupported | failed | same)
assert not retained & (unsupported | failed | same | reclass | aggregate)
assert aggregate <= failed | same | reclass
assert (len(aggregate & failed), len(aggregate & same), len(aggregate & reclass)) == (16810, 16539, 16)
all_removed = unsupported | failed | same | reclass | aggregate
assert len(all_removed) == 340928

# Check source membership: one key's full member list must agree in each book,
# and match the tags. No guessed spelling or newly inferred group.
tags = {b: read(D / f"tags/{b}.json") for b in books}
tag_refs = {b: read(D / f"tag-refs/{b}.json") for b in books}
members = collections.defaultdict(set)
for b, chapters in tags.items():
    for c, rows in chapters.items():
        for t in rows:
            v = (b, int(c), t["verse"])
            assert v in bsb_refs, v
            members[t["key"]].add(v)
for b, refs in tag_refs.items():
    for k, rs in refs.items():
        assert set(map(tuple, rs)) == members[k], (b, k)
        assert any(v[0] == b for v in members[k]), (b, k)
for k, ms in members.items():
    for b in {r[0] for r in ms}:
        assert k in tag_refs[b], (b, k)
for k, a, b in all_removed | retained:
    assert a in members[k] and b in members[k], (k, a, b)

original_parallel_pairs = {
    (k, *pair(a, b))
    for k, ms in members.items() if k.startswith("Parallels:")
    for a, b in itertools.combinations(ms, 2)
}
assert original_parallel_pairs == failed | same | reclass | retained
# Task 5's entire rejected aggregate carriers; compare exact records, not just
# names or a re-derived interpretation of the evidence.
task5 = read(review / "sets-family/exact-records.json")
assert task5["baseline_commit"] == BASELINE
groups = task5["groups"]
removed_keys = {g["key"] for g in groups}
assert len(groups) == len(removed_keys) == 16
assert all(g["action"] == "PREPARE REMOVE AGGREGATE" for g in groups)
assert aggregate == {p for p in original_parallel_pairs if p[0] in removed_keys}
tag_records = ref_records = 0
for g in groups:
    k = g["key"]
    assert len(g["tag_records"]) == len(members[k])
    for item in g["tag_records"]:
        b = pathlib.Path(item["file"]).stem
        assert tags[b][str(item["chapter"])][item["array_index"]] == item["record"]
        assert item["record"]["key"] == k
        assert tuple(item["verse"]) in members[k]
        tag_records += 1
    for item in g["tag_ref_records"]:
        b = pathlib.Path(item["file"]).stem
        assert tag_refs[b][k] == item["refs"]
        ref_records += 1
assert (tag_records, ref_records) == (670, 28)

raw = read(D / "catalogues/parallel_passages.json")
index = read(D / "catalogues-index.json")
par_index = next(g for g in index if g["slug"] == "parallels")
raw_ids, index_ids = set(), set()
for g in groups:
    r = g["master_catalogue_source"]
    i = g["catalogue_index"]
    assert raw["parallel_sets"][r["array_index"]] == r["record"]
    assert par_index["entries"][i["entry_index"]] == i["record"]
    raw_ids.add(r["id"])
    index_ids.add(i["entry_index"])
assert (len(raw_ids), len(index_ids)) == (15, 15)
assert not raw_ids & {p["id"] for p in task5["dormant_source_records_for_review"]}

# 29 explicit lineage reclassifications, plus 36 independent named textual
# genealogy rows. Their 16 overlapping pairs are one link each. Keep the
# names exactly as reviewed; do not reconstitute the rejected group.
lineage = {}
for r in reclass_rows:
    ab = pair(ref(r["Verse A"]), ref(r["Verse B"]))
    evidence = r["Alternate evidence"]
    assert r["Alternate test"] == "T6" and evidence
    assert ab not in lineage or lineage[ab] == evidence
    lineage[ab] = evidence
assert len(lineage) == 29
family = set()
for r in load_rows("sets-family/genealogy-pairs-preserve.csv"):
    ab = pair(ref(r["Verse A"]), ref(r["Verse B"]))
    prefix = "T6: same named person in textual genealogy: "
    assert r["Evidence"].startswith(prefix)
    evidence = r["Evidence"][len(prefix):]
    assert evidence and (ab not in lineage or lineage[ab] == evidence)
    lineage[ab] = evidence
    family.add(ab)
assert len(family) == 36 and len(lineage) == 49

# Whole-set removals are represented by deleting only their exact tags/raw
# groups, not by pruning any retained group's membership. The remaining
# pair exclusions are stored symmetrically by source book and verse.
filtered_pairs = {p for p in all_removed if p[0] not in removed_keys}
assert len(filtered_pairs) == 307563
assert len(all_removed) == len(filtered_pairs) + len(aggregate)
def local(r):
    return f"{r[1]}:{r[2]}"
def key(r):
    return f"{r[0]}.{r[1]}.{r[2]}"

routes = {
    b: {"version": 1, "excluded": {}, "lineage": {}}
    for b in books
}
for k, a, b in sorted(filtered_pairs, key=lambda p: (p[0], order(p[1]), order(p[2]))):
    for src, dest in [(a, b), (b, a)]:
        routes[src[0]]["excluded"].setdefault(local(src), {}).setdefault(k, []).append(key(dest))
for (a, b), evidence in sorted(lineage.items(), key=lambda p: (order(p[0][0]), order(p[0][1]))):
    for src, dest in [(a, b), (b, a)]:
        routes[src[0]]["lineage"].setdefault(local(src), []).append([*dest, evidence])

# Exhaustive round-trip reconstruction verifies that every emitted exclusion
# is pair-specific, that both directions exist and exactly the approved
# removals are encoded. No adjacency duplicates and no new lineage edges.
directions = 0
reconstructed = set()
for book, doc in routes.items():
    for lv, ks in doc["excluded"].items():
        src = (book, *map(int, lv.split(":")))
        for k, refs in ks.items():
            assert len(refs) == len(set(refs))
            for target in refs:
                dbook, dc, dv = target.split(".")
                dest = (dbook, int(dc), int(dv))
                assert key(src) in routes[dbook]["excluded"][local(dest)][k]
                reconstructed.add((k, *pair(src, dest)))
                directions += 1
assert reconstructed == filtered_pairs and directions == 615126
lineage_rebuilt = {}
lineage_dirs = 0
for book, doc in routes.items():
    for lv, entries in doc["lineage"].items():
        src = (book, *map(int, lv.split(":")))
        for b, c, v, evidence in entries:
            dest = (b, c, v)
            assert [*src, evidence] in routes[b]["lineage"][local(dest)]
            lineage_rebuilt[pair(src, dest)] = evidence
            lineage_dirs += 1
assert lineage_rebuilt == lineage and lineage_dirs == 98

# Write only the exact changed source files; unchanged array order, fields,
# notes (task 4), and values in every retained tag are preserved.
changes = {}
for b, chapters in tags.items():
    new = {c: [t for t in rows if t["key"] not in removed_keys] for c, rows in chapters.items()}
    if new != chapters:
        changes[D / f"tags/{b}.json"] = new
for b, refs in tag_refs.items():
    new = {k: rs for k, rs in refs.items() if k not in removed_keys}
    if new != refs:
        changes[D / f"tag-refs/{b}.json"] = new
raw["parallel_sets"] = [r for r in raw["parallel_sets"] if r["id"] not in raw_ids]
par_index["entries"] = [r for i, r in enumerate(par_index["entries"]) if i not in index_ids]
changes[D / "catalogues/parallel_passages.json"] = raw
changes[D / "catalogues-index.json"] = index

# Every allowed old carrier pair is still allowed; proof by exact membership
# preservation and the verified, exact exclusion set. Compute counts without
# materializing millions of unchanged edges.
before = sum(len(ms)*(len(ms)-1)//2 for ms in members.values())
after = sum(len(ms)*(len(ms)-1)//2 for k, ms in members.items() if k not in removed_keys) - len(filtered_pairs)
assert before - after == 340928
print(json.dumps({
    "distinct_carrier_pair_removals": len(all_removed),
    "whole_set_pairs": len(aggregate),
    "remaining_carrier_pair_exclusions": len(filtered_pairs),
    "exclusion_directions": directions,
    "explicit_lineage_pairs": len(lineage),
    "lineage_directions": lineage_dirs,
    "retained_event_pairs": len(retained),
    "removed_keys": len(removed_keys),
    "removed_tags": tag_records,
    "removed_ref_keys": ref_records,
    "removed_raw_records": len(raw_ids),
    "removed_index_entries": len(index_ids),
    "before_carrier_pairs_including_same_telling": before,
    "after_carrier_pairs": after,
    "modified_source_files": len(changes),
    "route_files": len(routes),
}, indent=2))
if args.write:
    for file, value in changes.items():
        if file.name == "parallel_passages.json":
            file.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        else:
            file.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    dest = D / "catalogue-routes"
    dest.mkdir(exist_ok=True)
    for b, route in routes.items():
        (dest / f"{b}.json").write_text(json.dumps(route, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
