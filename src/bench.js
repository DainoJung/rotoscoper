/**
 * bench.js
 * Score how closely each rebuild of a site matches its original, as numbers
 * that can sit in one table across many sites and many ways of rebuilding.
 *
 *   layout   share of the original's blocks that the rebuild has within the
 *            tolerance on x, y, width and height (a missing section counts
 *            all its blocks as misses), the median worst-side error of the
 *            paired blocks, and the sections both pages have
 *   scroll   share of what the original shows (its leaves, or site.scroll.selector)
 *            that the rebuild shows within tolerance at each scrollY, paired
 *            by nearest position among all of the rebuild's visible elements
 *            (needs site.scroll: { points })
 *   timing   share of the original's elements that move during the intro
 *            (over at least two frames: a jump, such as a font swapping in,
 *            is not motion; nor is a loop, still moving in the last 200 ms
 *            of the trace, nor a cookie or consent notice)
 *            and whose match on the rebuild moves the same way: starting
 *            within 100 ms, lasting within 25% (or 100 ms), from the same
 *            place, size and opacity just before it sets off. Both intros are aligned on their first start, so a
 *            slower load is not counted. Elements are the original's leaves
 *            in the first viewport once the intro has played, or
 *            site.trace.selector, matched on the rebuild by box
 *            (needs site.trace: { duration })
 *   hover    share of the changes a hover makes on the original (transform,
 *            opacity, colors, shadow, filter, elements that appear) that the
 *            rebuild makes in the same box to the same value
 *            (needs site.hover: [{ scroll, at: [x, y] }])
 *
 * Selectors, if any, are for the original only: a rebuild's elements are
 * found by where they are, so no rebuild is tuned to the test.
 */
const { parseDump, alignSections, pairBlocks } = require('./compare.js');
const { matchElements } = require('./element-match.js');
const { hoverScore } = require('./hover-probe.js');

const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function layoutScore(origText, rebuildText, tol = 4) {
  const A = parseDump(origText), B = parseDump(rebuildText);
  let blocks = 0, within = 0, matched = 0;
  const errors = [];
  for (const [a, b] of alignSections(A, B)) {
    if (!a) continue;
    blocks += a.blocks.length;
    if (!b) continue;
    matched++;
    const { pairs } = pairBlocks(a.blocks, b.blocks, Math.max(120, a.h * 0.25));
    for (const [p, q] of pairs) {
      const err = Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.w - q.w), Math.abs(p.h - q.h));
      errors.push(err);
      if (err <= tol) within++;
    }
  }
  return { sections: `${matched}/${A.length}`, layoutMatch: pct(within, blocks), medianError: median(errors) };
}

function parseSequence(text) {
  const out = new Map();
  for (const line of text.split('\n')) {
    const m = line.match(/^(-?\d+): ?(.*)$/);
    if (!m) continue;
    out.set(+m[1], [...m[2].matchAll(/#\d+ (-?\d+),(-?\d+),(\d+)/g)].map((s) => [+s[1], +s[2], +s[3]]));
  }
  return out;
}

function scrollScore(origText, rebuildText, tol = 4) {
  const a = parseSequence(origText), b = parseSequence(rebuildText);
  let total = 0, within = 0;
  for (const [y, la] of a) {
    const lb = [...(b.get(y) || [])];
    total += la.length;
    for (const p of la) {
      let best = -1, bestD = Infinity;
      lb.forEach((q, k) => {
        const d = Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
        if (d < bestD) { bestD = d; best = k; }
      });
      if (best >= 0 && p.every((v, i) => Math.abs(v - lb[best][i]) <= tol)) { within++; lb.splice(best, 1); }
    }
  }
  return pct(within, total);
}

function motionOf(rows, name, tol, minMs = 34, restMs = 200) {
  const pts = rows.filter((r) => r[name]).map((r) => ({ t: r.t, v: [r[name].x, r[name].y, r[name].w, r[name].h, r[name].o * 100] }));
  if (pts.length < 2) return null;
  const last = pts[pts.length - 1].v;
  const tail = pts.filter((p) => p.t >= pts[pts.length - 1].t - restMs);
  if (tail.some((p) => Math.hypot(...p.v.map((x, i) => x - last[i])) > tol)) return null;
  const away = (v) => Math.hypot(...v.map((x, i) => x - last[i]));
  const total = away(pts[0].v);
  if (total <= tol) return null;
  const i10 = pts.findIndex((p) => away(p.v) <= total * 0.9);
  const start = pts[i10].t;
  const end = pts.find((p) => away(p.v) <= total * 0.1).t;
  if (end - start < minMs) return null;
  let i0 = i10 - 1;
  while (i0 > 0 && away(pts[i0].v) < total * 0.98) i0--;
  return { start, duration: end - start, from: pts[Math.max(0, i0)].v.map((x, i) => x - last[i]) };
}

function timingScore(a, b, { tolPx = 4, tolMs = 100, tolShare = 0.25 } = {}) {
  const names = [...new Set(a.rows.flatMap((r) => Object.keys(r)))].filter((k) => k !== 't');
  const moves = names.map((n) => [n, motionOf(a.rows, n, tolPx), motionOf(b.rows, n, tolPx)]).filter(([, p]) => p);
  if (!moves.length) return { timingMatch: null, startError: null };
  const both = moves.filter(([, , q]) => q);
  const shift = both.length ? Math.min(...both.map(([, p]) => p.start)) - Math.min(...both.map(([, , q]) => q.start)) : 0;
  const late = both.map(([, p, q]) => Math.abs(p.start - q.start - shift));
  const within = both.filter(([, p, q]) => Math.abs(p.start - q.start - shift) <= tolMs
    && Math.abs(p.duration - q.duration) <= Math.max(tolMs, p.duration * tolShare)
    && p.from.every((v, i) => Math.abs(v - q.from[i]) <= Math.max(tolPx, Math.abs(v) * tolShare))).length;
  return { timingMatch: pct(within, moves.length), startError: late.length ? Math.round(median(late)) : null };
}

function table(results) {
  const cell = (v, unit = '') => (v == null ? '–' : `${v}${unit}`);
  return [
    '| Site | Rebuild | Sections | Layout match | Median error | Scroll match | Timing match | Hover match |',
    '|---|---|---|---|---|---|---|---|',
    ...results.map((r) => `| ${r.site} | ${r.rebuild} | ${r.sections} | ${cell(r.layoutMatch, '%')} | ${cell(r.medianError, ' px')} | ${cell(r.scrollMatch, '%')} | ${cell(r.timingMatch, '%')} | ${cell(r.hoverMatch, '%')} |`),
  ].join('\n');
}

const labelsOf = (elements) => Object.fromEntries(elements.map((e, i) => [String(i), e && e.sel]).filter(([, sel]) => sel));

async function runBench(config, { measureUrl, scrollUrl, elementsUrl, traceUrl, hoverUrl, log = () => {} }) {
  const tol = config.tolerance || 4;
  const results = [];
  for (const site of config.sites) {
    const { scroll, trace, hover } = site;
    log(`${site.name}: measuring the original`);
    const targets = trace ? await elementsUrl(site.original, { selector: trace.selector || null, leavesOnly: !trace.selector, limit: trace.limit || 40, skipConsent: true, waitMs: trace.duration || 4000 }) : [];
    const o = {
      layout: await measureUrl(site.original),
      scroll: scroll ? await scrollUrl(site.original, { points: scroll.points, selector: scroll.selector || null, leavesOnly: !scroll.selector, limit: scroll.limit || 40, minSize: 16 }) : null,
      trace: trace ? await traceUrl(site.original, { labels: labelsOf(targets), duration: trace.duration || 4000 }) : null,
      hover: [],
    };
    for (const point of hover || []) o.hover.push(await hoverUrl(site.original, point, null));
    for (const [name, url] of Object.entries(site.rebuilds)) {
      log(`${site.name}: measuring ${name}`);
      const layout = layoutScore(o.layout, await measureUrl(url), tol);
      const scrollMatch = scroll ? scrollScore(o.scroll, await scrollUrl(url, { points: scroll.points, selector: null, leavesOnly: false, limit: 0, minSize: 16 }), tol) : null;
      let timing = { timingMatch: null, startError: null };
      if (trace) {
        const found = await elementsUrl(url, { selector: null, leavesOnly: false, limit: 0, waitMs: trace.duration || 4000 });
        timing = timingScore(o.trace, await traceUrl(url, { labels: labelsOf(matchElements(targets, found)), duration: trace.duration || 4000 }), { tolPx: tol });
      }
      let hoverMatch = null;
      if (o.hover.length) {
        let total = 0, matched = 0;
        for (const [k, point] of hover.entries()) {
          const r = hoverScore(o.hover[k].effects, (await hoverUrl(url, point, o.hover[k].region)).effects, tol);
          total += r.total;
          matched += r.matched;
        }
        hoverMatch = pct(matched, total);
      }
      results.push({ site: site.name, rebuild: name, ...layout, scrollMatch, ...timing, hoverMatch });
    }
  }
  return results;
}

module.exports = { layoutScore, parseSequence, scrollScore, motionOf, timingScore, table, runBench };
