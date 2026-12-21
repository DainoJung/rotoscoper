// Renders og.html to ../mori-og.png at 1200x630: node assets/brand/og/render.js
// Then put it where the gallery serves /og.png from:
//   cd gallery && npx wrangler r2 object put rotoscoper-gallery/brand/og.png --file ../assets/brand/mori-og.png --content-type image/png --remote
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('file://' + path.join(__dirname, 'og.html'), { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(__dirname, '..', 'mori-og.png') });
  await browser.close();
})();
