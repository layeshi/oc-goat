'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const webSolver = require('./solver.cjs');
const mpPhysics = require('../miniprogram/core/physics.js');
const vm = require('../miniprogram/packages/sim/pages/workbench/viewmodel.js');
const { drawPrincipleDiagram } = require('../miniprogram/packages/sim/pages/workbench/charts.js');

const ALL_SCENARIO_TYPES = [
  'transfer', 'plane', 'geo', 'constellation',
  'debris', 'docking', 'deorbit', 'reentry',
  'lunar', 'freeReturn', 'landing',
  'planet', 'moon', 'l1', 'asteroid',
];

function collectGuideStrings(guide) {
  const parts = [
    guide.title,
    guide.subtitle,
    guide.badge,
    guide.intuition,
    ...(guide.mechanism || []),
    guide.diagram?.caption || '',
    ...(guide.diagram?.tags || []),
    ...(guide.effects || []).flatMap(e => [e.control, e.increase, e.decrease]),
    ...(guide.proNotes || []),
    ...(guide.prompts || []),
    guide.quiz?.question || '',
    ...(guide.quiz?.options || []).flatMap(o => [o.label, o.explain]),
    ...(guide.formulas || []).flatMap(f => [f.expr, f.desc]),
    guide.diagnosis?.title || '',
    guide.diagnosis?.body || '',
  ];
  return parts.join('\n');
}

test('buildPrincipleGuide covers Lesson 01 stages, all 15 scenarios x 3 difficulties, and all 24 solar bodies without spoilers', () => {
  // Lesson 01 stages 1-3
  const lessonSc = webSolver.createLesson1Scenario();
  for (const stage of [1, 2, 3]) {
    const burns = stage === 1
      ? [{ id: 'b-1', timingMode: 'now', customTime: 0, dvT: 0, dvR: 0, dvN: 0, enabled: true }]
      : lessonSc.refBurns;
    const res = webSolver.resolveAndSimulate(lessonSc, burns);
    const guide = webSolver.buildPrincipleGuide(lessonSc, res, burns, { mode: 'lesson', lessonStage: stage, control: 'basic' });
    assert.ok(guide.title && guide.intuition);
    assert.ok(guide.mechanism.length >= 2);
    assert.equal(guide.diagram.kind, 'hohmann');
    assert.equal(guide.prompts.length, 2);
    assert.equal(guide.quiz.options.filter(o => o.correct).length, 1);
    assert.ok(guide.formulas.length >= 2);
    const text = collectGuideStrings(guide);
    assert.equal(text.includes(lessonSc.refBurns[0].dvT.toFixed(1)), false, 'Lesson guide leaked B1 dvT');
    assert.equal(text.includes(lessonSc.refBurns[1].dvT.toFixed(1)), false, 'Lesson guide leaked B2 dvT');
  }

  // All 15 scenario types x 3 difficulties
  for (const type of ALL_SCENARIO_TYPES) {
    for (const diff of ['easy', 'medium', 'hard']) {
      const sc = webSolver.generateVerifiedScenario(type, diff, `PG-${type}-${diff}`);
      const burns = webSolver.initialPlan(sc);
      const res = webSolver.resolveAndSimulate(sc, burns);

      const gBasic = webSolver.buildPrincipleGuide(sc, res, burns, { mode: 'practice', control: 'basic', difficulty: diff });
      const gPro = webSolver.buildPrincipleGuide(sc, res, burns, { mode: 'practice', control: 'pro', difficulty: diff });

      for (const g of [gBasic, gPro]) {
        assert.ok(g.title.length > 0, `${type} missing title`);
        assert.ok(g.intuition.length > 0, `${type} missing intuition`);
        assert.ok(g.mechanism.length >= 2, `${type} mechanism too short`);
        assert.ok(g.diagram && g.diagram.kind, `${type} missing diagram`);
        assert.ok(g.effects.length >= 1, `${type} missing effects`);
        assert.equal(g.prompts.length, 2, `${type} should have 2 prompts`);
        assert.ok(g.quiz && g.quiz.options.length === 3, `${type} should have 3 quiz options`);
        assert.equal(g.quiz.options.filter(o => o.correct).length, 1, `${type} quiz should have 1 correct option`);
        assert.ok(g.formulas.length >= 2, `${type} missing formulas`);
        assert.ok(g.diagnosis && g.diagnosis.body.length > 0, `${type} missing diagnosis`);
      }

      // Check zero-spoiler: exact solution burn numbers must not appear in guide strings
      const b0 = sc.refBurns[0] || {};
      const b1 = sc.refBurns[1] || {};
      const spoilerCandidates = [];
      if (Number.isFinite(b0.dvT) && Math.abs(b0.dvT) > 1.2) {
        spoilerCandidates.push(Math.abs(b0.dvT).toFixed(type === 'lunar' || type === 'freeReturn' ? 3 : 1));
      }
      if (Number.isFinite(b1.dvT) && Math.abs(b1.dvT) > 1.2) {
        spoilerCandidates.push(Math.abs(b1.dvT).toFixed(1));
      }
      if (Number.isFinite(b0.dvY) && Math.abs(b0.dvY) > 1.2) {
        spoilerCandidates.push(Math.abs(b0.dvY).toFixed(1));
      }
      if (Number.isFinite(b0.ignite)) {
        spoilerCandidates.push(`${b0.ignite} m`);
      }
      const combined = collectGuideStrings(gBasic) + '\n' + collectGuideStrings(gPro);
      for (const token of spoilerCandidates) {
        assert.equal(combined.includes(token), false, `${type} ${diff} guide leaked solution token "${token}"`);
      }
    }
  }

  // All 24 solar system bodies
  assert.equal(webSolver.SOLAR_BODY_LIST.length, 24);
  for (const body of webSolver.SOLAR_BODY_LIST) {
    const sc = webSolver.generateVerifiedScenario(body.kind, 'easy', `BODY-${body.id}`, body.id);
    const burns = webSolver.initialPlan(sc);
    const res = webSolver.resolveAndSimulate(sc, burns);
    const g = webSolver.buildPrincipleGuide(sc, res, burns, { mode: 'practice', control: 'pro', difficulty: 'easy' });
    assert.equal(g.diagram.kind, 'capture');
    assert.ok(g.title.includes(body.name), `Expected body name ${body.name} in title`);
    if (body.ring && body.ring.opacity > 0.35 && sc.hazard.kind === 'ring') {
      assert.equal(g.diagram.variant, 'ring');
    } else if (body.atmKm > 0) {
      assert.equal(g.diagram.variant, 'atm');
    }
  }
});

test('diagnosePrinciple prioritizes single root cause and verifies passed maneuvers', () => {
  // 1. Plane change pure normal without -T compensation
  const scPlane = webSolver.generateVerifiedScenario('plane', 'easy', 'DIAG-PLN');
  const pureN = [{ id: 'b-1', timingMode: scPlane.refBurns[0].timingMode, customTime: 0, dvT: 0, dvR: 0, dvN: scPlane.refBurns[0].dvN, enabled: true }];
  const resPureN = webSolver.resolveAndSimulate(scPlane, pureN);
  const diagPlane = webSolver.diagnosePrinciple(scPlane, resPureN, pureN);
  assert.equal(diagPlane.code, 'PLANE_ELLIPSE_COUPLE');
  assert.equal(diagPlane.tone, 'warn');

  // 2. Fuel failure takes priority over target misses
  const scTrf = webSolver.generateVerifiedScenario('transfer', 'hard', 'DIAG-TRF');
  const hugeBurn = [{ id: 'b-1', timingMode: 'now', customTime: 0, dvT: 3000, dvR: 0, dvN: 0, enabled: true }];
  const resFuel = webSolver.resolveAndSimulate(scTrf, hugeBurn);
  assert.ok(resFuel.fuelFailure);
  assert.equal(webSolver.diagnosePrinciple(scTrf, resFuel, hugeBurn).code, 'FUEL_LIMIT');

  // 3. Reentry no-entry vs overload vs chute lock vs passed
  const scRet = webSolver.generateVerifiedScenario('reentry', 'hard', 'A0');
  const resNoEntry = webSolver.resolveAndSimulate(scRet, [{ id: 'b-1', timingMode: 'now', dvT: -5, openKm: 4 }]);
  assert.equal(webSolver.diagnosePrinciple(scRet, resNoEntry).code, 'NO_ENTRY');
  const resOverload = webSolver.resolveAndSimulate(scRet, [{ id: 'b-1', timingMode: 'now', dvT: -165, openKm: 4 }]);
  assert.equal(webSolver.diagnosePrinciple(scRet, resOverload).code, 'OVERLOAD');
  const resLock = webSolver.resolveAndSimulate(scRet, [{ id: 'b-1', timingMode: 'now', dvT: -115, openKm: 12 }]);
  assert.equal(webSolver.diagnosePrinciple(scRet, resLock).code, 'CHUTE_LOCK');
  assert.equal(webSolver.diagnosePrinciple(scRet, scRet.refResult, scRet.refBurns).tone, 'ok');

  // 4. Planetary pre-burn hazard vs hyperbolic escape vs passed
  const scSat = webSolver.generateVerifiedScenario('planet', 'easy', 'DIAG-SAT', 'saturn');
  const resFlyby = webSolver.resolveAndSimulate(scSat, [scSat.refBurns[0], { id: 'b-2', timingMode: 'periapsis', dvT: -50, dvR: 0, dvN: 0 }]);
  assert.equal(webSolver.diagnosePrinciple(scSat, resFlyby).code, 'HYPERBOLIC_ESCAPE');
  assert.equal(webSolver.diagnosePrinciple(scSat, scSat.refResult, scSat.refBurns).tone, 'ok');

  // 5. Lesson stage 1 ready vs init
  const l1 = webSolver.createLesson1Scenario();
  const l1InitRes = webSolver.resolveAndSimulate(l1, [{ id: 'b-1', timingMode: 'now', dvT: 0, dvR: 0, dvN: 0 }]);
  assert.equal(webSolver.diagnosePrinciple(l1, l1InitRes, [], { mode: 'lesson', lessonStage: 1 }).code, 'LESSON_S1_INIT');
  const l1ReadyRes = webSolver.resolveAndSimulate(l1, [l1.refBurns[0]]);
  assert.equal(webSolver.diagnosePrinciple(l1, l1ReadyRes, [l1.refBurns[0]], { mode: 'lesson', lessonStage: 1 }).code, 'LESSON_S1_OK');
});

test('buildMissionConstraintsView mirrors res.constraints and scopes Lesson Stage 1 properly', () => {
  const l1 = webSolver.createLesson1Scenario();
  const l1Stage1Res = webSolver.resolveAndSimulate(l1, [l1.refBurns[0]]);
  const cStage1 = webSolver.buildMissionConstraintsView(l1, l1Stage1Res, { mode: 'lesson', lessonStage: 1 });
  assert.equal(cStage1.totalCount, 2);
  assert.equal(cStage1.allPassed, true);

  for (const type of ALL_SCENARIO_TYPES) {
    const sc = webSolver.generateVerifiedScenario(type, 'easy', `MC-${type}`);
    const viewPass = webSolver.buildMissionConstraintsView(sc, sc.refResult);
    assert.equal(viewPass.totalCount, sc.refResult.constraints.length);
    assert.equal(viewPass.allPassed, true);
    assert.ok(viewPass.goalSummary.length > 0);
  }
});

test('Mini Program kernel, ViewModel, and 2D diagram canvas match 3d.html across all 13 diagram kinds', () => {
  for (const type of ALL_SCENARIO_TYPES) {
    const sc = webSolver.generateVerifiedScenario(type, 'medium', `MP-PG-${type}`);
    const burns = webSolver.initialPlan(sc);
    const resW = webSolver.resolveAndSimulate(sc, burns);
    const resM = mpPhysics.resolveAndSimulate(sc, burns);

    const gW = webSolver.buildPrincipleGuide(sc, resW, burns, { mode: 'practice', control: 'pro', difficulty: 'medium' });
    const gM = mpPhysics.buildPrincipleGuide(sc, resM, burns, { mode: 'practice', control: 'pro', difficulty: 'medium' });
    assert.deepEqual(JSON.parse(JSON.stringify(gM)), JSON.parse(JSON.stringify(gW)), `Mini Program buildPrincipleGuide drifted on ${type}`);

    const cW = webSolver.buildMissionConstraintsView(sc, resW);
    const cM = mpPhysics.buildMissionConstraintsView(sc, resM);
    assert.deepEqual(JSON.parse(JSON.stringify(cM)), JSON.parse(JSON.stringify(cW)), `Mini Program buildMissionConstraintsView drifted on ${type}`);

    const fakeState = {
      mode: 'practice',
      scenarioType: type,
      lessonStage: 2,
      difficulty: 'medium',
      control: 'pro',
      scenario: sc,
      burns,
      simResult: resM,
    };
    const vmCard = vm.buildConstraintsCard(fakeState);
    const vmGuide = vm.buildPrincipleGuideVM(fakeState, gM.quiz.options[0].id);
    assert.equal(vmCard.totalCount, resM.constraints.length);
    assert.ok(vmGuide.quizExplain.length > 0);
  }

  // Exercise drawPrincipleDiagram across all 13 diagram kinds on mock 2D Canvas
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
    stroke() { calls.push('stroke'); },
    fill() { calls.push('fill'); },
    arc() {},
    setLineDash() {},
    fillText() { calls.push('text'); },
  };
  const kinds = [
    ['hohmann', 'up'], ['hohmann', 'down'], ['hohmann', 'stage1'],
    ['plane', 'up'], ['plane', 'down'], ['deorbit', 'circ'], ['deorbit', 'ellip'], ['debris', 'phase'],
    ['docking', 'cw'], ['reentry', 'corridor'], ['lunar', 'capture'],
    ['freeReturn', 'figure8'], ['landing', 'powered'],
    ['capture', 'ring'], ['capture', 'atm'], ['capture', 'airless'], ['capture', 'weak'],
    ['phasing', 'east'], ['phasing', 'west'], ['phasing', 'constellation'], ['l1', 'saddle'], ['asteroid', 'flyby'],
  ];
  for (const [kind, variant] of kinds) {
    calls.length = 0;
    const diagram = { kind, variant, caption: 'test' };
    const scene = mpPhysics.buildPrincipleScene(diagram);
    assert.deepEqual(scene, JSON.parse(JSON.stringify(webSolver.buildPrincipleScene(diagram))));
    for (const item of scene.items) {
      for (const [x,y] of item.points || [[item.x,item.y]]) {
        assert.ok(x >= 0 && x <= scene.width && y >= 0 && y <= scene.height, kind+' out of bounds');
      }
    }
    drawPrincipleDiagram(mockCtx, 300, 166, diagram);
    assert.ok(calls.includes('stroke') || calls.includes('fill'), `Diagram ${kind}/${variant} drew nothing`);
    assert.ok(calls.includes('text'), `Diagram ${kind}/${variant} drew no labels`);
  }
});

const sceneItems = (kind, variant, options) =>
  mpPhysics.buildPrincipleScene({ kind, variant, ...options }).items;
const paths = items => items.filter(i => i.type === 'line').map(i => i.points);
const center = item => [item.x, item.y];
const dist = ([x,y], [u,v]) => Math.hypot(x-u, y-v);
const near = (a, b) => assert.ok(Math.abs(a-b) < 1e-6, `${a} ≠ ${b}`);

test('transfer ellipses share the Earth focus and the correct initial and final apses', () => {
  for (const variant of ['up', 'down', 'stage1']) {
    for (const elliptic of [true, false]) {
      if (variant === 'stage1' && elliptic) continue;
      const items = sceneItems('hohmann', variant, { elliptic });
      const earth = center(items.find(i => i.text === '地'));
      const [initial, target, transfer] = paths(items);
      const [first, last] = [transfer[0], transfer.at(-1)];
      near(dist(first,center(items.find(i => i.text === '1'))), 0);
      near(dist(last,center(items.find(i => i.text === '2'))), 0);
      near(Math.min(...initial.map(p => dist(p,first))), 0);
      near(dist(last,earth), dist(target[0],earth));
      assert.equal(dist(first,earth) > dist(last,earth), variant === 'down');
      const otherFocus = first.map((v,i) => v+last[i]-earth[i]);
      for (const p of transfer) near(dist(p,earth)+dist(p,otherFocus), dist(first,last));
      if (variant === 'stage1') {
        const returning = paths(items).filter(points => points.length > 50).at(-1);
        near(dist(returning[0],last), 0);
        near(dist(returning.at(-1),first), 0);
      }
    }
  }
});

test('entry crosses 120 km inwards before theoretical perigee', () => {
  for (const v of ['circ','ellip']) {
    const items = sceneItems('deorbit',v);
    const earth = center(items.find(i => i.text === '地'));
    const [initial,boundary,inbound,extension] = paths(items).filter(p => p.length > 50);
    const r = dist(earth,boundary[0]);
    near(dist(initial[0],inbound[0]),0);
    near(dist(earth,inbound.at(-1)),r);
    near(dist(inbound.at(-1),extension[0]),0);
    assert.ok(inbound.slice(0,-1).every(p => dist(p,earth) > r));
    assert.ok(extension.slice(1).every(p => dist(p,earth) < r));
  }
});

test('phasing returns to the same tangent point, with the correct period change and formation size', () => {
  for (const v of ['east','west','constellation']) {
    const items = sceneItems('phasing',v,{ count: 8 });
    const earth = center(items.find(i => i.text === '地'));
    const [circle,ellipse] = paths(items);
    near(dist(circle[0],ellipse[0]),0);
    near(dist(circle[0],ellipse.at(-1)),0);
    const sign = v === 'east' ? -1 : 1;
    assert.ok(ellipse.slice(1,-1).every(p => (dist(p,earth)-dist(circle[0],earth))*sign > 0));
    if (v === 'constellation') {
      const sats = items.filter(i => i.type === 'dot').slice(-8).map(center);
      sats.forEach((p,i) => near(dist(p,sats[(i+1)%8]),dist(sats[0],sats[1])));
    }
  }
});

test('plane change preserves speed and points the impulse from old to new tip', () => {
  for (const v of ['up','down']) {
    const arrows = paths(sceneItems('plane',v)).filter(p => p.length === 2);
    const [before,after,delta] = arrows;
    near(dist(...before),dist(...after));
    assert.deepEqual(delta,[before[1],after[1]]);
    assert.ok(delta[1][0] < delta[0][0]);
    assert.equal(delta[1][1] < delta[0][1],v === 'up');
  }
});

test('capture arrives on a safe periapsis of the selected circular or elliptical orbit', () => {
  for (const body of webSolver.SOLAR_BODY_LIST) {
    const sc = webSolver.generateVerifiedScenario(body.kind,'easy','orbit-'+body.id,body.id);
    const { diagram } = webSolver.buildPrincipleGuide(sc, sc.refResult, sc.refBurns);
    assert.equal(diagram.circular,sc.isCircular);
    const items = mpPhysics.buildPrincipleScene(diagram).items;
    const focus = center(items.find(i => i.type === 'dot'));
    const curves = paths(items).filter(p => p.length > 50);
    const [orbit,approach,escape] = curves.slice(-3);
    near(dist(approach.at(-1),orbit[0]),0);
    near(dist(escape[0],orbit[0]),0);
    const radii = orbit.map(p => dist(p,focus));
    near(Math.min(...radii),radii[0]);
    assert.equal(Math.max(...radii)-radii[0] < 1e-6,sc.isCircular);
    const limit = curves.length === 4 ? dist(curves[0][0],focus) : items[0].r;
    assert.ok([...orbit,...approach].every(p => dist(p,focus) > limit));
  }
});

test('closest approach is perpendicular to relative motion for debris and asteroid', () => {
  const debris = sceneItems('debris','phase');
  const [sat,fragment] = debris.filter(i => i.type === 'dot').slice(-2).map(center);
  // Satellite moves right and fragment down at equal speeds in the local example.
  near((sat[0]-fragment[0])-(sat[1]-fragment[1]),0);
  assert.ok(dist(sat,fragment)>0);
  const asteroid = sceneItems('asteroid','flyby');
  const [,burn,end] = paths(asteroid)[1];
  const [body,foot] = paths(asteroid).find(p => p.length === 2 && p[0][1] > p[1][1] && p[0][0] > p[1][0]);
  near((body[0]-foot[0])*(end[0]-burn[0])+(body[1]-foot[1])*(end[1]-burn[1]),0);
});

test('Domain docs (GLOSSARY.md, ADR-0001) and Web UI static anchors exist', () => {
  const glossary = fs.readFileSync(path.join(ROOT, 'GLOSSARY.md'), 'utf8');
  const adr = fs.readFileSync(path.join(ROOT, 'docs/adr/0001-principle-guide-in-synced-kernel.md'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, '3d.html'), 'utf8');

  for (const term of ['**任务约束卡**', '**原理引导**', '**原理诊断**', '**即时提示**', '**参考答案**']) {
    assert.ok(glossary.includes(term), `Missing ${term} in GLOSSARY.md`);
  }
  assert.ok(adr.includes('accepted') || adr.includes('Status'));
  assert.ok(html.includes('id="missionConstraintsCard"'));
  assert.ok(html.includes('id="btnPrinciple"'));
  assert.ok(html.includes('id="principleModal"'));
  assert.ok(html.includes('id="btnClosePrinciple"'));
  assert.ok(html.includes('id="tabPanelPrinciple"'));
  assert.ok(html.includes('id="btnSettlePrinciple"'));
  assert.ok(html.includes(':root[data-theme=light] .missionConstraintsCard'));
  assert.ok(html.includes(':root[data-theme=light] .principlePanel'));
  assert.ok(html.indexOf('id="principleModal"') < html.indexOf('id="tabPanelPrinciple"'), 'Principle guide should live inside #principleModal rather than embedded #stageInspector');
  assert.ok(html.includes('id="inspectorModal" class="inspectorModal" role="dialog" aria-modal="true"'), 'Analysis/debrief/answer should present in #inspectorModal dialog');
  assert.ok(html.includes('.stage[data-planner-open=true] :is(.telemetry,.transport)'), 'Planner curve panel should collapse lower telemetry/transport dock to preserve 3D viewport size');
  assert.ok(html.indexOf('id="inspectorBar"') < html.indexOf('<section id="stageInspector"'), 'Planner curve panel should occupy lower dock slot below #inspectorBar');
  assert.ok(html.indexOf('id="inspectorBar"') < html.indexOf('<section id="inspectorModal"'), '#inspectorModal should live outside #viewport3d');

  const mpWxml = fs.readFileSync(path.join(ROOT, 'miniprogram/packages/sim/pages/workbench/workbench.wxml'), 'utf8');
  assert.ok(mpWxml.includes('class="prin-modal card"'), 'Mini Program principle guide should use modal popup');
});

test('principle radicals preserve inner parentheses and separate adjacent terms', () => {
  const parts = mpPhysics.principleMathParts;
  assert.deepEqual(parts('Δv₁ = √(μ(2/r₁ − 1/a_t)) − √(μ/r₁)'), [
    { text: 'Δv₁ = ' }, { root: true, text: 'μ(2/r₁ − 1/a_t)' },
    { text: ' − ' }, { root: true, text: 'μ/r₁' }
  ]);
  assert.deepEqual(parts('√ρ · v³'), [{ root: true, text: 'ρ' }, { text: ' · v³' }]);
  assert.deepEqual(parts('√(μ/r'), [{ text: '√(μ/r' }]);
});
