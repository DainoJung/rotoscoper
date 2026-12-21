// mori's MCP server at /mcp, and the OAuth 2.1 server it signs agents in with.
// Agents search the library and look at sections for free. Reading a site's code takes it, which costs credits (see credits.js),
// so an agent cannot carry the whole library off: the same meter as downloading the code on the web.
import { CATEGORIES, CATEGORY_NAMES, KINDS, KIND_NAMES, randomHex, sha256 } from './rules.js';
import { OWN_DAYS, PLANS, SECTION_COST, SITE_CAP, creditsOf, owns, siteCost, takeCode } from './credits.js';

const cr = (n) => `${n} credit${n === 1 ? '' : 's'}`;
import { consentPage, messagePage } from './pages.js';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const ACCESS_TTL = 60 * MINUTE;
const REFRESH_TTL = 90 * DAY;
const CODE_TTL = 10 * MINUTE;
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_TEXT = 200 * 1024;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'www-authenticate, mcp-session-id',
  'access-control-max-age': '86400',
};
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS, ...extra } });
const originOf = (env, url) => env.GALLERY_ORIGIN || url.origin;
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/* ---------- OAuth ---------- */

export const isOAuthPath = (p) => p === '/mcp' || p.startsWith('/.well-known/oauth-') || p.startsWith('/oauth/');

function metadata(env, url) {
  const o = originOf(env, url);
  if (url.pathname.startsWith('/.well-known/oauth-protected-resource')) {
    return json({ resource: `${o}/mcp`, authorization_servers: [o], bearer_methods_supported: ['header'], scopes_supported: ['mori'], resource_name: 'mori', resource_documentation: `${o}/mcp` }, 200, { 'cache-control': 'public, max-age=3600' });
  }
  return json({
    issuer: o,
    authorization_endpoint: `${o}/oauth/authorize`,
    token_endpoint: `${o}/oauth/token`,
    registration_endpoint: `${o}/oauth/register`,
    revocation_endpoint: `${o}/oauth/revoke`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    scopes_supported: ['mori'],
    service_documentation: `${o}/mcp`,
  }, 200, { 'cache-control': 'public, max-age=3600' });
}

// A redirect back to the agent: https anywhere, http only to this machine, or an app's own scheme (cursor://, vscode://).
function goodRedirect(u) {
  if (typeof u !== 'string' || u.length > 2000) return false;
  let p;
  try { p = new URL(u); } catch { return false; }
  if (p.hash) return false;
  if (p.protocol === 'https:') return true;
  if (p.protocol === 'http:') return ['localhost', '127.0.0.1', '[::1]'].includes(p.hostname);
  return /^[a-z][a-z0-9+.-]{1,40}:$/.test(p.protocol) && !['javascript:', 'data:', 'file:', 'vbscript:', 'blob:', 'about:', 'ftp:', 'ws:', 'wss:'].includes(p.protocol);
}

async function register(req, env) {
  const body = await req.json().catch(() => null);
  const uris = body && body.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(goodRedirect)) {
    return json({ error: 'invalid_redirect_uri', error_description: 'redirect_uris must list 1 to 10 https, loopback http or app-scheme addresses' }, 400);
  }
  if (body.token_endpoint_auth_method && body.token_endpoint_auth_method !== 'none') {
    return json({ error: 'invalid_client_metadata', error_description: 'only public clients (token_endpoint_auth_method none) are supported' }, 400);
  }
  const name = String(body.client_name || 'An MCP client').replace(/[\u0000-\u001f]/g, '').slice(0, 80) || 'An MCP client';
  const id = `mori_${randomHex(16)}`;
  const now = Date.now();
  await env.DB.prepare('INSERT INTO oauth_clients (id, name, redirect_uris, created_at) VALUES (?, ?, ?, ?)').bind(id, name, JSON.stringify(uris), now).run();
  return json({ client_id: id, client_id_issued_at: Math.floor(now / 1000), client_name: name, redirect_uris: uris, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }, 201);
}

const AUTH_FIELDS = ['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource'];

// Checks an authorization request. A bad client or redirect is shown here, never sent on, as the redirect cannot be trusted.
async function checkAuthorize(env, p) {
  const client = p.client_id ? await env.DB.prepare('SELECT * FROM oauth_clients WHERE id = ?').bind(p.client_id).first() : null;
  if (!client) return { fatal: 'This app is not registered with mori. Connect it again from the app.' };
  if (!JSON.parse(client.redirect_uris).includes(p.redirect_uri)) return { fatal: 'This app asked to come back to an address it did not register.' };
  const back = (error, description) => {
    const to = new URL(p.redirect_uri);
    to.searchParams.set('error', error);
    to.searchParams.set('error_description', description);
    if (p.state) to.searchParams.set('state', p.state);
    return { redirect: to.href };
  };
  if (p.response_type !== 'code') return back('unsupported_response_type', 'response_type must be code');
  if (p.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(p.code_challenge || '')) return back('invalid_request', 'PKCE with S256 is required');
  return { client };
}

async function authorize(req, env, url, member, sameOrigin) {
  const p = req.method === 'POST' ? Object.fromEntries(await req.formData().catch(() => new FormData())) : Object.fromEntries(url.searchParams);
  const fields = Object.fromEntries(AUTH_FIELDS.map((k) => [k, typeof p[k] === 'string' ? p[k] : '']));
  const check = await checkAuthorize(env, fields);
  const page = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'cache-control': 'no-store', 'content-security-policy': "frame-ancestors 'none'" } });
  if (check.fatal) return page(messagePage('Could not connect', check.fatal, { member }), 400);
  if (check.redirect) return Response.redirect(check.redirect, 302);
  if (!member) return new Response(null, { status: 303, headers: { location: `/signin?next=${encodeURIComponent(url.pathname + url.search)}`, 'cache-control': 'no-store' } });
  if (req.method !== 'POST') return page(consentPage({ member, client: check.client, fields, credits: await creditsOf(env, member) }));
  if (!sameOrigin) return new Response('wrong origin', { status: 403 });
  const to = new URL(fields.redirect_uri);
  if (fields.state) to.searchParams.set('state', fields.state);
  if (p.decision !== 'allow') {
    to.searchParams.set('error', 'access_denied');
    return new Response(null, { status: 303, headers: { location: to.href } });
  }
  const code = randomHex(32);
  await env.DB.prepare('INSERT INTO oauth_codes (code_hash, client_id, user_id, redirect_uri, challenge, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(await sha256(code), check.client.id, member.id, fields.redirect_uri, fields.code_challenge, Date.now() + CODE_TTL).run();
  to.searchParams.set('code', code);
  to.searchParams.set('iss', originOf(env, url));
  return new Response(null, { status: 303, headers: { location: to.href, 'cache-control': 'no-store' } });
}

async function issue(env, clientId, userId) {
  const access = `mori_at_${randomHex(32)}`;
  const refresh = `mori_rt_${randomHex(32)}`;
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO oauth_tokens (token_hash, kind, client_id, user_id, expires_at) VALUES (?, ?, ?, ?, ?)').bind(await sha256(access), 'access', clientId, userId, now + ACCESS_TTL),
    env.DB.prepare('INSERT INTO oauth_tokens (token_hash, kind, client_id, user_id, expires_at) VALUES (?, ?, ?, ?, ?)').bind(await sha256(refresh), 'refresh', clientId, userId, now + REFRESH_TTL),
    env.DB.prepare('DELETE FROM oauth_tokens WHERE expires_at < ?').bind(now),
  ]);
  return json({ access_token: access, token_type: 'Bearer', expires_in: ACCESS_TTL / 1000, refresh_token: refresh, scope: 'mori' });
}

async function token(req, env) {
  const type = req.headers.get('content-type') || '';
  const p = type.includes('application/json') ? await req.json().catch(() => ({})) : Object.fromEntries(await req.formData().catch(() => new FormData()));
  const bad = (error, description, status = 400) => json({ error, error_description: description }, status);
  if (p.grant_type === 'authorization_code') {
    if (typeof p.code !== 'string' || typeof p.code_verifier !== 'string') return bad('invalid_request', 'code and code_verifier are required');
    const hash = await sha256(p.code);
    const row = await env.DB.prepare('SELECT * FROM oauth_codes WHERE code_hash = ?').bind(hash).first();
    await env.DB.prepare('DELETE FROM oauth_codes WHERE code_hash = ? OR expires_at < ?').bind(hash, Date.now()).run();
    if (!row || row.expires_at < Date.now()) return bad('invalid_grant', 'the code is unknown, used or expired');
    if (row.client_id !== p.client_id || row.redirect_uri !== p.redirect_uri) return bad('invalid_grant', 'the code was issued to another client or redirect');
    const digest = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p.code_verifier)));
    if (digest !== row.challenge) return bad('invalid_grant', 'code_verifier does not match');
    return issue(env, row.client_id, row.user_id);
  }
  if (p.grant_type === 'refresh_token') {
    if (typeof p.refresh_token !== 'string') return bad('invalid_request', 'refresh_token is required');
    const hash = await sha256(p.refresh_token);
    const row = await env.DB.prepare("SELECT * FROM oauth_tokens WHERE token_hash = ? AND kind = 'refresh'").bind(hash).first();
    if (!row || row.expires_at < Date.now() || (p.client_id && p.client_id !== row.client_id)) return bad('invalid_grant', 'the refresh token is unknown or expired');
    await env.DB.prepare('DELETE FROM oauth_tokens WHERE token_hash = ?').bind(hash).run();
    return issue(env, row.client_id, row.user_id);
  }
  return bad('unsupported_grant_type', 'grant_type must be authorization_code or refresh_token');
}

async function revoke(req, env) {
  const p = Object.fromEntries(await req.formData().catch(() => new FormData()));
  if (typeof p.token === 'string') await env.DB.prepare('DELETE FROM oauth_tokens WHERE token_hash = ?').bind(await sha256(p.token)).run();
  return json({});
}

async function agentOf(req, env) {
  const m = /^Bearer\s+(mori_at_[a-f0-9]{64})$/.exec(req.headers.get('authorization') || '');
  if (!m) return null;
  return env.DB.prepare("SELECT u.id, u.email, u.name, u.plan FROM oauth_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ? AND t.kind = 'access' AND t.expires_at > ?")
    .bind(await sha256(m[1]), Date.now()).first();
}

/* ---------- MCP ---------- */

const ids = (list) => list.map(([k]) => k);
const TOOLS = [
  {
    name: 'search_sites',
    title: 'Search sites',
    description: 'Search the websites rebuilt with rotoscoper in the mori library. Free. Each result has the site id that the code tools take, its sections, and whether its code is already open to you.',
    inputSchema: { type: 'object', properties: {
      query: { type: 'string', maxLength: 200, description: 'Words to find in the site\'s name, title or domain, e.g. "linear" or "ai video editor". Leave out to list the newest.' },
      category: { type: 'string', enum: ids(CATEGORIES), description: 'Only sites in this category.' },
      limit: { type: 'integer', minimum: 1, maximum: 20, default: 10 },
    } },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'search_sections',
    title: 'Search sections',
    description: 'Search sections (hero, pricing, footer and so on) across every rebuilt site. Free. Use get_section to see one.',
    inputSchema: { type: 'object', properties: {
      query: { type: 'string', maxLength: 200, description: 'Words to find in the section or site name.' },
      type: { type: 'string', enum: ids(KINDS), description: 'Only sections of this type.' },
      category: { type: 'string', enum: ids(CATEGORIES), description: 'Only sections of sites in this category.' },
      limit: { type: 'integer', minimum: 1, maximum: 20, default: 10 },
    } },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_section',
    title: 'Look at a section',
    description: 'Returns a screenshot of one section with its place on the page and its site. Free. id is "<site id>:<section number>" from search_sections.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', pattern: '^[a-z0-9-]+:\\d+$' } }, required: ['id'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_section_code',
    title: 'Take a section\'s code',
    description: `Returns one section's own code: a standalone HTML file with its markup and only the CSS it needs. Costs ${cr(SECTION_COST)} the first time; then it stays open to you for ${OWN_DAYS} days. Motion scripts, when a section has them, are in the site's code (read_site_files). Ask the user before spending credits if they have not asked for code.`,
    inputSchema: { type: 'object', properties: { id: { type: 'string', pattern: '^[a-z0-9-]+:\\d+$', description: '"<site id>:<section number>" from search_sections.' } }, required: ['id'] },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'list_site_files',
    title: 'List a site\'s code files',
    description: `Lists the source files of a rebuilt site, with sizes. Free. Reading them with read_site_files takes the whole site's code: ${cr(SECTION_COST)} per section, at most ${cr(SITE_CAP * SECTION_COST)}, once; then every file of that site stays open to you for ${OWN_DAYS} days. For one part of a page, get_section_code is cheaper.`,
    inputSchema: { type: 'object', properties: { site: { type: 'string', description: 'The site id from search_sites or search_sections.' } }, required: ['site'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'read_site_files',
    title: 'Read a site\'s code',
    description: `Returns the text of up to 20 source files of a rebuilt site. The first read takes the whole site's code: ${cr(SECTION_COST)} per section, at most ${cr(SITE_CAP * SECTION_COST)}, from the user's balance; reading that site again within ${OWN_DAYS} days is free. Pick the files you need with list_site_files first. Ask the user before spending credits if they have not asked for the code.`,
    inputSchema: { type: 'object', properties: {
      site: { type: 'string' },
      paths: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 20, description: 'File paths exactly as list_site_files gives them.' },
    }, required: ['site', 'paths'] },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'get_credits',
    title: 'Credits left',
    description: 'How many credits the user has left this month, their plan, and when the monthly credits renew.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

const INSTRUCTIONS = `mori is a library of websites rebuilt by coding agents with rotoscoper, each measured against its original. Search sites and sections and look at screenshots for free. A section's code costs ${cr(SECTION_COST)} (get_section_code), a whole site's ${cr(SECTION_COST)} per section up to ${cr(SITE_CAP * SECTION_COST)} (read_site_files); what you take stays open for ${OWN_DAYS} days. The rebuilds are for study and reference: the originals' designs, images, fonts, text and logos belong to their owners, so replace them before publishing anything made from this code.`;

class ToolError extends Error {}
const text = (t, structured) => ({ content: [{ type: 'text', text: t }], ...(structured ? { structuredContent: structured } : {}) });
const creditLine = (c) => `${c.left} credit${c.left === 1 ? '' : 's'} left (${c.monthly} this month on ${PLANS[c.plan].name}, ${c.extra} extra; monthly credits renew ${new Date(c.resets).toISOString().slice(0, 10)}).`;

async function codeOf(env, share) {
  const obj = await env.FILES.get(`shares/${share.id}/code.json`);
  if (!obj) throw new ToolError('This site\'s code is not available.');
  const { files = [] } = await obj.json().catch(() => ({}));
  return files;
}

async function callTool(name, args, ctx) {
  const { env, agent, origin, deps } = ctx;
  const a = args && typeof args === 'object' ? args : {};
  const limit = Math.min(20, Math.max(1, Number.parseInt(a.limit, 10) || 10));
  const str = (v) => (typeof v === 'string' ? v.slice(0, 200) : '');
  const site = async (id) => {
    const share = typeof id === 'string' && /^[a-z0-9-]{1,64}$/.test(id) ? await deps.getShare(env, id) : null;
    if (!share || share.status !== 'approved') throw new ToolError(`There is no public site with id "${id}". Find ids with search_sites.`);
    return share;
  };
  if (name === 'search_sites') {
    const cat = Object.hasOwn(CATEGORY_NAMES, a.category || '') ? a.category : '';
    const r = await deps.discover(env, { view: 'sites', kind: '', cat, sort: 'latest', q: str(a.query), page: 1 });
    const sites = await Promise.all(r.shares.slice(0, limit).map(async (s) => ({
      id: s.id, name: s.manifest.name || s.domain, domain: s.domain, title: s.manifest.title, category: CATEGORY_NAMES[s.category] || 'Other',
      sections: s.manifest.sections.map((x, i) => `${s.id}:${i} ${x.name}`), code_files: s.manifest.code.files,
      whole_code: (await owns(env, agent, s.id)) ? 'open to you' : cr(siteCost(s)), section_code: `${cr(SECTION_COST)} each`, page: `${origin}/s/${s.id}`, original: s.manifest.original,
    })));
    return text(sites.length ? JSON.stringify(sites, null, 1) : 'No sites matched. Try fewer words, or leave the query out to see the newest.', { sites });
  }
  if (name === 'search_sections') {
    const kind = Object.hasOwn(KIND_NAMES, a.type || '') ? a.type : '';
    const cat = Object.hasOwn(CATEGORY_NAMES, a.category || '') ? a.category : '';
    const r = await deps.discover(env, { view: 'sections', kind, cat, sort: 'latest', q: str(a.query), page: 1 });
    const sections = r.items.slice(0, limit).map((x) => ({
      id: `${x.share.id}:${x.i}`, name: x.section.name, type: KIND_NAMES[x.kind] || 'Other', site: x.share.id, site_name: x.share.manifest.name || x.share.domain,
      screenshot: `${origin}/f/${x.share.id}/${x.section.shot}`, page: `${origin}/s/${x.share.id}#section-${x.i}`,
      code: x.section.code ? cr(SECTION_COST) : `only with the whole site (${cr(siteCost(x.share))})`,
    }));
    return text(sections.length ? JSON.stringify(sections, null, 1) : 'No sections matched. Try another type or fewer words.', { sections });
  }
  if (name === 'get_section') {
    const [id, n] = String(a.id || '').split(':');
    const share = await site(id);
    const i = Number.parseInt(n, 10);
    const section = share.manifest.sections[i];
    if (!section) throw new ToolError(`${share.domain} has sections 0 to ${share.manifest.sections.length - 1}.`);
    const info = { id: `${share.id}:${i}`, name: section.name, site: share.id, site_name: share.manifest.name || share.domain, original: share.manifest.original,
      top: section.y, height: section.h, viewport: share.manifest.viewport,
      code: section.code ? ((await owns(env, agent, share.id, i)) ? 'open to you' : `${cr(SECTION_COST)} with get_section_code`) : `only with the whole site: read_site_files, ${cr(siteCost(share))}`, page: `${origin}/s/${share.id}#section-${i}`, live: `${origin}/s/${share.id}#live` };
    const content = [{ type: 'text', text: JSON.stringify(info, null, 1) }];
    const obj = await env.FILES.get(`shares/${share.id}/${section.shot}`);
    if (obj && obj.size <= 1.5 * 2 ** 20) {
      const bytes = new Uint8Array(await obj.arrayBuffer());
      let bin = '';
      for (let k = 0; k < bytes.length; k += 0x8000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x8000));
      content.push({ type: 'image', data: btoa(bin), mimeType: 'image/jpeg' });
    } else content.push({ type: 'text', text: `Screenshot: ${origin}/f/${share.id}/${section.shot}` });
    return { content, structuredContent: info };
  }
  if (name === 'get_section_code') {
    const [id, n] = String(a.id || '').split(':');
    const share = await site(id);
    const i = Number.parseInt(n, 10);
    const section = share.manifest.sections[i];
    if (!section) throw new ToolError(`${share.domain} has sections 0 to ${share.manifest.sections.length - 1}.`);
    if (!section.code) throw new ToolError(`This section was shared without code of its own. Take the whole site with read_site_files (${cr(siteCost(share))}). No credits were spent.`);
    const took = await takeCode(env, agent, share, i, 'mcp');
    if (!took.ok) throw new ToolError(`Not enough credits: a section's code costs ${cr(SECTION_COST)}, and ${creditLine(took)} More credits: ${origin}/pricing`);
    const obj = await env.FILES.get(`shares/${share.id}/${section.code}`);
    if (!obj) throw new ToolError('This section\'s code is not available.');
    const head = took.charged ? `Took "${section.name}" from ${share.domain} for ${cr(took.charged)}; it is open to you for ${OWN_DAYS} days. ${creditLine(took)}` : `"${section.name}" is open to you: no credits spent.`;
    return text(`${head}\nAsset paths are relative to the site's root; the site's files are listed by list_site_files.\n\n${await obj.text()}`);
  }
  if (name === 'list_site_files') {
    const share = await site(a.site);
    const files = (await codeOf(env, share)).map((f) => ({ path: f.path, size: f.size, ...(f.text === null ? { binary: true } : {}) }));
    const open = await owns(env, agent, share.id);
    const credits = await creditsOf(env, agent);
    const head = open ? `The code of ${share.domain} is open to you: reading it is free.` : `Reading ${share.domain}'s code takes the whole site, ${cr(siteCost(share))} once. ${creditLine(credits)}`;
    return text(`${head}\n${JSON.stringify(files, null, 1)}`, { site: share.id, open, credits_left: credits.left, files });
  }
  if (name === 'read_site_files') {
    const share = await site(a.site);
    const paths = Array.isArray(a.paths) ? a.paths.filter((p) => typeof p === 'string').slice(0, 20) : [];
    if (!paths.length) throw new ToolError('Give paths: the files to read, as list_site_files names them.');
    const files = await codeOf(env, share);
    const byPath = new Map(files.map((f) => [f.path, f]));
    const missing = paths.filter((p) => !byPath.has(p));
    if (missing.length === paths.length) throw new ToolError(`None of these files are in ${share.domain}'s code: ${missing.join(', ')}. List them with list_site_files. No credits were spent.`);
    const took = await takeCode(env, agent, share, -1, 'mcp');
    if (!took.ok) throw new ToolError(`Not enough credits: ${share.domain}'s whole code costs ${cr(took.cost)}, and ${creditLine(took)} One section's code is ${cr(SECTION_COST)} with get_section_code. More credits: ${origin}/pricing`);
    let room = MAX_TEXT;
    const out = paths.map((p) => {
      const f = byPath.get(p);
      if (!f) return `--- ${p}\n(not in this site's code)`;
      if (f.text === null) return `--- ${p}\n(binary or too large to show: download the code from ${origin}/s/${share.id}#code)`;
      const body = f.text.length > room ? `${f.text.slice(0, Math.max(0, room))}\n(cut here: the answer is full; read this file again on its own)` : f.text;
      room -= body.length;
      return `--- ${p}\n${body}`;
    });
    const head = took.charged ? `Took ${share.domain}'s code for ${cr(took.charged)}; it is open to you for ${OWN_DAYS} days. ${creditLine(took)}` : `${share.domain}'s code is open to you: no credits spent.`;
    return text(`${head}\nThis rebuild is for study and reference. Replace the original's images, fonts, text and logos before you publish anything made from it (${origin}/terms).\n\n${out.join('\n\n')}`);
  }
  if (name === 'get_credits') {
    const c = await creditsOf(env, agent);
    return text(creditLine(c), { plan: c.plan, left: c.left, monthly: c.monthly, extra: c.extra, allowance: c.allowance, renews: new Date(c.resets).toISOString() });
  }
  return null;
}

async function rpc(msg, ctx) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return { jsonrpc: '2.0', id: msg && msg.id !== undefined ? msg.id : null, error: { code: -32600, message: 'Invalid request' } };
  const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } });
  if (msg.id === undefined) return null; // a notification
  const p = msg.params || {};
  if (msg.method === 'initialize') {
    return reply({
      protocolVersion: PROTOCOLS.includes(p.protocolVersion) ? p.protocolVersion : PROTOCOLS[1],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'mori', title: 'mori', version: '1.0.0', websiteUrl: `${ctx.origin}/mcp` },
      instructions: INSTRUCTIONS,
    });
  }
  if (msg.method === 'ping') return reply({});
  if (msg.method === 'tools/list') return reply({ tools: TOOLS });
  if (msg.method === 'tools/call') {
    try {
      const out = await callTool(p.name, p.arguments, ctx);
      return out ? reply(out) : fail(-32602, `Unknown tool: ${p.name}`);
    } catch (e) {
      if (e instanceof ToolError) return reply({ content: [{ type: 'text', text: e.message }], isError: true });
      console.error(e);
      return reply({ content: [{ type: 'text', text: 'mori failed to answer: try again in a moment.' }], isError: true });
    }
  }
  if (msg.method === 'resources/list') return reply({ resources: [] });
  if (msg.method === 'prompts/list') return reply({ prompts: [] });
  return fail(-32601, `Method not found: ${msg.method}`);
}

async function mcp(req, env, url, deps) {
  const origin = originOf(env, url);
  if (req.method !== 'POST') return json({ error: 'POST JSON-RPC messages here' }, 405, { allow: 'POST, OPTIONS' });
  const agent = await agentOf(req, env);
  if (!agent) {
    return json({ jsonrpc: '2.0', id: null, error: { code: -32001, message: `Sign in to mori to use it: connect ${origin}/mcp from your agent.` } }, 401,
      { 'www-authenticate': `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource", scope="mori"` });
  }
  const body = await req.json().catch(() => undefined);
  if (body === undefined) return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400);
  const ctx = { env, agent, origin, deps };
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => rpc(m, ctx)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  const out = await rpc(body, ctx);
  return out ? json(out) : new Response(null, { status: 202, headers: CORS });
}

// Everything under /mcp, /oauth and the OAuth discovery documents. Returns null for a GET of /mcp from a browser: that is the page.
export async function oauthRoute(req, env, url, { member, sameOrigin, deps }) {
  const p = url.pathname;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (p === '/mcp') {
    if (req.method === 'GET' && !(req.headers.get('accept') || '').includes('text/event-stream')) return null;
    return mcp(req, env, url, deps);
  }
  if (p.startsWith('/.well-known/oauth-')) return req.method === 'GET' ? metadata(env, url) : json({ error: 'method not allowed' }, 405);
  if (p === '/oauth/register' && req.method === 'POST') return register(req, env);
  if (p === '/oauth/token' && req.method === 'POST') return token(req, env);
  if (p === '/oauth/revoke' && req.method === 'POST') return revoke(req, env);
  if (p === '/oauth/authorize' && (req.method === 'GET' || req.method === 'POST')) return authorize(req, env, url, member, sameOrigin);
  return json({ error: 'not found' }, 404);
}
