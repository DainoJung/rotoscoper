/**
 * element-match.js
 * Find the same element on two pages without a selector for each page: list
 * the elements one page shows, then pair each with the element of the other
 * page that covers the most of the same box (intersection over union).
 *
 * An element with no such pair (a letter the original animates as its own
 * span while the rebuild moves the whole line) takes the smallest element
 * that holds it, the innermost of equal ones: if that moves the same way, a visitor sees the same thing.
 *
 * The bench picks elements on the original only, so nobody writes selectors
 * for a rebuild and no rebuild is tuned to the test.
 *
 * skipConsent leaves out cookie and consent notices: they belong to no
 * design, and a rebuild that drops one should not lose points for it.
 *
 * Leaves are what a visitor sees: images, SVGs, videos, canvases, elements
 * with their own text, and elements painted with a background image.
 */
function visibleElements({ selector = null, leavesOnly = false, minSize = 8, minOpacity = 0.3, limit = 0, detail = false, skipConsent = false } = {}) {
  const consent = (e) => {
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const text = p.innerText || '';
      if (text.length > 1200) return false;
      if (/\bcookies?\b|\bconsent\b/i.test(text)) return true;
    }
    return false;
  };
  const opacity = (e) => {
    let o = 1;
    for (let p = e; p && p !== document.documentElement; p = p.parentElement) o *= +getComputedStyle(p).opacity;
    return o;
  };
  const media = new Set(['IMG', 'SVG', 'VIDEO', 'CANVAS', 'PICTURE']);
  const leaf = (e) => media.has(e.tagName.toUpperCase())
    || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    || getComputedStyle(e).backgroundImage.startsWith('url(');
  const path = (e) => {
    const parts = [];
    for (let p = e; p.parentElement; p = p.parentElement) parts.unshift(`${p.tagName.toLowerCase()}:nth-child(${[...p.parentElement.children].indexOf(p) + 1})`);
    return ['html', ...parts].join(' > ');
  };
  const found = [];
  const all = [...document.body.querySelectorAll(selector || '*')];
  for (const [i, e] of all.entries()) {
    if (e.closest('svg') && e.closest('svg') !== e) continue;
    const r = e.getBoundingClientRect();
    if (r.width < minSize || r.height < minSize || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
    if ((leavesOnly && !leaf(e)) || opacity(e) < minOpacity) continue;
    if (skipConsent && consent(e)) continue;
    let more = '';
    if (detail) {
      const o = opacity(e), s = getComputedStyle(e);
      const m = s.transform === 'none' ? null : new DOMMatrix(s.transform);
      const scale = m && Math.hypot(m.a, m.b), turn = m && Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI);
      more = `${o < 0.995 ? ` o${o.toFixed(2)}` : ''}${m && Math.abs(scale - 1) > 0.004 ? ` s${scale.toFixed(2)}` : ''}${turn ? ` turn${turn}` : ''}${e.tagName === 'VIDEO' ? ` t${e.currentTime.toFixed(2)}s` : ''}`;
    }
    found.push({ i, ...(more ? { more } : {}), sel: path(e), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
    if (limit && found.length >= limit) break;
  }
  return found;
}

function iou(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  const inter = w * h;
  return inter / (a.w * a.h + b.w * b.h - inter);
}

const depth = (e) => (e.sel ? e.sel.split(' > ').length : 0);

function covered(t, c) {
  const w = Math.min(t.x + t.w, c.x + c.w) - Math.max(t.x, c.x);
  const h = Math.min(t.y + t.h, c.y + c.h) - Math.max(t.y, c.y);
  return w > 0 && h > 0 ? (w * h) / (t.w * t.h) : 0;
}

function matchElements(targets, candidates, minIou = 0.5) {
  const pairs = [];
  targets.forEach((t, i) => candidates.forEach((c, j) => {
    const s = iou(t, c);
    if (s >= minIou) pairs.push([s, i, j]);
  }));
  pairs.sort((a, b) => b[0] - a[0]);
  const out = new Array(targets.length).fill(null), used = new Set();
  for (const [, i, j] of pairs) {
    if (out[i] || used.has(j)) continue;
    out[i] = candidates[j];
    used.add(j);
  }
  targets.forEach((t, i) => {
    if (out[i]) return;
    const holders = candidates.filter((c) => covered(t, c) >= 0.9).sort((a, b) => a.w * a.h - b.w * b.h || depth(b) - depth(a));
    if (holders.length) out[i] = holders[0];
  });
  return out;
}

module.exports = { visibleElements, iou, matchElements };
