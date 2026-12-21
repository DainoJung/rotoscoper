export const LIMITS = {
  sections: 30,
  siteFiles: 3000,
  perIpPerDay: 150,
  perDay: 300,
  bytes: { section: 512 * 1024, jpg: 5 * 2 ** 20, logo: 256 * 1024, source: 10 * 2 ** 20, code: 60 * 2 ** 20, site: 25 * 2 ** 20, total: 200 * 2 ** 20 },
};

export class Refused extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const refuse = (message) => {
  throw new Refused(400, message);
};

const int = (v, name, min = 0) => (Number.isInteger(v) && v >= min ? v : refuse(`${name} must be a whole number of at least ${min}`));
const text = (v, name, max) => (typeof v === 'string' && v.length <= max ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : refuse(`${name} must be text of at most ${max} characters`));

export function domainOf(url) {
  return new URL(url).hostname.replace(/^www\./, '');
}

// A site's name and its one-line pitch, from its own <title>, og:site_name and description (rotoscoper's share.js does the same).
export function namesOf({ name: given = '', title = '', description = '' }, domain) {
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

export function cleanManifest(m) {
  if (!m || typeof m !== 'object') refuse('manifest is missing');
  if (m.format !== 2) refuse('manifest format must be 2: update rotoscoper');
  const original = text(m.original, 'original', 2000);
  let url;
  try {
    url = new URL(original);
  } catch {
    refuse('original must be a URL');
  }
  if (!/^https?:$/.test(url.protocol) || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(url.hostname)) refuse("original must be the public site's http(s) address");
  if (!/^\d{3,4}x\d{3,4}$/.test(m.viewport || '')) refuse('viewport must be WIDTHxHEIGHT');
  if (!Array.isArray(m.sections) || !m.sections.length || m.sections.length > LIMITS.sections) refuse(`sections must list 1 to ${LIMITS.sections} sections`);
  const sections = m.sections.map((s, i) => {
    if (!s || s.shot !== `section-${i}.jpg`) refuse(`section ${i} must have the shot section-${i}.jpg`);
    const known = (v) => typeof v === 'string' && Object.hasOwn(KIND_NAMES, v);
    if (s.code !== undefined && s.code !== `section-${i}.html`) refuse(`section ${i}'s code must be section-${i}.html`);
    return {
      name: text(s.name || `section ${i + 1}`, 'section name', 60), y: int(s.y, 'section y'), h: int(s.h, 'section height', 1), shot: s.shot,
      ...(s.code ? { code: s.code } : {}),
      ...(known(s.kind) ? { kind: s.kind } : {}), ...(known(s.guess) ? { guess: s.guess } : {}),
    };
  });
  const code = m.code || {};
  if (code.file !== 'code.tar.gz') refuse('code.file must be code.tar.gz');
  if (m.source !== 'code.json') refuse('source must be code.json');
  const site = m.site || {};
  if (!Array.isArray(site.files) || !site.files.length || site.files.length > LIMITS.siteFiles) refuse(`site.files must list 1 to ${LIMITS.siteFiles} files`);
  const keys = new Set();
  const paths = new Set();
  const files = site.files.map((f) => {
    if (!f || typeof f.path !== 'string' || !f.path.startsWith('/') || f.path.length > 2048) refuse('each site file needs a path starting with /');
    if (!/^[a-f0-9]{32}$/.test(f.key || '') || keys.has(f.key) || paths.has(f.path)) refuse(`site file ${f.path} needs its own 32-character key`);
    keys.add(f.key);
    paths.add(f.path);
    return { path: f.path, key: f.key, type: text(f.type || 'application/octet-stream', 'site file type', 200), size: int(f.size, 'site file size') };
  });
  if (typeof site.entry !== 'string' || !paths.has(site.entry)) refuse('site.entry must be one of the site files');
  return {
    manifest: {
      format: 2,
      original: url.href,
      title: text(m.title || '', 'title', 120),
      ...(typeof m.name === 'string' && text(m.name, 'name', 60) ? { name: text(m.name, 'name', 60) } : {}),
      ...(typeof m.tagline === 'string' && text(m.tagline, 'tagline', 120) ? { tagline: text(m.tagline, 'tagline', 120) } : {}),
      ...(m.logo === 'logo.png' ? { logo: 'logo.png' } : {}),
      ...(m.phone === 'phone.jpg' ? { phone: 'phone.jpg' } : {}),
      viewport: m.viewport,
      cli: m.cli === null || m.cli === undefined ? null : text(m.cli, 'cli', 20),
      code: { file: 'code.tar.gz', files: int(code.files, 'code.files', 1), bytes: int(code.bytes, 'code.bytes') },
      source: 'code.json',
      sections,
      entry: site.entry,
      ...(typeof m.category === 'string' && Object.hasOwn(CATEGORY_NAMES, m.category) ? { category: m.category } : {}),
      ...(typeof m.terms === 'string' && /^https:\/\/[^\s]{1,200}\/terms$/.test(m.terms) ? { terms: m.terms } : {}),
    },
    site: files,
  };
}

export function expectedFiles(manifest, site) {
  return [
    { name: 'code.tar.gz', max: LIMITS.bytes.code },
    { name: 'code.json', max: LIMITS.bytes.source },
    ...manifest.sections.map((s) => ({ name: s.shot, max: LIMITS.bytes.jpg })),
    ...manifest.sections.filter((s) => s.code).map((s) => ({ name: s.code, max: LIMITS.bytes.section })),
    ...(manifest.logo ? [{ name: manifest.logo, max: LIMITS.bytes.logo }] : []),
    ...(manifest.phone ? [{ name: manifest.phone, max: LIMITS.bytes.jpg }] : []),
    ...site.map((f) => ({ name: `site/${f.key}`, max: LIMITS.bytes.site, size: f.size })),
  ];
}

export function cleanFiles(manifest, site, files) {
  if (!Array.isArray(files)) refuse('files must be a list');
  const want = expectedFiles(manifest, site);
  const given = new Map(files.map((f) => [f && f.name, f && f.size]));
  if (given.size !== files.length || given.size !== want.length || want.some((w) => !given.has(w.name))) refuse('files must be exactly the code, the sources, the section shots, the logo and the site files the manifest names');
  const out = want.map((w) => {
    const size = int(given.get(w.name), `${w.name}'s size`, w.name.startsWith('site/') ? 0 : 1);
    if (size > w.max) refuse(`${w.name} is over its ${Math.round(w.max / 2 ** 20)} MB limit`);
    if (w.size !== undefined && size !== w.size) refuse(`${w.name} must be ${w.size} bytes, as the manifest says`);
    return { name: w.name, size };
  });
  if (out.reduce((n, f) => n + f.size, 0) > LIMITS.bytes.total) refuse(`the pack is over ${LIMITS.bytes.total / 2 ** 20} MB`);
  return out;
}

export function contentType(name, site) {
  if (name.startsWith('site/')) return (site.find((f) => `site/${f.key}` === name) || {}).type || 'application/octet-stream';
  if (name.endsWith('.jpg')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.json')) return 'application/json';
  if (name.endsWith('.html')) return 'text/plain; charset=utf-8';
  return 'application/gzip';
}

export async function keyOf(path) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(path));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

export function sandboxLabel(hostname, sandbox) {
  if (!sandbox) return null;
  const host = new URL(sandbox.replace('*', 'x')).hostname.slice(2);
  if (!hostname.endsWith(`.${host}`)) return null;
  const m = /^(?:p-([a-z0-9]{12})-([a-f0-9]{16})|([a-z0-9]{12}))$/.exec(hostname.slice(0, -host.length - 1));
  if (!m) return null;
  return m[3] ? { id: m[3], sig: null } : { id: m[1], sig: m[2] };
}

export function underSandbox(hostname, sandbox) {
  if (!sandbox) return false;
  const host = new URL(sandbox.replace('*', 'x')).hostname.slice(2);
  return hostname === host || hostname.endsWith(`.${host}`);
}

export function sandboxUrl(sandbox, label, path = '/') {
  return sandbox.replace('*', label) + path;
}

export const KINDS = [
  ['hero', 'Hero', /\bhero\b|banner|intro|^header$|^home/],
  ['footer', 'Footer', /footer/],
  ['faq', 'FAQ', /\bfaqs?\b|question/],
  ['pricing', 'Pricing', /pric|\bplans?\b|subscri/],
  ['testimonials', 'Testimonials', /testimonial|review|stories|quote|what .* say|love/],
  ['logos', 'Logos', /logo|client|partner|trusted|brands/],
  ['stats', 'Stats', /number|\bstats?\b|statistic|metric|counter/],
  ['team', 'Team', /team|people|founder|about/],
  ['blog', 'Blog', /blog|news|article|insight|journal|posts?\b/],
  ['contact', 'Contact', /contact|get in touch|newsletter|subscribe|reach us/],
  ['process', 'Process', /process|steps?\b|how it works|timeline|workflow/],
  ['work', 'Work', /gallery|project|work|portfolio|case stud|showcase/],
  ['cta', 'Call to action', /\bcta\b|get started|call to action|sign ?up|join|try it|start now/],
  ['features', 'Features', /feature|service|benefit|capabilit|\bwhy\b|platform|product|solution|modes?\b/],
  ['other', 'Other', null],
];

export const KIND_NAMES = Object.fromEntries(KINDS.map(([kind, name]) => [kind, name]));

export function kindOf(name, i, guess = null) {
  const words = String(name || '').toLowerCase();
  const hit = KINDS.find(([, , test]) => test && test.test(words));
  if (hit) return hit[0];
  if (guess && Object.hasOwn(KIND_NAMES, guess)) return guess;
  return i === 0 ? 'hero' : 'other';
}

export const kindFor = (section, i) => (section.kind && Object.hasOwn(KIND_NAMES, section.kind) ? section.kind : kindOf(section.name, i, section.guess));

export const FREE_SECTIONS = 3;

export const VIEWS = ['sites', 'sections'];

export const SORTS = {
  sites: [['latest', 'Latest'], ['saved', 'Most saved']],
  sections: [['latest', 'Latest'], ['saved', 'Most saved']],
};

// What the original site is. The agent that rebuilt it names one when it shares (roto share --category, or data-roto-category on the page);
// otherwise it is guessed from the site's title, address and section names, and the reviewer can change it.
export const CATEGORIES = [
  ['ai', 'AI', /\bai\b|artificial intelligence|\bagents?\b|\bllms?\b|\bgpt|machine learning/],
  ['devtools', 'Developer tools', /developer|\bapis?\b|\bsdk\b|devops|deploy|open[ -]source|database|\bcli\b|infrastructure/],
  ['crypto', 'Crypto', /crypto|web3|blockchain|\bnfts?\b|defi|\bwallet/],
  ['finance', 'Finance', /financ|\bbank|payment|invoice|accounting|fintech|invest|insurance|\bpay\b|money/],
  ['commerce', 'E-commerce', /\bshop|\bstore\b|e-?commerce|\bcart\b|fashion|apparel|jewel|furniture/],
  ['health', 'Health', /health|medical|clinic|fitness|wellness|therapy|dental|\bcare\b/],
  ['education', 'Education', /educat|course|learn|school|universit|academy|tutor/],
  ['media', 'Media', /\bmedia\b|\bnews|magazine|podcast|music|\bfilm|video|stream|game/],
  ['travel', 'Travel', /travel|hotel|flight|\btrips?\b|\btours?\b|vacation|resort/],
  ['food', 'Food & drink', /\bfood|restaurant|coffee|\bcafe|recipe|\bdrinks?\b|bakery|wine|brew/],
  ['realestate', 'Real estate', /real estate|propert|\bhomes?\b|apartment|architect|interior/],
  ['nonprofit', 'Nonprofit', /non-?profit|charity|foundation|donat|volunteer/],
  ['events', 'Events', /\bevents?\b|conference|summit|festival|meetup|wedding/],
  ['agency', 'Agency & studio', /agency|studio|creative|branding/],
  ['portfolio', 'Portfolio', /portfolio|designer|photograph|resume|\bcv\b|personal site/],
  ['saas', 'SaaS', /saas|platform|software|startup|workflow|productivity|dashboard|\bcrm\b|analytics|\bapp\b|template/],
  ['other', 'Other', null],
];

export const CATEGORY_NAMES = Object.fromEntries(CATEGORIES.map(([k, name]) => [k, name]));

export function categoryFor(manifest, domain = '') {
  if (manifest.category && Object.hasOwn(CATEGORY_NAMES, manifest.category)) return manifest.category;
  const words = [manifest.title, domain, ...(manifest.sections || []).map((s) => s.name)].join(' ').toLowerCase().replace(/[._-]+/g, ' ');
  const hit = CATEGORIES.find(([, , test]) => test && test.test(words));
  return hit ? hit[0] : 'other';
}

export function discoverQuery(params) {
  const view = VIEWS.includes(params.get('view')) ? params.get('view') : 'sites';
  const kind = Object.hasOwn(KIND_NAMES, params.get('type') || '') ? params.get('type') : '';
  const cat = Object.hasOwn(CATEGORY_NAMES, params.get('cat') || '') ? params.get('cat') : '';
  const sort = SORTS[view].some(([k]) => k === params.get('sort')) ? params.get('sort') : 'latest';
  const q = String(params.get('q') || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80);
  const page = Math.max(1, Math.min(1000, parseInt(params.get('page') || '1', 10) || 1));
  return { view, kind, cat, sort, q, page };
}

export function discoverHref({ view = 'sites', kind = '', cat = '', sort = 'latest', q = '', page = 1 } = {}) {
  const p = new URLSearchParams();
  if (view !== 'sites') p.set('view', view);
  if (cat) p.set('cat', cat);
  if (kind) p.set('type', kind);
  if (q) p.set('q', q);
  if (sort !== 'latest') p.set('sort', sort);
  if (page > 1) p.set('page', String(page));
  const s = p.toString();
  return `/discover${s ? `?${s}` : ''}`;
}

export const categoriesMatching = (q) => {
  const w = String(q || '').toLowerCase();
  return w.length > 1 ? CATEGORIES.filter(([k, name]) => k !== 'other' && (k.includes(w) || name.toLowerCase().includes(w))).map(([k]) => k) : [];
};

export const kindsMatching = (q) => {
  const w = String(q || '').toLowerCase();
  return w.length > 1 ? KINDS.filter(([k, name]) => k.includes(w) || name.toLowerCase().includes(w)).map(([k]) => k) : [];
};

export function safeNext(next) {
  return typeof next === 'string' && /^\/(?!\/)[A-Za-z0-9/_.#?=&%+~-]*$/.test(next) && !next.includes('\\') ? next : '/';
}

export async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const randomHex = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

export const cookieOf = (req, name) => (req.headers.get('cookie') || '').split(/;\s*/).map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]).find(([k]) => k === name)?.[1] || '';

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function sameText(a, b) {
  const x = new TextEncoder().encode(String(a));
  const y = new TextEncoder().encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!m || (m[1] === '' && m[2] === '') || size === 0) return null;
  let start, end;
  if (m[1] === '') {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start > end || start >= size) return { unsatisfiable: true };
  return { offset: start, end, length: end - start + 1 };
}
