// node render.js urls.tsv outdir  — each line: id<TAB>url. Saves outdir/<id>.json {url, final, title, text, ld}
const { chromium } = require(process.env.PW);
const fs = require('fs');
(async () => {
  const [, , list, outdir] = process.argv;
  const rows = fs.readFileSync(list, 'utf8').trim().split('\n').map(l => l.split('\t'));
  const browser = await chromium.launch(process.env.EXE ? { executablePath: process.env.EXE } : {});
  const ctx = await browser.newContext({ locale: 'en-GB', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  for (const [id, url] of rows) {
    const out = `${outdir}/${id}.json`;
    if (fs.existsSync(out)) continue;
    const page = await ctx.newPage();
    let rec = { id, url };
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(2500);
      rec.final = page.url();
      rec.title = await page.title();
      rec.text = await page.evaluate(() => document.body ? document.body.innerText : '');
      rec.ld = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent));
    } catch (e) { rec.error = String(e).slice(0, 200); }
    fs.writeFileSync(out, JSON.stringify(rec));
    await page.close();
    await new Promise(r => setTimeout(r, 1500));
  }
  await browser.close();
})();
