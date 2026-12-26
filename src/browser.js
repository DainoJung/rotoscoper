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
}

// `storageState` is a Playwright storage state file (cookies and local storage), for pages behind a login.
async function openPage(browser, url, { viewport = 'desktop', waitMs = 1500, waitUntil = 'load', beforeGoto = null, storageState = null, hide = null } = {}) {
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
  await page.goto(url, { waitUntil, timeout: 60000 });
  if (waitMs) await page.waitForTimeout(waitMs);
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
