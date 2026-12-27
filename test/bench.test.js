process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const { layoutScore, scrollScore, motionOf, timingScore, table } = require('../src/bench.js');

const dump = (sections) => ['viewport 1440x900, page height 3000', ...sections.flatMap(([name, y, h, blocks]) => [`\n## ${name} — y${y} h${h}`, ...blocks])].join('\n');
const hero = ['Hero', 0, 900, ['H1 120,96,900x64 r0 fs56px lh60px ls-1.5px "Make it move"', 'DIV 600,200,240x52 r999']];
const cards = ['Cards', 900, 700, ['DIV 100,80,540x360 r24', 'DIV 800,80,540x360 r24']];

test('layout match is the share of original blocks the rebuild has within tolerance', () => {
  const moved = ['Cards', 900, 700, ['DIV 100,80,540x360 r24', 'DIV 820,80,540x360 r24']];
  assert.deepStrictEqual(layoutScore(dump([hero, cards]), dump([hero, moved])), { sections: '2/2', layoutMatch: 75, medianError: 0 });
});

test('a missing section counts every one of its blocks as a miss', () => {
  assert.deepStrictEqual(layoutScore(dump([hero, cards]), dump([hero])), { sections: '1/2', layoutMatch: 50, medianError: 0 });
});

test('scroll positions are paired by place, not by index, so other DOM orders still score', () => {
  const original = '0: #1 40,677,390 #2 285,614,386\n600: #1 445,347,77';
  const rebuild = '0: #26 285,614,386 #27 40,677,390\n600: #30 444,350,77';
  assert.strictEqual(scrollScore(original, rebuild), 100);
  assert.strictEqual(scrollScore(original, '0: #1 40,677,390\n600: #1 445,380,77'), 33.3);
});

const trace = (moves) => ({
  rows: Array.from({ length: 150 }, (_, i) => {
    const t = i * 16, row = { t };
    for (const [name, { at, ms = 600, rise = 250 }] of Object.entries(moves)) {
      const p = Math.max(0, Math.min(1, (t - at) / ms));
      row[name] = { x: 40, y: Math.round(900 - rise * p), w: 390, h: 390, o: 1, c: '' };
    }
    return row;
  }),
  classes: [],
});

test('timing match aligns both intros, then needs the same start, length and travel for each element', () => {
  const original = trace({ a: { at: 300 }, b: { at: 500 } });
  assert.deepStrictEqual(timingScore(original, trace({ a: { at: 700 }, b: { at: 900 } })), { timingMatch: 100, startError: 0 });
  assert.deepStrictEqual(timingScore(original, trace({ a: { at: 300 }, b: { at: 300 } })).timingMatch, 50);
  assert.deepStrictEqual(timingScore(original, trace({ a: { at: 300, ms: 1200 }, b: { at: 500, rise: 40 } })).timingMatch, 0);
  assert.deepStrictEqual(timingScore(original, trace({ a: { at: 300, rise: 0 } })), { timingMatch: 0, startError: null });
  assert.deepStrictEqual(timingScore(trace({ a: { at: 300, rise: 0 } }), original), { timingMatch: null, startError: null });
});

test('an element counts as moving from its first frame to where it comes to rest', () => {
  const m = motionOf(trace({ a: { at: 320, ms: 640 } }).rows, 'a', 4);
  assert.deepStrictEqual([m.start, m.duration, m.from], [384, 512, [0, 250, 0, 0, 0]]);
});

test('a loop that never comes to rest is not part of the intro', () => {
  const rows = trace({ a: { at: 300 } }).rows.map((r) => ({ ...r, spin: { x: 1257, y: 647, w: 170 + Math.round(20 * Math.abs(Math.sin(r.t / 100))), h: 170, o: 1 } }));
  assert.strictEqual(motionOf(rows, 'spin', 4), null);
  assert.ok(motionOf(rows, 'a', 4));
  assert.deepStrictEqual(timingScore({ rows }, trace({ a: { at: 300 } })), { timingMatch: 100, startError: 0 });
});

test('results read as one markdown table, with a dash where a score was not asked for', () => {
  const md = table([{ site: 'Kaviyan', rebuild: 'Rotoscoper', sections: '20/20', layoutMatch: 84.2, medianError: 0, scrollMatch: null, timingMatch: 42.9, hoverMatch: 100 }]);
  assert.match(md, /\| Kaviyan \| Rotoscoper \| 20\/20 \| 84.2% \| 0 px \| – \| 42.9% \| 100% \|$/);
});

test('the image draws a row per score anyone has, a labelled bar per rebuild, the first in ink', () => {
  const { benchHtml } = require('../src/bench-image.js');
  const html = benchHtml([
    { site: 'Kaviyan', rebuild: 'Rotoscoper', layoutMatch: 84.5, scrollMatch: 92.7, timingMatch: null, hoverMatch: null },
    { site: 'Kaviyan', rebuild: 'Link only <v1>', layoutMatch: 23.2, scrollMatch: null, timingMatch: null, hoverMatch: null },
  ]);
  assert.deepStrictEqual([...html.matchAll(/class="name">([^<]+)/g)].map((m) => m[1]), ['Layout match', 'Scroll match']);
  assert.match(html, /class="bar lead">\s*<span class="who">Rotoscoper<\/span>\s*<span class="track"><i style="width:84.5%"><\/i><\/span>\s*<span class="val">84.5%<\/span>/);
  assert.match(html, /<span class="who">Link only &lt;v1&gt;<\/span>\s*<span class="track"><\/span>\s*<span class="val">–<\/span>/);
  assert.throws(() => benchHtml([], { theme: 'sepia' }), /--theme takes light or dark/);
});
