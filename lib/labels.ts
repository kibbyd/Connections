// Plain words for what the reader sees. The data files keep their own kind
// names (the 3D web reads them too); only what is shown is worded here.
export const KIND_LABELS: Record<string, string> = {
  Family: "Person", Kings: "King", Prophets: "Prophet", Peoples: "People or group",
  Places: "Place", Waters: "Water", Mountains: "Mountain",
  Definitions: "Word", "Names of God": "Name for God",
  DailyLife: "Daily life", Measures: "Measure or time", Festivals: "Feast or holy day",
  Prayers: "Prayer", Covenants: "Covenant",
  "Miracles of Jesus": "Miracle", "Parables of Jesus": "Parable",
};

// A set of passages is labelled by what its own note says: the same event
// told more than once, almost the same words, similar words, or family lists.
export const kindLabel = (kind: string, detail = ""): string => {
  if (kind !== "Parallels") return KIND_LABELS[kind] ?? kind;
  if (detail.startsWith("Almost the same words")) return "Same words";
  if (detail.startsWith("Similar words")) return "Similar words";
  if (detail.startsWith("Family lists")) return "Family lists";
  return "Same event";
};

// The language a verse was first written in. The Aramaic parts are the ones
// marked as Aramaic in the original text.
const ARAMAIC: [string, number, number, number, number][] = [
  ["EZR", 4, 8, 6, 18], ["EZR", 7, 12, 7, 26], ["DAN", 2, 5, 7, 28], ["JER", 10, 11, 10, 11],
];
export const originalLanguage = (bookIndex: number, code: string, chapter: number, verse: number): string => {
  if (bookIndex >= 39) return "Greek";
  const at = chapter * 1000 + verse;
  return ARAMAIC.some(([b, c1, v1, c2, v2]) => b === code && at >= c1 * 1000 + v1 && at <= c2 * 1000 + v2) ? "Aramaic" : "Hebrew";
};

// What sort of word it is, in words anyone knows. Everything else in the
// grammar codes is left out.
export const wordSort = (pos: string, morphology: string): string => {
  if (/(^|[\s/])Np/.test(morphology) || /Proper Noun/.test(pos)) return "name";
  if (/Noun$/.test(pos) && !/Pronoun/.test(pos)) return "noun";
  if (/Verb$/.test(pos)) return "verb";
  if (/^(Hebrew )?Adjective$/.test(pos)) return "describing word";
  return "";
};

// The word-by-word files split a word into its parts with | and /.
export const cleanEnglish = (s: string): string => s.replace(/\s*\|\s*/g, " ").trim();
export const cleanOriginal = (s: string): string => s.replace(/\s*\/\s*/g, "");

export const WORD_NUMBER_NOTE = "Every Hebrew and Greek word has its own number, so you can find each verse that uses it.";
