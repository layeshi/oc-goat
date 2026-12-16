// Optional browser checks. Run with Playwright on NODE_PATH.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
(async () => {
  const { OrbitLab } = await import('../planning/kernel.mjs');
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 760 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', (d) => d.accept());
    p.setDefaultTimeout(10000);
    if (!process.env.PLANNING_URL) await p.context().setOffline(true);
    await p.goto(process.env.PLANNING_URL || pathToFileURL(resolve(__dirname, '../3d.html')).href);
    await p.waitForSelector('#trainHomeRoot');
    const restore = async (item) =>
      p.evaluate((item) => window.TrainLab.restore({ item, history: [], plan: '', results: [], index: 0 }), item);
    const capture = () => p.evaluate(() => TrainLab.capture());
    for (const level of ['L2', 'L3']) {
      if (level === 'L3') await p.setViewportSize({ width: 360, height: 800 });
      for (const type of ['orbit', 'capture', 'return', 'meet', 'tour', 'deploy']) {
        const item = OrbitLab.generate({ type, level, difficulty: type === 'orbit' ? 'hard' : 'easy', seed: 1234 });
        await restore(item);
        assert(await p.isVisible('#ol-goal'));
        await p.click('#ol-more');
        const checks = await p.innerText('#ol-checks');
        assert(!checks.includes('undefined'), checks);
        for (const name of Object.keys(OrbitLab.assess(item.q, OrbitLab.start(item.q)).tests))
          assert(checks.includes(name), name);
        await p.click('#ol-dismiss');
        await p.click('#ol-guide-example');
        assert.equal(await p.locator('.ol-step-body').count(), 1);
        const before = await capture();
        assert.equal(before.history.length, 0);
        assert.equal(await p.locator('#ol-mode-chip').textContent(), '已预演（名义模型）', await p.innerText('#ol-msg'));
        if (type === 'orbit') {
          await p.getByText('切换 X/Y/Z', { exact: true }).click();
          await p.getByText('切换轨道方向', { exact: true }).click();
          assert.equal((await capture()).plan, before.plan);
          await p.locator('.ol-fold').first().click();
          assert.equal((await capture()).history.length, 0);
          await p.locator('.ol-fold').first().click();
        }
        await p.click('#ol-step');
        const after = await capture();
        if (level === 'L2') assert(after.results[0]?.passed, await p.innerText('#ol-msg'));
        else {
          assert.equal(after.history.length, 1);
          assert.deepEqual(after.plan.split('\n').map(JSON.parse), before.plan.split('\n').slice(1).map(JSON.parse));
        }
        console.log(level, type, 'OK');
      }
    }
    await restore(OrbitLab.generate({ type: 'orbit', level: 'L3', difficulty: 'easy', seed: 1234 }));
    await p.click('#ol-guide-add');
    await p.locator('.ol-control-row input').first().fill('35');
    await p.locator('#ol-mode-chip').filter({ hasText: '已预演' }).waitFor();
    assert.equal((await capture()).history.length, 0);
    assert(Math.abs(Math.hypot(...JSON.parse((await capture()).plan).dv) - 35) < 1e-6);
    // Changing an earlier coast rotates the local frame. No implicit edits.
    await p.selectOption('#ol-op', 'coast');
    await p.click('#ol-add');
    await p.selectOption('#ol-op', 'burn');
    await p.click('#ol-add');
    await p.locator('.ol-control-row input').first().fill('8');
    const original = (await capture()).plan.split('\n').at(-1);
    await p.locator('.ol-fold').nth(1).click();
    await p.locator('.ol-control-row input').first().fill('900');
    await p.locator('.ol-fold').last().click();
    assert.equal((await capture()).plan.split('\n').at(-1), original);
    const stored = await capture();
    await p.evaluate((data) => TrainLab.restore(data), stored);
    await p.locator('.ol-fold').last().click();
    assert.equal((await capture()).plan, stored.plan);
    await p.getByText('按原分量重算方向', { exact: true }).click();
    assert.notEqual((await capture()).plan.split('\n').at(-1), original);
    await p.selectOption('#ol-camera', { label: '跟随' });
    await p.click('#ol-global');
    await p.click('#ol-fit');
    assert.equal((await capture()).history.length, 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
