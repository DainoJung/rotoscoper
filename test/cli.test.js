process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const { numbers, labels, isUrl } = require('../src/cli.js');
const { parseViewport } = require('../src/browser.js');

const page = pathToFileURL(path.join(__dirname, 'fixtures/page.html')).href;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-'));
const roto = (...args) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '../bin/roto.js'), ...args], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
};

test('options read lists, labels, viewports and URLs', () => {
  assert.deepStrictEqual(numbers('0, 450,900', 'points'), [0, 450, 900]);
  assert.throws(() => numbers('0,top', 'points'), /--points takes comma-separated numbers/);
  assert.deepStrictEqual(labels(['head=#hero h1', 'panel=.app[data-x="a=b"]']), { head: '#hero h1', panel: '.app[data-x="a=b"]' });
  assert.throws(() => labels(['#hero']), /name=<css selector>/);
  assert.deepStrictEqual(parseViewport('phone'), { name: 'phone', width: 390, height: 844, mobile: true });
  assert.deepStrictEqual(parseViewport('1280x720'), { name: '1280x720', width: 1280, height: 720, mobile: false });
  assert.throws(() => parseViewport('large'), /--viewport takes/);
  assert.ok(isUrl('https://a.dev') && isUrl(page) && !isUrl('spec/home.txt'));
});

test('assets are downloaded at the largest size offered, with fonts, and mapped to their web paths', { timeout: 60000 }, async () => {
  const http = require('http');
  const server = http.createServer((req, res) => {
    const file = path.join(__dirname, 'fixtures', decodeURIComponent(req.url.split('?')[0]));
    const type = { '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[path.extname(file)];
    if (!type || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': type }).end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, r));
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-assets-'));
  try {
    const { execFile } = require('child_process');
    const r = await new Promise((resolve) => execFile(process.execPath, [path.join(__dirname, '../bin/roto.js'), 'assets', `http://localhost:${server.address().port}/page.html`, '--section', '#footer'],
      { cwd: work }, (error, stdout, stderr) => resolve({ status: error ? error.code : 0, stdout, stderr })));
    assert.strictEqual(r.status, 0, r.stderr);
    const manifest = JSON.parse(fs.readFileSync(path.join(work, 'spec/assets.json'), 'utf8'));
    assert.deepStrictEqual(manifest.images.map((im) => [im.natural, im.uses[0].rendered, im.uses[0].fit]), [[[1600, 800], [400, 200], 'cover']]);
    assert.match(manifest.images[0].href, /^\/assets\/images\/photo-large-[0-9a-f]{8}\.svg$/);
    assert.deepStrictEqual(manifest.fonts.map((f) => [f.family, f.weight]), [['Fixture Sans', '400']]);
    assert.match(manifest.fonts[0].href, /^\/assets\/fonts\/inter-[0-9a-f]{8}\.woff2$/);
    assert.ok(fs.statSync(path.join(work, 'public', manifest.fonts[0].href)).size > 1000);
    assert.match(r.stdout, /images {2}1 .*\nfonts {3}1 .*Fixture Sans/);
  } finally {
    server.close();
  }
});

test('real browser: a page is measured, diffed against a rebuild, hovered and scrolled', { timeout: 240000 }, () => {
  const dump = roto('measure', page, '--wait', '0', '--settle', '700');
  assert.match(dump, /^viewport 1440x900/);
  assert.match(dump, /## hero — y0 h600\nH1 120,200,\d+x60 r0 fs56px lh60px/);
  assert.match(dump, /## features — y600 h600\nDIV 100,80,540x360 r24\nDIV 800,80,540x360 r24/);

  fs.writeFileSync(path.join(tmp, 'original.txt'), dump);
  const diff = roto('compare', path.join(tmp, 'original.txt'), `${page}?wide`, '--wait', '0', '--settle', '700');
  assert.match(diff, /\| features \| DIV#1 \(w\) \| DIV 100,80 540×360 r24 \| DIV 100,80 600×360 r24 \|/);

  const hover = roto('hover', page, '--at', '300,300', '--scroll', '600', '--settle', '400', '--wait', '0');
  assert.match(hover, /rgb\(240, 240, 240\)[^\n]*\n\s+-> [^\n]*rgb\(20, 20, 20\)/);

  const scroll = roto('scroll', page, '--selector', '.card', '--points', '0,600', '--settle', '200', '--wait', '0');
  assert.match(scroll, /^0: #0 100,680,540 #1 800,680,540\n600: #0 100,80,540 #1 800,80,540$/m);
});

test('real browser: a page is traced, and two traces are compared from where the motion starts', { timeout: 240000 }, () => {
  roto('trace', page, '--label', 'head=#hero h1', '--duration', '1500', '--out', path.join(tmp, 'a.json'));
  roto('trace', `${page}?late`, '--label', 'head=#hero h1', '--duration', '1800', '--out', path.join(tmp, 'b.json'));
  const timing = roto('trace-diff', path.join(tmp, 'a.json'), path.join(tmp, 'b.json'), '--anchor', 'head', '--offsets', '0,200,400');
  assert.match(timing, /shift [34]\d\d ms/);
  assert.match(timing, /No differences above tolerance/);
});

test('real browser: a section is captured, and frames of two pages are put side by side', { timeout: 240000 }, () => {
  const shot = path.join(tmp, 'features.png');
  roto('capture', page, '--section', '#features', '--out', shot, '--wait', '0');
  assert.deepStrictEqual([fs.readFileSync(shot).readUInt32BE(16), fs.readFileSync(shot).readUInt32BE(20)], [1440, 600]);

  roto('frames', page, `${page}?late`, '--clip', '100,150,600,200', '--count', '3', '--every', '50', '--out', path.join(tmp, 'frames'), '--wait', '0');
  assert.deepStrictEqual(fs.readdirSync(path.join(tmp, 'frames')).sort(),
    ['index.html', 'original-000.png', 'original-001.png', 'original-002.png', 'rebuild-000.png', 'rebuild-001.png', 'rebuild-002.png']);
});

test('real browser: two pages are recorded side by side', { timeout: 240000 }, () => {
  const video = path.join(tmp, 'showcase.mp4');
  roto('showcase', page, `${page}?late`, '--steps', 'wait 800; scroll 600; hover 300,300; wait 300', '--speed', '1200', '--grid', '1x2', '--width', '960', '--out', video);
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', video], { encoding: 'utf8' });
  assert.match(probe.stdout, /^960,1308$/m);
});

test('real browser: rebuilds are benched against their original', { timeout: 240000 }, () => {
  const config = path.join(tmp, 'bench.json');
  fs.writeFileSync(config, JSON.stringify({ sites: [{
    name: 'Fixture', original: page, rebuilds: { late: `${page}?late`, flat: `${page}?still&nohover` },
    scroll: { points: [0, 600] }, trace: { duration: 1600 }, hover: [{ scroll: 600, at: [300, 300] }],
  }] }));
  const bench = roto('bench', config, '--settle', '300');
  assert.match(bench, /\| Fixture \| late \| 3\/3 \| 100% \| 0 px \| 100% \| 100% \| 100% \|/);
  assert.match(bench, /\| Fixture \| flat \| 3\/3 \| 100% \| 0 px \| 100% \| 0% \| 0% \|/);
});
