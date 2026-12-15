#!/usr/bin/env python3
"""Build quotation pathways: connections the Bible itself draws.

Source: the Berean Standard Bible's own footnotes (public domain). Where the
BSB notes an Old Testament verse "Cited in <New Testament verse>", that is a
quotation the text itself makes, not a reader poll. We record both
directions, typed as quotation, with the footnote as evidence.

Output: public/data/quotations/<BOOK>.json
  { "<chapter>": [ {book, chapter, fromVerse, toVerse, kind} ] }
kind: "quoted-by" (this chapter is quoted there) or "quotes" (this chapter
quotes there).
"""
import collections
import json
import pathlib
import re
import sys
import urllib.request
import zipfile
import io
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "quotations"
URL = "https://ebible.org/Scriptures/engbsb_usfx.zip"

NAMES = {
    "Genesis": "GEN", "Exodus": "EXO", "Leviticus": "LEV", "Numbers": "NUM",
    "Deuteronomy": "DEU", "Joshua": "JOS", "Judges": "JDG", "Ruth": "RUT",
    "1 Samuel": "1SA", "2 Samuel": "2SA", "1 Kings": "1KI", "2 Kings": "2KI",
    "1 Chronicles": "1CH", "2 Chronicles": "2CH", "Ezra": "EZR", "Nehemiah": "NEH",
    "Esther": "EST", "Job": "JOB", "Psalm": "PSA", "Psalms": "PSA", "Proverbs": "PRO",
    "Ecclesiastes": "ECC", "Song of Solomon": "SNG", "Isaiah": "ISA", "Jeremiah": "JER",
    "Lamentations": "LAM", "Ezekiel": "EZK", "Daniel": "DAN", "Hosea": "HOS",
    "Joel": "JOL", "Amos": "AMO", "Obadiah": "OBA", "Jonah": "JON", "Micah": "MIC",
    "Nahum": "NAM", "Habakkuk": "HAB", "Zephaniah": "ZEP", "Haggai": "HAG",
    "Zechariah": "ZEC", "Malachi": "MAL", "Matthew": "MAT", "Mark": "MRK",
    "Luke": "LUK", "John": "JHN", "Acts": "ACT", "Romans": "ROM",
    "1 Corinthians": "1CO", "2 Corinthians": "2CO", "Galatians": "GAL",
    "Ephesians": "EPH", "Philippians": "PHP", "Colossians": "COL",
    "1 Thessalonians": "1TH", "2 Thessalonians": "2TH", "1 Timothy": "1TI",
    "2 Timothy": "2TI", "Titus": "TIT", "Philemon": "PHM", "Hebrews": "HEB",
    "James": "JAS", "1 Peter": "1PE", "2 Peter": "2PE", "1 John": "1JN",
    "2 John": "2JN", "3 John": "3JN", "Jude": "JUD", "Revelation": "REV",
}
REF = re.compile(r"([1-3]?\s?[A-Z][a-z]+(?:\s(?:of\s)?[A-Z][a-z]+)?)\s+(\d+):(\d+)")


def load_xml() -> bytes:
    if len(sys.argv) > 1:
        return pathlib.Path(sys.argv[1]).read_bytes()
    with urllib.request.urlopen(URL) as r:
        z = zipfile.ZipFile(io.BytesIO(r.read()))
    return z.read("engbsb_usfx.xml")


def main() -> None:
    root = ET.fromstring(load_xml())
    edges = []  # (src_book, src_ch, src_v, dst_book, dst_ch, dst_v)
    for book in root.iter("book"):
        code = book.get("id")
        chapter = verse = None
        for el in book.iter():
            if el.tag == "c":
                chapter = int(el.get("id"))
            elif el.tag == "v":
                verse = int(el.get("id"))
            elif el.tag == "f" and chapter and verse:
                text = " ".join("".join(el.itertext()).split())
                m = re.search(r"Cited in (.+)$", text)
                if not m:
                    continue
                for name, ch, vs in REF.findall(m.group(1)):
                    dst = NAMES.get(" ".join(name.split()))
                    if dst:
                        edges.append((code, chapter, verse, dst, int(ch), int(vs)))
    by_book = collections.defaultdict(lambda: collections.defaultdict(list))
    seen = set()
    for sb, sc, sv, db, dc, dv in edges:
        for key, entry in (
            ((sb, sc), {"book": db, "chapter": dc, "fromVerse": sv, "toVerse": dv, "kind": "quoted-by"}),
            ((db, dc), {"book": sb, "chapter": sc, "fromVerse": dv, "toVerse": sv, "kind": "quotes"}),
        ):
            sig = (key, entry["book"], entry["chapter"], entry["fromVerse"], entry["toVerse"])
            if sig not in seen:
                seen.add(sig)
                by_book[key[0]][str(key[1])].append(entry)
    OUT.mkdir(parents=True, exist_ok=True)
    for code, chapters in by_book.items():
        (OUT / f"{code}.json").write_text(json.dumps(chapters, separators=(",", ":")))
    print(f"{len(edges)} quotation pathways across {len(by_book)} books -> {OUT}")


if __name__ == "__main__":
    main()
