const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { spawnSync } = require('child_process');
const { launch, parseViewport } = require('./browser.js');
const { shrinkMedia } = require('./live-media.js');
const { findSections, scrollPage } = require('./section-geometry.js');

const GALLERY = 'https://mori.now';
const TERMS = `${GALLERY}/terms`;
const NOTICE_FILE = 'ROTOSCOPER-NOTICE.md';
const os = require('os');
// What the original site is, as the gallery files it. Keep in step with the gallery's CATEGORIES.
const CATEGORIES = ['ai', 'saas', 'devtools', 'finance', 'crypto', 'commerce', 'agency', 'portfolio', 'health', 'education', 'media', 'travel', 'food', 'realestate', 'nonprofit', 'events', 'other'];
const zlib = require('zlib');

const noticeText = (original) => `# A rebuild, for study and reference

This is a rebuild of ${original}, made with rotoscoper (https://github.com/DainoJung/rotoscoper) and shared on the gallery at mori.now (${GALLERY}).

The original's design, images, fonts, videos, text and logos belong to its owners: nothing here gives you a right to them. Use this code to study how the page is built and how it moves, and replace all of them with your own before you publish anything made from it.

Terms: ${TERMS}
`;
const SKIP_DIRS = new Set(['node_modules', '.git', '.next', '.nuxt', '.output', '.svelte-kit', '.vercel', '.netlify', '.turbo', '.cache', '.parcel-cache', 'dist', 'build', 'out', 'coverage', '.roto-share', '.roto', '.claude', '.idea', '.vscode']);
const SECRET = [/^\.env(\..*)?$/, /\.(pem|key|p12|pfx|keystore|jks)$/i, /^id_(rsa|ed25519|ecdsa|dsa)/, /^\.npmrc$/, /^\.netrc$/, /^\.pypirc$/, /credentials.*\.json$/i, /secrets?\.(json|ya?ml|toml)$/i, /service-account.*\.json$/i, /^\.dev\.vars$/, /auth\.json$/i, /storage-?state.*\.json$/i, /^cookies?\.(json|txt)$/i, /\.sqlite3?$/, /\.db$/, /^\.DS_Store$/];
const KEEP = [/^\.env\.example$/, /^\.env\.sample$/];
const LIMITS = { code: 60 * 2 ** 20, sections: 30, source: 300 * 1024, sources: 8 * 2 ** 20, siteFiles: 3000, siteFile: 25 * 2 ** 20, live: 120 * 2 ** 20, pages: 300, logo: 256 * 1024, sectionCode: 512 * 1024 };

const isSecret = (name) => !KEEP.some((r) => r.test(name)) && SECRET.some((r) => r.test(name));
const skipped = (rel) => rel.split('/').some((part, i, all) => (i < all.length - 1 ? SKIP_DIRS.has(part) : isSecret(part)));

function gitFiles(dir) {
  const r = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '.'], { cwd: dir, encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  return r.stdout.split('\0').filter(Boolean);
}

function walk(dir, rel = '') {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(dir, p);
    return e.isFile() ? [p] : [];
  });
}

// The skill keeps its working material (the original's scripts and screenshots, measurements, notes) in spec/, beside the run
// log in spec/.roto. A spec/ with no run log is the project's own, such as its tests.
const isMaterial = (dir) => fs.existsSync(path.join(dir, 'spec', '.roto'));

function codeFiles(dir) {
  const material = isMaterial(dir);
  const listed = (gitFiles(dir) || walk(dir)).filter((rel) => !(material && rel.startsWith('spec/')));
  return listed.filter((rel) => !skipped(rel) && fs.existsSync(path.join(dir, rel)) && fs.statSync(path.join(dir, rel)).isFile()).sort();
}

function packCode(dir, files, out, notice = null) {
  if (!files.length) throw new Error(`no files to share in ${dir}`);
  const sizes = files.map((f) => [f, fs.statSync(path.join(dir, f)).size]);
  const list = `${out}.list`;
  fs.writeFileSync(list, files.join('\0'));
  const extra = notice ? fs.mkdtempSync(path.join(os.tmpdir(), 'roto-notice-')) : null;
  if (extra) fs.writeFileSync(path.join(extra, NOTICE_FILE), notice);
  const plain = `${out}.tar`;
  let r = spawnSync('tar', ['-cf', plain, '-C', dir, '--null', '-T', list], { encoding: 'utf8' });
  if (!r.error && r.status === 0 && extra) r = spawnSync('tar', ['-rf', plain, '-C', extra, NOTICE_FILE], { encoding: 'utf8' });
  if (!r.error && r.status === 0) fs.writeFileSync(out, zlib.gzipSync(fs.readFileSync(plain)));
  fs.rmSync(list, { force: true });
  fs.rmSync(plain, { force: true });
  if (extra) fs.rmSync(extra, { recursive: true, force: true });
  if (r.error || r.status !== 0) throw new Error(`tar failed: ${(r.stderr || (r.error && r.error.message) || '').trim()}`);
  const packed = fs.statSync(out).size;
  if (packed > LIMITS.code) {
    fs.rmSync(out, { force: true });
    const big = sizes.sort((a, b) => b[1] - a[1]).slice(0, 5);
    throw new Error(`the code packs to ${mb(packed)}, over the ${mb(LIMITS.code)} limit. Largest files:\n${big.map(([f, s]) => `  ${mb(s)}  ${f}`).join('\n')}`);
  }
  return { files: files.length + (notice ? 1 : 0), bytes: sizes.reduce((n, [, s]) => n + s, 0) + (notice ? Buffer.byteLength(notice) : 0) };
}

const mb = (n) => `${(n / 2 ** 20).toFixed(1)} MB`;

const isText = (buf) => !buf.subarray(0, 8000).includes(0);

function sourceIndex(dir, files) {
  let total = 0;
  return {
    files: files.map((rel) => {
      const size = fs.statSync(path.join(dir, rel)).size;
      if (size > LIMITS.source || total + size > LIMITS.sources) return { path: rel, size, text: null };
      const buf = fs.readFileSync(path.join(dir, rel));
      if (!isText(buf)) return { path: rel, size, text: null };
      total += size;
      return { path: rel, size, text: buf.toString('utf8') };
    }),
  };
}

const MARKED = '[data-roto-kind]:not([data-roto-kind] [data-roto-kind])';

async function sectionsOf(page, sectionSelector) {
  await scrollPage(page);
  const marked = !sectionSelector && (await page.evaluate((sel) => document.querySelectorAll(sel).length, MARKED)) > 0;
  const { paths } = await page.evaluate(findSections, { sectionSelector, minWidthRatio: 0.5 });
  const own = marked ? (await page.evaluate(findSections, { sectionSelector: MARKED, minWidthRatio: 0 })).paths : [];
  const found = await describeSections(page, [...own, ...paths]);
  const overlap = (a, b) => Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const mine = found.slice(0, own.length).filter(Boolean);
  const rest = found.slice(own.length).filter((s) => s && !mine.some((m) => overlap(m, s) > Math.min(m.h, s.h) * 0.5));
  const low = mine.filter((s) => s.h < 120);
  if (low.length) process.stderr.write(`Marked, but under 120px high, so not a section of its own: ${low.map((s) => `${s.name} (${s.h}px)`).join(', ')}\n`);
  const sections = [...mine, ...rest].filter((s) => s.h >= 120).sort((a, b) => a.y - b.y).slice(0, LIMITS.sections);
  if (sections[0] && !sections[0].guess) sections[0].guess = 'hero';
  return sections;
}

async function describeSections(page, paths) {
  return page.evaluate((list) => {
    function guessKind(s) {
      const text = (s.innerText || '').replace(/\s+/g, ' ');
      const count = (sel) => s.querySelectorAll(sel).length;
      if (s.tagName === 'FOOTER' || s.closest('footer') || (s.querySelector('footer')?.offsetHeight || 0) > s.offsetHeight * 0.6) return 'footer';
      if ((text.match(/[$€£¥₩]\s?\d|\d\s?(\/\s?mo|\/\s?month|per month|\/\s?yr|\/\s?year)/gi) || []).length >= 2) return 'pricing';
      if (count('details') >= 2 || count('[aria-expanded]') >= 3) return 'faq';
      if (count('form input:not([type=hidden]):not([type=search]), form textarea') >= 2) return 'contact';
      const big = [...s.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^[$€£]?\d[\d,.]*\s?[A-Za-z%+×]{0,4}\+?$/.test(e.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) >= 32);
      if (big.length >= 3) return 'stats';
      if (count('img, svg') >= 5 && text.length < 160) return 'logos';
      if (count('blockquote') >= 1 || (text.match(/[“”"]/g) || []).length >= 4) return 'testimonials';
      return null;
    }
    // A heading's words as they are seen: lines split into blocks or by <br>, and words set apart by a gap or an icon, hold
    // no space in the markup. Letters split into elements of their own sit side by side, so they stay one word.
    function wordsOf(heading) {
      const walk = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      let out = '', last = null;
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.data.trim()) { out += ' '; continue; }
        const range = document.createRange();
        range.selectNodeContents(n);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
        if (!rects.length) continue;
        const first = rects[0];
        if (last && (first.left - last.right > first.height * 0.15 || first.left <= last.left || first.left < last.right - first.height * 0.3)) out += ' ';
        out += n.data;
        last = rects[rects.length - 1];
      }
      return (last ? out : heading.textContent).replace(/\s+/g, ' ').trim();
    }
    return list.map((p) => {
      const s = p.reduce((e, n) => (e ? e.children[n] : null), document.body);
      if (!s) return null;
      const r = s.getBoundingClientRect();
      const heading = s.querySelector('h1, h2, h3');
      const words = heading ? wordsOf(heading) : '';
      const name = s.getAttribute('data-framer-name') || s.getAttribute('aria-label') || words || s.id || s.tagName.toLowerCase();
      const kind = (s.getAttribute('data-roto-kind') || '').trim().toLowerCase() || null;
      return { name: name.slice(0, 60), y: Math.round(r.top + scrollY), h: Math.round(r.height), path: p, kind, guess: guessKind(s) };
    });
  }, paths);
}

function hideOutside(path) {
  const own = path.reduce((e, i) => (e ? e.children[i] : null), document.body);
  if (!own) return;
  // With `transition: all`, hidden comes only at the end of the fade, for each child again: the picture is taken before that.
  if (!document.getElementById('roto-still')) {
    const still = document.createElement('style');
    still.id = 'roto-still';
    still.textContent = '[data-roto-hidden],[data-roto-hidden] *{transition:none!important}';
    document.head.append(still);
  }
  for (const el of document.querySelectorAll('body *')) {
    const position = getComputedStyle(el).position;
    if (position !== 'fixed' && position !== 'sticky') continue;
    // A tall box is a backdrop, unless it is cut down to a bar (a header that opens into a menu).
    if (own.contains(el) || el.contains(own) || (el.getBoundingClientRect().height > innerHeight * 0.6 && getComputedStyle(el).clipPath === 'none')) continue;
    el.setAttribute('data-roto-hidden', el.style.getPropertyValue('visibility'));
    el.style.setProperty('visibility', 'hidden', 'important');
  }
}

function showAgain() {
  document.getElementById('roto-still')?.remove();
  for (const el of document.querySelectorAll('[data-roto-hidden]')) {
    el.style.setProperty('visibility', el.getAttribute('data-roto-hidden'));
    el.removeAttribute('data-roto-hidden');
  }
}

// `after(i, s)` runs once each section has been shot, while it is still in view and settled,
// so whatever state its entrance motion leaves on it is the state its code is cut out in.
async function shootSections(page, sections, vp, out, settleMs, after = null) {
  for (const [i, s] of sections.entries()) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), s.y);
    await page.waitForTimeout(settleMs);
    // A page can lose height on the way down (a header that shrinks), so where the section lies is read again.
    const placed = () => page.evaluate((p) => { const e = p && p.reduce((n, i) => (n ? n.children[i] : null), document.body); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; }, s.path || null);
    let y = (await placed()) ?? s.y;
    for (let n = 0; n < 3 && Math.abs(y - (await page.evaluate(() => scrollY))) > 1; n++) {
      const before = y;
      await page.evaluate((to) => scrollTo({ top: to, behavior: 'instant' }), y);
      await page.waitForTimeout(150);
      y = (await placed()) ?? s.y;
      if (y === before) break;
    }
    if (s.path) await page.evaluate(hideOutside, s.path);
    const top = await page.evaluate((to) => to - scrollY, y);
    const file = path.join(out, `section-${i}.jpg`);
    if (top >= 0 && top < vp.height) {
      await page.screenshot({ path: file, type: 'jpeg', quality: 82, clip: { x: 0, y: top, width: vp.width, height: Math.min(s.h, vp.height - top) } });
    } else {
      await page.screenshot({ path: file, type: 'jpeg', quality: 82, fullPage: true, clip: { x: 0, y, width: vp.width, height: Math.min(s.h, vp.height) } });
    }
    await page.evaluate(showAgain);
    if (after) await after(i, s);
  }
}

// Runs in the page: one section as a standalone HTML document, with only the CSS it needs.
// Rules are kept when their selector matches the section, anything inside it, or html/body;
// @keyframes and @font-face only when a kept rule or the section's computed style uses them.
// URLs are rewritten to root paths (same origin) or left absolute (other origins); nothing is inlined.
function cutSection({ path, name, original }) {
  const html = document.documentElement;
  const body = document.body;
  const root = path.reduce((e, i) => (e ? e.children[i] : null), body);
  if (!root) throw new Error('its element is no longer on the page');
  const here = location.origin;
  const fix = (value, base) => {
    const v = value.trim();
    if (!v || /^(#|data:|blob:|about:|javascript:|mailto:|tel:)/i.test(v)) return value;
    let u;
    try {
      u = new URL(v, base);
    } catch {
      return value;
    }
    if (!/^https?:$/.test(u.protocol)) return value;
    return u.origin === here ? u.pathname + u.search + u.hash : u.href;
  };
  const fixCss = (text, base) => text.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/g, (all, q, u) => `url(${q}${fix(u, base)}${q})`);
  const fixSrcset = (v, base) => {
    const out = [];
    let i = 0;
    while (i < v.length) {
      while (i < v.length && /[\s,]/.test(v[i])) i++;
      if (i >= v.length) break;
      let j = i;
      while (j < v.length && !/\s/.test(v[j])) j++;
      let url = v.slice(i, j);
      let desc = '';
      i = j;
      if (url.endsWith(',')) url = url.replace(/,+$/, '');
      else {
        let k = i;
        while (k < v.length && v[k] !== ',') k++;
        desc = v.slice(i, k).trim();
        i = k + 1;
      }
      out.push(fix(url, base) + (desc ? ` ${desc}` : ''));
    }
    return out.join(', ');
  };

  // State pseudo-classes match nothing at rest, and pseudo-elements never match an element:
  // test the selector with them taken out, but keep the original text in the output.
  const STATES = /::[\w-]+(?:\([^)]*\))?|:(?:hover|active|focus-visible|focus-within|focus|visited|target|checked|open|popover-open|modal|fullscreen|playing|paused|placeholder-shown|user-invalid|invalid|autofill|-webkit-autofill|before|after|first-line|first-letter)(?![\w-])/gi;
  const hits = (sel) => {
    try {
      return root.matches(sel) || !!root.querySelector(sel) || html.matches(sel) || body.matches(sel);
    } catch {
      return null;
    }
  };
  const wanted = (sel) => {
    if (hits(sel)) return true;
    const bare = sel.replace(STATES, ':is(*)');
    return bare !== sel && hits(bare) === true;
  };

  const names = new Set();
  const families = [];
  const note = (style) => {
    const values = [...style].map((p) => [p, style.getPropertyValue(p)]).concat([['animation', style.getPropertyValue('animation')], ['font', style.getPropertyValue('font')]]);
    for (const [p, v] of values) {
      if (!v) continue;
      const custom = p.startsWith('--');
      if (custom || /^animation(-name)?$/.test(p)) v.split(/[\s,]+/).forEach((t) => t && names.add(t.replace(/^['"]|['"]$/g, '')));
      if (custom || p === 'font' || p === 'font-family') families.push(v);
    }
  };
  const noteAll = (rule) => {
    if (rule.style) note(rule.style);
    for (const r of rule.cssRules || []) noteAll(r);
  };
  const prelude = (rule) => rule.cssText.slice(0, rule.cssText.indexOf('{')).trim();
  const KEEP_AS_IS = new Set(['CSSLayerStatementRule', 'CSSPropertyRule', 'CSSCounterStyleRule', 'CSSFontFeatureValuesRule', 'CSSFontPaletteValuesRule']);

  // A list of pieces: CSS text, or a @keyframes / @font-face to decide on once every kept rule is known, or a block of pieces.
  const walk = (rules, base) => {
    const pieces = [];
    for (const rule of rules) {
      const kind = rule.constructor.name;
      if (kind === 'CSSStyleRule') {
        if (wanted(rule.selectorText)) {
          noteAll(rule);
          pieces.push(fixCss(rule.cssText, base));
        }
      } else if (kind === 'CSSImportRule') {
        let inner = null;
        try {
          inner = rule.styleSheet && rule.styleSheet.cssRules;
        } catch {
          inner = null;
        }
        if (!inner) continue;
        const media = rule.media && rule.media.mediaText;
        pieces.push({ block: media && media !== 'all' ? `@media ${media}` : null, items: walk(inner, rule.styleSheet.href || base) });
      } else if (kind === 'CSSKeyframesRule') {
        pieces.push({ keyframes: rule.name, text: fixCss(rule.cssText, base) });
      } else if (kind === 'CSSFontFaceRule') {
        const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '').trim().toLowerCase();
        pieces.push({ family, text: fixCss(rule.cssText, base) });
      } else if (KEEP_AS_IS.has(kind)) {
        pieces.push(rule.cssText);
      } else if (rule.cssRules) {
        pieces.push({ block: prelude(rule), items: walk(rule.cssRules, base) });
      }
    }
    return pieces;
  };

  const pieces = [];
  const links = [];
  for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) {
    if (sheet.disabled) continue;
    // A <style> inside the section comes along with its markup.
    if (sheet.ownerNode && root.contains(sheet.ownerNode)) continue;
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      // Unreadable (another origin without CORS): link it, as the page does.
      if (sheet.href) links.push(fix(sheet.href, document.baseURI));
      continue;
    }
    const media = sheet.media && sheet.media.mediaText;
    pieces.push({ block: media && media !== 'all' ? `@media ${media}` : null, items: walk(rules, sheet.href || document.baseURI) });
  }

  // What the section actually renders with, including fonts and animations set through var() or by scripts.
  for (const n of [html, body, root, ...root.querySelectorAll('*')]) {
    const st = getComputedStyle(n);
    families.push(st.fontFamily);
    st.animationName.split(/\s*,\s*/).forEach((t) => names.add(t));
  }
  const usesFamily = (family) => families.some((v) => v.toLowerCase().replace(/["']/g, '').split(',').some((p) => {
    p = p.trim();
    return p === family || p.endsWith(` ${family}`);
  }));
  const render = (items) => items.map((p) => {
    if (typeof p === 'string') return p;
    if (p.keyframes !== undefined) return names.has(p.keyframes) ? p.text : '';
    if (p.family !== undefined) return p.family && usesFamily(p.family) ? p.text : '';
    const inner = render(p.items);
    if (!inner) return '';
    return p.block ? `${p.block} {\n${inner}\n}` : inner;
  }).filter(Boolean).join('\n');
  const css = render(pieces).replace(/<\/style/gi, '<\\/style');

  // The markup, copied into a document that runs nothing and loads nothing.
  const inert = document.implementation.createHTMLDocument('');
  const copies = (root === body ? [...body.children].filter((c) => c.localName !== 'script') : [root]).map((c) => inert.importNode(c, true));
  const base = document.baseURI;
  for (const copy of copies) {
    for (const n of [copy, ...copy.querySelectorAll('*')]) {
      if (n.localName === 'script') {
        n.remove();
        continue;
      }
      for (const a of ['src', 'href', 'xlink:href', 'poster', 'data-src']) {
        const v = n.getAttribute(a);
        if (v !== null) n.setAttribute(a, fix(v, base));
      }
      for (const a of ['srcset', 'data-srcset']) {
        const v = n.getAttribute(a);
        if (v !== null) n.setAttribute(a, fixSrcset(v, base));
      }
      const style = n.getAttribute('style');
      if (style) n.setAttribute('style', fixCss(style, base));
      if (n.localName === 'style') n.textContent = fixCss(n.textContent, base);
    }
  }
  const shell = (n) => {
    const e = inert.createElement(n.localName);
    for (const { name: a, value } of n.attributes) if (value.length <= 200 && (a === 'id' || a === 'class' || /^data-(?!roto-)/.test(a))) e.setAttribute(a, value);
    return e;
  };
  let markup;
  if (root === body) markup = copies.map((c) => c.outerHTML).join('\n');
  else {
    let inner = copies[0];
    for (let n = root.parentElement; n && n !== body; n = n.parentElement) {
      const wrap = shell(n);
      wrap.appendChild(inner);
      inner = wrap;
    }
    markup = inner.outerHTML;
  }

  const attr = (k, v) => (v ? ` ${k}="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"` : '');
  // Themes often hang on <html data-theme="light">, and the kept rules select by it.
  const themed = (e) => [...e.attributes].filter((a) => /^data-(?!roto-)/.test(a.name) && a.value.length <= 200).map((a) => ` ${a.name}="${a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');
  const text = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const notice = `${name} from a rotoscoper rebuild of ${original}. For study and reference: replace the original's images, fonts, text and logos before you publish. Motion scripts, if any, are in the site's code.`.replace(/-(?=-)/g, '- ');
  return [
    `<!doctype html>`,
    `<!-- ${notice} -->`,
    `<html${attr('lang', html.getAttribute('lang'))}${attr('class', html.getAttribute('class'))}${themed(html)}>`,
    `<head>`,
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width,initial-scale=1">`,
    `<title>${text(name)}</title>`,
    ...links.map((href) => `<link rel="stylesheet"${attr('href', href)}>`),
    `<style>\n${css}\n</style>`,
    `</head>`,
    `<body${attr('id', body.getAttribute('id'))}${attr('class', body.getAttribute('class'))}${themed(body)}>`,
    markup,
    `</body>`,
    `</html>`,
    '',
  ].join('\n');
}

// Writes section-<i>.html and names it on the section, or warns and leaves the section without code.
async function cutCode(page, i, s, out, original) {
  const what = `section ${i} (${s.name})`;
  try {
    const doc = await page.evaluate(cutSection, { path: s.path || [], name: s.name, original });
    const bytes = Buffer.byteLength(doc);
    if (bytes > LIMITS.sectionCode) {
      const kb = (n) => `${Math.round(n / 102.4) / 10} KB`;
      process.stderr.write(`The code of ${what} is ${kb(bytes)}, over the ${kb(LIMITS.sectionCode)} limit: it is shared without its own code.\n`);
      return;
    }
    const file = `section-${i}.html`;
    fs.writeFileSync(path.join(out, file), doc);
    s.code = file;
  } catch (e) {
    process.stderr.write(`Could not cut out the code of ${what}: ${String(e.message || e).split('\n')[0]}. It is shared without its own code.\n`);
  }
}

const VITE_CLIENT = `import '/@vite/env';
const styles = new Map();
const noop = () => {};
export function createHotContext() { return { data: {}, accept: noop, acceptExports: noop, dispose: noop, prune: noop, invalidate: noop, decline: noop, on: noop, off: noop, send: noop }; }
export function updateStyle(id, css) { let s = styles.get(id); if (!s) { s = document.createElement('style'); s.setAttribute('data-vite-dev-id', id); document.head.appendChild(s); styles.set(id, s); } s.textContent = css; }
export function removeStyle(id) { const s = styles.get(id); if (s) { s.remove(); styles.delete(id); } }
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`;

const TEXTUAL = /^(text\/|application\/(javascript|json|xml|manifest\+json|ld\+json)|image\/svg\+xml)/;
const keyOf = (p) => crypto.createHash('sha256').update(p).digest('hex').slice(0, 32);

function withoutOrigin(buf, type, origin) {
  if (!TEXTUAL.test(type)) return buf;
  const host = new URL(origin).host;
  const text = buf.toString('utf8').split(origin).join('').split(`//${host}`).join('');
  return Buffer.from(text, 'utf8');
}

// Files a page asks for only later (another carousel slide, a scene that comes up after a minute, a video not played yet)
// never show up in one load and one scroll. Any file of the project that the running page serves byte for byte at its own
// path is part of the live copy too. A dev server's transformed modules and a fallback page don't match, so they stay out.
const SERVED = /\.(avif|webp|png|jpe?g|gif|svg|ico|mp4|webm|mov|m4v|mp3|m4a|wav|ogg|woff2?|ttf|otf|glb|gltf|hdr|ktx2|bin|wasm|riv|lottie|vtt|css|m?js|json)$/i;
const NOT_SERVED = /(^|\/)(package(-lock)?|tsconfig[^/]*|composer|vercel|components)\.json$|(^|\/)[^/]*\.config\.m?js$/i;

async function unseenFiles(context, dir, listed, rebuild, seen, budget) {
  const files = [], left = [];
  let total = 0;
  const base = new URL('.', new URL(rebuild)).href;
  const known = new Set([...seen.values()].map((e) => decodeURIComponent(e.path.split('?')[0])));
  const ask = async (rel) => {
    const own = fs.readFileSync(path.join(dir, rel));
    if (own.length > LIMITS.siteFile) return;
    for (const at of new Set([rel.replace(/^(public|static)\//, ''), rel])) {
      const url = new URL(at.split('/').map(encodeURIComponent).join('/'), base);
      if (known.has(decodeURIComponent(url.pathname))) return;
      const res = await context.request.get(url.href, { failOnStatusCode: false, maxRedirects: 0 }).catch(() => null);
      if (!res || res.status() !== 200 || !own.equals(await res.body())) continue;
      if (total + own.length > budget || seen.size + files.length >= LIMITS.siteFiles) {
        left.push(rel);
        return;
      }
      total += own.length;
      files.push({ path: url.pathname, type: (res.headers()['content-type'] || 'application/octet-stream').split(';')[0].trim(), body: own });
      return;
    }
  };
  const queue = listed.filter((rel) => SERVED.test(rel) && !NOT_SERVED.test(rel));
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (queue.length) await ask(queue.shift());
  }));
  if (left.length) process.stderr.write(`${left.length} files the page did not load are left out of the live copy, which is at its size limit: ${left.slice(0, 5).join(', ')}${left.length > 5 ? ', ...' : ''}\n`);
  return files.sort((a, b) => (a.path < b.path ? -1 : 1));
}

// The rebuild's own pages its links lead to, same origin, breadth first from the entry: each is opened and scrolled like
// the entry, so a multi-page rebuild is whole in the live copy.
async function visitPages(page, rebuild) {
  const origin = new URL(rebuild).origin, entry = new URL(rebuild).pathname;
  const done = new Set([entry]), queue = [], pages = [entry];
  // A link that is only a #hash stays on its page, even where a <base> points it elsewhere.
  const links = () => page.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => !a.getAttribute('href').startsWith('#')).map((a) => a.href));
  const add = (hrefs) => {
    for (const h of hrefs) {
      const u = new URL(h);
      if (u.origin !== origin || /\.[a-z0-9]{2,5}$/i.test(u.pathname) && !/\.html?$/i.test(u.pathname) || done.has(u.pathname)) continue;
      done.add(u.pathname);
      queue.push(u.pathname);
    }
  };
  add(await links());
  while (queue.length && pages.length < LIMITS.pages) {
    const p = queue.shift();
    const res = await page.goto(origin + p, { waitUntil: 'load', timeout: 60000 }).catch(() => null);
    if (!res || res.status() !== 200 || !/text\/html/.test(res.headers()['content-type'] || '')) continue;
    pages.push(p);
    await page.waitForTimeout(500);
    await scrollPage(page, { waitMs: 60 });
    add(await links());
  }
  if (queue.length) process.stderr.write(`${queue.length} more pages are left out of the live copy, which holds at most ${LIMITS.pages}.\n`);
  await page.goto(rebuild, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(500);
  return pages;
}

async function snapshot(context, page, rebuild, out, { dir = null, listed = [], pages: follow = false } = {}) {
  const origin = new URL(rebuild).origin;
  const seen = new Map();
  page.on('response', (res) => {
    const req = res.request();
    const u = new URL(res.url());
    // A clip played from URL.createObjectURL has the page's own origin and no address to fetch.
    if (!/^https?:$/.test(u.protocol) || u.origin !== origin || req.method() !== 'GET' || (res.status() >= 300 && res.status() < 400)) return;
    const p = u.pathname + u.search;
    const style = req.resourceType() === 'stylesheet';
    const id = style && [...seen.values()].some((e) => e.path === p && !e.style) ? `${p} style` : p;
    if (!style && seen.has(p) && seen.get(p).style) seen.set(`${p} style`, seen.get(p));
    seen.set(id, {
      path: p,
      style,
      status: res.status(),
      type: (res.headers()['content-type'] || 'application/octet-stream').split(';')[0].trim(),
      headers: req.headers(),
      body: res.status() === 200 ? res.body().catch(() => null) : Promise.resolve(null),
    });
  });
  await page.goto(rebuild, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1500);
  await scrollPage(page);
  await page.waitForTimeout(1000);
  if ([...seen.keys()].some((p) => p.split('?')[0] === '/@vite/client') && !seen.has('/@vite/env')) {
    seen.set('/@vite/env', { path: '/@vite/env', style: false, status: 200, type: 'text/javascript', headers: {}, body: Promise.resolve(null) });
  }
  const entry = new URL(rebuild).pathname + new URL(rebuild).search;
  if (!seen.has(entry)) throw new Error(`${rebuild} did not load as a page`);
  const pages = follow ? await visitPages(page, rebuild) : null;
  if (seen.size > LIMITS.siteFiles) throw new Error(`the page loads ${seen.size} files, over the ${LIMITS.siteFiles} limit: share a production build`);
  fs.mkdirSync(path.join(out, 'site'), { recursive: true });
  const files = [];
  for (const [id, e] of seen) {
    let body = await e.body, type = e.type;
    if (e.path.split('?')[0] === '/@vite/client') {
      body = Buffer.from(VITE_CLIENT);
      type = 'text/javascript';
    } else if (!body) {
      const headers = Object.fromEntries(Object.entries(e.headers).filter(([k]) => /^(accept|sec-fetch-dest)$/i.test(k)));
      const res = await context.request.get(origin + e.path, { headers, failOnStatusCode: false, maxRedirects: 0 });
      if (res.status() !== 200) continue;
      type = (res.headers()['content-type'] || type).split(';')[0].trim();
      body = await res.body();
    }
    body = withoutOrigin(body, type, origin);
    if (body.length > LIMITS.siteFile) throw new Error(`${e.path} is ${mb(body.length)}, over the ${mb(LIMITS.siteFile)} limit for one file`);
    const key = keyOf(id);
    fs.writeFileSync(path.join(out, 'site', key), body);
    files.push({ path: id, key, type, size: body.length });
  }
  const budget = LIMITS.live - files.reduce((n, f) => n + f.size, 0);
  for (const f of dir ? await unseenFiles(context, dir, listed, rebuild, seen, budget) : []) {
    const body = withoutOrigin(f.body, f.type, origin);
    const key = keyOf(f.path);
    fs.writeFileSync(path.join(out, 'site', key), body);
    files.push({ path: f.path, key, type: f.type, size: body.length });
  }
  return { entry, ...(pages ? { pages } : {}), files };
}


// The site's own name and icon, read from the original's <head> (the rebuild's when the original can't be reached),
// so the gallery can show "Kaviyan" with its mark instead of a bare domain. The icon is drawn once to a 128px PNG.
const READ_HEAD = () => {
  const meta = (sel) => ((document.querySelector(sel) || {}).content || '').trim();
  const icons = [...document.querySelectorAll('link[rel~="icon"], link[rel~="apple-touch-icon"], link[rel~="apple-touch-icon-precomposed"]')]
    .map((l) => ({ href: l.href, apple: /apple/.test(l.rel), sizes: (l.getAttribute('sizes') || '').toLowerCase(), type: l.type || '' }));
  return {
    name: meta('meta[property="og:site_name"]') || meta('meta[name="application-name"]') || meta('meta[name="apple-mobile-web-app-title"]'),
    title: document.title || '',
    description: meta('meta[property="og:description"]') || meta('meta[name="description"]'),
    icons,
    fallback: new URL('/favicon.ico', location.href).href,
  };
};

const iconScore = (i) => {
  if (/svg/.test(i.type) || /\.svg(\?|$)/.test(i.href) || i.sizes === 'any') return 512;
  const sides = (i.sizes.match(/\d+/g) || []).map(Number);
  return sides.length ? Math.max(...sides) : i.apple ? 180 : 32;
};

// A site's name and its one-line pitch, from its own <title>, og:site_name and description: "Mobbin — UI & UX design inspiration for mobile & web apps".
function namesOf({ name: given = '', title = '', description = '' }, domain) {
  const clean = (v) => String(v || '').replace(/\s+/g, ' ').trim();
  const flat = (v) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
  const host = flat(domain);
  const parts = clean(title).split(/\s+[|\-–—·•]\s+|:\s+/).map(clean).filter(Boolean);
  let name = clean(given).length <= 40 ? clean(given) : '';
  const isName = (p) => (name && flat(p) === flat(name)) || (p.split(' ').length <= 3 && flat(p).length >= 3 && host.includes(flat(p)));
  if (!name) name = parts.find(isName) || (parts.length > 1 && parts[0].length <= 30 ? parts[0] : '');
  const rest = parts.length > 1 || (parts.length === 1 && isName(parts[0])) ? parts.filter((p) => !isName(p) && flat(p) !== flat(name)) : [];
  let tagline = rest.sort((a, b) => b.length - a.length)[0] || '';
  if (!tagline) {
    const first = clean(description).split(/(?<=[.!?])\s/)[0] || '';
    if (first.length <= 90) tagline = first.replace(/[.!]$/, '');
  }
  return { name: name.slice(0, 60) || null, tagline: tagline.length <= 100 ? tagline || null : null };
}

async function drawIcon(context, candidates) {
  const page = await context.newPage();
  try {
    for (const href of candidates) {
      if (!/^https?:/.test(href)) continue;
      await page.setContent('<html><body style="margin:0;background:transparent"><img id="i" style="display:block;width:128px;height:128px;object-fit:contain"></body></html>');
      const ok = await page.evaluate(async (src) => {
        const img = document.getElementById('i');
        img.src = src;
        try {
          await Promise.race([img.decode(), new Promise((_, no) => setTimeout(no, 8000))]);
        } catch {
          return false;
        }
        return img.naturalWidth >= 16;
      }, href);
      if (ok) return await page.locator('#i').screenshot({ omitBackground: true, type: 'png' });
    }
    return null;
  } finally {
    await page.close();
  }
}

async function brandOf(context, original, own, out) {
  const domain = new URL(original || 'http://x/').hostname.replace(/^www\./, '');
  let theirs = null;
  if (original) {
    const page = await context.newPage();
    try {
      await page.goto(original, { waitUntil: 'domcontentloaded', timeout: 20000 });
      theirs = await page.evaluate(READ_HEAD);
    } catch {
      theirs = null;
    } finally {
      await page.close();
    }
  }
  const heads = [theirs, own].filter(Boolean);
  // The rebuild's own title is often the agent's ("... rebuild for study"), so it only names the site, never pitches it.
  const told = heads.map((h) => namesOf(h === own && /rebuild|clone|copy|test/i.test(h.title) ? { ...h, title: '' } : h, domain));
  const name = told.map((t) => t.name).find(Boolean) || null;
  const tagline = told.map((t) => t.tagline).find(Boolean) || null;
  const candidates = heads.flatMap((h) => [...h.icons].sort((a, b) => iconScore(b) - iconScore(a)).map((i) => i.href).concat(h.fallback));
  let logo = null;
  try {
    const png = await drawIcon(context, [...new Set(candidates)]);
    if (png && png.length <= LIMITS.logo) {
      fs.writeFileSync(path.join(out, 'logo.png'), png);
      logo = 'logo.png';
    }
  } catch {
    logo = null;
  }
  return { name, tagline, logo };
}

const PACKED = /^(manifest\.json|code\.tar\.gz(\.list|\.tar)?|code\.json|section-\d+\.(jpg|html)|logo\.png|phone\.jpg|site)$/;

function clearOut(out) {
  if (fs.existsSync(out)) {
    if (fs.readdirSync(out).some((f) => !PACKED.test(f))) throw new Error(`${out} already holds other files: choose another --out`);
    fs.rmSync(out, { recursive: true, force: true });
  }
  fs.mkdirSync(out, { recursive: true });
}

function cleanCategory(value, from) {
  if (value === null || value === undefined || value === '') return null;
  const v = String(value).trim().toLowerCase();
  if (!CATEGORIES.includes(v)) throw new Error(`${from} "${value}" is not a category: use one of ${CATEGORIES.join(', ')}`);
  return v;
}

// The rebuild's first screen on a phone (390x844), for the gallery's pictures of a site at more than one width.
// A rebuild that will not load on a phone is shared without it.
async function shootPhone(browser, rebuild, out, settleMs) {
  const vp = parseViewport('phone');
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  try {
    const page = await context.newPage();
    await page.goto(rebuild, { waitUntil: 'load', timeout: 60000 });
    // past a loading screen: the network goes quiet, then the first screen settles
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(Math.max(settleMs, 3000));
    await page.screenshot({ path: path.join(out, 'phone.jpg'), type: 'jpeg', quality: 82 });
    return fs.statSync(path.join(out, 'phone.jpg')).size <= 5 * 2 ** 20;
  } catch (err) {
    process.stderr.write(`Could not take the phone picture (${err.message.split('\n')[0]}); sharing without it.\n`);
    return false;
  } finally {
    await context.close();
  }
}

async function buildPack({ dir, original, rebuild, out, viewport = 'desktop', sectionSelector = null, settleMs = 1000, version = null, category = null, lookup = true, shrink = true, pages = false }) {
  const parsed = new URL(original);
  let chosen = cleanCategory(category, '--category');
  if (!/^https?:$/.test(parsed.protocol)) throw new Error(`--url takes the original's http(s) address, not "${original}"`);
  if (!/^https?:$/.test(new URL(rebuild).protocol)) throw new Error(`--rebuild takes the address the rebuild runs at, such as http://localhost:5173, not "${rebuild}"`);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`${dir} is not a folder`);
  const vp = parseViewport(viewport);
  clearOut(out);
  const listed = codeFiles(dir);
  const notice = noticeText(parsed.href);
  const code = packCode(dir, listed, path.join(out, 'code.tar.gz'), notice);
  const index = sourceIndex(dir, listed);
  fs.writeFileSync(path.join(out, 'code.json'), JSON.stringify({ files: [{ path: NOTICE_FILE, size: Buffer.byteLength(notice), text: notice }, ...index.files] }));
  const browser = await launch();
  let sections, title, site, brand, phone = false;
  try {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
    const page = await context.newPage();
    site = await snapshot(context, page, rebuild, out, { dir, listed, pages });
    title = (await page.title()).slice(0, 120);
    const own = await page.evaluate(READ_HEAD);
    const marked = await page.evaluate(() => (document.querySelector('[data-roto-category]') || { getAttribute: () => null }).getAttribute('data-roto-category'));
    if (!chosen && marked) {
      try {
        chosen = cleanCategory(marked, 'data-roto-category');
      } catch (e) {
        process.stderr.write(`${e.message}; the gallery will guess it.\n`);
      }
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    sections = await sectionsOf(page, sectionSelector);
    if (!sections.length) {
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      sections = [{ name: 'page', y: 0, h }];
    }
    await shootSections(page, sections, vp, out, settleMs, (i, s) => cutCode(page, i, s, out, parsed.href));
    brand = await brandOf(context, lookup ? parsed.href : null, own, out);
    await context.close();
    phone = await shootPhone(browser, rebuild, out, settleMs);
    if (shrink) {
      // The live copy is whole without this, so a failure here only leaves it heavier.
      const cut = await shrinkMedia(browser, rebuild, out, site.files).catch((e) => ({ error: String(e.message || e).split('\n')[0] }));
      if (cut.error) process.stderr.write(`Could not size the live copy's pictures and videos (${cut.error}): they are shared as they are.\n`);
      else if (cut.files) process.stderr.write(`In the live copy, ${cut.files} pictures and videos larger than the page shows them are cut to size: ${mb(cut.saved)} less to load. The code keeps the originals.\n`);
      if (cut.noFfmpeg) process.stderr.write(`${cut.noFfmpeg} videos may be larger than the page shows them; with ffmpeg installed they are cut to size too.\n`);
    }
  } finally {
    await browser.close();
  }
  const manifest = {
    format: 2,
    original: parsed.href,
    title,
    ...(brand.name ? { name: brand.name } : {}),
    ...(brand.tagline ? { tagline: brand.tagline } : {}),
    ...(brand.logo ? { logo: brand.logo } : {}),
    ...(phone ? { phone: 'phone.jpg' } : {}),
    viewport: `${vp.width}x${vp.height}`,
    cli: version,
    code: { file: 'code.tar.gz', files: code.files, bytes: code.bytes },
    ...(chosen ? { category: chosen } : {}),
    terms: TERMS,
    source: 'code.json',
    sections: sections.map((s, i) => ({ name: s.name, y: s.y, h: s.h, shot: `section-${i}.jpg`, ...(s.code ? { code: s.code } : {}), ...(s.kind ? { kind: s.kind } : {}), ...(s.guess ? { guess: s.guess } : {}) })),
    site,
  };
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

function packFiles(out, manifest) {
  const named = ['code.tar.gz', manifest.source, ...manifest.sections.map((s) => s.shot), ...manifest.sections.filter((s) => s.code).map((s) => s.code), ...(manifest.logo ? [manifest.logo] : []), ...(manifest.phone ? [manifest.phone] : [])].map((name) => ({ name, size: fs.statSync(path.join(out, name)).size }));
  return [...named, ...manifest.site.files.map((f) => ({ name: `site/${f.key}`, size: f.size }))];
}

const TYPES = { '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.gz': 'application/gzip' };

async function upload(out, { endpoint = process.env.ROTO_GALLERY_URL || GALLERY, fetchImpl = fetch, parallel = 6, tries = 4, waitMs = 1000 } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
  const files = packFiles(out, manifest);
  const types = new Map(manifest.site.files.map((f) => [`site/${f.key}`, f.type]));
  const reach = async (url, init) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await fetchImpl(url, init);
      } catch (err) {
        if (attempt >= tries) throw err;
        await new Promise((r) => setTimeout(r, waitMs * attempt));
      }
    }
  };
  const call = async (url, init) => {
    const res = await reach(url, init);
    const body = await res.text();
    if (!res.ok) throw new Error(`the gallery refused ${init.method} ${new URL(url).pathname}: ${res.status} ${body.slice(0, 300)}`);
    return body ? JSON.parse(body) : {};
  };
  const base = endpoint.replace(/\/$/, '');
  const made = await call(`${base}/api/shares`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ manifest, files }) });
  const auth = { authorization: `Bearer ${made.token}` };
  const put = (f) => {
    const type = types.get(f.name) || TYPES[path.extname(f.name)] || 'application/octet-stream';
    return call(`${base}/api/shares/${made.id}/files/${f.name}`, { method: 'PUT', headers: { ...auth, 'content-type': type }, body: fs.readFileSync(path.join(out, f.name)) });
  };
  const [code, ...rest] = files;
  await put(code);
  const send = async () => {
    for (let f = rest.shift(); f; f = rest.shift()) await put(f);
  };
  await Promise.all(Array.from({ length: Math.min(parallel, rest.length) }, send));
  await call(`${base}/api/shares/${made.id}/finish`, { method: 'POST', headers: auth });
  return { id: made.id, url: `${base}/s/${made.id}` };
}

function describe(out, manifest) {
  const files = packFiles(out, manifest);
  const total = files.reduce((n, f) => n + f.size, 0);
  return [
    `Pack in ${out} (${mb(total)}):`,
    manifest.site.pages ? `  the site as it runs: ${manifest.site.pages.length} pages, ${manifest.site.files.length} files, so the gallery can show it live` : `  the page as it runs (${manifest.site.files.length} files), so the gallery can show it live`,
    `  ${manifest.sections.length} sections, each with a screenshot${manifest.sections.some((s) => s.code) ? ` and ${manifest.sections.every((s) => s.code) ? '' : 'some with '}its own code` : ''}${manifest.category ? `, filed under ${manifest.category}` : ''}`,
    `  the code: ${manifest.code.files} files, ${mb(manifest.code.bytes)} (.env files, keys and node_modules are left out)`,
    `  the original's address: ${manifest.original}${manifest.name ? `, shown as ${manifest.name}` : ''}${manifest.logo ? ' with its icon' : ''}`,
    `It goes public only after review, and a site's owner can have it taken down. Terms: ${TERMS}`,
  ].join('\n');
}

module.exports = { shootSections, cutSection, namesOf, CATEGORIES, buildPack, upload, describe, sectionsOf, codeFiles, packCode, packFiles, sourceIndex, isSecret, keyOf, GALLERY, TERMS, NOTICE_FILE, LIMITS };
