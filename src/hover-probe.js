/**
 * hover-probe.js
 * Hover a point and report which computed styles changed inside the
 * hovered card: transform, opacity, background, color, box-shadow, filter.
 *
 * The card is resolved once, before hovering, and marked, so an overlay
 * that appears on hover cannot swap the card being compared. Nodes are
 * matched by their path inside the card, so nodes that appear or vanish
 * on hover are reported as added/removed instead of shifting the rest.
 *
 * CLI: roto hover <original> <rebuild> --scroll 1200 --at 600,300
 *
 * Output lines look like:
 *   0.1|DIV|none|0.25|rgb(20, 20, 20)|...
 *      -> 0.1|DIV|none|0.9|rgb(20, 20, 20)|...
 * (path | tag | transform | opacity | background | color | shadow | filter)
 */
const { iou } = require('./element-match.js');

async function hoverProbe(page, { scrollY, x, y, settleMs = 1200, maxNodes = 80, minRadius = 8, minWidth = 150 }) {
  await page.evaluate((yy) => window.scrollTo(0, yy), scrollY);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(settleMs);

  await page.evaluate(([x, y, minRadius, minWidth]) => {
    document.querySelectorAll('[data-hover-probe]').forEach((e) => e.removeAttribute('data-hover-probe'));
    const el = document.elementFromPoint(x, y);
    let card = el;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (parseFloat(s.borderRadius) >= minRadius && p.offsetWidth > minWidth) { card = p; break; }
    }
    card.setAttribute('data-hover-probe', '');
  }, [x, y, minRadius, minWidth]);

  const snap = () => page.evaluate((maxNodes) => {
    const card = document.querySelector('[data-hover-probe]');
    const out = {};
    const walk = (e, path) => {
      if (Object.keys(out).length >= maxNodes) return;
      const s = getComputedStyle(e);
      // scale, rotate and translate are properties of their own beside transform (Tailwind 4 writes them).
      const own = ['translate', 'rotate', 'scale'].filter((p) => s[p] && s[p] !== 'none').map((p) => `${p}(${s[p]})`);
      out[path] = [path, e.tagName, [s.transform.slice(0, 50), ...own].join(' '), s.opacity, s.backgroundColor,
        s.color, s.boxShadow.slice(0, 40), s.filter].join('|');
      [...e.children].forEach((c, i) => walk(c, `${path}.${i}`));
    };
    walk(card, '0');
    return out;
  }, maxNodes);

  const before = await snap();
  await page.mouse.move(x, y, { steps: 4 });
  await page.waitForTimeout(settleMs);
  const after = await snap();
  await page.mouse.move(5, 5);

  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .map((k) => {
      if (k in before && k in after && before[k] !== after[k]) {
        const names = ['', '', 'transform', 'opacity', 'background', 'color', 'shadow', 'filter'], p = before[k].split('|'), q = after[k].split('|');
        return `${p[0]}|${p[1]} ${names.filter((n, i) => n && p[i] !== q[i]).join(', ')}\n   ${before[k]}\n   -> ${after[k]}`;
      }
      if (!(k in after)) return `${before[k]}\n   -> removed`;
      if (!(k in before)) return `added\n   -> ${after[k]}`;
      return null;
    })
    .filter(Boolean)
    .join('\n');
}

/**
 * For scoring rather than reading: every element inside a region (the
 * hovered card on the original, the same box on a rebuild) is snapshot
 * before and after the hover, so two pages with different DOMs can be
 * compared by where each change happens. Without a region, the card under
 * the point is found as hoverProbe finds it.
 *
 * The region is snapshot twice before the hover: what changes between those
 * two moves on its own (a loop, a marquee) and is not counted as the hover's.
 *
 * Returns { region, effects: [{ prop, rect, before, after }] }, prop being
 * transform, opacity, background, color, shadow, filter, or presence for an
 * element that appears or goes.
 */
async function hoverEffects(page, { scrollY, x, y, region = null, settleMs = 1200, minRadius = 8, minWidth = 150, maxNodes = 200 }) {
  await page.evaluate((yy) => window.scrollTo(0, yy), scrollY);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(settleMs);
  const snap = (first) => page.evaluate(([first, region, x, y, minRadius, minWidth, maxNodes]) => {
    if (!region) {
      const el = document.elementFromPoint(x, y);
      let card = el;
      for (let p = el; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (parseFloat(s.borderRadius) >= minRadius && p.offsetWidth > minWidth) { card = p; break; }
      }
      const r = card.getBoundingClientRect();
      region = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    }
    if (first) document.querySelectorAll('[data-roto-hover]').forEach((e) => e.removeAttribute('data-roto-hover'));
    const inside = (r) => {
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      return r.width >= 4 && r.height >= 4 && cx >= region.x && cx <= region.x + region.w && cy >= region.y && cy <= region.y + region.h
        && r.width <= region.w * 1.1 && r.height <= region.h * 1.1;
    };
    // One matrix for translate, rotate, scale and transform together, so a page that uses one matches a page that uses another.
    const whole = (e, s) => {
      if ([s.translate, s.rotate, s.scale].every((v) => !v || v === 'none')) return s.transform;
      const px = (v, i) => (/^-?[\d.]+%$/.test(v) ? `${(parseFloat(v) / 100) * (i ? e.offsetHeight : e.offsetWidth)}px` : /^-?[\d.]+px$/.test(v) ? v : '0px');
      const t = s.translate && s.translate !== 'none' ? `translate(${s.translate.split(' ').slice(0, 2).map(px).join(',')})` : '';
      const r = s.rotate && /^-?[\d.]+deg$/.test(s.rotate) ? `rotate(${s.rotate})` : '';
      const k = s.scale && s.scale !== 'none' ? `scale(${s.scale.split(' ').slice(0, 2).join(',')})` : '';
      return new DOMMatrix(`${t} ${r} ${k} ${s.transform === 'none' ? '' : s.transform}`.trim() || 'none').toString();
    };
    const nodes = {};
    let next = document.querySelectorAll('[data-roto-hover]').length;
    for (const e of document.body.querySelectorAll('*')) {
      const r = e.getBoundingClientRect();
      const tagged = e.getAttribute('data-roto-hover');
      if (!tagged && !inside(r)) continue;
      if (!tagged && Object.keys(nodes).length >= maxNodes) continue;
      const id = tagged || String(next++);
      if (!tagged) e.setAttribute('data-roto-hover', id);
      const s = getComputedStyle(e);
      nodes[id] = {
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        shown: s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0,
        transform: whole(e, s), opacity: s.opacity, background: s.backgroundColor, color: s.color, shadow: s.boxShadow, filter: s.filter,
      };
    }
    return { region, nodes };
  }, [first, region, x, y, minRadius, minWidth, maxNodes]);

  const first = await snap(true);
  region = first.region;
  await page.waitForTimeout(settleMs);
  const before = await snap(false);
  await page.mouse.move(x, y, { steps: 4 });
  await page.waitForTimeout(settleMs);
  const after = await snap(false);
  await page.mouse.move(5, 5);

  const props = ['transform', 'opacity', 'background', 'color', 'shadow', 'filter'];
  const restless = new Set();
  for (const [id, b] of Object.entries(before.nodes)) {
    const f = first.nodes[id];
    if (!f || f.shown !== b.shown) restless.add(`${id}:presence`);
    for (const prop of props) if (!f || f[prop] !== b[prop]) restless.add(`${id}:${prop}`);
  }
  const effects = [];
  for (const [id, a] of Object.entries(after.nodes)) {
    const b = before.nodes[id];
    if (!b && !a.shown) continue;
    if (!b || b.shown !== a.shown) {
      if (!restless.has(`${id}:presence`)) effects.push({ prop: 'presence', rect: (b && b.shown ? b : a).rect, before: !!(b && b.shown), after: a.shown });
      continue;
    }
    if (!a.shown) continue;
    for (const prop of props) {
      if (a[prop] !== b[prop] && !restless.has(`${id}:${prop}`)) effects.push({ prop, rect: b.rect, before: b[prop], after: a[prop] });
    }
  }
  return { region, effects };
}

function numbersIn(value) {
  return (String(value).match(/-?[\d.]+(e-?\d+)?/g) || []).map(Number);
}

function matrix(value) {
  if (!value || value === 'none') return [1, 0, 0, 1, 0, 0];
  const n = numbersIn(value.slice(value.indexOf('(')));
  return value.startsWith('matrix3d') ? [n[0], n[1], n[4], n[5], n[12], n[13]] : n.slice(0, 6);
}

function sameValue(prop, p, q, tol) {
  if (prop === 'presence') return p === q;
  if (prop === 'opacity') return Math.abs(+p - +q) <= 0.05;
  if (prop === 'transform') {
    const a = matrix(p), b = matrix(q);
    return a.slice(0, 4).every((v, i) => Math.abs(v - b[i]) <= 0.02) && a.slice(4).every((v, i) => Math.abs(v - b[i + 4]) <= tol);
  }
  if (prop === 'background' || prop === 'color') {
    const a = numbersIn(p), b = numbersIn(q);
    const alpha = (c) => (c.length > 3 ? c[3] : 1);
    return a.slice(0, 3).every((v, i) => Math.abs(v - (b[i] ?? -999)) <= 12) && Math.abs(alpha(a) - alpha(b)) <= 0.05;
  }
  return true;
}

function hoverScore(original, rebuild, tol = 4) {
  const used = new Set();
  let matched = 0;
  for (const e of original) {
    const k = rebuild.findIndex((f, i) => !used.has(i) && f.prop === e.prop && iou(e.rect, f.rect) >= 0.5 && sameValue(e.prop, e.after, f.after, tol));
    if (k >= 0) { used.add(k); matched++; }
  }
  return { total: original.length, matched };
}

// What the point lands on, so a miss is not read as "this has no hover".
function underPoint(page, { x, y }) {
  return page.evaluate(([px, py]) => {
    const el = document.elementFromPoint(px, py);
    if (!el) return 'nothing (outside the page)';
    const control = el.closest('a, button, [role=button], input, select, summary, label');
    const said = (e) => `<${e.localName}${e.id ? `#${e.id}` : ''}> "${(e.getAttribute('aria-label') || e.innerText || e.getAttribute('alt') || '').replace(/\s+/g, ' ').trim().slice(0, 40)}"`;
    return control ? said(control) : `${said(el)}, which is not in a link or button`;
  }, [x, y]);
}

module.exports = { underPoint, hoverProbe, hoverEffects, hoverScore, matrix };
