// Where every verse sits in the web, for the verse you stand on.
// The path is the book you are in, verse by verse. Verses joined to it by the same event or a quotation stand
// beside the path, books that come earlier on the left and later ones on the right. Every other connected verse
// stands in the fields beyond them, which rise away from the path so they can all be seen. No verse is left out: each connection has a plate of its own.

export const SP = 10, WIN = 45;             // distance between verses on the path; how much of the path is drawn each way
export const roadAt = s => ({ x: 10 * Math.sin(s * 0.019) + 5 * Math.sin(s * 0.047 + 1.3), z: -s });
export const roadPos = (k, o) => { const p = roadAt(k * SP); return { x: p.x + o.x, y: 0.9 * Math.sin(k * 0.55), z: p.z + o.z }; };
const LANE0 = 18, LANE_GAP = 15.5, ROW = 6.6, COL = 7.5, F_ROW = 8, F_COL = 8.6;

export function buildLayout(store, B, key, off) {
  const kc = B.at.get(key), me = store.node(key), nodes = new Map(), road = [];
  const put = (k, p, kind, near) => { const n = store.node(k), e = { key: k, n, x: p.x, y: p.y, z: p.z, kind, road: kind === 'path', near }; nodes.set(k, e); return e; };
  const k0 = Math.max(0, kc - WIN), k1 = Math.min(B.seq.length - 1, kc + WIN);
  for (let k = k0; k <= k1; k++) { put(B.seq[k], roadPos(k, off), 'path', true); road.push(B.seq[k]); }

  // beside the path: same event and quotations, for the stretch of path in view
  const beside = new Map(), pairs = [];
  for (let k = k0; k <= k1; k++) for (const g of store.groupsAt(B, B.seq[k])) if (g.direct) for (const r of g.refs) {
    if (nodes.has(r)) { if (k < B.at.get(r)) pairs.push([B.seq[k], r, g.colour, k]); continue; }
    let e = beside.get(r); if (!e) beside.set(r, e = { ks: 0, n: 0, colour: g.colour }); e.ks += k; e.n++;
    if (B.seq[k] === key) { e.colour = g.colour; e.mine = true; }
    pairs.push([B.seq[k], r, g.colour, k]);
  }
  // a verse of this same book that is off the drawn path counts as the nearest book on its own side
  const shelf = n => n.b === me.b ? (n.ord < me.ord ? -0.5 : 0.5) : store.order.get(n.b) - store.order.get(me.b);
  const lanes = new Map();
  for (const [r, e] of beside) { const n = store.node(r), h = shelf(n); (lanes.get(h) ?? lanes.set(h, []).get(h)).push([r, e, n]); }
  // verses joined to the one you stand on come alongside you, so their lines fan out to the sides instead of bunching up ahead
  const edge = { '-1': LANE0, 1: LANE0 }, used = { '-1': [], 1: [] };      // used: lanes so far, with the stretches they hold
  for (const side of [-1, 1]) for (const h of [...lanes.keys()].filter(h => Math.sign(h) === side).sort((a, b) => Math.abs(a) - Math.abs(b))) {
    const arr = lanes.get(h).sort((a, b) => a[2].ord - b[2].ord), cols = Math.ceil(arr.length / 60);
    const rows = []; for (let i = 0; i < arr.length; i += cols) rows.push(arr.slice(i, i + cols));
    const want = rows.map(rw => rw.reduce((s, [, e]) => s + (e.mine ? 0.3 * e.ks / e.n + 0.7 * kc : e.ks / e.n), 0) / rw.length * SP), s = want.slice();
    for (let j = 1; j < s.length; j++) s[j] = Math.max(s[j], s[j - 1] + ROW);
    const drift = s.reduce((t, v, j) => t + v - want[j], 0) / s.length;
    // a short lane shares an earlier one where there is room, so the web stays close to the path
    const s0 = s[0] - drift * 0.55 - ROW, s1 = s[s.length - 1] - drift * 0.55 + ROW;
    let lane = cols > 1 ? null : used[side].find(l => l.held.every(([a, b]) => s1 < a || s0 > b));
    if (!lane) { lane = { x: edge[side], held: [] }; if (cols === 1) used[side].push(lane); edge[side] += (cols - 1) * COL + LANE_GAP; }
    lane.held.push([s0, s1]);
    rows.forEach((rw, j) => rw.forEach(([r, e], c) => {
      const t = s[j] - drift * 0.55, p = roadAt(t), q = j * cols + c;
      put(r, { x: p.x + off.x + side * (lane.x + c * COL) + Math.sin(q * 2.1) * (cols > 1 ? 0.5 : 1.6), y: Math.sin(q * 1.7 + h) * 1.4, z: p.z + off.z }, e.colour, true);
    }));
  }

  // the fields: every other verse joined to the one you stand on
  const groups = store.groupsAt(B, key), far = { '-1': [], 1: [] }, taken = new Set();
  for (const g of groups) if (!g.direct) for (const r of g.refs) if (!nodes.has(r) && !taken.has(r)) { taken.add(r); const n = store.node(r); far[n.ord < me.ord ? -1 : 1].push([n, g.colour]); }
  const total = far[-1].length + far[1].length, depth = Math.min(40, Math.max(9, Math.ceil(Math.sqrt(total * 0.9))));
  for (const side of [-1, 1]) {
    far[side].sort((a, b) => side * (a[0].ord - b[0].ord));      // nearest in the Bible stands nearest to you
    far[side].forEach(([n, colour], i) => {
      const c = Math.floor(i / depth), r = c % 2 ? depth - 1 - i % depth : i % depth;
      const s = kc * SP + 4 + r * F_ROW + (c % 2) * 3.4, p = roadAt(s);
      put(n.key, { x: p.x + off.x + side * (edge[side] + 4 + c * F_COL + Math.sin(i * 2.1) * 0.9), y: Math.sin(i * 1.7) * 1.2 + (4 + c * F_COL) * 0.13 + r * F_ROW * 0.035, z: p.z + off.z }, colour, false).lean = side;
    });
  }
  return { key, kc, off, nodes, road, groups, pairs, connected: new Set(groups.flatMap(g => g.refs)) };
}

// gentle curve between two plates; kept low, because a high arch seen end on looks like a column,
// and swung wide of the path when both plates are on it, so it never stands up along it like a pole
const hash = (a, b) => { let h = 7; const s = a < b ? a + b : b + a; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 17) / 17 - 0.5; };
export function curveOf(a, b, seq) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz), l = Math.hypot(dx, dz) || 1;
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
  if (seq) m.y += 0.15;
  else { m.y += 0.8 + Math.min(5, d * 0.03); const q = hash(a.key, b.key), k = Math.sign(q || 1) * (a.road && b.road ? 0.4 : 0.22 * Math.max(0.25, Math.abs(q))) * Math.min(60, d) * (a.key < b.key ? 1 : -1); m.x += -dz / l * k; m.z += dx / l * k; }
  return [{ x: a.x, y: a.y + 0.2, z: a.z }, m, { x: b.x, y: b.y + 0.2, z: b.z }];
}
