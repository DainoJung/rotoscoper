/**
 * image-inventory.js
 * List every raster image a section uses with where and how it is shown, so
 * each one can be downloaded and put back in the same place (see assets.js).
 * An <img> with a srcset is listed by its largest candidate.
 *
 * Finds <img> (including lazy data-src and <picture> sources), video posters,
 * SVG <image>, CSS background images, and CSS custom properties that hold an
 * url() (some sites paint a pre-blurred copy of a photo through a variable to
 * fake frosted glass). Hidden images (an inactive tab or screen) are listed
 * too, marked visible: false.
 *
 * Runs in the page: `page.evaluate(imageInventory, { sectionSelector: '#hero' })`.
 * CLI: roto assets <url> --section '#hero'
 */
async function imageInventory(opts = {}) {
  const { sectionSelector = 'body', minSize = 16 } = opts;
  const root = document.querySelector(sectionSelector);
  if (!root) throw new Error(`no element matches ${sectionSelector}`);
  const box = root.getBoundingClientRect();
  const byUrl = new Map();
  const abs = (u) => { try { return new URL(u, location.href).href; } catch (_) { return null; } };
  const urlsIn = (v) => [...String(v).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'));
  const layers = (v) => {
    const out = [];
    let depth = 0, cur = '';
    for (const ch of String(v)) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    return [...out, cur.trim()];
  };

  // As the browser reads it: an address runs to the next space, so a comma inside it (imgix's auto=format,compress) is part of it.
  const candidates = (srcset) => [...String(srcset || '').matchAll(/[\s,]*(\S*[^\s,])(?:,+(?=\s|$)|\s+([^\s,]+)?[^,]*(?:,|$)|$)/g)].map((m) => [m[1], m[2]]);

  const largest = (srcset) => {
    const list = candidates(srcset).filter((c) => !c[0].startsWith('data:'));
    if (!list.length) return null;
    const size = (d) => (d && /^[\d.]+[wx]$/.test(d) ? parseFloat(d) * (d.endsWith('x') ? 1000 : 1) : 1);
    return list.reduce((a, b) => (size(b[1]) > size(a[1]) ? b : a))[0];
  };

  const natural = (src) => new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve([im.naturalWidth, im.naturalHeight]);
    im.onerror = () => resolve(null);
    im.src = src;
  });

  const role = (rect, st, src, alt) => {
    if (/logo|brand|favicon/i.test(`${src} ${alt}`)) return 'logo';
    if (rect.width >= box.width * 0.8 && rect.height >= box.height * 0.5) return 'background';
    const small = Math.min(rect.width, rect.height), ratio = rect.width / Math.max(rect.height, 1);
    if (small <= 64 && parseFloat(st.borderRadius) >= small / 2 - 1) return 'avatar';
    if (Math.max(rect.width, rect.height) <= 32 && ratio > 0.8 && ratio < 1.25) return 'icon';
    if (rect.width * rect.height <= 320 * 320) return 'thumbnail';
    return 'photo';
  };

  const visible = (e) => {
    for (let p = e; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
    }
    return true;
  };

  const add = (src, info) => {
    const url = abs(src);
    if (!url) return;
    if (!byUrl.has(url)) byUrl.set(url, { url, file: url.split('/').pop().split('?')[0], uses: [] });
    byUrl.get(url).uses.push(info);
  };

  for (const e of [root, ...root.querySelectorAll('*')]) {
    const r = e.getBoundingClientRect();
    const st = getComputedStyle(e);
    const base = () => ({
      kind: '', rendered: [Math.round(r.width), Math.round(r.height)],
      at: [Math.round(r.x - box.x), Math.round(r.y - box.y)], visible: visible(e),
      radius: st.borderRadius, alt: e.getAttribute('alt') || '',
    });
    const big = r.width >= minSize && r.height >= minSize;
    if (e.tagName === 'IMG') {
      const src = largest(e.getAttribute('srcset')) || e.currentSrc || e.getAttribute('src') || e.getAttribute('data-src');
      if (src) add(src, { ...base(), kind: 'img', fit: st.objectFit, position: st.objectPosition, role: role(r, st, src, e.alt), natural: null });
      const pic = e.parentElement && e.parentElement.tagName === 'PICTURE' ? e.parentElement : null;
      if (pic) for (const s of pic.querySelectorAll('source')) {
        const first = largest(s.getAttribute('srcset'));
        if (first) add(first, { ...base(), kind: 'picture-source', media: s.getAttribute('media'), fit: st.objectFit, position: st.objectPosition, role: role(r, st, first, e.alt), natural: null });
      }
      continue;
    }
    if (e.tagName === 'VIDEO' && e.poster) add(e.poster, { ...base(), kind: 'video-poster', fit: st.objectFit, position: st.objectPosition, role: role(r, st, e.poster, ''), natural: null });
    if (e.tagName.toLowerCase() === 'image') {
      const href = e.getAttribute('href') || e.getAttribute('xlink:href');
      if (href) add(href, { ...base(), kind: 'svg-image', fit: 'svg', position: '', role: role(r, st, href, ''), natural: null });
    }
    // A shape cut out of a colour: the picture is the mask.
    for (const u of urlsIn(st.maskImage || st.webkitMaskImage || '')) add(u, { ...base(), kind: 'css-mask', fit: st.maskSize || st.webkitMaskSize, position: st.maskPosition || st.webkitMaskPosition, role: role(r, st, u, ''), natural: null });
    if (big) {
      const imgs = layers(st.backgroundImage), sizes = layers(st.backgroundSize), positions = layers(st.backgroundPosition);
      imgs.forEach((layer, i) => urlsIn(layer).forEach((u) => add(u, {
        ...base(), kind: 'css-background', fit: sizes[i % sizes.length], position: positions[i % positions.length], role: role(r, st, u, ''), natural: null,
      })));
    }
  }

  const vars = [];
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.cssRules) walk(rule.cssRules);
      if (!rule.style) continue;
      for (let i = 0; i < rule.style.length; i++) {
        const prop = rule.style[i];
        if (!prop.startsWith('--')) continue;
        for (const u of urlsIn(rule.style.getPropertyValue(prop))) vars.push({ variable: prop, selector: rule.selectorText || '', url: abs(u) });
      }
    }
  };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch (_) { /* cross-origin sheet */ } }
  for (const v of vars) {
    let el = null;
    try { el = v.selector ? document.querySelector(v.selector) : null; } catch (_) { /* selector not queryable */ }
    if (el && (el === root || root.contains(el) || el.contains(root))) {
      add(v.url, { kind: 'css-variable', variable: v.variable, selector: v.selector, rendered: null, at: null, visible: true, fit: '', position: '', role: 'background', natural: null });
    }
  }

  const images = [...byUrl.values()];
  for (const im of images) {
    im.natural = im.uses.map((u) => u.natural).find(Boolean) || await natural(im.url);
  }
  return { page: location.href, viewport: [innerWidth, innerHeight], devicePixelRatio, section: sectionSelector, images };
}

module.exports = { imageInventory };
