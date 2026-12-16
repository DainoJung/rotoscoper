/**
 * hover-probe.js
 * Hover a point and report which computed styles changed inside the
 * hovered card: transform, opacity, background, color, box-shadow, filter.
 *
 * Playwright example:
 *   console.log(await hoverProbe(page, { scrollY: 8990, x: 600, y: 160 }));
 *
 * Output lines look like:
 *   12|DIV|none|0.25|rgb(43, 238, 25)|...
 *      -> 12|DIV|none|0.94|rgb(43, 238, 25)|...
 * (index | tag | transform | opacity | background | color | shadow | filter)
 */
async function hoverProbe(page, { scrollY, x, y, settleMs = 1200, maxNodes = 60 }) {
  await page.evaluate((yy) => window.scrollTo(0, yy), scrollY);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(settleMs);

  const snap = () => page.evaluate(([x, y, maxNodes]) => {
    const el = document.elementFromPoint(x, y);
    // climb to the nearest "card": rounded and reasonably large
    let card = el;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (parseFloat(s.borderRadius) >= 16 && p.offsetWidth > 150) { card = p; break; }
    }
    return [card, ...card.querySelectorAll('*')].slice(0, maxNodes).map((e, i) => {
      const s = getComputedStyle(e);
      return [i, e.tagName, s.transform.slice(0, 50), s.opacity, s.backgroundColor,
        s.color, s.boxShadow.slice(0, 40), s.filter].join('|');
    });
  }, [x, y, maxNodes]);

  const before = await snap();
  await page.mouse.move(x, y, { steps: 4 });
  await page.waitForTimeout(settleMs);
  const after = await snap();
  await page.mouse.move(5, 5);

  return before
    .map((line, i) => (after[i] !== line ? `${line}\n   -> ${after[i]}` : null))
    .filter(Boolean)
    .join('\n');
}

if (typeof module !== 'undefined') module.exports = { hoverProbe };
