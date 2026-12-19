// Run with Playwright installed and, optionally, EDGE_PATH pointing at an installed browser.
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dir = path.resolve(__dirname, '../web');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  const file = req.url === '/' ? 'index.html' : req.url.slice(1);
  if (!/^[\w.-]+$/.test(file)) return res.writeHead(404).end();
  try {
    const bytes = await fs.readFile(path.join(dir, file));
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(bytes);
  } catch { res.writeHead(404).end(); }
});

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.EDGE_PATH, headless: true });
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 880 }, timezoneId: 'Asia/Shanghai' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const tab = (page, id) => page.locator('.navitem[data-page="' + id + '"]').click();
    const op = (page, id) => page.locator('button[data-action="' + id + '"]').first().click();
    const fillValues = async (page, vals) => {
      for (const [k, v] of Object.entries(vals)) await page.locator('#entry-form [name="' + k + '"]').fill(String(v));
    };
    const entrySave = page => page.locator('#entry-form button[type=submit]').click();
    const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('daymark.personal.v1')));
    await p.goto(url);
    assert.match(await p.locator('.hero').evaluate(el => getComputedStyle(el).backgroundImage), /radial-gradient/);
    const [today, prior] = await p.evaluate(() => [DayModel.today(), DayModel.shiftDate(DayModel.today(), -1)]);
    assert.equal(await state(p), null);
    assert.match(await p.locator('.hero-number').innerText(), /—/);
    await op(p, 'record');
    await entrySave(p);
    assert.match(await p.locator('#entry-form .form-error').innerText(), /请先填写/);
    await fillValues(p, { focus: 45, learn: 45, move: 15 });
    await p.locator('#entry-form input[value="2"]').check({force:true});
    await p.locator('#entry-note').fill('记录测试 <b>原样</b>');
    await entrySave(p);
    assert.match(await p.locator('.hero-number').innerText(), /—/);
    assert.equal((await state(p)).entries[today].values.connect, null);
    await op(p, 'record');
    await fillValues(p, { connect: 0 });
    await entrySave(p);
    assert.match(await p.locator('.hero-number').innerText(), /56/);
    assert.equal((await state(p)).entries[today].values.connect, 0);
    console.log('PASS 空态、校验、缺失、零、精力、完整得分');

    await tab(p, 'settings');
    await p.locator('#goals-form [name=focus]').fill('90');
    await p.locator('#goals-form button').click();
    await tab(p, 'overview');
    assert.match(await p.locator('.metric.focus').innerText(), /目标 60/);
    await op(p, 'record');
    await p.locator('input[data-date=entry]').fill(prior);
    assert.match(await p.locator('#entry-form .goal.focus small').innerText(), /目标 90/);
    await fillValues(p, { focus: 45, learn: 45, move: 15, connect: 0 });
    await entrySave(p);
    assert.match(await p.locator('.hero-number').innerText(), /50/);
    await tab(p, 'trend');
    await p.locator('[data-date=trend]').fill(today);
    assert.match(await p.locator('.stat-grid').innerText(), /53/);
    assert.equal(await p.locator('.history-row').count(), 2);
    assert.match(await p.locator('.history-row').first().innerText(), /记录测试 <b>原样<\/b>/);
    await p.locator('[data-span="30"]').click();
    await p.locator('#series').selectOption('energy');
    assert.equal(await p.locator('.plot circle').count(), 1);
    await p.locator('#series').selectOption('focus');
    assert.equal(await p.locator('.plot circle').count(), 2);
    console.log('PASS 目标调整、历史快照、补记、趋势均分和切换');

    await tab(p, 'review');
    await p.locator('#obs').fill('晚间更稳定。');
    await p.locator('#act').fill('如果晚饭后有空，就散步十分钟。');
    await p.locator('#review-form button[type=submit]').click();
    await op(p, 'prev-week');
    assert.equal(await p.locator('#obs').inputValue(), '');
    await op(p, 'next-week');
    assert.equal(await p.locator('#obs').inputValue(), '晚间更稳定。');
    await p.reload();
    await tab(p, 'review');
    assert.equal(await p.locator('#act').inputValue(), '如果晚饭后有空，就散步十分钟。');
    console.log('PASS 按周查看、复盘保存与重载');

    await tab(p, 'overview');
    const beforeDemo = await state(p);
    await op(p, 'demo');
    assert.equal(await p.locator('.mode-banner').count(), 1);
    await op(p, 'record');
    await fillValues(p, { focus: 123 });
    await entrySave(p);
    assert.deepEqual(await state(p), beforeDemo);
    await tab(p, 'settings');
    assert.equal(await p.locator('button[data-action=export]').count(), 0);
    await op(p, 'demo');
    assert.deepEqual(await state(p), beforeDemo);
    console.log('PASS 示例预览编辑与真实数据隔离');

    await tab(p, 'settings');
    const downloadPromise = p.waitForEvent('download');
    await op(p, 'export');
    const result = await downloadPromise;
    const backup = await fs.readFile(await result.path());
    assert.deepEqual(JSON.parse(backup).data, beforeDemo);
    const phone = await browser.newContext({ viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, timezoneId:'Asia/Shanghai' });
    const mp = await phone.newPage();
    mp.setDefaultTimeout(5000);
    mp.on('pageerror', e => errors.push(e.message));
    await mp.goto(url);
    const widths = async () => mp.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.equal((await widths())[0], 390);
    await tab(mp, 'settings');
    await mp.locator('#import-file').setInputFiles({name:'损坏.json', mimeType:'application/json', buffer:Buffer.from('{"invalid":1}')});
    await mp.waitForFunction(() => document.querySelector('#toast').textContent.includes('备份'));
    assert.equal(await state(mp), null);
    const importFile = () => mp.locator('#import-file').setInputFiles({name:result.suggestedFilename(), mimeType:'application/json', buffer:backup});
    await importFile();
    await mp.locator('dialog[open]').waitFor();
    await mp.locator('dialog button[data-action=cancel]').first().click();
    assert.equal(await state(mp), null);
    await importFile();
    await op(mp, 'confirm-import');
    assert.deepEqual(await state(mp), beforeDemo);
    await importFile();
    await op(mp, 'confirm-import');
    assert.deepEqual(await state(mp), beforeDemo);
    await tab(mp, 'overview');
    assert.match(await mp.locator('.hero-number').innerText(), /56/);
    await op(mp, 'record');
    await mp.locator('#entry-note').fill('手机改过');
    await entrySave(mp);
    await tab(mp, 'settings');
    await importFile();
    await op(mp, 'confirm-import');
    assert.equal((await state(mp)).entries[today].note, '手机改过');
    for (const section of ['overview','trend','review','settings']) {
      await tab(mp, section);
      const [scroll, view] = await widths();
      assert.ok(scroll <= view, '横向溢出：' + section);
    }
    console.log('PASS 导出、异常文件、取消合并、跨设备接收、重复导入与新版本优先，390px 四页无横溢');
    assert.deepEqual(errors, []);
    await phone.close();
    await ctx.close();
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(err => { console.error(err); process.exitCode = 1; });
