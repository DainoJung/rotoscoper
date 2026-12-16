/**
 * responsive-frame.js
 * Measure tablet / phone layouts without resizing the browser window:
 * load the target page inside an iframe of a fixed width and run
 * section-geometry inside that frame.
 *
 * Prefer `page.setViewportSize(BREAKPOINTS[i])` when your tool has it
 * (Playwright, Aside REPL): the page then sees a real viewport. Device
 * emulation (Playwright `devices`, Aside `page.emulate`) also sets touch and
 * pixel ratio, which an iframe in a desktop window never reports.
 * Use this iframe route when you can only run code inside one window.
 *
 * Works when the target allows being framed (no X-Frame-Options / CSP
 * frame-ancestors block). The simplest way to satisfy same-origin is to
 * open any URL on the target origin first (even a 404 page) and replace
 * its document with the iframe host.
 *
 * Playwright example:
 *   await page.goto('https://target.example/any-404-path');
 *   const frame = await loadFrame(page, 810, 1080, 'https://target.example/about');
 *   await frame.evaluate(scrollThrough);
 *   const dump = await frame.evaluate(sectionGeometry);
 */
async function loadFrame(page, width, height, url, waitMs = 6500) {
  await page.evaluate(([w, h, u]) => {
    let f = document.getElementById('measure-frame');
    if (!f) {
      document.open();
      document.write('<body style="margin:0"><iframe id="measure-frame" style="border:0"></iframe></body>');
      document.close();
      f = document.getElementById('measure-frame');
    }
    f.style.width = w + 'px';
    f.style.height = h + 'px';
    f.src = u;
  }, [width, height, url]);
  await page.waitForTimeout(waitMs);
  // pick the frame whose innerWidth equals the requested width
  for (const fr of page.frames()) {
    try {
      if ((await fr.evaluate(() => innerWidth)) === width) return fr;
    } catch (_) { /* cross-origin or detached */ }
  }
  return null;
}

// Typical breakpoints worth measuring: desktop 1440x900, tablet 810x1080, phone 390x844.
const BREAKPOINTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 810, height: 1080 },
  { name: 'phone', width: 390, height: 844 },
];

if (typeof module !== 'undefined') module.exports = { loadFrame, BREAKPOINTS };
