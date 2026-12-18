import { LIMITS, Refused, cleanManifest, cleanFiles, contentType, domainOf, parseRange, sameText } from './rules.js';
import { sitesPage, sectionsPage, sitePage, adminPage, loginPage, messagePage } from './pages.js';

const DAY = 24 * 3600 * 1000;
const PER_PAGE = 24;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const html = (body, status = 200, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', ...extra } });

async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const randomHex = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
const ipHash = (req, env) => sha256(`${req.headers.get('cf-connecting-ip') || 'local'}:${env.SALT || 'rotoscoper'}`);

const parse = (row) => row && { ...row, manifest: JSON.parse(row.manifest), files: JSON.parse(row.files) };

async function getShare(env, id) {
  if (!/^[a-z0-9]{12}$/.test(id)) return null;
  return parse(await env.DB.prepare('SELECT * FROM shares WHERE id = ?').bind(id).first());
}

async function bearer(req, env, id) {
  const share = await getShare(env, id);
  if (!share) throw new Refused(404, 'no such share');
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!token || !sameText(await sha256(token), share.token_hash)) throw new Refused(403, 'wrong upload token');
  if (share.status !== 'uploading') throw new Refused(409, `this share is already ${share.status}`);
  return share;
}

async function createShare(req, env) {
  const body = await req.json().catch(() => null);
  if (!body) throw new Refused(400, 'send JSON: { manifest, files }');
  const manifest = cleanManifest(body.manifest);
  const files = cleanFiles(manifest, body.files);
  const now = Date.now();
  const ip = await ipHash(req, env);
  const mine = await env.DB.prepare('SELECT COUNT(*) AS n FROM shares WHERE ip_hash = ? AND created_at > ?').bind(ip, now - DAY).first();
  if (mine.n >= LIMITS.perIpPerDay) throw new Refused(429, `at most ${LIMITS.perIpPerDay} shares a day from one place`);
  const all = await env.DB.prepare('SELECT COUNT(*) AS n FROM shares WHERE created_at > ?').bind(now - DAY).first();
  if (all.n >= LIMITS.perDay) throw new Refused(429, 'the gallery is taking no more shares today: try tomorrow');
  const id = randomHex(6);
  const token = randomHex(24);
  await env.DB.prepare('INSERT INTO shares (id, status, created_at, ip_hash, token_hash, domain, manifest, files) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, 'uploading', now, ip, await sha256(token), domainOf(manifest.original), JSON.stringify(manifest), JSON.stringify(files)).run();
  return json({ id, token }, 201);
}

async function putFile(req, env, id, name) {
  const share = await bearer(req, env, id);
  const file = share.files.find((f) => f.name === name);
  if (!file) throw new Refused(404, `${name} is not in this share`);
  if (!req.headers.has('content-length')) throw new Refused(411, 'send the file with its Content-Length');
  const length = Number(req.headers.get('content-length'));
  if (length !== file.size) throw new Refused(400, `${name} must be ${file.size} bytes, as declared`);
  const stored = await env.FILES.put(`shares/${id}/${name}`, req.body, { httpMetadata: { contentType: contentType(name) } });
  if (stored.size !== file.size) {
    await env.FILES.delete(`shares/${id}/${name}`);
    throw new Refused(400, `${name} arrived with ${stored.size} bytes, not ${file.size}`);
  }
  return json({ ok: true });
}

async function finish(req, env, id) {
  const share = await bearer(req, env, id);
  const listed = await env.FILES.list({ prefix: `shares/${id}/` });
  const have = new Map(listed.objects.map((o) => [o.key.slice(`shares/${id}/`.length), o.size]));
  const missing = share.files.filter((f) => have.get(f.name) !== f.size).map((f) => f.name);
  if (missing.length) throw new Refused(400, `still missing: ${missing.join(', ')}`);
  await env.DB.prepare("UPDATE shares SET status = 'pending' WHERE id = ?").bind(id).run();
  return json({ id, status: 'pending' });
}

async function serveFile(req, env, share, name) {
  if (!share || !share.files.some((f) => f.name === name)) return new Response('not found', { status: 404 });
  const key = `shares/${share.id}/${name}`;
  const head = await env.FILES.head(key);
  if (!head) return new Response('not found', { status: 404 });
  const headers = new Headers();
  head.writeHttpMetadata(headers);
  headers.set('etag', head.httpEtag);
  headers.set('accept-ranges', 'bytes');
  headers.set('cache-control', share.status === 'approved' ? 'public, max-age=86400' : 'private, no-store');
  headers.set('x-content-type-options', 'nosniff');
  if (name === 'code.tar.gz') headers.set('content-disposition', `attachment; filename="${share.domain.replace(/[^a-z0-9.-]/gi, '_')}-rotoscoper.tar.gz"`);
  if (req.headers.get('if-none-match') === head.httpEtag) return new Response(null, { status: 304, headers });
  const range = parseRange(req.headers.get('range'), head.size);
  if (range && range.unsatisfiable) {
    headers.set('content-range', `bytes */${head.size}`);
    return new Response(null, { status: 416, headers });
  }
  const obj = await env.FILES.get(key, range ? { range: { offset: range.offset, length: range.length } } : {});
  if (!obj) return new Response('not found', { status: 404 });
  if (range) {
    headers.set('content-range', `bytes ${range.offset}-${range.end}/${head.size}`);
    headers.set('content-length', String(range.length));
    return new Response(req.method === 'HEAD' ? null : obj.body, { status: 206, headers });
  }
  headers.set('content-length', String(head.size));
  return new Response(req.method === 'HEAD' ? null : obj.body, { headers });
}

async function listApproved(env, page) {
  const { results } = await env.DB.prepare("SELECT * FROM shares WHERE status = 'approved' ORDER BY reviewed_at DESC LIMIT ? OFFSET ?")
    .bind(PER_PAGE + 1, (page - 1) * PER_PAGE).all();
  return { shares: results.slice(0, PER_PAGE).map(parse), next: results.length > PER_PAGE ? page + 1 : null };
}

async function report(req, env) {
  const form = await req.formData();
  const id = String(form.get('id') || '');
  const reason = String(form.get('reason') || '').trim().slice(0, 2000);
  const share = await getShare(env, id);
  if (!share || !reason) return html(messagePage('Not sent', 'The report needs a page and a reason.'), 400);
  const ip = await ipHash(req, env);
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE ip_hash = ? AND created_at > ?').bind(ip, Date.now() - DAY).first();
  if (recent.n >= 20) return html(messagePage('Not sent', 'Too many reports from here today.'), 429);
  await env.DB.prepare('INSERT INTO reports (share_id, reason, created_at, ip_hash) VALUES (?, ?, ?, ?)').bind(id, reason, Date.now(), ip).run();
  return html(messagePage('Thank you', 'The report was sent. A page reported as someone else’s is taken down once it is checked.'));
}

const SESSION_DAYS = 30;
const COOKIE = 'roto_review';

async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const cookieOf = (req, name) => (req.headers.get('cookie') || '').split(/;\s*/).map((c) => c.split('=')).find(([k]) => k === name)?.[1] || '';

async function signedIn(req, env) {
  const [exp, mac] = cookieOf(req, COOKIE).split('.');
  if (!exp || !mac || !(Number(exp) > Date.now())) return false;
  return sameText(mac, await sign(env.ADMIN_PASSWORD, `review:${exp}`));
}

async function session(env, url) {
  const exp = Date.now() + SESSION_DAYS * DAY;
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${exp}.${await sign(env.ADMIN_PASSWORD, `review:${exp}`)}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

const redirect = (to, cookie = null) => new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store', ...(cookie ? { 'set-cookie': cookie } : {}) } });

async function login(req, env, url) {
  const ip = await ipHash(req, env);
  const hour = Date.now() - 3600 * 1000;
  const failed = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_failures WHERE ip_hash = ? AND at > ?').bind(ip, hour).first();
  if (failed.n >= 10) return html(loginPage({ error: 'Too many wrong passwords. Try again in an hour.' }), 429, { 'cache-control': 'no-store' });
  const password = String((await req.formData()).get('password') || '');
  if (!password || !sameText(password, env.ADMIN_PASSWORD)) {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO login_failures (ip_hash, at) VALUES (?, ?)').bind(ip, Date.now()),
      env.DB.prepare('DELETE FROM login_failures WHERE at < ?').bind(hour),
    ]);
    return html(loginPage({ error: 'That password is not right.' }), 401, { 'cache-control': 'no-store' });
  }
  return redirect('/admin', await session(env, url));
}

async function removeShare(env, id) {
  const listed = await env.FILES.list({ prefix: `shares/${id}/` });
  if (listed.objects.length) await env.FILES.delete(listed.objects.map((o) => o.key));
  await env.DB.prepare('DELETE FROM shares WHERE id = ?').bind(id).run();
}

async function adminRoute(req, env, url, parts) {
  if (!env.ADMIN_PASSWORD) return new Response('not found', { status: 404 });
  if (req.method === 'POST' && req.headers.get('origin') !== url.origin) return new Response('wrong origin', { status: 403 });
  const [, , kind, id, name] = parts;
  if (kind === 'login') {
    if (req.method === 'POST') return login(req, env, url);
    return (await signedIn(req, env)) ? redirect('/admin') : html(loginPage({}), 200, { 'cache-control': 'no-store' });
  }
  if (kind === 'logout' && req.method === 'POST') return redirect('/admin/login', `${COOKIE}=; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=0`);
  if (!(await signedIn(req, env))) return req.method === 'GET' && kind !== 'f' ? redirect('/admin/login') : new Response('sign in first', { status: 401 });
  if (req.method === 'GET' && !kind) {
    const q = (sql, ...a) => env.DB.prepare(sql).bind(...a).all().then((r) => r.results);
    return html(adminPage({
      pending: (await q("SELECT * FROM shares WHERE status = 'pending' ORDER BY created_at")).map(parse),
      reports: await q('SELECT * FROM reports WHERE done = 0 ORDER BY created_at'),
      approved: (await q("SELECT * FROM shares WHERE status = 'approved' ORDER BY reviewed_at DESC LIMIT 50")).map(parse),
    }), 200, { 'cache-control': 'no-store' });
  }
  if (req.method === 'GET' && kind === 's') {
    const share = await getShare(env, id);
    return share ? html(sitePage(share, { files: `/admin/f/${id}`, admin: true }), 200, { 'cache-control': 'no-store' }) : new Response('not found', { status: 404 });
  }
  if (req.method === 'GET' && kind === 'f') return serveFile(req, env, await getShare(env, id), name);
  if (req.method === 'POST' && kind === 'shares') {
    const form = await req.formData();
    const action = String(form.get('action') || '');
    const back = String(form.get('back') || '');
    const to = /^\/admin(\/s\/[a-z0-9]{12})?$/.test(back) ? back : `/admin/s/${id}`;
    const share = await getShare(env, id);
    if (!share) return new Response('not found', { status: 404 });
    if (action === 'delete') {
      await removeShare(env, id);
      return redirect('/admin');
    }
    const status = { approve: 'approved', reject: 'rejected' }[action];
    if (!status) return new Response('unknown action', { status: 400 });
    await env.DB.prepare('UPDATE shares SET status = ?, reviewed_at = ? WHERE id = ?').bind(status, Date.now(), id).run();
    return redirect(to);
  }
  if (req.method === 'POST' && kind === 'reports') {
    await env.DB.prepare('UPDATE reports SET done = 1 WHERE id = ?').bind(Number(id)).run();
    return redirect('/admin');
  }
  return new Response('not found', { status: 404 });
}

async function route(req, env) {
  const url = new URL(req.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const page = Math.max(1, Math.min(1000, parseInt(url.searchParams.get('page') || '1', 10) || 1));
  if (parts[0] === 'admin') return adminRoute(req, env, url, ['', ...parts]);
  if (parts[0] === 'api') {
    if (req.method === 'POST' && parts[1] === 'shares' && parts.length === 2) return createShare(req, env);
    if (req.method === 'PUT' && parts[1] === 'shares' && parts[3] === 'files' && parts.length === 5) return putFile(req, env, parts[2], parts[4]);
    if (req.method === 'POST' && parts[1] === 'shares' && parts[3] === 'finish') return finish(req, env, parts[2]);
    if (req.method === 'POST' && parts[1] === 'reports') return report(req, env);
    return json({ error: 'not found' }, 404);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('method not allowed', { status: 405 });
  if (parts.length === 0) {
    const { shares, next } = await listApproved(env, page);
    return html(sitesPage(shares, { next }));
  }
  if (parts[0] === 'sections' && parts.length === 1) {
    const { shares, next } = await listApproved(env, page);
    const items = shares.flatMap((share) => share.manifest.sections.map((section, i) => ({ share, section, i })));
    return html(sectionsPage(items, { next }));
  }
  if (parts[0] === 's' && parts.length === 2) {
    const share = await getShare(env, parts[1]);
    if (!share || share.status !== 'approved') return html(messagePage('Not here', 'This page is not public, or it was taken down.'), 404);
    return html(sitePage(share, { files: `/f/${share.id}` }));
  }
  if (parts[0] === 'f' && parts.length === 3) {
    const share = await getShare(env, parts[1]);
    return serveFile(req, env, share && share.status === 'approved' ? share : null, parts[2]);
  }
  return html(messagePage('Not here', 'There is no page at this address.'), 404);
}

async function cleanup(env) {
  const stale = await env.DB.prepare("SELECT id FROM shares WHERE (status = 'uploading' AND created_at < ?) OR (status = 'rejected' AND reviewed_at < ?)")
    .bind(Date.now() - DAY, Date.now() - 14 * DAY).all();
  for (const { id } of stale.results) await removeShare(env, id);
}

export default {
  async fetch(req, env) {
    try {
      return await route(req, env);
    } catch (e) {
      if (e instanceof Refused) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'the gallery failed: try again later' }, 500);
    }
  },
  async scheduled(_event, env) {
    await cleanup(env);
  },
};
