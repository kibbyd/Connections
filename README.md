# Straight Truth

An unveiled study guide. No telling, just showing.

Passages are nodes. Connections are pathways. Every connection carries
its type, its evidence, and the lens that decided it counts. Nothing
enters without its evidence and its lens stated.

## The rule

- Just the knowledge that exists, not people's opinions.
- Explaining some, never adding.
- A catalogue entry is a claim: it carries the passages it came from
  and the inclusion rule that produced it.
- The buttons, connections and menus are the power. The design admits it.

## Design

- Starship transmission console frame, warm readable text inside it.
- Tablet-first, big writing, access menu as the spine.
- Super-lightweight reader first: crisp as Kindle, not janky.
- Reader for the words. Board (3D node graph) for the connections.
  Transmission modal when a connection opens.
- Next.js, pushed to Vercel, installable as a PWA. Must run well on a
  32GB Lenovo tablet slightly wider than a phone.

## Status (2026-12-20)

Whole Bible in the Berean Standard Bible, with connections opened from a
verse's 🔗. The 3D board and the ring layout are retired (see `archive/`).

## What the app shows, and where it comes from

| Layer | Source | Data |
|---|---|---|
| Bible text | Berean Standard Bible (public domain) | `public/data/bsb/` |
| Word by word | King James wording with Strong's numbers (source not recorded by the earlier build) | `public/data/interlinear/` |
| Word meanings | Strong's Concordance (1890) | `public/data/strongs.json` |
| Quotes | New Testament verses quoting the Old Testament, kept only where the shared words can be seen | `public/data/quotations/` |
| Same event | A. T. Robertson, *A Harmony of the Gospels* (1922), sections that set two or more accounts side by side | `scripts/robertson_sections.py` |
| Same words | Passages written word for word in two places | `parallel_passages.json`, category "identical" |
| Original word | Every verse holding one Greek or Hebrew word (Strong's number) | `definitions.json` + `strongs-occurrences-*.json` |
| Names, places, kings, people, measures, festivals | Marked where the name stands in the BSB text | `public/data/catalogues/` + `scripts/build-*.py` |

Verse marks live in `public/data/tags/<BOOK>.json`; each mark's full list of
verses is in `public/data/tag-refs/<BOOK>.json`.

## Rebuilding the data

Run the `scripts/build-*.py` scripts, then always finish with
`python3 scripts/fix-text-carried.py`, which holds the data to the rule
(its header lists what it changes). Still to do: the Samuel / Kings /
Chronicles same-event sets are out until they are checked against
W. D. Crockett's *A Harmony of the Books of Samuel, Kings, and Chronicles*
(1897).

## Archive

`archive/` holds earlier work the app no longer uses: old handoff notes,
the retired ring layout, reader-vote cross-references, and catalogues with
no sources. Nothing in it is served.
