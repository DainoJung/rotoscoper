import test from 'node:test';
import assert from 'node:assert';
import { namesOf, cleanManifest, cleanFiles, expectedFiles, parseRange, esc, sameText, domainOf, keyOf, kindOf, kindFor, KINDS, safeNext, sandboxLabel, sandboxUrl, underSandbox, LIMITS } from '../src/rules.js';

const k = (c) => c.repeat(32);
const manifest = (over = {}) => ({
  format: 2,
  original: 'https://www.example.com/',
  title: 'Example',
  viewport: '1440x900',
  cli: '0.5.0',
  code: { file: 'code.tar.gz', files: 3, bytes: 1000 },
  source: 'code.json',
  sections: [
    { name: 'Hero', y: 0, h: 900, shot: 'section-0.jpg' },
    { name: 'Footer', y: 900, h: 300, shot: 'section-1.jpg' },
  ],
  site: { entry: '/', files: [{ path: '/', key: k('a'), type: 'text/html', size: 10 }, { path: '/app.js?v=1', key: k('b'), type: 'text/javascript', size: 20 }] },
  ...over,
});

test('a manifest keeps only known fields and refuses what the gallery cannot show', () => {
  const { manifest: clean, site } = cleanManifest({ ...manifest(), extra: '<script>', sections: [{ ...manifest().sections[0], evil: 1 }] });
  assert.deepStrictEqual(Object.keys(clean).sort(), ['cli', 'code', 'entry', 'format', 'original', 'sections', 'source', 'title', 'viewport']);
  assert.deepStrictEqual(Object.keys(clean.sections[0]).sort(), ['h', 'name', 'shot', 'y']);
  assert.strictEqual(clean.entry, '/');
  assert.strictEqual(cleanManifest(manifest({ terms: 'https://mori.now/terms' })).manifest.terms, 'https://mori.now/terms');
  assert.ok(!('terms' in cleanManifest(manifest({ terms: 'javascript:x' })).manifest));
  const branded = cleanManifest(manifest({ name: ' Kaviyan ', logo: 'logo.png' }));
  assert.strictEqual(branded.manifest.name, 'Kaviyan');
  assert.ok(expectedFiles(branded.manifest, branded.site).some((f) => f.name === 'logo.png'), 'a logo is one of the files to send');
  assert.ok(!('logo' in cleanManifest(manifest({ logo: '../x.png' })).manifest));
  assert.deepStrictEqual(site.map((f) => f.path), ['/', '/app.js?v=1']);
  assert.strictEqual(domainOf(clean.original), 'example.com');
  const files = manifest().site.files;
  for (const [over, why] of [
    [{ format: 1 }, /format/],
    [{ original: 'http://localhost:3000' }, /public site/],
    [{ original: 'javascript:alert(1)' }, /public site/],
    [{ viewport: 'big' }, /viewport/],
    [{ sections: [] }, /sections/],
    [{ sections: [{ name: 'x', y: 0, h: 1, shot: '../../etc.jpg' }] }, /section-0.jpg/],
    [{ title: 'x'.repeat(121) }, /title/],
    [{ code: { file: 'code.zip', files: 1, bytes: 1 } }, /code.file/],
    [{ source: 'x.json' }, /source/],
    [{ site: { entry: '/', files: [] } }, /site.files/],
    [{ site: { entry: '/nope', files } }, /entry/],
    [{ site: { entry: '/', files: [files[0], { ...files[1], key: files[0].key }] } }, /own 32-character key/],
    [{ site: { entry: '/', files: [files[0], { ...files[1], path: '/' }] } }, /own 32-character key/],
    [{ site: { entry: '/', files: [files[0], { ...files[1], path: 'app.js' }] } }, /starting with \//],
    [{ site: { entry: '/', files: Array.from({ length: LIMITS.siteFiles + 1 }, (_, i) => ({ path: `/${i}`, key: i.toString(16).padStart(32, '0'), type: 'x', size: 1 })) } }, /site.files/],
  ]) assert.throws(() => cleanManifest(manifest(over)), why);
});

test('the files sent must be exactly the manifest\'s, each within its limit and size', () => {
  const { manifest: m, site } = cleanManifest(manifest());
  const names = expectedFiles(m, site).map((f) => f.name);
  assert.deepStrictEqual(names, ['code.tar.gz', 'code.json', 'section-0.jpg', 'section-1.jpg', `site/${k('a')}`, `site/${k('b')}`]);
  const files = names.map((name) => ({ name, size: name === `site/${k('a')}` ? 10 : name === `site/${k('b')}` ? 20 : 5 }));
  assert.deepStrictEqual(cleanFiles(m, site, files), files);
  assert.throws(() => cleanFiles(m, site, files.slice(1)), /exactly/);
  assert.throws(() => cleanFiles(m, site, [...files, { name: 'x.html', size: 1 }]), /exactly/);
  assert.throws(() => cleanFiles(m, site, files.map((f) => (f.name === 'section-0.jpg' ? { ...f, size: LIMITS.bytes.jpg + 1 } : f))), /limit/);
  assert.throws(() => cleanFiles(m, site, files.map((f) => (f.name === `site/${k('b')}` ? { ...f, size: 21 } : f))), /as the manifest says/);
});

test('a sandbox address names its share, and a preview of a hidden one carries its signature', async () => {
  const sandbox = 'https://*.preview.example';
  assert.deepStrictEqual(sandboxLabel('abc123abc123.preview.example', sandbox), { id: 'abc123abc123', sig: null });
  assert.deepStrictEqual(sandboxLabel('p-abc123abc123-0123456789abcdef.preview.example', sandbox), { id: 'abc123abc123', sig: '0123456789abcdef' });
  assert.strictEqual(sandboxLabel('preview.example', sandbox), null);
  assert.strictEqual(sandboxLabel('gallery.example', sandbox), null);
  assert.strictEqual(sandboxLabel('x.abc123abc123.preview.example', sandbox), null);
  assert.strictEqual(sandboxLabel('abc123abc123.preview.example', undefined), null);
  assert.deepStrictEqual(sandboxLabel('abc123abc123.localhost', 'http://*.localhost:8787'), { id: 'abc123abc123', sig: null });
  assert.ok(underSandbox('preview.example', sandbox) && underSandbox('www.preview.example', sandbox));
  assert.ok(!underSandbox('gallery.example', sandbox) && !underSandbox('notpreview.example', sandbox) && !underSandbox('preview.example', undefined));
  assert.strictEqual(sandboxUrl('http://*.localhost:8787', 'abc123abc123', '/a?b'), 'http://abc123abc123.localhost:8787/a?b');
  assert.match(await keyOf('/app.js?v=1'), /^[a-f0-9]{32}$/);
  assert.notStrictEqual(await keyOf('/a'), await keyOf('/b'));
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

test('a section is typed from its name, the first one a hero when nothing else fits', () => {
  assert.deepStrictEqual(
    [['Hero', 1], ['Pricing plans', 4], ['FAQ', 5], ['What our clients say', 3], ['Trusted by', 2], ['Footer', 9], ['Build faster', 0], ['Build faster', 3]].map(([n, i]) => kindOf(n, i)),
    ['hero', 'pricing', 'faq', 'testimonials', 'logos', 'footer', 'hero', 'other'],
  );
  assert.ok(KINDS.every(([k]) => /^[a-z]+$/.test(k)));
  assert.strictEqual(kindFor({ name: 'Pricing', kind: 'stats', guess: 'faq' }, 2), 'stats', "the agent's kind comes first");
  assert.strictEqual(kindFor({ name: 'Pricing', guess: 'faq' }, 2), 'pricing', 'then the name');
  assert.strictEqual(kindFor({ name: 'Choose yours', guess: 'faq' }, 2), 'faq', "then the CLI's guess");
  assert.strictEqual(kindFor({ name: 'Choose yours', kind: 'nope' }, 2), 'other');
  const { manifest: typed } = cleanManifest(manifest({ sections: [{ name: 'A', y: 0, h: 9, shot: 'section-0.jpg', kind: 'pricing', guess: 'constructor' }] }));
  assert.deepStrictEqual(typed.sections[0], { name: 'A', y: 0, h: 9, shot: 'section-0.jpg', kind: 'pricing' });
});

test('a sign-in sends you back only to a path on the gallery', () => {
  assert.strictEqual(safeNext('/s/abc123abc123#section-4'), '/s/abc123abc123#section-4');
  assert.strictEqual(safeNext('/sections?type=faq'), '/sections?type=faq');
  for (const bad of ['//evil.test', 'https://evil.test', '/\\evil.test', '/a b', null, '']) assert.strictEqual(safeNext(bad), '/');
});

test("a site's name and pitch come from its own title, never the agent's words", () => {
  assert.deepStrictEqual(namesOf({ name: 'Mailchimp', title: 'Email & SMS Marketing Platform | Mailchimp' }, 'mailchimp.com'), { name: 'Mailchimp', tagline: 'Email & SMS Marketing Platform' });
  assert.deepStrictEqual(namesOf({ title: 'Relay · AI agents for every handoff' }, 'relay-agents.framer.website'), { name: 'Relay', tagline: 'AI agents for every handoff' });
  assert.deepStrictEqual(namesOf({ title: 'Acme', description: 'Acme builds rockets. Fast ones.' }, 'acme.io'), { name: 'Acme', tagline: 'Acme builds rockets' });
  assert.deepStrictEqual(namesOf({ title: 'Home' }, 'bakery.com'), { name: null, tagline: null });
});
