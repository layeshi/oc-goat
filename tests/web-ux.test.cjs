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
  clock + uxBlock + '\n({formatPlanetaryTargetHtml,isTextInputActive,getDockGates,getNextUnconfirmedDockGate,clampDockTime,invalidateDockConfirmationsOnEdit,computeSafeShotDistance,formatTimeExact,deriveDynamicTeachingHint})',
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
});
