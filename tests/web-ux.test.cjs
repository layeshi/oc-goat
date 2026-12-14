// Node logic & static invariant regression tests for the web workbench UX upgrades.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const {
  generateVerifiedScenario,
  createLesson1Scenario,
  resolveAndSimulate,
  SOLAR_BODY_LIST
} = require('./solver.cjs');

const html = readFileSync(join(__dirname, '..', '3d.html'), 'utf8');
const clock = html.slice(html.indexOf('      function formatTimeMMSS'), html.indexOf('      // 6. THREE'));
const uxBlock = html.slice(html.indexOf('      // 6B. PURE UX & CAMERA HELPERS'), html.indexOf('      // 7. WORKBENCH STATE ACTIONS'));
const ux = runInNewContext(
  clock + uxBlock + '\n({formatPlanetaryTargetHtml,isTextInputActive,getDockGates,getNextUnconfirmedDockGate,clampDockTime,invalidateDockConfirmationsOnEdit,computeSafeShotDistance,formatTimeExact,formatTimelineClock,deriveDynamicTeachingHint})',
  {}
);

test('all 18 circular planetary/moon bodies disclose both periapsis and apoapsis tolerances consistently', () => {
  const circularBodies = SOLAR_BODY_LIST.filter(b => b.capRatio[1] <= 1.001);
  assert.equal(circularBodies.length, 18);
  for (const body of circularBodies) {
    for (const diff of ['easy', 'medium', 'hard']) {
      const sc = generateVerifiedScenario(body.kind, diff, `CIRC-${body.id}-${diff}`, body.id);
      assert.equal(sc.isCircular, true);
      const htmlStr = ux.formatPlanetaryTargetHtml(sc);
      assert.ok(htmlStr.includes(`±${sc.tolHp}`), `${body.id} ${diff} missing tolHp`);
      assert.ok(htmlStr.includes(`±${sc.tolHa}`), `${body.id} ${diff} missing tolHa`);
      assert.ok(sc.goal.includes(`±${sc.tolHp}`) && sc.goal.includes(`±${sc.tolHa}`), `${body.id} ${diff} goal mismatch`);
      assert.ok(sc.description.includes(`±${sc.tolHp}`) && sc.description.includes(`±${sc.tolHa}`), `${body.id} ${diff} description mismatch`);
    }
  }
});

test('isTextInputActive distinguishes range/checkbox/button from text/number inputs', () => {
  assert.equal(ux.isTextInputActive({ tagName: 'INPUT', type: 'range' }), false);
  assert.equal(ux.isTextInputActive({ tagName: 'INPUT', type: 'checkbox' }), false);
  assert.equal(ux.isTextInputActive({ tagName: 'BUTTON' }), false);
  assert.equal(ux.isTextInputActive({ tagName: 'INPUT', type: 'text' }), true);
  assert.equal(ux.isTextInputActive({ tagName: 'INPUT', type: 'number' }), true);
  assert.equal(ux.isTextInputActive({ tagName: 'TEXTAREA' }), true);
  assert.equal(ux.isTextInputActive({ tagName: 'DIV', isContentEditable: true }), true);
});

test('docking hold-gate state machine enforces sequential confirmation, backward scrub, partial invalidation, and fuel-abort truncation', () => {
  const sc = generateVerifiedScenario('docking', 'easy', 'RDV-48310');
  const res = resolveAndSimulate(sc, sc.refBurns);
  const gates = ux.getDockGates(res);
  assert.equal(gates.length, 3);
  assert.deepEqual([...gates.map(g => g.short)], ['400 m', '30 m', '5 m']);

  // Gate 0 clamping
  const g0 = ux.getNextUnconfirmedDockGate(res, true, 0);
  assert.equal(g0.short, '400 m');
  const c0 = ux.clampDockTime(res.endTime, res, true, 0);
  assert.equal(c0.clamped, true);
  assert.equal(c0.time, gates[0].t0);

  // Backward scrub stays unclamped
  const back = ux.clampDockTime(Math.max(0, gates[0].t0 - 20), res, true, 0);
  assert.equal(back.clamped, false);

  // Gate 1 & 2 sequential progression
  assert.equal(ux.getNextUnconfirmedDockGate(res, true, 1).short, '30 m');
  assert.equal(ux.getNextUnconfirmedDockGate(res, true, 2).short, '5 m');
  assert.equal(ux.getNextUnconfirmedDockGate(res, true, 3), null);
  assert.equal(ux.clampDockTime(res.endTime, res, true, 3).clamped, false);

  // Unchecked holdAtGates lifts clamping
  assert.equal(ux.clampDockTime(res.endTime, res, false, 0).clamped, false);

  // Partial edit invalidation
  assert.equal(ux.invalidateDockConfirmationsOnEdit('speed', 3), 2);
  assert.equal(ux.invalidateDockConfirmationsOnEdit('trim', 3), 1);
  assert.equal(ux.invalidateDockConfirmationsOnEdit('minutes', 3), 0);

  // Fuel abort truncates unreachable gates
  const tightSc = { ...sc, fuelBudgetKg: 1.5 };
  const abortRes = resolveAndSimulate(tightSc, sc.refBurns);
  const abortGates = ux.getDockGates(abortRes);
  assert.ok(abortGates.length < 3);
});

test('planetary director FOV-adaptive safe distance avoids craft clipping across aspects', () => {
  for (const aspect of [16 / 9, 4 / 3, 390 / 435]) {
    const pose = ux.computeSafeShotDistance({
      craftRadius: 0.2,
      cScale: 0.62,
      posLen: 12,
      fovDeg: 36,
      aspect,
      desiredDist: 0.42
    });
    const halfMin = Math.min(18 * Math.PI / 180, Math.atan(Math.tan(18 * Math.PI / 180) * aspect));
    assert.ok(pose.dist - pose.offsetLimit > pose.craftR / Math.sin(halfMin), `Unsafe distance at aspect ${aspect}`);
  }
});

test('dynamic teaching hints never leave stale start-simulation prompts during running or finished states', () => {
  const sc = createLesson1Scenario();
  const burns = [{ id: 'b-1', timingMode: 'now', customTime: 0, dvT: 55.4, dvR: 0, dvN: 0, enabled: true }];
  const res = resolveAndSimulate(sc, burns);
  const live = res.stateAt(1200);
  const runHint = ux.deriveDynamicTeachingHint({
    mode: 'lesson', lessonStage: 1, simStatus: 'running', simTime: 1200,
    sc, res, live, stepReady: true, control: 'basic'
  });
  assert.ok(!runHint.includes('开始仿真'), `Running hint had stale start prompt: ${runHint}`);
  const finHint = ux.deriveDynamicTeachingHint({
    mode: 'lesson', lessonStage: 1, simStatus: 'finished', simTime: res.endTime,
    sc, res, live: res.stateAt(res.endTime), stepReady: true, control: 'basic'
  });
  assert.ok(finHint.includes('继续第二次点火') && !finHint.includes('开始仿真'));
});

test('lunar debrief bound-energy wording reflects verified and crashed outcomes accurately', () => {
  const sc = generateVerifiedScenario('lunar', 'easy', 'LUN-0');
  const ok = resolveAndSimulate(sc, sc.refBurns);
  assert.match(ok.constraints.find(c => c.key === 'bound').diffText, /后续环月跟踪已通过/);
  const crash = resolveAndSimulate({ ...sc, fuelBudgetKg: 900 }, sc.refBurns.map((b, i) => ({ ...b, dvT: i ? -1200 : 3086.1 })));
  assert.match(crash.constraints.find(c => c.key === 'bound').diffText, /撞月/);
});

test('formatTimeExact preserves 0.1s precision and static invariants hold', () => {
  assert.equal(ux.formatTimeExact(1561.44, false), '26:01.4');
  assert.equal(ux.formatTimeExact(3661.06, true), '01:01:01.1');
  // No unreachable duplicate else if(isPlanetary()) in renderMissionCard
  const cardBody = html.slice(html.indexOf('function renderMissionCard()'), html.indexOf('function renderBurnWorkspace()'));
  assert.equal((cardBody.match(/isPlanetary\(\)/g) || []).length <= 3, true);
  // No duplicate top-level #teachingHintBox block in CSS
  const styleBlock = html.slice(html.indexOf('<style>'), html.lastIndexOf('</style>'));
  assert.equal((styleBlock.match(/^#teachingHintBox\{/gm) || []).length, 1);
  // Timeline clock labels keep fixed width & non-shrinking flex layout
  assert.match(styleBlock, /#timeCurrentLabel,#timeMaxLabel\{[^}]*flex:none/);
  assert.match(styleBlock, /#timeCurrentLabel\{[^}]*min-width:\d+ch/);
  // updateHUD only mutates teachingHintText when the derived hint actually changes
  assert.match(html, /if\(dyn&&dom\.teachingHintText\.innerHTML!==dyn\)dom\.teachingHintText\.innerHTML=dyn;/);
});

test('formatTimelineClock keeps running clock format stable without sub-second or HH:MM:SS oscillation', () => {
  for (const t of [0, 194.04, 199.05, 3599.6, 3600.4, 11529.9, 12000]) {
    const runningStr = ux.formatTimelineClock(t, { running: true, longClock: false });
    assert.ok(!runningStr.includes('.'), `Running label unexpectedly showed sub-second decimals at ${t}: ${runningStr}`);
    assert.equal(runningStr.split(':').length, 2, `Running short clock switched to HH:MM:SS at ${t}: ${runningStr}`);
  }
  assert.equal(ux.formatTimelineClock(11529.9, { running: false, longClock: false }), 'T+192:09.9');
  assert.equal(ux.formatTimelineClock(3661.06, { running: false, longClock: true }), 'T+01:01:01.1');
});

test('lesson stage 1 and stage 2 dynamic teaching hints stay invariant within each orbital phase', () => {
  const sc = createLesson1Scenario();
  // Stage 2 with slightly imperfect circularization (like 598.7 x 600.2 km)
  const stage2Burns = [
    { id: 'b-1', timingMode: 'now', customTime: 0, dvT: 55.5, dvR: 0, dvN: 0, enabled: true },
    { id: 'b-2', timingMode: 'apogee', customTime: 0, dvT: 55.0, dvR: 0, dvN: 0, enabled: true }
  ];
  const res2 = resolveAndSimulate(sc, stage2Burns);
  const b2Time = res2.resolvedBurns[1].time;

  const preHints = new Set();
  for (let t = 0; t < b2Time; t += 150) {
    preHints.add(ux.deriveDynamicTeachingHint({
      mode: 'lesson', lessonStage: 2, simStatus: 'running', simTime: t,
      sc, res: res2, live: res2.stateAt(t), stepReady: false, control: 'basic'
    }));
  }
  assert.equal(preHints.size, 1);

  const postHints = new Set();
  for (let t = b2Time; t <= sc.deadlineSec; t += 150) {
    postHints.add(ux.deriveDynamicTeachingHint({
      mode: 'lesson', lessonStage: 2, simStatus: 'running', simTime: t,
      sc, res: res2, live: res2.stateAt(t), stepReady: false, control: 'basic'
    }));
  }
  assert.equal(postHints.size, 1);
  assert.match([...postHints][0], /B2 远地点圆化已执行/);

  // Stage 2 with unconfigured B2 warns instead of claiming circularization
  const noB2Res = resolveAndSimulate(sc, [stage2Burns[0], { ...stage2Burns[1], dvT: 0 }]);
  const noB2Hint = ux.deriveDynamicTeachingHint({
    mode: 'lesson', lessonStage: 2, simStatus: 'running', simTime: 5000,
    sc, res: noB2Res, live: noB2Res.stateAt(5000), stepReady: false, control: 'basic'
  });
  assert.match(noB2Hint, /尚未设置有效的 B2/);

  // Stage 1 hints stay phase-stable (at most 3 phase transitions, never per-frame altitude drift)
  const res1 = resolveAndSimulate(sc, [stage2Burns[0]]);
  const stage1Hints = new Set();
  for (let t = 0; t <= sc.deadlineSec; t += 50) {
    stage1Hints.add(ux.deriveDynamicTeachingHint({
      mode: 'lesson', lessonStage: 1, simStatus: 'running', simTime: t,
      sc, res: res1, live: res1.stateAt(t), stepReady: true, control: 'basic'
    }));
  }
  assert.ok(stage1Hints.size <= 3, `Expected <=3 phase hints in Stage 1, got ${stage1Hints.size}`);
});

test('minimal view toggle markup, persistence, shortcut, and CSS isolation invariants hold', () => {
  const styleBlock = html.slice(html.indexOf('<style>'), html.lastIndexOf('</style>'));
  const platformCss = readFileSync(join(__dirname, '..', 'web', 'platform.css'), 'utf8');
  const glossary = readFileSync(join(__dirname, '..', 'GLOSSARY.md'), 'utf8');

  // Header & constraints card buttons + persistence + shortcut
  assert.match(html, /id="btnToggleMinimal"/);
  assert.match(html, /class="mcBtnViewMode"\s+data-toggle-minimal="1"/);
  assert.match(html, /localStorage\.getItem\('perigee-view-mode'\)/);
  assert.match(html, /const VIEW_MODE_KEY = 'perigee-view-mode';/);
  assert.match(html, /function setMinimalView\(on, opts = \{\}\)/);
  assert.match(html, /if\(state\.inspectorOpen\) closeInspector\(\);\s*exitFloatingPanel\(\);/);
  assert.match(html, /else if\(e\.key\.toLowerCase\(\)==='m'\)toggleMinimalView\(\);/);
  assert.doesNotMatch(html, /e\.key==='Escape'[^;\n]*setMinimalView/);

  // 3d.html minimal view CSS rules scoped cleanly via body.minimal:not(.cinema)
  for (const sel of [
    'header', '#stageMissionBar', '#inspectorBar', '#stageInspector', '.telemetry', '#mobilePredStrip',
    '.mcPlaque', '.mcScanClip', '.mcCorners', '.mcTitle', '.mcMeta', '.mcBtnPrinciple',
    '.stageTopLeft', '.tools', '.viewfoot', '#axisKey', '#dockSteps', '.dockInfo',
    '#btnSettleMute', '#btnSettlePrinciple', '#btnSettleDebrief',
    '.panelBar', '.consoleStationLabel', '#consoleModeHost',
    '#btnStepBack', '#btnStepFwd', '#altLive', '.mouse'
  ]) {
    assert.ok(
      styleBlock.includes(sel) && /body\.minimal:not\(\.cinema\)/.test(styleBlock),
      `Missing minimal view CSS coverage for ${sel}`
    );
  }
  assert.match(styleBlock, /\.mcBtnViewMode\{display:none\}/);
  assert.match(styleBlock, /body\.minimal:not\(\.cinema\) \.mcBtnViewMode\{/);
  assert.doesNotMatch(styleBlock, /body\.minimal:not\(\.cinema\)[^}]*#labelsOverlay/);
  assert.doesNotMatch(styleBlock, /body\.minimal:not\(\.cinema\)[^}]*(?:\.viewbar|#cameraPresetBar)/);

  // web/platform.css streamlines claim & replay banners in minimal view
  assert.match(platformCss, /body\.minimal:not\(\.cinema\) #platformClaimBanner\s*\{[^}]*display:\s*none\s*!important/);
  for (const id of ['#pfReplayRestart', '#pfReplayDetail', '#pfReplayCopyLink', '#pfReplayFork']) {
    assert.ok(platformCss.includes(id), `platform.css missing minimal rule for ${id}`);
  }

  // Domain glossary captures view mode terms
  assert.match(glossary, /\*\*标准视图\*\*:/);
  assert.match(glossary, /\*\*极简视图\*\*:/);
  assert.match(glossary, /\*\*沉浸视图\*\*:/);
});
