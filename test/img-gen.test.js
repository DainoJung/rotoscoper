const test = require('node:test');
const assert = require('node:assert');
const g = require('../scripts/img-gen.js');

test('the generation size follows the target aspect', () => {
  assert.strictEqual(g.genSize([2400, 1350]), '1536x1024');
  assert.strictEqual(g.genSize([1080, 1440]), '1024x1536');
  assert.strictEqual(g.genSize([600, 560]), '1024x1024');
});

test('CSS positions become crop fractions', () => {
  assert.deepStrictEqual(g.parsePosition('50% 40%'), [0.5, 0.4]);
  assert.deepStrictEqual(g.parsePosition('center top'), [0.5, 0]);
  assert.deepStrictEqual(g.parsePosition('bottom'), [0.5, 1]);
  assert.deepStrictEqual(g.parsePosition(''), [0.5, 0.5]);
});

test('the fit filter covers the exact size and crops around the position', () => {
  assert.strictEqual(g.coverFilter([2400, 1350], '50% 40%'), 'scale=2400:1350:force_original_aspect_ratio=increase,crop=2400:1350:(in_w-2400)*0.5:(in_h-1350)*0.4');
});

test('each placeholder fills one argument, so a prompt with spaces stays whole', () => {
  assert.deepStrictEqual(g.fillTemplate('image-use {prompt} -o {raw} --size {gensize}', { prompt: 'a valley at dawn', raw: '/x/.raw/hero-bg.png', gensize: '1536x1024' }),
    ['image-use', 'a valley at dawn', '-o', '/x/.raw/hero-bg.png', '--size', '1536x1024']);
});

const use = (o) => ({ kind: 'img', rendered: [1440, 1000], at: [0, 0], visible: true, fit: 'cover', position: '50% 40%', role: 'background', natural: null, ...o });

test('a plan sizes each image, and blurred or mobile copies are derived from their base', () => {
  const inventory = { page: 'https://example.com/', section: '#hero', images: [
    { url: 'https://example.com/a/hero-bg.jpg', file: 'hero-bg.jpg', natural: [2400, 1350], uses: [use({})] },
    { url: 'https://example.com/a/hero-bg-m.jpg', file: 'hero-bg-m.jpg', natural: [1080, 1440], uses: [use({ kind: 'picture-source', media: '(max-width: 700px)' })] },
    { url: 'https://example.com/a/hero-bg-blur.jpg', file: 'hero-bg-blur.jpg', natural: [600, 338], uses: [use({ kind: 'css-background', position: '-488px -715px', rendered: [236, 661] }), use({ kind: 'css-variable', variable: '--glass-img', rendered: null })] },
    { url: 'https://example.com/a/card.webp', file: 'card.webp', natural: null, uses: [use({ rendered: [90, 160], role: 'thumbnail' }), use({ rendered: [78, 146], role: 'thumbnail', visible: false })] },
  ] };
  const p = g.plan(inventory, { dir: 'public/img' });
  const by = Object.fromEntries(p.images.map((e) => [e.id, e]));
  assert.deepStrictEqual(by['hero-bg'].size, [2400, 1350]);
  assert.strictEqual(by['hero-bg'].prompt, '');
  assert.deepStrictEqual(by['hero-bg-m'].derive, { from: 'hero-bg', crop: true });
  assert.deepStrictEqual(by['hero-bg-blur'].derive, { from: 'hero-bg', blur: 30 });
  assert.strictEqual(by['hero-bg-blur'].position, '50% 40%');
  assert.strictEqual(by['hero-bg-blur'].variable, '--glass-img');
  assert.strictEqual('prompt' in by['hero-bg-blur'], false);
  assert.deepStrictEqual(by.card.size, [180, 320]);
  assert.strictEqual(by.card.out, 'public/img/card.jpg');
});
