/**
 * frame-strip.js
 * For what geometry cannot measure (a glow running around a border, a
 * canvas or WebGL scene, a shader background): capture one region as a
 * run of frames on the original and on the rebuild, and lay both runs out
 * as two rows in one HTML page to compare by eye.
 *
 * Judge at full resolution: a downscaled capture can hide a thin icon or a
 * 1px stroke and send you chasing a difference that is not there.
 *
 * Playwright / Aside REPL:
 *   const a = await captureFrames(page, { clip: { x: 600, y: 230, width: 240, height: 90 }, count: 24, everyMs: 80 });
 *   ...same on the rebuild...
 *   await writeStrip(fs, './frames', { original: a, rebuild: b });   // then open ./frames/index.html
 *
 * Screenshots are not instant, so each frame keeps the time it was
 * actually taken; compare frames by that time, not by index.
 */
async function captureFrames(page, { clip, count = 24, everyMs = 80, type = 'png' }) {
  const frames = [];
  const t0 = Date.now();
  for (let i = 0; i < count; i++) {
    while (Date.now() - t0 < i * everyMs) await new Promise((r) => setTimeout(r, 5));
    const t = Date.now() - t0;
    frames.push({ t, data: await page.screenshot({ clip, type }) });
  }
  return frames;
}

function stripHtml(rows, ext = 'png') {
  const cells = (name, frames) => frames
    .map((f, i) => `<figure><img src="${name}-${String(i).padStart(3, '0')}.${ext}"><figcaption>${f.t} ms</figcaption></figure>`)
    .join('');
  const body = Object.entries(rows)
    .map(([name, frames]) => `<h2>${name}</h2><div class="row">${cells(name, frames)}</div>`)
    .join('\n');
  return `<!doctype html><meta charset="utf-8"><title>Frame strip</title>
<style>body{margin:16px;background:#111;color:#ddd;font:13px system-ui}.row{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px}
figure{margin:0}img{display:block;height:120px}figcaption{opacity:.6;margin-top:2px}</style>
${body}`;
}

async function writeStrip(fs, dir, rows, ext = 'png') {
  await fs.mkdir(dir, { recursive: true });
  for (const [name, frames] of Object.entries(rows)) {
    for (let i = 0; i < frames.length; i++) {
      await fs.writeFile(`${dir}/${name}-${String(i).padStart(3, '0')}.${ext}`, frames[i].data);
    }
  }
  await fs.writeFile(`${dir}/index.html`, stripHtml(rows, ext));
}

if (typeof module !== 'undefined') module.exports = { captureFrames, stripHtml, writeStrip };
