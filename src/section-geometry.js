/**
 * section-geometry.js
 * Dump top-level sections and the main blocks inside each section:
 * position (x, y relative to section top), size, border radius, font size.
 *
 * `measure(page)` scrolls through the page once so lazy content mounts, then
 * scrolls each section into view and lets it settle before measuring it.
 * Entrance effects that replay go back to their start state once they leave
 * the viewport, so a section is only measured while it is on screen.
 *
 * Sections are found by following the element that holds most of the page
 * height down to where it splits into blocks (wrappers with display:contents
 * are looked through) and are told apart by layout size, not on-screen size,
 * so an entrance effect that shrinks a section does not hide it.
 *
 * The in-page parts (`findSections`, `measureSection`, `scrollThrough`) are
 * self-contained and can be passed to any Playwright-compatible `page.evaluate`.
 */
function findSections(opts = {}) {
  const { minWidthRatio = 0.5, minSectionHeight = 120, sectionSelector = null } = opts;
  const W = innerWidth;
  const size = (e) => {
    if (e instanceof HTMLElement) return [e.offsetWidth, e.offsetHeight];
    const r = e.getBoundingClientRect();
    return [r.width, r.height];
  };
  const kids = (e) => [...e.children].flatMap((c) => {
    const st = getComputedStyle(c);
    if (st.display === 'contents') return kids(c);
    if (st.display === 'none' || st.position === 'fixed' || st.position === 'absolute') return [];
    const [w, h] = size(c);
    return w >= W * minWidthRatio && h > minSectionHeight ? [c] : [];
  });
  const split = (e) => {
    const list = kids(e);
    const total = list.reduce((n, c) => n + size(c)[1], 0);
    return list.flatMap((c) => (size(c)[1] > total * 0.6 && kids(c).length ? split(c) : [c]));
  };
  const sections = sectionSelector ? [...document.querySelectorAll(sectionSelector)] : split(document.body);
  const pathOf = (e) => {
    const path = [];
    for (let n = e; n && n !== document.body; n = n.parentElement) path.unshift([...n.parentElement.children].indexOf(n));
    return path;
  };
  return { paths: sections.map(pathOf), header: `viewport ${W}x${innerHeight}, page height ${document.documentElement.scrollHeight}` };
}

function measureSection({ path, maxBlocks = 45 }) {
  const s = path.reduce((e, i) => (e ? e.children[i] : null), document.body);
  if (!s) return '';
  const W = innerWidth;
  const isBlock = (e, st) =>
    (parseFloat(st.borderRadius) >= 8 &&
      (st.backgroundColor !== 'rgba(0, 0, 0, 0)' || st.borderStyle !== 'none' || st.backgroundImage !== 'none')) ||
    /^H[1-3]$/.test(e.tagName) || e.tagName === 'IMG' || e.tagName === 'VIDEO';
  const r = s.getBoundingClientRect();
  const y0 = r.y + scrollY;
  const name = s.getAttribute('data-framer-name') || s.id || s.getAttribute('aria-label') || s.tagName;
  const out = [`\n## ${name} — y${Math.round(y0)} h${Math.round(r.height)}`];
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
    if (seen.size >= maxBlocks) break;
  }
  return out.join('\n');
}

async function scrollThrough(opts = {}) {
  const { step = 600, waitMs = 250 } = opts;
  const H = document.documentElement.scrollHeight;
  for (let y = 0; y < H; y += step) {
    scrollTo(0, y);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  scrollTo(0, 0);
}

async function measure(page, { sectionSelector = null, settleMs = 1000, maxBlocks = 45, minWidthRatio = 0.5 } = {}) {
  await page.evaluate(scrollThrough, {});
  const { paths, header } = await page.evaluate(findSections, { sectionSelector, minWidthRatio });
  const out = [header];
  for (const path of paths) {
    await page.evaluate((p) => {
      const s = p.reduce((e, i) => (e ? e.children[i] : null), document.body);
      if (s) scrollTo(0, s.getBoundingClientRect().top + scrollY);
    }, path);
    await page.waitForTimeout(settleMs);
    out.push(await page.evaluate(measureSection, { path, maxBlocks }));
  }
  await page.evaluate(() => scrollTo(0, 0));
  return out.join('\n');
}

module.exports = { findSections, measureSection, scrollThrough, measure };
