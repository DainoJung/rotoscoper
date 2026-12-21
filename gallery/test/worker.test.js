import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { createHash, createHmac } from 'node:crypto';
import { unstable_dev } from 'wrangler';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 8799;
const OAUTH_PORT = 8798;

function fakeProviders() {
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ path: req.url, body: new URLSearchParams(body), auth: req.headers.authorization });
      const pages = {
        '/example.com/': ['text/html', '<html><head><meta property="og:site_name" content="Example &amp; Co"><link rel="icon" href="/brand.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon.png"><title>Example - a site</title></head></html>'],
        '/example.com/icon.png': ['image/png', Buffer.alloc(300, 7)],
      };
      if (pages[req.url]) {
        res.writeHead(200, { 'content-type': pages[req.url][0] });
        return res.end(pages[req.url][1]);
      }
      const answers = {
        '/github.com/login/oauth/access_token': { access_token: 'gh-token' },
        '/api.github.com/user': { id: 42, login: 'octo', name: 'Octo', avatar_url: 'https://avatars.example/octo.png' },
        '/api.github.com/user/emails': [{ email: 'old@example.com', primary: false, verified: true }, { email: 'octo@example.com', primary: true, verified: true }],
        '/oauth2.googleapis.com/token': new URLSearchParams(body).get('code_verifier') ? { access_token: 'g-token' } : null,
        '/openidconnect.googleapis.com/v1/userinfo': { sub: 'g-7', email: 'octo@example.com', email_verified: true, name: 'Octo G', picture: '' },
      };
      const answer = answers[req.url.split('?')[0]];
      res.writeHead(answer ? 200 : 400, { 'content-type': 'application/json' });
      res.end(JSON.stringify(answer || { error: 'bad' }));
    });
  });
  return new Promise((resolve) => server.listen(OAUTH_PORT, '127.0.0.1', () => resolve({ server, seen })));
}
const keyOf = (p) => createHash('sha256').update(p).digest('hex').slice(0, 32);

function onHost(host, p, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, path: p, method, headers: { host: `${host}:${PORT}`, ...headers } }, (res) => {
      let text = '';
      res.on('data', (c) => (text += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('a share is uploaded, stays hidden until approved, then shows whole and by section', { timeout: 120000 }, async () => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-state-'));
  const { execFileSync } = await import('node:child_process');
  execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'rotoscoper-gallery', '--local', '--persist-to', state], { cwd: root, stdio: 'ignore' });
  const { routes, ...live } = JSON.parse(fs.readFileSync(path.join(root, 'wrangler.jsonc'), 'utf8'));
  assert.ok(routes.length);
  const config = path.join(state, 'wrangler.json');
  fs.writeFileSync(config, JSON.stringify({ ...live, main: path.join(root, live.main), d1_databases: live.d1_databases.map((d) => ({ ...d, migrations_dir: path.join(root, d.migrations_dir) })) }));
  const oauth = await fakeProviders();
  const worker = await unstable_dev(path.join(root, 'src/index.js'), {
    config, persistTo: state, port: PORT, experimental: { disableExperimentalWarning: true }, logLevel: 'none',
    vars: {
      ADMIN_PASSWORD: 'pw', SANDBOX: `http://*.localhost:${PORT}`, GALLERY_ORIGIN: `http://localhost:${PORT}`, OAUTH_TEST_ORIGIN: `http://127.0.0.1:${OAUTH_PORT}`,
      GITHUB_CLIENT_ID: 'gh-id', GITHUB_CLIENT_SECRET: 'gh-secret', GOOGLE_CLIENT_ID: 'g-id', GOOGLE_CLIENT_SECRET: 'g-secret',
      STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test',
    },
  });
  try {
    const base = `http://${worker.address}:${worker.port}`;
    const call = (p, init = {}) => fetch(base + p, { redirect: 'manual', ...init });
    const site = {
      '/': ['text/html', '<html><head><title>x</title></head><body>home</body></html>'],
      '/app.js?v=1': ['text/javascript', 'console.log(1)'],
      '/style.css': ['text/javascript', 'export default 1'],
      '/style.css style': ['text/css', 'body{color:red}'],
    };
    const manifest = {
      format: 2, original: 'https://example.com/', title: 'Example', viewport: '1440x900', cli: '0.5.0',
      code: { file: 'code.tar.gz', files: 1, bytes: 4 }, source: 'code.json', terms: 'https://mori.now/terms',
      sections: ['Hero <b>', 'Features', 'Pricing', 'Questions'].map((name, i) => ({ name, y: i * 900, h: 900, shot: `section-${i}.jpg`, ...(i === 0 ? { code: 'section-0.html' } : {}), ...(i === 1 ? { kind: 'stats' } : {}) })),
      site: { entry: '/', files: Object.entries(site).map(([p, [type, b]]) => ({ path: p, key: keyOf(p), type, size: b.length })) },
    };
    const body = { 'code.tar.gz': 'code', 'code.json': '{"files":[]}', 'section-0.jpg': 'jpeg-bytes', 'section-0.html': '<p>the hero</p>', 'section-1.jpg': 'j1', 'section-2.jpg': 'j2', 'section-3.jpg': 'j3', ...Object.fromEntries(Object.entries(site).map(([p, [, b]]) => [`site/${keyOf(p)}`, b])) };
    const files = Object.entries(body).map(([name, b]) => ({ name, size: b.length }));
    const types = Object.fromEntries(Object.entries(site).map(([p, [type]]) => [`site/${keyOf(p)}`, type]));

    const made = await call('/api/shares', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ manifest, files }) });
    assert.strictEqual(made.status, 201);
    const { id, token } = await made.json();
    const auth = { authorization: `Bearer ${token}` };

    assert.strictEqual((await call(`/api/shares/${id}/files/code.tar.gz`, { method: 'PUT', headers: { authorization: 'Bearer wrong' }, body: 'code' })).status, 403);
    assert.strictEqual((await call(`/api/shares/${id}/files/code.tar.gz`, { method: 'PUT', headers: auth, body: new TextEncoder().encode('codes') })).status, 400);
    assert.strictEqual((await call(`/api/shares/${id}/finish`, { method: 'POST', headers: auth })).status, 400);
    for (const [name, b] of Object.entries(body)) {
      const r = await call(`/api/shares/${id}/files/${name}`, { method: 'PUT', headers: { ...auth, 'content-type': types[name] || 'application/octet-stream' }, body: new TextEncoder().encode(b) });
      assert.strictEqual(r.status, 200, await r.text());
    }
    assert.strictEqual((await call(`/api/shares/${id}/finish`, { method: 'POST', headers: auth })).status, 200);
    assert.strictEqual((await call(`/api/shares/${id}/files/code.tar.gz`, { method: 'PUT', headers: auth, body: 'code' })).status, 409);

    assert.strictEqual((await call(`/s/${id}`)).status, 404);
    assert.strictEqual((await onHost(`${id}.localhost`, '/')).status, 404);
    for (const host of ['www.localhost', 'rotoscoper-gallery.someone.workers.dev']) {
      const stray = await onHost(host, '/admin?x=1');
      assert.strictEqual(stray.status, 308);
      assert.strictEqual(stray.headers.location, `http://localhost:${PORT}/admin?x=1`);
    }
    const oldAddress = await onHost('rotoscoper-gallery.someone.workers.dev', `/api/shares/${id}/finish`, { authorization: `Bearer ${token}` }, 'POST');
    assert.strictEqual(oldAddress.status, 409, 'the CLI\'s old address takes uploads itself, as a redirect would drop their token');
    assert.strictEqual((await onHost(`p-${id}-0000000000000000.localhost`, '/')).status, 404);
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
    assert.match(ok.headers.get('set-cookie'), /^__Host-roto_review=[^;]+; Path=\/; Secure; HttpOnly; SameSite=Strict/);
    const admin = { cookie };
    assert.strictEqual((await call('/admin', { headers: { cookie: cookie.replace(/.$/, (c) => (c === '0' ? '1' : '0')) } })).status, 303);
    assert.ok((await (await call('/admin', { headers: admin })).text()).includes(`/admin/s/${id}`));
    const review = await (await call(`/admin/s/${id}`, { headers: admin })).text();
    const preview = /data-live="http:\/\/(p-[a-z0-9]{12}-[a-f0-9]{16})\.localhost/.exec(review)[1];
    const hidden = await onHost(`${preview}.localhost`, '/');
    assert.strictEqual(hidden.status, 200);
    assert.match(hidden.headers['cache-control'], /no-store/);
    const approve = (origin) => call(`/admin/shares/${id}`, { method: 'POST', headers: { ...admin, origin }, body: new URLSearchParams({ action: 'approve', back: '/admin' }) });
    assert.strictEqual((await approve('https://evil.test')).status, 403);
    const approved = await approve(base);
    assert.strictEqual(approved.status, 303);
    assert.strictEqual(approved.headers.get('location'), '/admin');

    const page = await (await call(`/s/${id}`)).text();
    assert.ok(page.includes('Hero &lt;b&gt;') && !page.includes('Hero <b>'));
    assert.strictEqual(page.match(/" data-locked>/g).length, 1);
    assert.match(page, /id="section-3"[^>]*data-locked/);
    assert.ok(!page.includes('data-source=') && page.includes(`/signin?next=${encodeURIComponent(`/s/${id}`)}`));
    assert.ok((await (await call('/')).text()).includes(`/s/${id}`));
    const old = await call('/sections?type=pricing');
    assert.strictEqual(old.status, 301);
    assert.match(old.headers.get('location'), /\/discover\?view=sections&type=pricing$/);
    const home = await (await call('/')).text();
    assert.match(home, /Join for free/);
    assert.match(home, /id="rotoscoper"/);
    const sites = await (await call('/discover')).text();
    assert.ok(sites.includes('Example &amp; Co') && sites.includes(`/f/${id}/logo.png`) && sites.includes('a site ·'), "a share without a name, pitch or icon gets the original's");
    assert.ok(!oauth.seen.some((r) => r.path === '/example.com/brand.svg'), 'an SVG icon is never fetched');
    const icon = await call(`/f/${id}/logo.png`);
    assert.strictEqual(icon.headers.get('content-type'), 'image/png');
    assert.ok(sites.includes(`/s/${id}`) && sites.includes('Categories') && sites.includes('Section types') && !sites.includes('sort=az'));
    assert.ok((await (await call('/discover?q=exampl')).text()).includes(`/s/${id}`));
    assert.ok((await (await call('/discover?q=questions')).text()).includes(`/s/${id}`), 'a site is found by a section name');
    assert.ok(!(await (await call('/discover?q=nothing-like-it')).text()).includes(`/s/${id}`));
    assert.ok(!(await (await call('/discover?q=100%25')).text()).includes(`/s/${id}`), 'a % in the search is a character, not a wildcard');
    assert.ok((await (await call('/discover?type=pricing&sort=sections')).text()).includes(`/s/${id}`), 'sites are filtered by a section type they hold');
    assert.ok(!(await (await call('/discover?type=team')).text()).includes(`/s/${id}"`));
    const index = await (await call('/api/index')).json();
    assert.deepStrictEqual(index.sites[0].slice(0, 2), [id, 'example.com']);
    assert.ok(index.kinds.some(([k, , n]) => k === 'pricing' && n === 1));
    const [[filed]] = index.categories.filter(([, , n]) => n === 1);
    assert.ok((await (await call(`/discover?cat=${filed}`)).text()).includes(`/s/${id}`), 'sites are filtered by category');
    assert.ok(!(await (await call(`/discover?cat=${filed === 'ai' ? 'food' : 'ai'}`)).text()).includes(`/s/${id}"`));
    const sections = await (await call('/discover?view=sections')).text();
    assert.ok(sections.includes(`/s/${id}#section-0`) && sections.includes(`/s/${id}#section-3`));
    const pricing = await (await call('/discover?view=sections&type=pricing')).text();
    assert.ok(pricing.includes(`/s/${id}#section-2`) && !pricing.includes(`/s/${id}#section-0`));
    assert.match(await (await call('/discover?view=sections&type=faq')).text(), new RegExp(`/s/${id}#section-3`));
    assert.match(await (await call('/discover?view=sections&type=stats')).text(), new RegExp(`/s/${id}#section-1`));
    const byName = await (await call('/discover?view=sections&q=hero&sort=az')).text();
    assert.ok(byName.includes(`/s/${id}#section-0`) && !byName.includes(`/s/${id}#section-2`));
    const guestCode = await call(`/f/${id}/code.tar.gz`);
    assert.strictEqual(guestCode.status, 303);
    assert.strictEqual(guestCode.headers.get('location'), `/signin?next=/s/${id}`);
    assert.strictEqual((await call(`/f/${id}/code.json`)).status, 401);
    assert.strictEqual(await (await call(`/f/${id}/section-0.jpg`, { headers: { range: 'bytes=0-3' } })).text(), 'jpeg');

    const signinPage = await (await call(`/signin?next=/s/${id}`)).text();
    assert.ok(signinPage.includes(`/auth/github?next=${encodeURIComponent(`/s/${id}`)}`) && signinPage.includes('/auth/google?next='));
    assert.ok(signinPage.includes('name="email"'), 'an address can be typed');
    const typed = (email) => call('/signin', { method: 'POST', body: new URLSearchParams({ email, next: `/s/${id}` }) });
    const gmail = await typed('Ana@Gmail.com');
    assert.strictEqual(gmail.status, 303);
    assert.strictEqual(gmail.headers.get('location'), `/auth/google?next=${encodeURIComponent(`/s/${id}`)}&hint=ana%40gmail.com`, 'a Gmail address goes straight to Google');
    const hinted = await call(gmail.headers.get('location'));
    assert.strictEqual(new URL(hinted.headers.get('location')).searchParams.get('login_hint'), 'ana@gmail.com');
    const work = await (await typed('ana@studio.co')).text();
    assert.ok(work.includes('ana@studio.co') && work.includes('hint=ana%40studio.co') && work.includes('/auth/github?next='), 'another address picks its account');
    assert.strictEqual((await typed('not-an-email')).status, 400);
    const signInWith = async (provider) => {
      const start = await call(`/auth/${provider}?next=/s/${id}`);
      assert.strictEqual(start.status, 303);
      const to = new URL(start.headers.get('location'));
      assert.strictEqual(to.searchParams.get('redirect_uri'), `http://localhost:${PORT}/auth/${provider}/callback`);
      const pass = start.headers.get('set-cookie').split(';')[0];
      assert.match(pass, /^__Host-roto_oauth=/);
      const forged = await call(`/auth/${provider}/callback?code=c&state=forged`, { headers: { cookie: pass } });
      assert.match(forged.headers.get('location'), /^\/signin\?.*failed=1/);
      const back = await call(`/auth/${provider}/callback?code=c&state=${to.searchParams.get('state')}`, { headers: { cookie: pass } });
      assert.strictEqual(back.status, 303);
      assert.strictEqual(back.headers.get('location'), `/s/${id}`);
      const set = back.headers.getSetCookie();
      assert.ok(set.some((c) => /^__Host-roto_oauth=; .*Max-Age=0/.test(c)));
      const session = set.find((c) => c.startsWith('__Host-roto_member='));
      assert.match(session, /; Path=\/; Secure; HttpOnly; SameSite=Lax/);
      return { cookie: session.split(';')[0] };
    };
    const member = await signInWith('github');
    assert.strictEqual(oauth.seen.find((r) => r.path === '/github.com/login/oauth/access_token').body.get('client_secret'), 'gh-secret');
    const before = await (await call(`/s/${id}`, { headers: member })).text();
    assert.ok(!before.includes('" data-locked>') && !before.includes('data-source=') && before.includes(`data-take="${id}" data-section="-1"`) && before.includes(`data-code-view="0"`) && before.includes(`data-code="/f/${id}/section-0.html"`) && before.includes('data-section="IDX"') && before.includes('3 left'), 'the code waits to be taken for credits');
    assert.ok(!before.includes(`data-code-view="1"`), 'a section shared without its own code has no button');
    assert.strictEqual((await call(`/f/${id}/code.json`, { headers: member })).status, 402);
    assert.strictEqual((await call(`/f/${id}/section-0.html`, { headers: member })).status, 402);
    assert.strictEqual((await call(`/f/${id}/code.tar.gz`, { headers: member })).headers.get('location'), `/s/${id}#code`);
    const take = (section, headers = member, origin = base) => call('/api/take', { method: 'POST', headers: { ...headers, origin, 'content-type': 'application/json' }, body: JSON.stringify({ share: id, section }) });
    assert.strictEqual((await take(0, member, 'https://evil.test')).status, 403);
    assert.strictEqual((await take(1)).status, 404);
    assert.deepStrictEqual(await (await take(0)).json(), { ok: true, charged: 1, cost: 1, left: 2 });
    assert.deepStrictEqual(await (await take(0)).json(), { ok: true, charged: 0, cost: 1, left: 2 }, 'taking it again within 30 days is free');
    assert.ok((await (await call(`/s/${id}`, { headers: member })).text()).includes(' data-code-open'), 'a taken section opens in the viewer');
    const sectionCode = await call(`/f/${id}/section-0.html`, { headers: member });
    assert.strictEqual(await sectionCode.text(), '<p>the hero</p>');
    assert.match(sectionCode.headers.get('content-type'), /^text\/plain/, 'shared markup is never served as a page');
    assert.strictEqual((await call(`/f/${id}/code.json`, { headers: member })).status, 402, 'one section does not open the whole site');
    const short = await take(-1);
    assert.strictEqual(short.status, 402);
    assert.deepStrictEqual(await short.json(), { ok: false, charged: 0, cost: 4, left: 2 }, 'a whole site costs one credit per section');

    // a pack of credits bought through Stripe arrives by its signed webhook, once
    const billingPage = await (await call('/account/billing', { headers: member })).text();
    assert.match(billingPage, /Credits left<\/span><b>2</);
    const hook = (event, secret = 'whsec_test') => {
      const body = JSON.stringify(event);
      const t = Math.floor(Date.now() / 1000);
      const sig = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
      return call('/billing/webhook', { method: 'POST', headers: { 'stripe-signature': `t=${t},v1=${sig}`, 'content-type': 'application/json' }, body });
    };
    const uid = billingPage.match(/Account id <code>([a-f0-9]+)<\/code>/);
    assert.ok(uid, 'the billing page names the account, for support');
    const paid = { id: 'evt_1', type: 'checkout.session.completed', data: { object: { id: 'cs_1', customer: 'cus_1', payment_status: 'paid', amount_subtotal: 500, metadata: { user: uid[1], kind: 'pack', credits: '50' } } } };
    assert.strictEqual((await hook(paid, 'wrong')).status, 400);
    assert.strictEqual((await hook(paid)).status, 200);
    assert.strictEqual((await hook(paid)).status, 200);
    assert.match(await (await call('/account/billing', { headers: member })).text(), /Credits left<\/span><b>52</, 'the same event counts once');
    assert.deepStrictEqual(await (await take(-1)).json(), { ok: true, charged: 4, cost: 4, left: 48 });
    const mine = await (await call(`/s/${id}`, { headers: member })).text();
    assert.ok(mine.includes(`data-source="/f/${id}/code.json"`) && mine.includes('avatars.example/octo.png') && mine.includes('48 left'));
    const code = await call(`/f/${id}/code.tar.gz`, { headers: member });
    assert.match(code.headers.get('content-disposition'), /example\.com-rotoscoper\.tar\.gz/);
    assert.match(code.headers.get('cache-control'), /private, no-store/);
    assert.strictEqual(await code.text(), 'code');
    assert.strictEqual(await (await call(`/f/${id}/code.json`, { headers: member })).text(), '{"files":[]}');
    await signInWith('google');

    // the MCP server: an agent registers, the member allows it, and its token reads the library and spends credits
    const meta = await (await call('/.well-known/oauth-authorization-server')).json();
    const issuer = `http://localhost:${PORT}`;
    assert.strictEqual(meta.token_endpoint, `${issuer}/oauth/token`);
    assert.deepStrictEqual((await (await call('/.well-known/oauth-protected-resource/mcp')).json()).authorization_servers, [issuer]);
    const anon = await call('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
    assert.strictEqual(anon.status, 401);
    assert.match(anon.headers.get('www-authenticate'), /resource_metadata="http:\/\/localhost:8799\/\.well-known\/oauth-protected-resource"/);
    assert.strictEqual((await call('/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ redirect_uris: ['javascript:alert(1)'] }) })).status, 400);
    const client = await (await call('/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: 'Test Agent', redirect_uris: ['http://localhost:7777/cb'] }) })).json();
    const verifier = 'v'.repeat(50);
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const ask = new URLSearchParams({ client_id: client.client_id, redirect_uri: 'http://localhost:7777/cb', response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256', state: 'xyz' });
    const gate = await call(`/oauth/authorize?${ask}`);
    assert.strictEqual(gate.status, 303);
    assert.strictEqual(gate.headers.get('location'), `/signin?next=${encodeURIComponent(`/oauth/authorize?${ask}`)}`, 'signing in comes back to the request');
    assert.strictEqual((await call(`/oauth/authorize?${new URLSearchParams({ ...Object.fromEntries(ask), redirect_uri: 'https://evil.test/cb' })}`, { headers: member })).status, 400);
    const consent = await (await call(`/oauth/authorize?${ask}`, { headers: member })).text();
    assert.ok(consent.includes('Connect Test Agent?') && consent.includes('48 credits left'));
    assert.strictEqual((await call('/oauth/authorize', { method: 'POST', headers: { ...member, origin: 'https://evil.test' }, body: new URLSearchParams({ ...Object.fromEntries(ask), decision: 'allow' }) })).status, 403);
    const allowed = await call('/oauth/authorize', { method: 'POST', headers: { ...member, origin: base }, body: new URLSearchParams({ ...Object.fromEntries(ask), decision: 'allow' }) });
    const cb = new URL(allowed.headers.get('location'));
    assert.strictEqual(cb.searchParams.get('state'), 'xyz');
    const tokenOf = (body) => call('/oauth/token', { method: 'POST', body: new URLSearchParams(body) });
    const codeGrant = { grant_type: 'authorization_code', code: cb.searchParams.get('code'), redirect_uri: 'http://localhost:7777/cb', client_id: client.client_id };
    assert.strictEqual((await tokenOf({ ...codeGrant, code_verifier: 'w'.repeat(50) })).status, 400, 'a wrong verifier is refused');
    assert.strictEqual((await tokenOf({ ...codeGrant, code_verifier: verifier })).status, 400, 'a code works once');
    const again3 = await call('/oauth/authorize', { method: 'POST', headers: { ...member, origin: base }, body: new URLSearchParams({ ...Object.fromEntries(ask), decision: 'allow' }) });
    const tokens = await (await tokenOf({ ...codeGrant, code: new URL(again3.headers.get('location')).searchParams.get('code'), code_verifier: verifier })).json();
    assert.match(tokens.access_token, /^mori_at_/);
    const rpc = async (method, params = {}, accessToken = tokens.access_token) => (await call('/mcp', { method: 'POST', headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 7, method, params }) })).json();
    assert.strictEqual((await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } })).result.serverInfo.name, 'mori');
    assert.ok((await rpc('tools/list')).result.tools.some((t) => t.name === 'read_site_files'));
    const found = (await rpc('tools/call', { name: 'search_sites', arguments: { query: 'example' } })).result.structuredContent.sites;
    assert.strictEqual(found[0].id, id);
    assert.strictEqual(found[0].whole_code, 'open to you', 'taken on the web, open over MCP too');
    const hero = (await rpc('tools/call', { name: 'get_section_code', arguments: { id: `${id}:0` } })).result.content[0].text;
    assert.ok(hero.includes('no credits spent') && hero.includes('<p>the hero</p>'));
    assert.ok((await rpc('tools/call', { name: 'get_section_code', arguments: { id: `${id}:1` } })).result.isError, 'a section without its own code says so');
    const shot = (await rpc('tools/call', { name: 'get_section', arguments: { id: `${id}:0` } })).result.content;
    assert.strictEqual(shot[1].type, 'image');
    const read = (await rpc('tools/call', { name: 'read_site_files', arguments: { site: id, paths: ['nope.js'] } })).result;
    assert.ok(read.isError && /No credits were spent/.test(read.content[0].text));
    assert.match((await rpc('tools/call', { name: 'get_credits' })).result.content[0].text, /^48 credits left/);
    const refreshed = await (await tokenOf({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: client.client_id })).json();
    assert.ok((await rpc('tools/list', {}, refreshed.access_token)).result);
    assert.strictEqual((await tokenOf({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token })).status, 400, 'a refresh token works once');
    assert.strictEqual((await call('/account/agents/disconnect', { method: 'POST', headers: { ...member, origin: base } })).status, 303);
    assert.strictEqual((await call('/mcp', { method: 'POST', headers: { authorization: `Bearer ${refreshed.access_token}`, 'content-type': 'application/json' }, body: '{}' })).status, 401, 'disconnecting ends the agent\'s access');
    assert.match(await (await call('/mcp', { headers: { accept: 'text/html' } })).text(), /The library,<br>inside your agent/);

    const save = (section, headers = member, origin = base) => call('/api/saves', { method: 'POST', headers: { ...headers, origin, 'content-type': 'application/json' }, body: JSON.stringify({ share: id, section }) });
    assert.strictEqual((await save(2, member, 'https://evil.test')).status, 403);
    assert.strictEqual((await save(2, {})).status, 401);
    assert.strictEqual((await save(9)).status, 400);
    assert.deepStrictEqual(await (await save(2)).json(), { saved: true });
    assert.deepStrictEqual(await (await save(-1)).json(), { saved: true });
    const savedPage = await (await call('/saved', { headers: member })).text();
    assert.ok(savedPage.includes(`/s/${id}#section-2`) && savedPage.includes(`data-save="${id}:-1"`));
    assert.deepStrictEqual(await (await save(2)).json(), { saved: false });
    assert.ok(!(await (await call('/saved', { headers: member })).text()).includes(`/s/${id}#section-2`));
    assert.strictEqual((await call('/saved')).headers.get('location'), '/signin?next=/saved');

    const live = await onHost(`${id}.localhost`, '/');
    assert.strictEqual(live.status, 200);
    assert.match(live.text, /<head><script>addEventListener\('message'/);
    assert.match(live.text, /home/);
    assert.match(live.headers['content-security-policy'], /form-action 'none'; frame-ancestors 'self' http:\/\/localhost:8799/);
    assert.strictEqual((await onHost(`${id}.localhost`, '/app.js?v=1')).text, 'console.log(1)');
    assert.strictEqual((await onHost(`${id}.localhost`, '/app.js?v=2')).status, 404);
    assert.strictEqual((await onHost(`${id}.localhost`, '/style.css')).text, 'export default 1');
    const sheet = await onHost(`${id}.localhost`, '/style.css', { 'sec-fetch-dest': 'style' });
    assert.strictEqual(sheet.text, 'body{color:red}');
    assert.strictEqual(sheet.headers['content-type'], 'text/css');
    assert.match((await onHost(`${id}.localhost`, '/about', { accept: 'text/html' })).text, /home/);
    assert.strictEqual((await onHost(`${id}.localhost`, '/missing.js')).status, 404);
    assert.strictEqual((await onHost(`${id}.localhost`, '/', {}, 'POST')).status, 405);
    assert.match(await (await call(`/s/${id}`)).text(), new RegExp(`data-live="http://${id}\\.localhost:8799/"`));

    assert.strictEqual((await call('/api/reports', { method: 'POST', body: new URLSearchParams({ id, reason: 'I own this' }) })).status, 200);
    assert.strictEqual((await call(`/s/${id}`)).status, 404);
    assert.strictEqual((await onHost(`${id}.localhost`, '/')).status, 404);
    assert.ok(!(await (await call('/discover?view=sections')).text()).includes(`/s/${id}#`));
    assert.ok(!(await (await call('/')).text()).includes(`/s/${id}`));
    const hiddenHome = await (await call('/admin', { headers: admin })).text();
    assert.match(hiddenHome, /Hidden after a report<b>1<\/b>/);
    assert.ok(hiddenHome.includes('agreed to the terms'));
    assert.strictEqual((await approve(base)).status, 303);
    assert.strictEqual((await call(`/s/${id}`)).status, 200);
    const adminHome = await (await call('/admin', { headers: admin })).text();
    assert.ok(adminHome.includes('I own this') && adminHome.includes('octo@example.com') && adminHome.includes('github,google'));
    assert.match(adminHome, /Members<b>1<\/b>/);
    const kinds = { action: 'kinds', 'kind-0': 'faq', 'kind-1': 'features', 'kind-2': 'pricing', 'kind-3': 'faq' };
    assert.strictEqual((await call(`/admin/shares/${id}`, { method: 'POST', headers: { ...admin, origin: base }, body: new URLSearchParams({ ...kinds, 'kind-1': 'nope' }) })).status, 400);
    assert.strictEqual((await call(`/admin/shares/${id}`, { method: 'POST', headers: { ...admin, origin: base }, body: new URLSearchParams(kinds) })).status, 303);
    assert.match(await (await call('/discover?view=sections&type=faq')).text(), new RegExp(`/s/${id}#section-0`));
    assert.match(await (await call('/privacy')).text(), /Delete|delete/);
    assert.strictEqual((await call('/account/delete', { method: 'POST', headers: { ...member, origin: 'https://evil.test' } })).status, 403);
    const again = await signInWith('github');
    await save(1, again);
    const gone = await call('/account/delete', { method: 'POST', headers: { ...again, origin: base } });
    assert.match(gone.headers.get('set-cookie'), /^__Host-roto_member=; .*Max-Age=0/);
    assert.strictEqual((await call(`/f/${id}/code.tar.gz`, { headers: again })).status, 303);
    assert.match(await (await call('/admin', { headers: admin })).text(), /Members<b>0<\/b>/);
    const third = await signInWith('google');
    const left = await call('/signout', { method: 'POST', headers: { ...third, origin: base } });
    assert.match(left.headers.get('set-cookie'), /^__Host-roto_member=; .*Max-Age=0/);
    assert.strictEqual((await call(`/f/${id}/code.tar.gz`, { headers: third })).status, 303);
    assert.match(await (await call('/terms')).text(), /rotoscoper skill means you agree/);
    assert.strictEqual((await call(`/admin/shares/${id}`, { method: 'POST', headers: { ...admin, origin: base }, body: new URLSearchParams({ action: 'block' }) })).status, 303);
    assert.strictEqual((await call(`/s/${id}`)).status, 404);
    const again2 = await call('/api/shares', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ manifest, files }) });
    assert.strictEqual(again2.status, 403);
    assert.match((await again2.json()).error, /owner of example\.com asked/);
    assert.match(await (await call('/admin', { headers: admin })).text(), /<b>example\.com<\/b>/);
    assert.strictEqual((await call('/admin/blocked/example.com', { method: 'POST', headers: { ...admin, origin: base } })).status, 303);
    assert.strictEqual((await call('/api/shares', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ manifest, files }) })).status, 201);
    const out = await call('/admin/logout', { method: 'POST', headers: { ...admin, origin: base } });
    assert.match(out.headers.get('set-cookie'), /Max-Age=0/);

    for (let i = 0; i < 9; i++) await signIn('nope');
    assert.strictEqual((await signIn('pw')).status, 429);
  } finally {
    await worker.stop();
    oauth.server.close();
    fs.rmSync(state, { recursive: true, force: true });
  }
});
