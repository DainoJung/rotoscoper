/**
 * compare.js
 * Compare two section-geometry dumps (original vs rebuild) and produce a
 * markdown table of the differences. Sections are matched by order;
 * blocks inside a section are matched by order within the same tag.
 *
 * Node usage:
 *   node compare.js original.txt rebuild.txt [tolerancePx]
 */
function parseDump(text) {
  const sections = [];
  let cur = null;
  for (const line of text.split('\n')) {
    const sec = line.match(/^## (.+?) — y(-?\d+) h(\d+)/);
    if (sec) { cur = { name: sec[1], y: +sec[2], h: +sec[3], blocks: [] }; sections.push(cur); continue; }
    const b = line.match(/^(\w+) (-?\d+),(-?\d+),(\d+)x(\d+) r(\d+)(?: fs([\d.]+)px)?/);
    if (b && cur) cur.blocks.push({ tag: b[1], x: +b[2], y: +b[3], w: +b[4], h: +b[5], r: +b[6], fs: b[7] ? +b[7] : null });
  }
  return sections;
}

function compareDumps(origText, rebuildText, tol = 4) {
  const A = parseDump(origText), B = parseDump(rebuildText);
  const rows = ['| Section | Item | Original | Rebuild |', '|---|---|---|---|'];
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const a = A[i], b = B[i];
    if (!a || !b) { rows.push(`| ${a?.name || b?.name} | section | ${a ? 'present' : 'missing'} | ${b ? 'present' : 'missing'} |`); continue; }
    if (Math.abs(a.h - b.h) > tol) rows.push(`| ${a.name} | height | ${a.h} | ${b.h} |`);
    const byTag = (list) => list.reduce((m, x) => ((m[x.tag] ||= []).push(x), m), {});
    const ta = byTag(a.blocks), tb = byTag(b.blocks);
    for (const tag of new Set([...Object.keys(ta), ...Object.keys(tb)])) {
      const la = ta[tag] || [], lb = tb[tag] || [];
      if (la.length !== lb.length) rows.push(`| ${a.name} | ${tag} count | ${la.length} | ${lb.length} |`);
      for (let k = 0; k < Math.min(la.length, lb.length); k++) {
        const p = la[k], q = lb[k];
        const diffs = ['x', 'y', 'w', 'h', 'r', 'fs'].filter((f) => p[f] != null && q[f] != null && Math.abs(p[f] - q[f]) > tol);
        if (diffs.length) rows.push(`| ${a.name} | ${tag}#${k + 1} (${diffs.join(',')}) | ${p.x},${p.y} ${p.w}×${p.h} r${p.r}${p.fs ? ' fs' + p.fs : ''} | ${q.x},${q.y} ${q.w}×${q.h} r${q.r}${q.fs ? ' fs' + q.fs : ''} |`);
      }
    }
  }
  return rows.join('\n');
}

if (typeof module !== 'undefined') {
  module.exports = { parseDump, compareDumps };
  if (require.main === module) {
    const fs = require('fs');
    const [, , a, b, tol] = process.argv;
    console.log(compareDumps(fs.readFileSync(a, 'utf8'), fs.readFileSync(b, 'utf8'), tol ? +tol : 4));
  }
}
