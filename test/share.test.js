process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const http = require('http');
const { chromium } = require('playwright');
const { buildPack, upload, sectionsOf, codeFiles, packCode, sourceIndex, isSecret, keyOf, LIMITS } = require('../src/share.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'roto-share-test-'));
const write = (root, rel, body = 'x') => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), body);
};

test('the shared code leaves out secrets, dependencies and build output, with or without git', () => {
  const dir = tmp();
  for (const rel of ['index.html', 'src/app.js', '.env.example', '.env', '.env.local', 'certs/server.pem', 'node_modules/a/index.js', 'dist/out.js', '.git/config', 'public/assets/hero.jpg', '.roto-share/manifest.json']) write(dir, rel);
  const kept = ['.env.example', 'index.html', 'public/assets/hero.jpg', 'src/app.js'];
  assert.deepStrictEqual(codeFiles(dir), kept);
  fs.rmSync(path.join(dir, '.git'), { recursive: true });
  if (spawnSync('git', ['init', '-q'], { cwd: dir }).status === 0) {
    write(dir, '.gitignore', 'public/\n');
    assert.deepStrictEqual(codeFiles(dir), ['.env.example', '.gitignore', 'index.html', 'src/app.js']);
  }
  assert.ok(isSecret('.env.production') && isSecret('id_ed25519') && isSecret('gcp-credentials.json') && !isSecret('.env.example') && !isSecret('env.js'));
});

test('the code pack holds exactly the listed files and refuses one over the limit', () => {
  const dir = tmp();
  write(dir, 'index.html', '<h1>hi</h1>');
  write(dir, 'src/a b.js', 'export {}');
  const out = path.join(tmp(), 'code.tar.gz');
  assert.deepStrictEqual(packCode(dir, codeFiles(dir), out), { files: 2, bytes: 20 });
  const listed = spawnSync('tar', ['-tzf', out], { encoding: 'utf8' }).stdout.trim().split('\n').sort();
  assert.deepStrictEqual(listed, ['index.html', 'src/a b.js']);
  assert.throws(() => packCode(dir, [], out), /no files/);
  write(dir, 'big.txt', 'a'.repeat(4000));
  const limit = LIMITS.code;
  LIMITS.code = 2000;
  try {
    assert.ok(packCode(dir, codeFiles(dir), out).bytes > LIMITS.code, 'what compresses under the limit is kept');
    write(dir, 'noise.bin', require('crypto').randomBytes(4000));
    assert.throws(() => packCode(dir, codeFiles(dir), out), /packs to .* over the .* limit[\s\S]*noise\.bin/);
    assert.ok(!fs.existsSync(out));
  } finally {
    LIMITS.code = limit;
  }
});

test('the source index holds text files and leaves out binary and large ones', () => {
  const dir = tmp();
  write(dir, 'a.js', 'export const a = 1;');
  write(dir, 'img.png', Buffer.from([137, 80, 78, 71, 0, 1, 2]));
  write(dir, 'big.txt', 'x'.repeat(LIMITS.source + 1));
  assert.deepStrictEqual(sourceIndex(dir, ['a.js', 'big.txt', 'img.png']).files, [
    { path: 'a.js', size: 19, text: 'export const a = 1;' },
    { path: 'big.txt', size: LIMITS.source + 1, text: null },
    { path: 'img.png', size: 7, text: null },
  ]);
});

test('a pack holds the running page as the browser got it, and is sent with its token', async () => {
  const dir = tmp();
  write(dir, 'index.html');
  const out = path.join(tmp(), 'pack');
  write(out, 'stray.txt');
  await assert.rejects(buildPack({ dir, original: 'https://example.com', rebuild: 'http://localhost:1/', out }), /already holds other files/);
  fs.rmSync(out, { recursive: true });
  await assert.rejects(buildPack({ dir, original: 'ftp://example.com', rebuild: 'http://localhost:1/', out }), /http\(s\)/);
  await assert.rejects(buildPack({ dir, original: 'https://example.com', rebuild: 'file:///x.html', out }), /--rebuild/);
  await assert.rejects(buildPack({ dir, original: 'https://example.com', rebuild: 'http://localhost:1/', out, category: 'bakeries' }), /--category "bakeries" is not a category/);

  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]);
    if (name === '/style.css') {
      const sheet = req.headers['sec-fetch-dest'] === 'style';
      res.writeHead(200, { 'content-type': sheet ? 'text/css' : 'text/javascript', 'cache-control': 'no-cache' });
      return res.end(sheet ? `body{background:url(http://localhost:${server.address().port}/photo.svg)}` : 'export default 1');
    }
    const file = path.join(__dirname, 'fixtures', name === '/' ? 'page.html' : name);
    if (!fs.existsSync(file)) return res.writeHead(404).end();
    let body = fs.readFileSync(file);
    if (name === '/') body = Buffer.from(body.toString().replace('<title>', '<link rel="stylesheet" href="/style.css"><script type="module">import "/style.css";</script><meta property="og:site_name" content="Fixture Co"><link rel="icon" href="/photo.svg"><title>') + '<div id="bar" style="position:fixed;top:0;left:0;right:0;height:60px;background:#f00;z-index:9"></div>');
    res.writeHead(200, { 'content-type': { '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[path.extname(file) || '.html'] || 'text/html' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, r));
  try {
    write(out, 'section-0.jpg');
    write(out, 'site/abc');
    const rebuild = `http://localhost:${server.address().port}/?smooth`;
    const manifest = await buildPack({ dir, original: 'https://www.example.com/', rebuild, out, settleMs: 200, version: '9.9.9', category: 'SaaS', lookup: false });
    assert.strictEqual(manifest.format, 2);
    assert.strictEqual(manifest.name, 'Fixture Co', "the site's own name is kept");
    assert.strictEqual(manifest.logo, 'logo.png');
    assert.deepStrictEqual([...fs.readFileSync(path.join(out, 'logo.png')).subarray(1, 4)], [...Buffer.from('PNG')], 'its icon is drawn to a PNG');
    assert.strictEqual(manifest.category, 'saas');
    assert.strictEqual(manifest.code.files, 2);
    assert.strictEqual(manifest.terms, 'https://mori.now/terms');
    const packed = spawnSync('tar', ['-xzOf', path.join(out, 'code.tar.gz'), 'ROTOSCOPER-NOTICE.md'], { encoding: 'utf8' }).stdout;
    assert.match(packed, /rebuild of https:\/\/www\.example\.com\/[\s\S]*belong to its owners[\s\S]*https:\/\/mori\.now\/terms/);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(out, 'code.json'), 'utf8')).files[0].text, packed);
    assert.strictEqual(manifest.site.entry, '/?smooth');
    const byPath = new Map(manifest.site.files.map((f) => [f.path, f]));
    assert.strictEqual(byPath.get('/?smooth').type, 'text/html');
    assert.strictEqual(byPath.get('/style.css').type, 'text/javascript');
    assert.strictEqual(byPath.get('/style.css style').type, 'text/css');
    const sheet = fs.readFileSync(path.join(out, 'site', byPath.get('/style.css style').key), 'utf8');
    assert.strictEqual(sheet, 'body{background:url(/photo.svg)}', 'the local address is taken out');
    manifest.site.files.forEach((f) => {
      assert.strictEqual(f.key, keyOf(f.path));
      assert.strictEqual(fs.statSync(path.join(out, 'site', f.key)).size, f.size);
    });
    manifest.sections.forEach((s, i) => {
      assert.deepStrictEqual(Object.keys(s).filter((k) => !['kind', 'guess'].includes(k)), ['name', 'y', 'h', 'shot']);
      assert.strictEqual(s.shot, `section-${i}.jpg`);
    });
    const browser = await chromium.launch();
    try {
      const look = await browser.newPage();
      const reds = await look.evaluate(async (shots) => Promise.all(shots.map(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const [r, gr, b] = g.getImageData(img.width / 2, 20, 1, 1).data;
        return r > 200 && gr < 60 && b < 60;
      })), manifest.sections.map((s) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(out, s.shot)).toString('base64')));
      assert.ok(manifest.sections.length > 1);
      assert.deepStrictEqual(reds, manifest.sections.map(() => false), 'a fixed bar outside a section is left out of its screenshot');
    } finally {
      await browser.close();
    }
    assert.ok(JSON.parse(fs.readFileSync(path.join(out, 'code.json'), 'utf8')).files.some((f) => f.path === 'index.html'));
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')), manifest);

    const calls = [];
    let dropped = 0;
    const fetchImpl = async (url, init) => {
      if (url.endsWith('/files/code.json') && dropped++ === 0) throw new TypeError('fetch failed');
      calls.push({ path: new URL(url).pathname, method: init.method, headers: init.headers || {}, body: init.body });
      const reply = calls.length === 1 ? { id: 'abc123abc123', token: 'secret-token' } : { ok: true };
      return new Response(JSON.stringify(reply), { status: calls.length === 1 ? 201 : 200 });
    };
    const sent = await upload(out, { endpoint: 'https://gallery.test/', fetchImpl, waitMs: 0 });
    assert.deepStrictEqual(sent, { id: 'abc123abc123', url: 'https://gallery.test/s/abc123abc123' });
    assert.strictEqual(dropped, 2);
    const declared = JSON.parse(calls[0].body);
    assert.deepStrictEqual(declared.manifest, manifest);
    const puts = calls.slice(1, -1);
    assert.strictEqual(puts[0].path, '/api/shares/abc123abc123/files/code.tar.gz');
    assert.deepStrictEqual(puts.map((c) => c.path.replace('/api/shares/abc123abc123/files/', '')).sort(), declared.files.map((f) => f.name).sort());
    assert.ok(calls.slice(1).every((c) => c.headers.authorization === 'Bearer secret-token'));
    const sheetPut = puts.find((c) => c.path.endsWith(byPath.get('/style.css style').key));
    assert.strictEqual(sheetPut.headers['content-type'], 'text/css');
    assert.deepStrictEqual(calls.at(-1).path, '/api/shares/abc123abc123/finish');

    const refusing = async () => new Response('{"error":"at most 10 shares a day from one place"}', { status: 429 });
    await assert.rejects(upload(out, { endpoint: 'https://gallery.test', fetchImpl: refusing }), /429 .*at most 10 shares/);
  } finally {
    server.close();
  }
});

test('sections the agent marked are the sections, with its kinds; the rest get a guess from what they hold', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    const block = (inner, attrs = '') => `<section ${attrs} style="height:400px">${inner}</section>`;
    const marked = block('<h2>Welcome</h2>', 'data-roto-kind="hero"') + block('<h2>What we do</h2><div data-roto-kind="cta">x</div>', 'data-roto-kind="Features"') + block('<h2>Left unmarked</h2>') + block('<h2>Cost</h2>', 'data-roto-kind="pricing"');
    await page.setContent(`<body style="margin:0"><main>${marked}</main></body>`);
    assert.deepStrictEqual((await sectionsOf(page, null)).map((s) => [s.name, s.kind]), [['Welcome', 'hero'], ['What we do', 'features'], ['Left unmarked', null], ['Cost', 'pricing']]);

    const plain = block('<h1>Build faster</h1>')
      + block('<h2>Choose yours</h2><p>$9 / mo</p><p>$29 / mo</p>')
      + block('<h2>Asked often</h2><details><summary>a</summary>b</details><details><summary>c</summary>d</details>')
      + block('<h2>Talk to us</h2><form><input name="a"><textarea></textarea></form>')
      + block('<h2>In numbers</h2>' + ['12M+', '40k', '60fps'].map((n) => `<b style="font-size:48px;display:block">${n}</b>`).join(''))
      + block('<h2>Something else</h2><p>Plain words.</p>')
      + `<footer style="height:300px"><p>(c) us</p></footer>`;
    await page.setContent(`<body style="margin:0">${plain}</body>`);
    assert.deepStrictEqual((await sectionsOf(page, null)).map((s) => [s.kind, s.guess]), [[null, 'hero'], [null, 'pricing'], [null, 'faq'], [null, 'contact'], [null, 'stats'], [null, null], [null, 'footer']]);
  } finally {
    await browser.close();
  }
});
