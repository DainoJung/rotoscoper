/**
 * check.js
 * One look at everything measuring boxes does not show, for an original and
 * its rebuild at once:
 *
 *   text    every run of text on both pages, paired by its words: line breaks,
 *           the font that really rendered, size, weight, spacing, colour
 *   hover   every link and button, pointed at one after another (desktop):
 *           what changes, and whether something else lies over it
 *   looks   the pages side by side at each stop on the way down, with the
 *           places that differ marked, worst first
 *   errors  console errors, failed requests, sideways scroll
 *
 * Boxes and positions are left to `roto compare`.
 *
 * CLI: roto check <original> <rebuild> --viewport desktop,tablet,phone --out spec/check
 */
const fs = require('fs');
const path = require('path');
const { openPage } = require('./browser.js');
const { matrix } = require('./hover-probe.js');
const { scrollPage } = require('./section-geometry.js');

// Runs in the page first. lab(), oklch() and the like come out as the rgb a screen shows, so two ways to write a colour are one.
function installColors() {
  if (window.__rotoRgb) return;
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true }), known = new Map();
  window.__rotoRgb = (v) => {
    if (!v || /^rgba?\(/.test(v) || !/^[a-z-]+\(/.test(v)) return v;
    if (!known.has(v)) {
      g.clearRect(0, 0, 1, 1);
      g.fillStyle = v;
      g.fillRect(0, 0, 1, 1);
      const [r, gr, b, a] = g.getImageData(0, 0, 1, 1).data;
      known.set(v, a === 255 ? `rgb(${r}, ${gr}, ${b})` : `rgba(${r}, ${gr}, ${b}, ${+(a / 255).toFixed(2)})`);
    }
    return known.get(v);
  };
}

// Runs in the page. Marks each block of text once, and gives what is known of the ones on screen now.
function textNow({ ignore = null } = {}) {
  const T = (window.__rotoText = window.__rotoText || { next: 0 });
  const boundary = (e) => {
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const d = getComputedStyle(p).display;
      if (d === 'contents') continue;
      if (!d.startsWith('inline')) return p;
      if (d !== 'inline' && /^(A|BUTTON)$/.test(p.tagName)) return p;
    }
    return document.body;
  };
  const blocks = new Map();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const spaced = new Set(); // text that a space comes before
  for (let n = walk.nextNode(), space = true; n; n = walk.nextNode()) {
    const e = n.parentElement;
    if (space || /^\s/.test(n.textContent)) spaced.add(n);
    space = /\s$/.test(n.textContent);
    if (!n.textContent.trim() || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) || (ignore && e.closest(ignore))) continue;
    const b = boundary(e);
    if (!blocks.has(b)) blocks.set(b, []);
    blocks.get(b).push(n);
  }
  const out = [];
  for (const [b, nodes] of blocks) {
    const r = b.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    let o = 1, pinned = false;
    // Below an absolutely placed element, only its containing block and what holds that can clip it:
    // a 0x0 box with overflow clip around it (Framer wraps whole sections so) hides nothing.
    let escapeTo = null;
    for (let p = nodes[0].parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.visibility === 'hidden') o = 0;
      o *= +s.opacity;
      if (s.position === 'fixed' || s.position === 'sticky') pinned = true;
      if (p === escapeTo) escapeTo = null;
      if (escapeTo) continue;
      const q = p.getBoundingClientRect();
      if (s.overflow !== 'visible' && (q.width <= 2 || q.height <= 2)) o = 0; // text for screen readers only
      if (s.position === 'fixed') escapeTo = document.documentElement;
      else if (s.position === 'absolute') escapeTo = p.offsetParent || document.documentElement;
    }
    const parts = [], range = document.createRange();
    for (const n of nodes) {
      for (const m of n.textContent.matchAll(/\S+/g)) {
        range.setStart(n, m.index);
        range.setEnd(n, m.index + 1);
        const c = range.getClientRects()[0];
        if (!c || !c.width) continue;
        range.setEnd(n, m.index + m[0].length);
        const rects = range.getClientRects();
        parts.push({ w: m[0], joins: !m.index && !spaced.has(n), top: c.top, h: c.height, left: c.left, right: rects[rects.length - 1].right });
      }
    }
    if (!parts.length || o < 0.5) continue;
    const lines = [];
    let floor = null;
    for (const p of parts) {
      const mid = p.top + p.h / 2;
      if (floor === null || mid > floor) { lines.push([]); floor = p.top + p.h; }
      // A word cut into letters, each its own element, is one word: nothing but a hair lies between them.
      const line = lines[lines.length - 1], last = line[line.length - 1];
      if (last && p.joins && p.left - last.right < p.h * 0.08 && p.left >= last.left) { last.w += p.w; last.right = p.right; } else line.push({ ...p });
    }
    const s = getComputedStyle(nodes.reduce((a, n) => (n.textContent.trim().length > a.textContent.trim().length ? n : a)).parentElement);
    if (!b.hasAttribute('data-roto-text')) b.setAttribute('data-roto-text', String(T.next++));
    out.push({
      id: +b.getAttribute('data-roto-text'), o, pinned, smoothing: s.webkitFontSmoothing, drawn: nodes[0].parentElement.namespaceURI.endsWith('svg'), // text along a path has no lines
      lines: lines.map((l) => l.map((p) => p.w).join(' ')), x: Math.round(Math.min(...parts.map((p) => p.left))), y: Math.round(parts[0].top + scrollY), top: Math.round(parts[0].top), // of the words, not of a box that may have padding
     
      size: parseFloat(s.fontSize), weight: s.fontWeight, height: s.lineHeight, spacing: s.letterSpacing === 'normal' ? 0 : parseFloat(s.letterSpacing) * (s.letterSpacing.endsWith('%') ? parseFloat(s.fontSize) / 100 : 1), color: __rotoRgb(nodes[0].parentElement.namespaceURI.endsWith('svg') ? s.fill : s.color),
      clear: s.webkitTextFillColor, transform: s.textTransform, style: s.fontStyle, axes: s.fontVariationSettings,
      asked: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
    });
  }
  return out;
}

// Runs in the page: a layer pinned to the screen that covers most of it now, by a name --hide takes.
function coverNow() {
  const seen = new Map();
  for (const [fx, fy] of [[0.5, 0.5], [0.12, 0.3], [0.88, 0.3], [0.12, 0.8], [0.88, 0.8]]) {
    let top = null;
    for (let e = document.elementFromPoint(innerWidth * fx, innerHeight * fy); e && e !== document.body && e !== document.documentElement; e = e.parentElement || (e.getRootNode().host ?? null)) if (getComputedStyle(e).position === 'fixed') top = e;
    if (top) seen.set(top, (seen.get(top) || 0) + 1);
  }
  const [e, n] = [...seen].sort((a, b) => b[1] - a[1])[0] || [];
  if (!e || n < 4) return null;
  const cls = [...e.classList].find((c) => /^[a-z][\w-]*$/i.test(c));
  return e.id ? `#${CSS.escape(e.id)}` : cls ? `.${cls}` : e.getAttribute('role') ? `[role=${e.getAttribute('role')}]` : e.localName;
}

/** Goes down the page once: the text on it, a picture of each stop. */
async function lookThrough(page, { settleMs, ignore, tops = null, stay = false }) {
  const height = page.viewportSize().height;
  const to = (y) => page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
  const read = () => page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; !stay && y < (await read()) && y < 60000; y += height) { await to(y); await page.waitForTimeout(100); }
  if (!stay) await to(0);
  await page.evaluate(installColors);
  await page.waitForTimeout(500);
  const texts = new Map(), shots = [], covers = [];
  const total = await read();
  const step = Math.max(Math.round(height * 0.85), Math.ceil(total / 40));
  const stops = stay ? [await page.evaluate(() => scrollY)] : tops || Array.from({ length: Math.max(1, Math.ceil((total - height) / step) + 1) }, (_, i) => Math.min(i * step, Math.max(0, total - height)));
  for (const y of stops) {
    if (!stay) await to(y);
    await page.waitForTimeout(settleMs);
    for (const t of await page.evaluate(textNow, { ignore })) {
      const had = texts.get(t.id);
      // Kept as seen nearest the middle of the screen, where an entrance has played.
      const off = Math.abs(t.top - height / 2);
      if (!had || off < had.off) texts.set(t.id, { ...t, off });
    }
    const cover = await page.evaluate(coverNow);
    if (cover) covers.push({ y, by: cover });
    const picture = async () => (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64');
    const data = await picture();
    // Again a moment later: what changed in between moves by itself, and is not a difference between the pages.
    const playing = await page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.paused).map((v) => { const r = v.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }).filter(([x, yy, w, h]) => w && h && yy < innerHeight && yy + h > 0 && x < innerWidth && x + w > 0));
    await page.waitForTimeout(250);
    shots.push({ y: await page.evaluate(() => Math.round(scrollY)), data, later: await picture(), playing });
  }
  await renderedFonts(page, texts);
  return { height: total, texts: [...texts.values()], shots, covers };
}

// The font Chromium really used, which the styles do not tell: a name that is not there falls through to the next.
async function renderedFonts(page, texts) {
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-roto-text]' });
    for (const nodeId of nodeIds.slice(0, 1200)) {
      const [{ attributes }, { fonts }] = await Promise.all([cdp.send('DOM.getAttributes', { nodeId }), cdp.send('CSS.getPlatformFontsForNode', { nodeId })]);
      const t = texts.get(+attributes[attributes.indexOf('data-roto-text') + 1]);
      const most = fonts.sort((a, b) => b.glyphCount - a.glyphCount)[0];
      if (t && most) Object.assign(t, { font: most.familyName, own: most.isCustomFont });
    }
    await cdp.detach();
  } catch { /* without it the asked-for name stands */ }
}

const words = (t) => t.lines.join('').toLowerCase().replace(/[\s\u00a0\u200b]/g, '');

function pairTexts(a, b) {
  const byWords = new Map();
  for (const t of b) (byWords.get(words(t)) || byWords.set(words(t), []).get(words(t))).push(t);
  const pairs = [], alone = [], seenB = new Set();
  const byPlace = (l) => [...l].sort((p, q) => p.y - q.y || p.x - q.x);
  const taken = new Set();
  for (const t of byPlace(a)) {
    const k = words(t), l = byWords.get(k);
    if (!l) { alone.push(t); continue; }
    seenB.add(k);
    // Said twice on the page: each goes with the one that lies nearest to it.
    const far = (p) => Math.abs(p.x - t.x) + Math.abs(p.y - t.y) + (Math.abs(p.size - t.size) > 1 ? 200 : 0);
    const free = l.filter((p) => !taken.has(p)).sort((p, q) => far(p) - far(q))[0];
    if (free) { taken.add(free); pairs.push([t, free]); }
  }
  // The same words cut up differently (a line per element here, one element there) are not missing.
  const whole = (list) => byPlace(list).map(words).join('');
  const inA = whole(a), inB = whole(b);
  const real = (t) => words(t).length > 1;
  return {
    pairs,
    missing: alone.filter((t) => real(t) && !inB.includes(words(t))),
    extra: b.filter((t) => real(t) && !seenB.has(words(t)) && !inA.includes(words(t))),
  };
}

const rgb = (v) => { const n = (String(v).match(/[\d.]+/g) || []).map(Number); return /^rgba?\(/.test(v) ? [n[0], n[1], n[2], n[3] ?? 1] : null; };
function sameColor(p, q) {
  if (p === q) return true;
  const a = rgb(p), b = rgb(q);
  if (!a || !b) return false;
  return (a[3] === 0 && b[3] === 0) || (a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) <= 10) && Math.abs(a[3] - b[3]) <= 0.06);
}

function textDiff([a, b]) {
  const out = [];
  const say = (what, p, q) => out.push(`${what} ${p} → ${q}`);
  if (!a.drawn && (a.lines.length !== b.lines.length || a.lines.some((l, i) => l.replace(/\s/g, '').toLowerCase() !== b.lines[i].replace(/\s/g, '').toLowerCase()))) {
    const cut = (t) => t.lines.slice(0, 4).map((l) => (l.length > 26 ? `…${l.slice(-24)}` : l)).join(' / ');
    say('lines', `${a.lines.length} (${cut(a)})`, `${b.lines.length} (${cut(b)})`);
  }
  // A web font's own name is often scrambled by the site, so it only counts when one side fell back to an installed font.
  if (a.font && b.font && a.font !== b.font && !(a.own && b.own)) say('font', `${a.font}${a.own ? '' : ' (installed)'}`, `${b.font}${b.own ? '' : ' (installed)'}`);
  if (Math.abs(a.size - b.size) > 0.3) say('size', a.size, b.size);
  if (a.weight !== b.weight) say('weight', a.weight, b.weight);
  if (Math.abs(a.spacing - b.spacing) > 0.06) say('spacing', a.spacing.toFixed(2), b.spacing.toFixed(2));
  const lh = (t) => (t.height === 'normal' ? null : parseFloat(t.height));
  if (lh(a) && lh(b) && Math.abs(lh(a) - lh(b)) > 0.6) say('line height', a.height, b.height);
  if (!sameColor(a.color, b.color) && a.clear !== 'rgba(0, 0, 0, 0)') say('colour', a.color, b.color);
  if (a.style !== b.style) say('style', a.style, b.style);
  if (a.axes !== b.axes && !(a.own && b.own && (a.axes === 'normal' || b.axes === 'normal'))) say('axes', a.axes, b.axes);
  if (Math.abs(a.x - b.x) > 4) say('left', a.x, b.x);
  return out;
}

// Thinner or bolder strokes all over the page: said once, not on every text.
function smoothingDiff(pairs) {
  const off = pairs.filter(([a, b]) => a.smoothing && b.smoothing && a.smoothing !== b.smoothing);
  return off.length ? { count: off.length, original: off[0][0].smoothing, rebuild: off[0][1].smoothing } : null;
}

// Higher or lower than the texts around it are: a page longer above moves them all, one that is out of line stands out.
function offBy([a, b], pairs) {
  if (a.drawn) return [];
  const around = pairs.filter(([p]) => p !== a && Math.abs(p.y - a.y) < 500).map(([p, q]) => q.y - p.y).sort((p, q) => p - q);
  if (around.length < 4) return [];
  const usual = around[Math.floor(around.length / 2)], off = b.y - a.y - usual;
  return Math.abs(off) > 3 && Math.abs(off) <= 80 && around.filter((d) => Math.abs(d - usual) <= 1).length >= around.length * 0.6 ? [`${Math.abs(off)}px ${off > 0 ? 'lower' : 'higher'} than what is around it`] : [];
}

const CONTROLS = 'a[href], button, [role=button], summary';
const HOVERED = ['background', 'color', 'opacity', 'transform', 'shadow', 'border', 'filter', 'underline', 'width'];

// Runs in the page: numbers every link and button that can be seen, once per label.
function findControls({ selector, ignore }) {
  const out = [], count = {};
  for (const e of document.querySelectorAll(selector)) {
    if (ignore && e.closest(ignore)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 8 || r.height < 8 || r.right <= 0 || r.left >= innerWidth || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (r.bottom + scrollY <= 0) continue; // a "skip to content" link parked above the page
    const img = e.querySelector('img[alt]');
    const name = (e.innerText || e.getAttribute('aria-label') || (img && img.alt) || e.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const k = name.toLowerCase().replace(/\s/g, '');
    if (!k) continue;
    count[k] = (count[k] || 0) + 1;
    if (count[k] > 2) continue;
    e.setAttribute('data-roto-control', String(out.length));
    out.push({ id: out.length, key: `${k}:${count[k]}`, name, x: r.x, y: r.y + scrollY, w: r.width, h: r.height,
      icons: [...e.querySelectorAll('svg, img')].map((i) => i.getBoundingClientRect()).filter((i) => i.width > 3 && i.width < 80).map((i) => [i.x - r.x, i.y - r.y, i.width, i.height].map(Math.round)) });
  }
  return out;
}

// Runs in the page: how the control, what is in it and the card around it look now.
function controlNow(id) {
  const e = document.querySelector(`[data-roto-control="${id}"]`);
  if (!e || !e.isConnected) return null;
  let card = e;
  for (let p = e.parentElement, i = 0; p && p !== document.body && i < 4; p = p.parentElement, i++) if (p.offsetWidth < innerWidth * 0.6 && p.offsetHeight < innerHeight * 0.9 && p.querySelectorAll('a,button').length <= 2) card = p;
  return [card, ...card.querySelectorAll('*')].slice(0, 120).flatMap((n) => [null, '::before', '::after'].map((ps) => {
    const s = getComputedStyle(n, ps);
    if (ps && (s.content === 'none' || s.content === 'normal')) return null;
    const whole = (() => {
      try {
        const of = (v, f) => (v && v !== 'none' ? f(v.split(' ')) : '');
        const px = (v, i) => (v.endsWith('%') ? `${(parseFloat(v) / 100) * (i ? n.offsetHeight : n.offsetWidth)}px` : v);
        const t = `${of(s.translate, (v) => `translate(${v.slice(0, 2).map(px).join(',')})`)} ${of(s.rotate, (v) => `rotate(${v[0]})`)} ${of(s.scale, (v) => `scale(${v.slice(0, 2).join(',')})`)} ${s.transform === 'none' ? '' : s.transform}`.trim();
        return t ? new DOMMatrix(t).toString() : 'none';
      } catch { return s.transform; }
    })();
    return {
      background: `${__rotoRgb(s.backgroundColor)}${s.backgroundImage === 'none' ? '' : ' picture'}`, color: __rotoRgb(s.color), opacity: s.opacity, transform: whole, shadow: s.boxShadow, border: s.borderTopWidth === '0px' ? 'none' : __rotoRgb(s.borderTopColor),
      filter: s.filter, underline: `${s.textDecorationLine}${s.textDecorationLine === 'none' ? '' : ` ${__rotoRgb(s.textDecorationColor)}`} ${s.backgroundSize === 'auto' ? '' : s.backgroundSize}`.trim(), width: s.width, shown: s.visibility !== 'hidden' && s.display !== 'none',
    };
  }));
}

// `part` of `parts`: the same list in every tab, each tab pointing at its share.
async function hoverAll(page, { ignore, only = null, most = 90, waitMs = 380, part = 0, parts = 1, stay = false }) {
  await page.evaluate(installColors);
  if (!stay) await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const list = (await page.evaluate(findControls, { selector: CONTROLS, ignore })).filter((c) => [...c.key].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7) % parts === part); // by name: a tab may see one control more than another
  const out = [];
  for (const c of list) {
    if (only && !only.includes(c.key)) continue;
    if (c.id >= most) { out.push({ ...c, over: null, changes: null }); continue; } // known by name, not pointed at
    const at = await page.evaluate(async (id) => {
      const e = document.querySelector(`[data-roto-control="${id}"]`);
      if (!e) return null;
      const r0 = e.getBoundingClientRect();
      if (r0.top < 80 || r0.bottom > innerHeight - 20) scrollTo({ top: r0.top + scrollY - innerHeight / 2, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 250));
      const r = e.getClientRects()[0];
      if (!r) return null;
      const x = Math.min(Math.max(r.x + r.width / 2, 1), innerWidth - 2), y = r.y + r.height / 2;
      const top = document.elementFromPoint(x, y);
      const over = top && top !== e && !e.contains(top) && !top.contains(e) ? `<${top.localName}${top.id ? `#${top.id}` : ''}${typeof top.className === 'string' && top.className ? `.${top.className.split(/\s+/)[0]}` : ''}>` : null;
      return { x, y, over, inside: y > 0 && y < innerHeight };
    }, c.id);
    if (!at || !at.inside) { out.push({ ...c, over: null, changes: null }); continue; }
    await page.mouse.move(2, 2);
    const first = await page.evaluate(controlNow, c.id);
    await page.waitForTimeout(120);
    const before = await page.evaluate(controlNow, c.id);
    await page.mouse.move(at.x, at.y, { steps: 2 });
    await page.waitForTimeout(waitMs);
    const after = await page.evaluate(controlNow, c.id);
    if (!first || !before || !after) continue;
    const changes = [];
    after.forEach((a, i) => {
      const b = before[i], f = first[i];
      if (!a || !b || !f || !a.shown) return;
      // What had already been changing before the pointer came moves by itself.
      for (const p of HOVERED) if (a[p] !== b[p] && b[p] === f[p] && !(p === 'width' && Math.abs(parseFloat(a.width) - parseFloat(b.width)) < 2)) changes.push({ prop: p, before: b[p], after: a[p] });
    });
    out.push({ ...c, over: at.over, changes });
  }
  await page.mouse.move(2, 2);
  return out;
}

function sameChange(p, q) {
  if (p.prop !== q.prop) return false;
  if (['background', 'color', 'border'].includes(p.prop)) return sameColor(p.after, q.after);
  if (p.prop === 'opacity') return Math.abs(p.after - q.after) <= 0.08;
  if (p.prop === 'transform') { const a = matrix(p.after), b = matrix(q.after); return a.every((v, i) => Math.abs(v - b[i]) <= (i < 4 ? 0.02 : 2)); }
  return true; // a shadow, a filter, an underline or a width: that it changes is what is compared
}

// Colour reaches every child, and a moved card its whole content: said once.
function distinct(changes) {
  const out = [];
  for (const c of changes) if (!out.some((d) => d.prop === c.prop && d.before === c.before && d.after === c.after)) out.push(c);
  return out;
}

function hoverDiff(a, b) {
  const theirs = new Map(b.map((c) => [c.key, c]));
  // Named otherwise (a hidden copy of its label, no label at all): the control in the same place is the same control.
  const free = new Set(b.filter((c) => !a.some((o) => o.key === c.key)));
  for (const o of a) {
    if (theirs.has(o.key)) continue;
    const t = [...free].find((c) => Math.abs(c.x + c.w / 2 - o.x - o.w / 2) < 14 && Math.abs(c.y + c.h / 2 - o.y - o.h / 2) < 40 && Math.abs(c.w - o.w) < 20 && Math.abs(c.h - o.h) < 20);
    if (t) { theirs.set(o.key, t); free.delete(t); }
  }
  const rows = [];
  let same = 0;
  const say = (l) => l.slice(0, 3).map((c) => `${c.prop} ${c.before} → ${c.after}`.slice(0, 110)).join('; ') + (l.length > 3 ? `; ${l.length - 3} more` : '');
  for (const o of a) {
    const r = theirs.get(o.key);
    if (!r) continue;
    const pair = o.icons.length === r.icons.length ? o.icons.map((p, i) => [p, r.icons[i]]).find(([p, q]) => Math.abs(p[2] - q[2]) > 2 || Math.abs(p[3] - q[3]) > 2 || Math.abs(p[0] - q[0]) > 4 || Math.abs(p[1] - q[1]) > 4) : null;
    if (pair) { const said = ([x, y, w, h]) => `icon ${w}x${h} at ${x},${y}`; rows.push([o.name, said(pair[0]), said(pair[1])]); }
    if (!o.changes || !r.changes) continue;
    if (r.over && !o.over) { rows.push([o.name, 'can be pointed at', `${r.over} lies over it`]); continue; }
    if (o.over) continue;
    const p = distinct(o.changes), q = distinct(r.changes);
    const lost = p.filter((c) => !q.some((d) => sameChange(c, d))), more = q.filter((c) => !p.some((d) => sameChange(c, d)));
    // One property written on another element of the same button is the same to a visitor.
    if (!lost.length && !more.length) same++;
    else rows.push([o.name, lost.length ? say(lost) : 'none of this', more.length ? say(more) : 'none of this']);
  }
  return { rows, same, unpaired: a.filter((o) => !theirs.has(o.key)).map((o) => o.name) };
}

// Runs in a blank page: both pictures side by side with the cells that differ outlined, and the share of them.
async function drawPair([left, right, laterLeft, laterRight, playing]) {
  const load = async (s) => createImageBitmap(await (await fetch(`data:image/jpeg;base64,${s}`)).blob());
  const [a, b, a2, b2] = await Promise.all([left, right, laterLeft, laterRight].map(load));
  const W = a.width, H = Math.min(a.height, b.height), cell = 24;
  const small = (im) => {
    const c = new OffscreenCanvas(Math.ceil(W / 6), Math.ceil(H / 6)), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, W / 6, H / 6);
    return g.getImageData(0, 0, c.width, c.height);
  };
  const p = small(a), q = small(b), p2 = small(a2), q2 = small(b2), per = cell / 6;
  const apart = (m, n, x, y) => {
    let d = 0;
    for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) { const k = ((y + j) * m.width + x + i) * 4; d += Math.max(Math.abs(m.data[k] - n.data[k]), Math.abs(m.data[k + 1] - n.data[k + 1]), Math.abs(m.data[k + 2] - n.data[k + 2])); }
    return d / (per * per);
  };
  const inVideo = (x, y) => playing.some(([vx, vy, vw, vh]) => x + cell / 2 >= vx && x + cell / 2 <= vx + vw && y + cell / 2 >= vy && y + cell / 2 <= vy + vh);
  const c = new OffscreenCanvas(W * 2 + 12, H), g = c.getContext('2d');
  g.fillStyle = '#f0f';
  g.fillRect(0, 0, c.width, H);
  g.drawImage(a, 0, 0);
  g.drawImage(b, W + 12, 0);
  let off = 0, all = 0, moving = 0;
  for (let y = 0; y + per <= p.height; y += per) {
    for (let x = 0; x + per <= p.width; x += per) {
      all++;
      if (apart(p, q, x, y) <= 18) continue;
      const self = inVideo(x * 6, y * 6) || apart(p, p2, x, y) > 6 || apart(q, q2, x, y) > 6;
      if (self) moving++; else off++;
      g.fillStyle = self ? 'rgba(0,120,255,.16)' : 'rgba(255,0,80,.22)';
      g.fillRect(W + 12 + x * 6, y * 6, cell, cell);
    }
  }
  const out = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.72 })).arrayBuffer());
  let s = '';
  for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode(...out.subarray(i, i + 32768));
  return { share: off / all, spots: off, moving: moving / all, data: btoa(s) };
}

// Where the rebuild shows what the original shows at this stop: a page that is 40px longer above is not another page below.
function mappedStops(stops, pairs, viewHeight, end) {
  const count = new Map();
  for (const [a] of pairs) count.set(words(a), (count.get(words(a)) || 0) + 1);
  // A text pinned to the screen (a sticky header) lies at whatever scroll it was last seen: it says nothing of the page.
  const sure = pairs.filter(([a, b]) => count.get(words(a)) === 1 && Math.abs(a.x - b.x) < 40 && !a.pinned && !b.pinned);
  return stops.map((y) => {
    const mid = y + viewHeight / 2;
    const near = sure.filter(([a]) => Math.abs(a.y - mid) < viewHeight * 0.6).map(([a, b]) => b.y - a.y).sort((p, q) => p - q);
    const shift = near.length > 1 ? near[Math.floor(near.length / 2)] : 0;
    return Math.max(0, Math.min(Math.abs(shift) < viewHeight ? y + shift : y, end));
  });
}

async function openWatched(browser, url, opts) {
  const errors = [];
  let status = null;
  const page = await openPage(browser, url, {
    ...opts,
    beforeGoto: (p) => {
      p.on('pageerror', (e) => errors.push(`error: ${String(e.message).split('\n')[0]}`));
      p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text().split('\n')[0].slice(0, 160)}`); });
      p.on('response', (r) => {
        if (r.request().isNavigationRequest() && r.frame() === p.mainFrame()) status = r.status();
        if (r.status() >= 400) errors.push(`${r.status()} ${r.url().slice(0, 160)}`);
      });
      p.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test((r.failure() || {}).errorText || '')) errors.push(`failed: ${r.url().slice(0, 160)}`); });
    },
  });
  return { page, errors, status: () => status };
}

/** One side of one viewport: { height, texts, shots, controls, errors, status, title, sideways }. */
async function lookAtPage(browser, url, { viewport, open, settleMs, ignore, hover, stay = false }) {
  const { page, errors, status } = await openWatched(browser, url, { ...open, viewport });
  const tabs = 3;
  const point = async (part) => {
    const other = await openWatched(browser, url, { ...open, viewport });
    try {
      if (!stay) await scrollPage(other.page, { step: 800, waitMs: 60 });
      return await hoverAll(other.page, { ignore, part, parts: tabs, stay });
    } finally {
      await other.page.context().close();
    }
  };
  try {
    const [seen, ...parts] = await Promise.all([lookThrough(page, { settleMs, ignore, stay }), ...(hover ? Array.from({ length: tabs }, (_, i) => point(i)) : [])]);
    const controls = hover ? parts.flat().sort((p, q) => p.id - q.id) : null;
    const more = await page.evaluate(() => ({ title: document.title, sideways: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth) }));
    return { ...seen, controls, errors: [...new Set(errors)], status: status(), ...more };
  } finally {
    await page.context().close();
  }
}

async function retake(browser, url, { viewport, open, settleMs, tops }) {
  const { page } = await openWatched(browser, url, { ...open, viewport });
  try {
    return (await lookThrough(page, { settleMs, ignore: null, tops })).shots;
  } finally {
    await page.context().close();
  }
}

async function checkViewport(browser, original, rebuild, { viewport, open, settleMs = 700, ignore = null, hover = true, stay = false, out, cache = null }) {
  const phone = /^(phone|tablet)$/.test(viewport);
  const opts = { viewport, open, settleMs, ignore, hover: hover && !phone, stay };
  const [a, b] = await Promise.all([
    (async () => {
      const kept = cache && cache.get(opts);
      if (kept) return { ...kept, cached: true };
      const fresh = await lookAtPage(browser, original, opts);
      if (cache && !(fresh.status >= 400)) cache.put(opts, fresh);
      return fresh;
    })(),
    lookAtPage(browser, rebuild, opts),
  ]);
  if (a.controls && b.controls) {
    // A hover seen on one page only is looked for once more on the other, alone and with more time: a busy page misses some.
    const none = (c) => c && c.changes && !c.changes.length && !c.over, some = (c) => c && c.changes && c.changes.length;
    const again = async (side, other, url) => {
      const only = side.controls.filter((c) => none(c) && some(other.controls.find((d) => d.key === c.key))).map((c) => c.key);
      if (!only.length) return;
      const { page } = await openWatched(browser, url, { ...open, viewport });
      try {
        if (!stay) await scrollPage(page, { step: 800, waitMs: 60 });
        for (const c of await hoverAll(page, { ignore, only, waitMs: 700, stay })) if (some(c)) Object.assign(side.controls.find((d) => d.key === c.key), { changes: c.changes });
      } finally {
        await page.context().close();
      }
    };
    await Promise.all([again(a, b, original), again(b, a, rebuild)]);
    if (cache && !a.cached && !(a.status >= 400)) cache.put(opts, a);
  }
  const { pairs, missing, extra } = pairTexts(a.texts, b.texts);
  const view = { desktop: 900, tablet: 1080, phone: 844 }[viewport] || +String(viewport).split('x')[1];
  const tops = stay ? a.shots.map((s) => s.y) : mappedStops(a.shots.map((s) => s.y), pairs, view, Math.max(0, b.height - view));
  // The first look at the rebuild already holds a stop taken at the right place; only the others are taken again.
  const close = (y) => (stay ? b.shots[0] : null) || b.shots.find((s) => Math.abs(s.y - y) <= 1);
  const again = tops.filter((y) => !close(y));
  const taken = again.length ? await retake(browser, rebuild, { viewport, open, settleMs, tops: again }) : [];
  const looks = [];
  const blank = await browser.newPage();
  try {
    for (const [i, s] of a.shots.entries()) {
      const against = (mine) => blank.evaluate(drawPair, [s.data, mine.data, s.later, mine.later, [...s.playing, ...mine.playing]]);
      let best = await against(close(tops[i]) || taken[again.indexOf(tops[i])]);
      // Texts that move themselves can point to a wrong place: the same scroll is tried too, and the closer one counts.
      const plain = !close(tops[i]) && close(s.y);
      if (plain) { const other = await against(plain); if (other.share < best.share) best = other; }
      const { share, spots, moving, data } = best;
      const file = `${viewport}-${String(i).padStart(2, '0')}.jpg`;
      fs.writeFileSync(path.join(out, file), Buffer.from(data, 'base64'));
      const heading = a.texts.filter((t) => t.y >= s.y - 40 && t.y < s.y + view * 0.8).sort((p, q) => q.size - p.size)[0];
      looks.push({ file, y: s.y, share, spots, moving, near: heading ? heading.lines.join(' ').slice(0, 40) : '' });
    }
  } finally {
    await blank.close();
  }
  return {
    viewport, original: a, rebuild: b,
    text: { smoothing: smoothingDiff(pairs), rows: pairs.map((p) => [p[0], [...textDiff(p), ...offBy(p, pairs)]]).filter(([, d]) => d.length), same: pairs.length, missing, extra },
    hover: a.controls && b.controls ? hoverDiff(a.controls, b.controls) : null,
    looks: looks.sort((p, q) => q.share - p.share),
  };
}

const cell = (s) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ');
const pct = (n) => `${Math.round(n * 100)}%`;
const short = (t) => t.lines.join(' ').slice(0, 44);

function warnings(r) {
  const out = [];
  if (r.original.status >= 400) out.push(`The original answered ${r.original.status}: this may not be the page you mean. Try again later.`);
  const p = r.original.texts.length, q = r.rebuild.texts.length;
  if (p < 5 && q > 20) out.push(`The original shows almost no text ("${r.original.title}"): it may be a page that holds visitors back. Try again later.`);
  const c = (r.original.covers || [])[0];
  if (c && !(r.rebuild.covers || []).length) out.push(`A layer pinned to the screen covers the original from scroll ${c.y}: ${c.by}. If it is a popup or a banner, leave it out with --hide '${c.by}'.`);
  return out;
}

function summaryLine(r) {
  const parts = [
    `text ${r.text.rows.length + r.text.missing.length + r.text.extra.length + (r.text.smoothing ? 1 : 0) || 'clean'}`,
    ...(r.hover ? [`hover ${r.hover.rows.length || 'clean'}`] : []),
    `looks ${r.looks.filter((l) => l.share > 0.05).length} of ${r.looks.length} stops differ${r.looks[0] && r.looks[0].share > 0.05 ? ` (worst ${r.looks[0].file}, ${pct(r.looks[0].share)})` : ''}`,
    `errors ${r.rebuild.errors.length || 'none'}`,
    ...(r.rebuild.sideways && !r.original.sideways ? [`scrolls sideways by ${r.rebuild.sideways}px`] : []),
  ];
  return [`${r.viewport}: ${parts.join(', ')}`, ...warnings(r).map((w) => `  ${w}`)].join('\n');
}

function report(r, { limit = 40 } = {}) {
  const out = [`## ${r.viewport}`, '', ...warnings(r).map((w) => `**${w}**\n`)];
  const more = (n) => (n > limit ? [`\n${n - limit} more`] : []);
  const { rows, missing, extra, same } = r.text;
  out.push(`### Text (${same - rows.length} of ${same} alike)`, '');
  if (r.text.smoothing) out.push(`Font smoothing on ${r.text.smoothing.count} texts: \`-webkit-font-smoothing: ${r.text.smoothing.original}\` on the original, \`${r.text.smoothing.rebuild}\` on the rebuild; on a Mac the strokes look thinner or bolder for it.`, '');
  if (rows.length) {
    // One wrong style on ten list items is one thing to fix.
    const groups = new Map();
    for (const [t, d] of rows) { const k = d.join('; '); (groups.get(k) || groups.set(k, []).get(k)).push(t); }
    out.push('| Text | At y | Original → rebuild |', '|---|---|---|', ...[...groups].slice(0, limit).map(([d, l]) => `| ${cell(short(l[0]))}${l.length > 1 ? ` (and ${l.length - 1} more)` : ''} | ${l[0].y} | ${cell(d)} |`), ...more(groups.size), '');
  }
  if (missing.length) out.push(`Only on the original: ${missing.slice(0, limit).map((t) => `"${short(t)}" (y${t.y})`).join(', ')}`, '');
  if (extra.length) out.push(`Only on the rebuild: ${extra.slice(0, limit).map((t) => `"${short(t)}" (y${t.y})`).join(', ')}`, '');
  if (r.hover) {
    out.push(`### Links and buttons (${r.hover.same} hover alike)`, '');
    if (r.hover.rows.length) out.push('| On | Original only | Rebuild only |', '|---|---|---|', ...r.hover.rows.slice(0, limit).map((c) => `| ${c.map(cell).join(' | ')} |`), ...more(r.hover.rows.length), '');
    if (r.hover.unpaired.length) out.push(`Not found on the rebuild by its label: ${r.hover.unpaired.slice(0, 20).map((n) => `"${n.slice(0, 30)}"`).join(', ')}`, '');
  }
  out.push('### Looks (original left, rebuild right, what differs in red, what moves by itself in blue and not counted)', '', ...r.looks.slice(0, 12).map((l) => `- ${pct(l.share)}${l.share < 0.01 && l.spots ? ` (${l.spots} small spots)` : ''}${l.moving > 0.02 ? ` (and ${pct(l.moving)} moving)` : ''} ${l.file} (scroll ${l.y}${l.near ? `, "${l.near}"` : ''})`), '');
  if (r.rebuild.errors.length || r.rebuild.sideways) out.push('### Errors on the rebuild', '', ...r.rebuild.errors.slice(0, 20).map((e) => `- ${e}`), ...(r.rebuild.sideways ? [`- the page is ${r.rebuild.sideways}px wider than the screen`] : []), '');
  return out.join('\n');
}

module.exports = { coverNow, checkViewport, report, summaryLine, pairTexts, textDiff, hoverDiff, sameColor };
