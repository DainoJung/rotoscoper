/**
 * scroll-sequence.js
 * Sample positions/sizes of chosen elements at fixed scrollY values.
 * Use it to compare scroll-driven scenes (sticky stages, flying cards,
 * parallax) between the original and your rebuild.
 *
 * Playwright example:
 *   const seq = await scrollSequence(page, {
 *     points: [0, 450, 900, 1350, 1800, 2300, 2800],
 *     pick: () => [...document.querySelectorAll('img')]
 *       .filter(i => i.getBoundingClientRect().width >= 40),
 *   });
 *
 * Run the same call against the original and the rebuild, then diff.
 */
async function scrollSequence(page, { points, pick, settleMs = 1300, limit = 6 }) {
  const rows = [];
  for (const y of points) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(settleMs); // let springs / smoothing settle
    const sample = await page.evaluate(([pickSrc, limit]) => {
      const pickFn = eval(`(${pickSrc})`);
      const effOpacity = (e) => {
        let o = 1;
        for (let p = e; p && p !== document.body; p = p.parentElement) o *= +getComputedStyle(p).opacity;
        return o;
      };
      return pickFn()
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.bottom > 0 && r.top < innerHeight && effOpacity(e) > 0.3;
        })
        .slice(0, limit)
        .map((e) => {
          const r = e.getBoundingClientRect();
          return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}`;
        })
        .join(' ');
    }, [pick.toString(), limit]);
    rows.push(`${y}: ${sample}`);
  }
  return rows.join('\n');
}

if (typeof module !== 'undefined') module.exports = { scrollSequence };
