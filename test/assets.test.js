process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const { fileName } = require('../src/assets.js');

test('an asset file is named after its source URL, so runs into one folder never overwrite each other', () => {
  const a = fileName('https://cdn.example/a/hero.jpg', 'jpg');
  const b = fileName('https://cdn.example/b/hero.jpg', 'jpg');
  assert.match(a, /^hero-[0-9a-f]{8}\.jpg$/);
  assert.notStrictEqual(a, b, 'two files with one base name get two names');
  assert.strictEqual(fileName('https://cdn.example/a/hero.jpg', 'jpg'), a, 'a re-run gives the same name');
  assert.notStrictEqual(fileName('https://cdn.example/a/hero.jpg?w=400', 'jpg'), a, 'another size of the same image is another file');
});
