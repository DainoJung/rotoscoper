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
 * The page is scrolled from outside (`scrollPage`), one step per call, so a
 * very long page never holds one `page.evaluate` open long enough to time out.
 * Each section is held as a live element from the moment it is found, so an
 * element the page inserts above it while scrolling cannot move it to another
 * section's place; only a section the page replaced is looked up again by path.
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

// Takes `{ path, maxBlocks }` from `page.evaluate`, or the section itself and
// `{ maxBlocks }` from an element handle's `evaluate`.
function measureSection(a, b) {
  const own = a instanceof Element;
  const { path = [], maxBlocks = 45, ignore = null } = (own ? b : a) || {};
  const s = own ? a : path.reduce((e, i) => (e ? e.children[i] : null), document.body);
  if (!s) return '';
  const W = innerWidth;
  const isBlock = (e, st) =>
    (parseFloat(st.borderRadius) >= 8 &&
      (st.backgroundColor !== 'rgba(0, 0, 0, 0)' || (st.borderStyle !== 'none' && parseFloat(st.borderWidth) > 0) || st.backgroundImage !== 'none')) ||
    /^H[1-3]$/.test(e.tagName) || e.tagName === 'IMG' || e.tagName === 'VIDEO';
  const r = s.getBoundingClientRect();
  const y0 = r.y + scrollY;
  // A plain <section> goes by its heading, so rows of a table can be told apart.
  const heading = s.querySelector('h1, h2, h3');
  const title = heading ? (heading.innerText || '').replace(/[\s|]+/g, ' ').trim().slice(0, 40) : '';
  const name = s.getAttribute('data-framer-name') || s.id || s.getAttribute('aria-label') || title || s.tagName;
  const out = [`\n## ${name} — y${Math.round(y0)} h${Math.round(r.height)}`];
  const seen = new Set();
  let room = maxBlocks;
  for (const e of s.querySelectorAll('*')) {
    if (ignore && e.closest(ignore)) continue;
    const q = e.getBoundingClientRect();
    if (q.width < 40 || q.height < 16 || q.width > W - 10) continue;
    const st = getComputedStyle(e);
    // Neither is seen: a caption of another tab, and the 1px picture that holds a lazy image's place.
    if (st.visibility === 'hidden' || (e.tagName === 'IMG' && /^data:image\/gif/.test(e.currentSrc || e.src))) continue;
    if (!isBlock(e, st)) continue;
    const key = `${Math.round(q.x)},${Math.round(q.y + scrollY - y0)},${Math.round(q.width)}x${Math.round(q.height)}`;
    if (seen.has(key)) continue;
    // A heading is always kept: a wall of images before it must not push it past the limit.
    if (room <= 0 && !/^H[1-3]$/.test(e.tagName)) continue;
    room--;
    seen.add(key);
    const label = () => (e.getAttribute('aria-label') || e.innerText).replace(/\s+/g, ' ').trim().slice(0, 30);
    const font = /^H[1-6]$/.test(e.tagName)
      ? ` fs${st.fontSize} lh${st.lineHeight} ls${st.letterSpacing} wt${st.fontWeight}${st.fontVariationSettings && st.fontVariationSettings !== 'normal' ? ` fv${st.fontVariationSettings.replace(/["']/g, '').replace(/,\s*/g, ',').replace(/\s+/g, '=')}` : ''} "${label()}"`
      : '';
    out.push(`${e.tagName} ${key} r${Math.min(9999, Math.round(parseFloat(st.borderRadius) || 0))}${font}`);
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

// Scrolls the page top to bottom from outside, one short call a step, then back to the top.
// It goes all the way to the bottom and waits there, and the bottom is read again at each step,
// so content that mounts on the way or at the end is passed too, up to `maxSteps` (an endless feed stops there).
async function scrollPage(page, { step = 600, waitMs = 250, maxSteps = 2000 } = {}) {
  for (let y = 0, waited = -1, n = 0; n < maxSteps; n++) {
    const bottom = await page.evaluate((yy) => {
      scrollTo(0, yy);
      return Math.max(0, document.documentElement.scrollHeight - innerHeight);
    }, y);
    if (y >= bottom && waited === y) break;
    await page.waitForTimeout(waitMs);
    waited = y;
    y = Math.min(y + step, bottom);
  }
  await page.evaluate(() => scrollTo(0, 0));
}

async function measure(page, { sectionSelector = null, settleMs = 1000, maxBlocks = 45, minWidthRatio = 0.5, ignore = null } = {}) {
  await scrollPage(page);
  const { paths, header } = await page.evaluate(findSections, { sectionSelector, minWidthRatio });
  // Held before any further scrolling, while the paths still point at the sections found.
  const held = await page.evaluateHandle((list) => list.map((p) => p.reduce((e, i) => (e ? e.children[i] : null), document.body)), paths);
  const out = [header];
  for (const [i, path] of paths.entries()) {
    let el = await held.evaluateHandle((list, n) => list[n], i);
    if (!(await el.evaluate((s) => Boolean(s && s.isConnected)))) {
      await el.dispose();
      el = await page.evaluateHandle((p) => p.reduce((e, n) => (e ? e.children[n] : null), document.body), path);
    }
    const found = await el.evaluate((s) => {
      if (!s) return false;
      scrollTo(0, s.getBoundingClientRect().top + scrollY);
      return true;
    });
    if (!found) {
      await el.dispose();
      continue;
    }
    await page.waitForTimeout(settleMs);
    out.push(await el.evaluate(measureSection, { maxBlocks, ignore }));
    await el.dispose();
  }
  await held.dispose();
  await page.evaluate(() => scrollTo(0, 0));
  return out.join('\n');
}

module.exports = { findSections, measureSection, scrollThrough, scrollPage, measure };
