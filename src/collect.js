/**
 * collect.js
 * Everything a rebuild is written from, in one go: the outline of every
 * section at three widths, the states behind menus, tabs and questions, icons,
 * layout, motion, scroll scenes, assets, pictures, the site's own code, and
 * what would spoil a comparison later (a popup on a timer, a page that differs
 * from visit to visit, a video that does not play here).
 *
 * Each part is a job of its own; three run at a time in one browser. A job that
 * fails is named in the report and does not stop the others.
 *
 * CLI: roto collect <url> [--out spec]
 */
const fs = require('fs');
const path = require('path');
const { launch, openPage } = require('./browser.js');
const { findSections, scrollPage, measure } = require('./section-geometry.js');
const { installReader, partsOf, writeOutline, renumber, rulesNow } = require('./outline.js');
const { scrollScenes, scenesTable } = require('./scroll-scenes.js');
const { extract } = require('./motion-extract.js');
const { collectAssets, download, summary } = require('./assets.js');
const { coverNow } = require('./check.js');

const WIDTHS = [['desktop', 1440, 900], ['tablet', 810, 1080], ['phone', 390, 844]];
const TRACKER = /google-analytics|googletagmanager|doubleclick|facebook\.|bat\.bing|hotjar|segment\.|sentry|clarity\.ms|\/(?:collect|pixel|beacon)\b/i;
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 36) || 'part';
const two = (i) => String(i).padStart(2, '0');

/** Every section at each width, read while it is on the screen. */
async function outlines(page, { out, settleMs, note }) {
  const read = {}, order = [], frames = {};
  let rules = null;
  const shots = path.join(out, 'shots');
  fs.mkdirSync(shots, { recursive: true });
  const pictures = new Map();
  for (const [name, width, height] of WIDTHS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    await scrollPage(page, { waitMs: 200 });
    await page.waitForTimeout(400);
    await page.evaluate(installReader);
    const { paths } = await page.evaluate(findSections, {});
    const found = await page.evaluate(partsOf, { paths });
    frames[name] = { width, height: found.height };
    if (name === 'desktop') {
      frames.around = await page.evaluate((ids) => ids.map((id) => window.__rotoRead.tree(window.__rotoRead.el(id), { most: 1 })[0]), found.frame);
      rules = await page.evaluate(rulesNow, {});
      // A stylesheet from another address is closed to the page, not to us.
      const extra = (await Promise.all(rules.unread.map(async (u) => { try { const r = await page.context().request.get(u, { timeout: 15000 }); return r.ok() ? { u, text: await r.text() } : null; } catch (_) { return null; } }))).filter(Boolean);
      if (extra.length) rules = { ...(await page.evaluate(rulesNow, { extra: extra.map((x) => x.text) })), unread: rules.unread.filter((u) => !extra.some((x) => x.u === u)) };
    }
    // Another width can bring its own markup for the same section: by its name, or, when as many went as came, by its turn.
    const gone = order.filter((o) => o.kind === 'section' && !found.parts.some((p) => p.id === o.id)), came = found.parts.filter((p) => p.kind === 'section' && !order.some((o) => o.id === p.id));
    const twins = new Map(name === 'desktop' ? [] : came.map((p, i) => [p.id, gone.find((o) => o.name === p.name) || (gone.length === came.length ? gone[i] : null)]));
    for (const part of found.parts) {
      const got = await page.evaluate((id) => { const e = window.__rotoRead.el(id); if (!e || !e.isConnected) return false; if (getComputedStyle(e).position !== 'fixed') scrollTo({ top: e.getBoundingClientRect().top + scrollY - 1, behavior: 'instant' }); return true; }, part.id);
      if (!got) continue;
      await page.waitForTimeout(part.kind === 'section' ? settleMs : 150);
      const nodes = await page.evaluate((id) => window.__rotoRead.tree(window.__rotoRead.el(id)), part.id);
      let one = order.find((o) => o.id === part.id);
      if (!one) {
        // Another width can bring its own markup for the same section: it goes to the same file.
        const twin = twins.get(part.id) || null;
        one = twin || { ...part, only: name === 'desktop' ? null : name };
        if (!twin) { const after = order.filter((o) => read[o.id].some((r) => r[0] === name)).pop(); order.splice(after ? order.indexOf(after) + 1 : order.length, 0, one); read[one.id] = []; }
      }
      read[one.id].push([name, nodes]);
      (one.at = one.at || {})[name] = [part.y, part.h];
      if (part.kind === 'section' && name !== 'tablet') {
        const clip = await page.evaluate((id) => { const r = window.__rotoRead.el(id).getBoundingClientRect(); return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.min(innerWidth, r.width), height: Math.min(innerHeight - Math.max(0, r.y), r.height) }; }, part.id);
        if (clip.width > 4 && clip.height > 4) pictures.set(`${one.id} ${name}`, await page.screenshot({ type: 'jpeg', quality: 72, clip }).catch(() => null));
      }
    }
  }
  const svgs = await page.evaluate(() => window.__rotoRead.svgs());
  return { read, order, frames, rules, svgs, pictures };
}

// Runs in the page: what opens something when it is clicked. Never a form's button, never a link that leaves.
function openers() {
  const R = window.__rotoRead, out = [], had = new Set();
  const label = (e) => (e.getAttribute('aria-label') || e.innerText || e.id || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const add = (e, how) => {
    const r = e.getBoundingClientRect();
    if (had.has(e) || r.width < 6 || r.height < 6 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    if (e.closest('form') && !e.hasAttribute('aria-haspopup')) return;
    if (/accept|reject|cookie|consent|submit|buy|purchase|checkout|sign ?up|log ?in|delete|download/i.test(label(e))) return;
    had.add(e);
    const kin = e.parentElement && [e.localName, e.className, e.getAttribute('role'), e.closest('header,nav') ? 1 : 0].join('|');
    out.push({ id: R.idOf(e), label: label(e) || e.localName, how, kin, y: Math.round(r.y + scrollY) });
  };
  const link = (e) => e.localName === 'a' && !/^(#|javascript:|$)/.test(e.getAttribute('href') || '');
  for (const e of document.querySelectorAll('[role=tab]:not([aria-selected=true]), [aria-expanded=false], [aria-haspopup]:not([aria-haspopup=false]), summary, [data-state=closed]:is(button,[role=button])')) add(e, link(e) ? 'hover' : 'click');
  // A bare button in the header with no words is the menu.
  for (const e of document.querySelectorAll('header button, nav button, header [role=button], nav [role=button], [class*=burger i], [class*=menu-toggle i]')) if (!(e.innerText || '').trim() || /menu/i.test(label(e))) add(e, 'click');
  return out;
}

/** Opens what can be opened, one at a time, and keeps what came up. */
async function states(open, name, { out, most, budgetMs, svgs, writeSvg }) {
  const found = [], skipped = [], began = Date.now();
  const fresh = async () => {
    const page = await open(name);
    const home = page.url();
    // Nothing clicked may lead away.
    await page.route('**/*', (r) => (r.request().isNavigationRequest() && r.request().frame() === page.mainFrame() && r.request().url().split('#')[0] !== home.split('#')[0] ? r.abort() : r.fallback()));
    await scrollPage(page, { step: 900, waitMs: 120 });
    await page.evaluate(installReader);
    return page;
  };
  let page = await fresh();
  const list = await page.evaluate(openers);
  // Of a long row of equal things (twelve questions), the first two tell how all of them open; tabs and menus each hold their own.
  const kin = new Map();
  const todo = list.filter((o) => { const n = (kin.get(o.kin) || 0) + 1; kin.set(o.kin, n); return n <= (/\|tab\||\|1$/.test(o.kin) ? 14 : 2); });
  const home = page.url();
  for (const [i, o] of todo.entries()) {
    if (found.length >= most || Date.now() - began > budgetMs) { skipped.push(...todo.slice(i).map((x) => x.label)); break; }
    try {
      const spot = async () => page.evaluate((id) => { const e = window.__rotoRead && window.__rotoRead.el(id); if (!e || !e.isConnected) return null; const r0 = e.getBoundingClientRect(); if (r0.y < 60 || r0.bottom > innerHeight - 20) e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, o.id);
      let at = await spot();
      if (!at) {
        // The page drew itself anew: look for the same words again.
        const again = (await page.evaluate(openers)).find((x) => x.label === o.label && x.how === o.how);
        if (!again) { skipped.push(o.label); continue; }
        o.id = again.id; at = await spot();
      }
      await page.waitForTimeout(250);
      at = await spot();
      const before = new Set(await page.evaluate(() => window.__rotoRead.seen()));
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const come = async () => {
        await page.waitForTimeout(800);
        const now = await page.evaluate(() => window.__rotoRead.seen());
        const fresh = now.filter((id) => !before.has(id));
        return page.evaluate((ids) => { const set = new Set(ids.map((id) => window.__rotoRead.el(id))); return [...set].filter((e) => { for (let p = e.parentElement || (e.getRootNode().host ?? null); p; p = p.parentElement) if (set.has(p)) return false; const r = e.getBoundingClientRect(); return r.width * r.height > 400; }).map((e) => window.__rotoRead.idOf(e)); }, fresh);
      };
      await page.mouse.move(at[0], at[1], { steps: 3 });
      let how = 'hover', roots = name === 'phone' ? [] : await come();
      if (!roots.length && o.how === 'click') { how = 'click'; if (name === 'phone') await page.touchscreen.tap(at[0], at[1]); else await page.mouse.click(at[0], at[1]); roots = await come(); }
      if (page.url().split('#')[0] !== home.split('#')[0]) throw new Error('led away');
      if (roots.length) {
        const file = `${name}-${two(found.length + 1)}-${slug(o.label)}`;
        const trees = [];
        for (const id of roots.slice(0, 6)) trees.push(await page.evaluate((x) => { const e = window.__rotoRead.el(x), r = e.getBoundingClientRect(); return { at: [Math.round(r.x), Math.round(r.y)], nodes: window.__rotoRead.tree(e, { most: 500 }) }; }, id));
        const icons = await page.evaluate(() => window.__rotoRead.svgs());
        const map = new Map(icons.map((s) => [s.n, writeSvg(s)]));
        for (const t of trees) renumber(t.nodes, map);
        const grown = (await page.evaluate(() => document.documentElement.scrollHeight)) - height;
        await page.screenshot({ path: path.join(out, 'states', `${file}.jpg`), type: 'jpeg', quality: 70 });
        fs.writeFileSync(path.join(out, 'states', `${file}.txt`), `${how} "${o.label}" (${name}, element at page y ${o.y})${grown ? `; the page grows by ${grown}px` : ''}\n\n${trees.map((t) => `## came up at ${t.at.join(',')} on the screen\n${writeOutline([[name, t.nodes]]).join('\n')}`).join('\n\n')}\n`);
        found.push({ file: `states/${file}.txt`, how, label: o.label });
      }
      // Back to how it was; where that fails, a new page.
      await page.mouse.move(2, Math.round(page.viewportSize().height * 0.6));
      if (how === 'click' && roots.length) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
        const left = async () => { const now = new Set(await page.evaluate(() => window.__rotoRead.seen())); return roots.some((id) => now.has(id)); };
        if (!/\|tab\|/.test(o.kin) && await left()) { const p = await spot(); if (p) { if (name === 'phone') await page.touchscreen.tap(p[0], p[1]); else await page.mouse.click(p[0], p[1]); } await page.waitForTimeout(600); if (await left()) throw new Error('stays open'); }
      } else await page.waitForTimeout(300);
    } catch (e) {
      if (!/stays open/.test(e.message)) skipped.push(`${o.label} (${e.message.split('\n')[0].slice(0, 80)})`);
      await page.context().close().catch(() => {});
      page = await fresh();
      // Numbers are given anew on a new page: the same place in the list is the same thing.
      const again = await page.evaluate(openers);
      for (const x of todo.slice(i + 1)) { const m = again.find((y) => y.label === x.label && Math.abs(y.y - x.y) < 40) || again.find((y) => y.label === x.label); if (m) x.id = m.id; else x.id = -1; }
    }
  }
  await page.context().close().catch(() => {});
  return { found, skipped };
}

// Runs in the page: what kind of page this is.
function factsNow() {
  const all = (sel) => [...document.querySelectorAll(sel)];
  const deep = (root) => [...root.querySelectorAll('*')].flatMap((e) => [e, ...(e.shadowRoot ? deep(e.shadowRoot) : [])]);
  const size = (e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)} at y ${Math.round(r.y + scrollY)}`; };
  const every = deep(document);
  return {
    title: document.title, description: (document.querySelector('meta[name=description]') || {}).content || '', siteName: (document.querySelector('meta[property="og:site_name"]') || {}).content || '', lang: document.documentElement.lang,
    icons: all('link[rel~=icon], link[rel=apple-touch-icon]').map((l) => l.href),
    elements: every.length, height: document.documentElement.scrollHeight,
    canvases: every.filter((e) => e.localName === 'canvas' && e.offsetWidth > 40).map(size),
    frames: every.filter((e) => e.localName === 'iframe' && e.offsetWidth > 40 && /^http/.test(e.src)).map((e) => `${e.src.slice(0, 120)} ${size(e)}`),
    videos: every.filter((e) => e.localName === 'video').map((v) => ({ src: v.currentSrc || v.src, bad: Boolean((v.currentSrc || v.src) && v.error), size: size(v) })),
    names: [...document.querySelectorAll('h1,h2')].map((h) => (h.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean),
    fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/["']/g, '')} ${f.weight}${f.style === 'normal' ? '' : ` ${f.style}`}`).filter((v, i, a) => a.indexOf(v) === i),
    text: getComputedStyle(document.body).webkitFontSmoothing,
    layers: every.filter((e) => getComputedStyle(e).position === 'fixed' && e.offsetHeight > 30 && /cookie|consent|privacy preferences/i.test((e.innerText || '').slice(0, 600))).map((e) => (e.id ? `#${CSS.escape(e.id)}` : e.classList[0] ? `.${CSS.escape(e.classList[0])}` : e.localName)).slice(0, 3),
  };
}

/** A visitor who stays: does something come up by itself, and is the page the same on a second visit? */
async function visit(open) {
  const page = await open('desktop');
  const first = await page.evaluate(factsNow);
  const covers = [];
  for (let i = 0; i < 9; i++) {
    await page.mouse.move(300 + i * 40, 300 + i * 20);
    if (i === 1) await page.mouse.wheel(0, 500);
    await page.waitForTimeout(1500);
    const by = await page.evaluate(coverNow);
    if (by && !covers.some((c) => c.by === by)) covers.push({ by, after: Math.round((i + 1) * 1.5) });
  }
  const later = await page.evaluate(factsNow);
  await page.context().close();
  const other = await open('desktop');
  const second = await other.evaluate(factsNow);
  await other.context().close();
  const differs = first.names.filter((n) => !second.names.includes(n)).concat(second.names.filter((n) => !first.names.includes(n)));
  return { ...first, videos: later.videos, canvases: later.canvases, layers: [...new Set([...first.layers, ...later.layers])], covers, differs, heights: [first.height, second.height] };
}

async function run(jobs, size, log) {
  const failed = [], times = {};
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < jobs.length) {
      const [name, job] = jobs[next++], began = Date.now();
      try { await job(); } catch (e) { failed.push(`${name}: ${String(e.message).split('\n')[0].slice(0, 200)}`); }
      times[name] = Math.round((Date.now() - began) / 100) / 10;
      log(`${name} ${times[name]} s`);
    }
  }));
  return { failed, times };
}

async function collect(url, { out = 'spec', dir = 'public/assets', waitMs = 1500, hide = null, storageState = null, settleMs = 700, jobs: size = 3, only = null, most = 24, log = () => {} } = {}) {
  for (const d of ['page', 'svg', 'states', 'src']) fs.mkdirSync(path.join(out, d), { recursive: true });
  const browser = await launch();
  const seen = new Set(), at = (f) => path.join(out, f), write = (f, text) => fs.writeFileSync(at(f), text.endsWith('\n') ? text : `${text}\n`);
  const open = (viewport) => openPage(browser, url, { viewport, waitMs, hide, storageState, beforeGoto: (p) => p.on('response', (r) => { if (/^(image|media|font)$/.test(r.request().resourceType()) && r.ok() && !/^(data|blob):/.test(r.url()) && !TRACKER.test(r.url())) seen.add(r.url()); }) });
  const known = new Map();
  const writeSvg = (s) => { if (!known.has(s.code)) { known.set(s.code, known.size + 1); fs.writeFileSync(at(`svg/${known.size}.svg`), s.code); } return known.get(s.code); };
  const got = { states: [], skipped: [] };
  const all = {
    outline: async () => {
      const page = await open('desktop');
      const r = await outlines(page, { out, settleMs });
      await page.context().close();
      const map = new Map(r.svgs.map((s) => [s.n, writeSvg(s)]));
      got.sections = r.order.map((o, i) => {
        const file = `${two(i)}-${slug(o.name)}`;
        for (const [, nodes] of r.read[o.id]) renumber(nodes, map);
        const lines = writeOutline(r.read[o.id]);
        fs.writeFileSync(at(`page/${file}.txt`), `${o.name} (${o.kind === 'section' ? 'section' : o.fixed ? 'fixed to the screen' : 'outside the sections'})\n${WIDTHS.map(([n]) => (o.at[n] ? `${n}: y ${o.at[n][0]}, height ${o.at[n][1]}` : `${n}: not there`)).join('; ')}\n\n${lines.join('\n')}\n`);
        for (const n of ['desktop', 'phone']) { const pic = r.pictures.get(`${o.id} ${n}`); if (pic) fs.writeFileSync(at(`shots/${file}-${n}.jpg`), pic); }
        return { name: o.name, kind: o.kind, file: `page/${file}.txt`, bytes: lines.join('\n').length, at: o.at };
      });
      got.frames = r.frames;
      write('page/rules.css', `/* Hover, focus and pressed rules that fit an element of this page, and the keyframes in use. */\n${[...r.rules.states, ...r.rules.frames].join('\n')}`);
      got.widths = r.rules.widths;
      got.unread = r.rules.unread;
    },
    scroll: async () => {
      const o = () => open('desktop');
      write('scroll.md', scenesTable(await scrollScenes(await o(), { open: o }), null, { limit: 80 }));
    },
    'states desktop': async () => { const s = await states(open, 'desktop', { out, most, budgetMs: 100000, writeSvg }); got.states.push(...s.found); got.skipped.push(...s.skipped); },
    'states phone': async () => { const s = await states(open, 'phone', { out, most: 8, budgetMs: 60000, writeSvg }); got.states.push(...s.found); got.skipped.push(...s.skipped); },
    visit: async () => { got.facts = await visit(open); },
    assets: async () => {
      got.assets = await collectAssets(openPage, browser, url, { dir, storageState, hide, loadedFontsOnly: true });
    },
    ...Object.fromEntries(WIDTHS.map(([name]) => [`measure ${name}`, async () => {
      const page = await open(name);
      const dump = await measure(page, { settleMs: 900 });
      write(`m-${name}.txt`, dump);
      await page.screenshot({ path: at(`full-${name}.png`), fullPage: true });
      await page.context().close();
    }])),
    motion: async () => {
      got.code = [];
      const text = await extract(url, { onFile: (u, body) => {
        const file = `${two(got.code.length)}-${(new URL(u, url).pathname.split('/').pop() || 'file').replace(/[^\w.-]+/g, '_').slice(-60)}`;
        fs.writeFileSync(at(`src/${file}`), body);
        got.code.push({ file: `src/${file}`, kb: Math.round(body.length / 1024), url: u });
      } });
      write('motion.md', text);
      got.motion = text;
    },
  };
  const began = Date.now();
  let result;
  try {
    result = await run(Object.entries(all).filter(([k]) => !only || only.some((o) => k.startsWith(o))), size, log);
    // What only came up later, behind a click or at another width, is not in the page the assets were taken from.
    if (got.assets) {
      const have = new Set([...got.assets.images, ...got.assets.fonts, ...got.assets.videos].map((a) => a.url));
      const base = (u) => u.split('?')[0], bases = new Set([...have].map(base));
      const missing = [...seen].filter((u) => !have.has(u) && !bases.has(base(u)) && !/\/_next\/image/.test(u)).slice(0, 120);
      got.assets.later = [];
      const context = storageState ? await browser.newContext({ storageState }) : null; // signed in, the files are too
      await run([...missing.entries()].map(([i, u]) => [`later ${i}`, async () => {
        const f = await download(u, path.join(dir, 'later'), url, context && context.request);
        if (f.bytes < 100 || /\.(bin|html?)$/.test(f.file)) fs.unlinkSync(f.file); else got.assets.later.push({ url: u, ...f });
      }]), 6, () => {});
      write('assets.json', JSON.stringify(got.assets, null, 2));
    }
  } finally {
    await browser.close();
  }
  const index = describe(url, got, result, Math.round((Date.now() - began) / 1000));
  write('collect.md', index);
  const { facts, sections = [] } = got;
  const stats = { sections: sections.filter((s) => s.kind === 'section').length, states: got.states.length, outline_kb: Math.round(sections.reduce((n, s) => n + s.bytes, 0) / 1024), elements: facts ? facts.elements : null, canvases: facts ? facts.canvases.length : null, page_height: facts ? facts.height : null, scenes: got.assets && got.assets.scenes ? got.assets.scenes.length : 0, failed: result.failed.length };
  write('collect.json', JSON.stringify({ url, at: new Date().toISOString(), stats, times: result.times, failed: result.failed, warnings: warningsOf(got) }, null, 2));
  return { index, stats, failed: result.failed };
}

function warningsOf({ facts, assets, unread }) {
  const w = [];
  if (!facts) return w;
  for (const c of facts.covers) w.push(`A layer pinned to the screen covers the page after about ${c.after} s: \`${c.by}\`. If it is a popup, pass --hide '${c.by}' to every command, this one too.`);
  for (const l of facts.layers) w.push(`Looks like a cookie banner: \`${l}\`. Pass --hide '${l}' to every command, this one too.`);
  if (facts.differs.length) w.push(`Two visits showed different headings (${facts.differs.slice(0, 4).map((d) => JSON.stringify(d.slice(0, 40))).join(', ')}): an A/B test or rotating content. Settle on one version before comparing.`);
  else if (Math.abs(facts.heights[0] - facts.heights[1]) > 8) w.push(`Two visits gave different page heights (${facts.heights.join(' and ')}px).`);
  for (const v of facts.videos.filter((x) => x.bad)) w.push(`This browser cannot play a video (${v.size}): ${v.src.slice(0, 120)}. The layout below it may be measured wrong.`);
  if (facts.frames.length) w.push(`Embedded frames, which nothing here looks into: ${facts.frames.slice(0, 5).join('; ')}`);
  if (facts.canvases.length) w.push(`Drawn by script (canvas): ${facts.canvases.slice(0, 6).join('; ')}. Its values are only in src/.`);
  if (assets && assets.scenes) w.push(`Lottie, Rive or 3D files: ${assets.scenes.map((s) => s.href).slice(0, 8).join(', ')}`);
  if (unread && unread.length) w.push(`Stylesheets the page may not read, so page/rules.css can lack their hovers: ${unread.slice(0, 4).join(', ')}`);
  return w;
}

function describe(url, got, { failed, times }, seconds) {
  const { facts, sections = [], assets, code = [] } = got, w = warningsOf(got);
  const out = [`# ${url}`, ''];
  if (facts) out.push(`title: ${facts.title}`, `description: ${facts.description}`, `site name: ${facts.siteName || '–'}; lang: ${facts.lang || '–'}; font smoothing: ${facts.text}`, `icons: ${facts.icons.join(', ') || '–'}`, `fonts loaded: ${facts.fonts.join(', ') || 'none (system fonts)'}`);
  if (got.frames) out.push(`page height: ${WIDTHS.map(([n]) => `${n} ${got.frames[n].height}`).join(', ')}; breakpoints in the CSS: ${got.widths.slice(0, 10).join(', ') || '–'}`);
  out.push('', '## Look at first', '', ...(w.length ? w.map((x) => `- ${x}`) : ['Nothing that would spoil a comparison.']));
  if (failed.length) out.push('', '## Not collected', '', ...failed.map((f) => `- ${f}`));
  if (got.frames && got.frames.around) out.push('', '## Around the sections (outermost first)', '', ...writeOutline([['desktop', got.frames.around.filter(Boolean).map((n, i, a) => ({ ...n, parent: i ? a[i - 1].id : 0 }))]]));
  out.push('', '## Sections', '', 'Each file has every visible element: `tag.name x,y WxH [attributes] "text" {styles}`, from the top left corner of the section, then what tablet and phone change. A style that is not written is the default or the parent\'s. `shots/` has a picture of each at desktop and phone.', '', '| File | Name | Desktop y, height | Phone height | KB |', '|---|---|---|---|---|');
  for (const s of sections) out.push(`| ${s.file} | ${s.name.replace(/\|/g, '/')}${s.kind === 'section' ? '' : ' (outside)'} | ${s.at.desktop ? s.at.desktop.join(', ') : '–'} | ${s.at.phone ? s.at.phone[1] : '–'} | ${(s.bytes / 1024).toFixed(1)} |`);
  out.push('', '## States behind a hover or a click', '', ...(got.states.length ? got.states.map((s) => `- ${s.file}: ${s.how} "${s.label}"`) : ['None found.']));
  if (got.skipped.length) out.push(`- Not opened: ${[...new Set(got.skipped)].slice(0, 20).join('; ')}`);
  out.push('', '## Other files', '', '- page/rules.css: hover, focus and pressed rules, keyframes in use', '- motion.md: motion values in the code; scroll.md: what the scroll drives', '- m-desktop.txt, m-tablet.txt, m-phone.txt: layout as `roto compare` reads it (give the file as the original); full-*.png: the whole page', '- svg/N.svg: inline icons, `use` resolved', '- assets.json: images, fonts and videos and where each is used');
  if (assets) out.push('', '```', summary(assets), ...(assets.later && assets.later.length ? [`later   ${assets.later.length}: seen only in a state or at another width, in ${path.dirname(assets.later[0].file)}`] : []), '```');
  if (code.length) out.push('', "The site's own code, for what is only there:", '', ...[...code].sort((a, b) => b.kb - a.kb).slice(0, 12).map((c) => `- ${c.file} (${c.kb} KB)`), ...(code.length > 12 ? [`- and ${code.length - 12} smaller`] : []));
  out.push('', `Collected in ${seconds} s (${Object.entries(times).map(([k, t]) => `${k} ${t}`).join(', ')}).`);
  return out.join('\n');
}

module.exports = { collect };
