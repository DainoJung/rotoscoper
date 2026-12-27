const test = require('node:test');
const assert = require('node:assert');
const { parseDump, compareDumps } = require('../src/compare.js');

const dump = (sections) => ['viewport 1440x900, page height 3000', ...sections.flatMap(([name, y, h, blocks]) => [`\n## ${name} — y${y} h${h}`, ...blocks])].join('\n');

const hero = ['hero', 0, 900, ['H1 120,96,900x64 r0 fs56px lh60px ls-1.5px "Make it move"', 'A 600,200,240x52 r999']];
const features = ['features', 900, 700, ['DIV 100,80,540x360 r24', 'DIV 800,80,540x360 r24']];
const pricing = ['pricing', 1600, 600, ['H2 400,60,640x48 r0 fs40px lh44px ls-0.8px "Plans"']];

test('a section dump reads back every field section-geometry writes', () => {
  const [s] = parseDump(dump([hero]));
  assert.deepStrictEqual(s.blocks[0], { tag: 'H1', x: 120, y: 96, w: 900, h: 64, r: 0, fs: 56, lh: 60, ls: -1.5, text: 'Make it move' });
  assert.strictEqual(s.blocks[1].fs, null);
});

test('identical dumps report no differences', () => {
  assert.strictEqual(compareDumps(dump([hero, features]), dump([hero, features])), 'No differences above tolerance.');
});

test('a missing section is reported once and the sections after it still pair up', () => {
  const out = compareDumps(dump([hero, features, pricing]), dump([hero, ['pricing', 900, 600, pricing[3]]]));
  assert.match(out, /\| features \| section \| y900 h700 \| missing \|/);
  assert.doesNotMatch(out, /pricing/);
});

test('a font a few px off is reported even when position and size match', () => {
  const smaller = ['pricing', 1600, 600, ['H2 400,60,640x48 r0 fs37px lh44px ls-0.8px "Plans"']];
  assert.match(compareDumps(dump([pricing]), dump([smaller])), /H2 "Plans" \(fs\)/);
});

test('a block whose tag changed but whose box did not is not a difference', () => {
  const asImg = ['features', 900, 700, ['IMG 100,80,540x360 r24', 'DIV 800,80,540x360 r24']];
  assert.strictEqual(compareDumps(dump([features]), dump([asImg])), 'No differences above tolerance.');
});

test('a card resized in place is paired with its original and shows the size change', () => {
  const row = ['features', 900, 700, ['DIV 100,80,270x460 r24', 'DIV 800,80,540x360 r24']];
  const out = compareDumps(dump([features]), dump([row]));
  assert.match(out, /\| features \| DIV#1 \(w,h\) \| DIV 100,80 540×360 r24 \| DIV 100,80 270×460 r24 \|/);
  assert.doesNotMatch(out, /missing/);
});

test('a block with nothing near it is reported as missing, not paired far away', () => {
  const one = ['features', 900, 700, ['DIV 100,80,540x360 r24']];
  assert.match(compareDumps(dump([features]), dump([one])), /DIV 800,80 540×360 r24 \| missing \|/);
});

test('where a section starts is compared as the gap above it, so one section too tall does not move every row below', () => {
  const tallHero = ['hero', 0, 960, hero[3]];
  const out = compareDumps(dump([hero, features, pricing]), dump([tallHero, ['features', 1020, 700, features[3]], ['pricing', 1720, 600, pricing[3]]]));
  assert.match(out, /\| hero \| height \| 900 \| 960 \|/);
  assert.match(out, /\| features \| gap above \| 0 \| 60 \|/, 'the 60px space above features is its own row');
  assert.doesNotMatch(out, /pricing/, 'pricing sits right under features on both sides');
});

test('a small round button is not paired with the image layer under it', () => {
  // The rebuild has the hero image as a block but its button is not one (say, an SVG with no background).
  const orig = ['hero', 0, 900, ['DIV 680,430,40x40 r20']];
  const rebuild = ['hero', 0, 900, ['IMG 120,100,1200x700 r0']];
  const out = compareDumps(dump([orig]), dump([rebuild]));
  assert.doesNotMatch(out, /\(.*r.*\) \| DIV 680,430 40×40 r20 \| IMG/, 'no radius or size row pairing the button with the image');
  assert.match(out, /\| hero \| DIV#1 \| DIV 680,430 40×40 r20 \| missing \|/);
  assert.match(out, /IMG#1 \(rebuild\) \| missing \| IMG 120,100 1200×700 r0 \|/);
});

test('two radii past half the short side are the same pill, and a rounder card is still a difference', () => {
  const pill = (r, card = 24) => ['hero', 0, 900, [`A 600,200,240x52 r${r}`, `DIV 100,400,540x360 r${card}`]];
  assert.strictEqual(compareDumps(dump([pill(999)]), dump([pill(33554400)])), 'No differences above tolerance.');
  assert.match(compareDumps(dump([pill(999)]), dump([pill(999, 32)])), /\(r\)/);
  assert.match(compareDumps(dump([pill(999)]), dump([pill(8)])), /\(r\)/);
});

test('a heading in another weight or optical size is a difference, and a dump from before they were written is not', () => {
  const h = (font) => dump([['hero', 0, 900, [`H1 120,96,900x64 r0 fs56px lh60px ls-1.5px${font} "Make it move"`]]]);
  assert.match(compareDumps(h(' wt600 fvopsz=30'), h(' wt600')), /\(fv\)/);
  assert.match(compareDumps(h(' wt600'), h(' wt500')), /\(wt\)/);
  assert.strictEqual(compareDumps(h(''), h(' wt500 fvopsz=30')), 'No differences above tolerance.');
});

test('a rebuild with no sections at all (a 404) ends in a table, not in an endless walk', () => {
  const many = Array.from({ length: 12 }, (_, i) => [`s${i}`, i * 500, 500, []]);
  const lines = (a, b) => compareDumps(dump(a), dump(b)).split('\n').length - 2;
  assert.deepStrictEqual([lines(many, []), lines([], many)], [12, 12]);
});
