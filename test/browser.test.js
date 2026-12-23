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
