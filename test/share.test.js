process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const http = require('http');
const { chromium } = require('playwright');
const { buildPack, upload, sectionsOf, codeFiles, packCode, packFiles, sourceIndex, isSecret, keyOf, LIMITS } = require('../src/share.js');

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
  assert.ok(isSecret('auth.json') && isSecret('example.auth.json') && isSecret('storage-state.json') && isSecret('cookies.txt') && !isSecret('author.json'), 'a saved sign-in never leaves the machine');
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
      assert.deepStrictEqual(Object.keys(s).filter((k) => !['kind', 'guess'].includes(k)), ['name', 'y', 'h', 'shot', 'code']);
      assert.strictEqual(s.code, `section-${i}.html`);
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

test('a section is named by its heading as it is seen: a new line or an icon is a space, split letters are not', async () => {
  const headings = [
    ['<h1><span style="display:block">Where<i style="display:inline-block;width:40px;height:30px"></i>teams</span><span style="display:block">find designs</span></h1>', 'Where teams find designs'],
    ['<h2 style="text-align:center"><span style="display:block">One library</span><span style="display:block">for all</span></h2>', 'One library for all'],
    ['<h2>Find what works.<br>Design next.</h2>', 'Find what works. Design next.'],
    ['<h2 style="display:flex;gap:.25em"><span>Built</span><span>fast</span></h2>', 'Built fast'],
    [`<h2>${[...'Moving'].map((l, i) => `<span style="display:inline-block;transform:translateY(${i * 12}px)">${l}</span>`).join('')} <b>type</b>, un<em>broken</em></h2>`, 'Moving type, unbroken'],
    ['<h2>Shown<span style="display:none">hidden</span></h2>', 'Shown'],
    ['<h2 style="display:none">Not drawn</h2>', 'Not drawn'],
  ];
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    await page.setContent(`<body style="margin:0"><main>${headings.map(([h]) => `<section data-roto-kind="other" style="height:400px">${h}</section>`).join('')}</main></body>`);
    assert.deepStrictEqual((await sectionsOf(page, null)).map((s) => s.name), headings.map(([, name]) => name));
  } finally { await browser.close(); }
});

test('each section is cut out with only its own CSS, its markup in its ancestors, and its URLs from the site root', async () => {
  const site = tmp();
  write(site, 'index.html', `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><title>Cut</title><link rel="stylesheet" href="/css/site.css"></head>
<body class="theme"><main class="page"><div class="wrap" data-x="1">
<section id="alpha" class="block" data-roto-kind="hero"><h2 class="alpha-title">Alpha</h2><a class="alpha-link" href="more.html">More</a><img src="img/a.svg" srcset="img/a.svg 1x, img/a2.svg 2x" alt=""><script>window.cut = 1</script></section>
</div>
<section id="beta" class="block" data-roto-kind="features"><h2 class="beta-title">Beta</h2></section>
</main></body></html>`);
  write(site, 'css/site.css', `@font-face { font-family: 'Alpha Face'; src: url(../fonts/alpha.woff2) format('woff2'); }
@font-face { font-family: 'Beta Face'; src: url(../fonts/beta.woff2) format('woff2'); }
:root { --ink: #111; }
body { margin: 0; color: var(--ink); }
.block { height: 500px; width: 100%; }
#alpha { background: url(../img/bg.svg) no-repeat; font-family: 'Alpha Face', serif; animation: rise 1s both; }
#beta { background: #eee; font-family: 'Beta Face', serif; animation: sink 1s both; }
.page .wrap .alpha-title { letter-spacing: 2px; }
.alpha-link:hover { color: red; }
.beta-title:hover { color: blue; }
.alpha-title::after { content: '!'; }
@media (min-width: 600px) { .alpha-title { font-size: 40px; } .beta-title { font-size: 30px; } }
@media print { .beta-title { color: black; } }
@keyframes rise { from { opacity: 0 } to { opacity: 1 } }
@keyframes sink { from { opacity: 1 } to { opacity: 0.5 } }
`);
  for (const f of ['img/a.svg', 'img/a2.svg', 'img/bg.svg']) write(site, f, '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(site, name === '/' ? 'index.html' : name);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': { '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(file)] });
    res.end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, r));
  const rebuild = `http://localhost:${server.address().port}/`;
  const out = path.join(tmp(), 'pack');
  try {
    const manifest = await buildPack({ dir: site, original: 'https://example.com/', rebuild, out, settleMs: 100, lookup: false });
    assert.deepStrictEqual(manifest.sections.map((s) => [s.name, s.code]), [['Alpha', 'section-0.html'], ['Beta', 'section-1.html']]);
    assert.ok(packFiles(out, manifest).some((f) => f.name === 'section-0.html'), 'the section files are sent with the share');
    const alpha = fs.readFileSync(path.join(out, 'section-0.html'), 'utf8');
    const beta = fs.readFileSync(path.join(out, 'section-1.html'), 'utf8');
    const style = alpha.match(/<style>([\s\S]*)<\/style>/)[1];
    assert.match(alpha, /^<!doctype html>\n<!-- Alpha from a rotoscoper rebuild of https:\/\/example\.com\/\. For study and reference[^]*Motion scripts, if any, are in the site's code\. -->\n<html lang="en" data-theme="light">/);
    assert.match(style, /#alpha \{/);
    assert.match(style, /\.page \.wrap \.alpha-title \{/, 'a rule that reaches the section through its ancestors is kept');
    assert.doesNotMatch(style, /#beta|beta-title/, "the other section's rules are left out");
    assert.match(style, /\.alpha-link:hover \{ color: red; \}/, 'a hover rule is kept as written');
    assert.match(style, /\.alpha-title::after/);
    assert.match(style, /@media \(min-width: 600px\) \{\s*\.alpha-title \{ font-size: 40px; \}\s*\}/, 'a media block keeps only the rules that match');
    assert.doesNotMatch(style, /@media print/, 'a media block with nothing left is dropped');
    assert.match(style, /@keyframes rise/);
    assert.doesNotMatch(style, /@keyframes sink/);
    assert.match(style, /font-family: "Alpha Face"/);
    assert.doesNotMatch(style, /Beta Face/);
    assert.match(style, /url\("\/img\/bg\.svg"\)/, 'a url in a stylesheet in a subfolder is made a root path');
    assert.match(style, /url\("\/fonts\/alpha\.woff2"\)/);
    assert.doesNotMatch(style, /\.\.\//);
    assert.match(style, /:root \{ --ink: #111; \}/);
    assert.match(style, /body \{ margin: 0px; color: var\(--ink\); \}/);
    assert.match(alpha, /<body class="theme">\n<main class="page"><div class="wrap" data-x="1"><section id="alpha"/, "its ancestors come as empty wrappers with only what CSS selects them by");
    assert.doesNotMatch(alpha, /<script|window\.cut|<section id="beta"/);
    assert.match(alpha, /href="\/more\.html"/);
    assert.match(alpha, /src="\/img\/a\.svg" srcset="\/img\/a\.svg 1x, \/img\/a2\.svg 2x"/);
    assert.match(beta, /#beta \{/);
    assert.match(beta, /@keyframes sink/);
    assert.doesNotMatch(beta, /#alpha|@keyframes rise|alpha-link/);

    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
      await page.goto(rebuild);
      await page.setContent(alpha);
      const look = await page.evaluate(() => ({ h: document.querySelector('#alpha').offsetHeight, size: getComputedStyle(document.querySelector('.alpha-title')).fontSize, spacing: getComputedStyle(document.querySelector('.alpha-title')).letterSpacing }));
      assert.deepStrictEqual(look, { h: 500, size: '40px', spacing: '2px' }, 'the cut-out section renders with its own styles');
    } finally {
      await browser.close();
    }

    const limit = LIMITS.sectionCode;
    LIMITS.sectionCode = 100;
    try {
      const again = await buildPack({ dir: site, original: 'https://example.com/', rebuild, out, settleMs: 100, lookup: false });
      assert.ok(again.sections.every((s) => !('code' in s)), 'a section over the size limit is shared without its code');
      assert.ok(!fs.existsSync(path.join(out, 'section-0.html')));
    } finally {
      LIMITS.sectionCode = limit;
    }
  } finally {
    server.close();
  }
});

test("the skill's working material stays out of the code, and a project's own spec/ stays in", () => {
  const dir = tmp();
  for (const rel of ['index.html', 'spec/app.spec.js', 'src/spec/x.js']) write(dir, rel);
  assert.deepStrictEqual(codeFiles(dir), ['index.html', 'spec/app.spec.js', 'src/spec/x.js']);
  write(dir, 'spec/.roto/runs.jsonl');
  assert.deepStrictEqual(codeFiles(dir), ['index.html', 'src/spec/x.js']);
});

test('files the page asks for only later are in the live copy when it serves them as they are', async () => {
  const dir = tmp();
  write(dir, 'index.html', '<title>x</title><section data-roto-kind="hero" style="height:400px">hi</section><video muted></video><script>fetch("/js/scene.js").then((r) => r.blob()).then((b) => { const u = URL.createObjectURL(b); document.querySelector("video").src = u; return fetch(u); })</script>');
  write(dir, 'public/slides/2 b.webp', 'later');
  write(dir, 'js/scene.js', 'export const scene = 2;');
  write(dir, 'js/changed.js', 'export const source = 1;');
  write(dir, 'package.json', '{}');
  write(dir, 'spec/.roto/runs.jsonl');
  write(dir, 'spec/shot.png', 'shot');
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url);
    const file = [path.join(dir, name), path.join(dir, 'public', name)].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
    if (name === '/' || !file) return res.writeHead(200, { 'content-type': 'text/html' }).end(fs.readFileSync(path.join(dir, 'index.html')));
    res.writeHead(200, { 'content-type': 'image/webp' });
    res.end(name === '/js/changed.js' ? 'transformed' : fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, r));
  try {
    const m = await buildPack({ dir, original: 'https://example.com/', rebuild: `http://localhost:${server.address().port}/`, out: path.join(tmp(), 'pack'), settleMs: 50, lookup: false });
    const paths = m.site.files.map((f) => f.path);
    assert.ok(paths.includes('/slides/2%20b.webp') && paths.includes('/js/scene.js'), paths.join(' '));
    assert.ok(!paths.some((p) => /changed|package|spec/.test(p)), paths.join(' '));
  } finally {
    server.close();
  }
});

test('with pages, every page the rebuild links to is in the live copy, and outside links, files and dead ends are not', async () => {
  const dir = tmp();
  const pages = {
    '/': '<title>home</title><section data-roto-kind="hero" style="height:400px"><a href="/about/">About</a> <a href="/docs/">Docs</a> <a href="#top">top</a> <a href="#">inert</a> <a href="https://example.com/x">out</a> <a href="/brochure.pdf">pdf</a> <a href="/gone/">gone</a></section>',
    '/about/': '<title>about</title><base href="/about/"><link rel="stylesheet" href="/about.css"><a href="/">home</a> <a href="#">stays</a> <a href="/docs/deep/">deep</a>',
    '/docs/': '<title>docs</title><img src="/docs.svg">',
    '/docs/deep/': '<title>deep</title><a href="/about/">about</a>',
  };
  write(dir, 'index.html', pages['/']);
  const server = http.createServer((req, res) => {
    const p = req.url.split('?')[0];
    if (pages[p]) return res.writeHead(200, { 'content-type': 'text/html' }).end(pages[p]);
    if (p === '/about.css') return res.writeHead(200, { 'content-type': 'text/css' }).end('a{color:red}');
    if (p === '/docs.svg') return res.writeHead(200, { 'content-type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg"/>');
    res.writeHead(404).end();
  });
  await new Promise((r) => server.listen(0, r));
  try {
    const rebuild = `http://localhost:${server.address().port}/`;
    const m = await buildPack({ dir, original: 'https://example.com/', rebuild, out: path.join(tmp(), 'pack'), settleMs: 50, lookup: false, shrink: false, pages: true });
    assert.deepStrictEqual(m.site.pages, ['/', '/about/', '/docs/', '/docs/deep/']);
    const paths = m.site.files.map((f) => f.path);
    for (const p of ['/', '/about/', '/docs/', '/docs/deep/', '/about.css', '/docs.svg']) assert.ok(paths.includes(p), `${p} missing: ${paths.join(' ')}`);
    assert.ok(!paths.some((p) => /gone|pdf/.test(p)), paths.join(' '));
    assert.strictEqual(m.site.entry, '/');
    assert.strictEqual(m.title, 'home');
    const single = await buildPack({ dir, original: 'https://example.com/', rebuild, out: path.join(tmp(), 'pack'), settleMs: 50, lookup: false, shrink: false });
    assert.strictEqual(single.site.pages, undefined);
    assert.ok(!single.site.files.some((f) => f.path === '/about/'));
  } finally {
    server.close();
  }
});
