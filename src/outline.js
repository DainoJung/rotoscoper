/**
 * outline.js
 * The rendered page as a short text a rebuild can be written from: every
 * visible element of a section with its box, the styles that are not the
 * default or inherited, its text, and what changes at tablet and phone width.
 *
 * The page is loaded once and resized, so an element keeps its number and its
 * three readings land on one line. Wrappers that do nothing are left out, and
 * a card that repeats the one before it is written as "same" with its texts.
 *
 * `readTree` runs in the page. `writeOutline` turns readings into text.
 * CLI: roto collect <url>
 */

// Runs in the page once: numbers elements and reads a part of the tree.
function installReader() {
  if (window.__rotoRead) return;
  const ids = new WeakMap(), byId = new Map(), svgs = new Map();
  let next = 1;
  const idOf = (e) => { if (!ids.has(e)) { ids.set(e, next); byId.set(next++, e); } return ids.get(e); };
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const colours = new Map();
  const hex = (c) => {
    if (colours.has(c)) return colours.get(c);
    let out = c;
    if (!/^(#|transparent|currentcolor|none)/i.test(c)) {
      const m = c.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);
      let p = m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null;
      if (!p) { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#000'; pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); const d = pen.getImageData(0, 0, 1, 1).data; p = [d[0], d[1], d[2], Math.round((d[3] / 255) * 100) / 100]; }
      out = p[3] === 0 ? 'transparent' : `#${p.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}${p[3] < 1 ? `/${Math.round(p[3] * 100)}%` : ''}`;
    }
    colours.set(c, out);
    return out;
  };
  const inColours = (v) => v.replace(/(?:rgba?|oklch|oklab|lab|lch|color|hsla?)\((?:[^()]|\([^()]*\))*\)/g, hex);
  const n = (v) => String(v).replace(/(\d+\.\d{2})\d+/g, '$1').replace(/(\.\d*?)0+(?=\D|$)/g, '$1').replace(/\.(?=\D|$)/g, (m, i, s) => (/\d/.test(s[i - 1] || '') ? '' : m));
  // What an element has only when someone gave it: [name, value that says nothing].
  const OWN = [
    ['flex-direction', 'row'], ['flex-wrap', 'nowrap'], ['justify-content', 'normal'], ['align-items', 'normal'], ['align-content', 'normal'], ['align-self', 'auto'], ['justify-self', 'auto'], ['justify-items', 'normal'],
    ['gap', 'normal'], ['order', '0'], ['grid-template-columns', 'none'], ['grid-template-rows', 'none'], ['grid-area', 'auto'], ['grid-auto-flow', 'row'], ['columns', 'auto'],
    ['padding', '0px'], ['margin', '0px'], ['max-width', 'none'], ['min-height', '0px'], ['max-height', 'none'], ['aspect-ratio', 'auto'], ['overflow', 'visible'], ['z-index', 'auto'],
    ['border-radius', '0px'], ['background-image', 'none'], ['box-shadow', 'none'], ['opacity', '1'], ['transform', 'none'], ['rotate', 'none'], ['scale', 'none'], ['translate', 'none'], ['filter', 'none'], ['backdrop-filter', 'none'], ['mix-blend-mode', 'normal'],
    ['clip-path', 'none'], ['mask-image', 'none'], ['object-fit', 'fill'], ['object-position', '50% 50%'], ['text-overflow', 'clip'], ['text-decoration-line', 'none'], ['-webkit-line-clamp', 'none'], ['scroll-snap-type', 'none'], ['scroll-snap-align', 'none'],
    ['animation', ''], ['perspective', 'none'], ['transform-origin', ''], ['pointer-events', 'auto'], ['background-clip', 'border-box'], ['vertical-align', 'baseline'],
  ];
  const HANDED = ['color', 'text-align', 'text-transform', 'letter-spacing', 'white-space', 'text-wrap', 'font-variation-settings', 'font-feature-settings', '-webkit-font-smoothing', 'font-style', 'cursor', 'list-style-type', 'text-shadow', 'fill', 'stroke'];
  const fontOf = (s) => `${s.fontWeight} ${n(s.fontSize)}/${s.lineHeight === 'normal' ? 'normal' : n(s.lineHeight)} ${s.fontFamily.split(',').map((f) => f.trim().replace(/["']/g, '')).filter((f) => !/placeholder|fallback/i.test(f)).slice(0, 2).join(', ')}`;
  // Ten properties that move alike are one entry: "color, fill 0.15s ease".
  const shortly = (v) => {
    const by = new Map();
    for (const part of v.split(/,\s*(?![^(]*\))/)) { const [, k, how] = part.match(/^(\S+)\s*(.*)$/) || [null, part, '']; if (/^--/.test(k)) continue; by.set(how, [...(by.get(how) || []), k]); }
    return [...by].map(([how, ks]) => `${ks.join(' ')} ${how}`.trim()).join(', ');
  };
  const styles = (e, s, up, pseudo) => {
    const out = {};
    const inline = /^inline$/.test(s.display);
    if (!/^(block|inline|list-item|table.*|contents)$/.test(s.display)) out.display = s.display;
    if (s.position !== 'static') {
      if (s.position !== 'relative' || s.zIndex !== 'auto') out.position = s.position;
      if (s.position !== 'relative') { out.inset = n(`${s.top} ${s.right} ${s.bottom} ${s.left}`); if (out.inset === 'auto auto auto auto') delete out.inset; } else for (const k of ['top', 'left']) if (!/^(auto|0px)$/.test(s[k])) out[k] = n(s[k]);
    }
    for (const [k, none] of OWN) {
      let v = s.getPropertyValue(k);
      if (!v || v === none || (k === 'gap' && v === 'normal normal')) continue;
      if (k === 'animation') { if (!s.animationName || s.animationName === 'none') continue; }
      if (k === 'transform-origin') { if (s.transform === 'none' && s.rotate === 'none' && s.scale === 'none') continue; const [a, b] = v.split(' ').map(parseFloat); if (Math.abs(a - e.offsetWidth / 2) < 1 && Math.abs(b - e.offsetHeight / 2) < 1) continue; }
      if (k === 'min-height' && v === 'auto') continue;
      if (k === 'align-content' && !/wrap$|wrap-/.test(s.flexWrap.replace('nowrap', '')) && s.display.includes('flex')) continue;
      if (/^(justify-content|align-items|gap|align-content)$/.test(k) && !/flex|grid/.test(s.display) && s.columnCount === 'auto') continue;
      if (/^(clip|hidden)$/.test(v) && k === 'overflow' && s.display === 'inline') continue;
      if (k === 'transform') { const m = v.match(/^matrix\(1, 0, 0, 1, (-?[\d.e-]+), (-?[\d.e-]+)\)$/); if (m) { if (Math.abs(m[1]) < 0.05 && Math.abs(m[2]) < 0.05) continue; v = `translate(${n(m[1])}px, ${n(m[2])}px)`; } }
      if (inline && /^(flex|justify|align|overflow|min-height|max)/.test(k)) continue;
      if (k === 'grid-area' && /^auto( \/ auto)*$/.test(v)) continue;
      if (k === 'overflow' && /^(IMG|VIDEO|CANVAS|IFRAME|svg)$/.test(e.tagName)) continue;
      v = v.replace(/url\("?data:([^"]*)"?\)/g, (_, d) => { const m = d.match(/^image\/svg\+xml([^,]*),(.*)$/s); if (!m) return `url(data:${d.slice(0, 24)}…)`; let code; try { code = /base64/.test(m[1]) ? atob(m[2]) : decodeURIComponent(m[2].replace(/\\"/g, '"')); } catch (_) { code = m[2]; } if (!svgs.has(code)) svgs.set(code, { n: svgs.size + 1, code, label: '' }); return `svg#${svgs.get(code).n}`; });
      out[k] = n(inColours(v)).slice(0, 420);
    }
    const flex = `${s.flexGrow} ${s.flexShrink} ${s.flexBasis}`;
    if (!/^0 [01] auto$/.test(flex)) out.flex = n(flex);
    const bg = hex(s.backgroundColor);
    if (bg !== 'transparent') out.background = bg;
    if (s.backgroundImage !== 'none' && (s.backgroundSize !== 'auto' || s.backgroundPosition !== '0% 0%')) out['background-size'] = `${s.backgroundSize} at ${s.backgroundPosition}${s.backgroundRepeat === 'repeat' ? '' : ` ${s.backgroundRepeat}`}`;
    const side = (k) => (parseFloat(s[`border${k}Width`]) && s[`border${k}Style`] !== 'none' ? `${n(s[`border${k}Width`])} ${s[`border${k}Style`]} ${hex(s[`border${k}Color`])}` : '');
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map(side);
    if (sides.every((x) => x && x === sides[0])) out.border = sides[0]; else ['top', 'right', 'bottom', 'left'].forEach((k, i) => { if (sides[i]) out[`border-${k}`] = sides[i]; });
    if (!/^(all|none)?( 0s)*( ease)?( 0s)*$/.test(s.transition) && s.transitionDuration.split(', ').some((d) => parseFloat(d))) out.transition = shortly(n(s.transition)).slice(0, 300);
    const font = fontOf(s);
    if (pseudo || !up || fontOf(up) !== font) out.font = font;
    for (const k of HANDED) {
      const v = s.getPropertyValue(k);
      if (up ? v === up.getPropertyValue(k) : /^(normal|auto|none|start|0px|wrap|disc|rgb\(0, 0, 0\))$/.test(v)) continue;
      if (/^(fill|stroke)$/.test(k) && !(e instanceof SVGElement)) continue;
      if (k === 'cursor' && e.closest('a,button')) continue;
      out[k] = n(inColours(v));
    }
    return out;
  };
  // A colour an icon takes from a class or a variable is lost with the page's stylesheet: it is written on the shape itself.
  const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'opacity', 'fill-opacity', 'stroke-opacity', 'stop-color', 'stop-opacity', 'flood-color'];
  const paint = (from, to) => {
    const s = getComputedStyle(from), up = from.parentElement && from.parentElement.closest('svg') ? getComputedStyle(from.parentElement) : null;
    for (const k of PAINT) {
      const own = from.getAttribute(k), v = s.getPropertyValue(k);
      if (!v || (own !== null && !/var\(/.test(own) && !from.getAttribute('class') && !from.style.getPropertyValue(k))) continue;
      if (/^currentcolor$/i.test(own || '')) continue;
      // Only a gradient's stops have a stop colour, only a flood a flood colour.
      if (/^stop/.test(k) !== (from.localName === 'stop') || /^flood/.test(k) !== /^fe(Flood|DropShadow)$/.test(from.localName)) continue;
      const handed = !/opacity$/.test(k) || /^(fill|stroke)-/.test(k);
      const plain = { fill: 'rgb(0, 0, 0)', stroke: 'none', 'stroke-width': '1px', 'stroke-dasharray': 'none', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'fill-rule': 'nonzero' }[k] || (/opacity/.test(k) ? '1' : '');
      if (own === null && v === (up && handed ? up.getPropertyValue(k) : plain)) continue;
      to.setAttribute(k, /^(fill|stroke|stop-color|flood-color)$/.test(k) && v === s.color && v !== 'rgb(0, 0, 0)' && !/var\(/.test(own || '') ? 'currentColor' : v.replace(/url\(["']?[^#"')]*(#[^"')]+)["']?\)/, 'url($1)'));
    }
    [...from.children].forEach((c, i) => { if (to.children[i]) paint(c, to.children[i]); });
  };
  const painted = (e) => { const c = e.cloneNode(true); if (e.nodeType === 1) paint(e, c); return c; };
  const used = (svg) => {
    const copy = painted(svg);
    for (const u of copy.querySelectorAll('use')) {
      const ref = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
      const from = ref.startsWith('#') && ref.length > 1 ? document.getElementById(ref.slice(1)) : null;
      if (!from) continue;
      if (from.localName === 'symbol' && from.getAttribute('viewBox') && !copy.getAttribute('viewBox')) copy.setAttribute('viewBox', from.getAttribute('viewBox'));
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      for (const a of u.attributes) if (/^(fill|stroke|transform|opacity)$/.test(a.name)) g.setAttribute(a.name, a.value);
      g.append(...(from.localName === 'symbol' ? [...from.childNodes] : [from]).map(painted));
      u.replaceWith(g);
    }
    for (const e of [copy, ...copy.querySelectorAll('*')]) for (const a of [...e.attributes]) if (/^(class|style|data-.*|aria-.*|role|focusable|tabindex)$/.test(a.name) && !(a.name === 'style' && e !== copy)) e.removeAttribute(a.name);
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return copy.outerHTML;
  };
  const kidsOf = (e) => (e.shadowRoot ? [...e.shadowRoot.children] : e.localName === 'slot' && e.assignedElements ? e.assignedElements() : [...e.children]);
  const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|LINK|META|HEAD|TITLE|BR|WBR|SOURCE|TRACK)$/i;
  // Is anything of it there to be seen? A closed accordion is in the page with no height; a drawer waits off the screen.
  const shows = (e, s, r) => {
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.01) return false;
    if (s.position === 'fixed' && r.width && (r.right <= 0 || r.x >= innerWidth || r.bottom <= 0 || r.y >= innerHeight)) return false;
    if (/hidden|clip/.test(s.overflowX + s.overflowY) && (r.width < 2 || r.height < 2) && s.display !== 'inline') return false;
    return true;
  };
  // The words, pictures and videos inside an element, in order.
  const holds = (e) => {
    const out = [];
    const walk = (x) => {
      if (SKIP.test(x.tagName) || x.localName === 'svg' || getComputedStyle(x).display === 'none') return;
      if (/^(img|video)$/.test(x.localName)) { const src = x.currentSrc || x.src; if (src && !/^(data|blob):/.test(src)) out.push(src.split('?')[0].slice(-90)); return; }
      const own = [...x.childNodes].filter((c) => c.nodeType === 3).map((c) => c.nodeValue).join(' ').replace(/\s+/g, ' ').trim();
      if (own) out.push(JSON.stringify(own.slice(0, 400)));
      for (const c of kidsOf(x)) walk(c);
    };
    walk(e);
    return out.slice(0, 12);
  };
  window.__rotoRead = {
    idOf, el: (id) => byId.get(id), kidsOf, shows, SKIP, hex,
    svgs: () => [...svgs.values()],
    /** The part of the tree under an element: a flat list, parents first. Positions are from the element's own corner. */
    tree(root, { most = 1500 } = {}) {
      const at = root.getBoundingClientRect(), out = [];
      const walk = (e, parent, up) => {
        if (SKIP.test(e.tagName) || out.length >= most) return;
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        if (e !== root && !shows(e, s, r)) {
          // See-through until a hover or a script shows it: its words and pictures are there to be known.
          const by = r.width > 1 && s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity < 0.01 && out.find((x) => x.id === parent), held = by ? holds(e) : [];
          if (held.length) by.unseen = [...(by.unseen || []), ...held];
          return;
        }
        if (s.display === 'contents') { for (const c of kidsOf(e)) walk(c, parent, s); return; }
        const node = { id: idOf(e), parent, tag: e.localName, box: [r.x - at.x, r.y - at.y, r.width, r.height].map((v) => Math.round(v * 10) / 10), style: styles(e, s, e === root ? null : up) };
        const cls = typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(Boolean) : [];
        node.name = e.getAttribute('data-framer-name') || e.id || cls.slice(0, 2).join('.').slice(0, 40) || '';
        const say = {};
        for (const a of ['role', 'aria-label', 'aria-expanded', 'type', 'placeholder', 'alt', 'target', 'data-state']) { const v = e.getAttribute(a); if (v) say[a] = v.slice(0, 120); }
        if (e.localName === 'a') say.href = (e.getAttribute('href') || '').slice(0, 80);
        if (e.localName === 'img') say.src = (e.currentSrc || e.src || '').split('?')[0].slice(-90);
        if (e.localName === 'video') { say.src = (e.currentSrc || e.src || '').split('?')[0].slice(-90); say.plays = ['autoplay', 'loop', 'muted'].filter((k) => e[k]).join(' '); }
        if (e.localName === 'iframe') say.src = (e.src || '').slice(0, 140);
        node.say = say;
        for (const which of ['::before', '::after']) {
          const p = getComputedStyle(e, which);
          if (!p.content || /^(none|normal)$/.test(p.content) || p.display === 'none') continue;
          (node.pseudo = node.pseudo || {})[which] = { content: p.content.slice(0, 60), size: n(`${p.width} x ${p.height}`), ...styles(e, p, s, true) };
          if (fontOf(p) === fontOf(s) || p.content === '""') delete node.pseudo[which].font;
        }
        const words = [...e.childNodes].map((c) => (c.nodeType === 3 ? c.nodeValue : c.nodeName === 'BR' ? ' ⏎ ' : c.nodeType === 1 && c.textContent.trim() ? '\u0001' : '')).join('').replace(/[ \t\n\r]+/g, ' ').trim();
        if (/[^\u0001\s⏎]/.test(words)) node.text = words.replace(/\u0001/g, '{…}');
        out.push(node);
        if (e.localName === 'svg') {
          const code = used(e);
          if (!svgs.has(code)) svgs.set(code, { n: svgs.size + 1, code, label: e.getAttribute('aria-label') || (e.closest('a,button') || e).getAttribute('aria-label') || (e.querySelector('title') || {}).textContent || '' });
          node.svg = svgs.get(code).n;
          return;
        }
        if (!/^(video|iframe|canvas|select|object)$/.test(e.localName)) for (const c of kidsOf(e)) walk(c, node.id, s);
      };
      walk(root, 0, null);
      return out;
    },
    /** What each thing that holds words or a picture shows now, by its number. */
    says() {
      const out = {};
      const walk = (e) => {
        if (SKIP.test(e.tagName)) return;
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        if (!shows(e, s, r)) return;
        const own = e.localName === 'img' || e.localName === 'video' ? e.currentSrc || e.src : [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.nodeValue).join(' ').trim();
        if (own) out[idOf(e)] = own;
        if (e.localName !== 'svg') for (const c of kidsOf(e)) walk(c);
      };
      walk(document.body);
      return out;
    },
    /** The block of the page an element belongs to: the nearest thing around it that is as large as a section. */
    around(e) {
      for (let p = e; p && p !== document.body; p = p.parentElement) { const r = p.getBoundingClientRect(); if (getComputedStyle(p).position === 'fixed' || (r.height >= 320 && r.width >= innerWidth * 0.5)) return p; }
      return document.body;
    },
    /** The numbers of all that can be seen now. */
    seen() {
      const out = [];
      const walk = (e) => { if (SKIP.test(e.tagName)) return; const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (!shows(e, s, r)) return; if (r.width && r.height) out.push(idOf(e)); if (e.localName !== 'svg') for (const c of kidsOf(e)) walk(c); };
      walk(document.body);
      return out;
    },
  };
}

// Runs in the page: the sections by their paths, and what lies outside them (a fixed header, thin bars, floating buttons).
function partsOf({ paths }) {
  const R = window.__rotoRead, W = innerWidth;
  const sections = paths.map((p) => p.reduce((e, i) => (e ? e.children[i] : null), document.body)).filter(Boolean);
  const rest = [], frame = [];
  const walk = (e) => {
    if (sections.includes(e) || R.SKIP.test(e.tagName)) return;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (sections.some((x) => e.contains(x))) { frame.push(R.idOf(e)); for (const c of R.kidsOf(e)) walk(c); return; }
    if (s.display === 'contents') { for (const c of R.kidsOf(e)) walk(c); return; }
    if (!R.shows(e, s, r)) return;
    const big = [e, ...e.querySelectorAll('*')].some((x) => { const q = x.getBoundingClientRect(); return q.width > 4 && q.height > 4; });
    if (big) rest.push(e);
  };
  walk(document.body);
  const nameOf = (e) => {
    const h = e.querySelector('h1, h2, h3');
    const own = e.getAttribute('data-framer-name') || e.getAttribute('aria-label') || (/^(header|footer|nav)$/.test(e.localName) ? e.localName : '') || (h && (h.innerText || '').trim()) || e.id || (e.querySelector('footer') ? 'footer' : e.querySelector('nav, header') ? 'header' : '') || (e.innerText || '').trim().slice(0, 30) || e.localName;
    return own.replace(/\s+/g, ' ').slice(0, 40);
  };
  const row = (e, kind) => { const r = e.getBoundingClientRect(); return { id: R.idOf(e), kind, name: nameOf(e), y: Math.round(r.y + scrollY), h: Math.round(r.height), w: Math.round(r.width), fixed: getComputedStyle(e).position === 'fixed' }; };
  return { width: W, height: document.documentElement.scrollHeight, frame, parts: [...rest.map((e) => row(e, 'outside')), ...sections.map((e) => row(e, 'section'))].sort((a, b) => a.y - b.y) };
}

const css = (style) => Object.entries(style).map(([k, v]) => `${k}:${v}`).join('; ');
const box = (b) => `${b[0]},${b[1]} ${b[2]}x${b[3]}`;

// What the other width changes: only that.
function change(base, other) {
  const out = {};
  for (const k of new Set([...Object.keys(base), ...Object.keys(other)])) if (base[k] !== other[k]) out[k] = other[k] === undefined ? '–' : other[k];
  return out;
}

/**
 * readings: [[name, nodes]], the first being the base. Returns lines of text.
 */
function writeOutline(readings, { fileOf = (s) => s } = {}) {
  const at = new Map(), kids = new Map([[0, []]]), names = readings.map((r) => r[0]);
  for (const [name, nodes] of readings) {
    let before = new Map();
    for (const node of nodes) {
      if (!at.has(node.id)) {
        at.set(node.id, { id: node.id, by: {} });
        const parent = at.has(node.parent) ? node.parent : 0;
        const list = kids.get(parent) || kids.set(parent, []).get(parent);
        const i = before.has(parent) ? list.indexOf(before.get(parent)) + 1 : name === names[0] ? list.length : 0;
        list.splice(i, 0, node.id);
      }
      before.set(node.parent, node.id);
      at.get(node.id).by[name] = node;
    }
  }
  const first = (id) => { const { by } = at.get(id); return by[names.find((k) => by[k])]; };
  const list = (id) => kids.get(id) || [];
  const sizeless = (style) => { const { transition, animation, ...rest } = style; return rest; };
  // A wrapper around one thing of its own size, with no style of its own, says nothing.
  const idle = (id) => {
    const { by } = at.get(id), one = list(id);
    if (one.length !== 1 || first(id).text || first(id).unseen || first(id).pseudo || /^(a|button|ul|li|nav|header|footer|section|main|form|label|figure|h\d|p|picture)$/.test(first(id).tag)) return false;
    return names.every((k) => { const a = by[k], b = at.get(one[0]).by[k]; return !a === !b && (!a || (a.box.every((v, i) => Math.abs(v - b.box[i]) < 1) && !Object.keys(sizeless(a.style)).filter((s) => !/^(font|color|flex|position|align-self|text-align|-webkit-font-smoothing|cursor)$/.test(s) || (s === 'position' && a.style.position !== 'relative')).length && !a.style.transition && !a.style.animation)); });
  };
  const passed = {}; // styles handed down by a wrapper that is left out
  const shape = new Map(), shapes = new Map(); // each shape has a number, so a deep tree does not write its insides out again at every level
  const shapeOf = (id) => {
    if (shape.has(id)) return shape.get(id);
    const { by } = at.get(id);
    const v = JSON.stringify([first(id).tag, names.map((k) => by[k] && [by[k].style, by[k].pseudo]), list(id).map(shapeOf)]);
    if (!shapes.has(v)) shapes.set(v, shapes.size + 1);
    shape.set(id, shapes.get(v));
    return shape.get(id);
  };
  const unseenOf = (node) => (node.unseen ? [`unseen (opacity 0): ${node.unseen.join(' ')}`] : []);
  const words = (id) => { const f = first(id); return [...(f.text ? [JSON.stringify(f.text)] : []), ...(f.say.src ? [fileOf(f.say.src)] : []), ...(f.svg ? [`svg/${f.svg}`] : []), ...(f.say.alt ? [`alt=${JSON.stringify(f.say.alt)}`] : []), ...unseenOf(f), ...list(id).flatMap(words)]; };
  const count = (id) => 1 + list(id).reduce((n, c) => n + count(c), 0);
  const lines = [];
  const sayOf = (say) => Object.entries(say).map(([k, v]) => (k === 'src' ? fileOf(v) : `${k}=${JSON.stringify(v)}`)).join(' ');
  const write = (id, depth, up = null) => {
    const { by } = at.get(id), base = names.find((k) => by[k]), node = by[base];
    if (idle(id)) {
      const down = Object.fromEntries(Object.entries(node.style).filter(([k]) => /^(font|color|text-align|-webkit-font-smoothing)$/.test(k)));
      passed[list(id)[0]] = { ...passed[id], ...down };
      return write(list(id)[0], depth, up);
    }
    const pad = '  '.repeat(depth);
    const style = { ...passed[id], ...node.style };
    let line = `${pad}${node.tag}${node.name ? `.${node.name.replace(/\s+/g, '_')}` : ''} ${box(node.box)}`;
    if (base !== names[0] && !(up && names.every((k) => !by[k] === !up[k]))) line += ` (only ${names.filter((k) => by[k]).join(', ')})`;
    const say = sayOf(node.say);
    if (say) line += ` [${say}]`;
    if (node.svg) line += ` svg/${node.svg}`;
    if (node.text) line += ` ${JSON.stringify(node.text)}`;
    if (Object.keys(style).length) line += ` {${css(style)}}`;
    for (const k of names.slice(names.indexOf(base) + 1)) {
      if (!by[k]) { if (!up || up[k]) line += ` | ${k}: hidden`; continue; }
      const d = css(change(node.style, by[k].style));
      const parts = [box(by[k].box), ...(by[k].text !== node.text && by[k].text ? [JSON.stringify(by[k].text)] : []), ...(d ? [`{${d}}`] : [])];
      line += ` | ${k}: ${parts.join(' ')}`;
    }
    lines.push(line);
    for (const u of unseenOf(node)) lines.push(`${pad}  ${u}`);
    for (const [w, p] of Object.entries(node.pseudo || {})) lines.push(`${pad}  ${w} {${css(p)}}`);
    let last = null;
    // Ninety dots of a pattern: a few in full, then the places of the rest.
    const all = list(id), bare = (c) => { const f = first(c); return !list(c).length && !f.text && !f.unseen && !f.svg && !f.say.src ? `${f.tag} ${f.name} ${Object.keys(f.pseudo || {})}` : ''; };
    const many = new Set();
    for (let i = 0; i < all.length;) { let j = i + 1; const b = bare(all[i]); while (b && j < all.length && bare(all[j]) === b) j++; if (j - i > 8) for (let k = i + 3; k < j; k++) many.add(all[k]); i = j; }
    for (const [i, c] of all.entries()) {
      if (many.has(c)) {
        if (!many.has(all[i - 1])) { const run = []; for (let k = i; many.has(all[k]) && (k === i || bare(all[k]) === bare(c)); k++) run.push(all[k]); lines.push(`${pad}  ${run.length} more like these at ${run.slice(0, 40).map((x) => box(first(x).box)).join('; ')}${run.length > 40 ? '; …' : ''}`); }
        last = null;
        continue;
      }
      const s = shapeOf(c), big = count(c);
      if (last && s === last && big > 2) {
        const b = at.get(c).by;
        lines.push(`${pad}  same as the one above: ${names.filter((k) => b[k]).map((k) => `${k === names[0] ? '' : `${k} `}${box(b[k].box)}`).join(' | ')} ${words(c).join(' ')}`);
      } else write(c, depth + 1, by);
      last = s;
    }
  };
  for (const id of list(0)) write(id, 0);
  return lines;
}

// Runs in the page: rules for hover, focus and pressed that fit something here, the keyframes in use, and the breakpoints.
function rulesNow({ extra = [] } = {}) {
  const states = [], frames = new Map(), widths = new Map(), unread = [];
  const names = new Set([...document.querySelectorAll('*')].flatMap((e) => getComputedStyle(e).animationName.split(', ')).filter((x) => x !== 'none'));
  const walk = (rules, around) => {
    for (const r of rules) {
      if (r instanceof CSSKeyframesRule) { if (names.has(r.name)) frames.set(r.name, r.cssText); continue; }
      if (r instanceof CSSMediaRule) for (const m of r.conditionText.matchAll(/(?:min|max)-width:\s*([\d.]+(?:px|em|rem))|width\s*[<>]=?\s*([\d.]+(?:px|em|rem))/g)) widths.set(m[0], (widths.get(m[0]) || 0) + 1);
      if (r.selectorText && /:(hover|focus-visible|active|focus-within)/.test(r.selectorText) && r.style && r.style.length) {
        const fits = r.selectorText.split(/,(?![^(]*\))/).filter((s) => /:(hover|focus|active)/.test(s)).some((s) => { try { return document.querySelector(s.replace(/:(hover|focus-visible|active|focus-within)/g, '').replace(/::?(before|after)/g, '').replace(/(^|[\s>+~(])(?=[\s>+~)]|$)/g, '$1*')); } catch (_) { return false; } });
        if (fits) states.push(around ? `${around} { ${r.cssText} }` : r.cssText);
      }
      if (r.cssRules && r.cssRules.length) walk(r.cssRules, r.conditionText ? `${r instanceof CSSMediaRule ? '@media' : '@supports'} ${r.conditionText}` : around);
    }
  };
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) { try { walk(sheet.cssRules, ''); } catch (_) { unread.push(sheet.href); } }
  for (const text of extra) { try { const s = new CSSStyleSheet(); s.replaceSync(text); walk(s.cssRules, ''); } catch (_) { /* not CSS */ } }
  return { states: [...new Set(states)], frames: [...frames.values()], widths: [...widths].sort((a, b) => b[1] - a[1]).map((x) => x[0]), unread: unread.filter(Boolean) };
}

/** Icons are numbered anew for the files they go to; readings follow. */
function renumber(nodes, map) {
  const swap = (style) => { for (const k of Object.keys(style)) if (/svg#\d/.test(style[k])) style[k] = style[k].replace(/svg#(\d+)/g, (_, i) => `svg/${map.get(+i)}`); };
  for (const node of nodes) {
    if (node.svg) node.svg = map.get(node.svg);
    swap(node.style);
    Object.values(node.pseudo || {}).forEach(swap);
  }
}

module.exports = { renumber, installReader, partsOf, writeOutline, rulesNow };
