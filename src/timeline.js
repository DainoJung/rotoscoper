/**
 * timeline.js
 * What a self-playing demo does over time (a chat that types and answers, a
 * terminal, a rotating headline), read off the page without naming a single
 * element: which text appears, is typed, is replaced and leaves, and when.
 *
 * `roto trace` follows boxes frame by frame; this follows content. Both pages
 * are put on the clock under which most of what they do falls together, so a
 * slow load does not count as a difference.
 *
 * CLI: roto timeline <original> [rebuild] --root <css> [--do "click text=CLI"] --duration 20000
 */

// Runs in the page: looks every `every` ms and notes what changed.
function watchContent({ root, durationMs, every = 60 }) {
  const top = root ? document.querySelector(root) : document.body;
  if (!top) return Promise.resolve(null);
  const media = new Set(['IMG', 'VIDEO', 'CANVAS']);
  const base = (u) => { try { return decodeURIComponent(new URL(u, location.href).pathname.split('/').pop()).slice(0, 40); } catch { return ''; } };
  const events = [], live = new Map();
  // The words of an element with text of its own, together with what is written inline in it.
  const inline = (e) => [...e.children].every((c) => getComputedStyle(c).display.startsWith('inline') && inline(c));
  const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (e.children.length > 0 && !e.querySelector('img,video,canvas') && e.textContent.trim() !== '' && inline(e));
  const look = () => {
    const now = new Map(), dim = new Map();
    const seen = (e) => {
      if (!e || e === document.documentElement) return 1;
      if (!dim.has(e)) { const s = getComputedStyle(e); dim.set(e, s.display === 'none' || s.visibility === 'hidden' ? 0 : +s.opacity * seen(e.parentElement)); }
      return dim.get(e);
    };
    const walk = (e) => {
      const isMedia = media.has(e.tagName);
      if (isMedia || own(e)) {
        const r = e.getBoundingClientRect();
        if (r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && seen(e) > 0.4) {
          const what = isMedia ? `[${e.tagName.toLowerCase()} ${base(e.currentSrc || e.src || '')}]` : e.innerText.replace(/\s+/g, ' ').trim();
          if (isMedia || /[\p{L}\p{N}]/u.test(what)) now.set(e, what); // a spinner's glyph is not content
        }
        if (!isMedia && inline(e)) return;
      }
      for (const c of e.children) if (c.localName !== 'svg') walk(c);
    };
    walk(top);
    return now;
  };
  const start = performance.now();
  for (const [e, what] of look()) live.set(e, { what, since: 0, typed: null });
  const count = live.size;
  const done = (v, t) => { if (v.typed) { events.push({ t: v.typed.from, kind: 'typed', what: v.what, ms: v.typed.to - v.typed.from }); v.typed = null; } };
  return new Promise((resolve) => {
    const step = () => {
      const t = Math.round(performance.now() - start), now = look();
      for (const [e, what] of now) {
        const v = live.get(e);
        if (!v) { live.set(e, { what, since: t, typed: null, fresh: true }); continue; }
        if (v.what === what) {
          // Shown and left alone for a moment: it appeared whole. Otherwise it is being typed.
          if (v.fresh && t - v.since > 200) { events.push({ t: v.since, kind: 'appears', what }); v.fresh = false; }
          if (v.typed && t - v.typed.to > 700) done(v, t);
          continue;
        }
        const grows = what.length > v.what.length && what.startsWith(v.what.replace(/[|▍█_…]$/, '').slice(0, -1));
        if (grows && (v.fresh || v.typed || what.length - v.what.length < 12)) { v.typed = v.typed || { from: v.fresh ? v.since : t, to: t }; v.typed.to = t; v.fresh = false; } else {
          if (v.fresh) { events.push({ t: v.since, kind: 'appears', what: v.what }); v.fresh = false; }
          done(v, t);
          events.push({ t, kind: 'becomes', what, was: v.what });
        }
        v.what = what;
      }
      for (const [e, v] of live) {
        if (now.has(e)) continue;
        if (v.fresh) events.push({ t: v.since, kind: 'appears', what: v.what });
        done(v, t);
        events.push({ t, kind: 'leaves', what: v.what });
        live.delete(e);
      }
      if (t < durationMs) setTimeout(step, every);
      else {
        for (const v of live.values()) { if (v.fresh) events.push({ t: v.since, kind: 'appears', what: v.what }); done(v, t); }
        resolve({ events: events.sort((a, b) => a.t - b.t), start: count });
      }
    };
    setTimeout(step, every);
  });
}

async function timeline(page, { root = null, durationMs = 15000 } = {}) {
  if (root) {
    if (!(await page.locator(root).count())) throw new Error(`nothing on the page matches --root ${root}`);
    await page.locator(root).first().evaluate((e) => { const r = e.getBoundingClientRect(); scrollTo({ top: r.top + scrollY - Math.max(0, (innerHeight - r.height) / 2), behavior: 'instant' }); });
  }
  return page.evaluate(watchContent, { root, durationMs });
}

const secs = (ms) => `${(ms / 1000).toFixed(2)}s`;
const said = (w) => `"${w.replace(/\|/g, '/').slice(0, 70)}${w.length > 70 ? '…' : ''}"`;
const verb = (e) => (e.kind === 'typed' ? `typed over ${secs(e.ms)}` : e.kind === 'becomes' ? `replaces ${said(e.was)}` : e.kind);
const same = (e) => `${e.kind === 'becomes' ? 'appears' : e.kind}:${e.what.toLowerCase().replace(/\s+/g, '')}`;

/** How long one round takes when the demo starts over: the usual gap between two showings of the same text, or null. */
function loopOf(events) {
  const last = new Map(), gaps = [];
  for (const e of events) { if (e.kind === 'leaves') continue; const k = same(e); if (last.has(k)) gaps.push(e.t - last.get(k)); last.set(k, e.t); }
  if (gaps.length < 2) return null;
  gaps.sort((a, b) => a - b);
  const mid = gaps[Math.floor(gaps.length / 2)];
  return gaps.filter((g) => Math.abs(g - mid) < mid * 0.05 + 80).length >= gaps.length * 0.6 ? mid : null;
}

function timelineText({ events, start }) {
  if (!events.length) return `Nothing changed. ${start} texts and pictures were there all along.`;
  const rows = [];
  for (const e of events) {
    const prev = rows[rows.length - 1];
    if (prev && prev.kind === e.kind && e.kind !== 'typed' && e.kind !== 'becomes' && e.t - prev.t < 90) prev.all.push(e.what);
    else rows.push({ ...e, all: [e.what] });
  }
  const loop = loopOf(events);
  return [`${start} texts and pictures at the start.${loop ? ` It starts over every ${secs(loop)}.` : ''}`, '',
    ...rows.map((r) => `${secs(r.t).padStart(7)}  ${verb(r)}: ${r.all.slice(0, 6).map(said).join(', ')}${r.all.length > 6 ? ` and ${r.all.length - 6} more` : ''}`)].join('\n');
}

function timelineDiff(a, b, { tolMs = 250, limit = 50 } = {}) {
  const pairs = [], used = new Set(), lone = [];
  // One clock for both: the shift under which the most changes fall together, so one odd start does not move them all.
  const both = a.events.flatMap((e) => b.events.filter((f) => same(f) === same(e)).map((f) => [e, f.t - e.t]));
  const votes = both.map(([e, d]) => [e, d, new Set(both.filter(([, d2]) => Math.abs(d2 - d) <= tolMs / 2).map(([x]) => x)).size]);
  const [first, shift] = votes.reduce((p, q) => (q[2] > p[2] ? q : p), [null, 0, 0]);
  if (!first) return a.events.length ? 'The rebuild does none of what the original does here (no text in common).' : b.events.length ? 'Only the rebuild changes here.' : 'Nothing changes on either page.';
  for (const e of a.events) {
    const near = b.events.map((f, i) => [f, i]).filter(([f, i]) => !used.has(i) && same(f) === same(e)).sort((p, q) => Math.abs(p[0].t - shift - e.t) - Math.abs(q[0].t - shift - e.t))[0];
    if (near) { used.add(near[1]); pairs.push([e, near[0]]); } else lone.push(e);
  }
  // What only one recording was long enough to see is not a difference.
  const end = Math.min(a.events[a.events.length - 1].t, b.events[b.events.length - 1].t - shift), begin = Math.max(a.events[0].t, b.events[0].t - shift);
  const inside = (t) => t >= begin && t <= end;
  const rows = [
    ...pairs.filter(([e, f]) => inside(e.t) && (Math.abs(f.t - shift - e.t) > tolMs || (e.kind === 'typed' && Math.abs(f.ms - e.ms) > Math.max(tolMs, e.ms * 0.15))))
      .map(([e, f]) => [e.t, e.what, `${secs(e.t)} ${verb(e)} | ${secs(f.t - shift)} ${verb(f)}`]),
    ...lone.filter((e) => inside(e.t)).map((e) => [e.t, e.what, `${secs(e.t)} ${verb(e)} | not seen`]),
    ...b.events.filter((f, i) => !used.has(i) && inside(f.t - shift)).map((f) => [f.t - shift, f.what, `not seen | ${secs(f.t - shift)} ${verb(f)}`]),
  ].sort((p, q) => p[0] - q[0]);
  const groups = new Map(); // ten lines that come up together are one thing to fix
  for (const [, what, when] of rows) (groups.get(when) || groups.set(when, []).get(when)).push(what);
  const lines = [...groups].map(([when, all]) => `| ${said(all[0])}${all.length > 1 ? ` (and ${all.length - 1} more)` : ''} | ${when} |`);
  const loops = [loopOf(a.events), loopOf(b.events)];
  const round = loops[0] && loops[1] && Math.abs(loops[0] - loops[1]) > tolMs ? `One round takes ${secs(loops[0])} on the original and ${secs(loops[1])} on the rebuild.\n\n` : '';
  const head = `${pairs.length} of ${a.events.length} changes found on both.`;
  return rows.length ? `${round}${head}\n\n| What | Original | Rebuild |\n|---|---|---|\n${lines.slice(0, limit).join('\n')}${lines.length > limit ? `\n\n${lines.length - limit} more (--limit)` : ''}` : `${round}${head} All within ${tolMs} ms.`;
}

module.exports = { timeline, timelineText, timelineDiff, loopOf };
