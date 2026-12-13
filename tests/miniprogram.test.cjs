'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MP = path.join(ROOT, 'miniprogram');

const webSolver = require('./solver.cjs');
const mpPhysics = require('../miniprogram/core/physics.js');
const catalog = require('../miniprogram/core/catalog.js');
const viewport = require('../miniprogram/core/viewport.js');
const vm = require('../miniprogram/packages/sim/pages/workbench/viewmodel.js');
const { drawChart } = require('../miniprogram/packages/sim/pages/workbench/charts.js');
const { createThreeAdapter, createOffscreen2DCanvas } = require('../miniprogram/packages/sim/lib/three-adapter.js');
const { TEXTURE_IDS } = require('../miniprogram/packages/sim/engine/scene3d-host.js');

function dirSizeBytes(dir, excludeRelPrefix = null, base = dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (excludeRelPrefix && (rel === excludeRelPrefix || rel.startsWith(excludeRelPrefix + '/'))) {
      continue;
    }
    if (entry.isDirectory()) total += dirSizeBytes(full, excludeRelPrefix, base);
    else total += fs.statSync(full).size;
  }
  return total;
}

test('Mini Program config, pages, subpackages, and 24 JPEG textures exist and are valid', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(MP, 'app.json'), 'utf8'));
  const projJson = JSON.parse(fs.readFileSync(path.join(MP, 'project.config.json'), 'utf8'));
  assert.equal(projJson.compileType, 'miniprogram');
  assert.ok(Array.isArray(appJson.pages) && appJson.pages.length >= 2);
  assert.ok(Array.isArray(appJson.subpackages) && appJson.subpackages.length === 1);

  const allPages = [
    ...appJson.pages,
    ...appJson.subpackages.flatMap((sp) => sp.pages.map((p) => path.join(sp.root, p))),
  ];
  for (const pagePath of allPages) {
    for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
      const f = path.join(MP, pagePath + ext);
      assert.ok(fs.existsSync(f), `Missing page file: ${pagePath + ext}`);
    }
  }

  // Verify all 24 celestial textures exist and have JPEG SOI header (0xFF 0xD8)
  assert.equal(TEXTURE_IDS.length, 24);
  for (const id of TEXTURE_IDS) {
    const texFile = path.join(MP, 'packages/sim/assets/textures', `${id}.jpg`);
    assert.ok(fs.existsSync(texFile), `Missing texture: ${id}.jpg`);
    const buf = fs.readFileSync(texFile);
    assert.ok(buf.length > 2000, `Texture too small: ${id}.jpg`);
    assert.equal(buf[0], 0xff);
    assert.equal(buf[1], 0xd8);
  }
});

test('WeChat Mini Program main package and sim subpackage stay well under 2 MB limits', () => {
  const LIMIT = 2 * 1024 * 1024;
  const mainBytes = dirSizeBytes(MP, 'packages/sim');
  const simBytes = dirSizeBytes(path.join(MP, 'packages/sim'));
  assert.ok(mainBytes < LIMIT, `Main package exceeds 2MB: ${(mainBytes / 1024).toFixed(1)} KB`);
  assert.ok(simBytes < LIMIT, `Sim subpackage exceeds 2MB: ${(simBytes / 1024).toFixed(1)} KB`);
  assert.ok(mainBytes + simBytes < 20 * 1024 * 1024);
});

test('all WXML event handlers in home, guide, and workbench exist on their Page definitions', () => {
  const pages = [
    'pages/home/home',
    'pages/guide/guide',
    'packages/sim/pages/workbench/workbench',
  ];
  for (const p of pages) {
    const wxml = fs.readFileSync(path.join(MP, p + '.wxml'), 'utf8');
    const js = fs.readFileSync(path.join(MP, p + '.js'), 'utf8');
    const handlers = new Set();
    for (const m of wxml.matchAll(/\b(?:bind|catch)(?:tap|change|changing|input|blur|confirm|touchstart|touchmove|touchend|touchcancel)="([A-Za-z0-9_]+)"/g)) {
      handlers.add(m[1]);
    }
    for (const h of handlers) {
      const re = new RegExp(`\\b${h}\\s*\\(`);
      assert.ok(re.test(js), `Missing handler "${h}" in ${p}.js`);
    }
  }
});

test('Mini Program physics kernel matches 3d.html bit-for-bit across all 15 scenarios and 24 solar bodies', () => {
  const allTypes = catalog.MISSION_GROUPS.flatMap((g) => g.types);
  assert.equal(allTypes.length, 15);

  // Lesson 1 parity
  const webL1 = webSolver.createLesson1Scenario();
  const mpL1 = mpPhysics.createLesson1Scenario();
  assert.equal(mpL1.seed, webL1.seed);
  const webL1Res = webSolver.resolveAndSimulate(webL1, webL1.refBurns);
  const mpL1Res = mpPhysics.resolveAndSimulate(mpL1, mpL1.refBurns);
  assert.equal(mpL1Res.passed, webL1Res.passed);
  assert.equal(mpL1Res.totalDvMs, webL1Res.totalDvMs);
  assert.equal(mpL1Res.totalFuelUsed, webL1Res.totalFuelUsed);

  for (const type of allTypes) {
    const bodyId = type === 'planet' ? 'saturn' : type === 'moon' ? 'europa' : null;
    const seed = `PARITY-${type.toUpperCase()}-42`;
    const webSc = webSolver.generateVerifiedScenario(type, 'medium', seed, bodyId);
    const mpSc = mpPhysics.generateVerifiedScenario(type, 'medium', seed, bodyId);
    assert.ok(webSc && mpSc, `Scenario failed to generate: ${type}`);
    const webRes = webSolver.resolveAndSimulate(webSc, webSc.refBurns);
    const mpRes = mpPhysics.resolveAndSimulate(mpSc, mpSc.refBurns);
    assert.equal(mpRes.passed, true, `MP ref plan did not pass for ${type}`);
    assert.equal(mpRes.passed, webRes.passed);
    assert.equal(mpRes.score, webRes.score);
    assert.equal(mpRes.grade, webRes.grade);
    assert.equal(mpRes.totalDvMs, webRes.totalDvMs);
    assert.equal(mpRes.totalFuelUsed, webRes.totalFuelUsed);
    const webOut = webSolver.classifyOutcome(webSc, webRes);
    const mpOut = mpPhysics.classifyOutcome(mpSc, mpRes);
    assert.equal(mpOut.outcome, webOut.outcome);
  }

  // All 24 solar bodies reference plans pass in MP physics
  assert.equal(mpPhysics.SOLAR_BODY_LIST.length, 24);
  for (const body of mpPhysics.SOLAR_BODY_LIST) {
    const sc = mpPhysics.generateVerifiedScenario(body.kind, 'easy', `BODY-${body.id}`, body.id);
    assert.ok(sc, `Body scenario failed: ${body.id}`);
    const res = mpPhysics.resolveAndSimulate(sc, sc.refBurns);
    assert.equal(res.passed, true, `Body ref plan failed: ${body.id}`);
  }
});

test('workbench ViewModel builds valid telemetry, editor, diagnostics, debrief and reference answers for all 15 scenarios x Basic/Pro + Lesson', () => {
  const allTypes = catalog.MISSION_GROUPS.flatMap((g) => g.types);

  function verifyState(st, label) {
    const tele = vm.buildTelemetry(st);
    assert.ok(tele && tele.cards.length === 3, `Telemetry failed: ${label}`);
    assert.ok(typeof tele.passText === 'string' && tele.passText.length > 0);

    const ed = vm.buildEditorModel(st);
    assert.ok(ed && ed.kind !== 'empty', `Editor failed: ${label}`);
    const sliders = [
      ...(ed.controls || []),
      ...(ed.channels || []),
      ...(ed.brakeField ? [ed.brakeField] : []),
      ...(ed.delayField ? [ed.delayField] : []),
      ...(ed.customTimeField ? [ed.customTimeField] : []),
    ];
    for (const s of sliders) {
      assert.ok(Number.isFinite(s.sMin) && Number.isFinite(s.sMax) && Number.isFinite(s.sVal), `Invalid slider ${s.key} in ${label}`);
      assert.ok(s.sMin <= s.sVal && s.sVal <= s.sMax, `Slider out of bounds ${s.key} in ${label}: ${s.sVal} not in [${s.sMin}, ${s.sMax}]`);
    }

    const teach = vm.buildTeachingAndStats(st);
    assert.ok(typeof teach.hint === 'string' && teach.hint.length > 0, `Hint empty: ${label}`);

    const diag = vm.buildDiagnostics(st);
    assert.ok(Array.isArray(diag) && diag.length >= 2, `Diagnostics failed: ${label}`);

    const brief = vm.buildBriefing(st);
    assert.ok(brief && brief.cells.length === 4, `Briefing failed: ${label}`);

    const ans = vm.buildReferenceAnswer(st);
    assert.ok(ans && ans.rows.length > 0, `Ref answer failed: ${label}`);

    // Finished state debrief
    const finState = Object.assign({}, st, { simStatus: 'finished', simTime: st.scenario.deadlineSec });
    const db = vm.buildDebrief(finState);
    assert.ok(db && typeof db.title === 'string' && db.title.length > 0, `Debrief failed: ${label}`);
  }

  // Lesson 1 stages 1 and 2
  const l1 = mpPhysics.createLesson1Scenario();
  for (const stage of [1, 2]) {
    const burns = stage === 1
      ? [{ id: 'b1', timingMode: 'now', customTime: 0, dvT: 58, dvR: 0, dvN: 0 }]
      : l1.refBurns.map((b) => Object.assign({}, b));
    const st = {
      mode: 'lesson',
      lessonStage: stage,
      scenarioType: 'transfer',
      difficulty: 'easy',
      control: 'basic',
      scenario: l1,
      burns,
      selectedBurnId: burns[burns.length - 1].id,
      simStatus: 'planning',
      simTime: 0,
      simResult: mpPhysics.resolveAndSimulate(l1, burns),
    };
    verifyState(st, `lesson-stage-${stage}`);
  }

  // All 15 practice scenarios x Basic & Pro
  for (const type of allTypes) {
    const bodyId = type === 'planet' ? 'jupiter' : type === 'moon' ? 'titan' : null;
    const sc = mpPhysics.generateVerifiedScenario(type, 'medium', `VM-${type}`, bodyId);
    for (const control of ['basic', 'pro']) {
      const burns = mpPhysics.initialPlan(sc, control);
      const st = {
        mode: 'practice',
        lessonStage: 1,
        scenarioType: type,
        difficulty: 'medium',
        control,
        scenario: sc,
        burns,
        selectedBurnId: burns[0].id,
        simStatus: 'planning',
        simTime: 0,
        simResult: mpPhysics.resolveAndSimulate(sc, burns),
      };
      verifyState(st, `${type}-${control}`);
    }
  }
});

test('Three.js Mini Program adapter loads r128, converts CanvasTexture to DataTexture, and dispatches touches', () => {
  let createdImages = 0;
  const mockCanvas = {
    width: 375,
    height: 260,
    createImage() {
      createdImages++;
      const img = { onload: null, onerror: null, width: 64, height: 32 };
      Object.defineProperty(img, 'src', {
        set(v) { img._src = v; if (img.onload) img.onload(); },
        get() { return img._src || ''; },
      });
      return img;
    },
    requestAnimationFrame(cb) { return setTimeout(() => cb(Date.now()), 16); },
    cancelAnimationFrame(id) { clearTimeout(id); },
  };

  const adapter = createThreeAdapter(mockCanvas, 375, 260);
  const { THREE } = adapter;
  assert.equal(THREE.REVISION, '128');

  // Offscreen 2D canvas -> DataTexture conversion
  const off = createOffscreen2DCanvas(32, 16);
  const tex = new THREE.CanvasTexture(off);
  assert.equal(tex.isDataTexture, true);
  assert.equal(tex.image.width, 32);
  assert.equal(tex.image.height, 16);
  assert.equal(tex.flipY, true);

  // TextureLoader uses glCanvas.createImage()
  let loaded = false;
  const imgTex = new THREE.TextureLoader().load('/packages/sim/assets/textures/earth.jpg', () => { loaded = true; });
  assert.equal(createdImages, 1);
  assert.equal(loaded, true);
  assert.ok(imgTex.image);

  // Touch dispatch forwarding
  let seen = null;
  mockCanvas.addEventListener('touchstart', (e) => { seen = e.touches; });
  adapter.dispatchTouch('touchstart', { touches: [{ x: 100, y: 120 }, { x: 200, y: 140 }] });
  assert.equal(seen.length, 2);
  assert.equal(seen[0].clientX, 100);
  assert.equal(seen[1].clientY, 140);
});

test('2D chart renderer draws altitude, debris, and reentry profiles without errors', () => {
  const calls = [];
  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    clearRect() { calls.push('clear'); },
    fillRect() { calls.push('fillRect'); },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    stroke() { calls.push('stroke'); },
    fill() { calls.push('fill'); },
    arc() {},
    setLineDash() {},
    fillText() { calls.push('text'); },
    createLinearGradient() { return { addColorStop() {} }; },
  };

  for (const [type, chartType] of [['transfer', 'altitude'], ['debris', 'debris'], ['reentry', 'return']]) {
    calls.length = 0;
    const sc = mpPhysics.generateVerifiedScenario(type, 'easy', `CHART-${type}`);
    const res = mpPhysics.resolveAndSimulate(sc, sc.refBurns);
    drawChart(mockCtx, 320, 110, chartType, { scenario: sc, simResult: res, simTime: sc.deadlineSec * 0.4 });
    assert.ok(calls.includes('stroke'), `Chart ${chartType} did not draw strokes`);
    assert.ok(calls.includes('text'), `Chart ${chartType} did not draw labels`);
  }
});

test('Mini Program enables foldable resizing, auto orientation, onResize hooks, and avoids rpx explosion', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(MP, 'app.json'), 'utf8'));
  assert.equal(appJson.resizable, true, 'app.json must enable root resizable: true for foldables');
  assert.equal(appJson.window.pageOrientation, 'auto', 'app.json window.pageOrientation must be auto');

  const styleAndMarkupFiles = [
    'app.wxss',
    'pages/home/home.wxss',
    'pages/home/home.wxml',
    'pages/guide/guide.wxss',
    'pages/guide/guide.wxml',
    'packages/sim/pages/workbench/workbench.wxss',
    'packages/sim/pages/workbench/workbench.wxml',
  ];
  for (const rel of styleAndMarkupFiles) {
    const txt = fs.readFileSync(path.join(MP, rel), 'utf8');
    assert.equal(/\brpx\b/.test(txt), false, `Found raw rpx unit in ${rel} (causes unfolded foldable bloat)`);
  }

  const pages = [
    'pages/home/home',
    'pages/guide/guide',
    'packages/sim/pages/workbench/workbench',
  ];
  for (const p of pages) {
    const js = fs.readFileSync(path.join(MP, p + '.js'), 'utf8');
    const wxml = fs.readFileSync(path.join(MP, p + '.wxml'), 'utf8');
    assert.ok(/\bonResize\s*\(/.test(js), `Missing onResize() lifecycle handler in ${p}.js`);
    assert.ok(wxml.includes('layoutClass'), `Missing layoutClass binding in ${p}.wxml`);

    // Verify balanced view/scroll-view/cover-view tags
    for (const tag of ['view', 'scroll-view', 'cover-view']) {
      const openCount = (wxml.match(new RegExp(`<${tag}(?:\\s|>)`, 'g')) || []).length;
      const closeCount = (wxml.match(new RegExp(`</${tag}>`, 'g')) || []).length;
      assert.equal(openCount, closeCount, `Unbalanced <${tag}> tags in ${p}.wxml (${openCount} open vs ${closeCount} close)`);
    }
  }
});

test('viewport classifier adapts cleanly to all foldable phone form factors and dynamic resize', () => {
  // 1. Galaxy Z Fold outer narrow cover screen
  const zFoldCover = viewport.classifyViewport({ width: 344, height: 832, pixelRatio: 2.6 });
  assert.equal(zFoldCover.layoutMode, 'compact');
  assert.equal(zFoldCover.isCompact, true);
  assert.equal(zFoldCover.isNarrow, true);
  assert.equal(zFoldCover.isSplit, false);
  assert.equal(zFoldCover.homeCols, 1);

  // 2. Standard phone / Z Flip inner tall screen
  const zFlipInner = viewport.classifyViewport({ width: 390, height: 844, pixelRatio: 3 });
  assert.equal(zFlipInner.layoutMode, 'portrait');
  assert.equal(zFlipInner.isSplit, false);
  assert.equal(zFlipInner.homeCols, 1);

  // 3. Wide portrait foldable (Huawei Pura X 16:10)
  const puraXPortrait = viewport.classifyViewport({ width: 480, height: 768, pixelRatio: 2.5 });
  assert.equal(puraXPortrait.layoutMode, 'portrait');
  assert.equal(puraXPortrait.isMedium, true);
  assert.equal(puraXPortrait.isSplit, false);
  assert.equal(puraXPortrait.homeCols, 2);

  // 4. Clamshell outer cover screens (Z Flip / MIX Flip / Pocket 2)
  const flipCover = viewport.classifyViewport({ width: 340, height: 360, pixelRatio: 2 });
  assert.equal(flipCover.layoutMode, 'short');
  assert.equal(flipCover.isShort, true);
  assert.equal(flipCover.isNarrow, true);
  assert.equal(flipCover.isSplit, false);

  // 5. Book-style unfolded inner screens (Mate X5, Z Fold, Find N3, X Fold3/6, Magic V3)
  //    including high-DPI / large display scaling where logical width is 540-599px
  for (const [w, h] of [[550, 620], [690, 760], [716, 768], [750, 810], [735, 800]]) {
    const foldInner = viewport.classifyViewport({ width: w, height: h, pixelRatio: 2 });
    assert.equal(foldInner.layoutMode, 'split', `Expected split for ${w}x${h}`);
    assert.equal(foldInner.isSplit, true);
    assert.equal(foldInner.isSquareFold, true, `Expected hinge-aligned square fold for ${w}x${h}`);
    assert.equal(foldInner.homeCols, 2);
    assert.equal(foldInner.guideCols, 2);
    assert.equal(foldInner.pickerCols, 3);
  }

  // 5b. Detects when Android/WeChat constrains Mini Program to centered narrow column on unfolded foldable
  const constrained = viewport.classifyViewport({ width: 414, height: 820, screenWidth: 733, screenHeight: 820 });
  assert.equal(constrained.isWindowConstrained, true);
  assert.equal(constrained.layoutMode, 'portrait');

  // 6. Landscape wide foldable / landscape phone / half-height fold split
  const puraXLand = viewport.classifyViewport({ width: 768, height: 480, pixelRatio: 2 });
  assert.equal(puraXLand.layoutMode, 'split');
  assert.equal(puraXLand.isSplit, true);
  assert.equal(puraXLand.isShortSplit, true);

  // 7. Tri-fold unfolded (Huawei Mate XT)
  const mateXT = viewport.classifyViewport({ width: 1000, height: 680, pixelRatio: 2 });
  assert.equal(mateXT.layoutMode, 'split');
  assert.equal(mateXT.isSplit, true);
  assert.equal(mateXT.isWideSplit, true);
  assert.equal(mateXT.homeCols, 3);
  assert.equal(mateXT.pickerCols, 3);

  // 8. Three adapter dynamic resize updates dimensions and DPR cleanly on fold/unfold
  const mockCanvas = { width: 344, height: 260, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {} };
  const adapter = createThreeAdapter(mockCanvas, 344, 260);
  const resized = adapter.setSize(520, 480, 1.5);
  assert.equal(resized.width, 520);
  assert.equal(resized.height, 480);
  assert.equal(resized.pixelRatio, 1.5);
  assert.equal(mockCanvas.clientWidth, 520);
  assert.equal(mockCanvas.clientHeight, 480);
  assert.equal(adapter.window.devicePixelRatio, 1.5);
});
