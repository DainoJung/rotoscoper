/**
 * showcase.js
 * Record two or more pages side by side, driven in lockstep: the same load
 * and the same steps (waits, wheel scrolls, hovers) at the same moments.
 * Frames come from Chromium's screencast with their capture times, so every
 * pane is cut to one shared clock before the panes are laid out with ffmpeg,
 * in one row or in a grid, each under its label. The screencast can skip the
 * last change before a page goes still (a hover's color), so each pane is
 * also screenshot after every step and every 500 ms of waiting.
 *
 * Wheel input, not scrollTo, so smooth-scrolling libraries (Lenis, Locomotive)
 * respond as they do for a visitor. A scroll step goes to a scrollY counted
 * in wheel distance; "end" is the bottom of the shortest page.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { launch, hideOnLoad, parseViewport } = require('./browser.js');

const DEFAULT_STEPS = 'wait 3000; scroll end; wait 1200';

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.error && r.error.code === 'ENOENT') throw new Error('ffmpeg is not on PATH: install ffmpeg (https://ffmpeg.org/download.html)');
  if (r.status !== 0) throw new Error(`ffmpeg exited with ${r.status}`);
}

function framesAt(frames, t0, t1, fps) {
  if (!frames.length) return [];
  const count = Math.floor((t1 - t0) * fps + 1e-9) + 1;
  const out = [];
  let k = 0;
  for (let i = 0; i < count; i++) {
    const t = t0 + i / fps;
    while (k + 1 < frames.length && frames[k + 1].t <= t) k++;
    out.push(frames[k].file);
  }
  return out;
}

function concatList(files, fps) {
  const d = (1 / fps).toFixed(6);
  return files.map((f) => `file '${f.replace(/'/g, "'\\''")}'\nduration ${d}`).join('\n') + `\nfile '${files[files.length - 1].replace(/'/g, "'\\''")}'\n`;
}

function scrollSteps(distance, speed, stepMs = 50) {
  const per = Math.max(1, Math.round((speed * stepMs) / 1000));
  const sign = Math.sign(distance), left = Math.abs(distance);
  const steps = [];
  for (let done = 0; done < left; done += per) steps.push(sign * Math.min(per, left - done));
  return steps;
}

function parseSteps(text) {
  return String(text).split(';').map((s) => s.trim()).filter(Boolean).map((step) => {
    const [op, arg = ''] = step.split(/\s+/, 2);
    if (op === 'wait' && /^\d+$/.test(arg)) return { op, ms: +arg };
    if (op === 'scroll' && (arg === 'end' || /^\d+$/.test(arg))) return { op, to: arg === 'end' ? 'end' : +arg };
    const xy = arg.match(/^(\d+),(\d+)$/);
    if (op === 'hover' && xy) return { op, x: +xy[1], y: +xy[2] };
    throw new Error(`--steps takes "wait <ms>", "scroll <px|end>" or "hover <x>,<y>" separated by ";", not "${step}"`);
  });
}

function gridOf(count, grid) {
  if (!grid) return { cols: count, rows: 1 };
  const m = String(grid).match(/^(\d+)x(\d+)$/);
  if (!m || +m[1] * +m[2] < count) throw new Error(`--grid takes COLUMNSxROWS with room for ${count} panes, not "${grid}"`);
  return { cols: +m[1], rows: +m[2] };
}

function cells(count, cols, paneWidth, paneHeight, labelHeight) {
  return Array.from({ length: count }, (_, i) => ({ x: (i % cols) * paneWidth, y: Math.floor(i / cols) * (paneHeight + labelHeight) }));
}

function backdropHtml(names, places, { cols, width, height, paneWidth, labelHeight, mark }) {
  const corner = Math.min(cols, names.length) - 1;
  const label = (name, p, i) => `<div style="position:absolute;left:${p.x}px;top:${p.y}px;width:${paneWidth}px;height:${labelHeight}px;display:flex;align-items:center;justify-content:center">${name}${
    i === corner ? `<span style="position:absolute;right:14px;bottom:8px;font-size:${Math.round(labelHeight * 0.24)}px;font-weight:500;opacity:.55">${mark}</span>` : ''}</div>`;
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;width:${width}px;height:${height}px;position:relative;background:#0b0b0b;color:#f2f2f2;font:600 ${Math.round(labelHeight * 0.38)}px/1 -apple-system,system-ui,sans-serif">
${names.map((n, i) => label(n, places[i], i)).join('')}`;
}

async function play(panes, steps, { vp, speed }) {
  const all = (fn) => Promise.all(panes.map((p) => fn(p.page)));
  const wait = (ms) => panes[0].page.waitForTimeout(ms);
  const settle = () => Promise.all(panes.map((p) => p.still()));
  await all((page) => page.mouse.move(vp.width / 2, vp.height / 2));
  let at = 0, mouse = [vp.width / 2, vp.height / 2];
  for (const step of steps) {
    if (step.op === 'wait') {
      for (let left = step.ms; left > 0; left -= 500) {
        await wait(Math.min(500, left));
        await settle();
      }
    }
    if (step.op === 'scroll') {
      const heights = step.to === 'end' ? await all((page) => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)) : null;
      const to = Math.max(0, step.to === 'end' ? Math.min(...heights) : step.to);
      for (const dy of scrollSteps(to - at, speed)) {
        await all((page) => page.mouse.wheel(0, dy));
        await wait(50);
      }
      at = to;
      await settle();
    }
    if (step.op === 'hover') {
      const [x0, y0] = mouse;
      for (let i = 1; i <= 12; i++) {
        await all((page) => page.mouse.move(x0 + ((step.x - x0) * i) / 12, y0 + ((step.y - y0) * i) / 12));
        await wait(30);
      }
      mouse = [step.x, step.y];
      await settle();
    }
  }
}

async function record(context, page, dir, vp) {
  const cdp = await context.newCDPSession(page);
  const frames = [];
  const save = (data, t) => {
    const file = path.join(dir, `${String(frames.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ t, file });
  };
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    save(data, metadata.timestamp);
  });
  const still = async () => {
    const t = Date.now() / 1000;
    save((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).data, t);
  };
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: vp.width, maxHeight: vp.height });
  return { cdp, frames, still };
}

async function showcase(urls, { labels, viewport = 'desktop', steps = DEFAULT_STEPS, speed = 700, grid = null, fps = 30, width = 1920, hide = null, out }) {
  if (urls.length < 2) throw new Error('showcase needs at least two URLs');
  const names = labels && labels.length ? labels : urls.map((u, i) => (i === 0 ? 'Original' : new URL(u).host));
  if (names.length !== urls.length) throw new Error(`--labels has ${names.length} names for ${urls.length} URLs`);
  const plan = parseSteps(steps);
  const { cols, rows } = gridOf(urls.length, grid);
  const vp = parseViewport(viewport);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-showcase-'));
  const browser = await launch();
  try {
    const panes = await Promise.all(urls.map(async (url, i) => {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
      await hideOnLoad(context, hide);
      const page = await context.newPage();
      const dir = path.join(work, String(i));
      fs.mkdirSync(dir);
      const { cdp, frames, still } = await record(context, page, dir, vp);
      return { url, page, cdp, frames, still };
    }));

    const t0 = Date.now() / 1000;
    await Promise.all(panes.map((p) => p.page.goto(p.url, { waitUntil: 'load', timeout: 60000 })));
    await play(panes, plan, { vp, speed });
    const t1 = Date.now() / 1000;
    await Promise.all(panes.map((p) => p.cdp.send('Page.stopScreencast')));

    const paneWidth = Math.floor(width / cols / 2) * 2;
    const paneHeight = Math.round((paneWidth * vp.height) / vp.width / 2) * 2;
    const labelHeight = Math.max(40, Math.round((paneHeight * 0.09) / 2) * 2);
    const total = { width: paneWidth * cols, height: rows * (paneHeight + labelHeight) };
    const places = cells(urls.length, cols, paneWidth, paneHeight, labelHeight);
    const backdrop = path.join(work, 'backdrop.png');
    const bp = await browser.newPage({ viewport: total });
    await bp.setContent(backdropHtml(names, places, { cols, ...total, paneWidth, labelHeight, mark: 'rotoscoper' }));
    await bp.screenshot({ path: backdrop });

    const inputs = [];
    panes.forEach((p, i) => {
      const files = framesAt([...p.frames].sort((x, y) => x.t - y.t), t0, t1, fps);
      if (!files.length) throw new Error(`no frames were captured for ${p.url}`);
      const list = path.join(work, `${i}.txt`);
      fs.writeFileSync(list, concatList(files, fps));
      inputs.push('-f', 'concat', '-safe', '0', '-i', list);
    });
    inputs.push('-loop', '1', '-framerate', String(fps), '-i', backdrop);
    const scaled = urls.map((_, i) => `[${i}:v]fps=${fps},scale=${paneWidth}:${paneHeight}:flags=lanczos,setsar=1[p${i}]`);
    const laid = places.map((c, i) => `${i ? `[o${i - 1}]` : '[bg]'}[p${i}]overlay=${c.x}:${c.y + labelHeight}:shortest=1${i < places.length - 1 ? `[o${i}]` : ''}`);
    const filter = [...scaled, `[${urls.length}:v]setsar=1[bg]`, ...laid].join(';');
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    if (/\.gif$/i.test(out)) {
      ffmpeg([...inputs, '-filter_complex', `${filter},fps=15,split[a][b];[a]palettegen=max_colors=192[pal];[b][pal]paletteuse=dither=sierra2_4a`, out]);
    } else {
      ffmpeg([...inputs, '-filter_complex', filter, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', out]);
    }
    return { out, seconds: +(t1 - t0).toFixed(1), frames: panes.map((p) => p.frames.length) };
  } finally {
    await browser.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
}

module.exports = { showcase, framesAt, concatList, scrollSteps, parseSteps, gridOf, cells, DEFAULT_STEPS };
