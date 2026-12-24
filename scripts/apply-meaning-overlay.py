#!/usr/bin/env python3
"""Apply or verify the approved 23 Dec 2026 Strong-number meaning overlay.

Usage (from repo root):
  python scripts/apply-meaning-overlay.py BASE_STRONGS APPROVED_OVERLAY public/data/strongs.json
Use --verify-only to compare the deployed file without writing it.
Only the meaning/citation/source fields can change.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path

EXPECTED = Counter(RETAIN_CITE=505, REPLACE_WITH_SOURCE_TEXT=13452,
                   REPLACE_WITH_CITED_CROSS_REFERENCE=217, REMOVE_UNVERIFIED_MEANING=23)
BASE_SHA256 = "a5e4390c4e0f6dea31044965b73d5eb16e844f14fa2b87582aafe53678f0bbcd"
FIELDS = ("definition", "definitionCitation", "definitionSourceUrl")

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("baseline", type=Path)
parser.add_argument("overlay", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--verify-only", action="store_true")
args = parser.parse_args()

raw = args.baseline.read_bytes()
assert hashlib.sha256(raw).hexdigest() == BASE_SHA256, "Not the approved base dictionary"
base = json.loads(raw)
overlay = json.loads(args.overlay.read_bytes())
assert len(base) == len(overlay) == 14_197 and set(base) == set(overlay)
assert Counter(v["decision"] for v in overlay.values()) == EXPECTED
result = {}
for number, entry in base.items():
    approved = overlay[number]
    # Preserve all fields except the meaning and its source metadata.
    next_entry = {k: v for k, v in entry.items() if k not in FIELDS}
    if approved["decision"] == "REMOVE_UNVERIFIED_MEANING":
        assert not any(approved[k] for k in FIELDS), number
    else:
        assert all(approved[k] for k in FIELDS), number
        assert number in approved["definitionCitation"], number
        if approved["decision"] == "REPLACE_WITH_CITED_CROSS_REFERENCE":
            assert "(source cross-reference):" in approved["definition"], number
            assert "explicit reference to " in approved["definitionCitation"], number
        next_entry.update({k: approved[k] for k in FIELDS})
    result[number] = next_entry

assert len(result) == len(base)
assert sum("definition" not in e for e in result.values()) == 23
assert all({k: v for k, v in entry.items() if k not in FIELDS} ==
           {k: v for k, v in base[number].items() if k not in FIELDS}
           for number, entry in result.items())
if args.verify_only:
    assert json.loads(args.output.read_bytes()) == result
else:
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("PASS: 14,197 numbers; approved decision counts:", dict(EXPECTED))
print("PASS: all 14,174 meanings and citations exactly match overlay; 23 meaning fields absent")
print("PASS: all other fields byte-equivalent as decoded JSON")
