import { useLayoutEffect, useRef, useState } from "react";

// The marks in the app, drawn here as shapes. None is a character from a font,
// so a device with no symbol or emoji font shows the same marks as any other.
// Each takes the colour of the text around it. All are one size: every
// drawing is cropped to its own edges and shown --icon wide or tall (globals.css).
const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const HEART = "M12.6 13.2C6 14.6 2.6 11.4 3.2 7.6 3.7 4.4 7.8 3.2 10 6.4 11.4 2.6 16 1.8 18.4 4.6 21.4 8.2 18 12 12.6 13.2Z";
const STAR = "M12 1.5 14.7 9.3 22.5 12 14.7 14.7 12 22.5 9.3 14.7 1.5 12 9.3 9.3Z";
const leaf = <><path d={HEART} fill="currentColor" /><path d="M12.6 13.2C10.4 16 11 20.4 15 20.6 17.8 20.7 18.8 18 17 16.8" {...line} /></>;

const SHAPES: Record<string, React.ReactNode> = {
  Family: leaf,
  "Parables of Jesus": <g transform="rotate(-90 12 12)">{leaf}</g>,
  Definitions: <g {...line}><path d="M15.8 5.4C14.8 1.8 8.4 2 8.4 5.8 8.4 9.4 16 9.6 16 13.8 16 15.2 15 16.2 13.8 16.6" /><path d="M8.2 18.6C9.2 22.2 15.6 22 15.6 18.2 15.6 14.6 8 14.4 8 10.2 8 8.8 9 7.8 10.2 7.4" /></g>,
  Parallels: <path d="M3 8.5H20.5M16.5 4.5 20.5 8.5 16.5 12.5M21 15.5H3.5M7.5 11.5 3.5 15.5 7.5 19.5" {...line} />,
  Places: <><circle cx="12" cy="12" r="6" {...line} /><path d="M12 2V9M12 15V22M2 12H9M15 12H22" {...line} /></>,
  Kings: <path d="M3 7.6 7.4 11.6 12 4.2 16.6 11.6 21 7.6 18.9 16.6H5.1ZM5.1 18.4H18.9V21H5.1Z" fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />,
  Peoples: <path d="M12 2.5A4.2 4.2 0 0 1 14.6 10C15 13 16 15.4 18.4 17.6V21H5.6V17.6C8 15.4 9 13 9.4 10A4.2 4.2 0 0 1 12 2.5Z" fill="currentColor" />,
  DailyLife: <><path d="M6.4 8.4 18.5 21M17.6 8.4 5.5 21" {...line} /><path d="M2.6 9.4 9 3.4 11.2 5.8 4.8 11.8ZM21.4 9.4 15 3.4 12.8 5.8 19.2 11.8Z" fill="currentColor" /></>,
  Prophets: <path d={STAR} fill="currentColor" />,
  "Miracles of Jesus": <path d={STAR} {...line} strokeWidth={1.7} />,
  Measures: <path d="M12 3V20.5M7.5 20.5H16.5M4.5 6.5H19.5M4.8 6.8 2 14H7.6ZM19.2 6.8 16.4 14H22ZM2 14C2.4 17 7.2 17 7.6 14M16.4 14C16.8 17 21.6 17 22 14" {...line} strokeWidth={1.7} />,
  Mountains: <path d="M12 3.5 22 20.5H2Z" fill="currentColor" />,
  Waters: <path d="M3 10C5.6 6.4 8.8 6.8 12 9S18.4 11.6 21 8M3 16.5C5.6 12.9 8.8 13.3 12 15.5S18.4 18.1 21 14.5" {...line} />,
  Festivals: <path d="M12 2 16.3 6.3 12 10.6 7.7 6.3ZM12 13.4 16.3 17.7 12 22 7.7 17.7ZM6.3 7.7 10.6 12 6.3 16.3 2 12ZM17.7 7.7 22 12 17.7 16.3 13.4 12Z" fill="currentColor" />,
  "Names of God": <path d="M12 2.5 20.2 16.8H3.8ZM12 21.5 3.8 7.2H20.2Z" {...line} strokeWidth={1.7} />,
  Covenants: <path d="M12 12C9.6 8.4 7.8 7.4 6 7.4A4.6 4.6 0 0 0 6 16.6C7.8 16.6 9.6 15.6 12 12 14.4 8.4 16.2 7.4 18 7.4A4.6 4.6 0 0 1 18 16.6C16.2 16.6 14.4 15.6 12 12Z" {...line} />,
  Prayers: <path d="M12 3.5V16M12 3.5C10.2 3.5 9.8 5 9.4 7L8.2 13 4.6 16.8 8 21 12 17.6 16 21 19.4 16.8 15.8 13 14.6 7C14.2 5 13.8 3.5 12 3.5Z" {...line} strokeWidth={1.8} />,
  history: <><path d="M6 6V18M18 6V18M9.2 10.2H14.8M9.2 13.8H14.8" {...line} strokeLinecap="butt" /><path d="M4.5 2H19.5A2.5 2.5 0 0 1 19.5 7H4.5A2.5 2.5 0 0 1 4.5 2ZM4.5 17H19.5A2.5 2.5 0 0 1 19.5 22H4.5A2.5 2.5 0 0 1 4.5 17Z" fill="currentColor" /></>,
  link: <path d="M10 14A4.6 4.6 0 0 0 16.6 14.3L20 10.9A4.6 4.6 0 0 0 13.4 4.4L11.6 6.2M14 10A4.6 4.6 0 0 0 7.4 9.7L4 13.1A4.6 4.6 0 0 0 10.6 19.6L12.4 17.8" {...line} strokeWidth={2.4} />,
  quote: <path d="M10.4 5.5C6 6.6 3 10 3 14.6A4 4 0 1 0 7 10.8C7.4 9.2 8.8 7.9 11 7.2ZM20.9 5.5C16.5 6.6 13.5 10 13.5 14.6A4 4 0 1 0 17.5 10.8C17.9 9.2 19.3 7.9 21.5 7.2Z" fill="currentColor" />,
  prev: <path d="M19 3.5V20.5L4.5 12Z" fill="currentColor" />,
  next: <path d="M5 3.5V20.5L19.5 12Z" fill="currentColor" />,
  to: <path d="M3 12H20.5M14 5.5 20.5 12 14 18.5" {...line} />,
};

// The smallest square around each drawing, its line width included.
const EDGES: Record<string, string> = {
  Family: "1.99 2.93 18.67 18.67",
  "Parables of Jesus": "2.93 3.34 18.67 18.67",
  Definitions: "1.82 1.82 20.36 20.36",
  Parallels: "2 2 20 20",
  Places: "1 1 22 22",
  Kings: "2.5 3.1 19 19",
  Peoples: "2.75 2.5 18.5 18.5",
  DailyLife: "2.6 3.3 18.8 18.8",
  Prophets: "1.5 1.5 21 21",
  "Miracles of Jesus": "0.65 0.65 22.7 22.7",
  Measures: "1.15 0.9 21.7 21.7",
  Mountains: "2 2 20 20",
  Waters: "2 2.25 20 20",
  Festivals: "2 2 20 20",
  "Names of God": "1.65 1.65 20.7 20.7",
  Covenants: "0.4 0.4 23.2 23.2",
  Prayers: "2.35 2.6 19.3 19.3",
  history: "2 2 20 20",
  link: "1.47 1.47 21.06 21.06",
  quote: "3 2.9 18.5 18.5",
  prev: "3.25 3.5 17 17",
  next: "3.75 3.5 17 17",
  to: "2 2.25 19.5 19.5",
};

export default function Icon({ name }: { name: string }) {
  return <svg className="ic" viewBox={EDGES[name]} aria-hidden="true" focusable="false">{SHAPES[name]}</svg>;
}

// A letter used as a mark: the Hebrew א, the Greek Ω and the close ×. It keeps
// the shape the reader's own font gives it, measured there, so it comes out the
// same size as the drawn marks whatever the font.
const measured = new Map<string, string>();
function edgesOf(letter: string, el: Element) {
  const { fontStyle, fontWeight, fontFamily } = getComputedStyle(el);
  const font = `${fontStyle} ${fontWeight} 100px ${fontFamily}`;
  const known = measured.get(font + letter);
  if (known) return known;
  const pen = document.createElement("canvas").getContext("2d");
  if (!pen) return null;
  pen.font = font; pen.textAlign = "left"; pen.direction = "ltr";
  const m = pen.measureText(letter);
  const w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const side = Math.max(w, h);
  if (!(side > 0)) return null;
  const box = [(w - side) / 2 - m.actualBoundingBoxLeft, (h - side) / 2 - m.actualBoundingBoxAscent, side, side].map((n) => n.toFixed(2)).join(" ");
  measured.set(font + letter, box);
  return box;
}

export function Letter({ children }: { children: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState("0 -61 62 62");
  useLayoutEffect(() => { const b = svg.current && edgesOf(children, svg.current); if (b) setBox(b); }, [children]);
  return <svg ref={svg} className="ic" viewBox={box} aria-hidden="true" focusable="false"><text x="0" y="0" fontSize="100" direction="ltr" fill="currentColor">{children}</text></svg>;
}
