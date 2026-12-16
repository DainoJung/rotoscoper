/**
 * hover-probe.js
 * Hover a point and report which computed styles changed inside the
 * hovered card: transform, opacity, background, color, box-shadow, filter.
 *
 * The card is resolved once, before hovering, and marked, so an overlay
 * that appears on hover cannot swap the card being compared. Nodes are
 * matched by their path inside the card, so nodes that appear or vanish
 * on hover are reported as added/removed instead of shifting the rest.
 *
 * Playwright / Aside REPL example:
 *   console.log(await hoverProbe(page, { scrollY: 1200, x: 600, y: 300 }));
 *
 * Output lines look like:
 *   0.1|DIV|none|0.25|rgb(20, 20, 20)|...
 *      -> 0.1|DIV|none|0.9|rgb(20, 20, 20)|...
 * (path | tag | transform | opacity | background | color | shadow | filter)
 */
async function hoverProbe(page, { scrollY, x, y, settleMs = 1200, maxNodes = 80, minRadius = 16, minWidth = 150 }) {
  await page.evaluate((yy) => window.scrollTo(0, yy), scrollY);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(settleMs);

  await page.evaluate(([x, y, minRadius, minWidth]) => {
    document.querySelectorAll('[data-hover-probe]').forEach((e) => e.removeAttribute('data-hover-probe'));
    const el = document.elementFromPoint(x, y);
    let card = el;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (parseFloat(s.borderRadius) >= minRadius && p.offsetWidth > minWidth) { card = p; break; }
    }
    card.setAttribute('data-hover-probe', '');
  }, [x, y, minRadius, minWidth]);

  const snap = () => page.evaluate((maxNodes) => {
    const card = document.querySelector('[data-hover-probe]');
    const out = {};
    const walk = (e, path) => {
      if (Object.keys(out).length >= maxNodes) return;
      const s = getComputedStyle(e);
      out[path] = [path, e.tagName, s.transform.slice(0, 50), s.opacity, s.backgroundColor,
        s.color, s.boxShadow.slice(0, 40), s.filter].join('|');
      [...e.children].forEach((c, i) => walk(c, `${path}.${i}`));
    };
    walk(card, '0');
    return out;
  }, maxNodes);

  const before = await snap();
  await page.mouse.move(x, y, { steps: 4 });
  await page.waitForTimeout(settleMs);
  const after = await snap();
  await page.mouse.move(5, 5);

  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .map((k) => {
      if (!(k in after)) return `${before[k]}\n   -> removed`;
      if (!(k in before)) return `added\n   -> ${after[k]}`;
      return before[k] !== after[k] ? `${before[k]}\n   -> ${after[k]}` : null;
    })
    .filter(Boolean)
    .join('\n');
}

if (typeof module !== 'undefined') module.exports = { hoverProbe };
