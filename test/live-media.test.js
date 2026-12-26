process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');
const { launch } = require('../src/browser.js');
const { shrinkMedia, plainPicture } = require('../src/live-media.js');

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

test('files larger than the page shows them are cut to size, and what the size is not known for is left', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-media-'));
  fs.mkdirSync(path.join(dir, 'site'));
  const browser = await launch();
  const bodies = new Map();
  const server = http.createServer((req, res) => {
    const f = bodies.get(req.url);
    if (!f) return res.writeHead(404).end();
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    const to = m && m[2] ? +m[2] : f.body.length - 1;
    res.writeHead(m ? 206 : 200, { 'content-type': f.type, 'accept-ranges': 'bytes', ...(m ? { 'content-range': `bytes ${m[1]}-${to}/${f.body.length}` } : {}) });
    res.end(m ? f.body.subarray(+m[1], to + 1) : f.body);
  });
  try {
    const page = await browser.newPage();
    const photo = async (w, h) => Buffer.from(await page.evaluate(async ([w, h]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      for (let i = 0; i < 9000; i++) { g.fillStyle = `hsl(${(i * 47) % 360} 70% 50%)`; g.fillRect((i * 7919) % w, (i * 104729) % h, 40, 30); }
      const px = g.getImageData(0, 0, w, h);
      for (let i = 0; i < px.data.length; i += 4) px.data[i] ^= (i * 2654435761 >>> 24) & 31; // grain, as a photo has
      g.putImageData(px, 0, 0);
      return c.toDataURL('image/png').split(',')[1];
    }, [w, h]), 'base64');
    const png = await photo(1600, 1200);
    for (const n of ['shown', 'right', 'canvas', 'lightbox', 'tiled', 'natural', 'cover', 'tower']) bodies.set(`/${n}.png`, { type: 'image/png', body: n === 'right' ? await photo(700, 500) : png });
    if (hasFfmpeg) {
      const clip = path.join(dir, 'clip.mp4');
      spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=30:duration=1', '-c:v', 'libx264', '-g', '3', '-pix_fmt', 'yuv420p', clip]);
      bodies.set('/clip.mp4', { type: 'video/mp4', body: fs.readFileSync(clip) });
    }
    bodies.set('/', { type: 'text/html', body: Buffer.from(`<body style="margin:0"><img src="/shown.png" style="width:200px;height:150px"><img src="/right.png" style="width:300px">
      <canvas id="c"></canvas><img src="/canvas.png" style="width:200px"><img src="/lightbox.png" style="width:200px"><div style="display:none"><img src="/lightbox.png" style="width:100%"></div>
      <div style="width:200px;height:100px;background:url(/tiled.png)"></div><div style="width:200px;height:100px;background:url(/cover.png) 0/cover"></div><div style="width:100px;height:400px;background:url(/tower.png) 0/cover"></div>
      <img src="/natural.png" style="zoom:.1"><video src="/clip.mp4" muted autoplay loop style="width:320px"></video>
      <script>const i = new Image(); i.onload = () => c.getContext('2d').drawImage(i, 0, 0); i.src = '/canvas.png'</script>`) });
    const files = [...bodies].map(([p, f], i) => { fs.writeFileSync(path.join(dir, 'site', String(i)), f.body); return { path: p, key: String(i), type: f.type, size: f.body.length }; });
    const before = new Map(files.map((f) => [f.path, f.size]));
    await new Promise((r) => server.listen(0, r));
    const cut = await shrinkMedia(browser, `http://localhost:${server.address().port}/`, dir, files);
    const changed = files.filter((f) => f.size !== before.get(f.path)).map((f) => f.path).sort();
    assert.deepStrictEqual(changed, [...(hasFfmpeg ? ['/clip.mp4'] : []), '/cover.png', '/shown.png', '/tower.png']);
    assert.strictEqual(cut.files, changed.length);
    assert.strictEqual(cut.saved, files.reduce((n, f) => n + before.get(f.path) - f.size, 0));
    files.forEach((f) => assert.strictEqual(fs.statSync(path.join(dir, 'site', f.key)).size, f.size));
    const shown = files.find((f) => f.path === '/shown.png');
    assert.strictEqual(shown.type, 'image/webp');
    const widthOf = (p) => page.evaluate(async (b) => (await createImageBitmap(await (await fetch(`data:image/webp;base64,${b}`)).blob())).width, fs.readFileSync(path.join(dir, 'site', files.find((f) => f.path === p).key)).toString('base64'));
    assert.strictEqual(await widthOf('/tower.png'), 1334, 'a tall box filled by a wide picture needs its height');
    assert.strictEqual(await widthOf('/shown.png'), 500, '200px on a 2x screen, with a quarter to spare');
    if (hasFfmpeg) {
      const clip = path.join(dir, 'site', files.find((f) => f.path === '/clip.mp4').key);
      const flags = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width:packet=flags', '-of', 'csv=p=0', clip], { encoding: 'utf8' }).stdout.trim().split('\n');
      assert.ok(flags.includes('800'), flags.join(' '));
      assert.strictEqual(flags.filter((l) => l.startsWith('K')).length, 10, 'key frames stay as close together, for a clip that scrolling plays through');
    }
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('moving and wide-gamut pictures are left alone', () => {
  assert.ok(plainPicture('image/png', Buffer.from('\x89PNG....IHDR')));
  assert.ok(!plainPicture('image/png', Buffer.from('\x89PNG....acTL')));
  assert.ok(!plainPicture('image/webp', Buffer.from('RIFF....WEBPVP8X....ANIM')));
  assert.ok(!plainPicture('image/jpeg', Buffer.concat([Buffer.from('x'), Buffer.from('Display P3', 'utf16le').swap16(), Buffer.from('x')])));
  assert.ok(!plainPicture('image/gif', Buffer.from('GIF89a')) && !plainPicture('image/svg+xml', Buffer.from('<svg/>')));
});
