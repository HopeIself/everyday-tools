const {chromium} = require('playwright');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || undefined});
  try {
    const page = await browser.newPage({viewport:{width:375, height:800}, offline:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    page.setDefaultTimeout(5000);
    const open = name => page.goto(pathToFileURL(resolve(__dirname, '..', name, 'web/index.html')).href);
    await open('dialogue');
    await page.click('#partner');
    assert.ok(await page.isVisible('#partner-dialog'));
    assert.ok(await page.textContent('#partner-start'));
    await page.click('#partner-dialog [data-close]');
    await page.click('#review-open');
    await page.selectOption('#r-skill', '独立做到');
    await page.fill('#r-note', '练习表达偏好');
    await page.click('#review-form button[type=submit]');
    await page.reload();
    await page.click('#tab-history');
    assert.match(await page.innerText('#sessions-list'), /练习表达偏好/);
    await open('printquote');
    assert.equal(await page.locator('.workbench').evaluate(el => getComputedStyle(el).display === 'grid' || getComputedStyle(document.body).getPropertyValue('--paper').trim() === '#f7f6f2'), true);
    await page.click('#example');
    assert.equal(await page.textContent('#regular-price'), '7.30');
    await page.fill('#markup_percent', '0');
    assert.equal(await page.textContent('#regular-price'), '6.08');
    await page.reload();
    assert.equal(await page.inputValue('#markup_percent'), '0');
    assert.deepEqual(errors, []);
    console.log('PASS offline partner practice, saved review, sample pricing and draft');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
