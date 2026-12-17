const fs = require('fs');
const path = require('path');
const { parseArgs } = require('node:util');
const { withPages, openPage, launch } = require('./browser.js');
const { measure, scrollThrough } = require('./section-geometry.js');
const { compareDumps } = require('./compare.js');
const { extract } = require('./motion-extract.js');
const { scrollSequence } = require('./scroll-sequence.js');
const { hoverProbe } = require('./hover-probe.js');
const { traceMotion, compareTraces } = require('./motion-trace.js');
const { captureFrames, writeStrip } = require('./frame-strip.js');
const { imageInventory } = require('./image-inventory.js');
const { plan, generate } = require('./img-gen.js');

const BROWSER = {
  viewport: { type: 'string', default: 'desktop', help: 'desktop (1440x900), tablet (810x1080), phone (390x844) or WIDTHxHEIGHT' },
  wait: { type: 'string', default: '1500', help: 'ms to wait after the page loads' },
};
const OUT = { out: { type: 'string', short: 'o', help: 'write to this file instead of stdout' } };

const isUrl = (s) => /^(https?|file):\/\//.test(s);

function numbers(value, name) {
  const list = String(value).split(',').map((s) => s.trim()).filter(Boolean).map(Number);
  if (!list.length || list.some((n) => !Number.isFinite(n))) throw new Error(`--${name} takes comma-separated numbers, not "${value}"`);
  return list;
}

function labels(list) {
  if (!list || !list.length) throw new Error('give at least one --label name=<css selector>');
  return Object.fromEntries(list.map((item) => {
    const i = item.indexOf('=');
    if (i < 1) throw new Error(`--label takes name=<css selector>, not "${item}"`);
    return [item.slice(0, i).trim(), item.slice(i + 1).trim()];
  }));
}

function browserOptions(values) {
  return { viewport: values.viewport, waitMs: +values.wait };
}

function emit(text, out) {
  if (!out) return process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, text.endsWith('\n') ? text : `${text}\n`);
  process.stderr.write(`wrote ${out}\n`);
}

function sideBySide(urls, results) {
  return urls.map((u, i) => `## ${u}\n\n${results[i]}`).join('\n\n');
}

function need(positionals, count, usage) {
  if (positionals.length < count) throw new Error(`usage: smr ${usage}`);
}

const COMMANDS = {
  extract: {
    usage: 'extract <url>',
    summary: 'Read motion values from the published HTML, CSS and JS (no browser)',
    options: { 'max-scripts': { type: 'string', default: '80', help: 'most script files to fetch' }, ...OUT },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      emit(await extract(positionals[0], { maxScripts: +values['max-scripts'] }), values.out);
    },
  },
  measure: {
    usage: 'measure <url>',
    summary: 'Dump each section and the blocks inside it: x, y, size, radius, type',
    options: {
      ...BROWSER, ...OUT,
      sections: { type: 'string', help: 'CSS selector for the sections when the page has clear section tags' },
      settle: { type: 'string', default: '1000', help: 'ms to let each section settle in view before measuring it' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      const [dump] = await withPages([positionals[0]], browserOptions(values),
        (page) => measure(page, { sectionSelector: values.sections || null, settleMs: +values.settle }));
      emit(dump, values.out);
    },
  },
  compare: {
    usage: 'compare <original> <rebuild>',
    summary: 'Table of layout differences; each side is a URL to measure or a saved measure dump',
    options: {
      ...BROWSER, ...OUT,
      sections: { type: 'string', help: 'CSS selector for the sections (used on both sides)' },
      settle: { type: 'string', default: '1000', help: 'ms to let each section settle in view' },
      tol: { type: 'string', default: '4', help: 'px tolerance for position and size' },
      'font-tol': { type: 'string', default: '0.5', help: 'px tolerance for font size' },
      'radius-tol': { type: 'string', default: '1', help: 'px tolerance for corner radius' },
    },
    async run({ positionals, values }) {
      need(positionals, 2, this.usage);
      const sides = positionals.slice(0, 2);
      const urls = sides.filter(isUrl);
      const measured = urls.length
        ? await withPages(urls, browserOptions(values), (page) => measure(page, { sectionSelector: values.sections || null, settleMs: +values.settle }))
        : [];
      const [a, b] = sides.map((s) => (isUrl(s) ? measured[urls.indexOf(s)] : fs.readFileSync(s, 'utf8')));
      emit(compareDumps(a, b, { pos: +values.tol, size: +values.tol, font: +values['font-tol'], radius: +values['radius-tol'] }), values.out);
    },
  },
  scroll: {
    usage: 'scroll <url>... --selector <css> --points 0,450,900',
    summary: 'Position and width of chosen elements at each scrollY, for scroll-driven scenes',
    options: {
      ...BROWSER, ...OUT,
      selector: { type: 'string', help: 'CSS selector for the elements to follow' },
      points: { type: 'string', help: 'comma-separated scrollY values' },
      settle: { type: 'string', default: '1300', help: 'ms to wait at each point' },
      limit: { type: 'string', default: '8', help: 'most elements per point' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      if (!values.selector || !values.points) throw new Error(`usage: smr ${this.usage}`);
      const opts = { selector: values.selector, points: numbers(values.points, 'points'), settleMs: +values.settle, limit: +values.limit };
      emit(sideBySide(positionals, await withPages(positionals, browserOptions(values), (page) => scrollSequence(page, opts))), values.out);
    },
  },
  hover: {
    usage: 'hover <url>... --at x,y [--scroll y]',
    summary: 'Computed styles that change inside the card under a point when it is hovered',
    options: {
      ...BROWSER, ...OUT,
      at: { type: 'string', help: 'x,y in the viewport after scrolling' },
      scroll: { type: 'string', default: '0', help: 'scrollY before hovering' },
      settle: { type: 'string', default: '1200', help: 'ms to wait before and after hovering' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      if (!values.at) throw new Error(`usage: smr ${this.usage}`);
      const [x, y] = numbers(values.at, 'at');
      const opts = { scrollY: +values.scroll, x, y, settleMs: +values.settle };
      const results = await withPages(positionals, browserOptions(values), async (page) => (await hoverProbe(page, opts)) || 'no change on hover');
      emit(sideBySide(positionals, results), values.out);
    },
  },
  trace: {
    usage: 'trace <url> --label name=<css>... --out trace.json',
    summary: 'Record every frame of chosen elements from the moment the page commits',
    options: {
      ...BROWSER, ...OUT,
      label: { type: 'string', multiple: true, help: 'name=<css selector>, repeat for each element' },
      duration: { type: 'string', default: '5000', help: 'ms to record' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      const browser = await launch();
      try {
        const page = await openPage(browser, positionals[0], { viewport: values.viewport, waitMs: 0, waitUntil: 'commit' });
        const trace = await traceMotion(page, { labels: labels(values.label), durationMs: +values.duration });
        emit(JSON.stringify(trace), values.out);
      } finally {
        await browser.close();
      }
    },
  },
  'trace-diff': {
    usage: 'trace-diff <original.json> <rebuild.json> --anchor <name>',
    summary: 'Compare two traces aligned on the moment their motion starts',
    options: {
      ...OUT,
      anchor: { type: 'string', help: 'label whose first movement is time zero' },
      'class-gone': { type: 'string', help: 'anchor on the moment this class leaves the anchor element instead' },
      offsets: { type: 'string', default: '0,100,200,400,800,1200', help: 'ms after the anchor to compare' },
      tol: { type: 'string', default: '3', help: 'px tolerance' },
    },
    async run({ positionals, values }) {
      need(positionals, 2, this.usage);
      if (!values.anchor) throw new Error(`usage: smr ${this.usage}`);
      const [a, b] = positionals.slice(0, 2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
      const anchor = values['class-gone'] ? { label: values.anchor, classGone: values['class-gone'] } : { label: values.anchor };
      emit(compareTraces(a, b, { anchor, offsets: numbers(values.offsets, 'offsets'), tolPx: +values.tol }), values.out);
    },
  },
  frames: {
    usage: 'frames <original> <rebuild> --clip x,y,w,h --out <dir>',
    summary: 'Capture one region as a run of frames on both pages, side by side in one HTML page',
    options: {
      ...BROWSER,
      out: { type: 'string', short: 'o', help: 'folder for the frames and index.html' },
      clip: { type: 'string', help: 'x,y,width,height in the viewport' },
      scroll: { type: 'string', default: '0', help: 'scrollY before capturing' },
      count: { type: 'string', default: '24', help: 'frames per page' },
      every: { type: 'string', default: '80', help: 'ms between frames' },
    },
    async run({ positionals, values }) {
      need(positionals, 2, this.usage);
      if (!values.clip || !values.out) throw new Error(`usage: smr ${this.usage}`);
      const [x, y, width, height] = numbers(values.clip, 'clip');
      const [original, rebuild] = await withPages(positionals.slice(0, 2), browserOptions(values), async (page) => {
        await page.evaluate((yy) => scrollTo(0, yy), +values.scroll);
        return captureFrames(page, { clip: { x, y, width, height }, count: +values.count, everyMs: +values.every });
      });
      await writeStrip(require('fs/promises'), values.out, { original, rebuild });
      process.stderr.write(`wrote ${path.join(values.out, 'index.html')}\n`);
    },
  },
  capture: {
    usage: 'capture <url> --out shot.png',
    summary: 'Screenshot the viewport, the full page or one element',
    options: {
      ...BROWSER,
      out: { type: 'string', short: 'o', help: 'PNG or JPEG file to write' },
      full: { type: 'boolean', default: false, help: 'the whole page, after scrolling through it once' },
      section: { type: 'string', help: 'CSS selector of one element to capture' },
      scroll: { type: 'string', default: '0', help: 'scrollY before capturing the viewport' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      if (!values.out) throw new Error(`usage: smr ${this.usage}`);
      fs.mkdirSync(path.dirname(path.resolve(values.out)), { recursive: true });
      await withPages([positionals[0]], browserOptions(values), async (page) => {
        if (values.full || values.section) await page.evaluate(scrollThrough, {});
        if (values.section) return page.locator(values.section).first().screenshot({ path: values.out });
        await page.evaluate((yy) => scrollTo(0, yy), +values.scroll);
        if (+values.scroll) await page.waitForTimeout(800);
        return page.screenshot({ path: values.out, fullPage: values.full });
      });
      process.stderr.write(`wrote ${values.out}\n`);
    },
  },
  images: {
    usage: 'images <url> [--section <css>]',
    summary: 'List every image a section uses with its size, crop and role (JSON for img plan)',
    options: { ...BROWSER, ...OUT, section: { type: 'string', default: 'body', help: 'CSS selector of the section' } },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      const [inventory] = await withPages([positionals[0]], browserOptions(values), async (page) => {
        await page.evaluate(scrollThrough, {});
        return page.evaluate(imageInventory, { sectionSelector: values.section });
      });
      emit(JSON.stringify(inventory, null, 2), values.out);
    },
  },
  img: {
    usage: 'img plan <inventory.json> | img gen <manifest.json> | img derive <manifest.json>',
    summary: 'Plan, generate and fit replacement images (needs ffmpeg and an image generator)',
    options: {
      out: { type: 'string', short: 'o', default: 'manifest.json', help: 'plan: manifest file to write' },
      dir: { type: 'string', default: 'public/img', help: 'plan: folder the images go to' },
      only: { type: 'string', help: 'gen: comma-separated ids' },
      force: { type: 'boolean', default: false, help: 'gen: remake images that exist' },
      cmd: { type: 'string', help: 'gen: generator command template (default image-use, or $IMG_GEN_CMD)' },
    },
    async run({ positionals, values }) {
      const [sub, file] = positionals;
      if (!file || !['plan', 'gen', 'derive'].includes(sub)) throw new Error(`usage: smr ${this.usage}`);
      if (sub === 'plan') {
        const manifest = plan(JSON.parse(fs.readFileSync(file, 'utf8')), { dir: values.dir });
        emit(JSON.stringify(manifest, null, 2), values.out);
        manifest.images.forEach((e) => console.log(`  ${e.id}  ${e.size.join('×')}  ${e.roles.join('/')}${e.derive ? `  (derived from ${e.derive.from})` : ''}`));
        return;
      }
      const { done, skipped } = generate(file, {
        only: values.only ? values.only.split(',') : null, force: values.force, cmd: values.cmd || undefined, deriveOnly: sub === 'derive',
      });
      done.forEach((d) => console.log(`made     ${d}`));
      skipped.forEach((s) => console.log(`skipped  ${s}`));
    },
  },
};

function optionHelp(options) {
  return Object.entries(options).map(([name, o]) => {
    const flag = `--${name}${o.type === 'string' ? ' <value>' : ''}`;
    return `  ${flag.padEnd(26)}${o.help || ''}${o.default !== undefined && o.type === 'string' ? ` (default ${o.default})` : ''}`;
  }).join('\n');
}

function help() {
  const width = Math.max(...Object.keys(COMMANDS).map((k) => k.length)) + 2;
  return [
    'smr: measure a website and diff a rebuild against it',
    '',
    'usage: smr <command> [options]       (npx -y site-motion-replicator <command>)',
    '',
    ...Object.entries(COMMANDS).map(([name, c]) => `  ${name.padEnd(width)}${c.summary}`),
    '',
    'Run `smr <command> --help` for its options.',
  ].join('\n');
}

async function main(argv) {
  const [name, ...rest] = argv;
  if (!name || name === '--help' || name === '-h' || name === 'help') return console.log(help());
  if (name === '--version' || name === '-v') return console.log(require('../package.json').version);
  const command = COMMANDS[name];
  if (!command) throw new Error(`unknown command "${name}"\n\n${help()}`);
  if (rest.includes('--help') || rest.includes('-h')) {
    return console.log(`usage: smr ${command.usage}\n\n${command.summary}\n\n${optionHelp(command.options)}`);
  }
  const options = Object.fromEntries(Object.entries(command.options).map(([k, { help: _h, ...o }]) => [k, o]));
  const { positionals, values } = parseArgs({ args: rest, options, allowPositionals: true });
  await command.run({ positionals, values });
}

module.exports = { main, COMMANDS, numbers, labels, isUrl };
