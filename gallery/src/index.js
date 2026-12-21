import { CATEGORIES, CATEGORY_NAMES, KINDS, namesOf, KIND_NAMES, LIMITS, categoriesMatching, categoryFor, discoverHref, discoverQuery, kindFor, kindsMatching, Refused, cleanManifest, cleanFiles, contentType, cookieOf, domainOf, keyOf, parseRange, randomHex, safeNext, sameText, sandboxLabel, sandboxUrl, sha256, underSandbox } from './rules.js';
import { GOOGLE_MAIL, at, deleteMember, emailOf, finishSignIn, memberOf, readyProviders, savedOf, signOut, startSignIn, toggleSave } from './members.js';
import { oauthRoute, isOAuthPath } from './mcp.js';
import { creditsOf, openOf, owns, takeCode } from './credits.js';
import { billingOf, billingOn, cancelFor, checkout, portal, webhook } from './billing.js';
import { setBrandfetch, homePage, pricingPage, mcpPage, billingPage, discoverPage, sitePage, adminPage, loginPage, messagePage, signinPage, savedPage, privacyPage, termsPage } from './pages.js';

const DAY = 24 * 3600 * 1000;
const PER_PAGE = 24;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const html = (body, status = 200, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', 'cache-control': 'private, no-cache', ...extra } });
const ipHash = (req, env) => sha256(`${req.headers.get('cf-connecting-ip') || 'local'}:${env.SALT || 'rotoscoper'}`);

const parse = (row) => row && { ...row, manifest: JSON.parse(row.manifest), files: JSON.parse(row.files) };

async function getShare(env, id) {
  if (!/^[a-z0-9]{12}$/.test(id)) return null;
  return parse(await env.DB.prepare('SELECT id, status, created_at, reviewed_at, ip_hash, token_hash, domain, manifest, files, category FROM shares WHERE id = ?').bind(id).first());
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
    env.DB.prepare('INSERT INTO shares (id, status, created_at, ip_hash, token_hash, domain, manifest, files, site, terms_at, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, 'uploading', now, ip, await sha256(token), domainOf(manifest.original), JSON.stringify(manifest), JSON.stringify(files.filter((f) => !f.name.startsWith('site/'))), JSON.stringify(site), manifest.terms ? now : null, categoryFor(manifest, domainOf(manifest.original))),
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


// Shares from a rotoscoper before 0.6.5 carry no name or icon: the gallery reads them once from the original's <head>.
const ICON_TYPES = /^image\/(png|x-icon|vnd\.microsoft\.icon|jpeg|webp|gif)$/;
const attrsOf = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((m) => [m[1].toLowerCase(), m[2] ?? m[3] ?? m[4]]));
const unentity = (v) => v.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

export function brandOfPage(html, base, domain) {
  const head = html.slice(0, (html.search(/<\/head>/i) + 1 || html.length) + 7);
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrsOf(m[0]));
  const meta = (key) => unentity((metas.find((a) => (a.property || a.name || '').toLowerCase() === key) || {}).content || '');
  const title = unentity((head.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '');
  const { name, tagline } = namesOf({ name: meta('og:site_name') || meta('application-name') || meta('apple-mobile-web-app-title'), title, description: meta('og:description') || meta('description') }, domain);
  const score = (a) => {
    const sides = ((a.sizes || '').match(/\d+/g) || []).map(Number);
    return sides.length ? Math.max(...sides) : /apple/.test(a.rel) ? 180 : 32;
  };
  const icons = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => attrsOf(m[0]))
    .filter((a) => /(^|\s)(icon|apple-touch-icon(-precomposed)?)(\s|$)/i.test(a.rel || '') && a.href && !/svg/i.test(a.type || '') && !/\.svg(\?|#|$)/i.test(a.href))
    .sort((a, b) => score(b) - score(a))
    .map((a) => { try { return new URL(unentity(a.href), base).href; } catch { return null; } })
    .filter((u) => u && /^https?:/.test(u));
  return { name: name || '', tagline: tagline || '', icons: [...new Set([...icons, new URL('/favicon.ico', base).href])] };
}

async function fillBrands(env, { id = null, limit = 4 } = {}) {
  const { results } = await env.DB.prepare(`SELECT id, domain, manifest, files FROM shares WHERE status IN ('pending', 'approved') AND json_extract(manifest, '$.logo') IS NULL AND json_extract(manifest, '$.brand_checked') IS NULL${id ? ' AND id = ?' : ''} LIMIT ?`)
    .bind(...(id ? [id] : []), limit).all();
  const ask = { 'user-agent': 'Mozilla/5.0 (compatible; mori.now gallery; +https://mori.now)', accept: 'text/html,image/*;q=0.9,*/*;q=0.5' };
  for (const r of results) {
    const m = JSON.parse(r.manifest);
    const files = JSON.parse(r.files);
    let name = '', tagline = '', logo = null;
    try {
      const page = await fetch(at(env, m.original), { headers: ask, redirect: 'follow', signal: AbortSignal.timeout(6000) });
      const found = brandOfPage((await page.text()).slice(0, 400000), m.original, r.domain);
      name = found.name;
      tagline = found.tagline;
      for (const href of found.icons.slice(0, 4)) {
        const res = await fetch(at(env, href), { headers: ask, redirect: 'follow', signal: AbortSignal.timeout(5000) }).catch(() => null);
        const type = res && res.ok ? (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() : '';
        if (!ICON_TYPES.test(type)) continue;
        const body = await res.arrayBuffer();
        if (body.byteLength < 100 || body.byteLength > LIMITS.bytes.logo) continue;
        await env.FILES.put(`shares/${r.id}/logo.png`, body, { httpMetadata: { contentType: type } });
        logo = { name: 'logo.png', size: body.byteLength };
        break;
      }
    } catch {
      // The original could not be read: the share keeps its letter.
    }
    const next = { ...m, brand_checked: 1, ...(name && !m.name ? { name } : {}), ...(tagline && !m.tagline ? { tagline } : {}), ...(logo ? { logo: 'logo.png' } : {}) };
    await env.DB.prepare('UPDATE shares SET manifest = ?, files = ? WHERE id = ?')
      .bind(JSON.stringify(next), JSON.stringify(logo ? [...files.filter((f) => f.name !== 'logo.png'), logo] : files), r.id).run();
  }
}

async function finish(req, env, id) {
  const share = await bearer(req, env, id);
  const have = new Map((await listAll(env, `shares/${id}/`)).map((o) => [o.key.slice(`shares/${id}/`.length), o.size]));
  const want = [...share.files, ...(await siteOf(env, id)).map((f) => ({ name: `site/${f.key}`, size: f.size }))];
  const missing = want.filter((f) => have.get(f.name) !== f.size).map((f) => f.name);
  if (missing.length) throw new Refused(400, `still missing ${missing.length} files: ${missing.slice(0, 10).join(', ')}`);
  await env.DB.prepare("UPDATE shares SET status = 'pending' WHERE id = ?").bind(id).run();
  await fillBrands(env, { id, limit: 1 });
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
  headers.set('cache-control', share.status === 'approved' && !isCode(name) ? 'public, max-age=86400' : 'private, no-store');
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
const SECTION_CODE = /^section-(\d+)\.html$/;
const isCode = (name) => CODE_FILES.has(name) || SECTION_CODE.test(name || '');

async function kindsOf(env, share) {
  const { results } = await env.DB.prepare('SELECT i, kind FROM sections WHERE share_id = ?').bind(share.id).all();
  const known = new Map(results.map((r) => [r.i, r.kind]));
  return share.manifest.sections.map((s, i) => known.get(i) || kindFor(s, i));
}

const likeOf = (q) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

// What a search matches: a site by its domain, its title or a section's name or type; a section by its name, its type or its site's domain.
function searchOf(q) {
  if (!q) return { site: '', siteArgs: [], section: '', sectionArgs: [] };
  const like = likeOf(q);
  const kinds = kindsMatching(q);
  const cats = categoriesMatching(q);
  const marks = (a) => a.map(() => '?').join(',');
  const byCat = cats.length ? ` OR s.category IN (${marks(cats)})` : '';
  return {
    site: ` AND (s.domain LIKE ? ESCAPE '\\' OR IFNULL(json_extract(s.manifest, '$.name'), '') LIKE ? ESCAPE '\\' OR IFNULL(json_extract(s.manifest, '$.title'), '') LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM json_each(s.manifest, '$.sections') j WHERE json_extract(j.value, '$.name') LIKE ? ESCAPE '\\')${kinds.length ? ` OR EXISTS (SELECT 1 FROM sections y WHERE y.share_id = s.id AND y.kind IN (${marks(kinds)}))` : ''}${byCat})`,
    siteArgs: [like, like, like, like, ...kinds, ...cats],
    section: ` AND (s.domain LIKE ? ESCAPE '\\' OR IFNULL(json_extract(s.manifest, '$.name'), '') LIKE ? ESCAPE '\\' OR IFNULL(json_extract(s.manifest, '$.sections[' || x.i || '].name'), '') LIKE ? ESCAPE '\\'${kinds.length ? ` OR x.kind IN (${marks(kinds)})` : ''}${byCat})`,
    sectionArgs: [like, like, like, ...kinds, ...cats],
  };
}

const SITE_ORDER = { latest: 's.reviewed_at DESC', saved: 'saves DESC, s.reviewed_at DESC' };
const SECTION_ORDER = { latest: 's.reviewed_at DESC, x.i', saved: 'saves DESC, s.reviewed_at DESC, x.i' };

// Shares sent before categories existed get theirs guessed once.
async function fillCategories(env) {
  const { results } = await env.DB.prepare('SELECT id, domain, manifest FROM shares WHERE category IS NULL LIMIT 200').all();
  if (!results.length) return;
  await env.DB.batch(results.map((r) => env.DB.prepare('UPDATE shares SET category = ? WHERE id = ? AND category IS NULL').bind(categoryFor(JSON.parse(r.manifest), r.domain), r.id)));
}

async function discover(env, { view, kind, cat, sort, q, page }) {
  const where = searchOf(q);
  if (cat) {
    where.site += ' AND s.category = ?';
    where.siteArgs.push(cat);
    where.section += ' AND s.category = ?';
    where.sectionArgs.push(cat);
  }
  const all = (sql, args) => env.DB.prepare(sql).bind(...args).all().then((r) => r.results);
  if (view === 'sites') {
    const per = PER_PAGE;
    const [rows, counts, total] = await Promise.all([
      all(`SELECT s.*, (SELECT COUNT(*) FROM saves v WHERE v.share_id = s.id) AS saves FROM shares s WHERE s.status = 'approved'${kind ? ' AND EXISTS (SELECT 1 FROM sections x WHERE x.share_id = s.id AND x.kind = ?)' : ''}${where.site} ORDER BY ${SITE_ORDER[sort]} LIMIT ? OFFSET ?`,
        [...(kind ? [kind] : []), ...where.siteArgs, per + 1, (page - 1) * per]),
      all(`SELECT x.kind, COUNT(DISTINCT s.id) AS n FROM sections x JOIN shares s ON s.id = x.share_id WHERE s.status = 'approved'${where.site} GROUP BY x.kind`, where.siteArgs),
      all(`SELECT COUNT(*) AS n FROM shares s WHERE s.status = 'approved'${where.site}`, where.siteArgs),
    ]);
    return { shares: rows.slice(0, per).map(parse), next: rows.length > per ? page + 1 : null, counts: Object.fromEntries(counts.map((c) => [c.kind, c.n])), total: total[0].n };
  }
  const per = PER_PAGE * 2;
  const [rows, counts] = await Promise.all([
    all(`SELECT x.i, x.kind, s.*, (SELECT COUNT(*) FROM saves v WHERE v.share_id = s.id AND v.section = x.i) AS saves FROM sections x JOIN shares s ON s.id = x.share_id WHERE s.status = 'approved'${kind ? ' AND x.kind = ?' : ''}${where.section} ORDER BY ${SECTION_ORDER[sort]} LIMIT ? OFFSET ?`,
      [...(kind ? [kind] : []), ...where.sectionArgs, per + 1, (page - 1) * per]),
    all(`SELECT x.kind, COUNT(*) AS n FROM sections x JOIN shares s ON s.id = x.share_id WHERE s.status = 'approved'${where.section} GROUP BY x.kind`, where.sectionArgs),
  ]);
  const cache = new Map();
  const items = rows.slice(0, per).map((r) => {
    if (!cache.has(r.id)) cache.set(r.id, parse(r));
    const share = cache.get(r.id);
    return { share, section: share.manifest.sections[r.i], i: r.i, kind: r.kind };
  }).filter((x) => x.section);
  return { items, next: rows.length > per ? page + 1 : null, counts: Object.fromEntries(counts.map((c) => [c.kind, c.n])) };
}

// The section types with how many of each, the newest sites, and a picture of each type: for the home page, the top of the library and the search box.
async function overview(env, { sites = 12, sample = 0 } = {}) {
  await fillCategories(env);
  const [latest, kinds, cats, rows] = await Promise.all([
    env.DB.prepare("SELECT * FROM shares WHERE status = 'approved' ORDER BY reviewed_at DESC LIMIT ?").bind(sites).all().then((r) => r.results.map(parse)),
    env.DB.prepare("SELECT x.kind, COUNT(*) AS n FROM sections x JOIN shares s ON s.id = x.share_id WHERE s.status = 'approved' GROUP BY x.kind ORDER BY n DESC, x.kind").all().then((r) => r.results),
    env.DB.prepare("SELECT category, COUNT(*) AS n FROM shares WHERE status = 'approved' GROUP BY category").all().then((r) => Object.fromEntries(r.results.map((c) => [c.category, c.n]))),
    sample ? env.DB.prepare("SELECT x.share_id AS id, x.i, x.kind FROM sections x JOIN shares s ON s.id = x.share_id WHERE s.status = 'approved' ORDER BY s.reviewed_at DESC, x.i LIMIT 400").all().then((r) => r.results) : [],
  ]);
  const byId = new Map(latest.map((s) => [s.id, s]));
  const src = (r) => {
    const s = byId.get(r.id);
    const section = s && s.manifest.sections[r.i];
    return section ? `/f/${s.id}/${section.shot}` : null;
  };
  const known = rows.filter((r) => src(r));
  for (const k of kinds) {
    const mine = known.filter((r) => r.kind === k.kind);
    k.src = mine.length ? src(mine.find((r) => r.i > 0) || mine[0]) : null;
    k.shots = mine.slice(0, 10).map((r) => ({ id: r.id, i: r.i, src: src(r) }));
  }
  const categories = CATEGORIES.map(([k, name]) => ({ cat: k, name, n: cats[k] || 0 }));
  let pics = [];
  if (sample && known.length) {
    const spread = [...known].sort((a, b) => a.i - b.i);
    pics = spread.slice(0, sample).map((r) => ({ id: r.id, i: r.i, src: src(r) }));
    const base = pics.length;
    while (pics.length % 6) pics.push(pics[pics.length % base]);
  }
  return { latest, kinds, categories, sample: pics };
}

async function listSaved(env, member) {
  const { results } = await env.DB.prepare("SELECT v.section, v.at, x.kind, s.* FROM saves v JOIN shares s ON s.id = v.share_id LEFT JOIN sections x ON x.share_id = v.share_id AND x.i = v.section WHERE v.user_id = ? AND s.status = 'approved' ORDER BY v.at DESC LIMIT 500")
    .bind(member.id).all();
  return results.map((r) => {
    const share = parse(r);
    return { share, i: r.section, section: r.section >= 0 ? share.manifest.sections[r.section] : null, kind: r.kind || (r.section >= 0 && share.manifest.sections[r.section] ? kindFor(share.manifest.sections[r.section], r.section) : null) };
  }).filter((x) => x.i < 0 || x.section);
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
    await fillBrands(env, { limit: 3 });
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
      const category = String(form.get('category') || '');
      if (category && !Object.hasOwn(CATEGORY_NAMES, category)) return new Response('unknown category', { status: 400 });
      await env.DB.batch([
        ...kinds.map((k, i) => env.DB.prepare('INSERT INTO sections (share_id, i, kind) VALUES (?, ?, ?) ON CONFLICT (share_id, i) DO UPDATE SET kind = excluded.kind').bind(id, i, k)),
        ...(category ? [env.DB.prepare('UPDATE shares SET category = ? WHERE id = ?').bind(category, id)] : []),
      ]);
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
  if (parts[0] === 'admin') return adminRoute(req, env, url, ['', ...parts]);
  // the picture link previews show (made by assets/brand/og/render.js, kept in the bucket)
  if (url.pathname === '/og.png' && (req.method === 'GET' || req.method === 'HEAD')) {
    const obj = await env.FILES.get('brand/og.png');
    if (!obj) return new Response('not found', { status: 404 });
    return new Response(req.method === 'HEAD' ? null : obj.body, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400', etag: obj.httpEtag } });
  }
  const sameOrigin = req.headers.get('origin') === url.origin;
  if (parts[0] === 'signin' && parts.length === 1 && req.method === 'POST') {
    const form = await req.formData().catch(() => new FormData());
    const next = safeNext(form.get('next'));
    const email = emailOf(form.get('email'));
    const providers = readyProviders(env);
    const login = form.get('mode') === 'login';
    const { sample } = await overview(env, { sites: 24, sample: 24 });
    if (!email) return html(signinPage({ providers, next, shots: sample, login, error: 'Enter a valid email address.' }), 400, { 'cache-control': 'no-store' });
    if (GOOGLE_MAIL.test(email) && providers.some((p) => p.key === 'google')) return redirect(`/auth/google?next=${encodeURIComponent(next)}&hint=${encodeURIComponent(email)}`);
    return html(signinPage({ providers, next, shots: sample, login, email }), 200, { 'cache-control': 'no-store' });
  }
  if (parts[0] === 'auth' && parts.length === 2 && req.method === 'GET') return (await startSignIn(env, url, parts[1])) || html(messagePage('Not here', 'There is no such way to sign in.'), 404);
  if (parts[0] === 'auth' && parts.length === 3 && parts[2] === 'callback' && req.method === 'GET') return (await finishSignIn(req, env, url, parts[1])) || html(messagePage('Not here', 'There is no such way to sign in.'), 404);
  if (parts[0] === 'signout' && req.method === 'POST') return sameOrigin ? signOut(req, env) : new Response('wrong origin', { status: 403 });
  if (parts[0] === 'billing' && parts.length === 2 && req.method === 'POST') {
    if (parts[1] === 'webhook') return billingOn(env) ? webhook(req, env) : new Response('billing is off', { status: 404 });
    if (!sameOrigin) return new Response('wrong origin', { status: 403 });
    const member = await memberOf(req, env);
    if (!member) return redirect('/signin?next=/pricing');
    if (!billingOn(env)) return redirect('/pricing');
    const origin = env.GALLERY_ORIGIN || url.origin;
    if (parts[1] === 'checkout') return checkout(req, env, member, origin);
    if (parts[1] === 'portal') return portal(env, member, origin);
  }
  if (parts[0] === 'account' && parts[1] === 'agents' && parts[2] === 'disconnect' && req.method === 'POST') {
    if (!sameOrigin) return new Response('wrong origin', { status: 403 });
    const member = await memberOf(req, env);
    if (member) await env.DB.prepare('DELETE FROM oauth_tokens WHERE user_id = ?').bind(member.id).run();
    return redirect(member ? '/mcp#setup' : '/signin?next=/mcp');
  }
  if (parts[0] === 'account' && parts[1] === 'delete' && req.method === 'POST') {
    if (!sameOrigin) return new Response('wrong origin', { status: 403 });
    const member = await memberOf(req, env);
    if (member) await cancelFor(env, member);
    return member ? deleteMember(req, env, member) : redirect('/');
  }
  if (isOAuthPath(url.pathname)) {
    const member = url.pathname === '/oauth/authorize' ? await memberOf(req, env) : null;
    const out = await oauthRoute(req, env, url, { member, sameOrigin, deps: { discover, getShare } });
    if (out) return out;
  }
  if (parts[0] === 'api') {
    if (req.method === 'POST' && parts[1] === 'take' && parts.length === 2) {
      if (!sameOrigin) return json({ error: 'wrong origin' }, 403);
      const member = await memberOf(req, env);
      if (!member) return json({ error: 'sign in first' }, 401);
      const body = await req.json().catch(() => ({}));
      const share = await getShare(env, String(body.share || ''));
      if (!share || share.status !== 'approved') return json({ error: 'no such share' }, 404);
      const section = body.section === undefined ? -1 : Number(body.section);
      if (!Number.isInteger(section) || section < -1 || section >= share.manifest.sections.length) return json({ error: 'no such section' }, 400);
      if (section >= 0 && !share.manifest.sections[section].code) return json({ error: 'this section has no code of its own: take the whole site' }, 404);
      const took = await takeCode(env, member, share, section, 'web');
      return json({ ok: took.ok, charged: took.charged, cost: took.cost, left: took.left }, took.ok ? 200 : 402);
    }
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
    if (req.method === 'GET' && parts[1] === 'index' && parts.length === 2) {
      const { latest, kinds } = await overview(env, { sites: 300 });
      const cats = Object.fromEntries((await env.DB.prepare("SELECT category, COUNT(*) AS n FROM shares WHERE status = 'approved' GROUP BY category").all()).results.map((c) => [c.category, c.n]));
      const body = { kinds: kinds.map((k) => [k.kind, KIND_NAMES[k.kind], k.n]), categories: CATEGORIES.filter(([k]) => cats[k]).map(([k, name]) => [k, name, cats[k]]), sites: latest.map((s) => [s.id, s.domain, s.manifest.title, `/f/${s.id}/${s.manifest.sections[0].shot}`, s.manifest.sections.length, s.manifest.name || '', s.manifest.logo ? `/f/${s.id}/${s.manifest.logo}` : '']) };
      return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' } });
    }
    return json({ error: 'not found' }, 404);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('method not allowed', { status: 405 });
  const member = parts[0] === 'f' && !isCode(parts[2]) ? null : await memberOf(req, env);
  if (member && parts[0] !== 'f') member.credits = await creditsOf(env, member);
  if (parts.length === 0) {
    const { latest, kinds, categories, sample } = await overview(env, { sites: 24, sample: 18 });
    const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM shares WHERE status = 'approved'").first();
    return html(homePage({ member, latest, kinds, categories, sample, stats: { sites: total.n } }));
  }
  if (parts[0] === 'discover' && parts.length === 1) {
    const query = discoverQuery(url.searchParams);
    const result = await discover(env, query);
    const { kinds, categories } = await overview(env, { sites: 1 });
    const ids = query.view === 'sites' ? result.shares.map((s) => s.id) : [...new Set(result.items.map((x) => x.share.id))];
    return html(discoverPage(result, { query, member, kinds, categories, saved: await savedOf(env, member, ids) }));
  }
  if (parts[0] === 'sections' && parts.length === 1) {
    const kind = KINDS.some(([k]) => k === url.searchParams.get('type')) ? url.searchParams.get('type') : '';
    return Response.redirect(`${url.origin}${discoverHref({ view: 'sections', kind })}`, 301);
  }
  if (parts[0] === 'signin' && parts.length === 1) {
    const next = safeNext(url.searchParams.get('next'));
    if (member) return redirect(next);
    const { sample } = await overview(env, { sites: 24, sample: 24 });
    return html(signinPage({ providers: readyProviders(env), next, failed: url.searchParams.has('failed'), shots: sample, login: url.searchParams.get('mode') === 'login' }), 200, { 'cache-control': 'no-store' });
  }
  if (parts[0] === 'pricing' && parts.length === 1) return html(pricingPage({ member, billing: billingOn(env) }), 200, { 'cache-control': 'no-store' });
  if (parts[0] === 'account' && parts[1] === 'billing' && parts.length === 2) {
    if (!member) return redirect('/signin?next=/account/billing');
    return html(billingPage({ member, account: await billingOf(env, member), billing: billingOn(env), done: url.searchParams.get('done') }), 200, { 'cache-control': 'no-store' });
  }
  if (parts[0] === 'mcp' && parts.length === 1) {
    const { kinds } = await overview(env, { sites: 24, sample: 6 });
    return html(mcpPage({ member, shots: (kinds.find((k) => k.kind === 'pricing') || {}).shots || [] }));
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
    const more = (await env.DB.prepare("SELECT * FROM shares WHERE status = 'approved' AND id != ? ORDER BY reviewed_at DESC LIMIT 3").bind(share.id).all()).results.map(parse);
    return html(sitePage(share, { files: `/f/${share.id}`, live: await liveUrl(env, share), kinds: await kindsOf(env, share), member, more, open: await openOf(env, member, share.id), saved: await savedOf(env, member, [share.id, ...more.map((s) => s.id)]) }));
  }
  if (parts[0] === 'f' && parts.length === 3) {
    const share = await getShare(env, parts[1]);
    const shown = share && share.status === 'approved' ? share : null;
    if (shown && isCode(parts[2])) {
      if (!member) return parts[2] === 'code.tar.gz' ? redirect(`/signin?next=/s/${share.id}`) : json({ error: 'sign in to read the code' }, 401);
      const section = SECTION_CODE.test(parts[2]) ? Number(SECTION_CODE.exec(parts[2])[1]) : -1;
      if (!(await owns(env, member, share.id, section))) return parts[2] === 'code.tar.gz' ? redirect(`/s/${share.id}#code`) : json({ error: 'take the code first: it costs credits' }, 402);
    }
    return serveFile(req, env, shown, parts[2]);
  }
  return html(messagePage('Not here', 'There is no page at this address.', { member }), 404);
}

async function cleanup(env) {
  const stale = await env.DB.prepare("SELECT id FROM shares WHERE (status = 'uploading' AND created_at < ?) OR (status = 'rejected' AND reviewed_at < ?)")
    .bind(Date.now() - DAY, Date.now() - 14 * DAY).all();
  for (const { id } of stale.results) await removeShare(env, id);
  await fillCategories(env);
  await fillBrands(env, { limit: 20 });
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
    env.DB.prepare('DELETE FROM downloads WHERE at < ?').bind(Date.now() - 2 * DAY),
    env.DB.prepare('DELETE FROM oauth_codes WHERE expires_at < ?').bind(Date.now()),
    env.DB.prepare('DELETE FROM oauth_tokens WHERE expires_at < ?').bind(Date.now()),
  ]);
}

export default {
  async fetch(req, env) {
    setBrandfetch(env.BRANDFETCH_CLIENT);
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
