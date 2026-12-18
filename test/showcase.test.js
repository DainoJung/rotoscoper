process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const { framesAt, scrollSteps, concatList, parseSteps, gridOf, cells } = require('../src/showcase.js');

test('each output frame shows the latest capture at its time, on one shared clock', () => {
  const frames = [{ t: 10.0, file: 'a' }, { t: 10.05, file: 'b' }, { t: 10.2, file: 'c' }];
  assert.deepStrictEqual(framesAt(frames, 10.0, 10.25, 20), ['a', 'b', 'b', 'b', 'c', 'c']);
});

test('a page that starts painting late holds its first frame from where it starts', () => {
  assert.deepStrictEqual(framesAt([{ t: 10.1, file: 'a' }], 10.0, 10.2, 20), ['a', 'a', 'a', 'a', 'a']);
});

test('the scroll distance is split into wheel steps at the asked speed', () => {
  assert.deepStrictEqual(scrollSteps(100, 700), [35, 35, 30]);
  assert.deepStrictEqual(scrollSteps(0, 700), []);
});

test('the concat list gives every frame one frame of time and repeats the last', () => {
  assert.strictEqual(concatList(["it's.jpg", 'b.jpg'], 25), "file 'it'\\''s.jpg'\nduration 0.040000\nfile 'b.jpg'\nduration 0.040000\nfile 'b.jpg'\n");
});

test('a scroll step can go back up, so a scene can be shown twice', () => {
  assert.deepStrictEqual(scrollSteps(-80, 700), [-35, -35, -10]);
});

test('steps read waits, scrolls and hovers, and say what they take when wrong', () => {
  assert.deepStrictEqual(parseSteps('wait 3000; scroll 2400 ;hover 720,450; scroll end'),
    [{ op: 'wait', ms: 3000 }, { op: 'scroll', to: 2400 }, { op: 'hover', x: 720, y: 450 }, { op: 'scroll', to: 'end' }]);
  assert.throws(() => parseSteps('wait 3000, scroll 200'), /--steps takes/);
});

test('panes fill a grid row by row, each under its label', () => {
  assert.deepStrictEqual(gridOf(4, '2x2'), { cols: 2, rows: 2 });
  assert.deepStrictEqual(gridOf(3, null), { cols: 3, rows: 1 });
  assert.throws(() => gridOf(5, '2x2'), /room for 5 panes/);
  assert.deepStrictEqual(cells(3, 2, 960, 600, 54), [{ x: 0, y: 0 }, { x: 960, y: 0 }, { x: 0, y: 654 }]);
});
