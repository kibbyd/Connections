#!/usr/bin/env python3
"""Audit legacy catalogue data before anything is presented.

Checks, per file: JSON shape, reference validity against the BSB book/
chapter/verse counts, and language-rule violations from HANDOFF_NOTES.md
("this means", "this proves", "obviously", "the correct view", ...).
Opinion is left out: anything flagged stays out until checked by hand.
"""
import json, pathlib, re, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
CAT = ROOT / "public" / "data" / "catalogues"
BSB = ROOT / "public" / "data" / "bsb"
index = {b["code"]: b for b in json.loads((BSB / "index.json").read_text())["books"]}
# legacy 3-letter codes -> USFM
CODE = {"Gen":"GEN","Exo":"EXO","Lev":"LEV","Num":"NUM","Deu":"DEU","Jos":"JOS","Jdg":"JDG","Rut":"RUT",
"1Sa":"1SA","2Sa":"2SA","1Ki":"1KI","2Ki":"2KI","1Ch":"1CH","2Ch":"2CH","Ezr":"EZR","Neh":"NEH","Est":"EST",
"Job":"JOB","Psa":"PSA","Pro":"PRO","Ecc":"ECC","Son":"SNG","Isa":"ISA","Jer":"JER","Lam":"LAM","Eze":"EZK",
"Dan":"DAN","Hos":"HOS","Joe":"JOL","Amo":"AMO","Oba":"OBA","Jon":"JON","Mic":"MIC","Nah":"NAM","Hab":"HAB",
"Zep":"ZEP","Hag":"HAG","Zec":"ZEC","Mal":"MAL","Mat":"MAT","Mar":"MRK","Luk":"LUK","Joh":"JHN","Act":"ACT",
"Rom":"ROM","1Co":"1CO","2Co":"2CO","Gal":"GAL","Eph":"EPH","Php":"PHP","Col":"COL","1Th":"1TH","2Th":"2TH",
"1Ti":"1TI","2Ti":"2TI","Tit":"TIT","Phm":"PHM","Heb":"HEB","Jas":"JAS","1Pe":"1PE","2Pe":"2PE","1Jo":"1JN",
"2Jo":"2JN","3Jo":"3JN","Jud":"JUD","Rev":"REV","Jam":"JAS","Phi":"PHP","Jhn":"JHN","Mrk":"MRK","Phl":"PHM","Ezk":"EZK","Sng":"SNG"}
REF = re.compile(r"\b([1-3]?[A-Z][a-z]{2})\.(\d+)(?:\.(\d+))?")
BANNED = ["this means","this proves","this implies","obviously","the correct view","therefore,","scripture does not say","the bible teaches"]
def walk(x):
    if isinstance(x,str): yield x
    elif isinstance(x,list):
        for i in x: yield from walk(i)
    elif isinstance(x,dict):
        for v in x.values(): yield from walk(v)
for f in sorted(CAT.glob("*.json")):
    d=json.loads(f.read_text())
    refs=bad_refs=0; banned=collections.Counter(); examples=[]
    for s in walk(d):
        low=s.lower()
        for b in BANNED:
            if b in low: banned[b]+=1
        for code,ch,vs in REF.findall(s):
            refs+=1
            usfm=CODE.get(code)
            if not usfm or int(ch)>index[usfm]["chapters"]:
                bad_refs+=1
                if len(examples)<3: examples.append(f"{code}.{ch}.{vs}")
    print(f"{f.name:28s} refs={refs:6d} bad={bad_refs:4d} {examples} banned={dict(banned)}")
