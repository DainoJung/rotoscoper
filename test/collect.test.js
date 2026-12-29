process.env.ROTO_TELEMETRY = '0';
process.env.ROTO_LOG = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { collect } = require('../src/collect.js');
const { writeOutline } = require('../src/outline.js');

const PAGE = `<!doctype html><html lang="en"><title>Shop</title><meta name="description" content="A shop">
<style>
  *{box-sizing:border-box;margin:0} body{font:16px/24px sans-serif;color:#111}
  header{position:fixed;top:0;left:0;right:0;height:60px;z-index:5;background:#fff}
  .panel{display:none;position:absolute;top:60px;left:0;width:300px;height:120px;background:#eee} .open .panel{display:block}
  section{height:700px;padding:80px 20px} .cards{display:flex;gap:20px} .card{width:200px;padding:10px;background:#f5f5f5;border-radius:12px;transition:background-color .3s} .card:hover{background:#ddd}
  .desk{display:block} .answer{height:0;overflow:hidden} .on .answer{height:auto}
  @media(max-width:600px){.cards{flex-direction:column}.desk{display:none}}
</style>
<header><button aria-label="Menu" aria-expanded="false" onclick="this.parentNode.classList.toggle('open');this.setAttribute('aria-expanded',this.parentNode.classList.contains('open'))"><svg width="20" height="20" viewBox="0 0 20 20"><use href="#bars"/></svg></button><div class="panel"><p>Shoes</p><p>Hats</p></div></header>
<svg width="0" height="0" style="position:absolute"><symbol id="bars" viewBox="0 0 20 20"><path d="M0 5h20"/></symbol></svg>
<main>
<section id="one"><h1>First</h1><p class="desk">Only wide</p><div><div class="cards"><div class="card"><h3>A</h3><p>aa</p></div><div class="card"><h3>B</h3><p>bb</p></div></div></div></section>
<section id="two"><h2>Second</h2><div class="faq"><button aria-expanded="false" onclick="this.parentNode.classList.toggle('on')">How?</button><div class="answer"><p>Like this.</p></div></div><a href="/away" aria-expanded="false">Leave</a></section>
<section id="three"><h2>Third</h2></section>
</main>
<script>setTimeout(()=>{const d=document.createElement('div');d.id='promo';d.style.cssText='position:fixed;inset:0;background:#0008;z-index:9';document.body.append(d)},4000)</script>`;

test('collect writes the outline at three widths, the states, the icons and the warnings', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-collect-'));
  const asked = [];
  const server = http.createServer((q, r) => { asked.push(q.url); r.writeHead(q.url === '/' ? 200 : 404, { 'content-type': 'text/html' }).end(q.url === '/' ? PAGE : ''); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const out = path.join(dir, 'spec');
    const { index, stats, failed } = await collect(`http://127.0.0.1:${server.address().port}/`, { out, dir: path.join(dir, 'assets'), waitMs: 100, settleMs: 50, hide: null, only: ['outline', 'states', 'visit', 'assets', 'motion'] });
    assert.deepStrictEqual(failed, []);
    assert.strictEqual(stats.sections, 3);
    const read = (f) => fs.readFileSync(path.join(out, f), 'utf8'), pages = fs.readdirSync(path.join(out, 'page'));
    const one = read(`page/${pages.find((f) => /one|first/.test(f))}`);
    assert.match(one, /h1 20,80 .*"First" \{font:700 /);
    assert.match(one, /"Only wide".*\| phone: hidden/);
    assert.match(one, /div\.cards .*\{display:flex; gap:20px\}.*phone: .*flex-direction:column/);
    assert.match(one, /same as the one above: .*"B" "bb"/);
    assert.match(read(`page/${pages.find((f) => /header/.test(f))}`), /svg\/1/);
    assert.match(read('svg/1.svg'), /<path d="M0 5h20"/);
    assert.match(read('page/rules.css'), /\.card:hover/);
    const states = fs.readdirSync(path.join(out, 'states')).filter((f) => f.endsWith('.txt')).map((f) => read(`states/${f}`));
    assert.ok(states.some((s) => /click "Menu" \(desktop/.test(s) && /"Shoes"/.test(s)), states.join('\n'));
    assert.ok(states.some((s) => /click "Menu" \(phone/.test(s)));
    assert.ok(states.some((s) => /click "How\?"/.test(s) && /"Like this\."/.test(s)));
    assert.ok(!asked.includes('/away'));
    assert.match(index, /covers the page after about \d+ s: `#promo`/);
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the outline leaves out wrappers that do nothing and keeps the order of what another width adds', () => {
  const n = (id, parent, tag, more = {}) => ({ id, parent, tag, name: '', box: [0, 0, 100, 50], style: {}, say: {}, ...more });
  const lines = writeOutline([['desktop', [n(1, 0, 'section'), n(2, 1, 'div', { style: { color: '#ff0000' } }), n(3, 2, 'p', { text: 'Hi' }), n(4, 1, 'p', { text: 'End' })]], ['phone', [n(1, 0, 'section'), n(5, 1, 'b', { text: 'New' }), n(4, 1, 'p', { text: 'End' })]]]);
  assert.deepStrictEqual(lines.map((l) => l.trim().split(' ')[0]), ['section', 'b', 'p', 'p']);
  assert.match(lines[2], /"Hi" \{color:#ff0000\} \| phone: hidden/);
  assert.match(lines[1], /\(only phone\)/);
});

test('a deep page is written without the outline growing with every level', () => {
  const nodes = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, parent: i, tag: 'div', name: `n${i}`, box: [i, 0, 100, 50], style: { padding: '1px', font: '"A"' }, say: {} }));
  assert.strictEqual(writeOutline([['desktop', nodes]]).length, 60);
});

const SWAPS = `<!doctype html><title>Swaps</title>
<style>:root{--ink:#ff0000} *{box-sizing:border-box;margin:0} section{height:800px;padding:40px} .red{fill:#00ff00} .dot{display:inline-block;width:4px;height:4px;background:#000} [hidden]{display:none} .sub{display:none;position:absolute;top:40px;width:200px;height:80px;background:#eee} li:hover .sub{display:block}</style>
<header style="height:60px"><nav><ul><li style="width:90px"><span>Features</span><div class="sub"><p>Notes page</p></div></li></ul></nav></header>
<div style="position:absolute;top:10px;right:10px"><button id="burger" style="width:30px;height:30px" onclick="document.getElementById('drawer').hidden=false"><svg width="20" height="20" viewBox="0 0 20 20"><path fill="var(--ink)" d="M0 5h20"/><path class="red" d="M0 9h20"/></svg></button></div>
<div id="drawer" hidden style="position:fixed;inset:80px 0 0 0;background:#fff"><p>Drawer words</p></div>
<main>
<section id="a"><h2>Tools</h2><div><div role="button" class="t" onclick="pick(0)">Domains</div><div role="button" class="t" onclick="pick(1)">Codes</div></div><div style="height:100px;width:300px"><p id="panel">Panel zero</p></div>
<button onclick="document.getElementById('film').hidden=false">Play demo</button><div id="film" hidden role="dialog" style="position:fixed;inset:100px;background:#ccc"><p>Film words</p></div>
<p style="width:120px">Press <a href="#x" class="w" onclick="late.textContent='Late words'">wide of it all</a> or <a href="#y" class="w">other</a></p><p id="late">Early words</p>
<button onclick="fetch('/sent',{method:'POST'})">Wave</button><button onclick="fetch('/sent',{method:'POST'})">Send</button></section>
<section id="b"><h2>Dots</h2><div>${'<i class="dot"></i>'.repeat(40)}</div><p id="clock">0</p></section>
</main>
<script>function pick(i){panel.textContent=['Panel zero','Panel one'][i]} setInterval(()=>{clock.textContent=+clock.textContent+1},200)</script>`;

test('collect opens what says nothing about itself, sends nothing, and keeps the colours of icons', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-swaps-'));
  const sent = [];
  const server = http.createServer((q, r) => { if (q.method !== 'GET') sent.push(q.url); r.writeHead(q.url === '/' ? 200 : 404, { 'content-type': 'text/html' }).end(q.url === '/' ? SWAPS : ''); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const out = path.join(dir, 'spec');
    const { failed } = await collect(`http://127.0.0.1:${server.address().port}/`, { out, dir: path.join(dir, 'assets'), waitMs: 100, settleMs: 50, only: ['outline', 'states'] });
    assert.deepStrictEqual(failed, []);
    const all = (d) => fs.readdirSync(path.join(out, d)).filter((f) => !f.endsWith('.jpg')).map((f) => fs.readFileSync(path.join(out, d, f), 'utf8'));
    const states = all('states'), said = states.join('\n=====\n');
    assert.ok(states.some((s) => /hover "Features" \(desktop/.test(s) && /"Notes page"/.test(s)), said);
    assert.ok(states.some((s) => /click "Codes"/.test(s) && /"Panel one"/.test(s)), said);
    assert.ok(states.some((s) => /click "Play demo"/.test(s) && /"Film words"/.test(s)), said);
    assert.ok(states.some((s) => /click "wide of it all"/.test(s) && /"Late words"/.test(s)), said);
    assert.ok(states.some((s) => /\(phone/.test(s) && /"Drawer words"/.test(s)), said);
    assert.ok(!/click "Wave"/.test(said), 'a clock elsewhere is not what a button did');
    assert.deepStrictEqual(sent, []);
    assert.ok(all('svg').some((s) => /fill="rgb\(255, 0, 0\)"/.test(s) && /fill="rgb\(0, 255, 0\)"/.test(s)), all('svg').join('\n'));
    assert.match(all('page').join('\n'), /37 more like these at /);
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Cards that change page by script: with a real navigation, and as a Next.js app does it (the other page's parts first).
const CARDS = `<!doctype html><title>Cards</title><body style="margin:0;font:16px sans-serif"><main><section style="padding:40px;height:600px"><h2>Cards</h2>
<button id="a" style="display:block;margin:20px">Real card</button><button id="b" style="display:block;margin:20px" class="n">Soft card</button><button id="c" aria-haspopup="dialog" style="display:block;margin:20px">Open box</button>
<div id="box" role="dialog" style="display:none;position:fixed;left:400px;top:200px;width:300px;height:200px;background:#eee">Box words</div></section></main>
<script>a.onclick=()=>{location.href='/away'};b.onclick=()=>fetch('/soft?_rsc=1',{headers:{RSC:'1'}}).then(()=>{document.body.innerHTML='<p>Other page</p>';history.pushState({},'','/soft')}).catch(()=>{location.href='/soft'});c.onclick=()=>{box.style.display='block'};addEventListener('keydown',(e)=>{if(e.key==='Escape')box.style.display='none'})</script>`;

test('collect stays on the page when a button leads away, and opens the next one there', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-stays-'));
  const asked = [];
  const server = http.createServer((q, r) => { asked.push(q.url); r.writeHead(200, { 'content-type': 'text/html' }).end(q.url === '/' ? CARDS : '<p>Other page</p>'); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const out = path.join(dir, 'spec');
    await collect(`http://127.0.0.1:${server.address().port}/`, { out, dir: path.join(dir, 'assets'), waitMs: 100, settleMs: 50, only: ['states'] });
    const said = fs.readdirSync(path.join(out, 'states')).filter((f) => f.endsWith('.txt')).map((f) => fs.readFileSync(path.join(out, 'states', f), 'utf8')).join('\n=====\n');
    assert.match(said, /click "Open box"[\s\S]*"Box words"/);
    assert.ok(!/Other page/.test(said), said);
    assert.doesNotMatch(fs.readFileSync(path.join(out, 'collect.md'), 'utf8'), /led away|TypeError/);
    assert.deepStrictEqual(asked.filter((u) => /away|soft/.test(u)), []);
    assert.ok(asked.filter((u) => u === '/').length <= 3, `opened anew: ${asked}`); // one page for each of the three parts
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const PARTS = `<!doctype html><title>Parts</title><style>*{margin:0} section{height:700px;padding:40px} .tip{opacity:0} .card:hover .tip{opacity:1} [hidden]{display:none}</style>
<main><section id="a"><h2>Cards</h2><div class="card" style="width:300px;height:200px"><img src="/one.png" width="80" height="80"><div class="tip"><h3>Hidden name</h3><p>Hidden story</p><video src="/tip.mp4" preload="none"></video></div></div></section><script>for(let i=0;i<200;i++)new Image().src=location.origin.replace('127.0.0.1','localhost')+'/pixel.png?n='+i</script>
<section id="b"><h2>Films</h2><svg width="20" height="20" viewBox="0 0 20 20"><path d="M0 1h1"/></svg><button aria-haspopup="dialog" onclick="film.hidden=false;const v=document.createElement('video');v.preload='none';v.width=200;v.height=100;v.src='/film.mp4';film.append(v)">Open film</button>
<div id="film" hidden role="dialog" style="position:fixed;left:400px;top:100px;width:400px;height:300px;background:#eee"><svg width="20" height="20" viewBox="0 0 20 20"><path d="M0 2h2"/></svg><p>Film words</p></div></section></main>`;

test('collect again with --only keeps the other parts, and downloads what a state shows', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-parts-'));
  const png = Buffer.concat([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), Buffer.alloc(200)]);
  const server = http.createServer((q, r) => (q.url === '/' ? r.writeHead(200, { 'content-type': 'text/html' }).end(PARTS) : /mp4|png/.test(q.url) ? r.writeHead(200, { 'content-type': /mp4/.test(q.url) ? 'video/mp4' : 'image/png' }).end(png) : r.writeHead(404).end()));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const out = path.join(dir, 'spec'), url = `http://127.0.0.1:${server.address().port}/`, opts = { out, dir: path.join(dir, 'assets'), waitMs: 100, settleMs: 50 };
    const read = (f) => fs.readFileSync(path.join(out, f), 'utf8'), table = () => read('collect.md').split('\n').filter((l) => /^\| page\//.test(l));
    await collect(url, { ...opts, only: ['outline', 'assets'] });
    const rows = table(), icon = read('svg/1.svg'), page = fs.readdirSync(path.join(out, 'page')).filter((f) => f.endsWith('.txt')).map((f) => read(`page/${f}`)).join('\n');
    assert.strictEqual(rows.length, 2);
    assert.match(page, /unseen \(opacity 0\): "Hidden name" "Hidden story" \S*tip\.mp4/);
    fs.writeFileSync(path.join(out, 'states', 'mine.txt'), 'a note of my own');
    const { stats } = await collect(url, { ...opts, only: ['states'] });
    assert.deepStrictEqual(table(), rows);
    assert.strictEqual(stats.sections, 2);
    assert.strictEqual(read('svg/1.svg'), icon);
    assert.match(read('collect.md'), /states\/desktop-01-open-film\.txt/);
    const assets = () => JSON.parse(read('assets.json'));
    assert.ok(assets().later.some((a) => /film\.mp4$/.test(a.url) && fs.existsSync(a.file)), read('assets.json'));
    // The other way round: the states stay, and so does what they brought.
    await collect(url, { ...opts, only: ['outline', 'assets'] });
    assert.match(read('collect.md'), /states\/desktop-01-open-film\.txt/);
    assert.ok(assets().later.some((a) => /film\.mp4$/.test(a.url)));
    assert.ok(fs.existsSync(path.join(out, 'states', 'mine.txt')));
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
