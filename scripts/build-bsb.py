#!/usr/bin/env python3
"""Build Straight Truth's starting text: the Berean Standard Bible.

Source: eBible.org USFX (engbsb), public domain, dedicated 30 April 2023.
The USFX carries Strong's numbers on individual words; we keep the clean
verse text now and the tagging can be mined later for the interlinear layer.

Usage: python3 scripts/build-bsb.py [path-to-engbsb_usfx.xml]
Downloads the USFX zip from eBible.org if no path is given.
Output: public/data/bsb/<BOOK>.json per book, plus index.json.
"""
import json
import pathlib
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
import io

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "bsb"
URL = "https://ebible.org/Scriptures/engbsb_usfx.zip"


def load_xml() -> bytes:
    if len(sys.argv) > 1:
        return pathlib.Path(sys.argv[1]).read_bytes()
    with urllib.request.urlopen(URL) as r:
        z = zipfile.ZipFile(io.BytesIO(r.read()))
    return z.read("engbsb_usfx.xml")


def clean(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r" ([,.;:!?%”’])", r"\1", text)
    text = re.sub(r"([“‘]) ", r"\1", text)
    return text


def main() -> None:
    root = ET.fromstring(load_xml())
    OUT.mkdir(parents=True, exist_ok=True)
    index = []
    total_verses = 0
    for book in root.iter("book"):
        code = book.get("id")
        name_el = book.find("h")
        name = clean("".join(name_el.itertext())) if name_el is not None else code
        chapters: dict[str, list[dict]] = {}
        chapter = None
        verse = None
        buf: list[str] = []

        def flush():
            nonlocal verse, buf
            if chapter is not None and verse is not None:
                text = clean("".join(buf))
                if text:
                    chapters.setdefault(str(chapter), []).append({"v": verse, "text": text})
            verse, buf = None, []

        footnote_ids = set()
        for f in book.iter("f"):
            for d in f.iter():
                footnote_ids.add(id(d))
        for el in book.iter():
            if id(el) in footnote_ids and el.tag != "f":
                continue
            if el.tag == "c":
                flush()
                chapter = int(el.get("id"))
            elif el.tag == "v":
                flush()
                verse = int(el.get("id"))
                if el.tail:
                    buf.append(el.tail)
            elif el.tag == "ve":
                flush()
            elif verse is not None:
                if el.tag == "f":
                    # footnote: skip its text, keep what follows it
                    if el.tail:
                        buf.append(el.tail)
                elif el.text:
                    buf.append(el.text)
                    if el.tail:
                        buf.append(el.tail)
        flush()
        if not chapters:
            continue
        verses = sum(len(v) for v in chapters.values())
        total_verses += verses
        data = {"code": code, "name": name, "chapters": chapters}
        (OUT / f"{code}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        index.append({"code": code, "name": name, "chapters": len(chapters), "verses": verses})
    (OUT / "index.json").write_text(json.dumps(
        {"translation": "Berean Standard Bible", "licence": "Public domain (dedicated 30 April 2023)",
         "source": "eBible.org USFX engbsb", "books": index},
        ensure_ascii=False, indent=1))
    print(f"{len(index)} books, {total_verses} verses -> {OUT}")


if __name__ == "__main__":
    main()
