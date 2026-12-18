process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const { buildPack, upload, codeFiles, packCode, isSecret, LIMITS } = require('../src/share.js');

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

test('a pack is made from the running rebuild and sent in order with its token', async () => {
  const dir = tmp();
  write(dir, 'index.html');
  const out = path.join(tmp(), 'pack');
  write(out, 'stray.txt');
  await assert.rejects(buildPack({ dir, original: 'https://example.com', rebuild: 'about:blank', out }), /already holds other files/);
  fs.rmSync(out, { recursive: true });
  await assert.rejects(buildPack({ dir, original: 'ftp://example.com', rebuild: 'about:blank', out }), /http\(s\)/);

  write(out, 'section-0.jpg');
  write(out, 'code.tar.gz.list');
  const rebuild = `${pathToFileURL(path.join(__dirname, 'fixtures/page.html')).href}?smooth`;
  const manifest = await buildPack({ dir, original: 'https://www.example.com/', rebuild, out, settleMs: 200, version: '9.9.9' });
  assert.strictEqual(manifest.original, 'https://www.example.com/');
  assert.strictEqual(manifest.code.files, 1);
  assert.ok(manifest.sections.length >= 1);
  manifest.sections.forEach((s, i) => {
    assert.strictEqual(s.shot, `section-${i}.jpg`);
    assert.ok(fs.statSync(path.join(out, s.shot)).size > 0);
    if (s.clip) assert.ok(fs.statSync(path.join(out, s.clip)).size > 0);
  });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')), manifest);

  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ path: new URL(url).pathname, method: init.method, auth: (init.headers || {}).authorization || null, body: init.body });
    const reply = calls.length === 1 ? { id: 'abc123abc123', token: 'secret-token' } : { ok: true };
    return new Response(JSON.stringify(reply), { status: calls.length === 1 ? 201 : 200 });
  };
  const sent = await upload(out, { endpoint: 'https://gallery.test/', fetchImpl });
  assert.deepStrictEqual(sent, { id: 'abc123abc123', url: 'https://gallery.test/s/abc123abc123' });
  const declared = JSON.parse(calls[0].body);
  assert.deepStrictEqual(declared.manifest, manifest);
  assert.deepStrictEqual(calls.slice(1, -1).map((c) => c.path.split('/').pop()), declared.files.map((f) => f.name));
  assert.ok(calls.slice(1).every((c) => c.auth === 'Bearer secret-token'));
  assert.deepStrictEqual(calls.at(-1), { path: '/api/shares/abc123abc123/finish', method: 'POST', auth: 'Bearer secret-token', body: undefined });

  const refusing = async () => new Response('{"error":"at most 10 shares a day from one place"}', { status: 429 });
  await assert.rejects(upload(out, { endpoint: 'https://gallery.test', fetchImpl: refusing }), /429 .*at most 10 shares/);
});
