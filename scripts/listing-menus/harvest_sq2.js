const { chromium } = require(process.env.PW);
const fs = require('fs');
(async () => {
  const [, , list, outdir] = process.argv;
  const rows = fs.readFileSync(list, 'utf8').trim().split('\n').map(l => l.split('\t'));
  const browser = await chromium.launch({ executablePath: process.env.EXE });
  const ctx = await browser.newContext({ locale: 'en-GB', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  for (const [id, url] of rows) {
    const out = `${outdir}/${id}.json`; if (fs.existsSync(out)) continue;
    const page = await ctx.newPage(); const rec = { id, url };
    try {
      const o = new URL(url).origin;
      await page.goto(o + '/s/appointments', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(3500);
      for (const t of ['Accept all','Accept All','Agree','Consent','Allow all']) { await page.getByRole('button',{name:t}).first().click({timeout:800}).catch(()=>{}); }
      await page.waitForTimeout(1500);
      rec.final = page.url(); rec.title = await page.title();
      rec.cards = await page.evaluate(() => [...document.querySelectorAll('.service-card')].map(c => {
        const cc = c.closest('.category-content'); let cat = null;
        if (cc) { let e = cc.previousElementSibling; while (e && !cat) { const h = e.matches('h1,h2,h3,h4') ? e : e.querySelector('h1,h2,h3,h4'); if (h && h.textContent.trim()) cat = h.textContent.trim(); e = e.previousElementSibling; break; } }
        return { cat, name: (c.querySelector('.w-product-title') || {}).textContent, desc: (c.querySelector('.w-product-description') || {}).textContent || null,
          spans: [...c.querySelectorAll('.flex-container span.text-component, .flex-container > span')].map(s => s.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean), all: c.innerText.replace(/\s+/g, ' ').trim() };
      }));
      rec.text = (await page.evaluate(() => document.body.innerText)).slice(0, 40000);
    } catch (e) { rec.error = String(e).slice(0, 160); }
    fs.writeFileSync(out, JSON.stringify(rec)); await page.close(); await new Promise(r => setTimeout(r, 2000));
  }
  await browser.close();
})();
