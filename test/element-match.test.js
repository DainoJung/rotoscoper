const test = require('node:test');
const assert = require('node:assert');
const { iou, matchElements } = require('../src/element-match.js');
const { hoverScore } = require('../src/hover-probe.js');

test('each element is paired with the one covering most of its box, else with the smallest that holds it', () => {
  assert.strictEqual(iou({ x: 0, y: 0, w: 100, h: 100 }, { x: 50, y: 0, w: 100, h: 100 }), 1 / 3);
  const targets = [{ x: 100, y: 100, w: 400, h: 60 }, { x: 100, y: 200, w: 300, h: 300 }, { x: 900, y: 0, w: 50, h: 50 }];
  const found = [{ sel: 'wrap', x: 0, y: 0, w: 1440, h: 900 }, { sel: 'h1', x: 104, y: 98, w: 396, h: 64 }, { sel: 'img', x: 100, y: 210, w: 300, h: 300 }, { sel: 'h1 span', x: 104, y: 98, w: 200, h: 64 }];
  assert.deepStrictEqual(matchElements(targets, found).map((e) => e && e.sel), ['h1', 'img', 'wrap']);
  const letters = [{ x: 110, y: 100, w: 10, h: 24 }, { x: 120, y: 100, w: 10, h: 24 }];
  assert.deepStrictEqual(matchElements(letters, found).map((e) => e && e.sel), ['h1 span', 'h1 span']);
  const nested = [{ sel: 'html > div', x: 100, y: 100, w: 400, h: 48 }, { sel: 'html > div > p', x: 100, y: 100, w: 400, h: 48 }];
  assert.deepStrictEqual(matchElements(letters, nested).map((e) => e && e.sel), ['html > div > p', 'html > div > p']);
});

test('hover match counts the original changes the rebuild makes in the same box to the same value', () => {
  const card = { x: 100, y: 80, w: 540, h: 360 };
  const original = [
    { prop: 'background', rect: card, before: 'rgb(240, 240, 240)', after: 'rgb(20, 20, 20)' },
    { prop: 'transform', rect: card, before: 'none', after: 'matrix(1.05, 0, 0, 1.05, 0, -4)' },
    { prop: 'presence', rect: { x: 120, y: 380, w: 200, h: 40 }, before: false, after: true },
  ];
  const rebuild = [
    { prop: 'background', rect: { ...card, w: 560 }, before: 'rgb(240, 240, 240)', after: 'rgba(24, 22, 20, 1)' },
    { prop: 'transform', rect: card, before: 'none', after: 'matrix(1.2, 0, 0, 1.2, 0, 0)' },
  ];
  assert.deepStrictEqual(hoverScore(original, rebuild), { total: 3, matched: 1 });
  assert.deepStrictEqual(hoverScore(original, original), { total: 3, matched: 3 });
});
