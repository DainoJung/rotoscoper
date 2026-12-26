/**
 * live-media.js
 * The pictures and videos of a shared page, cut down to what the page shows.
 * A 3024px picture drawn 512px wide costs every visitor of the live copy the
 * download and the decoding of pixels nobody sees. Only the live copy changes:
 * the code that is shared keeps the project's own files.
 *
 * What is needed is read off the running page, at desktop, tablet and phone
 * width on a 2x screen, all the way down the page, with the largest size each
 * file is drawn at. A file is left as it is when that cannot be known: drawn
 * on a canvas, used where the page has not shown it, as a mask, or as a
 * background at its own size. Then the page is opened again with the smaller
 * files, and one that changes the size of anything is put back.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { parseViewport } = require('./browser.js');

const SCREEN = 2; // device pixels per CSS pixel
const SLACK = 1.25; // room for a zoom on hover, and not worth touching below it
const MIN_BYTES = { image: 30 * 1024, video: 150 * 1024 };
const SIZES = ['desktop', 'tablet', 'phone'];

// Runs before the page's scripts: remembers what is drawn on a canvas.
function watchCanvas() {
  const drawn = (window.__rotoDrawn = new Set());
  const note = (s) => { const u = s && (s.currentSrc || s.src); if (typeof u === 'string') drawn.add(u); };
  const wrap = (proto, name) => {
    const own = proto && proto[name];
    if (own) proto[name] = function (...a) { a.forEach((x) => x && typeof x === 'object' && note(x)); return own.apply(this, a); };
  };
  wrap(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype, 'drawImage');
  wrap(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype, 'createPattern');
  for (const gl of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) for (const m of ['texImage2D', 'texSubImage2D']) wrap(gl && gl.prototype, m);
  const bitmap = window.createImageBitmap;
  if (bitmap) window.createImageBitmap = function (...a) { note(a[0]); return bitmap.apply(this, a); };
}

// Runs in the page, at each stop on the way down: how wide each file is drawn now, in CSS pixels.
// `null` stands for a use whose size cannot be told.
function drawnNow() {
  const out = [];
  const shown = (window.__rotoShown = window.__rotoShown || new Map()); // the largest width each element has shown its file at
  const add = (url, width, box = null, tall = 0) => {
    if (!url || /^(data|blob):/.test(url)) return;
    out.push([url, width, box, tall]);
    if (width !== null) shown.set(at, [url, Math.max(width, (shown.get(at) || [0, 0])[1])]);
  };
  let at = null;
  const urls = (v) => [...String(v).matchAll(/url\((['"]?)(.*?)\1\)/g)].map((m) => new URL(m[2], document.baseURI).href);
  const all = (root) => [...root.querySelectorAll('*')].flatMap((e) => [e, ...(e.shadowRoot ? all(e.shadowRoot) : [])]);
  for (const e of all(document)) {
    at = e;
    const st = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    const w = Math.max(r.width, e.offsetWidth || 0), h = Math.max(r.height, e.offsetHeight || 0);
    const media = e.localName === 'img' || e.localName === 'video';
    if (media) {
      const nw = e.naturalWidth || e.videoWidth || 0, nh = e.naturalHeight || e.videoHeight || 0;
      const fills = nw && nh && /cover|none|scale-down/.test(st.objectFit) ? Math.max(w, h * (nw / nh)) : w;
      add(e.currentSrc || e.src, st.objectFit === 'none' ? null : w && h ? fills : 0, [e.offsetWidth, e.offsetHeight]);
      if (e.poster) add(e.poster, null);
    }
    if (e.localName === 'image') add(e.href && new URL(e.href.baseVal, document.baseURI).href, null);
    if (st.backgroundImage !== 'none') {
      const sizes = st.backgroundSize.split(/\s*,\s*/);
      urls(st.backgroundImage).forEach((u) => {
        const one = sizes.length === 1 ? sizes[0] : null;
        const known = one === 'cover' || one === '100%' || /^100% (auto|100%)$/.test(one || '');
        // cover: how wide it must be to fill the height follows from its shape, known once the file is open
        add(u, known ? (w && h ? w : 0) : null, null, one === 'cover' && w ? h : 0);
      });
    }
    for (const p of ['maskImage', 'webkitMaskImage', 'borderImageSource', 'listStyleImage', 'content', 'cursor']) if (/url\(/.test(st[p] || '')) urls(st[p]).forEach((u) => add(u, null));
    for (const pseudo of ['::before', '::after']) {
      const ps = getComputedStyle(e, pseudo);
      if (ps.content !== 'none') for (const p of ['backgroundImage', 'maskImage', 'content']) if (/url\(/.test(ps[p] || '')) urls(ps[p]).forEach((u) => add(u, null));
    }
  }
  const unshown = [...shown.values()].filter(([, w]) => !w).map(([u]) => u);
  return { uses: out, unshown, drawn: [...(window.__rotoDrawn || [])], height: document.documentElement.scrollHeight };
}

const pathOf = (url, origin) => {
  try {
    const u = new URL(url);
    return u.origin === origin ? u.pathname + u.search : null;
  } catch {
    return null;
  }
};

// Goes down the page once at one width. Gives, for each file, its largest drawn width (null: cannot be told,
// 0: never shown) and the layout sizes of the elements that show it.
async function lookAt(browser, rebuild, viewport, { waitMs, replaced = null }) {
  const vp = parseViewport(viewport);
  const origin = new URL(rebuild).origin;
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: SCREEN });
  try {
    await context.addInitScript(watchCanvas);
    if (replaced) {
      await context.route((u) => replaced.has(u.pathname + u.search), (route) => {
        const f = replaced.get(pathOf(route.request().url(), origin));
        const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range || '');
        if (!range) return route.fulfill({ status: 200, body: f.body, headers: { 'content-type': f.type, 'accept-ranges': 'bytes' } });
        const from = +range[1], to = range[2] ? Math.min(+range[2], f.body.length - 1) : f.body.length - 1;
        return route.fulfill({ status: 206, body: f.body.subarray(from, to + 1), headers: { 'content-type': f.type, 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${f.body.length}` } });
      });
    }
    const page = await context.newPage();
    await page.goto(rebuild, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1000);
    const files = new Map();
    const take = (now) => {
      for (const u of now.drawn) { const p = pathOf(u, origin); if (p) files.set(p, { width: null, tall: 0, boxes: new Set() }); }
      for (const [u, width, box, tall] of now.uses) {
        const p = pathOf(u, origin);
        if (!p) continue;
        const f = files.get(p) || { width: 0, tall: 0, boxes: new Set() };
        f.width = f.width === null || width === null ? null : Math.max(f.width, width);
        f.tall = Math.max(f.tall, tall);
        if (box && box[0]) f.boxes.add(box.join('x'));
        files.set(p, f);
      }
    };
    let height = 0, unshown = [];
    for (let y = 0, n = 0; n < 400; n++, y += Math.round(vp.height * 0.7)) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(waitMs);
      const now = await page.evaluate(drawnNow);
      take(now);
      height = now.height;
      unshown = now.unshown;
      if (y >= height - vp.height) break;
    }
    return { files, unshown: new Set(unshown.map((u) => pathOf(u, origin))) };
  } finally {
    await context.close();
  }
}

const has = (buf, word, within = 65536) => buf.subarray(0, within).includes(word);
const P3_WIDE = Buffer.from('Display P3', 'utf16le').subarray(0, 19); // as newer colour profiles spell it

// What must stay as it is: moving pictures, and wide-gamut ones, whose colours a canvas would change.
function plainPicture(type, body) {
  if (!/^image\/(png|jpeg|webp|avif)$/.test(type)) return false;
  return !(has(body, 'acTL') || has(body, 'ANIM', 64) || has(body, 'avis', 64) || has(body, 'Display P3') || has(body, P3_WIDE) || has(body, 'iCCP', 4096));
}

async function smallerPicture(page, type, body, { width, tall }) {
  const data = await page.evaluate(async ([src, wide, tall]) => {
    const blob = await (await fetch(src)).blob();
    const full = await createImageBitmap(blob);
    const w = Math.max(wide, Math.ceil(tall * (full.width / full.height)));
    if (full.width <= w) return null;
    const h = Math.max(1, Math.round(full.height * (w / full.width)));
    const small = await createImageBitmap(full, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
    const c = new OffscreenCanvas(w, h);
    c.getContext('2d').drawImage(small, 0, 0);
    const out = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.88 })).arrayBuffer());
    let s = '';
    for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode(...out.subarray(i, i + 32768));
    return btoa(s);
  }, [`data:${type};base64,${body.toString('base64')}`, width, tall]);
  return data && { body: Buffer.from(data, 'base64'), type: 'image/webp' };
}

function run(cmd, args) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.on('error', () => resolve(null));
    p.on('close', (code) => resolve(code === 0 ? out : null));
  });
}

async function probe(file) {
  const out = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,pix_fmt,color_transfer,codec_name:stream_tags:format=duration', '-of', 'json', file]);
  if (!out) return null;
  const j = JSON.parse(out), s = (j.streams || [])[0];
  return s ? { ...s, alpha: /a/.test((s.pix_fmt || '').replace(/^gray|p\d+le$/g, '')) || Object.entries(s.tags || {}).some(([k, v]) => /^alpha_mode$/i.test(k) && v === '1'), duration: +((j.format || {}).duration || 0) } : null;
}

async function smallerVideo(type, body, width) {
  if (!/^video\/(mp4|webm)$/.test(type)) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-video-'));
  try {
    const ext = type === 'video/webm' ? 'webm' : 'mp4';
    const from = path.join(dir, `in.${ext}`), to = path.join(dir, `out.${ext}`);
    fs.writeFileSync(from, body);
    const was = await probe(from);
    // See-through and HDR videos lose what makes them so.
    if (!was || was.alpha || /smpte2084|arib-std-b67/.test(was.color_transfer || '') || was.width <= width) return null;
    // A clip that scrolling plays through needs its key frames as close together as they were, or it stutters.
    const packets = ((await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=flags', '-of', 'csv=p=0', from])) || '').trim().split('\n');
    const keys = packets.filter((l) => l.startsWith('K')).length;
    if (!keys) return null;
    const gop = Math.max(1, Math.round(packets.length / keys));
    const codec = ext === 'webm' ? ['-c:v', 'libvpx-vp9', '-crf', '32', '-b:v', '0', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1'] : ['-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-movflags', '+faststart'];
    const ok = await run('ffmpeg', ['-y', '-v', 'error', '-i', from, '-map', '0:v:0', '-map', '0:a?', '-vf', `scale=${width}:-2:flags=lanczos`, ...codec, '-pix_fmt', 'yuv420p', '-g', String(gop), '-c:a', 'copy', to]);
    const is = ok === null ? null : await probe(to);
    if (!is || Math.abs(is.duration - was.duration) > 0.15) return null;
    return { body: fs.readFileSync(to), type };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function each(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => { while (queue.length) await fn(queue.shift()); }));
}

/**
 * Rewrites the files of the live copy in `<out>/site` and their entries in
 * `files` ({ path, key, type, size }). Returns { files, saved, noFfmpeg }.
 */
async function shrinkMedia(browser, rebuild, out, files) {
  const kindOf = (f) => (/^image\//.test(f.type) ? 'image' : /^video\//.test(f.type) ? 'video' : null);
  const heavy = files.filter((f) => kindOf(f) && f.size >= MIN_BYTES[kindOf(f)]);
  if (!heavy.length) return { files: 0, saved: 0, noFfmpeg: 0 };
  const looks = await Promise.all(SIZES.map((v) => lookAt(browser, rebuild, v, { waitMs: 200 })));
  const need = new Map();
  for (const f of heavy) {
    const uses = looks.map((l) => l.files.get(f.path)).filter(Boolean);
    if (!uses.length || uses.some((u) => u.width === null) || !uses.some((u) => u.width > 0)) continue;
    // Also held by an element that no width of the page has shown, such as a closed lightbox: how large it opens is not known.
    if (looks.every((l) => l.unshown.has(f.path) || !l.files.has(f.path))) continue;
    const pixels = (css) => 2 * Math.ceil((css * SCREEN * SLACK) / 2);
    need.set(f, { width: pixels(Math.max(...uses.map((u) => u.width))), tall: pixels(Math.max(...uses.map((u) => u.tall))) });
  }
  const smaller = new Map();
  const keep = (f, made) => { if (made && made.body.length < f.size * 0.9) smaller.set(f.path, { ...made, f }); };
  const bodyOf = (f) => fs.readFileSync(path.join(out, 'site', f.key));
  const page = await browser.newPage();
  try {
    await each([...need.keys()].filter((f) => kindOf(f) === 'image'), 4, async (f) => {
      const body = bodyOf(f);
      if (plainPicture(f.type, body)) keep(f, await smallerPicture(page, f.type, body, need.get(f)).catch(() => null));
    });
  } finally {
    await page.close();
  }
  const videos = [...need.keys()].filter((f) => kindOf(f) === 'video');
  const ffmpeg = !videos.length || ((await run('ffmpeg', ['-version'])) !== null && (await run('ffprobe', ['-version'])) !== null);
  if (ffmpeg) await each(videos, 2, async (f) => keep(f, await smallerVideo(f.type, bodyOf(f), need.get(f).width).catch(() => null)));
  if (smaller.size) {
    const after = await Promise.all(SIZES.map((v) => lookAt(browser, rebuild, v, { waitMs: 200, replaced: smaller })));
    for (const p of [...smaller.keys()]) {
      const same = looks.every((l, i) => {
        const a = l.files.get(p), b = after[i].files.get(p);
        if (!a || !a.boxes.size) return true;
        return Boolean(b) && [...b.boxes].every((x) => [...a.boxes].some((y) => { const [m, n] = x.split('x'), [q, r] = y.split('x'); return Math.abs(m - q) <= 1 && Math.abs(n - r) <= 1; }));
      });
      if (!same) smaller.delete(p);
    }
  }
  let saved = 0;
  for (const { body, type, f } of smaller.values()) {
    fs.writeFileSync(path.join(out, 'site', f.key), body);
    saved += f.size - body.length;
    f.size = body.length;
    f.type = type;
  }
  return { files: smaller.size, saved, noFfmpeg: ffmpeg ? 0 : videos.length };
}

module.exports = { shrinkMedia, plainPicture, smallerVideo };
