/**
 * compare.js
 * Compare two section-geometry dumps (original vs rebuild) and print a
 * markdown table of the differences.
 *
 * Matching does not rely on the two DOMs looking alike:
 *   - sections are aligned like a text diff (name and height decide a match),
 *     so one missing or extra section does not shift every section after it;
 *   - blocks inside a section are paired by nearest position and size,
 *     whatever their tag (a Framer DIV may be an IMG in the rebuild); a block
 *     that only overlaps another is paired with it when their sizes are alike,
 *     so a small round button is not paired with the image under it;
 *   - where a section starts is compared as the gap above it (from the end of
 *     the section before), so one section too tall does not move every row below.
 *
 * CLI: roto compare <original> <rebuild> [--tol 4] [--font-tol 0.5] [--radius-tol 1]
 */
const DEFAULT_TOL = { pos: 4, size: 4, radius: 1, font: 0.5, lineHeight: 1, letterSpacing: 0.2 };

function num(v) {
  if (v == null) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function parseDump(text) {
  const sections = [];
  let cur = null;
  for (const line of text.split('\n')) {
    const sec = line.match(/^## (.+?) — y(-?\d+) h(\d+)/);
    if (sec) {
      cur = { name: sec[1], y: +sec[2], h: +sec[3], blocks: [] };
      sections.push(cur);
      continue;
    }
    const b = line.match(/^(\w+) (-?\d+),(-?\d+),(\d+)x(\d+) r(\d+)(.*)$/);
    if (!b || !cur) continue;
    const rest = b[7];
    const pick = (re) => { const m = rest.match(re); return m ? m[1] : null; };
    cur.blocks.push({
      tag: b[1], x: +b[2], y: +b[3], w: +b[4], h: +b[5], r: +b[6],
      fs: num(pick(/ fs([\d.]+)px/)),
      lh: num(pick(/ lh(-?[\d.]+)px/)),
      ls: num(pick(/ ls(-?[\d.]+)px/)),
      ...(/ wt\d/.test(rest) ? { wt: num(pick(/ wt(\d+)/)), fv: pick(/ fv(\S+)/) || 'none' } : {}),
      text: pick(/ "(.*)"$/),
    });
  }
  return sections;
}

function sectionCost(a, b) {
  if (a.name === b.name) return 0;
  return Math.min(1, Math.abs(a.h - b.h) / Math.max(a.h, b.h, 1));
}

function alignSections(A, B, gap = 0.6) {
  const n = A.length, m = B.length;
  const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) D[i][0] = i * gap;
  for (let j = 1; j <= m; j++) D[0][j] = j * gap;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      D[i][j] = Math.min(
        D[i - 1][j - 1] + sectionCost(A[i - 1], B[j - 1]),
        D[i - 1][j] + gap,
        D[i][j - 1] + gap,
      );
    }
  }
  const pairs = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + sectionCost(A[i - 1], B[j - 1])) {
      pairs.push([A[i - 1], B[j - 1]]); i--; j--;
    } else if (j === 0 || (i > 0 && D[i][j] === D[i - 1][j] + gap)) { // at the edge there is one way back, whatever 6 * 0.6 comes to
      pairs.push([A[i - 1], null]); i--;
    } else {
      pairs.push([null, B[j - 1]]); j--;
    }
  }
  return pairs.reverse();
}

function blockDistance(p, q) {
  return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) + Math.abs(p.w - q.w) + Math.abs(p.h - q.h);
}

function overlapShare(p, q) {
  const w = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
  const h = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.min(p.w * p.h, q.w * q.h);
}

function pairBlocks(la, lb, maxDistance) {
  const cand = [];
  const alike = (p, q) => Math.min(p.w * p.h, q.w * q.h) >= 0.25 * Math.max(p.w * p.h, q.w * q.h);
  la.forEach((p, i) => lb.forEach((q, k) => {
    const d = blockDistance(p, q), o = overlapShare(p, q);
    if (d <= maxDistance || (o >= 0.5 && alike(p, q))) cand.push([d * (1 - o / 2), i, k]);
  }));
  cand.sort((a, b) => a[0] - b[0]);
  const usedA = new Set(), usedB = new Set(), pairs = [];
  for (const [, i, k] of cand) {
    if (usedA.has(i) || usedB.has(k)) continue;
    usedA.add(i); usedB.add(k);
    pairs.push([la[i], lb[k]]);
  }
  return {
    pairs,
    missing: la.filter((_, i) => !usedA.has(i)),
    extra: lb.filter((_, k) => !usedB.has(k)),
  };
}

function fmt(b) {
  let s = `${b.tag} ${b.x},${b.y} ${b.w}×${b.h} r${b.r}`;
  if (b.fs != null) s += ` fs${b.fs}`;
  if (b.lh != null) s += ` lh${b.lh}`;
  if (b.ls != null) s += ` ls${b.ls}`;
  if (b.wt != null) s += ` wt${b.wt}`;
  if (b.fv && b.fv !== 'none') s += ` fv${b.fv}`;
  return s;
}

function label(b, i) {
  return b.text ? `${b.tag} "${b.text}"` : `${b.tag}#${i + 1}`;
}

// Past half its short side a corner cannot get rounder: 999px and Tailwind's 33554400px draw the same pill.
const drawnRadius = (b) => (b.r == null || b.w == null || b.h == null ? b.r : Math.min(b.r, Math.min(b.w, b.h) / 2));

function blockDiffs(p, q, tol) {
  p = { ...p, r: drawnRadius(p) };
  q = { ...q, r: drawnRadius(q) };

  const checks = [['x', tol.pos], ['y', tol.pos], ['w', tol.size], ['h', tol.size], ['r', tol.radius],
    ['fs', tol.font], ['lh', tol.lineHeight], ['ls', tol.letterSpacing]];
  const off = checks.filter(([f, t]) => p[f] != null && q[f] != null && Math.abs(p[f] - q[f]) > t).map(([f]) => f);
  // Weight and a variable font's axes (optical size, width) change how wide the same size draws.
  for (const f of ['wt', 'fv']) if (p[f] != null && q[f] != null && p[f] !== q[f]) off.push(f);
  return off;
}

function diffDumps(origText, rebuildText, tolerance = {}) {
  const tol = { ...DEFAULT_TOL, ...tolerance };
  const rows = [];
  const add = (kind, text, gap = null) => rows.push({ kind, text, gap });
  const gapOf = (p, q, fields) => Math.max(0, ...fields.filter((f) => p[f] != null && q[f] != null).map((f) => Math.abs(p[f] - q[f])));
  const A = parseDump(origText), B = parseDump(rebuildText);
  // The space between the end of the section before (the top of the page for the first) and this one's start.
  const gapAbove = (list, s) => {
    const i = list.indexOf(s);
    return i > 0 ? s.y - (list[i - 1].y + list[i - 1].h) : s.y;
  };
  for (const [a, b] of alignSections(A, B)) {
    if (!a || !b) {
      const s = a || b;
      add(a ? 'section-missing' : 'section-extra', `| ${s.name} | section | ${a ? `y${a.y} h${a.h}` : 'missing'} | ${b ? `y${b.y} h${b.h}` : 'missing'} |`);
      continue;
    }
    const ga = gapAbove(A, a), gb = gapAbove(B, b);
    if (Math.abs(ga - gb) > tol.pos) add('top', `| ${a.name} | gap above | ${ga} | ${gb} |`, Math.abs(ga - gb));
    if (Math.abs(a.h - b.h) > tol.size) add('height', `| ${a.name} | height | ${a.h} | ${b.h} |`, Math.abs(a.h - b.h));
    const { pairs, missing, extra } = pairBlocks(a.blocks, b.blocks, Math.max(120, a.h * 0.25));
    pairs.sort(([p], [q]) => a.blocks.indexOf(p) - a.blocks.indexOf(q)).forEach(([p, q]) => {
      const d = blockDiffs(p, q, tol);
      if (d.length) add('off', `| ${a.name} | ${label(p, a.blocks.indexOf(p))} (${d.join(',')}) | ${fmt(p)} | ${fmt(q)} |`, gapOf(p, q, ['x', 'y', 'w', 'h']));
    });
    missing.forEach((p) => add('missing', `| ${a.name} | ${label(p, a.blocks.indexOf(p))} | ${fmt(p)} | missing |`));
    extra.forEach((q) => add('extra', `| ${a.name} | ${label(q, b.blocks.indexOf(q))} (rebuild) | missing | ${fmt(q)} |`));
  }
  return rows;
}

function compareDumps(origText, rebuildText, tolerance = {}) {
  const rows = diffDumps(origText, rebuildText, tolerance);
  return rows.length ? ['| Section | Item | Original | Rebuild |', '|---|---|---|---|', ...rows.map((r) => r.text)].join('\n') : 'No differences above tolerance.';
}

/** Numbers only, for the run log and telemetry: how many rows of each kind, and the largest px gap among paired blocks. */
function compareStats(origText, rebuildText, tolerance = {}) {
  const rows = diffDumps(origText, rebuildText, tolerance);
  const count = (k) => rows.filter((r) => r.kind === k).length;
  const gaps = rows.filter((r) => r.kind === 'off').map((r) => r.gap);
  return {
    rows: rows.length, off: count('off'), missing: count('missing'), extra: count('extra'),
    sections_missing: count('section-missing'), sections_extra: count('section-extra'), height_rows: count('height'),
    max_gap_px: gaps.length ? Math.round(Math.max(...gaps)) : 0,
  };
}

module.exports = { parseDump, alignSections, pairBlocks, diffDumps, compareDumps, compareStats, DEFAULT_TOL };
