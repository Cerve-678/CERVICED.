// node harvest_tail.js <mode:square|timely|phorest|generic> <list.tsv> <outdir>
const { chromium } = require(process.env.PW);
const fs = require('fs');
(async () => {
  const [, , mode, list, outdir] = process.argv;
  const rows = fs.readFileSync(list, 'utf8').trim().split('\n').map(l => l.split('\t'));
  const browser = await chromium.launch({ executablePath: process.env.EXE });
  const ctx = await browser.newContext({ locale: 'en-GB', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  for (const [id, url] of rows) {
    const out = `${outdir}/${id}.json`;
    if (fs.existsSync(out)) continue;
    const page = await ctx.newPage();
    const rec = { id, url, api: {} };
    page.on('response', async r => {
      const u = r.url();
      if (mode === 'phorest' && /phorest\.me\/api\/(services|service_categories|branches)\b/.test(u) && !u.includes('addons')) {
        try { rec.api[u.split('/api/')[1].split('?')[0]] = JSON.parse(await r.text()); } catch (e) {}
      }
      if (mode === 'timely' && u.includes('/api/Business/Settings')) { try { rec.settings = JSON.parse(await r.text()); } catch (e) {} }
    });
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(2500);
      if (mode === 'square') {
        if (!page.url().includes('book.squareup.com')) {
          const link = await page.evaluate(() => { const a = [...document.querySelectorAll('a')].find(a => /squareup\.com\/appointments/.test(a.href)); return a ? a.href : null; });
          if (link) { rec.via = link; await page.goto(link, { waitUntil: 'domcontentloaded', timeout: 30000 }); await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(2500); }
          else {
            const l2 = await page.evaluate(() => { const a = [...document.querySelectorAll('a')].find(a => /book|appointment/i.test(a.textContent + a.href) && a.href.startsWith(location.origin)); return a ? a.href : null; });
            if (l2) { rec.via = l2; await page.goto(l2, { waitUntil: 'domcontentloaded', timeout: 30000 }); await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(2500); }
          }
        }
        // if on a location/ root page without /services, go to services
        if (page.url().includes('book.squareup.com') && !page.url().includes('/services')) {
          const has = await page.$('[data-testid="services-page"]');
          if (!has) { await page.goto(page.url().replace(/\/$/, '') + '/services', { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(2500); }
        }
        rec.final = page.url(); rec.title = await page.title();
        rec.items = await page.evaluate(() => {
          const out = []; const root = document.querySelector('[data-testid="services-page"]') || document.body;
          root.querySelectorAll('h3, market-row.service-row, market-row[href*="/services/"]').forEach(e => {
            if (e.tagName === 'H3') out.push({ h: e.textContent.trim() });
            else out.push({ name: (e.querySelector('label') || {}).textContent, desc: (e.querySelector('[data-testid="service-row-description"]') || {}).textContent || null, meta: [...e.querySelectorAll('p')].map(p => p.textContent.trim()) });
          });
          return out;
        });
        if (!rec.items.length) rec.text = (await page.evaluate(() => document.body.innerText)).slice(0, 1500);
      } else if (mode === 'timely') {
        await page.waitForTimeout(3000);
        const fr = page.frames().find(f => /book\.gettimely\.com\/Booking/i.test(f.url()));
        rec.final = page.url(); rec.frame = fr ? fr.url() : null;
        rec.html = fr ? await fr.content() : null;
        if (!fr) rec.text = (await page.evaluate(() => document.body.innerText)).slice(0, 1500);
      } else if (mode === 'phorest') {
        rec.final = page.url(); rec.title = await page.title();
        rec.home = (await page.evaluate(() => document.body.innerText)).slice(0, 1500);
        await page.getByText('Accept All Cookies').click({ timeout: 2500 }).catch(() => {});
        await page.getByText('Make a booking').first().click({ timeout: 5000 }).catch(() => { rec.noclick = true; });
        await page.waitForTimeout(5000);
        rec.final2 = page.url();
        rec.text = (await page.evaluate(() => document.body.innerText)).slice(0, 1500);
      } else {
        rec.final = page.url(); rec.title = await page.title();
        rec.text = (await page.evaluate(() => document.body ? document.body.innerText : '')).slice(0, 6000);
        rec.ld = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent));
      }
    } catch (e) { rec.error = String(e).slice(0, 200); }
    fs.writeFileSync(out, JSON.stringify(rec));
    await page.close();
    await new Promise(r => setTimeout(r, 2000));
  }
  await browser.close();
})();
