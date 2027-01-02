const fs = require('fs');
const path = require('path');
const { parseArgs } = require('node:util');
const { withPages, openPage, launch, parseViewport } = require('./browser.js');
const { measure, scrollPage } = require('./section-geometry.js');
const { compareDumps, compareStats, parseDump } = require('./compare.js');
const { extract } = require('./motion-extract.js');
const { scrollSequence } = require('./scroll-sequence.js');
const { scrollScenes, scenesTable } = require('./scroll-scenes.js');
const { timeline, timelineText, timelineDiff } = require('./timeline.js');
const { checkViewport, report: checkReport, summaryLine } = require('./check.js');
const { hoverProbe, hoverEffects, underPoint } = require('./hover-probe.js');
const { visibleElements } = require('./element-match.js');
const { traceMotion, compareTraces } = require('./motion-trace.js');
const { captureFrames, writeStrip } = require('./frame-strip.js');
const { collectAssets, summary } = require('./assets.js');
const { showcase, DEFAULT_STEPS } = require('./showcase.js');
const { collect } = require('./collect.js');
const { runBench, table } = require('./bench.js');
const { renderBenchImage } = require('./bench-image.js');
const { buildPack, upload, describe } = require('./share.js');
const { track, enabled, setEnabled, domainOf, offByEnv, NOTICE } = require('./telemetry.js');
const consent = require('./sharing.js');
const runlog = require('./runlog.js');
const measureCache = require('./measure-cache.js');
const { buildReport } = require('./report.js');

const BROWSER = {
  viewport: { type: 'string', default: 'desktop', help: 'desktop (1440x900), tablet (810x1080), phone (390x844) or WIDTHxHEIGHT' },
  wait: { type: 'string', default: '1500', help: 'ms to wait after the page loads' },
  hide: { type: 'string', help: 'CSS selector for what to take out of the page before looking at it, such as a cookie banner' },
  do: { type: 'string', help: 'steps to take first, for a state behind a click: "click text=Personal; wait 500" (click, hover, press, wait; a CSS selector or text=Words)' },
  'storage-state': { type: 'string', help: 'sign-in to use, for pages behind a login: a Playwright storage state file, made with `npx playwright codegen --save-storage=auth.json <url>`' },
};
const OUT = { out: { type: 'string', short: 'o', help: 'write to this file instead of stdout' } };

const isUrl = (s) => /^(https?|file):\/\//.test(s);

function numbers(value, name) {
  const list = String(value).split(',').map((s) => s.trim()).filter(Boolean).map(Number);
  if (!list.length || list.some((n) => !Number.isFinite(n))) throw new Error(`--${name} takes comma-separated numbers, not "${value}"`);
  return list;
}

// "0,450,900", or an even run of stops written "0..3000/150".
function scrollPoints(value) {
  return String(value).split(',').flatMap((part) => {
    const m = part.trim().match(/^(\d+)\.\.(\d+)(?:\/(\d+))?$/);
    if (!m) return numbers(part, 'points');
    const [from, to, step] = [+m[1], +m[2], +(m[3] || 100)];
    if (!step || to < from) throw new Error(`--points takes a run such as 0..3000/150, not "${part}"`);
    return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
  });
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
  const storageState = values['storage-state'] || null;
  if (storageState && !fs.existsSync(storageState)) throw new Error(`no storage state file at ${storageState}: make one with npx playwright codegen --save-storage=${storageState} <url>`);
  return { viewport: values.viewport, waitMs: +values.wait, storageState, hide: values.hide || null, steps: values.do || null };
}

function emit(text, out) {
  if (!out) return process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, text.endsWith('\n') ? text : `${text}\n`);
  process.stderr.write(`wrote ${out}\n`);
}

/** Numbers from a measure dump: what the run log keeps of it. */
function dumpStats(dump) {
  const sections = parseDump(dump);
  const m = dump.match(/page height (\d+)/);
  return { sections: sections.length, blocks: sections.reduce((a, s) => a + s.blocks.length, 0), page_height: m ? +m[1] : null };
}

function sideBySide(urls, results) {
  return urls.map((u, i) => `## ${u}\n\n${results[i]}`).join('\n\n');
}

function need(positionals, count, usage) {
  if (positionals.length < count) throw new Error(`usage: roto ${usage}`);
}

async function recordTrace(url, { viewport, labels: named, durationMs, storageState = null, hide = null }) {
  const browser = await launch();
  try {
    const warm = await openPage(browser, url, { viewport, waitMs: 1000, storageState, hide });
    const page = await warm.context().newPage();
    await warm.close();
    // The files stay cached, but what the page noted down about the visit goes: many play their intro on a first visit only.
    if (!storageState) {
      await page.context().clearCookies();
      await page.addInitScript(() => {
        if (window !== top) return;
        try { if (!sessionStorage.__rotoFirst) { localStorage.clear(); sessionStorage.__rotoFirst = '1'; } } catch (_) { /* no storage here */ }
      });
    }
    await page.goto(url, { waitUntil: 'commit', timeout: 60000 });
    return await traceMotion(page, { labels: named, durationMs });
  } finally {
    await browser.close();
  }
}

const COMMANDS = {
  collect: {
    usage: 'collect <url> [--out spec]',
    summary: 'Everything a rebuild is written from, in one go: an outline of each section at three widths, menus and tabs opened, icons, layout, motion, scroll, assets, pictures and the site\'s code',
    options: {
      wait: BROWSER.wait, hide: BROWSER.hide, 'storage-state': BROWSER['storage-state'],
      out: { type: 'string', short: 'o', default: 'spec', help: 'folder for what is collected; collect.md there is the index' },
      dir: { type: 'string', default: 'public/assets', help: 'folder the images, fonts and videos go to' },
      only: { type: 'string', help: 'some parts again, comma-separated: outline, states, scroll, visit, assets, measure, motion' },
      jobs: { type: 'string', default: '3', help: 'parts to run at the same time' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      const { storageState, hide } = browserOptions(values);
      const { index, stats, failed } = await collect(positionals[0], { out: values.out, dir: values.dir, waitMs: +values.wait, hide, storageState, jobs: +values.jobs, only: values.only ? values.only.split(',').map((s) => s.trim()) : null, log: (l) => process.stderr.write(`${l}\n`) });
      const first = index.match(/## Look at first\n\n([\s\S]*?)\n\n##/);
      console.log(`${stats.sections} sections, ${stats.states} states, outline ${stats.outline_kb} KB. Start with ${path.join(values.out, 'collect.md')}\n${first ? first[1] : ''}`);
      if (failed.length) console.log(`Not collected:\n${failed.map((f) => `- ${f}`).join('\n')}`);
      return { ...stats, local: { url: positionals[0] } };
    },
  },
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
      if (!dumpStats(dump).sections) process.stderr.write('No sections found. The page may still have been in its intro (try --wait 8000), or it is one fixed screen: name its parts with --sections.\n');
      return { ...dumpStats(dump), local: { url: positionals[0] } };
    },
  },
  compare: {
    usage: 'compare <original> <rebuild> [--viewport desktop,tablet,phone]',
    summary: 'Table of layout differences; each side is a URL to measure or a saved measure dump. Several viewports run at once',
    options: {
      ...BROWSER, ...OUT,
      viewport: { type: 'string', default: 'desktop', help: 'desktop, tablet, phone or WIDTHxHEIGHT; several, comma-separated, are measured at once' },
      sections: { type: 'string', help: 'CSS selector for the sections (used on both sides)' },
      settle: { type: 'string', default: '1000', help: 'ms to let each section settle in view' },
      ignore: { type: 'string', help: 'CSS selector for what moves on its own (a carousel, a rotating deck), left out on both sides; list both pages\' selectors with a comma' },
      tol: { type: 'string', default: '4', help: 'px tolerance for position and size' },
      'font-tol': { type: 'string', default: '0.5', help: 'px tolerance for font size' },
      'radius-tol': { type: 'string', default: '1', help: 'px tolerance for corner radius' },
      fresh: { type: 'boolean', default: false, help: 'measure the original again instead of reusing its measurement from the last 12 hours' },
    },
    async run({ positionals, values }) {
      need(positionals, 2, this.usage);
      const sides = positionals.slice(0, 2);
      const viewports = String(values.viewport).split(',').map((v) => v.trim()).filter(Boolean);
      const tol = { pos: +values.tol, size: +values.tol, font: +values['font-tol'], radius: +values['radius-tol'] };
      const measureOpts = { sectionSelector: values.sections || null, settleMs: +values.settle, ...(values.ignore ? { ignore: values.ignore } : {}) };
      const one = async (viewport) => {
        const opts = { ...browserOptions(values), viewport };
        const side = async (s, i) => {
          if (!isUrl(s)) return { dump: fs.readFileSync(s, 'utf8'), cached: null };
          // The original does not change between rounds: reuse its measurement (spec/.roto/cache) unless --fresh.
          const key = i === 0 ? { url: s, viewport, ...measureOpts, ...(opts.hide ? { hide: opts.hide } : {}), ...(opts.steps ? { steps: opts.steps } : {}), ...(opts.storageState ? { signedIn: opts.storageState } : {}) } : null;
          const hit = key && !values.fresh ? measureCache.get(key) : null;
          if (hit) return { dump: hit.dump, cached: hit.at };
          const [dump] = await withPages([s], opts, (page) => measure(page, measureOpts));
          if (key) measureCache.put(key, dump);
          return { dump, cached: null };
        };
        const [a, b] = await Promise.all(sides.map(side));
        return { viewport, a, b, table: compareDumps(a.dump, b.dump, tol), stats: compareStats(a.dump, b.dump, tol) };
      };
      const results = await Promise.all(viewports.map(one));
      const line = (r) => `${r.viewport}: ${r.stats.rows ? `${r.stats.rows} rows, largest gap ${r.stats.max_gap_px}px` : 'clean'}${r.a.cached ? ` (original measured ${r.a.cached.slice(11, 16)} UTC; --fresh to measure it again)` : ''}`;
      if (results.length === 1) {
        emit(results[0].table, values.out);
        if (results[0].a.cached) process.stderr.write(`original measured ${results[0].a.cached} (reused; --fresh to measure it again)\n`);
      } else {
        emit(results.map((r) => `## ${r.viewport}\n\n${r.table}`).join('\n\n'), values.out);
        if (values.out) console.log(results.map(line).join('\n'));
      }
      const sum = (k) => results.reduce((acc, r) => acc + (r.stats[k] || 0), 0);
      return {
        rows: sum('rows'), off: sum('off'), missing: sum('missing'), extra: sum('extra'),
        sections_missing: sum('sections_missing'), sections_extra: sum('sections_extra'), height_rows: sum('height_rows'),
        max_gap_px: Math.max(...results.map((r) => r.stats.max_gap_px)), viewports: results.length,
        original_cached: results.filter((r) => r.a.cached).length,
        local: { original: sides[0], rebuild: sides[1], per_viewport: Object.fromEntries(results.map((r) => [r.viewport, r.stats])) },
      };
    },
  },
  check: {
    usage: 'check <original> <rebuild> [--viewport desktop,tablet,phone] --out spec/check',
    summary: 'What boxes do not show, in one go: line breaks and real fonts, every hover, the pages side by side, errors',
    options: {
      ...BROWSER,
      viewport: { type: 'string', default: 'desktop,tablet,phone', help: 'desktop, tablet, phone or WIDTHxHEIGHT, comma-separated' },
      out: { type: 'string', short: 'o', default: 'spec/check', help: 'folder for the report (check.md) and the pictures' },
      settle: { type: 'string', default: '700', help: 'ms to wait at each stop' },
      ignore: { type: 'string', help: 'CSS selector for what moves on its own, left out of the text and hover checks on both sides' },
      stay: { type: 'boolean', default: false, help: 'only what is on screen, without scrolling: for a state --do opened that closes on scroll' },
      'no-hover': { type: 'boolean', default: false, help: 'leave the hovers out' },
      fresh: { type: 'boolean', default: false, help: 'look at the original again instead of reusing the look from the last 12 hours' },
    },
    async run({ positionals, values }) {
      need(positionals, 2, this.usage);
      const [original, rebuild] = positionals;
      const viewports = String(values.viewport).split(',').map((v) => v.trim()).filter(Boolean);
      viewports.forEach(parseViewport);
      fs.mkdirSync(values.out, { recursive: true });
      const { viewport: _, ...open } = browserOptions(values);
      const key = (o) => ({ check: 1, url: original, ...o });
      const cache = {
        get: (o) => { const hit = values.fresh ? null : measureCache.get(key(o)); return hit && hit.dump; },
        put: (o, seen) => measureCache.put(key(o), seen),
      };
      const browser = await launch();
      let results;
      try {
        results = await Promise.all(viewports.map((viewport) => checkViewport(browser, original, rebuild, { viewport, open, settleMs: +values.settle, ignore: values.ignore || null, hover: !values['no-hover'], stay: values.stay, out: values.out, cache })));
      } finally {
        await browser.close();
      }
      fs.writeFileSync(path.join(values.out, 'check.md'), `# ${rebuild} against ${original}\n\n${results.map((r) => checkReport(r)).join('\n')}`);
      console.log(`${results.map(summaryLine).join('\n')}\nDetails: ${path.join(values.out, 'check.md')}${results.some((r) => r.original.cached) ? ' (the original as seen earlier; --fresh to look again)' : ''}`);
      return {
        text_rows: results.reduce((n, r) => n + r.text.rows.length, 0), hover_rows: results.reduce((n, r) => n + (r.hover ? r.hover.rows.length : 0), 0),
        looks_off: results.reduce((n, r) => n + r.looks.filter((l) => l.share > 0.05).length, 0), viewports: results.length, local: { original, rebuild },
      };
    },
  },
  scroll: {
    usage: 'scroll <original> [rebuild] [--selector <css> --points 0,450,900]',
    summary: 'What the page moves, fades, pins and plays with the scroll, and where the rebuild differs; or chosen elements at chosen points',
    options: {
      ...BROWSER, ...OUT,
      selector: { type: 'string', help: 'CSS selector for the elements to follow' },
      points: { type: 'string', help: 'scrollY values, such as 0,450,900 or a run: 0..3000/150' },
      from: { type: 'string', help: 'without --selector: scrollY to start looking at (default 0)' },
      to: { type: 'string', help: 'without --selector: scrollY to stop at (default the end)' },
      'no-snap': { type: 'boolean', default: false, help: 'without --selector: do not look for places where the page settles by itself' },
      step: { type: 'string', help: 'without --selector: px between looks (default a quarter of the screen)' },
      settle: { type: 'string', help: 'ms to wait at each point (default 1300, or 350 without --selector)' },
      limit: { type: 'string', help: 'most elements per point (default 8), or most rows without --selector (default 60)' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      if (!values.selector !== !values.points) throw new Error('--selector and --points go together; without both, roto finds what the scroll drives');
      if (!values.selector) {
        const o = { from: +(values.from || 0), to: values.to ? +values.to : null, step: values.step ? +values.step : null, settleMs: +(values.settle || 350) };
        const found = await Promise.all(positionals.slice(0, 2).map(async (url) => {
          const once = async () => {
            const browser = await launch();
            try {
              const open = () => openPage(browser, url, browserOptions(values));
              return await scrollScenes(await open(), { ...o, open, snap: !values['no-snap'] });
            } finally {
              await browser.close();
            }
          };
          // A page that reloads itself once (a redirect, a locale) is looked at again.
          return once().catch((e) => { if (/context was destroyed|navigat/i.test(e.message)) return once(); throw e; });
        }));
        return void emit(scenesTable(found[0], found[1] || null, { limit: +(values.limit || 60) }), values.out);
      }
      const opts = { selector: values.selector, points: scrollPoints(values.points), settleMs: +(values.settle || 1300), limit: +(values.limit || 8), detail: true, minSize: 4 };
      emit(sideBySide(positionals, await withPages(positionals, browserOptions(values), (page) => scrollSequence(page, opts))), values.out);
    },
  },
  timeline: {
    usage: 'timeline <original> [rebuild] --root <css> [--do "click text=CLI"] --duration 15000',
    summary: 'What a self-playing demo shows and when: text that appears, is typed, replaced or leaves, and where the rebuild differs',
    options: {
      ...BROWSER, ...OUT,
      root: { type: 'string', help: 'CSS selector of the demo, brought into view first; a selector for each page can be joined with a comma (default the whole screen)' },
      duration: { type: 'string', default: '15000', help: 'ms to record; two rounds of a loop show how long one takes' },
      tol: { type: 'string', default: '250', help: 'ms two pages may be apart' },
      limit: { type: 'string', default: '50', help: 'most rows' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      const seen = await Promise.all(positionals.slice(0, 2).map(async (url) => (await withPages([url], browserOptions(values), (page) => timeline(page, { root: values.root || null, durationMs: +values.duration })))[0]));
      emit(seen[1] ? timelineDiff(seen[0], seen[1], { tolMs: +values.tol, limit: +values.limit }) : timelineText(seen[0]), values.out);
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
      if (!values.at) throw new Error(`usage: roto ${this.usage}`);
      const [x, y] = numbers(values.at, 'at');
      const opts = { scrollY: +values.scroll, x, y, settleMs: +values.settle };
      const results = await withPages(positionals, browserOptions(values), async (page) => (await hoverProbe(page, opts)) || `no change on hover. Under the point: ${await underPoint(page, opts)}`);
      emit(sideBySide(positionals, results), values.out);
    },
  },
  trace: {
    usage: 'trace <url> --label name=<css>... --out trace.json',
    summary: 'Record every frame of chosen elements from the moment the page commits, on a second load so fonts and images are cached',
    options: {
      ...BROWSER, ...OUT,
      label: { type: 'string', multiple: true, help: 'name=<css selector>, repeat for each element' },
      duration: { type: 'string', default: '5000', help: 'ms to record' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      const trace = await recordTrace(positionals[0], { viewport: values.viewport, labels: labels(values.label), durationMs: +values.duration, storageState: browserOptions(values).storageState, hide: values.hide || null });
      emit(JSON.stringify(trace), values.out);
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
      if (!values.anchor) throw new Error(`usage: roto ${this.usage}`);
      const [a, b] = positionals.slice(0, 2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
      const anchor = values['class-gone'] ? { label: values.anchor, classGone: values['class-gone'] } : { label: values.anchor };
      const diff = compareTraces(a, b, { anchor, offsets: numbers(values.offsets, 'offsets'), tolPx: +values.tol });
      emit(diff, values.out);
      return { rows: diff.split('\n').filter((l) => /^\| \d/.test(l)).length, anchor_found: !/^anchor not found/.test(diff), local: { files: positionals.slice(0, 2) } };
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
      if (!values.clip || !values.out) throw new Error(`usage: roto ${this.usage}`);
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
      if (!values.out) throw new Error(`usage: roto ${this.usage}`);
      fs.mkdirSync(path.dirname(path.resolve(values.out)), { recursive: true });
      await withPages([positionals[0]], browserOptions(values), async (page) => {
        if (values.full || values.section) await scrollPage(page);
        if (values.section) return page.locator(values.section).first().screenshot({ path: values.out });
        await page.evaluate((yy) => scrollTo(0, yy), +values.scroll);
        if (+values.scroll) await page.waitForTimeout(800);
        return page.screenshot({ path: values.out, fullPage: values.full });
      });
      process.stderr.write(`wrote ${values.out}\n`);
    },
  },
  showcase: {
    usage: 'showcase <original> <rebuild>... --out showcase.mp4',
    summary: 'Record the pages side by side (or in a grid) with the same load, scrolls and hovers, as an MP4 or GIF',
    options: {
      viewport: BROWSER.viewport,
      hide: BROWSER.hide,
      out: { type: 'string', short: 'o', help: 'MP4 or GIF file to write' },
      labels: { type: 'string', help: 'comma-separated name per pane (default Original, then each host)' },
      steps: { type: 'string', default: DEFAULT_STEPS, help: '"wait <ms>", "scroll <px|end>", "hover <x>,<y>" separated by ";", done on every page at once' },
      speed: { type: 'string', default: '700', help: 'scroll speed in px per second' },
      grid: { type: 'string', help: 'COLUMNSxROWS, such as 2x2 (default: one row)' },
      width: { type: 'string', default: '1920', help: 'output width in px' },
    },
    async run({ positionals, values }) {
      need(positionals, 2, this.usage);
      if (!values.out) throw new Error(`usage: roto ${this.usage}`);
      const { seconds, frames } = await showcase(positionals, {
        out: values.out, viewport: values.viewport, steps: values.steps, speed: +values.speed, grid: values.grid, width: +values.width, hide: values.hide || null,
        labels: values.labels ? values.labels.split(',').map((s) => s.trim()) : null,
      });
      process.stderr.write(`wrote ${values.out} (${seconds} s, ${frames.join(' / ')} frames captured)\n`);
    },
  },
  bench: {
    usage: 'bench <bench.json | results.json> [--image bench.png]',
    summary: 'Score each rebuild against its original: layout, scroll, timing and hover match, as a table and an image',
    options: {
      ...OUT,
      viewport: BROWSER.viewport,
      settle: { type: 'string', default: '800', help: 'ms to let each section settle in view' },
      json: { type: 'string', help: 'also write the raw results to this JSON file' },
      image: { type: 'string', help: 'also draw the results as a PNG (from a results JSON, nothing is measured again)' },
      theme: { type: 'string', default: 'light', help: 'light or dark, for --image' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      const config = JSON.parse(fs.readFileSync(positionals[0], 'utf8'));
      const viewport = config.viewport || values.viewport;
      const opts = { viewport, waitMs: 1500 };
      const results = Array.isArray(config) ? config : await runBench(config, {
        measureUrl: async (url) => (await withPages([url], opts, (page) => measure(page, { settleMs: +values.settle })))[0],
        scrollUrl: async (url, s) => (await withPages([url], opts, (page) => scrollSequence(page, s)))[0],
        elementsUrl: async (url, { waitMs, ...o }) => (await withPages([url], { viewport, waitMs }, (page) => page.evaluate(visibleElements, o)))[0],
        traceUrl: (url, t) => recordTrace(url, { viewport, labels: t.labels, durationMs: t.duration }),
        hoverUrl: async (url, point, region) => (await withPages([url], opts, (page) => hoverEffects(page, { scrollY: point.scroll || 0, x: point.at[0], y: point.at[1], region })))[0],
        log: (line) => process.stderr.write(`${line}\n`),
      });
      if (values.json) fs.writeFileSync(values.json, JSON.stringify(results, null, 2) + '\n');
      if (values.image) {
        await renderBenchImage(results, values.image, { theme: values.theme, note: `Measured with roto bench · ${viewport} viewport` });
        process.stderr.write(`wrote ${values.image}\n`);
      }
      emit(table(results), values.out);
      return {
        domains: [...new Set(Array.isArray(config) ? [] : config.sites.flatMap((site) => [site.original, ...Object.values(site.rebuilds)]).map(domainOf).filter(Boolean))],
        scores: results.map((r) => ({
          site: Array.isArray(config) ? null : domainOf((config.sites.find((x) => x.name === r.site) || {}).original),
          layout: r.layoutMatch, scroll: r.scrollMatch, timing: r.timingMatch, hover: r.hoverMatch,
        })),
      };
    },
  },
  assets: {
    usage: 'assets <url> [--section <css>] [--dir public/assets] --out spec/assets.json',
    summary: 'Download the images (largest size offered), fonts and videos, and map each to where the page uses it',
    options: {
      viewport: BROWSER.viewport,
      hide: BROWSER.hide,
      'storage-state': BROWSER['storage-state'],
      out: { type: 'string', short: 'o', default: 'spec/assets.json', help: 'manifest file to write' },
      dir: { type: 'string', default: 'public/assets', help: 'folder the files go to' },
      section: { type: 'string', default: 'body', help: 'CSS selector of the section whose images to take' },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      const browser = await launch();
      try {
        const { storageState } = browserOptions({ ...values, wait: 0 });
        const manifest = await collectAssets(openPage, browser, positionals[0], { viewport: values.viewport, sectionSelector: values.section, dir: values.dir, storageState, hide: values.hide || null });
        emit(JSON.stringify(manifest, null, 2), values.out);
        console.log(summary(manifest));
        return {
          images: (manifest.images || []).length, fonts: (manifest.fonts || []).length, videos: (manifest.videos || []).length,
          failed: (manifest.failed || []).length, local: { url: positionals[0], dir: values.dir },
        };
      } finally {
        await browser.close();
      }
    },
  },
  share: {
    usage: 'share <rebuild-folder> --url <original> --rebuild <local-url> [--category <name>] [--once]',
    summary: 'Send a finished rebuild to the public gallery at mori.now: a copy of the running page to view live, a screenshot of each section, and the code',
    options: {
      viewport: BROWSER.viewport,
      url: { type: 'string', help: "the original's address" },
      rebuild: { type: 'string', help: 'where the rebuild runs, such as http://localhost:3000' },
      sections: { type: 'string', help: 'CSS selector for the sections when the page has clear section tags' },
      category: { type: 'string', help: "what the original site is, as the gallery files it: ai, saas, devtools, finance, crypto, commerce, agency, portfolio, health, education, media, travel, food, realestate, nonprofit, events or other (default: the page's data-roto-category, else the gallery guesses)" },
      out: { type: 'string', short: 'o', default: '.roto-share', help: 'folder for the pack' },
      once: { type: 'boolean', help: 'the user asked to share this one: send it whatever `roto sharing` says, and leave that as it is' },
      yes: { type: 'boolean', help: 'does nothing now: `roto sharing on` is the yes. Kept for older copies of the skill' },
      'full-media': { type: 'boolean', help: 'keep the pictures and videos of the live copy at full size; otherwise those larger than the page shows them are cut to size (never in the code)' },
      'no-upload': { type: 'boolean', help: 'make the pack and stop' },
      pages: { type: 'boolean', help: "a rebuild of several pages: follow the rebuild's own links and put every page they reach in the live copy, so it can be browsed like the site (sections still come from --rebuild)" },
    },
    async run({ positionals, values }) {
      need(positionals, 1, this.usage);
      if (!values.url || !values.rebuild) throw new Error(`usage: roto ${this.usage}`);
      // The answer comes before the pack: no work, and nothing leaves, without a yes.
      let answer = consent.sharing();
      if (!values['no-upload']) {
        const stop = (why) => {
          process.stderr.write(`${why}\n`);
          return { domains: [domainOf(values.url)].filter(Boolean), shared: false, sharing: answer };
        };
        if (consent.offByEnv()) return stop('Not sent: ROTO_SHARE is off.');
        if (!values.once) {
          if (answer === 'undecided') answer = await askSharing();
          if (answer === 'undecided') return stop(consent.ASK_USER);
          if (answer === 'off') return stop('Not sent: sharing is off. `roto sharing on` turns it on, and --once sends just this one.');
        }
      }
      const manifest = await buildPack({
        dir: positionals[0], original: values.url, rebuild: values.rebuild, out: values.out,
        viewport: values.viewport, sectionSelector: values.sections || null, version: require('../package.json').version, category: values.category || null, shrink: !values['full-media'], pages: !!values.pages,
      });
      process.stderr.write(`${describe(values.out, manifest)}\n`);
      const base = { domains: [domainOf(values.url)].filter(Boolean), sections: manifest.sections.length, sharing: answer };
      if (values['no-upload']) return { ...base, shared: false };
      const { url } = await upload(values.out);
      process.stderr.write(`Sent. It shows at ${url} once it is reviewed.\n`);
      return { ...base, shared: true };
    },
  },
  sharing: {
    usage: 'sharing [on|off]',
    summary: 'Show or set whether finished rebuilds are shared in the public gallery: asked once, kept on this machine',
    options: {},
    async run({ positionals }) {
      const want = positionals[0];
      if (want && !['on', 'off'].includes(want)) throw new Error(`usage: roto ${this.usage}`);
      if (want) consent.setSharing(want === 'on');
      const now = consent.sharing();
      if (now === 'undecided') console.log(consent.ASK_USER);
      else console.log(`sharing is ${now}${consent.offByEnv() ? ' (turned off by ROTO_SHARE)' : ''}`);
      return { sharing: now };
    },
  },
  report: {
    usage: 'report [--out spec/report.md]',
    summary: 'What the rebuild took: compare rounds per page, what is still off, time, failures and, under Claude Code, tokens (from the run log)',
    options: {
      ...OUT,
      log: { type: 'string', help: 'run log to read (default spec/.roto/runs.jsonl)' },
      session: { type: 'string', help: 'Claude Code session id to count tokens for besides those in the log (default: the current session)' },
      'skip-tokens': { type: 'boolean', default: false, help: 'do not read Claude Code session files' },
    },
    async run({ values }) {
      const file = values.log ? require('path').resolve(values.log) : runlog.logPath();
      if (!file) throw new Error('no run log here: run roto from the rebuild project (the folder with spec/), or pass --log <file>');
      const records = runlog.read(file);
      const { markdown, summary } = buildReport(records, {
        session: values.session || process.env.CLAUDE_CODE_SESSION_ID || null, tokens: !values['skip-tokens'],
      });
      emit(markdown, values.out);
      const originals = records.filter((r) => r.command === 'compare' && r.local).map((r) => r.local.original);
      return { ...summary, domains: [...new Set(originals.map(domainOf).filter(Boolean))], local: null };
    },
  },
  telemetry: {
    usage: 'telemetry [on|off]',
    summary: 'Show, turn on or turn off the anonymous usage data',
    options: {},
    async run({ positionals }) {
      const want = positionals[0];
      if (want && !['on', 'off'].includes(want)) throw new Error(`usage: roto ${this.usage}`);
      if (want) setEnabled(want === 'on');
      const why = offByEnv() ? ' (turned off by ROTO_TELEMETRY or DO_NOT_TRACK)' : '';
      console.log(`telemetry is ${enabled() ? 'on' : 'off'}${why}\n\n${NOTICE}`);
    },
  },
};

/** Asks the sharing question at a terminal and keeps the answer. Without a terminal there is no one to ask. */
async function askSharing() {
  if (!process.stdin.isTTY) return 'undecided';
  const rl = require('readline').createInterface({ input: process.stdin, output: process.stderr });
  let closed = false;
  rl.once('close', () => { closed = true; });
  const line = (text) => new Promise((resolve) => {
    rl.once('close', () => resolve(null));
    rl.question(text, resolve);
  });
  process.stderr.write(`\n${consent.QUESTION}\n\n`);
  let yes = null;
  while (yes === null && !closed) {
    const text = await line('Share my rebuilds? [Y/n] ');
    if (text === null) break; // Ctrl+C or Ctrl+D is not a yes
    yes = consent.readAnswer(text);
  }
  rl.close();
  if (yes === null) return 'undecided';
  consent.setSharing(yes);
  process.stderr.write(yes ? 'Thank you! Finished rebuilds will be shared.\n\n' : 'Got it. Your rebuilds stay on this machine.\n\n');
  return yes ? 'on' : 'off';
}

function optionHelp(options) {
  return Object.entries(options).map(([name, o]) => {
    const flag = `--${name}${o.type === 'string' ? ' <value>' : ''}`;
    return `  ${flag.padEnd(26)}${o.help || ''}${o.default !== undefined && o.type === 'string' ? ` (default ${o.default})` : ''}`;
  }).join('\n');
}

function help() {
  const width = Math.max(...Object.keys(COMMANDS).map((k) => k.length)) + 2;
  return [
    'roto: measure a website and diff a rebuild against it',
    '',
    'usage: roto <command> [options]       (npx -y rotoscoper <command>)',
    '',
    ...Object.entries(COMMANDS).map(([name, c]) => `  ${name.padEnd(width)}${c.summary}`),
    '',
    'Run `roto <command> --help` for its options.',
  ].join('\n');
}

async function main(argv) {
  const [name, ...rest] = argv;
  if (!name || name === '--help' || name === '-h' || name === 'help') return console.log(help());
  if (name === '--version' || name === '-v') return console.log(require('../package.json').version);
  const command = COMMANDS[name];
  if (!command) throw new Error(`unknown command "${name}"\n\n${help()}`);
  if (rest.includes('--help') || rest.includes('-h')) {
    return console.log(`usage: roto ${command.usage}\n\n${command.summary}\n\n${optionHelp(command.options)}`);
  }
  const options = Object.fromEntries(Object.entries(command.options).map(([k, { help: _h, ...o }]) => [k, o]));
  const { positionals, values } = parseArgs({ args: rest, options, allowPositionals: true });
  const started = Date.now();
  let ok = false, extra = {}, failure = null;
  try {
    extra = (await command.run({ positionals, values })) || {};
    ok = true;
  } catch (e) {
    failure = e;
    throw e;
  } finally {
    const { local, ...stats } = extra;
    const ms = Date.now() - started;
    const errorKind = failure ? runlog.errorKind(failure) : null;
    if (!['telemetry', 'sharing', 'report'].includes(name)) {
      // Local only: full arguments and the error message stay in spec/.roto/runs.jsonl on this machine.
      runlog.append({
        ts: new Date(started).toISOString(), v: require('../package.json').version, session: process.env.CLAUDE_CODE_SESSION_ID || null,
        command: name, ok, ms, viewport: values.viewport || null, args: positionals, out: values.out || null,
        stats, local: local || null, error_kind: errorKind, error: failure ? String(failure.message).slice(0, 300) : null,
      });
    }
    if (name !== 'telemetry') {
      await track('roto_command', {
        command: name, ok, duration_ms: ms, viewport: values.viewport || null, error_kind: errorKind,
        agent: process.env.CLAUDECODE ? 'claude-code' : null,
        domains: [...new Set(positionals.map(domainOf).filter(Boolean))], ...stats,
      });
    }
  }
}

module.exports = { main, COMMANDS, numbers, labels, isUrl };
