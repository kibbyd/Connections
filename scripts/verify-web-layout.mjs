// Verification for the Connections Web ring placement (app/web-layout.ts)
// and for the overflow loop that consumes it in app/page.tsx.
//
// Run: node scripts/verify-web-layout.mjs
//
// Two layers are checked over a grid of realistic stage sizes (viewports
// 700–900px wide, modal heights up to the 46rem cap) and centre-card sizes
// (up to its CSS maximum of 64% of the stage height), with the maximum
// candidate count the web can produce (18 capped candidates, 19 with the
// overflow "more" node):
//   1. placeRingNodes: every position it returns is inside the stage,
//      clears the centre card, and does not overlap any other returned
//      position.
//   2. A simulation of the page's overflow loop: every candidate ends up
//      either placed on the ring or reachable through a placed overflow
//      "+N more" node — nothing is silently dropped.

import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = mkdtempSync(join(tmpdir(), "st-weblayout-"));
execFileSync(join(root, "node_modules/.bin/tsc"), [
  join(root, "app/web-layout.ts"),
  "--outDir", outDir,
  "--module", "es2022",
  "--target", "es2022",
  "--skipLibCheck",
], { stdio: "inherit" });
const { placeRingNodes } = await import(pathToFileURL(join(outDir, "web-layout.js")).href);

const NODE_W = 9.2 * 16; // .web-node width 9.2rem at a 16px root
const NODE_H = 8 * 16;   // .web-node height 8rem
const EPS = 1e-9;

const rectOf = (pos, W, H) => {
  const cx = (pos.x / 100) * W;
  const cy = (pos.y / 100) * H;
  return { x1: cx - NODE_W / 2, y1: cy - NODE_H / 2, x2: cx + NODE_W / 2, y2: cy + NODE_H / 2 };
};
const overlaps = (a, b) => a.x1 < b.x2 - EPS && a.x2 > b.x1 + EPS && a.y1 < b.y2 - EPS && a.y2 > b.y1 + EPS;

let failures = 0;
const fail = (msg) => { failures++; console.log("FAIL:", msg); };

function checkPositions(label, dims, positions) {
  const { stageW: W, stageH: H } = dims;
  const centre = {
    x1: (W - dims.centreW) / 2, y1: (H - dims.centreH) / 2,
    x2: (W + dims.centreW) / 2, y2: (H + dims.centreH) / 2,
  };
  const rects = [];
  positions.forEach((pos, i) => {
    if (!pos) return;
    const r = rectOf(pos, W, H);
    if (r.x1 < -EPS || r.y1 < -EPS || r.x2 > W + EPS || r.y2 > H + EPS)
      fail(`${label}: node ${i} out of stage bounds ${JSON.stringify(r)}`);
    if (overlaps(r, centre)) fail(`${label}: node ${i} overlaps centre card`);
    for (let j = 0; j < rects.length; j++)
      if (overlaps(r, rects[j].r)) fail(`${label}: node ${i} overlaps node ${rects[j].i}`);
    rects.push({ i, r });
  });
  return rects.length;
}

// Mirror of the overflow loop in app/page.tsx (group bookkeeping reduced
// to key sets; the geometry all comes from placeRingNodes itself).
function simulate(candidates, dims) {
  const overflowVerses = new Set();
  const overflowGroups = new Set();
  let cands = [...candidates];
  const addOverflow = (n) => {
    if (n.kind === "verse") overflowVerses.add(n.key);
    else if (n.kind === "more") overflowGroups.add(n.groupId);
  };
  for (let guard = 0; guard < 64; guard++) {
    const wantMore = overflowVerses.size > 0 || overflowGroups.size > 0;
    const trial = wantMore ? [...cands, { key: "overflow-more", kind: "overflowmore" }] : cands;
    const pos = placeRingNodes({ ...dims, count: trial.length });
    const unplaced = trial.filter((_, i) => !pos[i]);
    if (unplaced.length === 0) return { trial, pos, overflowVerses, overflowGroups };
    if (wantMore && !pos[pos.length - 1]) {
      const lastVerse = [...trial.slice(0, -1)].reverse().find((n) => n.kind === "verse");
      if (!lastVerse) return null;
      addOverflow(lastVerse);
      cands = cands.filter((n) => n.key !== lastVerse.key);
      continue;
    }
    for (const u of unplaced) addOverflow(u);
    const placedKeys = new Set(trial.filter((_, i) => pos[i]).map((n) => n.key));
    cands = cands.filter((n) => placedKeys.has(n.key));
  }
  return null;
}

const stageWs = [658, 676, 720, 780, 840, 858];
const stageHs = [430, 500, 560, 600, 660];
const centreWs = [220, 272];
const centreHs = [110, 180, 260, 380];

let worstPlaced18 = Infinity;
let worstLabel = "";
for (const stageW of stageWs) for (const stageH of stageHs)
  for (const centreW of centreWs) for (const centreH of centreHs) {
    if (centreH > stageH * 0.64 + 1) continue; // centre CSS max-height is 64%
    const dims = { stageW, stageH, centreW, centreH, nodeW: NODE_W, nodeH: NODE_H };
    const label = `stage ${stageW}x${stageH} centre ${centreW}x${centreH}`;
    for (const count of [18, 19]) {
      const pos = placeRingNodes({ ...dims, count });
      const placed = checkPositions(`${label} count=${count}`, dims, pos);
      if (count === 18 && placed < worstPlaced18) { worstPlaced18 = placed; worstLabel = label; }
    }
    // Caller simulation: the maximum candidate load, in two mixes.
    const mixes = [
      Array.from({ length: 18 }, (_, i) => ({ key: `v${i}`, kind: "verse", groupId: `g${i}` })),
      [
        ...Array.from({ length: 13 }, (_, i) => ({ key: `v${i}`, kind: "verse", groupId: `g${i}` })),
        ...Array.from({ length: 5 }, (_, i) => ({ key: `m${i}`, kind: "more", groupId: `g${13 + i}` })),
      ],
    ];
    for (const cands of mixes) {
      const res = simulate(cands, dims);
      if (!res) { fail(`${label}: overflow loop did not settle`); continue; }
      checkPositions(`${label} simulate`, dims, res.pos);
      const placedKeys = new Set(res.trial.filter((_, i) => res.pos[i]).map((n) => n.key));
      const morePlaced = placedKeys.has("overflow-more");
      for (const c of cands) {
        if (placedKeys.has(c.key)) continue;
        if (c.kind === "verse" && res.overflowVerses.has(c.key) && morePlaced) continue;
        if (c.kind === "more" && res.overflowGroups.has(c.groupId) && morePlaced) continue;
        fail(`${label}: candidate ${c.key} neither placed nor reachable via overflow`);
      }
    }
  }

console.log(`\nWorst case at count=18: ${worstPlaced18} of 18 nodes placed on the ring (${worstLabel}); the rest are reachable via the overflow list.`);
if (failures) { console.log(`${failures} FAILURE(S)`); process.exit(1); }
console.log("All checks passed: no overlaps, nothing out of bounds, nothing unreachable.");
