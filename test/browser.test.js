process.env.ROTO_TELEMETRY = '0';
process.env.ROTO_LOG = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');
const { launch, openPage } = require('../src/browser.js');

test('a storage state file opens a page behind a login, and roto says when the file is missing', async () => {
  const server = http.createServer((req, res) => {
    const signedIn = /(^|; )session=ok(;|$)/.test(req.headers.cookie || '');
    res.setHeader('content-type', 'text/html');
    res.end(`<body><section style="height:400px" id="${signedIn ? 'dashboard' : 'signin'}"></section></body>`);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-auth-'));
  const state = path.join(dir, 'auth.json');
  fs.writeFileSync(state, JSON.stringify({ cookies: [{ name: 'session', value: 'ok', domain: '127.0.0.1', path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' }], origins: [] }));
  const browser = await launch();
  try {
    const idOf = async (opts) => {
      const page = await openPage(browser, url, { waitMs: 0, ...opts });
      const id = await page.evaluate(() => document.querySelector('section').id);
      await page.context().close();
      return id;
    };
    assert.strictEqual(await idOf({}), 'signin');
    assert.strictEqual(await idOf({ storageState: state }), 'dashboard');
  } finally {
    await browser.close();
    server.close();
  }
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'roto.js'), 'measure', url, '--storage-state', path.join(dir, 'none.json')], { encoding: 'utf8' });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /no storage state file at .*none\.json/);
});

test('a hover that uses the scale property is seen, and matches one that uses transform', async () => {
  const { hoverProbe, hoverEffects, hoverScore } = require('../src/hover-probe.js');
  const browser = await launch();
  try {
    const run = async (rule) => {
      const page = await browser.newPage();
      await page.setContent(`<style>body{margin:40px}#c{width:300px;height:200px;border-radius:20px}#c i{display:block;width:100px;height:100px}#c:hover i{${rule}}</style><div id="c"><i></i></div>`);
      const at = { scrollY: 0, x: 150, y: 150, settleMs: 50 };
      const text = await hoverProbe(page, at);
      const { effects } = await hoverEffects(page, at);
      await page.close();
      return { text, effects };
    };
    const own = await run('scale:1.1;translate:10% 0');
    const old = await run('transform:translate(10px,0) scale(1.1)');
    assert.match(own.text, /scale\(1\.1\)/);
    assert.deepStrictEqual(hoverScore(old.effects, own.effects), { total: 1, matched: 1 });
  } finally {
    await browser.close();
  }
});

test('sections with no id go by their heading, and a video in a player\'s shadow root is found', async () => {
  const { measure } = require('../src/section-geometry.js');
  const { videoList } = require('../src/assets.js');
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<section style="height:400px"><h2>Plans | and<br>prices</h2></section><section style="height:400px"><x-player></x-player></section>');
    await page.evaluate(() => { document.querySelector('x-player').attachShadow({ mode: 'open' }).innerHTML = '<video src="https://example.com/a.mp4"></video>'; });
    assert.match(await measure(page, { settleMs: 10 }), /## Plans and prices — y/);
    assert.deepStrictEqual((await page.evaluate(videoList)).map((v) => v.url), ['https://example.com/a.mp4']);
  } finally {
    await browser.close();
  }
});

test('measure keeps a heading after a wall of images and leaves out what --ignore names; a srcset address may hold a comma', async () => {
  const { measure } = require('../src/section-geometry.js');
  const { imageInventory } = require('../src/image-inventory.js');
  const { underPoint } = require('../src/hover-probe.js');
  const browser = await launch();
  try {
    const page = await browser.newPage();
    const img = '<img style="width:50px;height:50px" src="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22/>">';
    await page.setContent(`<section style="height:900px"><div class="deck">${img.repeat(60)}</div><h2>After</h2><h3 style="visibility:hidden">Other tab</h3><img style="width:90px;height:90px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><a href="#" style="display:block;width:200px;height:40px">Go on</a></section>`);
    const all = await measure(page, { settleMs: 10, sectionSelector: 'section' });
    assert.match(all, /H2 .*"After"/);
    assert.doesNotMatch(all, /Other tab|90x90/, 'what is not seen is not measured');
    assert.strictEqual(all.match(/^IMG /gm).length, 45);
    assert.doesNotMatch(await measure(page, { settleMs: 10, sectionSelector: 'section', ignore: '.deck, .other' }), /^IMG /m);
    const at = await page.evaluate(() => { const r = document.querySelector('a').getBoundingClientRect(); return { x: r.x + 5, y: r.y + 5 }; });
    assert.strictEqual(await underPoint(page, at), '<a> "Go on"');
    await page.setContent('<img style="width:300px;height:200px" srcset="https://e.test/a.png?auto=format,compress&w=320 320w, https://e.test/a.png?auto=format,compress&w=3840 3840w"><picture><source media="(min-width:1px)" srcset="https://e.test/b.png?x=1,2, https://e.test/b2.png 2x"><img style="width:300px;height:200px" src="https://e.test/c.png"></picture>');
    const { images } = await page.evaluate(imageInventory, { sectionSelector: 'body' });
    const urls = images.map((i) => i.url);
    assert.ok(urls.includes('https://e.test/a.png?auto=format,compress&w=3840') && urls.includes('https://e.test/b.png?x=1,2'), urls.join(' '));
    assert.ok(!urls.some((u) => /\/compress/.test(u)));
  } finally {
    await browser.close();
  }
});

test('what --hide names is gone before the page draws it, even when it is added later or the page has a strict CSP', async () => {
  const server = http.createServer((req, res) => res.writeHead(200, { 'content-type': 'text/html', 'content-security-policy': "style-src 'none'" }).end('<p>page</p><script>setTimeout(() => { const d = document.createElement("div"); d.id = "cookies"; d.textContent = "Accept"; document.body.append(d); }, 50)</script>'));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await launch();
  try {
    const shown = async (hide) => {
      const page = await openPage(browser, `http://127.0.0.1:${server.address().port}/`, { waitMs: 300, hide });
      const h = await page.evaluate(() => document.getElementById('cookies').offsetHeight);
      await page.context().close();
      return h > 0;
    };
    assert.deepStrictEqual([await shown(null), await shown('#cookies, .banner')], [true, false]);
  } finally {
    await browser.close();
    server.close();
  }
});
