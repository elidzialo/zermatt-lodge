// Page smoke check for the optimiser (6 Dec 2026): run against a local server of public/ before every push.
//   cd public && python3 -m http.server 8765 &   then   node scripts/check_pages.mjs http://localhost:8765 [extra paths...]
// Fails (exit 1) on a JS error, a sideways scroll at 390px, or a page without exactly one h1.
// It also opens the search box on pages that have one, because the 4 Dec script error only showed there.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'); // global install in the agent workspace

const base = (process.argv[2] || 'http://localhost:8765').replace(/\/$/, '');
const paths = ['/', '/stays', '/zermatt-lodge', '/kosher-homes', '/stays-in/prestwich', '/contractors',
  '/long-term-lets', '/hosts', '/become-a-host', '/guides', ...process.argv.slice(3)];

const browser = await chromium.launch();
let bad = 0;
for (const width of [390, 1280]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  for (const p of paths) {
    const errs = [];
    page.removeAllListeners('pageerror');
    page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
    const res = await page.goto(base + p, { waitUntil: 'load' }).catch(e => ({ status: () => 'ERR ' + e.message }));
    const opener = await page.$('.mpill, [data-open-search]');
    if (opener && await opener.isVisible().catch(() => false)) {
      await opener.click().catch(() => {});
      await page.waitForTimeout(300);
    }
    const info = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - window.innerWidth,
      h1: document.querySelectorAll('h1').length,
      noAlt: [...document.images].filter(i => !i.hasAttribute('alt')).length,
    }));
    const st = typeof res?.status === 'function' ? res.status() : '?';
    const fail = errs.length || (width === 390 && info.over > 1) || info.h1 !== 1 || (st !== 200 && st !== 304);
    if (fail) bad++;
    console.log(`${fail ? 'FAIL' : 'ok  '} ${width} ${p} status=${st} over=${info.over} h1=${info.h1} noAlt=${info.noAlt}${errs.length ? ' errors=' + JSON.stringify(errs) : ''}`);
  }
  await page.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
