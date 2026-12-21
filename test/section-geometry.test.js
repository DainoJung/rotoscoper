process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const { chromium } = require('playwright');
const { measure, scrollPage } = require('../src/section-geometry.js');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

async function pageWith(html) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.setContent(html);
  return page;
}

const section = (id) => `<section id="${id}" style="height:900px;margin:0"><h2 style="margin:0">${id}</h2></section>`;

test('scrollPage passes a very long page in short calls and reaches content that mounts on the way', async () => {
  const page = await pageWith(`<body style="margin:0">
    <div id="list" style="height:200000px"></div>
    <script>
      window.deepest = 0;
      addEventListener('scroll', () => {
        deepest = Math.max(deepest, scrollY + innerHeight);
        if (scrollY + innerHeight > document.documentElement.scrollHeight - 100 && !document.getElementById('more')) {
          document.body.insertAdjacentHTML('beforeend', '<div id="more" style="height:3000px"></div>');
        }
      });
    </script></body>`);
  await scrollPage(page, { step: 4000, waitMs: 30 });
  const { deepest, height, top } = await page.evaluate(() => ({ deepest, height: document.documentElement.scrollHeight, top: scrollY }));
  assert.strictEqual(height, 203000);
  assert.ok(deepest >= height - 4000, `reached ${deepest} of ${height}`);
  assert.strictEqual(top, 0);
  await page.close();
});

test('measure keeps each section when the page inserts an element at the start of <body> mid-measure', async () => {
  // The third section, seen a second time (once while scrolling through, once when measure scrolls to it),
  // puts a banner first in <body>, shifting every section's index by one.
  const page = await pageWith(`<body style="margin:0">${['one', 'two', 'three', 'four'].map(section).join('')}
    <script>
      let seen = 0;
      new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting) || ++seen !== 2) return;
        document.body.insertAdjacentHTML('afterbegin', '<div style="height:60px">banner</div>');
      }).observe(document.getElementById('three'));
    </script></body>`);
  const dump = await measure(page, { settleMs: 150 });
  const names = [...dump.matchAll(/^## (\S+)/gm)].map((m) => m[1]);
  assert.deepStrictEqual(names, ['one', 'two', 'three', 'four']);
  await page.close();
});
