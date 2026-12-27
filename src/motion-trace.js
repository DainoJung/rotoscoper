/**
 * motion-trace.js
 * Record how chosen elements move over time (position, size, and opacity as
 * seen, that is with every ancestor's opacity multiplied in),
 * sampled every rendered frame on the page's own clock, with the exact time
 * of every class change, and compare two recordings after aligning them on
 * the moment their motion starts. Values between frames are interpolated.
 *
 * Why align: two pages start their intro at different times after the tab
 * opens (fonts, a hero image decode, a heavier bundle). Compared from tab
 * open, a correct rebuild can look hundreds of ms early or late.
 *
 * Start recording as soon as the page commits, before its intro runs:
 * every selector is looked up again each frame, so an element that is not in
 * the DOM yet, or that a framework swaps while hydrating, is still followed.
 *
 * An anchor is either { label }: the last frame before that element moved or
 * changed opacity, the one to use for comparing motion; or
 * { label, classGone: 'pre' }: the moment the script removed that class,
 * which checks the script's timing but sits up to one frame before the
 * motion it starts. Hidden tabs stop rendering frames: record in a visible
 * tab or a headless browser.
 */
async function traceMotion(page, { labels, durationMs = 5000 }) {
  return page.evaluate(async ([labels, durationMs]) => {
    const rows = [], classes = [], els = {};
    // Thrown inside a frame, a selector the page cannot read would leave the recording waiting for ever.
    for (const [n, sel] of Object.entries(labels)) {
      try { document.querySelector(sel); } catch (_) { throw new Error(`--label ${n}: "${sel}" is not a CSS selector (text= and :has-text() only work in --do)`); }
    }
    const cls = (e) => (typeof e.className === 'string' ? e.className : '');
    const opacity = (e) => {
      let o = 1;
      for (let p = e; p && p !== document.documentElement; p = p.parentElement) o *= +getComputedStyle(p).opacity;
      return o;
    };
    const mo = new MutationObserver((list) => {
      const t = performance.now();
      for (const m of list) for (const [n, e] of Object.entries(els)) if (m.target === e) classes.push({ t, label: n, c: cls(e) });
    });
    const resolve = () => {
      for (const [n, sel] of Object.entries(labels)) {
        const e = document.querySelector(sel);
        if (e && e !== els[n]) { els[n] = e; mo.observe(e, { attributes: true, attributeFilter: ['class'] }); }
      }
    };
    const t0 = performance.now();
    await new Promise((done) => {
      const frame = (now) => {
        resolve();
        const row = { t: now };
        for (const n of Object.keys(labels)) {
          const e = els[n];
          if (!e) { row[n] = null; continue; }
          const r = e.getBoundingClientRect();
          row[n] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), o: +opacity(e).toFixed(2), c: cls(e) };
        }
        rows.push(row);
        if (now - t0 < durationMs) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    });
    mo.disconnect();
    return { rows, classes };
  }, [labels, durationMs]);
}

function changed(p, q) {
  return Math.abs(p.x - q.x) > 1 || Math.abs(p.y - q.y) > 1 || Math.abs(p.w - q.w) > 1 || Math.abs(p.o - q.o) > 0.01;
}

function anchorTime(trace, anchor) {
  const rows = trace.rows;
  if (anchor.classGone) {
    const has = (c) => ` ${c} `.includes(` ${anchor.classGone} `);
    const first = rows.find((r) => r[anchor.label]);
    if (!first || !has(first[anchor.label].c)) return null;
    const m = trace.classes.find((x) => x.label === anchor.label && !has(x.c));
    return m ? m.t : null;
  }
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1][anchor.label], cur = rows[i][anchor.label];
    if (prev && cur && changed(prev, cur)) return rows[i - 1].t;
  }
  return null;
}

function sampleAt(rows, t) {
  let i = rows.findIndex((r) => r.t >= t);
  if (i <= 0) return rows[i === 0 ? 0 : rows.length - 1];
  const a = rows[i - 1], b = rows[i], f = (t - a.t) / (b.t - a.t);
  const out = { t };
  for (const k of Object.keys(a)) {
    if (k === 't') continue;
    const p = a[k], q = b[k];
    out[k] = p && q ? { x: Math.round(p.x + (q.x - p.x) * f), y: Math.round(p.y + (q.y - p.y) * f), w: Math.round(p.w + (q.w - p.w) * f),
      h: Math.round(p.h + (q.h - p.h) * f), o: +(p.o + (q.o - p.o) * f).toFixed(2), c: f < 0.5 ? p.c : q.c } : (f < 0.5 ? p : q);
  }
  return out;
}

function compareTraces(a, b, { anchor, offsets, tolPx = 3, tolOpacity = 0.05 }) {
  const ta = anchorTime(a, anchor), tb = anchorTime(b, anchor);
  if (ta == null || tb == null) return `anchor not found (original: ${ta}, rebuild: ${tb})`;
  const names = Object.keys(a.rows[0]).filter((k) => k !== 't');
  const ms = (t) => Math.round(t);
  const rows = [`anchor: original ${ms(ta)} ms, rebuild ${ms(tb)} ms after their own page start (shift ${ms(tb - ta)} ms)`, '',
    '| ms after anchor | element | original | rebuild |', '|---|---|---|---|'];
  for (const off of offsets) {
    const ra = sampleAt(a.rows, ta + off), rb = sampleAt(b.rows, tb + off);
    for (const n of names) {
      const p = ra[n], q = rb[n];
      if (!p || !q) { rows.push(`| ${off} | ${n} | ${p ? 'present' : 'missing'} | ${q ? 'present' : 'missing'} |`); continue; }
      const off2 = Math.abs(p.x - q.x) > tolPx || Math.abs(p.y - q.y) > tolPx || Math.abs(p.w - q.w) > tolPx
        || Math.abs(p.h - q.h) > tolPx || Math.abs(p.o - q.o) > tolOpacity;
      if (off2) rows.push(`| ${off} | ${n} | ${p.x},${p.y} ${p.w}×${p.h} op${p.o} | ${q.x},${q.y} ${q.w}×${q.h} op${q.o} |`);
    }
  }
  return rows.length > 4 ? rows.join('\n') : `${rows[0]}\n\nNo differences above tolerance.`;
}

module.exports = { traceMotion, anchorTime, sampleAt, compareTraces };
