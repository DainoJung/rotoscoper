import { KINDS, LIMITS, kindFor, Refused, cleanManifest, cleanFiles, contentType, cookieOf, domainOf, keyOf, parseRange, randomHex, safeNext, sameText, sandboxLabel, sandboxUrl, sha256, underSandbox } from './rules.js';
import { allowCode, deleteMember, finishSignIn, memberOf, readyProviders, savedOf, signOut, startSignIn, toggleSave } from './members.js';
import { sitesPage, sectionsPage, sitePage, adminPage, loginPage, messagePage, signinPage, savedPage, privacyPage, termsPage } from './pages.js';

const DAY = 24 * 3600 * 1000;
const PER_PAGE = 24;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const html = (body, status = 200, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', 'cache-control': 'private, no-cache', ...extra } });
const ipHash = (req, env) => sha256(`${req.headers.get('cf-connecting-ip') || 'local'}:${env.SALT || 'rotoscoper'}`);

const parse = (row) => row && { ...row, manifest: JSON.parse(row.manifest), files: JSON.parse(row.files) };

async function getShare(env, id) {
  if (!/^[a-z0-9]{12}$/.test(id)) return null;
  return parse(await env.DB.prepare('SELECT id, status, created_at, reviewed_at, ip_hash, token_hash, domain, manifest, files FROM shares WHERE id = ?').bind(id).first());
}

async function siteOf(env, id) {
  const row = await env.DB.prepare('SELECT site FROM shares WHERE id = ?').bind(id).first();
  return row ? JSON.parse(row.site) : [];
}

async function listAll(env, prefix) {
  const out = [];
  let cursor;
  do {
    const page = await env.FILES.list({ prefix, cursor });
    out.push(...page.objects);
    cursor = page.truncated ? page.cursor : null;
  } while (cursor);
  return out;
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
  const { manifest, site } = cleanManifest(body.manifest);
  const files = cleanFiles(manifest, site, body.files);
  const now = Date.now();
  if (await env.DB.prepare('SELECT 1 FROM blocked_domains WHERE domain = ?').bind(domainOf(manifest.original)).first()) {
    throw new Refused(403, `the owner of ${domainOf(manifest.original)} asked for it to stay out of the gallery`);
  }
  const ip = await ipHash(req, env);
  const mine = await env.DB.prepare('SELECT COUNT(*) AS n FROM shares WHERE ip_hash = ? AND created_at > ?').bind(ip, now - DAY).first();
  if (mine.n >= LIMITS.perIpPerDay) throw new Refused(429, `at most ${LIMITS.perIpPerDay} shares a day from one place`);
  const all = await env.DB.prepare('SELECT COUNT(*) AS n FROM shares WHERE created_at > ?').bind(now - DAY).first();
  if (all.n >= LIMITS.perDay) throw new Refused(429, 'the gallery is taking no more shares today: try tomorrow');
  const id = randomHex(6);
  const token = randomHex(24);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO shares (id, status, created_at, ip_hash, token_hash, domain, manifest, files, site, terms_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, 'uploading', now, ip, await sha256(token), domainOf(manifest.original), JSON.stringify(manifest), JSON.stringify(files.filter((f) => !f.name.startsWith('site/'))), JSON.stringify(site), manifest.terms ? now : null),
    ...manifest.sections.map((section, i) => env.DB.prepare('INSERT INTO sections (share_id, i, kind) VALUES (?, ?, ?)').bind(id, i, kindFor(section, i))),
  ]);
  return json({ id, token }, 201);
}

async function putFile(req, env, id, name) {
  const share = await bearer(req, env, id);
  const site = name.startsWith('site/') ? await siteOf(env, id) : [];
  const file = name.startsWith('site/') ? site.map((f) => ({ name: `site/${f.key}`, size: f.size })).find((f) => f.name === name) : share.files.find((f) => f.name === name);
  if (!file) throw new Refused(404, `${name} is not in this share`);
  if (!req.headers.has('content-length')) throw new Refused(411, 'send the file with its Content-Length');
  const length = Number(req.headers.get('content-length'));
  if (length !== file.size) throw new Refused(400, `${name} must be ${file.size} bytes, as declared`);
  const stored = await env.FILES.put(`shares/${id}/${name}`, req.body, { httpMetadata: { contentType: contentType(name, site) } });
  if (stored.size !== file.size) {
    await env.FILES.delete(`shares/${id}/${name}`);
    throw new Refused(400, `${name} arrived with ${stored.size} bytes, not ${file.size}`);
  }
  return json({ ok: true });
}

async function finish(req, env, id) {
  const share = await bearer(req, env, id);
  const have = new Map((await listAll(env, `shares/${id}/`)).map((o) => [o.key.slice(`shares/${id}/`.length), o.size]));
  const want = [...share.files, ...(await siteOf(env, id)).map((f) => ({ name: `site/${f.key}`, size: f.size }))];
  const missing = want.filter((f) => have.get(f.name) !== f.size).map((f) => f.name);
  if (missing.length) throw new Refused(400, `still missing ${missing.length} files: ${missing.slice(0, 10).join(', ')}`);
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
  headers.set('cache-control', share.status === 'approved' && !CODE_FILES.has(name) ? 'public, max-age=86400' : 'private, no-store');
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

const CODE_FILES = new Set(['code.tar.gz', 'code.json']);

async function kindsOf(env, share) {
  const { results } = await env.DB.prepare('SELECT i, kind FROM sections WHERE share_id = ?').bind(share.id).all();
  const known = new Map(results.map((r) => [r.i, r.kind]));
  return share.manifest.sections.map((s, i) => known.get(i) || kindFor(s, i));
}

async function listSections(env, page, kind) {
  const { results } = await env.DB.prepare(`SELECT x.i, x.kind, s.* FROM sections x JOIN shares s ON s.id = x.share_id WHERE s.status = 'approved' ${kind ? 'AND x.kind = ?' : ''} ORDER BY s.reviewed_at DESC, x.i LIMIT ? OFFSET ?`)
    .bind(...(kind ? [kind] : []), PER_PAGE * 2 + 1, (page - 1) * PER_PAGE * 2).all();
  const items = results.slice(0, PER_PAGE * 2).map((r) => {
    const share = parse(r);
    return { share, section: share.manifest.sections[r.i], i: r.i, kind: r.kind };
  }).filter((x) => x.section);
  const counts = await env.DB.prepare("SELECT x.kind, COUNT(*) AS n FROM sections x JOIN shares s ON s.id = x.share_id WHERE s.status = 'approved' GROUP BY x.kind").all();
  return { items, next: results.length > PER_PAGE * 2 ? page + 1 : null, counts: Object.fromEntries(counts.results.map((c) => [c.kind, c.n])) };
}

async function listSaved(env, member) {
  const { results } = await env.DB.prepare("SELECT v.section, v.at, x.kind, s.* FROM saves v JOIN shares s ON s.id = v.share_id LEFT JOIN sections x ON x.share_id = v.share_id AND x.i = v.section WHERE v.user_id = ? AND s.status = 'approved' ORDER BY v.at DESC LIMIT 500")
    .bind(member.id).all();
  return results.map((r) => {
    const share = parse(r);
    return { share, i: r.section, section: r.section >= 0 ? share.manifest.sections[r.section] : null, kind: r.kind || (r.section >= 0 && share.manifest.sections[r.section] ? kindFor(share.manifest.sections[r.section], r.section) : null) };
  }).filter((x) => x.i < 0 || x.section);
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
  await env.DB.batch([
    env.DB.prepare('INSERT INTO reports (share_id, reason, created_at, ip_hash) VALUES (?, ?, ?, ?)').bind(id, reason, Date.now(), ip),
    env.DB.prepare("UPDATE shares SET status = 'reported' WHERE id = ? AND status = 'approved'").bind(id),
  ]);
  return html(messagePage('Thank you', 'The report was sent, and the page is hidden until it is checked.'));
}

const SESSION_DAYS = 30;
const COOKIE = '__Host-roto_review';

async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function signedIn(req, env) {
  const [exp, mac] = cookieOf(req, COOKIE).split('.');
  if (!exp || !mac || !(Number(exp) > Date.now())) return false;
  return sameText(mac, await sign(env.ADMIN_PASSWORD, `review:${exp}`));
}

async function session(env, url) {
  const exp = Date.now() + SESSION_DAYS * DAY;
  return `${COOKIE}=${exp}.${await sign(env.ADMIN_PASSWORD, `review:${exp}`)}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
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

const previewSig = async (env, id) => (await sign(env.ADMIN_PASSWORD || '', `preview:${id}`)).slice(0, 16);

async function liveUrl(env, share) {
  if (!env.SANDBOX || !share.manifest.entry) return null;
  const label = share.status === 'approved' ? share.id : `p-${share.id}-${await previewSig(env, share.id)}`;
  return sandboxUrl(env.SANDBOX, label, share.manifest.entry);
}

const bridge = (gallery) => `<script>addEventListener('message',function(e){
if(e.origin!==${JSON.stringify(gallery)})return;var s=e.data&&e.data.rotoSection;if(!s||typeof s.y!=='number'||typeof s.h!=='number')return;
var top=s.y,end=s.y+s.h,own=null;
var at=function(y){scrollTo({top:y,behavior:'instant'})};
var hold=function(){var max=Math.max(top,end-innerHeight),y=scrollY;if(y<top||y>max)at(Math.min(Math.max(y,top),max))};
var find=function(){var hit=null;document.querySelectorAll('body *').forEach(function(el){var r=el.getBoundingClientRect();if(!hit&&Math.abs(r.top+scrollY-top)<4&&Math.abs(r.height-s.h)<4)hit=el});return hit};
var hide=function(){if(!own||!own.isConnected)own=find();document.querySelectorAll('body *').forEach(function(el){var p=getComputedStyle(el).position;if(p!=='fixed'&&p!=='sticky')return;if(own&&(own.contains(el)||el.contains(own)))return;if(el.getBoundingClientRect().height>innerHeight*0.6)return;if(el.style.getPropertyPriority('visibility')!=='important')el.style.setProperty('visibility','hidden','important')})};
var settle=function(){at(top);hide();parent.postMessage({rotoAt:scrollY},e.origin)};
addEventListener('scroll',hold,{passive:true});
addEventListener('wheel',function(w){var max=Math.max(top,end-innerHeight),y=scrollY+w.deltaY;if(y>=top-1&&y<=max+1)return;w.preventDefault();w.stopImmediatePropagation();at(Math.min(Math.max(y,top),max));parent.postMessage({rotoWheel:w.deltaY},e.origin)},{passive:false,capture:true});
var queued=false,watch=new MutationObserver(function(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;hide()})});watch.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});setTimeout(function(){watch.disconnect()},20000);
settle();setTimeout(settle,250);setTimeout(settle,900);setTimeout(settle,2500)});</script>`;

async function sandbox(req, env, label, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('This preview has no server.', { status: 405 });
  const share = await getShare(env, label.id);
  const open = share && (share.status === 'approved' || (label.sig && env.ADMIN_PASSWORD && share.status !== 'uploading' && sameText(label.sig, await previewSig(env, label.id))));
  if (!open) return new Response('not found', { status: 404 });
  const find = (p) => keyOf(p).then((k) => env.FILES.get(`shares/${label.id}/site/${k}`));
  const asked = url.pathname + url.search;
  let obj = req.headers.get('sec-fetch-dest') === 'style' ? await find(`${asked} style`) : null;
  if (!obj) obj = await find(asked);
  if (!obj && url.search) obj = await find(url.pathname);
  if (!obj && (req.headers.get('accept') || '').includes('text/html')) obj = await find(share.manifest.entry);
  if (!obj) return new Response('not found', { status: 404 });
  const type = (obj.httpMetadata && obj.httpMetadata.contentType) || 'application/octet-stream';
  const headers = {
    'content-type': type,
    'content-security-policy': `form-action 'none'; frame-ancestors 'self' ${env.GALLERY_ORIGIN || ''}`.trim(),
    'x-robots-tag': 'noindex',
    'referrer-policy': 'no-referrer',
    'cache-control': share.status === 'approved' ? 'public, max-age=3600' : 'private, no-store',
  };
  if (type.startsWith('text/html')) {
    const page = await obj.text();
    const script = bridge(env.GALLERY_ORIGIN || '');
    const out = /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, (m) => m + script) : script + page;
    return new Response(req.method === 'HEAD' ? null : out, { headers: { ...headers, 'content-type': type.includes('charset') ? type : `${type}; charset=utf-8` } });
  }
  return new Response(req.method === 'HEAD' ? null : obj.body, { headers });
}

async function removeShare(env, id) {
  const keys = (await listAll(env, `shares/${id}/`)).map((o) => o.key);
  for (let i = 0; i < keys.length; i += 1000) await env.FILES.delete(keys.slice(i, i + 1000));
  await env.DB.batch(['shares WHERE id', 'sections WHERE share_id', 'saves WHERE share_id', 'downloads WHERE share_id'].map((t) => env.DB.prepare(`DELETE FROM ${t} = ?`).bind(id)));
}

async function adminRoute(req, env, url, parts) {
  if (!env.ADMIN_PASSWORD) return new Response('not found', { status: 404 });
  if (req.method === 'POST' && req.headers.get('origin') !== url.origin) return new Response('wrong origin', { status: 403 });
  const [, , kind, id, name] = parts;
  if (kind === 'login') {
    if (req.method === 'POST') return login(req, env, url);
    return (await signedIn(req, env)) ? redirect('/admin') : html(loginPage({}), 200, { 'cache-control': 'no-store' });
  }
  if (kind === 'logout' && req.method === 'POST') return redirect('/admin/login', `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`);
  if (!(await signedIn(req, env))) return req.method === 'GET' && kind !== 'f' ? redirect('/admin/login') : new Response('sign in first', { status: 401 });
  if (req.method === 'GET' && !kind) {
    const q = (sql, ...a) => env.DB.prepare(sql).bind(...a).all().then((r) => r.results);
    return html(adminPage({
      pending: (await q("SELECT * FROM shares WHERE status = 'pending' ORDER BY created_at")).map(parse),
      reports: await q('SELECT * FROM reports WHERE done = 0 ORDER BY created_at'),
      approved: (await q("SELECT * FROM shares WHERE status = 'approved' ORDER BY reviewed_at DESC LIMIT 50")).map(parse),
      reported: (await q("SELECT * FROM shares WHERE status = 'reported' ORDER BY reviewed_at DESC")).map(parse),
      blocked: await q('SELECT domain, at FROM blocked_domains ORDER BY at DESC'),
      members: { count: (await q('SELECT COUNT(*) AS n FROM users'))[0].n, recent: await q('SELECT u.email, u.name, u.created_at, (SELECT GROUP_CONCAT(provider) FROM identities i WHERE i.user_id = u.id) AS providers FROM users u ORDER BY u.created_at DESC LIMIT 20') },
    }), 200, { 'cache-control': 'no-store' });
  }
  if (req.method === 'GET' && kind === 's') {
    const share = await getShare(env, id);
    return share ? html(sitePage(share, { files: `/admin/f/${id}`, admin: true, live: await liveUrl(env, share), kinds: await kindsOf(env, share) }), 200, { 'cache-control': 'no-store' }) : new Response('not found', { status: 404 });
  }
  if (req.method === 'GET' && kind === 'f') return serveFile(req, env, await getShare(env, id), name);
  if (req.method === 'POST' && kind === 'shares') {
    const form = await req.formData();
    const action = String(form.get('action') || '');
    const back = String(form.get('back') || '');
    const to = /^\/admin(\/s\/[a-z0-9]{12})?$/.test(back) ? back : `/admin/s/${id}`;
    const share = await getShare(env, id);
    if (!share) return new Response('not found', { status: 404 });
    if (action === 'delete' || action === 'block') {
      await removeShare(env, id);
      if (action === 'block') await env.DB.prepare('INSERT OR IGNORE INTO blocked_domains (domain, at) VALUES (?, ?)').bind(share.domain, Date.now()).run();
      return redirect('/admin');
    }
    if (action === 'kinds') {
      const known = new Set(KINDS.map(([k]) => k));
      const kinds = share.manifest.sections.map((s, i) => String(form.get(`kind-${i}`) || ''));
      if (kinds.some((k) => !known.has(k))) return new Response('unknown section type', { status: 400 });
      await env.DB.batch(kinds.map((k, i) => env.DB.prepare('INSERT INTO sections (share_id, i, kind) VALUES (?, ?, ?) ON CONFLICT (share_id, i) DO UPDATE SET kind = excluded.kind').bind(id, i, k)));
      return redirect(`/admin/s/${id}#sections`);
    }
    const status = { approve: 'approved', reject: 'rejected' }[action];
    if (!status) return new Response('unknown action', { status: 400 });
    await env.DB.batch([
      env.DB.prepare('UPDATE shares SET status = ?, reviewed_at = ? WHERE id = ?').bind(status, Date.now(), id),
      ...share.manifest.sections.map((section, i) => env.DB.prepare('INSERT OR IGNORE INTO sections (share_id, i, kind) VALUES (?, ?, ?)').bind(id, i, kindFor(section, i))),
    ]);
    return redirect(to);
  }
  if (req.method === 'POST' && kind === 'blocked') {
    await env.DB.prepare('DELETE FROM blocked_domains WHERE domain = ?').bind(decodeURIComponent(id || '')).run();
    return redirect('/admin#blocked');
  }
  if (req.method === 'POST' && kind === 'reports') {
    await env.DB.prepare('UPDATE reports SET done = 1 WHERE id = ?').bind(Number(id)).run();
    return redirect('/admin');
  }
  return new Response('not found', { status: 404 });
}

async function route(req, env) {
  const url = new URL(req.url);
  const label = sandboxLabel(url.hostname, env.SANDBOX);
  if (label) return sandbox(req, env, label, url);
  const elsewhere = underSandbox(url.hostname, env.SANDBOX) || url.hostname.endsWith('.workers.dev');
  if (elsewhere && !url.pathname.startsWith('/api/') && url.hostname !== new URL(env.GALLERY_ORIGIN || url.origin).hostname) {
    return env.GALLERY_ORIGIN ? Response.redirect(`${env.GALLERY_ORIGIN}${url.pathname}${url.search}`, 308) : new Response('not found', { status: 404 });
  }
  const parts = url.pathname.split('/').filter(Boolean);
  const page = Math.max(1, Math.min(1000, parseInt(url.searchParams.get('page') || '1', 10) || 1));
  if (parts[0] === 'admin') return adminRoute(req, env, url, ['', ...parts]);
  const sameOrigin = req.headers.get('origin') === url.origin;
  if (parts[0] === 'auth' && parts.length === 2 && req.method === 'GET') return (await startSignIn(env, url, parts[1])) || html(messagePage('Not here', 'There is no such way to sign in.'), 404);
  if (parts[0] === 'auth' && parts.length === 3 && parts[2] === 'callback' && req.method === 'GET') return (await finishSignIn(req, env, url, parts[1])) || html(messagePage('Not here', 'There is no such way to sign in.'), 404);
  if (parts[0] === 'signout' && req.method === 'POST') return sameOrigin ? signOut(req, env) : new Response('wrong origin', { status: 403 });
  if (parts[0] === 'account' && parts[1] === 'delete' && req.method === 'POST') {
    if (!sameOrigin) return new Response('wrong origin', { status: 403 });
    const member = await memberOf(req, env);
    return member ? deleteMember(req, env, member) : redirect('/');
  }
  if (parts[0] === 'api') {
    if (req.method === 'POST' && parts[1] === 'saves' && parts.length === 2) {
      if (!sameOrigin) return json({ error: 'wrong origin' }, 403);
      const member = await memberOf(req, env);
      if (!member) return json({ error: 'sign in first' }, 401);
      const body = await req.json().catch(() => ({}));
      const share = await getShare(env, String(body.share || ''));
      if (!share || share.status !== 'approved') return json({ error: 'no such share' }, 404);
      return json({ saved: await toggleSave(env, member, share, body.section) });
    }
    if (req.method === 'POST' && parts[1] === 'shares' && parts.length === 2) return createShare(req, env);
    if (req.method === 'PUT' && parts[1] === 'shares' && parts[3] === 'files' && (parts.length === 5 || (parts.length === 6 && parts[4] === 'site'))) return putFile(req, env, parts[2], parts.slice(4).join('/'));
    if (req.method === 'POST' && parts[1] === 'shares' && parts[3] === 'finish') return finish(req, env, parts[2]);
    if (req.method === 'POST' && parts[1] === 'reports') return report(req, env);
    return json({ error: 'not found' }, 404);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('method not allowed', { status: 405 });
  const member = parts[0] === 'f' && !CODE_FILES.has(parts[2]) ? null : await memberOf(req, env);
  if (parts.length === 0) {
    const { shares, next } = await listApproved(env, page);
    return html(sitesPage(shares, { next, member, saved: await savedOf(env, member, shares.map((s) => s.id)) }));
  }
  if (parts[0] === 'sections' && parts.length === 1) {
    const kind = KINDS.some(([k]) => k === url.searchParams.get('type')) ? url.searchParams.get('type') : '';
    const { items, next, counts } = await listSections(env, page, kind);
    return html(sectionsPage(items, { next, kind, counts, member, saved: await savedOf(env, member, [...new Set(items.map((x) => x.share.id))]) }));
  }
  if (parts[0] === 'signin' && parts.length === 1) {
    const next = safeNext(url.searchParams.get('next'));
    if (member) return redirect(next);
    return html(signinPage({ providers: readyProviders(env), next, failed: url.searchParams.has('failed') }), 200, { 'cache-control': 'no-store' });
  }
  if (parts[0] === 'privacy' && parts.length === 1) return html(privacyPage({ member }));
  if (parts[0] === 'terms' && parts.length === 1) return html(termsPage({ member }));
  if (parts[0] === 'saved' && parts.length === 1) {
    if (!member) return redirect('/signin?next=/saved');
    const items = await listSaved(env, member);
    return html(savedPage(items, { member }), 200, { 'cache-control': 'no-store' });
  }
  if (parts[0] === 's' && parts.length === 2) {
    const share = await getShare(env, parts[1]);
    if (!share || share.status !== 'approved') return html(messagePage('Not here', 'This page is not public, or it was taken down.', { member }), 404);
    return html(sitePage(share, { files: `/f/${share.id}`, live: await liveUrl(env, share), kinds: await kindsOf(env, share), member, saved: await savedOf(env, member, [share.id]) }));
  }
  if (parts[0] === 'f' && parts.length === 3) {
    const share = await getShare(env, parts[1]);
    const shown = share && share.status === 'approved' ? share : null;
    if (shown && CODE_FILES.has(parts[2])) {
      if (!member) return parts[2] === 'code.tar.gz' ? redirect(`/signin?next=/s/${share.id}`) : json({ error: 'sign in to read the code' }, 401);
      if (!(await allowCode(env, member, share.id))) return json({ error: 'that is the most code one account can take in a day: come back tomorrow' }, 429);
    }
    return serveFile(req, env, shown, parts[2]);
  }
  return html(messagePage('Not here', 'There is no page at this address.', { member }), 404);
}

async function cleanup(env) {
  const stale = await env.DB.prepare("SELECT id FROM shares WHERE (status = 'uploading' AND created_at < ?) OR (status = 'rejected' AND reviewed_at < ?)")
    .bind(Date.now() - DAY, Date.now() - 14 * DAY).all();
  for (const { id } of stale.results) await removeShare(env, id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
    env.DB.prepare('DELETE FROM downloads WHERE at < ?').bind(Date.now() - 2 * DAY),
  ]);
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
