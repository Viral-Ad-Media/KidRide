// Draws public/email-logo.png (the logo mail apps show) from the site's own BrandLockup.
// Run with a local site up: node scripts/make-email-logo.mjs http://localhost:3077
import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 4 });
await page.goto(`${process.argv[2] || 'http://localhost:3000'}/#/login`);
const mark = page.locator('a[aria-label="KidRide home"] > span');
await mark.waitFor();
await page.waitForTimeout(7000);
const html = await mark.evaluate((el) => el.outerHTML);
// 200x48, centred, on nothing: the email supplies the sky background.
await page.evaluate((h) => { document.body.innerHTML = `<div id="logo" style="width:200px;height:48px;display:flex;align-items:center;justify-content:center;transform-origin:0 0">${h}</div>`; document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent'; document.querySelector('#logo > span').style.transform = 'scale(1.08)'; }, html);
await page.locator('#logo').screenshot({ path: 'public/email-logo.png', omitBackground: true });
await browser.close();
