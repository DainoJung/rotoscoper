import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unstable_dev } from 'wrangler';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test('a share is uploaded, stays hidden until approved, then shows whole and by section', { timeout: 120000 }, async () => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-state-'));
  const { execFileSync } = await import('node:child_process');
  execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'rotoscoper-gallery', '--local', '--persist-to', state], { cwd: root, stdio: 'ignore' });
  const worker = await unstable_dev(path.join(root, 'src/index.js'), {
    config: path.join(root, 'wrangler.jsonc'), persistTo: state, vars: { ADMIN_PASSWORD: 'pw' }, experimental: { disableExperimentalWarning: true }, logLevel: 'none',
  });
  try {
    const base = `http://${worker.address}:${worker.port}`;
    const call = (p, init = {}) => fetch(base + p, { redirect: 'manual', ...init });
    const manifest = {
      format: 1, original: 'https://example.com/', title: 'Example', viewport: '1440x900', cli: '0.5.0', video: null,
      code: { file: 'code.tar.gz', files: 1, bytes: 4 },
      sections: [{ name: 'Hero <b>', y: 0, h: 900, shot: 'section-0.jpg', clip: null }],
    };
    const body = { 'code.tar.gz': 'code', 'section-0.jpg': 'jpeg-bytes' };
    const files = Object.entries(body).map(([name, b]) => ({ name, size: b.length }));

    const made = await call('/api/shares', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ manifest, files }) });
    assert.strictEqual(made.status, 201);
    const { id, token } = await made.json();
    const auth = { authorization: `Bearer ${token}` };

    assert.strictEqual((await call(`/api/shares/${id}/files/code.tar.gz`, { method: 'PUT', headers: { authorization: 'Bearer wrong' }, body: 'code' })).status, 403);
    assert.strictEqual((await call(`/api/shares/${id}/files/code.tar.gz`, { method: 'PUT', headers: auth, body: new TextEncoder().encode('codes') })).status, 400);
    assert.strictEqual((await call(`/api/shares/${id}/finish`, { method: 'POST', headers: auth })).status, 400);
    for (const [name, b] of Object.entries(body)) { const r = await call(`/api/shares/${id}/files/${name}`, { method: 'PUT', headers: auth, body: new TextEncoder().encode(b) }); assert.strictEqual(r.status, 200, await r.text()); }
    assert.strictEqual((await call(`/api/shares/${id}/finish`, { method: 'POST', headers: auth })).status, 200);
    assert.strictEqual((await call(`/api/shares/${id}/files/code.tar.gz`, { method: 'PUT', headers: auth, body: 'code' })).status, 409);

    assert.strictEqual((await call(`/s/${id}`)).status, 404);
    assert.strictEqual((await call(`/f/${id}/code.tar.gz`)).status, 404);
    assert.ok(!(await (await call('/')).text()).includes(id));
    const toLogin = await call('/admin');
    assert.strictEqual(toLogin.status, 303);
    assert.strictEqual(toLogin.headers.get('location'), '/admin/login');
    assert.strictEqual((await call(`/admin/f/${id}/code.tar.gz`)).status, 401);
    assert.match(await (await call('/admin/login')).text(), /type="password"/);
    const signIn = (password, origin = base) => call('/admin/login', { method: 'POST', headers: { origin }, body: new URLSearchParams({ password }) });
    assert.strictEqual((await signIn('pw', 'https://evil.test')).status, 403);
    const wrong = await signIn('nope');
    assert.strictEqual(wrong.status, 401);
    assert.match(await wrong.text(), /not right/);
    assert.strictEqual(wrong.headers.get('set-cookie'), null);
    const ok = await signIn('pw');
    assert.strictEqual(ok.status, 303);
    const cookie = ok.headers.get('set-cookie').split(';')[0];
    assert.match(ok.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    const admin = { cookie };
    assert.strictEqual((await call('/admin', { headers: { cookie: cookie.replace(/.$/, (c) => (c === '0' ? '1' : '0')) } })).status, 303);
    assert.ok((await (await call('/admin', { headers: admin })).text()).includes(`/admin/s/${id}`));
    const approve = (origin) => call(`/admin/shares/${id}`, { method: 'POST', headers: { ...admin, origin }, body: new URLSearchParams({ action: 'approve', back: '/admin' }) });
    assert.strictEqual((await approve('https://evil.test')).status, 403);
    const approved = await approve(base);
    assert.strictEqual(approved.status, 303);
    assert.strictEqual(approved.headers.get('location'), '/admin');

    const page = await (await call(`/s/${id}`)).text();
    assert.ok(page.includes('Hero &lt;b&gt;') && !page.includes('Hero <b>'));
    assert.ok((await (await call('/')).text()).includes(`/s/${id}`));
    assert.ok((await (await call('/sections')).text()).includes(`/s/${id}#section-0`));
    const code = await call(`/f/${id}/code.tar.gz`);
    assert.match(code.headers.get('content-disposition'), /example\.com-rotoscoper\.tar\.gz/);
    assert.strictEqual(await code.text(), 'code');
    assert.strictEqual(await (await call(`/f/${id}/section-0.jpg`, { headers: { range: 'bytes=0-3' } })).text(), 'jpeg');

    assert.strictEqual((await call('/api/reports', { method: 'POST', body: new URLSearchParams({ id, reason: 'I own this' }) })).status, 200);
    assert.ok((await (await call('/admin', { headers: admin })).text()).includes('I own this'));
    const out = await call('/admin/logout', { method: 'POST', headers: { ...admin, origin: base } });
    assert.match(out.headers.get('set-cookie'), /Max-Age=0/);

    for (let i = 0; i < 9; i++) await signIn('nope');
    assert.strictEqual((await signIn('pw')).status, 429);
  } finally {
    await worker.stop();
    fs.rmSync(state, { recursive: true, force: true });
  }
});
