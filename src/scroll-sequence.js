/**
 * scroll-sequence.js
 * Sample positions/sizes of chosen elements at fixed scrollY values.
 * Use it to compare scroll-driven scenes (sticky stages, flying cards,
 * parallax) between the original and your rebuild.
 *
 * Elements are chosen with a CSS selector string (no eval, so it works on
 * pages whose CSP blocks it) and keep their index in document order, so
 * the same element has the same #index at every scroll point. Without a
 * selector, every visible element is sampled, or with leavesOnly only what a
 * visitor sees (element-match.js).
 *
 * CLI: roto scroll <original> <rebuild> --points 0,450,900,1350,1800 --selector '#hero img, #hero h1'
 */
const { visibleElements } = require('./element-match.js');

async function scrollSequence(page, { points, selector = null, leavesOnly = false, minSize = 40, settleMs = 1300, limit = 8 }) {
  const rows = [];
  for (const y of points) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(settleMs);
    const found = await page.evaluate(visibleElements, { selector, leavesOnly, minSize, limit });
    rows.push(`${y}: ${found.map((e) => `#${e.i} ${e.x},${e.y},${e.w}`).join(' ')}`);
  }
  return rows.join('\n');
}

module.exports = { scrollSequence };
