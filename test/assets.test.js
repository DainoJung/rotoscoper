process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const { fileName } = require('../src/assets.js');

test('an asset file is named after its source URL, so runs into one folder never overwrite each other', () => {
  const a = fileName('https://cdn.example/a/hero.jpg', 'jpg');
  const b = fileName('https://cdn.example/b/hero.jpg', 'jpg');
  assert.match(a, /^hero-[0-9a-f]{8}\.jpg$/);
  assert.notStrictEqual(a, b, 'two files with one base name get two names');
  assert.strictEqual(fileName('https://cdn.example/a/hero.jpg', 'jpg'), a, 'a re-run gives the same name');
  assert.notStrictEqual(fileName('https://cdn.example/a/hero.jpg?w=400', 'jpg'), a, 'another size of the same image is another file');
});

test('roto assets --storage-state downloads with the sign-in, so pictures served only to signed-in users arrive', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const http = require('http');
  const { launch, openPage } = require('../src/browser.js');
  const { collectAssets } = require('../src/assets.js');
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAABlBMVEX///+/v7+jQ3Y5AAAADklEQVQI12P4AIX8EAgALgAD/aNpbtIAAAAASUVORK5CYII=', 'base64');
  const server = http.createServer((req, res) => {
    const signedIn = /(^|;\s*)session=yes/.test(req.headers.cookie || '');
    if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><img src="/private.png" width="80" height="80">');
    if (req.url === '/private.png' && signedIn) return res.writeHead(200, { 'content-type': 'image/png' }).end(PNG);
    res.writeHead(403).end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-assets-'));
  const state = path.join(dir, 'auth.json');
  fs.writeFileSync(state, JSON.stringify({ cookies: [{ name: 'session', value: 'yes', domain: '127.0.0.1', path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' }], origins: [] }));
  const browser = await launch();
  try {
    const m = await collectAssets(openPage, browser, `http://127.0.0.1:${server.address().port}/`, { dir: path.join(dir, 'out'), storageState: state });
    assert.deepStrictEqual(m.failed, []);
    assert.strictEqual(m.images.length, 1);
    assert.ok(fs.readFileSync(m.images[0].file).equals(PNG));
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
