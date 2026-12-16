/**
 * img-gen.js
 * Replace every image of the original with a generated one of the same size,
 * crop and role. The original's pixels are never reused or fed to the model.
 *
 *   plan    inventory.json → manifest.json: one entry per image with its
 *           target size, crop and role, and an empty prompt to fill in
 *           (prompts/img-gen.md says how). A pre-blurred or mobile copy of
 *           another image becomes a derived entry: made from the generated
 *           image with ffmpeg, never generated on its own.
 *   gen     generate every entry that has a prompt and no output yet, fit it
 *           to the exact target size, then make the derived entries
 *   derive  only remake the derived entries (after replacing a base image by hand)
 *
 * Node 18+ and ffmpeg on PATH:
 *   node scripts/img-gen.js plan inventory.json --out spec/img/manifest.json --dir public/img
 *   node scripts/img-gen.js gen spec/img/manifest.json [--only hero-bg,card-1] [--force]
 *   node scripts/img-gen.js derive spec/img/manifest.json
 *
 * The generator is a command template; each {placeholder} fills one argument:
 *   default      image-use {prompt} -o {raw} --size {gensize} --quiet
 *   override     IMG_GEN_CMD="python3.12 /path/to/image-use {prompt} -o {raw} --size {gensize} --quiet --backend codex"
 *                or --cmd "<template>"
 * Placeholders: {prompt} {raw} {gensize} {width} {height} {id}
 */
const path = require('path');

const DEFAULT_CMD = 'image-use {prompt} -o {raw} --size {gensize} --quiet';

function slug(s) {
  return s.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'image';
}

function genSize([w, h]) {
  const r = w / h;
  if (r > 1.2) return '1536x1024';
  if (r < 0.83) return '1024x1536';
  return '1024x1024';
}

function parsePosition(pos) {
  const words = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
  const parts = String(pos || '').trim().split(/\s+/).filter(Boolean);
  const one = (p) => (p in words ? words[p] : p.endsWith('%') ? parseFloat(p) / 100 : 0.5);
  if (!parts.length) return [0.5, 0.5];
  if (parts.length === 1) return parts[0] === 'top' || parts[0] === 'bottom' ? [0.5, one(parts[0])] : [one(parts[0]), 0.5];
  return [one(parts[0]), one(parts[1])];
}

function coverFilter([w, h], position) {
  const [fx, fy] = parsePosition(position);
  return `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}:(in_w-${w})*${fx}:(in_h-${h})*${fy}`;
}

function fillTemplate(template, values) {
  return template.trim().split(/\s+/).map((arg) => arg.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m)));
}

function targetSize(image) {
  if (image.natural) return image.natural;
  const sizes = image.uses.map((u) => u.rendered).filter(Boolean);
  if (!sizes.length) return [1024, 1024];
  const [w, h] = sizes.reduce((a, b) => (a[0] * a[1] >= b[0] * b[1] ? a : b));
  return [w * 2, h * 2];
}

function plan(inventory, { dir = 'public/img' } = {}) {
  const used = new Set();
  const entries = inventory.images.map((im) => {
    let id = slug(im.file), n = 2;
    while (used.has(id)) id = `${slug(im.file)}-${n++}`;
    used.add(id);
    const shown = im.uses.find((u) => u.kind !== 'css-variable') || im.uses[0];
    const roles = [...new Set(im.uses.map((u) => u.role))];
    const ext = /\.png$/i.test(im.file) || roles.includes('logo') || roles.includes('icon') ? 'png' : 'jpg';
    return {
      id, original: im.file, roles, size: targetSize(im), fit: shown.fit || 'cover', position: shown.position || '50% 50%',
      visible: im.uses.some((u) => u.visible), media: im.uses.map((u) => u.media).filter(Boolean)[0] || null,
      variable: im.uses.map((u) => u.variable).filter(Boolean)[0] || null,
      out: path.posix.join(dir, `${id}.${ext}`), prompt: '',
    };
  });
  const byBase = new Map(entries.map((e) => [e.id, e]));
  for (const e of entries) {
    const blur = e.id.match(/^(.*?)-?blur(?:red)?(-.*)?$/);
    const mobile = e.id.match(/^(.*?)-(m|mobile|sm|portrait)$/);
    const base = (blur && byBase.get(blur[1] + (blur[2] || ''))) || (mobile && byBase.get(mobile[1]));
    if (!base || base === e) continue;
    e.derive = blur ? { from: base.id, blur: 30 } : { from: base.id, crop: true };
    if (blur) Object.assign(e, { fit: 'cover', position: base.position });
    delete e.prompt;
  }
  return { page: inventory.page, section: inventory.section, images: entries };
}

function run(cmd, args) {
  const { spawnSync } = require('child_process');
  const r = spawnSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
  if (r.error) throw new Error(`${cmd}: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${cmd} exited with ${r.status}`);
  return r.stdout;
}

function ffmpeg(input, output, filter) {
  const args = ['-y', '-loglevel', 'error', '-i', input, '-vf', filter, '-frames:v', '1'];
  if (/\.jpe?g$/i.test(output)) args.push('-q:v', '3');
  run('ffmpeg', [...args, output]);
}

function generate(manifestPath, { only = null, force = false, cmd = process.env.IMG_GEN_CMD || DEFAULT_CMD, deriveOnly = false } = {}) {
  const fs = require('fs');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const root = process.cwd();
  const want = (e) => !only || only.includes(e.id);
  const done = [], skipped = [];
  if (!deriveOnly) {
    for (const e of manifest.images.filter((x) => !x.derive && want(x))) {
      const out = path.resolve(root, e.out);
      if (!e.prompt) { skipped.push(`${e.id}: no prompt`); continue; }
      if (fs.existsSync(out) && !force) { skipped.push(`${e.id}: exists (use --force)`); continue; }
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const raw = path.join(path.dirname(out), '.raw', `${e.id}.png`);
      fs.mkdirSync(path.dirname(raw), { recursive: true });
      const [bin, ...args] = fillTemplate(cmd, { prompt: e.prompt, raw, gensize: genSize(e.size), width: e.size[0], height: e.size[1], id: e.id });
      run(bin, args);
      if (!fs.existsSync(raw)) throw new Error(`${e.id}: the generator did not write ${raw}`);
      ffmpeg(raw, out, coverFilter(e.size, e.position));
      done.push(`${e.id} → ${e.out} (${e.size.join('×')})`);
    }
  }
  const byId = Object.fromEntries(manifest.images.map((x) => [x.id, x]));
  const rootOf = (x) => (x.derive && byId[x.derive.from] ? rootOf(byId[x.derive.from]) : x);
  let pending = manifest.images.filter((x) => x.derive && (want(x) || want(rootOf(x))));
  for (let progress = true; pending.length && progress;) {
    progress = false;
    for (const e of [...pending]) {
      const base = manifest.images.find((x) => x.id === e.derive.from);
      const src = path.resolve(root, base.out), out = path.resolve(root, e.out);
      if (!fs.existsSync(src) || pending.includes(base)) continue;
      let filter = coverFilter(e.size, e.position);
      if (e.derive.blur) filter += `,gblur=sigma=${e.derive.blur}`;
      fs.mkdirSync(path.dirname(out), { recursive: true });
      ffmpeg(src, out, filter);
      done.push(`${e.id} → ${e.out} (from ${base.id}${e.derive.blur ? `, blur ${e.derive.blur}` : ''})`);
      pending = pending.filter((x) => x !== e);
      progress = true;
    }
  }
  pending.forEach((e) => skipped.push(`${e.id}: ${e.derive.from} not made yet`));
  return { done, skipped };
}

function flag(args, name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
}

if (typeof module !== 'undefined') {
  module.exports = { slug, genSize, parsePosition, coverFilter, fillTemplate, targetSize, plan, generate };
  if (require.main === module) {
    const fs = require('fs');
    const [command, file, ...rest] = process.argv.slice(2);
    try {
      if (command === 'plan' && file) {
        const out = flag(rest, '--out') || 'manifest.json';
        const manifest = plan(JSON.parse(fs.readFileSync(file, 'utf8')), { dir: flag(rest, '--dir') || 'public/img' });
        fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
        fs.writeFileSync(out, JSON.stringify(manifest, null, 2) + '\n');
        console.log(`${manifest.images.length} images → ${out}`);
        manifest.images.forEach((e) => console.log(`  ${e.id}  ${e.size.join('×')}  ${e.roles.join('/')}${e.derive ? `  (derived from ${e.derive.from})` : ''}`));
      } else if ((command === 'gen' || command === 'derive') && file) {
        const only = flag(rest, '--only');
        const { done, skipped } = generate(file, { only: only ? only.split(',') : null, force: rest.includes('--force'), cmd: flag(rest, '--cmd') || undefined, deriveOnly: command === 'derive' });
        done.forEach((d) => console.log(`made     ${d}`));
        skipped.forEach((s) => console.log(`skipped  ${s}`));
      } else {
        console.error('usage: node scripts/img-gen.js plan <inventory.json> [--out manifest.json] [--dir public/img]\n' +
          '       node scripts/img-gen.js gen <manifest.json> [--only id,id] [--force] [--cmd "<template>"]\n' +
          '       node scripts/img-gen.js derive <manifest.json>');
        process.exit(1);
      }
    } catch (e) {
      console.error(e.message);
      process.exit(1);
    }
  }
}
