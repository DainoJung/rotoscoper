/**
 * scroll-sequence.js
 * Sample positions/sizes of chosen elements at fixed scrollY values.
 * Use it to compare scroll-driven scenes (sticky stages, flying cards,
 * parallax) between the original and your rebuild.
 *
 * Elements are chosen with a CSS selector string (no eval, so it works on
 * pages whose CSP blocks it) and keep their index in document order, so
 * the same element has the same #index at every scroll point.
 *
 * Playwright / Aside REPL example:
 *   const seq = await scrollSequence(page, {
 *     points: [0, 450, 900, 1350, 1800],
 *     selector: '#hero img, #hero h1',
 *   });
 *
 * Run the same call against the original and the rebuild, then diff.
 */
async function scrollSequence(page, { points, selector, minWidth = 40, minOpacity = 0.3, settleMs = 1300, limit = 8 }) {
  const rows = [];
  for (const y of points) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(settleMs);
    const sample = await page.evaluate(([sel, minWidth, minOpacity, limit]) => {
      const effOpacity = (e) => {
        let o = 1;
        for (let p = e; p && p !== document.body; p = p.parentElement) o *= +getComputedStyle(p).opacity;
        return o;
      };
      return [...document.querySelectorAll(sel)]
        .map((e, i) => ({ e, i, r: e.getBoundingClientRect() }))
        .filter(({ e, r }) => r.width >= minWidth && r.bottom > 0 && r.top < innerHeight && effOpacity(e) > minOpacity)
        .slice(0, limit)
        .map(({ i, r }) => `#${i} ${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}`)
        .join(' ');
    }, [selector, minWidth, minOpacity, limit]);
    rows.push(`${y}: ${sample}`);
  }
  return rows.join('\n');
}

if (typeof module !== 'undefined') module.exports = { scrollSequence };
