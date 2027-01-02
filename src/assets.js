/**
 * assets.js
 * Download every file a page draws with: images at the largest size the page
 * offers, the fonts it loads with their @font-face family, weight and style,
 * and its videos. Write a manifest that maps each original URL to its local
 * file and web path, with where and how the page shows it (size, fit,
 * position, CSS variable), so the rebuild puts each one back the same way.
 *
 * Files are named by what the server says they are: a CDN can send AVIF for a
 * URL ending in .png. Each name ends in a short hash of the source URL, so two
 * pages' hero.jpg never overwrite each other in one folder and a re-run keeps
 * every name.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { scrollPage } = require('./section-geometry.js');
const { imageInventory } = require('./image-inventory.js');

const TYPES = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif',
  'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'font/woff2': 'woff2', 'font/woff': 'woff', 'font/ttf': 'ttf',
  'font/otf': 'otf', 'application/font-woff2': 'woff2', 'application/font-woff': 'woff', 'application/x-font-ttf': 'ttf',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
};

function extFor(contentType, url) {
  const type = String(contentType || '').split(';')[0].trim().toLowerCase();
  if (TYPES[type]) return TYPES[type];
  const m = new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i);
  return m ? m[1].toLowerCase() : 'bin';
}

function baseName(url) {
  const last = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'file');
  return last.replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'file';
}

const shortHash = (value) => crypto.createHash('sha256').update(value).digest('hex').slice(0, 8);

function fileName(source, ext, base = baseName(source)) {
  return `${base}-${shortHash(source)}.${ext}`;
}

function webPath(file) {
  const rel = path.relative(process.cwd(), file).split(path.sep).join('/');
  return rel.startsWith('public/') ? `/${rel.slice('public/'.length)}` : rel;
}

function fontFaces() {
  const out = [];
  const walk = (rules, base) => {
    for (const r of rules) {
      if (r.cssRules) walk(r.cssRules, base);
      if (!(r instanceof CSSFontFaceRule)) continue;
      const src = r.style.getPropertyValue('src');
      const urls = [...src.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'))
        .map((u) => new URL(u, base).href);
      out.push({
        family: r.style.getPropertyValue('font-family').replace(/["']/g, '').trim(),
        weight: r.style.getPropertyValue('font-weight') || '400',
        style: r.style.getPropertyValue('font-style') || 'normal',
        unicodeRange: r.style.getPropertyValue('unicode-range') || null,
        urls,
      });
    }
  };
  for (const sheet of document.styleSheets) {
    try { walk(sheet.cssRules, sheet.href || location.href); } catch (_) { /* cross-origin sheet: its fonts are caught as requests */ }
  }
  return out;
}

function videoList() {
  // Players such as <mux-video> keep their <video> in a shadow root.
  const all = (root) => [...root.querySelectorAll('*')].flatMap((e) => [...(e.localName === 'video' ? [e] : []), ...(e.shadowRoot ? all(e.shadowRoot) : [])]);
  return all(document).map((v) => {
    const r = v.getBoundingClientRect();
    const st = getComputedStyle(v);
    return {
      url: (v.currentSrc || v.src || (v.querySelector('source') || {}).src || '').split('#')[0] || null, // #t=0.01 is the same file
      poster: v.poster || null,
      rendered: [Math.round(r.width), Math.round(r.height)],
      fit: st.objectFit, position: st.objectPosition,
      autoplay: v.autoplay, loop: v.loop, muted: v.muted, playsInline: v.playsInline,
    };
  }).filter((v) => v.url);
}

const DOWNLOAD_MS = 120000;

// `request`, when given, is the page's own request context: it sends the sign-in cookies with each download.
async function download(url, dir, referer, request = null) {
  if (url.startsWith('data:')) {
    const m = url.match(/^data:([^;,]+)(;base64)?,(.*)$/s);
    if (!m) throw new Error('unreadable data URL');
    const body = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]));
    return save(body, fileName(url, extFor(m[1], 'data:x'), 'inline'), dir);
  }
  const headers = { 'User-Agent': 'Mozilla/5.0 rotoscoper', Referer: referer, Accept: '*/*' };
  if (request) {
    const res = await request.get(url, { headers, timeout: DOWNLOAD_MS });
    if (!res.ok()) throw new Error(`HTTP ${res.status()}`);
    return save(await res.body(), fileName(url, extFor(res.headers()['content-type'], url)), dir);
  }
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(DOWNLOAD_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = Buffer.from(await res.arrayBuffer());
  return save(body, fileName(url, extFor(res.headers.get('content-type'), url)), dir);
}

function save(body, name, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const full = path.join(dir, name);
  fs.writeFileSync(full, body);
  return { file: full, href: webPath(full), bytes: body.length };
}

const isJson = (r) => /^(fetch|xhr)$/.test(r.request().resourceType()) && r.ok() && (/json/.test(r.headers()['content-type'] || '') || /\.json(\?|$)/i.test(r.url()));

// A Lottie file is plain JSON: known by what is in it, not by its name.
function isLottie(text) {
  try { const j = JSON.parse(text); return Boolean(j && Array.isArray(j.layers) && j.fr && j.op !== undefined); } catch (_) { return false; }
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

async function collectAssets(openPage, browser, url, { viewport = 'desktop', sectionSelector = 'body', dir = 'public/assets', storageState = null, hide = null, loadedFontsOnly = false } = {}) {
  const requested = { font: new Set(), media: new Set(), playlist: new Set(), scene: new Set() };
  const reading = [];
  const page = await openPage(browser, url, {
    viewport, waitMs: 1500, storageState, hide,
    beforeGoto: (p) => p.on('response', (r) => { if (isJson(r)) reading.push(r.text().then((t) => { if (isLottie(t)) requested.scene.add(r.url()); }).catch(() => {})); }).on('request', (r) => { if (/\.(m3u8|mpd)(\?|$)/i.test(r.url())) requested.playlist.add(r.url()); else if (/\.(lottie|riv|glb|gltf|splinecode)(\?|$)/i.test(r.url())) requested.scene.add(r.url()); else if (requested[r.resourceType()]) requested[r.resourceType()].add(r.url()); }),
  });
  await scrollPage(page);
  if (loadedFontsOnly) await page.waitForTimeout(1500); // a player asks for its file once it is on the screen
  // A response the site keeps open never ends: what has arrived by now is enough.
  await Promise.race([Promise.all(reading), page.waitForTimeout(5000)]);
  const inventory = await page.evaluate(imageInventory, { sectionSelector });
  const faces = await page.evaluate(fontFaces);
  const found = await page.evaluate(videoList);
  const videos = found.filter((v) => !v.url.startsWith('blob:'));
  // Signed in, the files are downloaded through the page's context so they carry its cookies; it closes after.
  const context = page.context(), landed = page.url();
  const request = storageState ? context.request : null;
  if (!request) await context.close();
  try {
    const failed = [];
    // A stream fed by a script has no file to download; its playlist does, when the page asked for one.
    const streamed = found.filter((v) => v.url.startsWith('blob:'));
    const playlists = [...requested.playlist];
    for (const v of streamed) failed.push(`a streamed video, ${v.rendered.join('x')}${v.poster ? `, poster ${v.poster}` : ''}: no file to download${playlists.length ? ', see the playlists' : ''}`);
    for (const u of streamed.length ? playlists : []) failed.push(`${u}: a stream's playlist (ffmpeg -i <url> -c copy out.mp4 saves it)`);
    const fetchOne = async (u, kind) => {
      try { return await download(u, path.join(dir, kind), url, request); } catch (e) { failed.push(`${u}: ${e.message}`); return null; }
    };

    // url(#shape) is a drawing inside the page, not a file.
    const here = (u) => /#/.test(u) && [url, landed].some((p) => u.split('#')[0] === p.split('#')[0]);
    const images = (await pool(inventory.images.filter((im) => !here(im.url) && !(im.natural && im.natural[0] <= 2 && im.natural[1] <= 2)), 6, async (im) => ({ ...im, ...(await fetchOne(im.url, 'images')) })))
      .filter((im) => im.file);
    // A stylesheet can name sixty faces where the page draws with three.
    const fontUrls = [...new Set([...(loadedFontsOnly && requested.font.size ? [] : faces.flatMap((f) => f.urls.slice(0, 1))), ...requested.font])];
    const fontFiles = new Map((await pool(fontUrls, 6, async (u) => [u, await fetchOne(u, 'fonts')])).filter(([, f]) => f));
    const fonts = fontUrls.filter((u) => fontFiles.has(u)).map((u) => {
      const face = faces.find((f) => f.urls.includes(u));
      return { url: u, ...fontFiles.get(u), family: face ? face.family : null, weight: face ? face.weight : null, style: face ? face.style : null, unicodeRange: face ? face.unicodeRange : null };
    });
    const videoUrls = [...new Set([...videos.map((v) => v.url), ...requested.media])];
    const videoFiles = new Map((await pool(videoUrls, 3, async (u) => [u, await fetchOne(u, 'videos')])).filter(([, f]) => f));
    const videoEntries = videoUrls.filter((u) => videoFiles.has(u))
      .map((u) => ({ url: u, ...videoFiles.get(u), ...(videos.find((v) => v.url === u) || {}) }));

    // Animations and 3D scenes a player loads: Lottie, Rive, glTF, Spline.
    const scenes = (await pool([...requested.scene], 3, async (u) => ({ url: u, ...(await fetchOne(u, 'scenes')) }))).filter((f) => f.file);

    return { page: url, viewport: inventory.viewport, section: sectionSelector, images, fonts, videos: videoEntries, ...(scenes.length ? { scenes } : {}), failed };
  } finally {
    if (request) await context.close();
  }
}

function summary(manifest) {
  const mb = (list) => (list.reduce((n, x) => n + (x.bytes || 0), 0) / 1e6).toFixed(1);
  const lines = [
    `images  ${manifest.images.length} (${mb(manifest.images)} MB)`,
    `fonts   ${manifest.fonts.length} (${mb(manifest.fonts)} MB): ${[...new Set(manifest.fonts.map((f) => f.family).filter(Boolean))].join(', ') || '–'}`,
    `videos  ${manifest.videos.length} (${mb(manifest.videos)} MB)`,
  ];
  if (manifest.scenes) lines.push(`scenes  ${manifest.scenes.length} (${mb(manifest.scenes)} MB): Lottie, Rive or 3D files`);
  if (manifest.failed.length) lines.push(`failed  ${manifest.failed.length}:`, ...manifest.failed.map((f) => `  ${f}`));
  return lines.join('\n');
}

module.exports = { collectAssets, download, isJson, fontFaces, videoList, extFor, baseName, fileName, isLottie, summary };
