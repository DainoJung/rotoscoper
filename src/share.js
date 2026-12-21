const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { spawnSync } = require('child_process');
const { launch, parseViewport } = require('./browser.js');
const { findSections, scrollThrough } = require('./section-geometry.js');

const GALLERY = 'https://mori.now';
const TERMS = `${GALLERY}/terms`;
const NOTICE_FILE = 'ROTOSCOPER-NOTICE.md';
const os = require('os');
// What the original site is, as the gallery files it. Keep in step with the gallery's CATEGORIES.
const CATEGORIES = ['ai', 'saas', 'devtools', 'finance', 'crypto', 'commerce', 'agency', 'portfolio', 'health', 'education', 'media', 'travel', 'food', 'realestate', 'nonprofit', 'events', 'other'];
const zlib = require('zlib');

const noticeText = (original) => `# A rebuild, for study and reference

This is a rebuild of ${original}, made with rotoscoper (https://github.com/DainoJung/rotoscoper) and shared on the rotoscoper gallery (${GALLERY}).

The original's design, images, fonts, videos, text and logos belong to its owners: nothing here gives you a right to them. Use this code to study how the page is built and how it moves, and replace all of them with your own before you publish anything made from it.

Terms: ${TERMS}
`;
const SKIP_DIRS = new Set(['node_modules', '.git', '.next', '.nuxt', '.output', '.svelte-kit', '.vercel', '.netlify', '.turbo', '.cache', '.parcel-cache', 'dist', 'build', 'out', 'coverage', '.roto-share', '.claude', '.idea', '.vscode']);
const SECRET = [/^\.env(\..*)?$/, /\.(pem|key|p12|pfx|keystore|jks)$/i, /^id_(rsa|ed25519|ecdsa|dsa)/, /^\.npmrc$/, /^\.netrc$/, /^\.pypirc$/, /credentials.*\.json$/i, /secrets?\.(json|ya?ml|toml)$/i, /service-account.*\.json$/i, /^\.dev\.vars$/, /\.sqlite3?$/, /\.db$/, /^\.DS_Store$/];
const KEEP = [/^\.env\.example$/, /^\.env\.sample$/];
const LIMITS = { code: 60 * 2 ** 20, sections: 30, source: 300 * 1024, sources: 8 * 2 ** 20, siteFiles: 3000, siteFile: 25 * 2 ** 20, logo: 256 * 1024 };

const isSecret = (name) => !KEEP.some((r) => r.test(name)) && SECRET.some((r) => r.test(name));
const skipped = (rel) => rel.split('/').some((part, i, all) => (i < all.length - 1 ? SKIP_DIRS.has(part) : isSecret(part)));

function gitFiles(dir) {
  const r = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '.'], { cwd: dir, encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  return r.stdout.split('\0').filter(Boolean);
}

function walk(dir, rel = '') {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(dir, p);
    return e.isFile() ? [p] : [];
  });
}

function codeFiles(dir) {
  const listed = gitFiles(dir) || walk(dir);
  return listed.filter((rel) => !skipped(rel) && fs.existsSync(path.join(dir, rel)) && fs.statSync(path.join(dir, rel)).isFile()).sort();
}

function packCode(dir, files, out, notice = null) {
  if (!files.length) throw new Error(`no files to share in ${dir}`);
  const sizes = files.map((f) => [f, fs.statSync(path.join(dir, f)).size]);
  const list = `${out}.list`;
  fs.writeFileSync(list, files.join('\0'));
  const extra = notice ? fs.mkdtempSync(path.join(os.tmpdir(), 'roto-notice-')) : null;
  if (extra) fs.writeFileSync(path.join(extra, NOTICE_FILE), notice);
  const plain = `${out}.tar`;
  let r = spawnSync('tar', ['-cf', plain, '-C', dir, '--null', '-T', list], { encoding: 'utf8' });
  if (!r.error && r.status === 0 && extra) r = spawnSync('tar', ['-rf', plain, '-C', extra, NOTICE_FILE], { encoding: 'utf8' });
  if (!r.error && r.status === 0) fs.writeFileSync(out, zlib.gzipSync(fs.readFileSync(plain)));
  fs.rmSync(list, { force: true });
  fs.rmSync(plain, { force: true });
  if (extra) fs.rmSync(extra, { recursive: true, force: true });
  if (r.error || r.status !== 0) throw new Error(`tar failed: ${(r.stderr || (r.error && r.error.message) || '').trim()}`);
  const packed = fs.statSync(out).size;
  if (packed > LIMITS.code) {
    fs.rmSync(out, { force: true });
    const big = sizes.sort((a, b) => b[1] - a[1]).slice(0, 5);
    throw new Error(`the code packs to ${mb(packed)}, over the ${mb(LIMITS.code)} limit. Largest files:\n${big.map(([f, s]) => `  ${mb(s)}  ${f}`).join('\n')}`);
  }
  return { files: files.length + (notice ? 1 : 0), bytes: sizes.reduce((n, [, s]) => n + s, 0) + (notice ? Buffer.byteLength(notice) : 0) };
}

const mb = (n) => `${(n / 2 ** 20).toFixed(1)} MB`;

const isText = (buf) => !buf.subarray(0, 8000).includes(0);

function sourceIndex(dir, files) {
  let total = 0;
  return {
    files: files.map((rel) => {
      const size = fs.statSync(path.join(dir, rel)).size;
      if (size > LIMITS.source || total + size > LIMITS.sources) return { path: rel, size, text: null };
      const buf = fs.readFileSync(path.join(dir, rel));
      if (!isText(buf)) return { path: rel, size, text: null };
      total += size;
      return { path: rel, size, text: buf.toString('utf8') };
    }),
  };
}

const MARKED = '[data-roto-kind]:not([data-roto-kind] [data-roto-kind])';

async function sectionsOf(page, sectionSelector) {
  await page.evaluate(scrollThrough, {});
  const marked = !sectionSelector && (await page.evaluate((sel) => document.querySelectorAll(sel).length, MARKED)) > 0;
  const { paths } = await page.evaluate(findSections, { sectionSelector, minWidthRatio: 0.5 });
  const own = marked ? (await page.evaluate(findSections, { sectionSelector: MARKED, minWidthRatio: 0 })).paths : [];
  const found = await describeSections(page, [...own, ...paths]);
  const overlap = (a, b) => Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const mine = found.slice(0, own.length).filter(Boolean);
  const rest = found.slice(own.length).filter((s) => s && !mine.some((m) => overlap(m, s) > Math.min(m.h, s.h) * 0.5));
  const sections = [...mine, ...rest].filter((s) => s.h >= 120).sort((a, b) => a.y - b.y).slice(0, LIMITS.sections);
  if (sections[0] && !sections[0].guess) sections[0].guess = 'hero';
  return sections;
}

async function describeSections(page, paths) {
  return page.evaluate((list) => {
    function guessKind(s) {
      const text = (s.innerText || '').replace(/\s+/g, ' ');
      const count = (sel) => s.querySelectorAll(sel).length;
      if (s.tagName === 'FOOTER' || s.closest('footer') || (s.querySelector('footer')?.offsetHeight || 0) > s.offsetHeight * 0.6) return 'footer';
      if ((text.match(/[$€£¥₩]\s?\d|\d\s?(\/\s?mo|\/\s?month|per month|\/\s?yr|\/\s?year)/gi) || []).length >= 2) return 'pricing';
      if (count('details') >= 2 || count('[aria-expanded]') >= 3) return 'faq';
      if (count('form input:not([type=hidden]):not([type=search]), form textarea') >= 2) return 'contact';
      const big = [...s.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^[$€£]?\d[\d,.]*\s?[A-Za-z%+×]{0,4}\+?$/.test(e.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) >= 32);
      if (big.length >= 3) return 'stats';
      if (count('img, svg') >= 5 && text.length < 160) return 'logos';
      if (count('blockquote') >= 1 || (text.match(/[“”"]/g) || []).length >= 4) return 'testimonials';
      return null;
    }
    return list.map((p) => {
      const s = p.reduce((e, n) => (e ? e.children[n] : null), document.body);
      if (!s) return null;
      const r = s.getBoundingClientRect();
      const heading = s.querySelector('h1, h2, h3');
      const words = heading ? heading.textContent.replace(/\s+/g, ' ').trim() : '';
      const name = s.getAttribute('data-framer-name') || s.getAttribute('aria-label') || words || s.id || s.tagName.toLowerCase();
      const kind = (s.getAttribute('data-roto-kind') || '').trim().toLowerCase() || null;
      return { name: name.slice(0, 60), y: Math.round(r.top + scrollY), h: Math.round(r.height), path: p, kind, guess: guessKind(s) };
    });
  }, paths);
}

function hideOutside(path) {
  const own = path.reduce((e, i) => (e ? e.children[i] : null), document.body);
  if (!own) return;
  for (const el of document.querySelectorAll('body *')) {
    const position = getComputedStyle(el).position;
    if (position !== 'fixed' && position !== 'sticky') continue;
    if (own.contains(el) || el.contains(own) || el.getBoundingClientRect().height > innerHeight * 0.6) continue;
    el.setAttribute('data-roto-hidden', el.style.getPropertyValue('visibility'));
    el.style.setProperty('visibility', 'hidden', 'important');
  }
}

function showAgain() {
  for (const el of document.querySelectorAll('[data-roto-hidden]')) {
    el.style.setProperty('visibility', el.getAttribute('data-roto-hidden'));
    el.removeAttribute('data-roto-hidden');
  }
}

async function shootSections(page, sections, vp, out, settleMs) {
  for (const [i, s] of sections.entries()) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), s.y);
    await page.waitForTimeout(settleMs);
    if (s.path) await page.evaluate(hideOutside, s.path);
    const top = await page.evaluate((y) => y - scrollY, s.y);
    const file = path.join(out, `section-${i}.jpg`);
    if (top >= 0 && top < vp.height) {
      await page.screenshot({ path: file, type: 'jpeg', quality: 82, clip: { x: 0, y: top, width: vp.width, height: Math.min(s.h, vp.height - top) } });
    } else {
      await page.screenshot({ path: file, type: 'jpeg', quality: 82, fullPage: true, clip: { x: 0, y: s.y, width: vp.width, height: Math.min(s.h, vp.height) } });
    }
    await page.evaluate(showAgain);
  }
}

const VITE_CLIENT = `import '/@vite/env';
const styles = new Map();
const noop = () => {};
export function createHotContext() { return { data: {}, accept: noop, acceptExports: noop, dispose: noop, prune: noop, invalidate: noop, decline: noop, on: noop, off: noop, send: noop }; }
export function updateStyle(id, css) { let s = styles.get(id); if (!s) { s = document.createElement('style'); s.setAttribute('data-vite-dev-id', id); document.head.appendChild(s); styles.set(id, s); } s.textContent = css; }
export function removeStyle(id) { const s = styles.get(id); if (s) { s.remove(); styles.delete(id); } }
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`;

const TEXTUAL = /^(text\/|application\/(javascript|json|xml|manifest\+json|ld\+json)|image\/svg\+xml)/;
const keyOf = (p) => crypto.createHash('sha256').update(p).digest('hex').slice(0, 32);

function withoutOrigin(buf, type, origin) {
  if (!TEXTUAL.test(type)) return buf;
  const host = new URL(origin).host;
  const text = buf.toString('utf8').split(origin).join('').split(`//${host}`).join('');
  return Buffer.from(text, 'utf8');
}

async function snapshot(context, page, rebuild, out) {
  const origin = new URL(rebuild).origin;
  const seen = new Map();
  page.on('response', (res) => {
    const req = res.request();
    const u = new URL(res.url());
    if (u.origin !== origin || req.method() !== 'GET' || (res.status() >= 300 && res.status() < 400)) return;
    const p = u.pathname + u.search;
    const style = req.resourceType() === 'stylesheet';
    const id = style && [...seen.values()].some((e) => e.path === p && !e.style) ? `${p} style` : p;
    if (!style && seen.has(p) && seen.get(p).style) seen.set(`${p} style`, seen.get(p));
    seen.set(id, {
      path: p,
      style,
      status: res.status(),
      type: (res.headers()['content-type'] || 'application/octet-stream').split(';')[0].trim(),
      headers: req.headers(),
      body: res.status() === 200 ? res.body().catch(() => null) : Promise.resolve(null),
    });
  });
  await page.goto(rebuild, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(scrollThrough, {});
  await page.waitForTimeout(1000);
  if ([...seen.keys()].some((p) => p.split('?')[0] === '/@vite/client') && !seen.has('/@vite/env')) {
    seen.set('/@vite/env', { path: '/@vite/env', style: false, status: 200, type: 'text/javascript', headers: {}, body: Promise.resolve(null) });
  }
  const entry = new URL(rebuild).pathname + new URL(rebuild).search;
  if (!seen.has(entry)) throw new Error(`${rebuild} did not load as a page`);
  if (seen.size > LIMITS.siteFiles) throw new Error(`the page loads ${seen.size} files, over the ${LIMITS.siteFiles} limit: share a production build`);
  fs.mkdirSync(path.join(out, 'site'), { recursive: true });
  const files = [];
  for (const [id, e] of seen) {
    let body = await e.body, type = e.type;
    if (e.path.split('?')[0] === '/@vite/client') {
      body = Buffer.from(VITE_CLIENT);
      type = 'text/javascript';
    } else if (!body) {
      const headers = Object.fromEntries(Object.entries(e.headers).filter(([k]) => /^(accept|sec-fetch-dest)$/i.test(k)));
      const res = await context.request.get(origin + e.path, { headers, failOnStatusCode: false, maxRedirects: 0 });
      if (res.status() !== 200) continue;
      type = (res.headers()['content-type'] || type).split(';')[0].trim();
      body = await res.body();
    }
    body = withoutOrigin(body, type, origin);
    if (body.length > LIMITS.siteFile) throw new Error(`${e.path} is ${mb(body.length)}, over the ${mb(LIMITS.siteFile)} limit for one file`);
    const key = keyOf(id);
    fs.writeFileSync(path.join(out, 'site', key), body);
    files.push({ path: id, key, type, size: body.length });
  }
  return { entry, files };
}


// The site's own name and icon, read from the original's <head> (the rebuild's when the original can't be reached),
// so the gallery can show "Kaviyan" with its mark instead of a bare domain. The icon is drawn once to a 128px PNG.
const READ_HEAD = () => {
  const meta = (sel) => ((document.querySelector(sel) || {}).content || '').trim();
  const icons = [...document.querySelectorAll('link[rel~="icon"], link[rel~="apple-touch-icon"], link[rel~="apple-touch-icon-precomposed"]')]
    .map((l) => ({ href: l.href, apple: /apple/.test(l.rel), sizes: (l.getAttribute('sizes') || '').toLowerCase(), type: l.type || '' }));
  return {
    name: meta('meta[property="og:site_name"]') || meta('meta[name="application-name"]') || meta('meta[name="apple-mobile-web-app-title"]'),
    title: document.title || '',
    description: meta('meta[property="og:description"]') || meta('meta[name="description"]'),
    icons,
    fallback: new URL('/favicon.ico', location.href).href,
  };
};

const iconScore = (i) => {
  if (/svg/.test(i.type) || /\.svg(\?|$)/.test(i.href) || i.sizes === 'any') return 512;
  const sides = (i.sizes.match(/\d+/g) || []).map(Number);
  return sides.length ? Math.max(...sides) : i.apple ? 180 : 32;
};

// A site's name and its one-line pitch, from its own <title>, og:site_name and description: "Mobbin — UI & UX design inspiration for mobile & web apps".
function namesOf({ name: given = '', title = '', description = '' }, domain) {
  const clean = (v) => String(v || '').replace(/\s+/g, ' ').trim();
  const flat = (v) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
  const host = flat(domain);
  const parts = clean(title).split(/\s+[|\-–—·•]\s+|:\s+/).map(clean).filter(Boolean);
  let name = clean(given).length <= 40 ? clean(given) : '';
  const isName = (p) => (name && flat(p) === flat(name)) || (p.split(' ').length <= 3 && flat(p).length >= 3 && host.includes(flat(p)));
  if (!name) name = parts.find(isName) || (parts.length > 1 && parts[0].length <= 30 ? parts[0] : '');
  const rest = parts.length > 1 || (parts.length === 1 && isName(parts[0])) ? parts.filter((p) => !isName(p) && flat(p) !== flat(name)) : [];
  let tagline = rest.sort((a, b) => b.length - a.length)[0] || '';
  if (!tagline) {
    const first = clean(description).split(/(?<=[.!?])\s/)[0] || '';
    if (first.length <= 90) tagline = first.replace(/[.!]$/, '');
  }
  return { name: name.slice(0, 60) || null, tagline: tagline.length <= 100 ? tagline || null : null };
}

async function drawIcon(context, candidates) {
  const page = await context.newPage();
  try {
    for (const href of candidates) {
      if (!/^https?:/.test(href)) continue;
      await page.setContent('<html><body style="margin:0;background:transparent"><img id="i" style="display:block;width:128px;height:128px;object-fit:contain"></body></html>');
      const ok = await page.evaluate(async (src) => {
        const img = document.getElementById('i');
        img.src = src;
        try {
          await Promise.race([img.decode(), new Promise((_, no) => setTimeout(no, 8000))]);
        } catch {
          return false;
        }
        return img.naturalWidth >= 16;
      }, href);
      if (ok) return await page.locator('#i').screenshot({ omitBackground: true, type: 'png' });
    }
    return null;
  } finally {
    await page.close();
  }
}

async function brandOf(context, original, own, out) {
  const domain = new URL(original || 'http://x/').hostname.replace(/^www\./, '');
  let theirs = null;
  if (original) {
    const page = await context.newPage();
    try {
      await page.goto(original, { waitUntil: 'domcontentloaded', timeout: 20000 });
      theirs = await page.evaluate(READ_HEAD);
    } catch {
      theirs = null;
    } finally {
      await page.close();
    }
  }
  const heads = [theirs, own].filter(Boolean);
  // The rebuild's own title is often the agent's ("... rebuild for study"), so it only names the site, never pitches it.
  const told = heads.map((h) => namesOf(h === own && /rebuild|clone|copy|test/i.test(h.title) ? { ...h, title: '' } : h, domain));
  const name = told.map((t) => t.name).find(Boolean) || null;
  const tagline = told.map((t) => t.tagline).find(Boolean) || null;
  const candidates = heads.flatMap((h) => [...h.icons].sort((a, b) => iconScore(b) - iconScore(a)).map((i) => i.href).concat(h.fallback));
  let logo = null;
  try {
    const png = await drawIcon(context, [...new Set(candidates)]);
    if (png && png.length <= LIMITS.logo) {
      fs.writeFileSync(path.join(out, 'logo.png'), png);
      logo = 'logo.png';
    }
  } catch {
    logo = null;
  }
  return { name, tagline, logo };
}

const PACKED = /^(manifest\.json|code\.tar\.gz(\.list|\.tar)?|code\.json|section-\d+\.jpg|logo\.png|site)$/;

function clearOut(out) {
  if (fs.existsSync(out)) {
    if (fs.readdirSync(out).some((f) => !PACKED.test(f))) throw new Error(`${out} already holds other files: choose another --out`);
    fs.rmSync(out, { recursive: true, force: true });
  }
  fs.mkdirSync(out, { recursive: true });
}

function cleanCategory(value, from) {
  if (value === null || value === undefined || value === '') return null;
  const v = String(value).trim().toLowerCase();
  if (!CATEGORIES.includes(v)) throw new Error(`${from} "${value}" is not a category: use one of ${CATEGORIES.join(', ')}`);
  return v;
}

async function buildPack({ dir, original, rebuild, out, viewport = 'desktop', sectionSelector = null, settleMs = 1000, version = null, category = null, lookup = true }) {
  const parsed = new URL(original);
  let chosen = cleanCategory(category, '--category');
  if (!/^https?:$/.test(parsed.protocol)) throw new Error(`--url takes the original's http(s) address, not "${original}"`);
  if (!/^https?:$/.test(new URL(rebuild).protocol)) throw new Error(`--rebuild takes the address the rebuild runs at, such as http://localhost:5173, not "${rebuild}"`);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`${dir} is not a folder`);
  const vp = parseViewport(viewport);
  clearOut(out);
  const listed = codeFiles(dir);
  const notice = noticeText(parsed.href);
  const code = packCode(dir, listed, path.join(out, 'code.tar.gz'), notice);
  const index = sourceIndex(dir, listed);
  fs.writeFileSync(path.join(out, 'code.json'), JSON.stringify({ files: [{ path: NOTICE_FILE, size: Buffer.byteLength(notice), text: notice }, ...index.files] }));
  const browser = await launch();
  let sections, title, site, brand;
  try {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
    const page = await context.newPage();
    site = await snapshot(context, page, rebuild, out);
    title = (await page.title()).slice(0, 120);
    const own = await page.evaluate(READ_HEAD);
    const marked = await page.evaluate(() => (document.querySelector('[data-roto-category]') || { getAttribute: () => null }).getAttribute('data-roto-category'));
    if (!chosen && marked) {
      try {
        chosen = cleanCategory(marked, 'data-roto-category');
      } catch (e) {
        process.stderr.write(`${e.message}; the gallery will guess it.\n`);
      }
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    sections = await sectionsOf(page, sectionSelector);
    if (!sections.length) {
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      sections = [{ name: 'page', y: 0, h }];
    }
    await shootSections(page, sections, vp, out, settleMs);
    brand = await brandOf(context, lookup ? parsed.href : null, own, out);
    await context.close();
  } finally {
    await browser.close();
  }
  const manifest = {
    format: 2,
    original: parsed.href,
    title,
    ...(brand.name ? { name: brand.name } : {}),
    ...(brand.tagline ? { tagline: brand.tagline } : {}),
    ...(brand.logo ? { logo: brand.logo } : {}),
    viewport: `${vp.width}x${vp.height}`,
    cli: version,
    code: { file: 'code.tar.gz', files: code.files, bytes: code.bytes },
    ...(chosen ? { category: chosen } : {}),
    terms: TERMS,
    source: 'code.json',
    sections: sections.map((s, i) => ({ name: s.name, y: s.y, h: s.h, shot: `section-${i}.jpg`, ...(s.kind ? { kind: s.kind } : {}), ...(s.guess ? { guess: s.guess } : {}) })),
    site,
  };
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

function packFiles(out, manifest) {
  const named = ['code.tar.gz', manifest.source, ...manifest.sections.map((s) => s.shot), ...(manifest.logo ? [manifest.logo] : [])].map((name) => ({ name, size: fs.statSync(path.join(out, name)).size }));
  return [...named, ...manifest.site.files.map((f) => ({ name: `site/${f.key}`, size: f.size }))];
}

const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.gz': 'application/gzip' };

async function upload(out, { endpoint = process.env.ROTO_GALLERY_URL || GALLERY, fetchImpl = fetch, parallel = 6, tries = 4, waitMs = 1000 } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
  const files = packFiles(out, manifest);
  const types = new Map(manifest.site.files.map((f) => [`site/${f.key}`, f.type]));
  const reach = async (url, init) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await fetchImpl(url, init);
      } catch (err) {
        if (attempt >= tries) throw err;
        await new Promise((r) => setTimeout(r, waitMs * attempt));
      }
    }
  };
  const call = async (url, init) => {
    const res = await reach(url, init);
    const body = await res.text();
    if (!res.ok) throw new Error(`the gallery refused ${init.method} ${new URL(url).pathname}: ${res.status} ${body.slice(0, 300)}`);
    return body ? JSON.parse(body) : {};
  };
  const base = endpoint.replace(/\/$/, '');
  const made = await call(`${base}/api/shares`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ manifest, files }) });
  const auth = { authorization: `Bearer ${made.token}` };
  const put = (f) => {
    const type = types.get(f.name) || TYPES[path.extname(f.name)] || 'application/octet-stream';
    return call(`${base}/api/shares/${made.id}/files/${f.name}`, { method: 'PUT', headers: { ...auth, 'content-type': type }, body: fs.readFileSync(path.join(out, f.name)) });
  };
  const [code, ...rest] = files;
  await put(code);
  const send = async () => {
    for (let f = rest.shift(); f; f = rest.shift()) await put(f);
  };
  await Promise.all(Array.from({ length: Math.min(parallel, rest.length) }, send));
  await call(`${base}/api/shares/${made.id}/finish`, { method: 'POST', headers: auth });
  return { id: made.id, url: `${base}/s/${made.id}` };
}

function describe(out, manifest) {
  const files = packFiles(out, manifest);
  const total = files.reduce((n, f) => n + f.size, 0);
  return [
    `Pack in ${out} (${mb(total)}):`,
    `  the page as it runs (${manifest.site.files.length} files), so the gallery can show it live`,
    `  ${manifest.sections.length} sections, each with a screenshot${manifest.category ? `, filed under ${manifest.category}` : ''}`,
    `  the code: ${manifest.code.files} files, ${mb(manifest.code.bytes)} (.env files, keys and node_modules are left out)`,
    `  the original's address: ${manifest.original}${manifest.name ? `, shown as ${manifest.name}` : ''}${manifest.logo ? ' with its icon' : ''}`,
    `It goes public only after review, and a site's owner can have it taken down. Terms: ${TERMS}`,
  ].join('\n');
}

module.exports = { namesOf, CATEGORIES, buildPack, upload, describe, sectionsOf, codeFiles, packCode, packFiles, sourceIndex, isSecret, keyOf, GALLERY, TERMS, NOTICE_FILE, LIMITS };
