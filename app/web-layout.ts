// Pure placement maths for the Connections Web ring (widths ≥700px; below
// that the web uses a stacked list, not a ring — see page.tsx).
//
// The prototype placed nodes on one ellipse by order alone, which piles
// cards on top of each other whenever the stage is narrow relative to the
// card size — on a phone the "ring" collapsed into an unreadable stack in
// the middle. This module instead FIT-TESTS every node: candidates are
// tried in order, each at its natural ring angle first and then at angles
// spiralling away from it, and a node is placed only where its rectangle
// (a) sits inside the stage, (b) clears the centre card, and (c) clears
// every node already placed. A node that fits nowhere comes back null —
// the caller folds it into the "+N more" list rather than letting it
// overlap. Positions are computed once per centre verse and never
// animated: the rendered web is static.
//
// Node cards carry their verse's FULL text (Daniel, 2026-12-19: no
// truncation anywhere in the web), so each candidate arrives with its own
// measured size — widths are uniform, heights vary with the text. The
// fit-test uses each node's own rectangle; a node too tall or too crowded
// to place comes back null and appears in full in the overflow list
// instead. No overlap is the hard rule: fewer placed nodes wins over a
// fuller ring every time.

export interface RingNodeSize {
  /** Card width in px. */
  w: number;
  /** Card height in px (the caller's estimate; see page.tsx). */
  h: number;
}

export interface RingDims {
  stageW: number;
  stageH: number;
  centreW: number;
  centreH: number;
  /** One size per candidate, in candidate order. */
  nodes: RingNodeSize[];
  /** px clearance kept between node cards, and between nodes and centre. */
  gutter?: number;
  /** px clearance kept between node cards and the stage edges. */
  inset?: number;
}

export interface RingPos {
  /** Node centre, as a percentage of the stage width. */
  x: number;
  /** Node centre, as a percentage of the stage height. */
  y: number;
}

interface Rect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

const inflate = (r: Rect, d: number): Rect => ({
  x1: r.x1 - d,
  y1: r.y1 - d,
  x2: r.x2 + d,
  y2: r.y2 + d,
});

/**
 * Place node cards on a ring around the centre card, one candidate per
 * entry in `d.nodes`. Returns one entry per candidate, in order: a
 * position, or null when no non-overlapping position exists for that
 * candidate. Non-null positions are guaranteed pairwise non-overlapping
 * (with `gutter` clearance), clear of the centre card, and inside the
 * stage — each judged on the candidate's own width and height.
 */
export function placeRingNodes(d: RingDims): (RingPos | null)[] {
  const gutter = d.gutter ?? 8;
  const inset = d.inset ?? 6;
  const { stageW: W, stageH: H, nodes } = d;
  const count = nodes.length;
  const centre: Rect = {
    x1: (W - d.centreW) / 2,
    y1: (H - d.centreH) / 2,
    x2: (W + d.centreW) / 2,
    y2: (H + d.centreH) / 2,
  };
  const centreBlocked = inflate(centre, gutter);
  // Ring radii: node centres travel the largest ellipse that keeps the
  // biggest card inside the stage, which maximises the room between
  // neighbours. Each candidate is still fit-tested on its own size.
  const maxW = Math.max(0, ...nodes.map((n) => n.w));
  const maxH = Math.max(0, ...nodes.map((n) => n.h));
  const rx = Math.max(0, W / 2 - maxW / 2 - inset);
  const ry = Math.max(0, H / 2 - maxH / 2 - inset);
  const placed: Rect[] = [];
  const out: (RingPos | null)[] = [];
  const steps = 72; // 5° search grid around the ring
  for (let i = 0; i < count; i++) {
    const { w: nw, h: nh } = nodes[i];
    const natural = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(count, 1);
    let pos: RingPos | null = null;
    // Natural angle first, then spiral outward ±1 step, ±2 steps, …
    for (let k = 0; k <= steps / 2 && !pos; k++) {
      const offsets = k === 0 ? [0] : [k, -k];
      for (const off of offsets) {
        const a = natural + (off * 2 * Math.PI) / steps;
        const cx = W / 2 + rx * Math.cos(a);
        const cy = H / 2 + ry * Math.sin(a);
        const r: Rect = {
          x1: cx - nw / 2,
          y1: cy - nh / 2,
          x2: cx + nw / 2,
          y2: cy + nh / 2,
        };
        if (r.x1 < 0 || r.y1 < 0 || r.x2 > W || r.y2 > H) continue;
        if (overlaps(r, centreBlocked)) continue;
        if (placed.some((p) => overlaps(r, inflate(p, gutter)))) continue;
        placed.push(r);
        pos = { x: (cx / W) * 100, y: (cy / H) * 100 };
        break;
      }
    }
    out.push(pos);
  }
  return out;
}
