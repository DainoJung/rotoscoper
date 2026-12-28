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
