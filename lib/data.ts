// Straight Truth data model.
// Passages are nodes. Connections are pathways.
// Every connection states its type, its evidence and its lens.
// Text: Berean Standard Bible (public domain, dedicated 30 April 2023).
// Full text lives in public/data/bsb/, built by scripts/build-bsb.py.

export type NodeType = "passage" | "king" | "miracle" | "prophet" | "place" | "measure";

export interface BibleNode {
  id: string;
  type: NodeType;
  ref: string;
  title: string;
  text: string;
}

export type LinkType = "echo" | "quotation" | "same-phrase" | "same-person" | "same-place" | "theme";

export interface Connection {
  from: string;
  to: string;
  type: LinkType;
  evidence: string; // what in the text makes this a connection
  lens: string; // the rule that decided it counts
}

export const centre: BibleNode = {
  id: "john-1-1",
  type: "passage",
  ref: "John 1:1-5",
  title: "In the beginning was the Word",
  text: "In the beginning was the Word, and the Word was with God, and the Word was God. He was with God in the beginning. Through Him all things were made, and without Him nothing was made that has been made. In Him was life, and that life was the light of men. The Light shines in the darkness, and the darkness has not overcome it.",
};

export const nodes: BibleNode[] = [
  centre,
  { id: "gen-1-1", type: "passage", ref: "Genesis 1:1", title: "In the beginning, God created", text: "In the beginning, God created the heavens and the earth." },
  { id: "gen-1-3", type: "passage", ref: "Genesis 1:3", title: "Let there be light", text: "God said, \"Let there be light,\" and there was light." },
  { id: "isa-9-2", type: "prophet", ref: "Isaiah 9:2", title: "The people who walked in darkness", text: "The people who walked in darkness have seen a great light. Those who lived in the land of the shadow of death, on them the light has shined." },
  { id: "john-8-12", type: "passage", ref: "John 8:12", title: "I am the light of the world", text: "Jesus therefore spoke to them again, saying, \"I am the light of the world. He who follows me will not walk in the darkness, but will have the light of life.\"" },
  { id: "col-1-16", type: "passage", ref: "Colossians 1:16", title: "All things were created through him", text: "For by him all things were created, in the heavens and on the earth, visible things and invisible things... all things have been created through him, and for him." },
  { id: "heb-1-3", type: "passage", ref: "Hebrews 1:3", title: "The radiance of his glory", text: "His Son is the radiance of his glory, the very image of his substance, and upholding all things by the word of his power." },
  { id: "1john-1-5", type: "passage", ref: "1 John 1:5", title: "God is light", text: "This is the message which we have heard from him and announce to you, that God is light, and in him is no darkness at all." },
  { id: "prov-8-22", type: "passage", ref: "Proverbs 8:22-23", title: "Wisdom, before the works of old", text: "Yahweh possessed me in the beginning of his work, before his deeds of old. I was set up from everlasting, from the beginning, before the earth existed." },
];

const LENS = "Counts when the same words, phrase or named subject appear in both passages. Shown, not interpreted.";

export const connections: Connection[] = [
  { from: "john-1-1", to: "gen-1-1", type: "same-phrase", evidence: "Both open with \"In the beginning\".", lens: LENS },
  { from: "john-1-1", to: "gen-1-3", type: "theme", evidence: "Light entering darkness: Genesis by command, John by the Word.", lens: LENS },
  { from: "john-1-1", to: "isa-9-2", type: "echo", evidence: "Light shining on people in darkness, in both.", lens: LENS },
  { from: "john-1-1", to: "john-8-12", type: "same-person", evidence: "The Word of John 1 names himself \"the light of the world\".", lens: LENS },
  { from: "john-1-1", to: "col-1-16", type: "same-phrase", evidence: "\"All things were made/created through him\" in both.", lens: LENS },
  { from: "john-1-1", to: "heb-1-3", type: "theme", evidence: "The Son upholding all things by his word; radiance/light.", lens: LENS },
  { from: "john-1-1", to: "1john-1-5", type: "same-phrase", evidence: "Light and darkness, no darkness overcoming, in both.", lens: LENS },
  { from: "john-1-1", to: "prov-8-22", type: "echo", evidence: "Present \"in the beginning\", before the earth, in both.", lens: LENS },
];

export interface Catalogue {
  id: string;
  label: string;
  icon: string;
  rule: string; // inclusion rule, stated
}

export const catalogues: Catalogue[] = [
  { id: "kings", label: "Kings", icon: "♛", rule: "Named as king in the text. Evidence passage shown for each." },
  { id: "miracles", label: "Miracles", icon: "✦", rule: "An act the text itself presents as beyond the ordinary course. Borderline cases flagged, not hidden." },
  { id: "prophets", label: "Prophets", icon: "☰", rule: "Called a prophet in the text, or introduced speaking for God." },
  { id: "places", label: "Places", icon: "◎", rule: "Named locations, shown where the text places them." },
  { id: "measures", label: "Measures", icon: "↔", rule: "Cubits, shekels, ephahs converted to modern equivalents, with the conversion assumption stated." },
  { id: "altars", label: "Altars", icon: "△", rule: "Altars the text says were built. Criteria stated because catalogue books differ." },
];
