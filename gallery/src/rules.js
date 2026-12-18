export const LIMITS = {
  sections: 30,
  perIpPerDay: 10,
  perDay: 300,
  bytes: { jpg: 5 * 2 ** 20, clip: 15 * 2 ** 20, site: 40 * 2 ** 20, code: 60 * 2 ** 20, total: 150 * 2 ** 20 },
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

export function cleanManifest(m) {
  if (!m || typeof m !== 'object') refuse('manifest is missing');
  if (m.format !== 1) refuse('manifest format must be 1: update rotoscoper');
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
  const video = m.video === null || m.video === undefined ? null : m.video === 'site.mp4' ? 'site.mp4' : refuse('video must be site.mp4');
  const sections = m.sections.map((s, i) => {
    if (!s || s.shot !== `section-${i}.jpg`) refuse(`section ${i} must have the shot section-${i}.jpg`);
    const clip = s.clip === null || s.clip === undefined ? null : s.clip === `section-${i}.mp4` ? s.clip : refuse(`section ${i}'s clip must be section-${i}.mp4`);
    return { name: text(s.name || `section ${i + 1}`, 'section name', 60), y: int(s.y, 'section y'), h: int(s.h, 'section height', 1), shot: s.shot, clip };
  });
  const code = m.code || {};
  if (code.file !== 'code.tar.gz') refuse('code.file must be code.tar.gz');
  return {
    format: 1,
    original: url.href,
    title: text(m.title || '', 'title', 120),
    viewport: m.viewport,
    cli: m.cli === null || m.cli === undefined ? null : text(m.cli, 'cli', 20),
    video,
    code: { file: 'code.tar.gz', files: int(code.files, 'code.files', 1), bytes: int(code.bytes, 'code.bytes') },
    sections,
  };
}

export function expectedFiles(manifest) {
  return ['code.tar.gz', ...(manifest.video ? [manifest.video] : []), ...manifest.sections.flatMap((s) => [s.shot, s.clip].filter(Boolean))];
}

export function limitOf(name) {
  if (name === 'code.tar.gz') return LIMITS.bytes.code;
  if (name === 'site.mp4') return LIMITS.bytes.site;
  return name.endsWith('.jpg') ? LIMITS.bytes.jpg : LIMITS.bytes.clip;
}

export function cleanFiles(manifest, files) {
  if (!Array.isArray(files)) refuse('files must be a list');
  const want = expectedFiles(manifest);
  const given = new Map(files.map((f) => [f && f.name, f && f.size]));
  if (given.size !== files.length || given.size !== want.length || want.some((n) => !given.has(n))) refuse(`files must be exactly: ${want.join(', ')}`);
  const out = want.map((name) => {
    const size = int(given.get(name), `${name}'s size`, 1);
    if (size > limitOf(name)) refuse(`${name} is over its ${Math.round(limitOf(name) / 2 ** 20)} MB limit`);
    return { name, size };
  });
  if (out.reduce((n, f) => n + f.size, 0) > LIMITS.bytes.total) refuse(`the pack is over ${LIMITS.bytes.total / 2 ** 20} MB`);
  return out;
}

export function contentType(name) {
  if (name.endsWith('.jpg')) return 'image/jpeg';
  if (name.endsWith('.mp4')) return 'video/mp4';
  return 'application/gzip';
}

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
