const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  createLesson1Scenario,
  generateVerifiedScenario,
  initialPlan,
  resolveAndSimulate,
  diagnosePrinciple,
  buildMissionConstraintsView,
} = require('./solver.cjs');

const ROOT = path.resolve(__dirname, '..');

test('deterministic replay reproduces exact simulation results across all 15 scenarios, bodies, and lesson stages', () => {
  // 1. Lesson Stage 1 & Stage 2
  const lessonSc1 = createLesson1Scenario();
  const lessonBurns1 = [{ id: 'b-1', timingMode: 'now', customTime: 0, dvT: 56.2, dvR: 0, dvN: 0, enabled: true }];
  const l1Res = resolveAndSimulate(lessonSc1, lessonBurns1);
  const l1Rebuilt = resolveAndSimulate(createLesson1Scenario(), JSON.parse(JSON.stringify(lessonBurns1)));
  assert.equal(l1Rebuilt.passed, l1Res.passed);
  assert.equal(l1Rebuilt.totalFuelUsed, l1Res.totalFuelUsed);

  const lessonBurns2 = JSON.parse(JSON.stringify(lessonSc1.refBurns));
  const l2Res = resolveAndSimulate(lessonSc1, lessonBurns2);
  assert.equal(l2Res.passed, true);
  const l2View = buildMissionConstraintsView(lessonSc1, l2Res, { mode: 'lesson', lessonStage: 2 });
  assert.ok(l2View.items.length >= 2);

  // 2. All 15 practice scenarios
  const cases = [
    ['transfer', null],
    ['deorbit', null],
    ['plane', null],
    ['debris', null],
    ['lunar', null],
    ['planet', 'mars'],
    ['moon', 'europa'],
    ['reentry', null],
    ['docking', null],
    ['l1', null],
    ['asteroid', null],
    ['landing', null],
    ['geo', null],
    ['constellation', null],
    ['freeReturn', null],
  ];

  for (const [type, bodyId] of cases) {
    const sc1 = generateVerifiedScenario(type, 'medium', `RPL-${type.toUpperCase()}`, bodyId);
    const burns = JSON.parse(JSON.stringify(sc1.refBurns));
    const res1 = resolveAndSimulate(sc1, burns);
    const diag1 = diagnosePrinciple(sc1, res1, burns, { mode: 'practice', control: 'pro' });

    // Reconstruct from saved compact metadata + burns JSON
    const sc2 = generateVerifiedScenario(type, 'medium', `RPL-${type.toUpperCase()}`, bodyId);
    const res2 = resolveAndSimulate(sc2, JSON.parse(JSON.stringify(burns)));
    const diag2 = diagnosePrinciple(sc2, res2, burns, { mode: 'practice', control: 'pro' });

    assert.equal(res2.passed, res1.passed, `${type} passed mismatch`);
    assert.equal(res2.score, res1.score, `${type} score mismatch`);
    assert.equal(res2.grade, res1.grade, `${type} grade mismatch`);
    assert.equal(res2.totalFuelUsed, res1.totalFuelUsed, `${type} fuel mismatch`);
    assert.equal(res2.totalDvMs, res1.totalDvMs, `${type} dv mismatch`);
    assert.equal(diag2.title, diag1.title, `${type} diagnosis mismatch`);
  }

  // 3. Reentry custom physical experiment mode
  const retSc = generateVerifiedScenario('reentry', 'easy', 'EXP-1');
  const expPlan = initialPlan(retSc);
  expPlan[0].model = { scaleHeight: 8.5, bodyArea: 14, chuteArea: 420, inflateSec: 4 };
  const expRes = resolveAndSimulate(retSc, JSON.parse(JSON.stringify(expPlan)));
  assert.equal(expRes.experiment, true);
  assert.equal(expRes.score, null);
});

test('3d.html preserves standalone single-file execution, sync markers, and platform docs', () => {
  const html = fs.readFileSync(path.join(ROOT, '3d.html'), 'utf8');

  // Standalone 3d.html must NOT hardcode external /web/platform.* requests
  assert.doesNotMatch(html, /\/web\/platform\.js/);
  assert.doesNotMatch(html, /\/web\/platform\.css/);

  // Bridge & sync boundaries remain intact
  assert.match(html, /window\.__PERIGEE_BRIDGE__/);
  assert.ok(html.includes('      const MU ='));
  assert.ok(html.includes('      const state = {'));
  assert.ok(html.includes('      function formatTimeMMSS'));
  assert.ok(html.includes('      // 6. THREE'));
  assert.ok(html.includes('      const SUN_DIR ='));
  assert.ok(html.includes('      // =========================================================================\n      // 7. WORKBENCH STATE ACTIONS'));

  // Domain Glossary and ADRs exist with expected terms
  const glossary = fs.readFileSync(path.join(ROOT, 'GLOSSARY.md'), 'utf8');
  for (const term of ['**学员**', '**教员**', '**训练记录**', '**训练回放**']) {
    assert.ok(glossary.includes(term), `Missing glossary term: ${term}`);
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'docs', 'adr', '0002-zero-dep-node-sqlite-web-platform.md')));
  assert.ok(fs.existsSync(path.join(ROOT, 'docs', 'adr', '0003-deterministic-replay-with-score-snapshot.md')));
});
