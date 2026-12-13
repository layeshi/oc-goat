// Verify that every scenario's success and failure branches classify into
// distinct, physically accurate settlement animation outcomes.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  generateVerifiedScenario,
  createLesson1Scenario,
  resolveAndSimulate,
  classifyOutcome
} = require('./solver.cjs');

function assertOutcome(out, expectedKind, expectedPassed, expectedScene) {
  assert.equal(out.kind, expectedKind);
  assert.equal(out.passed, expectedPassed);
  if (expectedScene) assert.equal(out.scene, expectedScene);
  assert.ok(out.code && out.title && out.subtitle, 'outcome needs code/title/subtitle');
  assert.ok(['success', 'catastrophe', 'warning', 'drift'].includes(out.tone));
  assert.ok(out.duration >= 4 && out.duration <= 7);
}

test('lesson 1 stage 1 and transfer cover success, miss, fuel exhaustion, burnup, and escape', () => {
  const lesson = createLesson1Scenario();
  const b1Only = [{ ...lesson.refBurns[0] }];
  assertOutcome(
    classifyOutcome(lesson, resolveAndSimulate(lesson, b1Only), b1Only, { mode: 'lesson', lessonStage: 1 }),
    'lesson1_step1_pass', true, 'orbit'
  );
  const b1Low = [{ ...lesson.refBurns[0], dvT: 10 }];
  assertOutcome(
    classifyOutcome(lesson, resolveAndSimulate(lesson, b1Low), b1Low, { mode: 'lesson', lessonStage: 1 }),
    'lesson1_step1_fail', false, 'orbit'
  );
  assertOutcome(
    classifyOutcome(lesson, lesson.refResult, lesson.refBurns, { mode: 'lesson', lessonStage: 2 }),
    'transfer_success', true, 'orbit'
  );

  const sc = generateVerifiedScenario('transfer', 'easy', 'TRF-101');
  assertOutcome(classifyOutcome(sc, sc.refResult, sc.refBurns), 'transfer_success', true, 'orbit');
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, []), []), 'orbit_miss', false, 'orbit');

  const highFuelSc = { ...sc, fuelBudgetKg: 50000 };
  const crashBurn = [{ id: 'c', timingMode: 'now', dvT: -350, dvR: 0, dvN: 0, enabled: true }];
  assertOutcome(classifyOutcome(highFuelSc, resolveAndSimulate(highFuelSc, crashBurn), crashBurn), 'atm_burnup', false, 'orbit');
  const escBurn = [{ id: 'e', timingMode: 'now', dvT: 4200, dvR: 0, dvN: 0, enabled: true }];
  assertOutcome(classifyOutcome(highFuelSc, resolveAndSimulate(highFuelSc, escBurn), escBurn), 'earth_escape', false, 'orbit');

  const overBurn = [{ id: 'f', timingMode: 'now', dvT: 900, dvR: 0, dvN: 0, enabled: true }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, overBurn), overBurn), 'fuel_exhausted', false, 'orbit');
});

test('deorbit and plane cover nominal and failure outcomes', () => {
  const deo = generateVerifiedScenario('deorbit', 'easy', 'DEO-101');
  assertOutcome(classifyOutcome(deo, deo.refResult, deo.refBurns), 'deorbit_success', true, 'orbit');
  assertOutcome(classifyOutcome(deo, resolveAndSimulate(deo, []), []), 'deorbit_stranded', false, 'orbit');
  const deoFuel = [{ id: 'f', timingMode: 'now', dvT: -1800, dvR: 0, dvN: 0, enabled: true }];
  assertOutcome(classifyOutcome(deo, resolveAndSimulate(deo, deoFuel), deoFuel), 'fuel_exhausted', false, 'orbit');

  const pln = generateVerifiedScenario('plane', 'easy', 'PLN-101');
  assertOutcome(classifyOutcome(pln, pln.refResult, pln.refBurns), 'plane_success', true, 'orbit');
  assertOutcome(classifyOutcome(pln, resolveAndSimulate(pln, []), []), 'plane_misaligned', false, 'orbit');
});

test('debris separates clean avoidance, direct impact, near-miss breach, and band violation', () => {
  const sc = generateVerifiedScenario('debris', 'medium', 'DEB-101');
  assertOutcome(classifyOutcome(sc, sc.refResult, sc.refBurns), 'debris_success', true, 'orbit');
  // Zero burn hits within < 3.5 km -> kinetic impact
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, []), []), 'debris_impact', false, 'orbit');

  // Tiny burn nudges DCA into (5, safeDistKm) -> near miss corridor breach
  let nearRes = null, nearBurn = null;
  for (const dvT of [0.6, 0.9, 1.2, 1.6, 2.0, -0.9, -1.5]) {
    const b = [{ id: 'n', timingMode: 'now', dvT, dvR: 0, dvN: 0, enabled: true }];
    const r = resolveAndSimulate(sc, b);
    if (!r.passed && r.debrisProfile.dcaKm >= 5 && r.debrisProfile.dcaKm < sc.safeDistKm) {
      nearRes = r; nearBurn = b; break;
    }
  }
  assert.ok(nearRes, 'expected a near-miss corridor breach burn');
  assertOutcome(classifyOutcome(sc, nearRes, nearBurn), 'debris_near_miss', false, 'orbit');

  // Large tangential burn avoids debris but bursts out of the allowed altitude band
  const bigSc = { ...sc, fuelBudgetKg: 200 };
  const bandBurn = [{ id: 'b', timingMode: 'now', dvT: 40, dvR: 0, dvN: 0, enabled: true }];
  const bandRes = resolveAndSimulate(bigSc, bandBurn);
  assert.ok(bandRes.debrisProfile.dcaKm >= sc.safeDistKm && !bandRes.passed);
  assertOutcome(classifyOutcome(bigSc, bandRes, bandBurn), 'debris_band_violation', false, 'orbit');
});

test('lunar transfer separates capture, moon impact, flyby escape, miss, and off-spec orbit', () => {
  const sc = generateVerifiedScenario('lunar', 'easy', 'LUN-101');
  assertOutcome(classifyOutcome(sc, sc.refResult, sc.refBurns), 'lunar_capture_success', true, 'lunar');

  // Over-braking at perilune crashes into Moon
  const crashBurns = sc.refBurns.map((b, i) => i ? { ...b, dvT: -1350 } : { ...b });
  const bigSc = { ...sc, fuelBudgetKg: 1200 };
  assertOutcome(classifyOutcome(bigSc, resolveAndSimulate(bigSc, crashBurns), crashBurns), 'lunar_impact', false, 'lunar');

  // Zero braking at perilune -> hyperbolic flyby escape
  const flybyBurns = sc.refBurns.map((b, i) => i ? { ...b, dvT: 0 } : { ...b });
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, flybyBurns), flybyBurns), 'lunar_flyby_escape', false, 'lunar');

  // Weak TLI injection -> misses Moon cleanly (never reaches Moon SOI or Earth atmosphere)
  const missBurns = sc.refBurns.map((b, i) => i ? { ...b } : { ...b, dvT: 2600 });
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, missBurns), missBurns), 'lunar_miss', false, 'lunar');

  // Moderate braking captures into eccentric off-spec lunar orbit
  const offBurns = sc.refBurns.map((b, i) => i ? { ...b, dvT: b.dvT * 0.72 } : { ...b });
  const offRes = resolveAndSimulate(sc, offBurns);
  assert.ok(offRes.arrived && offRes.orbit?.isElliptical && !offRes.passed);
  assertOutcome(classifyOutcome(sc, offRes, offBurns), 'lunar_orbit_off', false, 'lunar');
});

test('freeReturn separates nominal entry, moon impact, steep burnup, shallow skip, and lost in space', () => {
  const sc = generateVerifiedScenario('freeReturn', 'easy', 'FLY-101');
  assertOutcome(classifyOutcome(sc, sc.refResult, sc.refBurns), 'freereturn_success', true, 'lunar');

  // Sweep perturbations to explicitly verify lunar_impact, freereturn_steep_burnup, freereturn_shallow_skip, and freereturn_lost
  const refDv = sc.refBurns[0].dvT;
  const hitB = [{ ...sc.refBurns[0], dvT: refDv - 4.0 }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, hitB), hitB), 'lunar_impact', false, 'lunar');

  const steepB = [{ ...sc.refBurns[0], dvT: refDv + 4.0 }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, steepB), steepB), 'freereturn_steep_burnup', false, 'lunar');

  const skipB = [{ ...sc.refBurns[0], dvT: +(refDv - 0.010).toFixed(3) }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, skipB), skipB), 'freereturn_shallow_skip', false, 'lunar');

  const lostB = [{ ...sc.refBurns[0], dvT: 2950 }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, lostB), lostB), 'freereturn_lost', false, 'lunar');
});

test('docking separates lock-in success, manual/auto retreat, fuel abort, and window timeout', () => {
  const sc = generateVerifiedScenario('docking', 'medium', 'RDV-101');
  assertOutcome(classifyOutcome(sc, sc.refResult, sc.refBurns), 'docking_success', true, 'dock');

  const manualRet = [{ ...sc.refBurns[0], retreat: true }];
  const manualOut = classifyOutcome(sc, resolveAndSimulate(sc, manualRet), manualRet);
  assertOutcome(manualOut, 'docking_retreat', false, 'dock');
  assert.equal(manualOut.detail.manual, true);

  const autoRet = [{ ...sc.refBurns[0], speed: sc.maxSpeed + 4 }];
  const autoOut = classifyOutcome(sc, resolveAndSimulate(sc, autoRet), autoRet);
  assertOutcome(autoOut, 'docking_retreat', false, 'dock');
  assert.equal(autoOut.detail.manual, false);

  const fuelSc = { ...sc, fuelBudgetKg: 0.5 };
  assertOutcome(classifyOutcome(fuelSc, resolveAndSimulate(fuelSc, sc.refBurns), sc.refBurns), 'docking_fuel_abort', false, 'dock');

  const tightSc = { ...sc, deadlineSec: Math.floor(sc.refResult.endTime - 60) };
  assertOutcome(classifyOutcome(tightSc, resolveAndSimulate(tightSc, sc.refBurns), sc.refBurns), 'docking_timeout', false, 'dock');
});

test('reentry separates touchdown, crash, overload, skip-out, no-entry, and timeout', () => {
  const sc = generateVerifiedScenario('reentry', 'hard', 'A0');
  assertOutcome(classifyOutcome(sc, sc.refResult, sc.refBurns), 'reentry_success', true, 'return_ground');

  // Chute locked overspeed -> crash
  const crashPlan = [{ ...sc.refBurns[0], dvT: -115, openKm: 12 }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, crashPlan), crashPlan), 'reentry_crash', false, 'return_ground');

  // Late opening -> partial chute, hard ground crash
  const latePlan = [{ ...sc.refBurns[0], dvT: -115, openKm: 0.1 }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, latePlan), latePlan), 'reentry_crash', false, 'return_ground');

  // Steep retrograde within fuel budget -> peak G overload even if touchdown is gentle
  const overloadPlan = [{ ...sc.refBurns[0], dvT: -165, openKm: 4 }];
  const overloadRes = resolveAndSimulate(sc, overloadPlan);
  assert.ok(overloadRes.landing && overloadRes.peakG > sc.maxG);
  assertOutcome(classifyOutcome(sc, overloadRes, overloadPlan), 'reentry_overload', false, 'return_ground');

  // Timeout aloft before touching ground
  const toSc = { ...sc, deadlineSec: sc.refResult.openTime + 15 };
  assertOutcome(classifyOutcome(toSc, resolveAndSimulate(toSc, sc.refBurns), sc.refBurns), 'reentry_timeout', false, 'return_ground');

  // Zero brake -> never enters atmosphere
  const noEntryPlan = [{ ...sc.refBurns[0], dvT: 0 }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, noEntryPlan), noEntryPlan), 'reentry_no_entry', false, 'return_orbit');

  // Grazing brake -> enters and skips back above 120 km
  const skipPlan = [{ ...sc.refBurns[0], dvT: -85, openKm: 4 }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, skipPlan), skipPlan), 'reentry_skip_out', false, 'return_orbit');
});

test('lunar soft landing separates success, crash, tip-over, off-target, and timeout', () => {
  const sc = generateVerifiedScenario('landing', 'easy', 'LND-101');
  assertOutcome(classifyOutcome(sc, sc.refResult, sc.refBurns), 'landing_success', true, 'landing');

  // Very late ignition -> hard lunar crash
  const crashB = [{ ...sc.refBurns[0], ignite: 35 }];
  assertOutcome(classifyOutcome(sc, resolveAndSimulate(sc, crashB), crashB), 'landing_crash', false, 'landing');

  // Zero horizontal trim -> vertical soft but horizontal skid tip-over
  const tipB = [{ ...sc.refBurns[0], trim: 0 }];
  const tipRes = resolveAndSimulate(sc, tipB);
  assert.ok(tipRes.landed && !tipRes.crashed && Math.abs(tipRes.final.vx) > 1);
  assertOutcome(classifyOutcome(sc, tipRes, tipB), 'landing_tip_over', false, 'landing');

  // Shift target far away -> gentle upright off-target touchdown
  const offSc = { ...sc, targetX: sc.targetX + 80 };
  assertOutcome(classifyOutcome(offSc, resolveAndSimulate(offSc, sc.refBurns), sc.refBurns), 'landing_off_target', false, 'landing');

  // Very slow hover high up -> timeout aloft
  const toSc = { ...sc, fuelBudgetKg: 60 };
  const toB = [{ ...sc.refBurns[0], ignite: sc.height - 20, sink: 0.5 }];
  const toRes = resolveAndSimulate(toSc, toB);
  assert.ok(!toRes.landed);
  assertOutcome(classifyOutcome(toSc, toRes, toB), 'landing_timeout', false, 'landing');
});

test('geo, constellation, L1, and asteroid cover all success and failure outcomes', () => {
  const geo = generateVerifiedScenario('geo', 'easy', 'GEO-101');
  assertOutcome(classifyOutcome(geo, geo.refResult, geo.refBurns), 'geo_success', true, 'orbit');
  const geoBad = [{ ...geo.refBurns[0], dvT: 0 }];
  assertOutcome(classifyOutcome(geo, resolveAndSimulate(geo, geoBad), geoBad), 'geo_drift_miss', false, 'orbit');

  const con = generateVerifiedScenario('constellation', 'easy', 'NET-101');
  assertOutcome(classifyOutcome(con, con.refResult, con.refBurns), 'constellation_success', true, 'orbit');
  const conBad = [{ ...con.refBurns[0], dvT: con.refBurns[0].dvT * 0.5 }];
  assertOutcome(classifyOutcome(con, resolveAndSimulate(con, conBad), conBad), 'constellation_gap', false, 'orbit');

  const l1 = generateVerifiedScenario('l1', 'easy', 'L1-101');
  assertOutcome(classifyOutcome(l1, l1.refResult, l1.refBurns), 'l1_success', true, 'deep');
  const l1Bad = [{ ...l1.refBurns[0], dx: 0, dy: 0 }];
  assertOutcome(classifyOutcome(l1, resolveAndSimulate(l1, l1Bad), l1Bad), 'l1_diverge', false, 'deep');

  const ast = generateVerifiedScenario('asteroid', 'easy', 'AST-101');
  assertOutcome(classifyOutcome(ast, ast.refResult, ast.refBurns), 'asteroid_success', true, 'deep');
  // Aim straight into asteroid (radius 10 km, initial y = sc.offset, crossTime 1200 s)
  const impactDv = -(ast.offset / ast.crossTime) * 1000;
  const astHitB = [{ ...ast.refBurns[0], dvY: impactDv }];
  assertOutcome(classifyOutcome(ast, resolveAndSimulate(ast, astHitB), astHitB), 'asteroid_impact', false, 'deep');

  // Aim at 15 km altitude (< 20 km unsafe clearance)
  const grazeDv = -((ast.offset - 25) / ast.crossTime) * 1000;
  const astGrazeB = [{ ...ast.refBurns[0], dvY: grazeDv }];
  const grazeRes = resolveAndSimulate(ast, astGrazeB);
  assert.ok(!grazeRes.crashed && grazeRes.encounter.alt < 20);
  assertOutcome(classifyOutcome(ast, grazeRes, astGrazeB), 'asteroid_unsafe_graze', false, 'deep');

  // Good altitude, bad shutter timing
  const astPhotoB = [{ ...ast.refBurns[0], shutter: ast.refBurns[0].shutter + 95 }];
  assertOutcome(classifyOutcome(ast, resolveAndSimulate(ast, astPhotoB), astPhotoB), 'asteroid_miss_photo', false, 'deep');

  // Fly way too far past asteroid
  const astFarB = [{ ...ast.refBurns[0], dvY: 75 }];
  assertOutcome(classifyOutcome(ast, resolveAndSimulate(ast, astFarB), astFarB), 'asteroid_far_miss', false, 'deep');
});
