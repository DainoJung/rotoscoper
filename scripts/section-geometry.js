/**
 * section-geometry.js
 * Dump top-level sections and the main blocks inside each section:
 * position (x, y relative to section top), size, border radius, font size.
 *
 * Run in the page context:
 *   - Browser console: paste the function, then `sectionGeometry()`
 *   - Playwright:      await page.evaluate(sectionGeometry, { minWidthRatio: 0.9 })
 *
 * Tip: scroll through the whole page first so lazy/entrance-animated
 * elements are mounted (see `scrollThrough` below). Entrance effects that
 * replay go back to their start state when they leave the viewport, so
 * measure those sections while they are in view (docs/pitfalls.md).
 */
function sectionGeometry(opts = {}) {
  const {
    minWidthRatio = 0.9,   // a "section" spans at least this share of the viewport width
    minSectionHeight = 120,
    maxBlocksPerSection = 45,
    sectionSelector = null, // optional CSS selector if the site has clear section tags
  } = opts;

  const W = innerWidth;
  const isWide = (e) => {
    const r = e.getBoundingClientRect();
    return r.width >= W * minWidthRatio && r.height > minSectionHeight;
  };

  // 1) find sections
  let sections;
  if (sectionSelector) {
    sections = [...document.querySelectorAll(sectionSelector)];
  } else {
    const wide = [...document.querySelectorAll('body *')].filter(isWide);
    // keep the outermost wide elements that have at least 2 wide siblings
    sections = wide.filter((e) =>
      e.parentElement &&
      [...e.parentElement.children].filter(isWide).length >= 2 &&
      !wide.some((o) => o !== e && o.contains(e) &&
        o.parentElement && [...o.parentElement.children].filter(isWide).length >= 2));
  }

  // 2) blocks inside each section: cards (radius + fill/border/bg image), headings, media
  const isBlock = (e, st) =>
    (parseFloat(st.borderRadius) >= 8 &&
      (st.backgroundColor !== 'rgba(0, 0, 0, 0)' || st.borderStyle !== 'none' || st.backgroundImage !== 'none')) ||
    /^H[1-3]$/.test(e.tagName) || e.tagName === 'IMG' || e.tagName === 'VIDEO';

  const out = [`viewport ${W}x${innerHeight}, page height ${document.documentElement.scrollHeight}`];
  for (const s of sections) {
    const r = s.getBoundingClientRect();
    const y0 = r.y + scrollY;
    const name = s.getAttribute('data-framer-name') || s.id || s.getAttribute('aria-label') || s.tagName;
    out.push(`\n## ${name} — y${Math.round(y0)} h${Math.round(r.height)}`);
    const seen = new Set();
    for (const e of s.querySelectorAll('*')) {
      const q = e.getBoundingClientRect();
      if (q.width < 40 || q.height < 16 || q.width > W - 10) continue;
      const st = getComputedStyle(e);
      if (!isBlock(e, st)) continue;
      const key = `${Math.round(q.x)},${Math.round(q.y + scrollY - y0)},${Math.round(q.width)}x${Math.round(q.height)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const label = () => (e.getAttribute('aria-label') || e.innerText).replace(/\s+/g, ' ').trim().slice(0, 30);
      const font = /^H[1-6]$/.test(e.tagName)
        ? ` fs${st.fontSize} lh${st.lineHeight} ls${st.letterSpacing} "${label()}"`
        : '';
      out.push(`${e.tagName} ${key} r${Math.round(parseFloat(st.borderRadius) || 0)}${font}`);
      if (seen.size >= maxBlocksPerSection) break;
    }
  }
  return out.join('\n');
}

/** Scroll the page top→bottom so entrance animations / lazy content mount. */
async function scrollThrough(step = 600, waitMs = 250) {
  const H = document.documentElement.scrollHeight;
  for (let y = 0; y < H; y += step) {
    scrollTo(0, y);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  scrollTo(0, 0);
}

if (typeof module !== 'undefined') module.exports = { sectionGeometry, scrollThrough };
