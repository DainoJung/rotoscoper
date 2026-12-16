const test = require('node:test');
const assert = require('node:assert');
const { anchorTime, sampleAt, compareTraces } = require('../scripts/motion-trace.js');

const trace = (startAt, { lateBy = 0, cls = 'pre', step = 16 } = {}) => {
  const rows = Array.from({ length: Math.ceil(1800 / step) }, (_, i) => {
    const t = i * step;
    const p = Math.max(0, Math.min(1, (t - startAt - lateBy) / 600));
    return { t, head: { x: 200, y: Math.round(400 - 250 * p), w: 900, h: 64, o: 1, c: t < startAt ? `hx ${cls}` : 'hx' } };
  });
  return { rows, classes: [{ t: startAt, label: 'head', c: 'hx' }] };
};

test('the anchor is the last still frame before the element starts to move', () => {
  assert.strictEqual(anchorTime(trace(304), { label: 'head' }), 304);
});

test('a class anchor is the exact moment the class went, not the next frame', () => {
  assert.strictEqual(anchorTime(trace(451), { label: 'head', classGone: 'pre' }), 451);
});

test('values between two frames are interpolated', () => {
  const rows = [{ t: 0, head: { x: 0, y: 100, w: 10, h: 10, o: 0, c: '' } }, { t: 20, head: { x: 0, y: 140, w: 10, h: 10, o: 1, c: '' } }];
  assert.deepStrictEqual(sampleAt(rows, 5).head, { x: 0, y: 110, w: 10, h: 10, o: 0.25, c: '' });
});

test('frames recorded at different phases still match once interpolated', () => {
  const out = compareTraces(trace(304, { step: 16 }), trace(299, { step: 17 }), { anchor: { label: 'head', classGone: 'pre' }, offsets: [0, 100, 200, 300, 450] });
  assert.match(out, /No differences above tolerance/);
});

test('the same motion starting later after page open is no difference once aligned', () => {
  const out = compareTraces(trace(304), trace(608), { anchor: { label: 'head' }, offsets: [0, 150, 300, 600] });
  assert.match(out, /shift 304 ms/);
  assert.match(out, /No differences above tolerance/);
});

test('motion that runs late after its own start is reported at the offsets where it lags', () => {
  const out = compareTraces(trace(304), trace(304, { lateBy: 150 }), { anchor: { label: 'head', classGone: 'pre' }, offsets: [0, 300, 900] });
  assert.match(out, /\| 300 \| head \|/);
  assert.doesNotMatch(out, /\| 900 \|/);
});
