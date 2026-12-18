const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { launch, parseViewport } = require('./browser.js');
const { findSections, scrollThrough } = require('./section-geometry.js');
const { record, ffmpeg, framesAt, concatList, scrollSteps } = require('./showcase.js');

const GALLERY = 'https://rotoscoper-gallery.dainjung.workers.dev';
const SKIP_DIRS = new Set(['node_modules', '.git', '.next', '.nuxt', '.output', '.svelte-kit', '.vercel', '.netlify', '.turbo', '.cache', '.parcel-cache', 'dist', 'build', 'out', 'coverage', '.roto-share', '.claude', '.idea', '.vscode']);
const SECRET = [/^\.env(\..*)?$/, /\.(pem|key|p12|pfx|keystore|jks)$/i, /^id_(rsa|ed25519|ecdsa|dsa)/, /^\.npmrc$/, /^\.netrc$/, /^\.pypirc$/, /credentials.*\.json$/i, /secrets?\.(json|ya?ml|toml)$/i, /service-account.*\.json$/i, /^\.dev\.vars$/, /\.sqlite3?$/, /\.db$/, /^\.DS_Store$/];
const KEEP = [/^\.env\.example$/, /^\.env\.sample$/];
const LIMITS = { code: 60 * 2 ** 20, sections: 30 };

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

function packCode(dir, files, out) {
  if (!files.length) throw new Error(`no files to share in ${dir}`);
  const sizes = files.map((f) => [f, fs.statSync(path.join(dir, f)).size]);
  const list = `${out}.list`;
  fs.writeFileSync(list, files.join('\0'));
  const r = spawnSync('tar', ['-czf', out, '-C', dir, '--null', '-T', list], { encoding: 'utf8' });
  fs.rmSync(list, { force: true });
  if (r.error || r.status !== 0) throw new Error(`tar failed: ${(r.stderr || (r.error && r.error.message) || '').trim()}`);
  const packed = fs.statSync(out).size;
  if (packed > LIMITS.code) {
    fs.rmSync(out, { force: true });
    const big = sizes.sort((a, b) => b[1] - a[1]).slice(0, 5);
    throw new Error(`the code packs to ${mb(packed)}, over the ${mb(LIMITS.code)} limit. Largest files:\n${big.map(([f, s]) => `  ${mb(s)}  ${f}`).join('\n')}`);
  }
  return { files: files.length, bytes: sizes.reduce((n, [, s]) => n + s, 0) };
}

const mb = (n) => `${(n / 2 ** 20).toFixed(1)} MB`;

function hasFfmpeg() {
  const r = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  return !r.error && r.status === 0;
}

async function sectionsOf(page, sectionSelector) {
  await page.evaluate(scrollThrough, {});
  const { paths } = await page.evaluate(findSections, { sectionSelector, minWidthRatio: 0.5 });
  const found = await page.evaluate((list) => list.map((p) => {
    const s = p.reduce((e, i) => (e ? e.children[i] : null), document.body);
    if (!s) return null;
    const r = s.getBoundingClientRect();
    const heading = s.querySelector('h1, h2, h3');
    const words = heading ? heading.textContent.replace(/\s+/g, ' ').trim() : '';
    const name = s.getAttribute('data-framer-name') || s.getAttribute('aria-label') || words || s.id || s.tagName.toLowerCase();
    return { name: name.slice(0, 60), y: Math.round(r.top + scrollY), h: Math.round(r.height) };
  }).filter(Boolean), paths);
  return found.filter((s) => s.h >= 120).sort((a, b) => a.y - b.y).slice(0, LIMITS.sections);
}

function encode(frames, from, to, out, { fps = 30, width = 1280 }) {
  const files = framesAt(frames, from, to, fps);
  const list = `${out}.txt`;
  fs.writeFileSync(list, concatList(files, fps));
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-vf', `fps=${fps},scale=${width}:-2:flags=lanczos`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', '-preset', 'veryfast', '-movflags', '+faststart', '-an', out]);
  fs.rmSync(list, { force: true });
}

async function recordSections(browser, url, sections, vp, out, { speed = 900, holdMs = 1800, introMs = 2500 } = {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-share-'));
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
  try {
    const page = await context.newPage();
    const { cdp, frames, still } = await record(context, page, work, vp);
    const t0 = Date.now() / 1000;
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    await page.mouse.move(vp.width / 2, vp.height / 2);
    const hold = async (ms) => {
      for (let left = ms; left > 0; left -= 500) {
        await page.waitForTimeout(Math.min(500, left));
        await still();
      }
    };
    await hold(introMs);
    const marks = [t0];
    let at = 0;
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (const s of sections.slice(1)) {
      marks.push(Date.now() / 1000);
      const to = Math.min(s.y, max);
      for (const dy of scrollSteps(to - at, speed)) {
        await page.mouse.wheel(0, dy);
        await page.waitForTimeout(50);
      }
      at = to;
      await hold(holdMs);
    }
    const t1 = Date.now() / 1000;
    marks.push(t1);
    await cdp.send('Page.stopScreencast');
    const sorted = [...frames].sort((a, b) => a.t - b.t);
    encode(sorted, t0, t1, path.join(out, 'site.mp4'), {});
    sections.forEach((s, i) => {
      encode(sorted, marks[i], marks[i + 1], path.join(out, `section-${i}.mp4`), { width: 960 });
    });
  } finally {
    await context.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
}

async function shootSections(page, sections, vp, out, settleMs) {
  for (const [i, s] of sections.entries()) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), s.y);
    await page.waitForTimeout(settleMs);
    const top = await page.evaluate((y) => y - scrollY, s.y);
    const file = path.join(out, `section-${i}.jpg`);
    if (top >= 0 && top < vp.height) {
      await page.screenshot({ path: file, type: 'jpeg', quality: 82, clip: { x: 0, y: top, width: vp.width, height: Math.min(s.h, vp.height - top) } });
    } else {
      await page.screenshot({ path: file, type: 'jpeg', quality: 82, fullPage: true, clip: { x: 0, y: s.y, width: vp.width, height: Math.min(s.h, vp.height) } });
    }
  }
}

function clearOut(out) {
  if (fs.existsSync(out)) {
    const left = fs.readdirSync(out);
    if (left.some((f) => !/^(manifest\.json|site\.mp4|code\.tar\.gz(\.list)?|section-\d+\.(jpg|mp4)(\.txt)?|site\.mp4\.txt)$/.test(f))) throw new Error(`${out} already holds other files: choose another --out`);
    fs.rmSync(out, { recursive: true, force: true });
  }
  fs.mkdirSync(out, { recursive: true });
}

async function buildPack({ dir, original, rebuild, out, viewport = 'desktop', sectionSelector = null, settleMs = 1000, video = true, version = null }) {
  const parsed = new URL(original);
  if (!/^https?:$/.test(parsed.protocol)) throw new Error(`--url takes the original's http(s) address, not "${original}"`);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`${dir} is not a folder`);
  const vp = parseViewport(viewport);
  clearOut(out);
  const code = packCode(dir, codeFiles(dir), path.join(out, 'code.tar.gz'));
  const browser = await launch();
  let sections, title, videos = false;
  try {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
    const page = await context.newPage();
    await page.goto(rebuild, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1500);
    title = (await page.title()).slice(0, 120);
    sections = await sectionsOf(page, sectionSelector);
    if (!sections.length) {
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      sections = [{ name: 'page', y: 0, h }];
    }
    await shootSections(page, sections, vp, out, settleMs);
    await context.close();
    if (video && hasFfmpeg()) {
      await recordSections(browser, rebuild, sections, vp, out);
      videos = true;
    }
  } finally {
    await browser.close();
  }
  const manifest = {
    format: 1,
    original: parsed.href,
    title,
    viewport: `${vp.width}x${vp.height}`,
    cli: version,
    video: videos ? 'site.mp4' : null,
    code: { file: 'code.tar.gz', files: code.files, bytes: code.bytes },
    sections: sections.map((s, i) => ({ ...s, shot: `section-${i}.jpg`, clip: videos ? `section-${i}.mp4` : null })),
  };
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

function packFiles(out, manifest) {
  const names = ['code.tar.gz', ...(manifest.video ? [manifest.video] : []), ...manifest.sections.flatMap((s) => [s.shot, s.clip].filter(Boolean))];
  return names.map((name) => ({ name, size: fs.statSync(path.join(out, name)).size }));
}

const TYPES = { '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.gz': 'application/gzip' };

async function upload(out, { endpoint = process.env.ROTO_GALLERY_URL || GALLERY, fetchImpl = fetch } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
  const files = packFiles(out, manifest);
  const call = async (url, init) => {
    const res = await fetchImpl(url, init);
    const body = await res.text();
    if (!res.ok) throw new Error(`the gallery refused ${init.method} ${new URL(url).pathname}: ${res.status} ${body.slice(0, 300)}`);
    return body ? JSON.parse(body) : {};
  };
  const base = endpoint.replace(/\/$/, '');
  const made = await call(`${base}/api/shares`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ manifest, files }) });
  const auth = { authorization: `Bearer ${made.token}` };
  for (const f of files) {
    const type = TYPES[path.extname(f.name)] || 'application/octet-stream';
    await call(`${base}/api/shares/${made.id}/files/${f.name}`, { method: 'PUT', headers: { ...auth, 'content-type': type }, body: fs.readFileSync(path.join(out, f.name)) });
  }
  await call(`${base}/api/shares/${made.id}/finish`, { method: 'POST', headers: auth });
  return { id: made.id, url: `${base}/s/${made.id}` };
}

function describe(out, manifest) {
  const files = packFiles(out, manifest);
  const total = files.reduce((n, f) => n + f.size, 0);
  return [
    `Pack in ${out} (${mb(total)}):`,
    `  ${manifest.sections.length} sections, each a screenshot${manifest.video ? ' and a clip, plus a video of the whole page' : ''}`,
    `  the code: ${manifest.code.files} files, ${mb(manifest.code.bytes)} (.env files, keys and node_modules are left out)`,
    `  the original's address: ${manifest.original}`,
    'Share only what you may share: your own site, a template you are licensed to use, or a site you have permission for.',
  ].join('\n');
}

module.exports = { buildPack, upload, describe, codeFiles, packCode, packFiles, isSecret, GALLERY, LIMITS };
