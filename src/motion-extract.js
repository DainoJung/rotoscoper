/**
 * motion-extract.js
 * Read motion settings from a published page using only its URL: no editor,
 * no browser. Fetches the HTML, its stylesheets and scripts, works out what
 * the site was built with, and prints a markdown audit of every motion value
 * it can find.
 *
 *   Framer   appear effects (initial/animate/transition per breakpoint) from the
 *            HTML, and hover variants, transitions, scroll/loop effect props
 *            from the site bundles
 *   CSS      @keyframes, transition/animation declarations, :hover rules,
 *            @property, scroll-driven timelines
 *   GSAP     gsap.to/from/fromTo/set/timeline calls and ScrollTrigger configs
 *   Webflow  interactions (IX2) event and action counts
 *   Any JS   Framer Motion springs, WAAPI .animate() calls, rAF/lerp/observer hints
 *
 * CLI: roto extract https://example.com/ [--max-scripts 80] > spec/home-motion.md
 */
const LIB_FILE = /(gsap|ScrollTrigger|SplitText|three|jquery|lenis|lottie|swiper|react-dom|framer-motion)[^/]*\.js(\?|$)/i;
const THIRD_PARTY = /(googletagmanager|google-analytics|googleapis\.com\/ajax|facebook\.net|hotjar|intercom|segment\.com|posthog|sentry|clarity\.ms|hubspot|cookiebot|recaptcha)/i;

function grabBalanced(text, start) {
  const open = text[start], close = { '{': '}', '[': ']', '(': ')' }[open];
  if (!close) return null;
  let depth = 0, quote = null;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    // An escape outside a string too: Tailwind's class names hold quotes, as in .before\:content-\[\'\'\].
    if (ch === '\\') { i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === open) depth++;
    else if (ch === close && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
}

function clip(s, n = 300) {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n)}…` : one;
}

function cell(s) {
  return String(s).replace(/\|/g, '\\|');
}

function detect(html, scriptUrls) {
  const all = `${html}\n${scriptUrls.join('\n')}`;
  const found = [];
  if (/framer\/appear|framerusercontent\.com|data-framer-/.test(all)) found.push('Framer');
  if (/data-wf-page|data-wf-site|website-files\.com/.test(all)) found.push('Webflow');
  if (/_next\/static|__NEXT_DATA__/.test(all)) found.push('Next.js');
  if (/\/_nuxt\/|__NUXT__/.test(all)) found.push('Nuxt');
  if (/\/_astro\//.test(all)) found.push('Astro');
  if (/\bgsap\b/i.test(all)) found.push('GSAP');
  if (/lenis/i.test(all)) found.push('Lenis');
  if (/three(\.module)?(\.min)?\.js|\bTHREE\./.test(all)) found.push('three.js');
  if (!found.length) found.push('hand-written HTML/CSS/JS');
  return found;
}

function scriptTags(html) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1], src = attrs.match(/\bsrc=["']([^"']+)["']/i), type = attrs.match(/\btype=["']([^"']+)["']/i);
    out.push({ src: src ? src[1] : null, type: type ? type[1] : null, id: (attrs.match(/\bid=["']([^"']+)["']/i) || [])[1], body: m[2] });
  }
  for (const l of html.matchAll(/<link\b[^>]*rel=["']modulepreload["'][^>]*>/gi)) {
    const href = l[0].match(/\bhref=["']([^"']+)["']/i);
    if (href) out.push({ src: href[1], type: 'module', body: '' });
  }
  return out;
}

function styleSources(html) {
  const links = [...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi)]
    .map((l) => (l[0].match(/\bhref=["']([^"']+)["']/i) || [])[1]).filter(Boolean);
  const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  return { links, inline };
}

function extractFramerAppear(html) {
  const tags = scriptTags(html).filter((s) => s.type === 'framer/appear');
  const byId = Object.fromEntries(tags.map((t) => [t.id, t.body]));
  let content = {}, breakpoints = [];
  try { content = JSON.parse(byId.__framer__appearAnimationsContent || '{}'); } catch (_) { /* malformed */ }
  try { breakpoints = JSON.parse(byId.__framer__breakpoints || '[]'); } catch (_) { /* malformed */ }
  const media = Object.fromEntries(breakpoints.map((b) => [b.hash, b.mediaQuery]));
  const rows = [];
  const changedProps = (from = {}, to = {}) => Object.keys({ ...from, ...to })
    .filter((k) => k !== 'transition' && JSON.stringify(from[k]) !== JSON.stringify(to[k]))
    .map((k) => `${k} ${JSON.stringify(from[k])}→${JSON.stringify(to[k])}`).join(', ');
  for (const [id, entry] of Object.entries(content)) {
    const variants = entry && entry.initial ? { default: entry } : entry;
    for (const [hash, v] of Object.entries(variants || {})) {
      if (!v || !v.animate) continue;
      rows.push({ id, breakpoint: hash === 'default' ? 'default' : (media[hash] || hash), change: changedProps(v.initial, v.animate), transition: JSON.stringify(v.animate.transition || {}) });
    }
  }
  return rows;
}

const FRAMER_PROPS = /__framer__(transformTargets|transformTrigger|scrollDirection|threshold|animateOnce|spring|loopEffectEnabled|loopTransition|loopRepeatType|loopRepeatDelay|loop|enter|exit|animate|targets|parallaxTransformEnabled|speed|presenceInitial|presenceAnimate|styleTransformEffectEnabled|styleAppearEffectEnabled|variantAppearEffectEnabled|obscuredVariantId|visibleVariantId)\s*:/g;

const STYLE_KEY = /\b(opacity|backgroundColor|color|scale|rotate[XYZ]?|x|y|z|skew[XY]?|borderRadius|border\w*|boxShadow|filter|width|height|--[\w-]+)["'`]?\s*:/;
const HAS_LITERAL = /[\d"'`]|!0|!1|true|false/;

function extractFramerBundle(js) {
  const out = { transitions: new Map(), hover: [], effects: [] };
  for (const m of js.matchAll(/\{[^{}]*\btype\s*:\s*["'`](spring|tween|inertia)["'`][^{}]*\}/g)) {
    const t = m[0];
    if (/duration|bounce|stiffness|damping|ease|delay|mass/.test(t)) out.transitions.set(t, (out.transitions.get(t) || 0) + 1);
  }
  for (const m of js.matchAll(/["'`]?([A-Za-z0-9_]+-(hover|pressed|focus))["'`]?\s*:\s*\{/g)) {
    const obj = grabBalanced(js, m.index + m[0].length - 1);
    if (obj && STYLE_KEY.test(obj) && !/\b(children|className)\s*:/.test(obj)) out.hover.push({ variant: m[1], value: clip(obj, 200) });
  }
  const seen = new Set();
  for (const m of js.matchAll(FRAMER_PROPS)) {
    const start = m.index + m[0].length;
    const head = js.slice(start, start + 4000), rest = head.trimStart(), skip = head.length - rest.length;
    const value = '{[('.includes(rest[0]) ? grabBalanced(js, start + skip) : (rest.match(/^[^,}\n]+/) || [''])[0];
    const key = `${m[1]}=${value}`;
    if (!value || !HAS_LITERAL.test(value) || seen.has(key)) continue;
    seen.add(key);
    out.effects.push({ prop: m[1], value: clip(value || '', 220) });
  }
  return out;
}

function cssRules(css) {
  const rules = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const walk = (s, context) => {
    let i = 0;
    while (i < s.length) {
      const open = s.indexOf('{', i);
      if (open < 0) break;
      const prelude = s.slice(i, open).split(';').pop().trim();
      const block = grabBalanced(s, open);
      if (!block) { rules.cutShort = true; break; }
      const inner = block.slice(1, -1);
      if (/^@(media|supports|layer|container|document)/.test(prelude)) walk(inner, prelude);
      else rules.push({ prelude: prelude.replace(/^[}\s]+/, ''), body: inner.trim(), context });
      i = open + block.length;
    }
  };
  walk(text, null);
  return rules;
}

// Takes one stylesheet or a list. Each is read on its own, so one that cannot be read to its end loses nothing of the others.
function extractCss(css) {
  const out = { keyframes: [], transitions: [], animations: [], hovers: [], properties: [], timelines: [] };
  for (const r of [].concat(css).flatMap((sheet) => cssRules(sheet))) {
    const where = r.context ? `${r.prelude} (${r.context})` : r.prelude;
    if (/^@(-webkit-)?keyframes/.test(r.prelude)) { out.keyframes.push({ name: r.prelude.replace(/^@(-webkit-)?keyframes\s*/, ''), body: clip(r.body, 400) }); continue; }
    if (/^@property/.test(r.prelude)) { out.properties.push({ name: r.prelude.replace('@property', '').trim(), body: clip(r.body, 160) }); continue; }
    const decls = r.body.split(';').map((d) => d.trim()).filter(Boolean);
    for (const d of decls) {
      if (/^transition\s*:/.test(d) || /^transition-(duration|delay|timing-function)\s*:/.test(d)) out.transitions.push({ selector: where, value: clip(d, 220) });
      if (/^animation\s*:/.test(d) || /^animation-(name|duration|delay|timing-function)\s*:/.test(d)) out.animations.push({ selector: where, value: clip(d, 220) });
      if (/^(animation-timeline|scroll-timeline|view-timeline|animation-range)\s*:/.test(d)) out.timelines.push({ selector: where, value: clip(d, 220) });
    }
    if (/:hover/.test(r.prelude)) out.hovers.push({ selector: where, body: clip(r.body, 260) });
  }
  // The same rule in two stylesheets is one rule.
  for (const k of Object.keys(out)) { const seen = new Set(); out[k] = out[k].filter((v) => { const s = JSON.stringify(v); return !seen.has(s) && seen.add(s); }); }
  return out;
}

function callsAfter(js, pattern, max = 60, fits = null) {
  const out = [];
  for (const m of js.matchAll(pattern)) {
    const at = m.index + m[0].length - 1;
    const body = grabBalanced(js, at);
    if (body && (!fits || fits(body))) out.push(clip(m[0].slice(0, -1) + body, 360));
    if (out.length >= max) break;
  }
  return out;
}

function extractGsap(js) {
  return {
    tweens: [...new Set([...callsAfter(js, /\bgsap\.(to|from|fromTo|set|timeline)\s*\(/g),
      // A bundler renames gsap (`_.to(`, `(0,e.default).from(`), and a timeline goes by any name: known by what is passed.
      ...callsAfter(js, /(?<!\bgsap)\.(to|from|fromTo|timeline)\s*\(/g, 120, (body) => /\b(scrollTrigger|stagger|autoAlpha|yPercent|xPercent)\s*:|\bduration\s*:[^]*\bease\s*:|\bease\s*:[^]*\bduration\s*:/.test(body))])],
    scrollTriggers: [...callsAfter(js, /\bScrollTrigger\.create\s*\(/g), ...callsAfter(js, /\bscrollTrigger\s*:\s*\{/g)],
  };
}

function extractWebflowIx2(js) {
  if (!/"actionTypeId"\s*:/.test(js)) return null;
  const count = (re) => [...js.matchAll(re)].reduce((m, x) => (m[x[1]] = (m[x[1]] || 0) + 1, m), {});
  return { events: count(/"eventTypeId"\s*:\s*"([A-Z_0-9]+)"/g), actions: count(/"actionTypeId"\s*:\s*"([A-Z_0-9]+)"/g), easings: count(/"easing"\s*:\s*"([^"]+)"/g) };
}

function extractGenericJs(js) {
  const springs = new Map();
  for (const m of js.matchAll(/\{[^{}]*\b(stiffness|damping)\s*:[^{}]*\}/g)) springs.set(m[0], (springs.get(m[0]) || 0) + 1);
  return {
    springs: [...springs].map(([v, n]) => ({ value: clip(v, 200), n })),
    waapi: callsAfter(js, /\.animate\s*\(\s*\[/g, 30).concat(callsAfter(js, /\.animate\s*\(\s*\{/g, 30)),
    beziers: [...new Set([...js.matchAll(/cubic-bezier\([^)]*\)/g)].map((m) => m[0]))],
    hints: Object.fromEntries(['requestAnimationFrame', 'IntersectionObserver', 'lerp', 'addEventListener("scroll"', "addEventListener('scroll'", 'matchMedia']
      .map((k) => [k, js.split(k).length - 1]).filter(([, n]) => n > 0)),
  };
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (motion-extract)' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

function table(head, rows) {
  if (!rows.length) return '_none_\n';
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n') + '\n';
}

function report({ url, built, files, framerAppear, framerBundle, css, gsap, ix2, generic }) {
  const md = [`# Motion audit: ${url}`, '', `Built with: **${built.join(', ')}**`, '',
    `Read ${files.html} HTML, ${files.css} stylesheets, ${files.js} scripts (${files.skipped} skipped: libraries, analytics, over the limit).`, '',
    ...(files.unread ? [`${files.unread} of the stylesheets could not be read to the end: what comes after the break is missing below, so check them by hand.`, ''] : [])];
  if (framerAppear.length) md.push('## Framer appear effects', '', table(['layer id', 'breakpoint', 'from → to', 'transition'], framerAppear.map((r) => [r.id, r.breakpoint, r.change, r.transition])));
  if (framerBundle && (framerBundle.transitions.size || framerBundle.hover.length || framerBundle.effects.length)) {
    md.push('## Framer bundle', '', '### Transitions (count)', '', table(['transition', 'uses'], [...framerBundle.transitions].sort((a, b) => b[1] - a[1]).map(([t, n]) => [clip(t, 160), n])));
    md.push('### Hover / press / focus variants', '', table(['variant', 'values'], framerBundle.hover.map((h) => [h.variant, h.value])));
    md.push('### Scroll, appear and loop effect props', '', table(['prop', 'value'], framerBundle.effects.map((e) => [e.prop, e.value])));
  }
  md.push('## CSS', '', '### @keyframes', '', table(['name', 'frames'], css.keyframes.map((k) => [k.name, k.body])));
  md.push('### transition', '', table(['selector', 'declaration'], css.transitions.map((t) => [t.selector, t.value])));
  md.push('### animation', '', table(['selector', 'declaration'], css.animations.map((t) => [t.selector, t.value])));
  md.push('### :hover', '', table(['selector', 'declarations'], css.hovers.map((h) => [h.selector, h.body])));
  if (css.properties.length) md.push('### @property', '', table(['name', 'definition'], css.properties.map((p) => [p.name, p.body])));
  if (css.timelines.length) md.push('### Scroll-driven timelines', '', table(['selector', 'declaration'], css.timelines.map((t) => [t.selector, t.value])));
  if (gsap.tweens.length || gsap.scrollTriggers.length) {
    md.push('## GSAP', '', '### Tweens and timelines', '', ...gsap.tweens.map((t) => `- \`${t}\``), '', '### ScrollTrigger', '', ...gsap.scrollTriggers.map((t) => `- \`${t}\``), '');
  }
  if (ix2) md.push('## Webflow interactions', '', table(['event type', 'count'], Object.entries(ix2.events)), table(['action type', 'count'], Object.entries(ix2.actions)), table(['easing', 'count'], Object.entries(ix2.easings)));
  md.push('## Other JS motion', '', '### Springs', '', table(['spring', 'uses'], generic.springs.map((s) => [s.value, s.n])));
  if (generic.waapi.length) md.push('### element.animate()', '', ...generic.waapi.map((t) => `- \`${t}\``), '');
  if (generic.beziers.length) md.push('### cubic-bezier in JS', '', generic.beziers.map((b) => `\`${b}\``).join(', '), '');
  md.push('### Hints (read these functions by hand)', '', table(['pattern', 'count'], Object.entries(generic.hints)));
  return md.join('\n');
}

async function extract(url, { maxScripts = 80, maxBytes = 6e6, onFile = () => {} } = {}) {
  const html = await fetchText(url);
  const abs = (u) => new URL(u, url).href;
  const tags = scriptTags(html);
  const urls = [...new Set(tags.filter((t) => t.src).map((t) => abs(t.src)))];
  const { links, inline } = styleSources(html);
  let skipped = 0;
  const css = [...inline];
  for (const l of links) {
    if (/fonts\.googleapis|fontshare|use\.typekit/.test(l)) { skipped++; continue; }
    try { css.push(await fetchText(abs(l))); onFile(abs(l), css[css.length - 1]); } catch (_) { skipped++; }
  }
  const js = tags.filter((t) => !t.src && t.type !== 'framer/appear' && t.type !== 'application/ld+json').map((t) => t.body);
  const queue = urls.filter((u) => !THIRD_PARTY.test(u));
  skipped += urls.length - queue.length;
  const seen = new Set(queue), libs = [];
  for (let i = 0; i < queue.length && i < maxScripts; i++) {
    const u = queue[i];
    if (LIB_FILE.test(u)) { libs.push(u); skipped++; continue; }
    let body;
    try { body = await fetchText(u); } catch (_) { skipped++; continue; }
    if (body.length > maxBytes) { skipped++; continue; }
    js.push(body);
    onFile(u, body);
    for (const m of body.matchAll(/(?:import\s*\(?\s*|from\s*)["'](\.{0,2}\/[^"']+\.m?js)["']/g)) {
      const next = new URL(m[1], u).href;
      if (!seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  skipped += Math.max(0, queue.length - maxScripts);
  const allJs = js.join('\n;\n'), unread = css.filter((sheet) => cssRules(sheet).cutShort).length;
  const built = detect(html, [...urls, ...libs]);
  return report({
    url, built,
    files: { html: 1, css: css.length, js: js.length, skipped, unread },
    framerAppear: extractFramerAppear(html),
    framerBundle: built.includes('Framer') ? extractFramerBundle(allJs) : null,
    css: extractCss(css),
    gsap: extractGsap(allJs),
    ix2: extractWebflowIx2(allJs),
    generic: extractGenericJs(allJs),
  });
}

module.exports = { grabBalanced, detect, scriptTags, extractFramerAppear, extractFramerBundle, cssRules, extractCss, extractGsap, extractWebflowIx2, extractGenericJs, extract };
