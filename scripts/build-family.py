#!/usr/bin/env python3
"""Family trees marking, reviewed 2026-12-19. Daniel's method: check the
supplied catalogue against the text first, implement only what the text
delivers. This is the most collision-heavy catalogue: the text reuses the
same name for different people constantly, so the Kings method is applied
throughout — a mention belongs to a person only inside that person's own
narrative territory (book/chapter windows anchored on the catalogue's own
references), or at verses named one by one (ONLY sets). Matching is
CASE-SENSITIVE throughout: BSB capitalises personal names, and that is
what keeps ordinary words ("lot", "put") and lowercase class words out.

Review of family_trees.json (169 persons):

HELD OUT ENTIRELY (4): Cain's wife, Noah's wife, Lot's wife and the
daughter of Shua are never named in the text — there is no name to mark.
Their catalogue entries and original references stand; no tags.

BSB SURFACE-FORM CORRECTIONS (the text's spelling is the match; the
catalogue's name stays the tag name): Methushael -> "Methusael" (Gen 4:18,
the name's only verse); Tubal-Cain -> "Tubal-cain"; Ben-Ammi -> "Ben-ammi";
Luke 3 writes Greek forms — Kenan appears as "Cainan" at Luk 3:37 only
(Luk 3:36's Cainan, son of Arphaxad, is an extra LXX generation the
catalogue does not carry: held out); Salmon stands as "Sala" and Ram's
line as "Arni"/"Admin" in Luke 3 — the catalogue anchors neither form to
those verses, so they are not marked. Gershon stands as "Gershom" in the
1 Chronicles 6 genealogy of Levi's sons (1Ch 6:16,17,20,43 and the sons-of-
Levi list at 23:6) — marked ONLY there for Gershon; every other "Gershom"
is Moses' son and is not marked.

NAME CHANGES / SECOND FORMS (one catalogue entry, the text's own forms):
Abraham = Abraham + Abram; Sarah = Sarah + Sarai; Jacob = Jacob
everywhere + "Israel" in Genesis only (outside Genesis the word is the
nation; inside Genesis it names the man and his household — breadth
flagged); Esau = Esau + "Edom" only at the four verses where the text
glosses the man himself (Gen 25:30; 36:1; 36:8; 36:19); Benjamin =
Benjamin + "Ben-oni" (Gen 35:18 only); Solomon = Solomon + "Jedidiah"
(2Sa 12:25 only); Jethro = Jethro (Exodus) + "Reuel" only at Exo 2:18 and
Num 10:29 (Genesis 36 / 1Ch 1 Reuel is Esau's son); the Judah-line kings
under their second names: Abijah = Abijah + "Abijam" (1 Kings), Jehoram
of Judah = Jehoram + "Joram" (1Ch 3:11, Mat 1:8), Ahaziah of Judah =
Ahaziah + "Jehoahaz" (2Ch 21:17) + "Azariah" (2Ch 22:6 only), Uzziah =
Uzziah + "Azariah" (the nine 2 Kings 14-15 verses where the text calls
the king by his other name), Jehoiakim = Jehoiakim + "Eliakim" (2Ki
23:34, 2Ch 36:4), Jehoiachin = Jehoiachin + Jeconiah + Coniah.
Simon/Peter and Saul/Paul are NOT catalogue entries under either name —
nothing to merge.

SAME-NAME PARTITIONS (the heart of the build):
- Enoch of Cain's line: Gen 4 only. Enoch of Jared's line: Gen 5, 1Ch 1:3,
  Luk 3:37, Heb 11:5, Jud 1:14. Lamech likewise split by chapter (Gen 4 /
  Gen 5 + 1Ch 1:3 + Luk 3:36).
- Nahor the grandfather: Gen 11:22-25, 1Ch 1:26, Luk 3:34 only. Nahor the
  brother: the rest of Genesis' Nahor verses + Jos 24:2; Gen 24:10 ("the
  city of Nahor" — the word denotes the city) held out.
- Haran the man: Gen 11:26-29 only; every other Haran is the city or
  another man.
- Shelah of Arphaxad's line: Gen 10:24, Gen 11:12-15, 1Ch 1:18, 1:24,
  Luk 3:35. Shelah son of Judah: Gen 38, Gen 46:12, Num 26:20, 1Ch 2:3,
  4:21, Neh 11:5 (a Judahite genealogy naming him as ancestor). Neh 3:15
  is the Pool of Shelah, a place: held out.
- The Table-of-Nations sons are marked ONLY at the verses where the text
  names them as sons (Gen 10 / 1Ch 1 genealogies): Elam, Asshur, Lud,
  Aram (Gen 22:21's Aram is Kemuel's son), Cush (Gen 2:13 is the land;
  Psa 7's Cush is a Benjamite), Canaan (land mentions held out), Put,
  Mizraim, Gomer (Hos 1:3 is the wife; Eze 38 the people), Magog, Madai,
  Javan, Tubal, Meshech (1Ch 1:17's Meshech is Aram's son Mash), Tiras,
  Nimrod (Mic 5:6 "land of Nimrod" held out), Eber (the other Ebers of
  1Ch 5/8, Neh 12 and Num 24:24 held out), Moab the man (Gen 19:37 only),
  Midian Abraham's son (Gen 25:2,4; 1Ch 1:32,33 only — every other Midian
  is the people/land), Ham (Gen 5-10 + 1Ch 1; the town of Gen 14:5 and
  the "land of Ham" psalms held out).
- Ishmael: Genesis + 1Ch 1 only (the Ishmaels of 2Ki 25 / Jer 40-41,
  Ezr 10, 1Ch 8, 2Ch 23 are other men). Laban: Genesis only (Deu 1:1 is a
  place). Bethuel: Genesis only (1Ch 4:30 is a town). Milcah: Genesis
  only (Zelophehad's daughter Milcah held out). Adah: Gen 4 only (Gen 36
  Adah is Esau's wife). Naamah: Gen 4:22 only. Noah: everywhere except
  the four verses where BSB writes Zelophehad's daughter's name as
  "Noah" (Num 26:33; 27:1; 36:11; Jos 17:3). Terah: everywhere except
  the Num 33:27,28 campsite. Adam: everywhere except Jos 3:16 (the town).
  Abel: ONLY the nine verses naming him — the Abel- place compounds
  (Abel-meholah etc.) are not the man. Eli: 1Sa 1-4, 1Sa 14:3, 1Ki 2:27
  (Mat 27:46 "Eli, Eli" is Aramaic address to God, not the priest).
- The twelve sons and Joseph's sons: marked in the narrative (Genesis,
  Exo 1), the Exo 6 / Num 26 clan-father genealogies, the 1Ch 2:1-2 sons
  list, and each tribe's own 1 Chronicles genealogy chapter (Reuben 1Ch
  5, Simeon 1Ch 4, Levi 1Ch 6, Judah 1Ch 2+4:1, Gad 1Ch 5, Naphtali/Asher/
  Issachar 1Ch 7, Benjamin 1Ch 7-8). Tribal, territorial and
  institutional mentions (allotments, censuses, "tribe of X" formulas,
  Deu 33, Rev 7, the later histories) are held out and counted. Inside a
  tribe's own genealogy chapter the tribal uses ride along (flagged, the
  Zion precedent). Other same-name men are fenced out by the windows:
  Simeon of Luk 2 / 3:30 / Act 13:1, Levi the tax collector and Luke 3's
  Levis, Gad the prophet, Issachar of 1Ch 26:5, Joseph's tribal and
  later namesakes. Joseph the patriarch: Genesis, Exo 1 + 13:19, and
  named genealogy/look-back verses only (Num 26:28; 27:1; 1Ch 2:2; 5:1;
  5:2; Jos 24:32; Psa 105:17; Joh 4:5; Acts 7; Heb 11) — Psa 81:5 held
  out with the tribal psalms.
- Levi's sons: Gershon / Kohath / Merari marked at the sons lists and
  their 1Ch 6 genealogy (plus 1Ch 23:6; Kohath also 23:12 and the Num
  16:1 patronymic "Korah son of Izhar son of Kohath", and Num 26:57-58;
  Merari also 1Ch 23:21; 24:26,27). Clan-duty and allotment verses held
  out. Amram fenced from Ezr 10:34; Miriam from 1Ch 4:17; Nadab from the
  king of 1Ki 14-15; Eleazar and Phinehas fenced by windows to Aaron's
  line (the other Eleazars and Eli's son Phinehas held out).
- The Judah-line kings are windowed to their reign narratives and
  genealogy mentions, fencing out the same-name others: Israel's
  Ahaziah (1Ki 22 / 2Ki 1), Israel's Joash, Amaziah the priest of Bethel,
  Jehoram of Israel (BSB writes him "Jehoram" at 2Ki 1:17 and 3:1 — both
  outside Judah's windows), the recorder Jehoshaphat and Jehu's father,
  Amon the governor and the god Amon, Josiah of Zec 6:10, and every other
  Azariah (the chief priest of 2Ch 26, Dan 1's Abednego, the officials).
  Manasseh the king (2Ki 20-24 windows, 2Ch 32:33 + 33, 1Ch 3:13, Jer
  15:4, Mat 1:10) is partitioned from Manasseh Joseph's son (Gen 41-50,
  Num 26, 1Ch 7:14) and from the ~97 tribal/territorial mentions, which
  are held out. Zephaniah 1:1's Hezekiah (the king's great-grandfather
  line) rides with the king, as the text's genealogy is usually read.
- Zadok the high priest: 2Sa, 1Ki 1-4, the 1Ch genealogy/course chapters,
  Ezr 7:5, Neh 11:11. Held out: Jerusha's father (2Ki 15:33), the Neh
  builders/scribe, and Eze 40-48's "sons of Zadok" (a descendant class).
  1Ch 12:28's young Zadok rides along, identified with the priest.
  Nathan son of David: ONLY 2Sa 5:14, 1Ch 3:5, 1Ch 14:4, Luk 3:31 (the
  prophet Nathan is not a catalogue entry; Zec 12:12 held out).
- Matthew's genealogy-only men are marked at their Matthew verses alone:
  Abiud, Azor, Achim, Eliud, Matthan whole-Bible (their only verses);
  Eliakim ONLY Mat 1:13, Zadok ONLY Mat 1:14, Eleazar ONLY Mat 1:15,
  Jacob ONLY Mat 1:15,16 — every other bearer of those names held out.
- Mary the mother of Jesus: ONLY the 22 verses where the text names her
  as His mother (Mat 1-2 + 13:55; Mar 6:3; Luk 1-2; Joh 19:25 — the verse
  also names two other Marys, the mother stands in it; Act 1:14). The
  other 27 Mary verses (Magdalene, Mary of Bethany, Mary mother of James
  and Joseph, Mary of Clopas, Mark's mother, Rom 16:6) held out.
- Joseph husband of Mary: Mat 1-2 + Luk 1:27; 2:4; 2:16; 3:23; Joh 1:45;
  6:42. Not Mat 13:55 / Mar 6:3 (the brother Joseph), not Arimathea.
- James the Lord's brother: ONLY Mat 13:55, Mar 6:3, Act 12:17, 15:13,
  21:18, Gal 1:19, 2:9, 2:12, 1Co 15:7, Jas 1:1, Jud 1:1. The other 27
  James verses (the apostles and others) held out.
- John the Baptist: ONLY 105 verses across the Gospels and Acts, assigned
  verse by verse (the apostle John, John Mark, Peter's father Jonah-side
  "John" of Joh 1:42 and the rest held out — 50 mentions).
- Zechariah father of John: Luk 1 + Luk 3:2 only (Luk 11:51's murdered
  Zechariah and all OT Zechariahs held out). Jesus: every "Jesus" verse
  except Col 4:11 ("Jesus, who is called Justus").

BREADTH THAT RIDES ALONG (flagged, the Zion / Priests precedents): Jacob
as the nation in the Psalms and prophets under the name "Jacob"; Isaac at
Amo 7:9,16 ("house of Isaac"); David in Ezekiel's future-David passages;
"house of Aaron" psalms; Hezekiah at Zep 1:1. The word in those verses
names the man as the text's own reference point, and no honest line
separates them verse by verse.

DETAIL on each card: the person's family line composed from the
catalogue's own father / mother / spouses / children fields — nothing
else added. Relatives who are catalogue entries are named by their
catalogue names; relatives who are not entries are named from their
catalogue id (head segment, capitalised; "pharaoh_daughter" reads
"Pharaoh's daughter").
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
ICON = "\u2766"  # ❦
KIND = "Family"

def O(s):
    return {(b, int(c), int(v)) for b, c, v in
            re.findall(r"([A-Z0-9]+) (\d+):(\d+)", s)}
def W(s):
    if s == "ALL": return [("*", 0, 999)]
    return [(b, int(a), int(z)) for b, a, z in
            re.findall(r"([A-Z0-9*]+) (\d+)-(\d+)", s)]
def F(form, windows=None, only=None):
    return (form, W(windows) if windows else None, O(only) if only else None)

# id -> list of (form, windows, only); eligible = in a window OR in only,
# minus the person's EXCLUDE set.
SPECS = {
 "adam": [F("Adam", "ALL")],
 "eve": [F("Eve", "ALL")],
 "cain": [F("Cain", "ALL")],
 "abel": [F("Abel", only="GEN 4:2 GEN 4:4 GEN 4:8 GEN 4:9 GEN 4:25 MAT 23:35 LUK 11:51 HEB 11:4 HEB 12:24")],
 "seth": [F("Seth", "ALL")],
 "enosh": [F("Enosh", "ALL")],
 "kenan": [F("Kenan", "GEN 5-5, 1CH 1-1"), F("Cainan", only="LUK 3:37")],
 "mahalalel": [F("Mahalalel", "GEN 5-5, 1CH 1-1, LUK 3-3")],
 "jared": [F("Jared", "ALL")],
 "enoch": [F("Enoch", "GEN 5-5", "1CH 1:3 LUK 3:37 HEB 11:5 JUD 1:14")],
 "methuselah": [F("Methuselah", "ALL")],
 "lamech": [F("Lamech", "GEN 5-5, 1CH 1-1, LUK 3-3")],
 "noah": [F("Noah", "ALL")],
 "enoch_cain": [F("Enoch", "GEN 4-4")],
 "irad": [F("Irad", "ALL")],
 "mehujael": [F("Mehujael", "ALL")],
 "methushael": [F("Methusael", "ALL")],
 "lamech_cain": [F("Lamech", "GEN 4-4")],
 "adah": [F("Adah", "GEN 4-4")],
 "zillah": [F("Zillah", "ALL")],
 "jabal": [F("Jabal", "ALL")],
 "jubal": [F("Jubal", "ALL")],
 "tubal_cain": [F("Tubal-cain", "ALL")],
 "naamah": [F("Naamah", only="GEN 4:22")],
 "shem": [F("Shem", "ALL")],
 "ham": [F("Ham", "GEN 5-10, 1CH 1-1")],
 "japheth": [F("Japheth", "ALL")],
 "arphaxad": [F("Arphaxad", "ALL")],
 "shelah": [F("Shelah", only="GEN 10:24 GEN 11:12 GEN 11:13 GEN 11:14 GEN 11:15 1CH 1:18 1CH 1:24 LUK 3:35")],
 "eber": [F("Eber", "GEN 10-11, 1CH 1-1, LUK 3-3")],
 "peleg": [F("Peleg", "ALL")],
 "joktan": [F("Joktan", "ALL")],
 "reu": [F("Reu", "ALL")],
 "serug": [F("Serug", "ALL")],
 "nahor_1": [F("Nahor", only="GEN 11:22 GEN 11:23 GEN 11:24 GEN 11:25 1CH 1:26 LUK 3:34")],
 "terah": [F("Terah", "ALL")],
 "abraham": [F("Abraham", "ALL"), F("Abram", "ALL")],
 "nahor_2": [F("Nahor", "GEN 22-22, GEN 24-24, GEN 29-29, GEN 31-31, JOS 24-24", "GEN 11:26 GEN 11:27 GEN 11:28 GEN 11:29")],
 "haran": [F("Haran", only="GEN 11:26 GEN 11:27 GEN 11:28 GEN 11:29")],
 "lot": [F("Lot", "ALL")],
 "moab": [F("Moab", only="GEN 19:37")],
 "ben_ammi": [F("Ben-ammi", "ALL")],
 "milcah": [F("Milcah", "GEN 1-50")],
 "bethuel": [F("Bethuel", "GEN 1-50")],
 "elam": [F("Elam", only="GEN 10:22 1CH 1:17")],
 "asshur": [F("Asshur", only="GEN 10:22 1CH 1:17")],
 "lud": [F("Lud", only="GEN 10:22 1CH 1:17")],
 "aram": [F("Aram", only="GEN 10:22 GEN 10:23 1CH 1:17")],
 "cush": [F("Cush", only="GEN 10:6 GEN 10:7 GEN 10:8 1CH 1:8 1CH 1:9 1CH 1:10")],
 "nimrod": [F("Nimrod", "GEN 10-10", "1CH 1:10")],
 "mizraim": [F("Mizraim", "GEN 10-10, 1CH 1-1")],
 "put": [F("Put", only="GEN 10:6 1CH 1:8")],
 "canaan": [F("Canaan", only="GEN 9:18 GEN 9:22 GEN 9:25 GEN 9:26 GEN 9:27 GEN 10:6 GEN 10:15 1CH 1:8 1CH 1:13")],
 "gomer": [F("Gomer", "GEN 10-10, 1CH 1-1")],
 "magog": [F("Magog", only="GEN 10:2 1CH 1:5")],
 "madai": [F("Madai", "GEN 10-10, 1CH 1-1")],
 "javan": [F("Javan", "GEN 10-10, 1CH 1-1")],
 "tubal": [F("Tubal", "GEN 10-10, 1CH 1-1")],
 "meshech": [F("Meshech", only="GEN 10:2 1CH 1:5")],
 "tiras": [F("Tiras", "GEN 10-10, 1CH 1-1")],
 "sarah": [F("Sarah", "ALL"), F("Sarai", "ALL")],
 "hagar": [F("Hagar", "ALL")],
 "keturah": [F("Keturah", "ALL")],
 "ishmael": [F("Ishmael", "GEN 16-36, 1CH 1-1")],
 "isaac": [F("Isaac", "ALL")],
 "midian": [F("Midian", only="GEN 25:2 GEN 25:4 1CH 1:32 1CH 1:33")],
 "rebekah": [F("Rebekah", "ALL")],
 "laban": [F("Laban", "GEN 1-50")],
 "esau": [F("Esau", "ALL"), F("Edom", only="GEN 25:30 GEN 36:1 GEN 36:8 GEN 36:19")],
 "jacob": [F("Jacob", "ALL"), F("Israel", "GEN 1-50")],
 "leah": [F("Leah", "ALL")],
 "rachel": [F("Rachel", "ALL")],
 "bilhah": [F("Bilhah", "ALL")],
 "zilpah": [F("Zilpah", "ALL")],
 "reuben": [F("Reuben", "GEN 29-49, EXO 1-1, EXO 6-6, NUM 26-26, 1CH 2-2, 1CH 5-5")],
 "simeon": [F("Simeon", "GEN 29-49, EXO 1-1, EXO 6-6, NUM 26-26, 1CH 2-2, 1CH 4-4")],
 "levi": [F("Levi", "GEN 29-49, EXO 1-1, EXO 6-6, 1CH 2-2, 1CH 6-6", "NUM 26:59 HEB 7:9 HEB 7:10")],
 "judah": [F("Judah", "GEN 29-49, EXO 1-1, NUM 26-26, 1CH 2-2, 1CH 4-4, 1CH 5-5, MAT 1-1", "LUK 3:33 HEB 7:14 1CH 9:4")],
 "dan": [F("Dan", "GEN 30-49, EXO 1-1, NUM 26-26, 1CH 2-2")],
 "naphtali": [F("Naphtali", "GEN 30-49, EXO 1-1, NUM 26-26, 1CH 2-2, 1CH 7-7")],
 "gad": [F("Gad", "GEN 30-49, EXO 1-1, NUM 26-26, 1CH 2-2, 1CH 5-5")],
 "asher": [F("Asher", "GEN 30-49, EXO 1-1, NUM 26-26, 1CH 2-2, 1CH 7-7")],
 "issachar": [F("Issachar", "GEN 30-49, EXO 1-1, NUM 26-26, 1CH 2-2, 1CH 7-7")],
 "zebulun": [F("Zebulun", "GEN 30-49, EXO 1-1, NUM 26-26, 1CH 2-2")],
 "dinah": [F("Dinah", "GEN 1-50")],
 "joseph": [F("Joseph", "GEN 1-50, EXO 1-1, EXO 13-13, ACT 7-7, HEB 11-11", "NUM 26:28 NUM 27:1 1CH 2:2 1CH 5:1 1CH 5:2 JOS 24:32 PSA 105:17 JHN 4:5")],
 "benjamin": [F("Benjamin", "GEN 35-50, EXO 1-1, NUM 26-26, 1CH 2-2, 1CH 7-7, 1CH 8-8"), F("Ben-oni", only="GEN 35:18")],
 "asenath": [F("Asenath", "ALL")],
 "manasseh": [F("Manasseh", "GEN 41-50, NUM 26-26, 1CH 7-7")],
 "ephraim": [F("Ephraim", "GEN 41-50, NUM 26-26, 1CH 7-7")],
 "tamar": [F("Tamar", "GEN 38-38, RUT 4-4, 1CH 2-2, MAT 1-1")],
 "er": [F("Er", "GEN 38-38, GEN 46-46, NUM 26-26, 1CH 2-2")],
 "onan": [F("Onan", "GEN 38-38, GEN 46-46, NUM 26-26, 1CH 2-2")],
 "shelah_judah": [F("Shelah", only="GEN 38:5 GEN 38:11 GEN 38:14 GEN 38:26 GEN 46:12 NUM 26:20 1CH 2:3 1CH 4:21 NEH 11:5")],
 "perez": [F("Perez", "GEN 38-38, GEN 46-46, NUM 26-26, RUT 4-4, 1CH 2-2, 1CH 4-4, 1CH 9-9, NEH 11-11, MAT 1-1", "LUK 3:33")],
 "zerah": [F("Zerah", "GEN 38-38, GEN 46-46, JOS 7-7, JOS 22-22, 1CH 2-2, NEH 11-11, MAT 1-1", "NUM 26:20")],
 "hezron": [F("Hezron", "RUT 4-4, 1CH 2-2, 1CH 4-4, MAT 1-1", "GEN 46:12 NUM 26:21 LUK 3:33")],
 "ram": [F("Ram", only="RUT 4:19 1CH 2:9 1CH 2:10 MAT 1:3 MAT 1:4")],
 "amminadab": [F("Amminadab", "EXO 6-6, NUM 1-2, NUM 7-7, NUM 10-10, RUT 4-4, 1CH 2-2, MAT 1-1", "LUK 3:33")],
 "elisheba": [F("Elisheba", "ALL")],
 "nahshon": [F("Nahshon", "ALL")],
 "salmon": [F("Salmon", "ALL")],
 "rahab": [F("Rahab", "JOS 2-2, JOS 6-6, MAT 1-1, HEB 11-11, JAS 2-2")],
 "boaz": [F("Boaz", "RUT 1-4, 1CH 2-2, MAT 1-1", "LUK 3:32")],
 "ruth": [F("Ruth", "ALL")],
 "obed": [F("Obed", only="RUT 4:17 RUT 4:21 RUT 4:22 1CH 2:12 MAT 1:5 LUK 3:32")],
 "jesse": [F("Jesse", "ALL")],
 "david": [F("David", "ALL")],
 "bathsheba": [F("Bathsheba", "2SA 11-12, 1KI 1-2, 1CH 3-3")],
 "solomon": [F("Solomon", "ALL"), F("Jedidiah", only="2SA 12:25")],
 "nathan_david": [F("Nathan", only="2SA 5:14 1CH 3:5 1CH 14:4 LUK 3:31")],
 "rehoboam": [F("Rehoboam", "ALL")],
 "abijah_rehoboam": [F("Abijah", "2CH 11-13", "1CH 3:10 MAT 1:7"), F("Abijam", "1KI 14-15")],
 "asa": [F("Asa", "1KI 15-15, 1KI 22-22, 2CH 14-21, 1CH 3-3, MAT 1-1", "JER 41:9")],
 "jehoshaphat": [F("Jehoshaphat", "1KI 22-22, 2KI 3-3, 2KI 8-8, 2CH 17-22, MAT 1-1", "1KI 15:24 2KI 1:17 2KI 12:18 1CH 3:10")],
 "jehoram_judah": [F("Jehoram", "2KI 8-8, 2CH 21-22", "1KI 22:50 2KI 11:2"), F("Joram", only="1CH 3:11 MAT 1:8")],
 "ahaziah_judah": [F("Ahaziah", "2KI 8-11, 2CH 20-20, 2CH 22-22", "1CH 3:11"), F("Jehoahaz", only="2CH 21:17"), F("Azariah", only="2CH 22:6")],
 "joash_judah": [F("Joash", "2KI 11-12, 2CH 22-24", "2KI 13:1 1CH 3:11")],
 "amaziah_judah": [F("Amaziah", "2KI 14-14, 2CH 25-25, 1CH 3-3, MAT 1-1", "2CH 24:27")],
 "uzziah": [F("Uzziah", "2KI 15-15, 2CH 26-27, 1CH 3-3, ISA 1-1, ISA 6-6, ISA 7-7, HOS 1-1, AMO 1-1, ZEC 14-14, MAT 1-1"), F("Azariah", only="2KI 14:21 2KI 15:1 2KI 15:3 2KI 15:6 2KI 15:7 2KI 15:8 2KI 15:17 2KI 15:23 2KI 15:27")],
 "jotham": [F("Jotham", "2KI 15-15, 2CH 26-27, 1CH 3-3, ISA 1-1, HOS 1-1, MIC 1-1, MAT 1-1")],
 "ahaz": [F("Ahaz", "2KI 15-18, 2CH 27-29, 1CH 3-3, ISA 1-1, ISA 7-7, ISA 14-14, ISA 38-38, HOS 1-1, MIC 1-1, MAT 1-1")],
 "hezekiah": [F("Hezekiah", "2KI 16-20, 2CH 28-32, 1CH 3-3, 1CH 4-4, ISA 1-1, ISA 36-39, PRO 25-25, HOS 1-1, MIC 1-1, MAT 1-1", "JER 15:4 JER 26:18 JER 26:19 ZEP 1:1")],
 "manasseh_king": [F("Manasseh", "2KI 20-21, 2KI 23-23, 2KI 24-24, 2CH 33-33, 1CH 3-3, JER 15-15, MAT 1-1", "2CH 32:33")],
 "amon": [F("Amon", "2KI 21-21, 2CH 33-33, 1CH 3-3, MAT 1-1")],
 "josiah": [F("Josiah", "ALL")],
 "jehoiakim": [F("Jehoiakim", "2KI 23-24, 2CH 36-36, 1CH 3-3, JER 1-52, DAN 1-1"), F("Eliakim", only="2KI 23:34 2CH 36:4")],
 "jehoiachin": [F("Jehoiachin", "2KI 24-25, 2CH 36-36, 1CH 3-3, EST 2-2, JER 22-52, EZK 1-1, MAT 1-1"), F("Jeconiah", "2KI 24-25, 2CH 36-36, 1CH 3-3, EST 2-2, JER 22-52, MAT 1-1"), F("Coniah", "JER 22-22, JER 37-37")],
 "shealtiel": [F("Shealtiel", "ALL")],
 "zerubbabel": [F("Zerubbabel", "ALL")],
 "abiud": [F("Abiud", "ALL")],
 "eliakim_abiud": [F("Eliakim", only="MAT 1:13")],
 "azor": [F("Azor", "ALL")],
 "zadok_azor": [F("Zadok", only="MAT 1:14")],
 "achim": [F("Achim", "ALL")],
 "eliud": [F("Eliud", "ALL")],
 "eleazar_eliud": [F("Eleazar", only="MAT 1:15")],
 "matthan": [F("Matthan", "ALL")],
 "jacob_matthan": [F("Jacob", only="MAT 1:15 MAT 1:16")],
 "joseph_husband": [F("Joseph", "MAT 1-2", "LUK 1:27 LUK 2:4 LUK 2:16 LUK 3:23 JHN 1:45 JHN 6:42")],
 "mary_mother": [F("Mary", only="MAT 1:16 MAT 1:18 MAT 1:20 MAT 1:24 MAT 2:11 MAT 13:55 MRK 6:3 LUK 1:27 LUK 1:29 LUK 1:30 LUK 1:34 LUK 1:38 LUK 1:39 LUK 1:41 LUK 1:46 LUK 1:56 LUK 2:5 LUK 2:16 LUK 2:19 LUK 2:34 JHN 19:25 ACT 1:14")],
 "jesus": [F("Jesus", "ALL")],
 "james_lord_brother": [F("James", only="MAT 13:55 MRK 6:3 ACT 12:17 ACT 15:13 ACT 21:18 GAL 1:19 GAL 2:9 GAL 2:12 1CO 15:7 JAS 1:1 JUD 1:1")],
 "gershon": [F("Gershon", "GEN 46-46, EXO 6-6, 1CH 6-6", "NUM 3:17 NUM 3:18 NUM 26:57"), F("Gershom", only="1CH 6:16 1CH 6:17 1CH 6:20 1CH 6:43 1CH 23:6")],
 "kohath": [F("Kohath", "GEN 46-46, EXO 6-6, 1CH 6-6", "NUM 3:17 NUM 3:19 NUM 16:1 NUM 26:57 NUM 26:58 1CH 23:6 1CH 23:12")],
 "merari": [F("Merari", "GEN 46-46, EXO 6-6, 1CH 6-6", "NUM 3:17 NUM 3:20 NUM 26:57 1CH 23:6 1CH 23:21 1CH 24:26 1CH 24:27")],
 "amram": [F("Amram", "EXO 6-6, NUM 3-3, NUM 26-26, 1CH 6-6, 1CH 23-23")],
 "jochebed": [F("Jochebed", "ALL")],
 "miriam": [F("Miriam", "EXO 15-15, NUM 12-12, NUM 20-20, NUM 26-26, DEU 24-24, 1CH 6-6, MIC 6-6")],
 "aaron": [F("Aaron", "ALL")],
 "moses": [F("Moses", "ALL")],
 "zipporah": [F("Zipporah", "ALL")],
 "jethro": [F("Jethro", "EXO 1-50"), F("Reuel", only="EXO 2:18 NUM 10:29")],
 "nadab": [F("Nadab", "EXO 6-6, EXO 24-24, EXO 28-28, LEV 10-10, NUM 3-3, NUM 26-26, 1CH 6-6, 1CH 24-24")],
 "abihu": [F("Abihu", "ALL")],
 "eleazar": [F("Eleazar", "EXO 6-6, EXO 28-28, LEV 10-10, NUM 3-4, NUM 16-16, NUM 19-20, NUM 26-27, NUM 31-31, NUM 34-34, DEU 10-10, JOS 14-14, JOS 17-17, JOS 19-19, JOS 21-22, JOS 24-24, 1CH 6-6, 1CH 9-9, 1CH 24-24, EZR 7-7", "JDG 20:28")],
 "ithamar": [F("Ithamar", "ALL")],
 "phinehas": [F("Phinehas", "EXO 6-6, NUM 25-25, NUM 31-31, JOS 22-22, JOS 24-24, JDG 20-20, 1CH 6-6, 1CH 9-9, EZR 7-8, PSA 106-106")],
 "eli": [F("Eli", "1SA 1-4, 1SA 14-14, 1KI 2-2")],
 "samuel": [F("Samuel", "ALL")],
 "hannah": [F("Hannah", "ALL")],
 "zadok": [F("Zadok", "2SA 8-8, 2SA 15-20, 1KI 1-2, 1KI 4-4, 1CH 6-6, 1CH 9-9, 1CH 12-12, 1CH 15-16, 1CH 18-18, 1CH 24-24, 1CH 29-29, EZR 7-7", "NEH 11:11")],
 "zechariah_priest": [F("Zechariah", "LUK 1-1", "LUK 3:2")],
 "elizabeth": [F("Elizabeth", "ALL")],
 "john_baptist": [F("John", only="MAT 3:1 MAT 3:4 MAT 3:7 MAT 3:13 MAT 3:14 MAT 3:15 MAT 4:12 MAT 9:14 MAT 11:2 MAT 11:4 MAT 11:7 MAT 11:11 MAT 11:12 MAT 11:13 MAT 11:18 MAT 14:2 MAT 14:3 MAT 14:4 MAT 14:5 MAT 14:8 MAT 14:10 MAT 14:11 MAT 14:12 MAT 14:13 MAT 16:14 MAT 17:13 MAT 21:25 MAT 21:26 MAT 21:32 MRK 1:4 MRK 1:6 MRK 1:9 MRK 1:14 MRK 2:18 MRK 6:14 MRK 6:16 MRK 6:17 MRK 6:18 MRK 6:19 MRK 6:20 MRK 6:24 MRK 6:25 MRK 6:27 MRK 6:28 MRK 6:29 MRK 8:28 MRK 11:30 MRK 11:32 LUK 1:13 LUK 1:60 LUK 1:63 LUK 3:2 LUK 3:7 LUK 3:11 LUK 3:15 LUK 3:16 LUK 3:18 LUK 3:20 LUK 5:33 LUK 7:18 LUK 7:19 LUK 7:20 LUK 7:22 LUK 7:24 LUK 7:28 LUK 7:29 LUK 7:30 LUK 7:33 LUK 9:7 LUK 9:9 LUK 9:19 LUK 11:1 LUK 16:16 LUK 20:4 LUK 20:6 JHN 1:6 JHN 1:15 JHN 1:19 JHN 1:23 JHN 1:26 JHN 1:28 JHN 1:29 JHN 1:32 JHN 1:35 JHN 1:40 JHN 3:23 JHN 3:24 JHN 3:25 JHN 3:26 JHN 3:27 JHN 4:1 JHN 5:33 JHN 5:35 JHN 5:36 JHN 10:40 JHN 10:41 ACT 1:5 ACT 1:22 ACT 10:37 ACT 11:16 ACT 13:24 ACT 13:25 ACT 18:25 ACT 19:3 ACT 19:4")],
}
EXCLUDE = {
 "adam": O("JOS 3:16"),
 "jacob": O("MAT 1:15 MAT 1:16"),  # those two name Jacob father of Joseph
 "noah": O("NUM 26:33 NUM 27:1 NUM 36:11 JOS 17:3"),
 "terah": O("NUM 33:27 NUM 33:28"),
 "nahor_2": O("GEN 24:10"),
 "manasseh": O("1CH 7:29"),
 "josiah": O("ZEC 6:10"),
 "jesus": O("COL 4:11"),
}
HOLD_OUT = {"cain_wife", "noah_wife", "lot_wife", "shua_daughter"}

books = {}
for f in (ROOT/"public/data/bsb").glob("*.json"):
    if f.name == "index.json": continue
    d = json.loads(f.read_text()); books[d["code"]] = d
idx = json.loads((ROOT/"public/data/bsb/index.json").read_text())
order = {b["code"]: i for i, b in enumerate(idx["books"])}
REF = {"GEN":"Gen","EXO":"Exo","LEV":"Lev","NUM":"Num","DEU":"Deu","JOS":"Jos","JDG":"Jdg","RUT":"Rut","1SA":"1Sa","2SA":"2Sa","1KI":"1Ki","2KI":"2Ki","1CH":"1Ch","2CH":"2Ch","EZR":"Ezr","NEH":"Neh","EST":"Est","JOB":"Job","PSA":"Psa","PRO":"Pro","ECC":"Ecc","SNG":"Son","ISA":"Isa","JER":"Jer","LAM":"Lam","EZK":"Eze","DAN":"Dan","HOS":"Hos","JOL":"Joe","AMO":"Amo","OBA":"Oba","JON":"Jon","MIC":"Mic","NAM":"Nah","HAB":"Hab","ZEP":"Zep","HAG":"Hag","ZEC":"Zec","MAL":"Mal","MAT":"Mat","MRK":"Mar","LUK":"Luk","JHN":"Joh","ACT":"Act","ROM":"Rom","1CO":"1Co","2CO":"2Co","GAL":"Gal","EPH":"Eph","PHP":"Php","COL":"Col","1TH":"1Th","2TH":"2Th","1TI":"1Ti","2TI":"2Ti","TIT":"Tit","PHM":"Phm","HEB":"Heb","JAS":"Jas","1PE":"1Pe","2PE":"2Pe","1JN":"1Jo","2JN":"2Jo","3JN":"3Jo","JUD":"Jud","REV":"Rev"}

cat = json.loads((ROOT/"public/data/catalogues/family_trees.json").read_text())
persons = cat["persons"]
by_id = {p["id"]: p for p in persons}
names_by_id = {p["id"]: p["name"] for p in persons}

def rel_name(rid):
    if rid in names_by_id: return names_by_id[rid]
    if rid == "pharaoh_daughter": return "Pharaoh's daughter"
    return rid.split("_")[0].capitalize()

def family_detail(p):
    parts = []
    if p.get("father"): parts.append(f"Father: {rel_name(p['father'])}")
    if p.get("mother"): parts.append(f"Mother: {rel_name(p['mother'])}")
    sp = p.get("spouses") or []
    if sp: parts.append(("Spouse: " if len(sp) == 1 else "Spouses: ")
                         + ", ".join(rel_name(s) for s in sp))
    ch = p.get("children") or []
    if ch: parts.append("Children: " + ", ".join(rel_name(c) for c in ch))
    return " \u00b7 ".join(parts)

missing = [p["id"] for p in persons if p["id"] not in SPECS and p["id"] not in HOLD_OUT]
extra = [k for k in SPECS if k not in by_id]
print("persons without a spec:", missing)
print("specs without a person:", extra)

def eligible(windows, only, code, ch, v):
    if only and (code, ch, v) in only: return True
    if windows:
        return any((b == "*" or b == code) and a <= ch <= z for b, a, z in windows)
    return only is not None and False

results, empty = {}, {}
for p in persons:
    pid = p["id"]
    if pid in HOLD_OUT: continue
    found = {}
    for form, windows, only in SPECS[pid]:
        pat = re.compile(r"\b" + re.escape(form) + r"\b")  # case-sensitive
        for code, d in books.items():
            for chs, vs in d["chapters"].items():
                ch = int(chs)
                for v in vs:
                    key = (code, ch, v["v"])
                    if key in EXCLUDE.get(pid, set()): continue
                    if not eligible(windows, only, code, ch, v["v"]): continue
                    m = pat.search(v["text"])
                    if m:
                        prev = found.get(key)
                        if prev is None or m.start() < prev[1] or \
                           (m.start() == prev[1] and len(m.group(0)) > len(prev[0])):
                            found[key] = (m.group(0), m.start())
    refs = sorted(found, key=lambda r: (order[r[0]], r[1], r[2]))
    if refs: results[pid] = (p, {k: val[0] for k, val in found.items()}, refs)
    else: empty[pid] = p
print("marked:", len(results), "of", len(persons),
      "persons; total tags:", sum(len(r[2]) for r in results.values()))
print("held out (no name in text):", sorted(HOLD_OUT))
print("spec'd but zero deliverable mentions:", sorted(empty))
for pid, (p, found, refs) in results.items():
    print(f"  {p['name']:38s}: {len(refs)}")

for p in persons:
    if p["id"] in results:
        p["references"] = [f"{REF[c]}.{ch}.{v}" for c, ch, v in results[p["id"]][2]]
(ROOT/"public/data/catalogues/family_trees.json").write_text(json.dumps(cat, indent=1))

by_book = {}
for pid, (p, found, refs) in results.items():
    detail = family_detail(p)
    for c, ch, v in refs:
        by_book.setdefault(c, {}).setdefault(str(ch), []).append(
            {"verse": v, "icon": ICON, "kind": KIND, "name": p["name"],
             "match": found[(c, ch, v)], "detail": detail, "refs": refs})
for f in (ROOT/"public/data/tags").glob("*.json"):
    code = f.stem
    d = json.loads(f.read_text())
    changed = False
    for ch in list(d):
        kept = [t for t in d[ch] if t.get("kind") != KIND]
        if len(kept) != len(d[ch]): changed = True
        d[ch] = kept
        if not d[ch]: del d[ch]
    for ch, entries in by_book.get(code, {}).items():
        d.setdefault(ch, []).extend(entries)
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

