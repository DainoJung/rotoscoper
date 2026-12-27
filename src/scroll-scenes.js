/**
 * scroll-scenes.js
 * Find what a page moves with the scroll, without being told where to look:
 * go down in even steps, note for every visible element where it is, how large,
 * how see-through, and where its video stands, then go back up the same way.
 *
 * What has the same value at the same scrollY both times and another value
 * elsewhere is driven by the scroll. An entrance that plays once, a loop and a
 * carousel differ between the two passes, so they are left out.
 *
 * Positions are taken against the nearest box that sticks (sticky, or fixed for
 * a while), or against the page, so an element that only rides along with a
 * pinned stage is not listed for it.
 *
 * CLI: roto scroll <original> [rebuild] [--from 0 --to end --step 225]
 */

// Runs in the page: starts a recorder that gives every element a number and keeps its samples.
function installRecorder() {
  const ids = new Map(), paths = new Map();
  // The same element has the same path in every tab, so what the tabs see of it can be put together.
  const pathTo = (e) => { let s = ''; for (let p = e; p && p !== document.body; p = up(p)) s = `${p.localName}${p.parentNode ? [...p.parentNode.children].filter((c) => c.localName === p.localName).indexOf(p) : ''}/${s}`; return s; };
  const rows = [];
  const pins = new Set();
  const media = new Set(['IMG', 'SVG', 'VIDEO', 'CANVAS']);
  const ownText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const all = (root) => [...root.querySelectorAll('*')].flatMap((e) => [e, ...(e.shadowRoot ? all(e.shadowRoot) : [])]);
  // A link taken out of the page is its own root, and its .host is the address's.
  const up = (e) => e.parentElement || (e.getRootNode() instanceof ShadowRoot ? e.getRootNode().host : null);
  const base = (u) => { try { return decodeURIComponent(new URL(u, location.href).pathname.split('/').pop()).slice(0, 40).replace(/^[^.]*$/, ''); } catch { return ''; } };
  const nameOf = (e) => {
    const tag = e.tagName.toLowerCase();
    const text = (e.getAttribute('aria-label') || (e.localName === 'svg' ? '' : e.innerText) || e.getAttribute('alt') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    return text ? `${tag} "${text}"` : `${tag}${e.id ? `#${e.id}` : ''} ${base(e.currentSrc || e.src || '')}`.trim();
  };
  window.__rotoScenes = {
    sample() {
      const seen = new Map(); // opacity and stacking are looked up once per ancestor
      const look = (e) => {
        if (!e || e === document.documentElement) return { o: 1, pin: null };
        if (seen.has(e)) return seen.get(e);
        const s = getComputedStyle(e), p = look(up(e));
        if (s.position === 'sticky' || s.position === 'fixed') pins.add(e);
        const v = { o: s.display === 'none' || s.visibility === 'hidden' ? 0 : p.o * +s.opacity, bg: s.backgroundImage, clip: s.clipPath };
        seen.set(e, v);
        return v;
      };
      const out = {};
      for (const e of all(document.body)) {
        if (e.closest('svg') && e.localName !== 'svg') continue;
        const s = look(e);
        const paints = media.has(e.tagName.toUpperCase()) || ownText(e) || /url\(/.test(s.bg || '');
        const pin = pins.has(e);
        if (!paints && !pin) continue;
        const r = e.getBoundingClientRect();
        if (!ids.has(e)) { if (ids.size >= 3000) continue; const at = pathTo(e); ids.set(e, paths.has(at) ? `${at}#${ids.size}` : at); paths.set(at, e); }
        const near = r.bottom > -innerHeight / 2 && r.top < innerHeight * 1.5;
        const v = { x: r.x, y: r.y, w: r.width, h: r.height, o: +s.o.toFixed(2), on: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 1 && r.height > 1 };
        if (e.tagName === 'VIDEO') Object.assign(v, { t: +e.currentTime.toFixed(2), still: e.paused });
        if (near || pin) out[ids.get(e)] = v;
      }
      rows.push({ y: Math.round(scrollY), at: out });
    },
    take() {
      const info = {};
      for (const [e, id] of ids) {
        let p = up(e);
        while (p && !pins.has(p)) p = up(p);
        info[id] = { name: nameOf(e), pin: p && ids.has(p) ? ids.get(p) : null, sticks: pins.has(e), media: media.has(e.tagName.toUpperCase()), fixed: getComputedStyle(e).position === 'fixed' };
      }
      return { rows, info };
    },
  };
}

const PROPS = [
  // property, how much it must change to count, how close two passes (or two pages) must be
  ['x', 8, 3], ['y', 8, 3], ['w', 8, 3], ['opacity', 0.15, 0.06], ['video', 0.15, 0.12],
];

/** From the two passes: [{ name, media, prop, from, to, ys, values }], one per element and property the scroll drives. */
function scenesOf({ rows, info, jumps = [] }, turn) {
  const down = rows.slice(0, turn), up = new Map(rows.slice(turn).map((r) => [r.y, r]));
  const both = down.filter((r) => up.has(r.y)).map((r) => [r, up.get(r.y)]);
  const value = (row, id, prop) => {
    const v = row.at[id];
    if (!v || (prop !== 'opacity' && (!v.on || v.o < 0.05))) return null; // the parts of a closed menu ride along unseen
    if (prop === 'opacity') return v.on || v.o === 0 ? v.o : null;
    if (prop === 'video') return v.t === undefined ? null : v.t;
    if (prop === 'w') return v.w;
    const pin = info[id].pin === null ? null : row.at[info[id].pin];
    if (prop === 'x') return pin ? v.x - pin.x : v.x;
    return pin ? v.y - pin.y : v.y + row.y;
  };
  const found = [];
  for (const id of Object.keys(info)) {
    if (info[id].sticks) {
      // Where it holds still on the screen while the page moves under it.
      const held = [];
      for (let i = 1; i < both.length; i++) {
        const a = both[i - 1][0].at[id], b = both[i][0].at[id];
        if (a && b && a.on && b.on && both[i][0].y !== both[i - 1][0].y && Math.abs(a.y - b.y) <= 1) held.push([both[i - 1][0].y, both[i][0].y, Math.round(b.y)]);
      }
      const there = both.filter(([a]) => a.at[id]).length;
      if (held.length && held.length < there - 1 && held.length < both.length - 1) found.push({ id, name: info[id].name, media: info[id].media, prop: 'pinned', from: held[0][0], to: held[held.length - 1][1], ys: [], values: [held[0][2]] });
      if (info[id].fixed) continue;
    }
    for (const [prop, least, same] of PROPS) {
      const pts = both.map(([a, b]) => [a.y, value(a, id, prop), value(b, id, prop)]).filter(([, p, q]) => p !== null && q !== null);
      if (pts.length < 3) continue;
      const steady = pts.filter(([, p, q]) => Math.abs(p - q) <= same);
      if (steady.length < pts.length * 0.8) continue;
      const byY = new Map(steady.map(([y, p]) => [y, p]));
      const third = jumps.map((r) => [byY.get(r.y), value(r, id, prop)]).filter(([p, q]) => p !== undefined && q !== null);
      if (third.length > 1 && third.filter(([p, q]) => Math.abs(p - q) <= same * 2).length < third.length * 0.7) continue;
      const vals = steady.map(([, p]) => p);
      if (Math.max(...vals) - Math.min(...vals) < least) continue;
      let i = 0, j = steady.length - 1;
      while (i < j && Math.abs(steady[i + 1][1] - steady[0][1]) <= same) i++;
      while (j > i && Math.abs(steady[j - 1][1] - steady[steady.length - 1][1]) <= same) j--;
      const place = {};
      for (const [a] of both) { const v = a.at[id]; if (v && v.on && v.o > 0.05) place[a.y] = [v.x, v.y, v.w, v.h]; }
      found.push({ id, name: info[id].name, media: info[id].media, prop, from: steady[i][0], to: steady[j][0], ys: steady.map(([y]) => y), values: vals, place });
    }
  }
  return found;
}

/** `open` gives a fresh page of the same address: long pages are looked at in three tabs at once. */
async function scrollScenes(page, { from = 0, to = null, step = null, settleMs = 350, maxStops = 90, open = null, snap = true } = {}) {
  const size = await page.evaluate(() => ({ h: innerHeight, end: Math.max(0, document.documentElement.scrollHeight - innerHeight) }));
  const last = Math.min(to === null ? size.end : to, size.end);
  const by = Math.max(step || Math.round(size.h / 4), Math.ceil((last - from) / maxStops));
  const stops = [];
  for (let y = from; y < last; y += by) stops.push(y);
  stops.push(last);
  const parts = open && stops.length > 15 ? 3 : 1, each = Math.ceil(stops.length / parts);
  // One stop is shared, so a change across the seam is not lost.
  const lists = Array.from({ length: parts }, (_, i) => stops.slice(Math.max(0, i * each - 1), (i + 1) * each)).filter((l) => l.length);
  const seen = await Promise.all(lists.map(async (list, i) => {
    const tab = i ? await open() : page;
    try { return await sweep(tab, list, stops, settleMs); } finally { if (i) await tab.context().close(); }
  }));
  const info = Object.assign({}, ...seen.map((s) => s.info));
  // A box that sticks in one stretch only is a pin for what lies in it everywhere.
  for (const s of seen) for (const [id, v] of Object.entries(s.info)) { info[id].sticks = info[id].sticks || v.sticks; info[id].fixed = info[id].fixed && v.fixed; if (v.pin !== null) info[id].pin = v.pin; }
  const merge = (pick) => { const rows = new Map(); for (const s of seen) for (const r of pick(s)) rows.set(r.y, { y: r.y, at: { ...(rows.get(r.y) || {}).at, ...r.at } }); return [...rows.values()].sort((a, b) => a.y - b.y); };
  const down = merge((s) => s.rows.slice(0, s.turn)), up = merge((s) => s.rows.slice(s.turn, s.stops)), jumps = seen.flatMap((s) => s.rows.slice(s.stops));
  return { step: by, snaps: snap ? await findSnaps(open, size, { from, last }) : [], scenes: scenesOf({ rows: [...down, ...up], info, jumps }, down.length) };
}

// Down through `list` and back up in one tab.
async function sweep(page, list, stops, settleMs) {
  // Once through first, so what loads late is there on both passes.
  for (const y of stops.filter((_, i) => i % 3 === 0)) { await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y); await page.waitForTimeout(120); }
  await page.evaluate(installRecorder);
  const pass = async (list) => {
    for (const y of list) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(settleMs);
      await page.evaluate(() => window.__rotoScenes.sample());
    }
  };
  await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), list[0]);
  await page.waitForTimeout(settleMs * 2);
  await pass(list);
  await pass([...list].reverse());
  // A demo on a timer can happen to agree twice. Jumping about, with time to settle, it will not agree a third time.
  const some = [0.7, 0.15, 0.9, 0.4, 0.05, 0.55].map((n) => list[Math.floor(n * list.length)]).filter((y, i, l) => l.indexOf(y) === i);
  for (const y of some) { await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y); await page.waitForTimeout(Math.max(900, settleMs)); await page.evaluate(() => window.__rotoScenes.sample()); }
  return { ...(await page.evaluate(() => window.__rotoScenes.take())), turn: list.length, stops: list.length * 2 };
}

// Where the page moves on by itself after a visitor stops: [{ from, to, at }], stops from..to all ending at `at`.
async function findSnaps(open, size, { from, last }, waitMs = 3600) {
  if (!open || last <= from) return [];
  const by = Math.max(size.h * 0.3, (last - from) / 44);
  const stops = Array.from({ length: Math.floor((last - from) / by) + 1 }, (_, i) => Math.round(from + i * by));
  const ends = [];
  await Promise.all([0, 1, 2, 3, 4, 5].map(async (k) => {
    const mine = stops.filter((_, i) => i % 6 === k);
    if (!mine.length) return;
    const page = await open();
    try {
      for (const y of mine) {
        // A turn of the wheel last, as a visitor would: some pages only settle after one.
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), Math.max(0, y - 40));
        await page.mouse.wheel(0, 40);
        await page.waitForTimeout(waitMs);
        const b = await page.evaluate(() => Math.round(scrollY));
        // 40 short or 40 over is the turn of the wheel, not taken or taken twice.
        if (![0, -40, 40].some((d) => Math.abs(b - y - d) <= 4) && y < last) ends.push([y, b]);
      }
    } finally {
      await page.context().close();
    }
  }));
  const out = [];
  for (const [a, b] of ends.filter(([p, q]) => Math.abs(p - q) > 4).sort((p, q) => p[0] - q[0])) {
    const same = out.find((s) => Math.abs(s.at - b) <= 4);
    if (same) { same.from = Math.min(same.from, a); same.to = Math.max(same.to, a); } else out.push({ from: a, to: a, at: b });
  }
  return out;
}

const snapLine = (list) => list.map((s) => `\n- ` + (s.from === s.to ? `stopping at ${s.from} ends at ${s.at} (the stretch around it is wider: look closer with --from and --to)` : `stopping between ${s.from} and ${s.to} ends at ${s.at}`)).join('');
function snapText(a, b) {
  if (!b) return a.length ? `The page settles by itself (scroll snap, or the browser keeping its place while something above changes height):${snapLine(a)}\n\n` : '';
  const same = [[a, b], [b, a]].every(([p, q]) => p.every((s) => q.some((t) => Math.abs(s.at - t.at) <= 8)));
  return same ? '' : `Scroll snap differs. Original:${snapLine(a) || ' none'}\n\nRebuild:${snapLine(b) || ' none'}\n\n`;
}

const show = (prop, v) => (prop === 'opacity' ? v.toFixed(2) : prop === 'video' ? `${v.toFixed(1)}s` : prop === 'w' ? `${Math.round(v)}px` : `${v > 0 ? '+' : ''}${Math.round(v)}px`);
const WHAT = { x: 'moves sideways', y: 'moves up or down', w: 'width', opacity: 'opacity', video: 'video plays', pinned: 'stays put' };
const textOf = (s) => ((s.name.match(/"(.*)"$/) || [])[1] || '').toLowerCase().replace(/\s+/g, '');
const tagOf = (s) => s.name.match(/^[a-z0-9-]+/)[0];
// A move is told as the distance from where it starts, so a heading and the line under it read the same.
const told = (s) => (s.prop === 'x' || s.prop === 'y' ? s.values.map((v) => v - s.values[0]) : s.values);

function line(s) {
  if (s.prop === 'pinned') return `scroll ${s.from} to ${s.to}, ${s.values[0]}px from the top`;
  const v = told(s), first = v[0], last = v[v.length - 1], span = Math.max(...v) - Math.min(...v);
  const far = v.reduce((a, b) => (Math.abs(b - first) > Math.abs(a - first) ? b : a));
  const turns = Math.abs(far - last) > span * 0.1 && Math.abs(far - first) > span * 0.1;
  return `scroll ${s.from} to ${s.to}: ${show(s.prop, first)} to ${turns ? `${show(s.prop, far)} to ` : ''}${show(s.prop, last)}`;
}

/** Where the two are furthest apart, or null when they go together. */
function furthest(s, t, step) {
  if (s.prop === 'pinned') return Math.abs(s.from - t.from) > step * 1.5 || Math.abs(s.to - t.to) > step * 1.5 || Math.abs(s.values[0] - t.values[0]) > 4 ? 'when or where it holds' : null;
  const theirs = new Map(t.ys.map((y, i) => [y, t.values[i]]));
  const shared = s.ys.map((y, i) => [y, s.values[i], theirs.get(y)]).filter(([, , q]) => q !== undefined);
  if (!shared.length) return 'never on screen at the same scroll';
  // A move is judged by how it goes, not by where the element lies: that is for roto compare.
  const moves = s.prop === 'x' || s.prop === 'y';
  const [p0, q0] = moves ? [shared[0][1], shared[0][2]] : [0, 0];
  const span = Math.max(...s.values) - Math.min(...s.values);
  const worst = shared.map(([y, p, q]) => [y, p - p0, q - q0]).reduce((a, b) => (Math.abs(b[1] - b[2]) > Math.abs(a[1] - a[2]) ? b : a));
  const least = { opacity: 0.1, video: 0.15 }[s.prop] || 6;
  return Math.abs(worst[1] - worst[2]) > Math.max(span * 0.1, least) ? `at ${worst[0]}: ${show(s.prop, worst[1])}, rebuild ${show(s.prop, worst[2])}` : null;
}

function pairScenes(a, b, step) {
  const left = new Set(b), pairs = new Map();
  const nearest = (s, fits) => [...left].filter((t) => t.prop === s.prop && fits(t)).sort((p, q) => Math.abs(p.from - s.from) - Math.abs(q.from - s.from))[0];
  const take = (s, t) => { if (t) { pairs.set(s, t); left.delete(t); } };
  for (const s of a) if (textOf(s)) take(s, nearest(s, (t) => textOf(t) === textOf(s)));
  // The same thing drawn with another tag or file (an inline svg here, an <img> there) is known by where it is on the screen.
  const together = (s, t) => {
    const ys = Object.keys(s.place || {}).filter((y) => (t.place || {})[y]);
    const near = ys.filter((y) => { const p = s.place[y], q = t.place[y]; return Math.abs(p[0] + p[2] / 2 - q[0] - q[2] / 2) < 24 && Math.abs(p[1] + p[3] / 2 - q[1] - q[3] / 2) < 24 && Math.abs(p[2] - q[2]) < Math.max(12, p[2] * 0.25); });
    return ys.length > 0 && near.length >= ys.length * 0.6;
  };
  for (const s of a) if (!pairs.has(s) && s.prop !== 'pinned') take(s, nearest(s, (t) => together(s, t)));
  // Pictures, videos and stages have no words: the same kind of element, doing the same thing over the same stretch.
  for (const s of a) {
    if (pairs.has(s) || (textOf(s) && s.prop !== 'pinned')) continue;
    take(s, nearest(s, (t) => (s.prop === 'pinned' ? Math.abs(t.from - s.from) <= step * 2 : tagOf(t) === tagOf(s) && !textOf(t) && Math.min(s.to, t.to) - Math.max(s.from, t.from) > (Math.max(s.to, t.to) - Math.min(s.from, t.from)) * 0.4)));
  }
  return { pairs, extra: [...left] };
}

/** One table for one page, or for an original and its rebuild with only what differs. */
function scenesTable(a, b = null, { limit = 60 } = {}) {
  const table = (head, rows) => {
    const groups = new Map(); // the words of one block fade together: one row
    for (const [name, ...rest] of rows) { const k = rest.join(' | '); (groups.get(k) || groups.set(k, []).get(k)).push(name.replace(/\|/g, '/')); }
    return [head, head.replace(/[^|]+/g, '---'), ...[...groups].slice(0, limit).map(([k, names]) => `| ${names[0]}${names.length > 1 ? ` (and ${names.length - 1} more)` : ''} | ${k} |`),
      ...(groups.size > limit ? [`\n${groups.size - limit} more (--limit)`] : [])].join('\n');
  };
  const snaps = snapText(a.snaps || [], b && (b.snaps || []));
  if (!b) return snaps + (a.scenes.length ? table('| Element | What | Where |', a.scenes.map((s) => [s.name, WHAT[s.prop], line(s)])) : 'Nothing on this page is driven by the scroll.');
  const { pairs, extra } = pairScenes(a.scenes, b.scenes, a.step);
  const rows = [];
  let same = 0;
  for (const s of a.scenes) {
    const t = pairs.get(s), gap = t && furthest(s, t, a.step);
    if (t && !gap) same++;
    else rows.push([s.name, WHAT[s.prop], line(s), t ? line(t) : 'does not do this', gap || '']);
  }
  for (const t of extra) rows.push([t.name, WHAT[t.prop], 'does not do this', line(t), '']);
  if (!rows.length) return `${snaps}All ${same} scroll-driven changes match.`;
  return `${snaps}${same} of ${a.scenes.length} scroll-driven changes match.\n\n${table('| Element | What | Original | Rebuild | Furthest apart |', rows)}`;
}

module.exports = { scrollScenes, scenesOf, scenesTable };
