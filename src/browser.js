/**
 * browser.js
 * One headless Chromium per command, opened at a named or WxH viewport.
 * Chromium is downloaded on first use, so `npx rotoscoper` works
 * without a separate `playwright install`.
 */
const path = require('path');
const { spawnSync } = require('child_process');

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, mobile: false },
  tablet: { width: 810, height: 1080, mobile: true },
  phone: { width: 390, height: 844, mobile: true },
};

function parseViewport(value = 'desktop') {
  if (VIEWPORTS[value]) return { name: value, ...VIEWPORTS[value] };
  const m = String(value).match(/^(\d+)x(\d+)$/);
  if (!m) throw new Error(`--viewport takes desktop, tablet, phone or WIDTHxHEIGHT, not "${value}"`);
  const width = +m[1], height = +m[2];
  return { name: value, width, height, mobile: width < 1024 };
}

function installChromium() {
  const cli = path.join(path.dirname(require.resolve('playwright/package.json')), 'cli.js');
  process.stderr.write('Downloading Chromium for the first run…\n');
  const r = spawnSync(process.execPath, [cli, 'install', 'chromium'], { stdio: ['ignore', 2, 2] });
  if (r.status !== 0) throw new Error('Could not download Chromium: run `npx playwright install chromium` and try again');
}

async function launch() {
  const { chromium } = require('playwright');
  try {
    return await chromium.launch();
  } catch (e) {
    if (!/Executable doesn't exist|playwright install/i.test(e.message)) throw e;
    installChromium();
    return chromium.launch();
  }
}

// Takes what a selector names out of every page of the context. Before the page's own scripts, so a banner that comes up
// later never shows; a sheet made in script passes a strict CSP.
async function hideOnLoad(context, hide) {
  if (!hide) return;
  await context.addInitScript((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }, `${hide}{display:none!important}`);
  // A widget in a shadow root can say `:host{display:block!important}`, which beats any rule of the page: it is taken out instead.
  await context.addInitScript((selector) => {
    setInterval(() => {
      for (const e of document.querySelectorAll(selector)) if (e.localName.includes('-') && getComputedStyle(e).display !== 'none') e.remove();
    }, 150);
  }, hide);
}

// "click <what>; hover <what>; press <key>; wait <ms>", for a state behind a click, such as an open menu. <what> is a CSS
// selector or text=Words; a click on words fits a page whose markup is not known.
async function doSteps(page, steps) {
  const at = page.url().split('#')[0];
  for (const step of String(steps || '').split(';').map((s) => s.trim()).filter(Boolean)) {
    const [, verb, rest] = step.match(/^(\w+)\s*(.*)$/) || [];
    if (verb === 'wait') await page.waitForTimeout(+rest || 500);
    else if (verb === 'press') await page.keyboard.press(rest);
    else if (verb === 'click' || verb === 'hover') {
      // text=Issue means the element that says just that, before one that only holds it ("Issues").
      const word = (rest.match(/^text=([^"'/].*)$/) || [])[1];
      const exact = word ? page.locator(`text=${JSON.stringify(word)}`).filter({ visible: true }).first() : null;
      const seen = exact && (await exact.count()) ? exact : page.locator(rest).filter({ visible: true }).first();
      try { await seen[verb]({ timeout: 10000 }); } catch (e) {
        const there = /Timeout/.test(e.message) && (await seen.count()) > 0;
        const at = there && verb === 'hover' ? await seen.boundingBox() : null;
        // It never holds still (a marquee): the pointer goes to where it is now.
        if (at) await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 2 });
        else throw new Error(`--do: could not ${verb} "${rest}" on ${page.url()}: ${there ? 'it is there, but for 10 s it kept moving or something lay over it' : /Timeout/.test(e.message) ? 'nothing seen by that name' : e.message.split('\n')[0]}`);
      }
      await page.waitForTimeout(600);
    } else throw new Error(`--do takes click, hover, press and wait, not "${step}"`);
  }
  if (page.url().split('#')[0] !== at) process.stderr.write(`--do led from ${at} to ${page.url()}: "text=" may have found a link there. Name the element more closely, such as [role=tab]:has-text("Voice").\n`);
}

// `storageState` is a Playwright storage state file (cookies and local storage), for pages behind a login.
async function openPage(browser, url, { viewport = 'desktop', waitMs = 1500, waitUntil = 'load', beforeGoto = null, storageState = null, hide = null, steps = null } = {}) {
  const vp = parseViewport(viewport);
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.mobile,
    hasTouch: vp.mobile,
    ...(storageState ? { storageState } : {}),
  });
  await hideOnLoad(context, hide);
  const page = await context.newPage();
  if (beforeGoto) beforeGoto(page);
  // On a busy machine a tab can hang where the next try is quick.
  try { await page.goto(url, { waitUntil, timeout: 40000 }); } catch (e) { if (!/Timeout/.test(e.message)) throw e; await page.goto(url, { waitUntil, timeout: 60000 }); }
  if (waitMs) await page.waitForTimeout(waitMs);
  if (steps) await doSteps(page, steps);
  return page;
}

async function withPages(urls, options, fn) {
  const browser = await launch();
  try {
    const results = [];
    for (const url of urls) {
      const page = await openPage(browser, url, options);
      results.push(await fn(page, url));
      await page.context().close();
    }
    return results;
  } finally {
    await browser.close();
  }
}

module.exports = { VIEWPORTS, parseViewport, launch, hideOnLoad, openPage, withPages };
