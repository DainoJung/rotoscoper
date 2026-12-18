import test from 'node:test';
import assert from 'node:assert';
import { cleanManifest, cleanFiles, expectedFiles, parseRange, esc, sameText, domainOf, LIMITS } from '../src/rules.js';

const manifest = (over = {}) => ({
  format: 1,
  original: 'https://www.example.com/',
  title: 'Example',
  viewport: '1440x900',
  cli: '0.5.0',
  video: 'site.mp4',
  code: { file: 'code.tar.gz', files: 3, bytes: 1000 },
  sections: [
    { name: 'Hero', y: 0, h: 900, shot: 'section-0.jpg', clip: 'section-0.mp4' },
    { name: 'Footer', y: 900, h: 300, shot: 'section-1.jpg', clip: null },
  ],
  ...over,
});

test('a manifest keeps only known fields and refuses what the gallery cannot show', () => {
  const clean = cleanManifest({ ...manifest(), extra: '<script>', sections: [{ ...manifest().sections[0], evil: 1 }] });
  assert.deepStrictEqual(Object.keys(clean).sort(), ['cli', 'code', 'format', 'original', 'sections', 'title', 'video', 'viewport']);
  assert.deepStrictEqual(Object.keys(clean.sections[0]).sort(), ['clip', 'h', 'name', 'shot', 'y']);
  assert.strictEqual(domainOf(clean.original), 'example.com');
  for (const [over, why] of [
    [{ format: 2 }, /format/],
    [{ original: 'http://localhost:3000' }, /public site/],
    [{ original: 'javascript:alert(1)' }, /public site/],
    [{ viewport: 'big' }, /viewport/],
    [{ sections: [] }, /sections/],
    [{ sections: Array.from({ length: LIMITS.sections + 1 }, (_, i) => ({ name: 'x', y: i, h: 1, shot: `section-${i}.jpg` })) }, /sections/],
    [{ sections: [{ name: 'x', y: 0, h: 1, shot: '../../etc.jpg' }] }, /section-0.jpg/],
    [{ sections: [{ name: 'x', y: 0, h: 1, shot: 'section-0.jpg', clip: 'other.mp4' }] }, /section-0.mp4/],
    [{ video: 'x.mp4' }, /site.mp4/],
    [{ title: 'x'.repeat(121) }, /title/],
    [{ code: { file: 'code.zip', files: 1, bytes: 1 } }, /code.file/],
  ]) assert.throws(() => cleanManifest(manifest(over)), why);
});

test('the files sent must be exactly the manifest\'s, each within its limit', () => {
  const m = cleanManifest(manifest());
  const names = expectedFiles(m);
  assert.deepStrictEqual(names, ['code.tar.gz', 'site.mp4', 'section-0.jpg', 'section-0.mp4', 'section-1.jpg']);
  const files = names.map((name) => ({ name, size: 10 }));
  assert.deepStrictEqual(cleanFiles(m, files), files);
  assert.throws(() => cleanFiles(m, files.slice(1)), /exactly/);
  assert.throws(() => cleanFiles(m, [...files, { name: 'x.html', size: 1 }]), /exactly/);
  assert.throws(() => cleanFiles(m, [...files.slice(1), { name: 'section-0.jpg', size: 1 }]), /exactly/);
  assert.throws(() => cleanFiles(m, files.map((f) => (f.name === 'section-0.jpg' ? { ...f, size: LIMITS.bytes.jpg + 1 } : f))), /limit/);
  assert.throws(() => cleanFiles(m, files.map((f) => ({ ...f, size: 0 }))), /at least 1/);
});

test('a byte range is read as browsers send it', () => {
  assert.deepStrictEqual(parseRange('bytes=0-99', 1000), { offset: 0, end: 99, length: 100 });
  assert.deepStrictEqual(parseRange('bytes=900-', 1000), { offset: 900, end: 999, length: 100 });
  assert.deepStrictEqual(parseRange('bytes=-10', 1000), { offset: 990, end: 999, length: 10 });
  assert.deepStrictEqual(parseRange('bytes=0-5000', 1000), { offset: 0, end: 999, length: 1000 });
  assert.deepStrictEqual(parseRange('bytes=1000-', 1000), { unsatisfiable: true });
  assert.strictEqual(parseRange('bytes=0-1,5-9', 1000), null);
  assert.strictEqual(parseRange(null, 1000), null);
});

test('text is escaped and secrets compared whole', () => {
  assert.strictEqual(esc(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  assert.ok(sameText('pass', 'pass'));
  assert.ok(!sameText('pass', 'pas') && !sameText('pass', 'passs') && !sameText('', 'x'));
});
