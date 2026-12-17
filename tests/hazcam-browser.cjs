// Optional integration check with Playwright on NODE_PATH. Set BROWSER_CHANNEL
// to chrome to use a local Chrome installation instead of bundled Chromium.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { readFile } = require('node:fs/promises');
const assert = require('node:assert/strict');

(async () => {
  const { createAppServer } = await import('../server/index.mjs');
  const { Y, replay } = await import('../server/rover.mjs');
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL, args: ['--enable-unsafe-swiftshader'],
  });
  const app = createAppServer({ port: 0, dbPath: ':memory:' });
  const errors = [];
  try {
    const { url } = await app.start();
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (/shader error/i.test(m.text())) errors.push(m.text()); });
    async function download(width) {
      const pending = page.waitForEvent('download');
      await page.click('#yhazSave');
      const png = await readFile(await (await pending).path());
      assert.equal(png.readUInt32BE(16),width);
      assert.equal(png.readUInt32BE(20),1024);
      return png;
    }
    await page.goto(pathToFileURL(resolve(__dirname,'../3d.html')).href);
    const run = replay({scenario:Y.generate(1)}, [
      [{op:'turn',direction:'left',angle:60}],
      [{op:'blind',direction:'forward',closedLoop:true,curvature:0,duration:0,distance:1.75}],
    ]);
    await page.evaluate(run => window.openYutu(run),run);
    await page.click('#yhaz');
    const pixels = () => page.evaluate(() => {
      const canvas = document.querySelector('#yview');
      const copy = document.createElement('canvas');
      copy.width = 320;
      copy.height = 160;
      const ctx = copy.getContext('2d');
      ctx.drawImage(canvas,0,0,320,160);
      return Array.from(ctx.getImageData(0,70,320,1).data);
    });
    const line = await pixels();
    function boundary(start) {
      for (let i=0; i<160; i++) {
        const j = (i+start)*4;
        assert.equal(line[j],line[j+1]);
        assert.equal(line[j],line[j+2]);
        if (line[j]<80) return i;
      }
      throw Error('missing near rock');
    }
    const left=boundary(0), right=boundary(160);
    assert.ok(left>right && right>10 && left<70, JSON.stringify({left,right}));
    await download(2048);
    await page.locator('#yslider').evaluate(el=>{
      el.value=0;
      el.dispatchEvent(new Event('input'));
    });
    assert.notDeepEqual(await pixels(),line);
    await page.click('[data-eye="left"]');
    const leftPNG=await download(1024);
    await page.click('[data-eye="right"]');
    assert.ok(!leftPNG.equals(await download(1024)));
    await page.goto(url);
    await page.evaluate(()=>window.openYutu(null,{level:'remote',difficulty:'easy'}));
    await page.click('#yhaz');
    await page.click('[data-eye="right"]');
    const saved=await page.evaluate(()=>window.TrainRover.capture());
    assert.deepEqual(saved.segments,[]);
    await page.click('#ynav');
    await page.evaluate(saved=>window.TrainRover.restore(saved),saved);
    assert.equal(await page.locator('#ystage').getAttribute('data-cam'),'haz');
    assert.ok(await page.locator('#yorbit').isHidden());
    assert.equal(await page.locator('[data-eye="right"]').getAttribute('aria-pressed'),'true');
    await page.setViewportSize({width:360,height:800});
    await page.click('[data-eye="pair"]');
    const bounds=await page.locator('#yview').boundingBox();
    assert.ok(bounds.width<=360 && bounds.width>300 && Math.abs(bounds.width/bounds.height-2)<.01);
    await page.click('#yphoto');
    assert.ok(await page.locator('#yhazTools').isHidden());
    assert.deepEqual(errors,[]);
    console.log('Hazcam stereo, export, replay, remote restore and mobile checks passed');
  } finally {
    await app.close();
    await browser.close();
  }
})();
