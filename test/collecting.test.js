// What collecting ten sites at once got wrong.
process.env.ROTO_TELEMETRY = '0';
process.env.ROTO_LOG = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { launch, openPage } = require('../src/browser.js');
const { isLottie, collectAssets } = require('../src/assets.js');
const { run } = require('../src/collect.js');

const serve = async (pages) => {
  const server = http.createServer((req, res) => { const p = pages[req.url.split('?')[0]]; res.writeHead(p ? 200 : 404, { 'content-type': /^\s*\{/.test(p) ? 'application/json' : 'text/html; charset=utf-8' }).end(p || ''); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
};
const roto = (cwd, ...args) => new Promise((resolve) => {
  const c = spawn(process.execPath, [path.join(__dirname, '../bin/roto.js'), ...args], { cwd });
  let out = '';
  c.stdout.on('data', (d) => (out += d));
  c.stderr.on('data', (d) => (out += d));
  c.on('close', (code) => resolve({ code, out }));
});
const LOTTIE = '{"v":"5.9","fr":60,"ip":0,"op":90,"w":10,"h":10,"layers":[]}';

test('--do takes the element that says just that word, and points at one that never holds still', async () => {
  const browser = await launch();
  const { url, close } = await serve({ '/': `<!doctype html><style>@keyframes m{to{transform:translateX(300px)}}#m{position:absolute;top:200px;width:200px;height:80px;animation:m 9s linear infinite}#m:hover{color:red}</style>
    <button onclick="document.title='many'">Issues</button><button onclick="document.title='one'">Issue</button><div id="m">Moving</div>` });
  try {
    const page = await openPage(browser, `${url}/`, { waitMs: 0, steps: 'click text=Issue; hover #m' });
    assert.strictEqual(await page.title(), 'one');
    assert.ok(await page.evaluate(() => document.querySelector('#m').matches(':hover')));
    await assert.rejects(openPage(browser, `${url}/`, { waitMs: 0, steps: 'click text=Nowhere' }), /nothing seen by that name/);
  } finally {
    await browser.close();
    close();
  }
});

test('an intro shown on the first visit only is traced', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-first-'));
  const { url, close } = await serve({ '/': '<h1 id="t" style="position:relative;left:0">Hey</h1><script>if(!localStorage.seen){localStorage.seen=1;t.style.left="77px"}</script>' });
  try {
    const { code, out } = await roto(dir, 'trace', `${url}/`, '--label', 't=#t', '--duration', '400', '--out', path.join(dir, 't.json'));
    assert.strictEqual(code, 0, out);
    const bad = await roto(dir, 'trace', `${url}/`, '--label', 'b=a:has-text("Hey")', '--duration', '400');
    assert.ok(bad.code !== 0 && /--label b: "a:has-text\("Hey"\)" is not a CSS selector/.test(bad.out), bad.out);
    const { rows } = JSON.parse(fs.readFileSync(path.join(dir, 't.json'), 'utf8'));
    const xs = rows.filter((r) => r.t).map((r) => r.t.x).filter((x) => x !== undefined);
    assert.ok(Math.max(...xs) >= 77 && Math.max(...xs) < 200, `x ${xs.slice(-3)}`);
  } finally {
    close();
  }
});

test('check says once that font smoothing differs, and names the popup that covers the original', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-cover-'));
  const body = (css, extra = '') => `<style>body{margin:0;font:20px Arial;height:2600px;${css}}h2{margin:200px 40px}</style><h2>One line</h2><h2>Two lines</h2><h2>Three lines</h2>${extra}`;
  const { url, close } = await serve({
    '/a': body('-webkit-font-smoothing:antialiased', '<div id="promo" style="display:none;position:fixed;inset:0;background:#000">Buy</div><script>addEventListener("scroll",()=>{if(scrollY>700)promo.style.display="block"})</script>'),
    '/b': body(''),
  });
  try {
    const { code, out } = await roto(dir, 'check', `${url}/a`, `${url}/b`, '--viewport', 'desktop', '--wait', '100', '--settle', '100', '--out', path.join(dir, 'out'));
    assert.strictEqual(code, 0, out);
    assert.match(out, /covers the original from scroll \d+: #promo\. [^\n]*--hide '#promo'/);
    assert.match(fs.readFileSync(path.join(dir, 'out/check.md'), 'utf8'), /Font smoothing on \d+ texts: `-webkit-font-smoothing: antialiased` on the original, `auto` on the rebuild/);
  } finally {
    close();
  }
});

test('assets keeps a Lottie file, known by what is in it', async () => {
  assert.ok(isLottie(LOTTIE) && !isLottie('{"layers":[]}') && !isLottie('oops'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-lottie-'));
  const { url, close } = await serve({ '/': '<p>Hi</p><script>fetch("/anim.json");fetch("/data.json")</script>', '/anim.json': LOTTIE, '/data.json': '{"items":[]}' });
  try {
    const { code, out } = await roto(dir, 'assets', `${url}/`, '--dir', path.join(dir, 'a'));
    assert.strictEqual(code, 0, out);
    assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'a/scenes')).map((f) => f.replace(/-[0-9a-f]{8}\./, '.')), ['anim.json']);
  } finally {
    close();
  }
});

test('scroll goes on when a link it follows is taken out of the page', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-gone-'));
  const { url, close } = await serve({ '/': '<!doctype html><style>body{margin:0;height:4000px}a{position:fixed;top:40px;display:block;width:200px;height:40px}#s{position:fixed;top:200px}</style><a id="l" href="/x">Goes</a><div id="s"><h1 id="h">Fades</h1></div><script>addEventListener("scroll",()=>{h.style.opacity=1-Math.min(1,scrollY/2000);l.style.left=scrollY/10+"px";if(scrollY>900&&window.__rotoScenes)l.remove()})</script>'.replaceAll('l.', 'L.').replace('<script>', '<script>const L=document.getElementById("l");') });
  try {
    const { code, out } = await roto(dir, 'scroll', `${url}/`, '--wait', '100', '--settle', '60', '--no-snap');
    assert.strictEqual(code, 0, out);
    assert.match(out, /h1 "Fades" \| opacity/);
  } finally {
    close();
  }
});

test('a section is shot whole on a page that loses height as it scrolls, without a header that fades slowly', async () => {
  const { shootSections } = require('../src/share.js');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-shot-'));
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
    await page.setContent('<!doctype html><style>body{margin:0}i{display:block;height:90px}section{height:600px;background:#fff}#b{background:#00f}#h{position:fixed;top:0;left:0;right:0;height:30px;background:red;transition:all 1s}#h *{transition:all 1s}</style><i id="top"></i><section></section><section id="b"></section><section></section><div id="h"><b>Menu</b></div><script>addEventListener("scroll",()=>{document.getElementById("top").style.height=scrollY>200?"0":"90px"})</script>');
    await shootSections(page, [{ y: 690, h: 600, path: [2] }], { width: 400, height: 300 }, out, 50);
    const src = `data:image/jpeg;base64,${fs.readFileSync(path.join(out, 'section-0.jpg')).toString('base64')}`;
    const blue = await page.evaluate(async (s) => {
      const im = await createImageBitmap(await (await fetch(s)).blob()), c = new OffscreenCanvas(im.width, im.height).getContext('2d');
      c.drawImage(im, 0, 0);
      return [2, im.height - 3].map((y) => [...c.getImageData(200, y, 1, 1).data.slice(0, 3)]).every(([r, , b]) => r < 40 && b > 200);
    }, src);
    assert.ok(blue, 'the section fills its picture from the first row to the last');
    assert.strictEqual(await page.evaluate(() => scrollY), 600);
  } finally {
    await browser.close();
  }
});

test('a response the site never ends does not hold up the assets', async () => {
  const browser = await launch();
  const server = http.createServer((req, res) => {
    if (req.url === '/live.json') { res.writeHead(200, { 'content-type': 'application/json' }); res.write('{"a":'); return; }
    res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><p>Hi</p><script>fetch("/live.json")</script>');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-'));
  try {
    const got = collectAssets(openPage, browser, `http://127.0.0.1:${server.address().port}/`, { dir });
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('still waiting')), 30000); });
    assert.deepStrictEqual((await Promise.race([got, late])).images, []);
    clearTimeout(timer);
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
    fs.rmSync(dir, { recursive: true });
  }
});

test('a part of collect that never ends is given up and named', async () => {
  const { failed, times } = await run([['stuck', () => new Promise(() => {})], ['next', async () => {}]], 1, () => {}, 50);
  assert.match(failed.join(), /^stuck: gave up after 0.05 s$/);
  assert.ok('next' in times);
});
