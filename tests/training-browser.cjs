// Optional end-to-end checks. Run with Playwright available on NODE_PATH.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const url = pathToFileURL(resolve(__dirname, '../3d.html')).href;
    const open = async (width, height) => {
      const mobile = width < 600;
      const p = await browser.newPage({
        viewport: { width, height },
        isMobile: mobile,
        hasTouch: mobile,
        locale: 'zh-CN',
      });
      p.setDefaultTimeout(8000);
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('dialog', async (d) => {
        if (d.type() === 'alert') errors.push(d.message());
        await d.accept();
      });
      await p.context().setOffline(true);
      await p.goto(url);
      await p.locator('#trainHomeRoot').waitFor();
      return p;
    };
    for (const width of [360, 390, 1280]) {
      const p = await open(width, width === 1280 ? 720 : width === 360 ? 800 : 844);
      await p.locator('#trainHomeRoot button').filter({ hasText: '开始第一课' }).first().click();
      await p.waitForFunction(() => window.Train.current()?.id === 'lesson');
      await p.waitForTimeout(350);
      for (const selector of ['#inputDvT', '#btnQuickSim']) {
        const visible = await p.locator(selector).evaluate((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.left >= 0 &&
            r.right <= innerWidth &&
            r.bottom <= innerHeight &&
            r.top >= 0 &&
            e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
          );
        });
        assert(visible, width + ' ' + selector);
      }
      await p.click('#btnQuickSim');
      await p.waitForFunction(() =>
        document.querySelector('#teachingHintText').textContent.includes('没有加速'),
      );
      await p.click('#btnResetSim');
      await p.locator('#inputDvTNum').fill('50');
      await p.keyboard.press('Tab');
      await p.waitForFunction(() =>
        document.querySelector('#teachingHintText').textContent.includes('579.7'),
      );
      await p.close();
    }
    const p = await open(1366, 768);
    const catalog = await p.evaluate(() => Train.catalog());
    assert.equal(catalog.length, 18);
    for (const { id, levels } of catalog)
      for (const level of levels) {
        await p.evaluate(([id, l]) => Train.start(id, l, 'easy', 'guided'), [id, level]);
        await p.waitForFunction(
          ([id, l]) => Train.current()?.id === id && Train.current()?.level === l,
          [id, level],
        );
        await p.evaluate(() => Train.home());
      }
    await p.reload();
    await p.waitForFunction(() => window.Train?.saved().length === 29);
    for (const item of await p.evaluate(() => Train.saved())) {
      const restored = await p.evaluate((key) => Train.resume(key), item.key);
      assert(restored, item.key);
      assert.equal(await p.evaluate(() => Train.current().id), item.id);
      await p.evaluate(() => Train.home());
    }
    assert.deepEqual(errors, []);
    console.log('Offline first lesson at 360/390/1280, 18 subjects, 29 saved and restored, no page errors.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
