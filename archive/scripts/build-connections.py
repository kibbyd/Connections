#!/usr/bin/env python3
"""Build chapter-level connection neighbourhoods for the board.

Source: OpenBible.info cross-references (CC BY 4.0), ~344,800 weighted
verse-to-verse pathways, drawn largely from the public-domain Treasury of
Scripture Knowledge. Votes = how many readers judged the verses belong
together; that weighting is the lens, stated in the app.

We aggregate to chapter level: for each chapter, the chapters it connects
to most strongly, keeping the single strongest verse pair as evidence.
Output: public/data/connections/<BOOK>.json
"""
import collections
import json
import pathlib
import sys
import urllib.request
import zipfile
import io

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "connections"
URL = "https://a.openbible.info/data/cross-references.zip"

# OpenBible book codes -> USFM codes used by the BSB data
BOOKS = {
    "Gen": "GEN", "Exod": "EXO", "Lev": "LEV", "Num": "NUM", "Deut": "DEU",
    "Josh": "JOS", "Judg": "JDG", "Ruth": "RUT", "1Sam": "1SA", "2Sam": "2SA",
    "1Kgs": "1KI", "2Kgs": "2KI", "1Chr": "1CH", "2Chr": "2CH", "Ezra": "EZR",
    "Neh": "NEH", "Esth": "EST", "Job": "JOB", "Ps": "PSA", "Prov": "PRO",
    "Eccl": "ECC", "Song": "SNG", "Isa": "ISA", "Jer": "JER", "Lam": "LAM",
    "Ezek": "EZK", "Dan": "DAN", "Hos": "HOS", "Joel": "JOL", "Amos": "AMO",
    "Obad": "OBA", "Jonah": "JON", "Mic": "MIC", "Nah": "NAM", "Hab": "HAB",
    "Zeph": "ZEP", "Hag": "HAG", "Zech": "ZEC", "Mal": "MAL", "Matt": "MAT",
    "Mark": "MRK", "Luke": "LUK", "John": "JHN", "Acts": "ACT", "Rom": "ROM",
    "1Cor": "1CO", "2Cor": "2CO", "Gal": "GAL", "Eph": "EPH", "Phil": "PHP",
    "Col": "COL", "1Thess": "1TH", "2Thess": "2TH", "1Tim": "1TI", "2Tim": "2TI",
    "Titus": "TIT", "Phlm": "PHM", "Heb": "HEB", "Jas": "JAS", "1Pet": "1PE",
    "2Pet": "2PE", "1John": "1JN", "2John": "2JN", "3John": "3JN", "Jude": "JUD",
    "Rev": "REV",
}


def parse_ref(ref: str):
    # e.g. Gen.1.1 or Gen.1.1-Gen.1.3 ; take the first verse
    ref = ref.split("-")[0]
    parts = ref.rsplit(".", 2)
    if len(parts) != 3:
        return None
    book, chapter, verse = parts
    code = BOOKS.get(book)
    if not code:
        return None
    return code, int(chapter), int(verse)


def load_lines():
    if len(sys.argv) > 1:
        return pathlib.Path(sys.argv[1]).read_text().splitlines()
    with urllib.request.urlopen(URL) as r:
        z = zipfile.ZipFile(io.BytesIO(r.read()))
    return z.read("cross_references.txt").decode().splitlines()


def main() -> None:
    # (book, chapter) -> {(book, chapter): [total_votes, best_votes, from_verse, to_verse]}
    agg = collections.defaultdict(dict)
    kept = 0
    for line in load_lines()[1:]:
        parts = line.split("\t")
        if len(parts) < 3:
            continue
        src, dst = parse_ref(parts[0]), parse_ref(parts[1])
        if not src or not dst:
            continue
        try:
            votes = int(parts[2])
        except ValueError:
            continue
        if votes <= 0:
            continue
        kept += 1
        for a, b in ((src, dst), (dst, src)):  # pathways run both ways
            key = (b[0], b[1])
            entry = agg[(a[0], a[1])].setdefault(key, [0, 0, a[2], b[2]])
            entry[0] += votes
            if votes > entry[1]:
                entry[1], entry[2], entry[3] = votes, a[2], b[2]
    OUT.mkdir(parents=True, exist_ok=True)
    by_book = collections.defaultdict(dict)
    for (book, chapter), targets in agg.items():
        ranked = sorted(targets.items(), key=lambda kv: -kv[1][0])[:12]
        by_book[book][str(chapter)] = [
            {"book": b, "chapter": c, "votes": v[0], "fromVerse": v[2], "toVerse": v[3], "bestVotes": v[1]}
            for (b, c), v in ranked
        ]
    for book, chapters in by_book.items():
        (OUT / f"{book}.json").write_text(json.dumps(chapters, separators=(",", ":")))
    print(f"{kept} pathways -> {len(by_book)} books in {OUT}")


if __name__ == "__main__":
    main()
