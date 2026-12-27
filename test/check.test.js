process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const { pairTexts, sameColor } = require('../src/check.js');
const { scenesOf, scenesTable } = require('../src/scroll-scenes.js');

const roto = (cwd, ...args) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '../bin/roto.js'), ...args], { encoding: 'utf8', cwd });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
};
const write = (dir, name, html) => {
  fs.writeFileSync(path.join(dir, name), `<!doctype html><meta charset="utf-8"><title>${name}</title>${html}`);
  return pathToFileURL(path.join(dir, name)).href;
};
const page = ({ width = 300, font = 'Arial', hover = 'rgb(255, 0, 0)', extra = '', color = 'lab(0 0 0)', words = 'Fast' }) => `
  <style>body{margin:0;font:20px/28px Arial;color:${color};height:2400px}p{width:${width}px;margin:40px}a{display:inline-block;padding:20px;background:#eee;margin:40px}a:hover{background:${hover}}h2{margin:40px;font-family:${font}}</style>
  <p>The quick brown fox jumps over the lazy dog again</p><h2>Same words</h2><a href="#x">Buy now</a><h2>${words}</h2>
  <span style="position:absolute;width:1px;height:1px;overflow:hidden">For screen readers</span>${extra}`;

test('check finds what boxes do not show: line breaks, fonts, hovers, a layer in the way, broken files', { timeout: 120000 }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-check-'));
  const a = write(dir, 'a.html', page({}));
  const same = write(dir, 'same.html', page({ color: 'rgb(0, 0, 0)' }));
  const off = write(dir, 'off.html', page({ width: 200, font: 'Courier New', words: 'Slow', hover: 'rgb(0, 0, 255)', extra: '<img src="gone.png"><div style="width:1600px;height:9px"></div><div style="width:0;height:0;overflow:clip"><h3 style="position:absolute;top:620px;left:40px;margin:0">Placed outside its clip</h3></div><script>console.error("oops")</script>' }));
  const covered = write(dir, 'covered.html', page({ extra: '<div id="menu" style="position:fixed;inset:0;opacity:0"></div>' }));
  const at = (name) => ['--out', path.join(dir, name), '--viewport', 'desktop', '--wait', '100', '--settle', '100'];

  assert.match(roto(dir, 'check', a, same, ...at('1')), /desktop: text clean, hover clean, looks 0 of \d stops differ, errors none/);

  const said = roto(dir, 'check', a, off, ...at('2'));
  assert.match(said, /errors 2, scrolls sideways by \d+px/);
  const md = fs.readFileSync(path.join(dir, '2/check.md'), 'utf8');
  assert.match(md, /The quick brown fox[^\n]*lines 2 [^\n]*→ 3 /);
  assert.match(md, /Same words[^\n]*font [^\n]* \(installed\) → [^\n]*Mono|Same words[^\n]*→ Courier New/);
  assert.match(md, /Only on the original: "Fast"[^\n]*\n\nOnly on the rebuild: "Slow"/);
  assert.match(md, /\| Buy now \| background rgb\(238, 238, 238\) → rgb\(255, 0, 0\) \| background rgb\(238, 238, 238\) → rgb\(0, 0, 255\) \|/);
  assert.doesNotMatch(md, /screen readers/);
  assert.match(md, /Only on the rebuild: [^\n]*"Placed outside its clip"/);
  assert.ok(fs.readdirSync(path.join(dir, '2')).includes('desktop-00.jpg'));

  roto(dir, 'check', a, covered, ...at('3'));
  assert.match(fs.readFileSync(path.join(dir, '3/check.md'), 'utf8'), /\| Buy now \| can be pointed at \| <div#menu> lies over it \|/);
});

test('scroll finds by itself what the scroll drives, and leaves out what plays on its own', { timeout: 120000 }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-scenes-'));
  const scene = (end) => `<style>body{margin:0;height:4000px}.stage{position:sticky;top:50px;height:300px}@keyframes spin{to{margin-left:300px}}@keyframes in{from{opacity:0}}</style>
    <div style="height:600px"></div><div style="height:1800px"><div class="stage"><h1>Fades in</h1><p id="p" style="position:absolute;left:100px">Slides</p></div></div>
    <b style="position:fixed;top:0;animation:spin 1.7s linear infinite">Loops</b><h3>Just text</h3>
    <script>const h=document.querySelector('h1');addEventListener('scroll',()=>{const t=Math.min(1,Math.max(0,(scrollY-600)/${end - 600}));h.style.opacity=t;p.style.transform='translateX('+t*400+'px)'});h.style.opacity=0</script>`;
  const a = write(dir, 'a.html', scene(1500)), same = write(dir, 'b.html', scene(1500)), late = write(dir, 'c.html', scene(1000));
  const fast = ['--wait', '100', '--settle', '80', '--step', '150'];
  const one = roto(dir, 'scroll', a, ...fast);
  assert.match(one, /h1 "Fades in" \| opacity \| scroll 600 to 1500: 0\.00 to 1\.00/);
  assert.match(one, /p "Slides" \| moves sideways \| scroll 600 to 1500: 0px to \+400px/);
  assert.match(one, /stays put \| scroll \d+ to \d+, 50px from the top/);
  assert.doesNotMatch(one, /Loops|Just text/);
  assert.match(roto(dir, 'scroll', a, same, ...fast), /^All \d scroll-driven changes match/);
  assert.match(roto(dir, 'scroll', a, late, ...fast), /h1 "Fades in" \| opacity \| scroll 600 to 1500[^|]*\| scroll 600 to 10[05]0[^|]*\| at 10[05]0: 0\.\d+, rebuild 1\.00/);
  assert.match(roto(dir, 'scroll', a, '--selector', 'h1, #p', '--points', '900..1200/300', '--settle', '100', '--wait', '0'), /^900: #0 [^ ]+ o0\.33 #1 [^\n]+\n1200: #0 [^ ]+ o0\.67/m);
});

test('texts pair by their words, however they are cut up, and colours by what is seen', () => {
  const t = (id, y, ...lines) => ({ id, y, x: 0, lines });
  const { pairs, missing, extra } = pairTexts([t(1, 0, 'Hello there', 'world'), t(2, 50, 'Only here'), t(3, 90, 'Twice'), t(4, 120, 'Twice')], [t(1, 0, 'Hello', 'there'), t(2, 20, 'world'), t(3, 90, 'Twice')]);
  const twice = pairTexts([t(1, 10, 'Same'), { ...t(2, 12, 'Same'), x: 500 }], [{ ...t(1, 10, 'Same'), x: 500 }, t(2, 12, 'Same')]).pairs;
  assert.ok(twice.every(([p, q]) => p.x === q.x), 'the nearer of two');
  assert.deepStrictEqual([pairs.length, missing.map((m) => m.lines[0]), extra.length], [1, ['Only here'], 0]);
  assert.ok(sameColor('rgb(10, 10, 10)', 'rgb(14, 12, 10)') && sameColor('rgba(0, 0, 0, 0)', 'rgba(255, 255, 255, 0)') && !sameColor('rgb(0, 0, 0)', 'rgb(40, 0, 0)'));
  assert.strictEqual(scenesTable({ step: 100, scenes: scenesOf({ rows: [], info: {} }, 0) }), 'Nothing on this page is driven by the scroll.');
});

test('a page that settles by itself is found out, a widget that will not be hidden is taken out, and a state behind a click is reached', { timeout: 120000 }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-state-'));
  const html = (snap) => `<style>body{margin:0;height:3600px;font:20px Arial}#menu{display:none}#menu.on{display:block}</style>
    <h1><i style="display:inline-block">H</i><i style="display:inline-block">e</i><i style="display:inline-block">y</i></h1><button onclick="menu.classList.add('on')">Open</button><p id="menu">In the menu</p><stub-born></stub-born>
    <script>customElements.define('stub-born',class extends HTMLElement{connectedCallback(){this.attachShadow({mode:'open'}).innerHTML='<style>:host{display:block!important;position:fixed;inset:0;background:red;color:#fff}</style>Notice'}});
    let t;if(${snap})addEventListener('scroll',()=>{clearTimeout(t);if(Math.abs(scrollY-1500)<200&&scrollY!==1500)t=setTimeout(()=>scrollTo(0,1500),900)})</script>`;
  const a = write(dir, 'a.html', html(true)), b = write(dir, 'b.html', html(false));
  assert.match(roto(dir, 'scroll', a, '--wait', '100', '--settle', '60'), /settles by itself \(scroll snap[^)]*\):\n- stopping between 1[34]\d\d and 1[56]\d\d ends at 1500/);
  assert.match(roto(dir, 'scroll', a, b, '--wait', '100', '--settle', '60'), /Scroll snap differs\. Original:\n- [^\n]*1500\n\nRebuild: none/);
  const said = roto(dir, 'check', a, b, '--hide', 'stub-born', '--do', 'click text=Open', '--stay', '--viewport', 'desktop', '--settle', '100', '--wait', '300', '--out', path.join(dir, 'out'));
  assert.match(said, /text clean, hover clean, looks 0 of 1 stops differ/);
  assert.match(fs.readFileSync(path.join(dir, 'out/check.md'), 'utf8'), /Text \(3 of 3 alike\)[^]*"Hey"/);
});

test('a self-playing demo is written down as what appears, is typed and leaves, and compared on one clock', { timeout: 60000 }, () => {
  const { loopOf } = require('../src/timeline.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-time-'));
  const demo = (wait, answer) => `<div id="demo" style="font:20px Arial"><p>Always here</p><p id="q"></p><p id="a" style="opacity:0">The answer</p></div>
    <script>setTimeout(()=>{let i=0;const s='How did we do';const t=setInterval(()=>{q.textContent=s.slice(0,++i);if(i===s.length){clearInterval(t);setTimeout(()=>a.style.opacity=1,${answer});setTimeout(()=>a.style.opacity=0,${answer}+1000)}},50)},${wait})</script>`;
  const a = write(dir, 'a.html', demo(600, 500)), same = write(dir, 'b.html', demo(1100, 500)), slow = write(dir, 'c.html', demo(600, 1200));
  const at = ['--root', '#demo', '--wait', '0', '--duration', '4200'];
  const one = roto(dir, 'timeline', a, ...at);
  assert.match(one, /typed over 0\.\d+s: "How did we do"\n[^\n]*appears: "The answer"\n[^\n]*leaves: "The answer"/);
  assert.doesNotMatch(one, /Always/);
  assert.match(roto(dir, 'timeline', a, same, ...at), /3 of 3 changes found on both\. All within 250 ms/);
  assert.match(roto(dir, 'timeline', a, slow, ...at), /\| ("How did we do"|"The answer") \| \d\.\d+s [^|]+ \| -?\d\.\d+s [^|]+ \|/);
  assert.strictEqual(loopOf([0, 5000, 10000].flatMap((t) => [{ t, kind: 'appears', what: 'x' }, { t: t + 900, kind: 'appears', what: 'y' }])), 5000);
});
