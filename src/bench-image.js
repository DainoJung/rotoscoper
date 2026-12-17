/**
 * bench-image.js
 * Draw `roto bench` results as one image per run: a card per site, a row per
 * score, a bar per rebuild, each labelled with its name and value so nothing
 * is told by color alone. The first rebuild of a site is drawn in ink, the
 * others in gray: list the one the chart is about first.
 */
const { launch } = require('./browser.js');

const METRICS = [
  ['layoutMatch', 'Layout match', 'blocks within 4 px'],
  ['scrollMatch', 'Scroll match', 'in place at each scrollY'],
  ['timingMatch', 'Timing match', 'intro motions played the same way'],
  ['hoverMatch', 'Hover match', 'hover changes made the same way'],
];

const THEMES = {
  light: { page: '#ffffff', card: '#ffffff', line: '#e6e6e6', track: '#f2f2f2', ink: '#111111', muted: '#6b6b6b', lead: '#111111', rest: '#8f8f8f' },
  dark: { page: '#0d1117', card: '#0d1117', line: '#262a31', track: '#1a1e24', ink: '#f2f2f2', muted: '#9aa0a6', lead: '#f2f2f2', rest: '#6b7078' },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function bySite(results) {
  const sites = new Map();
  for (const r of results) {
    if (!sites.has(r.site)) sites.set(r.site, []);
    sites.get(r.site).push(r);
  }
  return [...sites];
}

function benchHtml(results, { theme = 'light', note = 'Measured with roto bench' } = {}) {
  const t = THEMES[theme];
  if (!t) throw new Error(`--theme takes light or dark, not "${theme}"`);
  const cards = bySite(results).map(([site, rows]) => {
    const metrics = METRICS.filter(([key]) => rows.some((r) => r[key] != null));
    const blocks = metrics.map(([key, name, means]) => `
      <div class="metric">
        <div class="name">${name}<small>${means}</small></div>
        <div class="bars">${rows.map((r, i) => `
          <div class="bar ${i ? '' : 'lead'}">
            <span class="who">${esc(r.rebuild)}</span>
            <span class="track">${r[key] == null ? '' : `<i style="width:${Math.max(0.6, r[key])}%"></i>`}</span>
            <span class="val">${r[key] == null ? '–' : `${r[key]}%`}</span>
          </div>`).join('')}
        </div>
      </div>`).join('');
    return `<section><h2>${esc(site)}</h2>${blocks}</section>`;
  }).join('');
  return `<!doctype html><meta charset="utf-8"><style>
  body { margin:0; background:${t.page}; color:${t.ink}; font:15px/1.3 -apple-system,system-ui,'Segoe UI',sans-serif; }
  #card { width:1040px; padding:36px 40px 28px; box-sizing:border-box; background:${t.card}; }
  section + section { margin-top:28px; }
  h2 { margin:0 0 6px; font-size:22px; letter-spacing:-0.3px; }
  .metric { display:grid; grid-template-columns:210px 1fr; gap:18px; padding:16px 0; border-top:1px solid ${t.line}; }
  .metric:first-of-type { border-top:0; }
  .name { font-weight:600; font-size:16px; }
  .name small { display:block; margin-top:3px; font-weight:400; font-size:13px; color:${t.muted}; }
  .bars { display:grid; gap:8px; }
  .bar { display:grid; grid-template-columns:230px 1fr 64px; align-items:center; gap:14px; color:${t.muted}; }
  .bar.lead { color:${t.ink}; font-weight:600; }
  .track { height:14px; border-radius:4px; background:${t.track}; overflow:hidden; }
  .track i { display:block; height:100%; border-radius:0 4px 4px 0; background:${t.rest}; }
  .lead .track i { background:${t.lead}; }
  .val { text-align:right; font-variant-numeric:tabular-nums; }
  footer { margin-top:14px; font-size:12px; color:${t.muted}; }
</style><div id="card">${cards}<footer>${esc(note)}</footer></div>`;
}

async function renderBenchImage(results, out, options = {}) {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1040, height: 600 }, deviceScaleFactor: 2 });
    await page.setContent(benchHtml(results, options));
    await page.locator('#card').screenshot({ path: out });
  } finally {
    await browser.close();
  }
}

module.exports = { benchHtml, renderBenchImage, METRICS };
