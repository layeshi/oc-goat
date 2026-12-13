// Comprehensive regression tests for Solar System planetary & major moon
// orbital capture scenarios (9 planets/Pluto + 15 major moons = 24 bodies).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const {
  SOLAR_BODY_LIST,
  SOLAR_BODIES,
  generateVerifiedScenario,
  resolveAndSimulate,
  initialPlan,
  canSimplify,
  referenceAnswer,
  classifyOutcome,
  solvePlanetaryAim,
  planetaryCaptureBrake
} = require('./solver.cjs');

const html = readFileSync(join(__dirname, '..', '3d.html'), 'utf8');

test('all 24 solar system bodies exist with valid constants and embedded offline textures', () => {
  const planets = SOLAR_BODY_LIST.filter(b => b.kind === 'planet');
  const moons = SOLAR_BODY_LIST.filter(b => b.kind === 'moon');
  assert.equal(planets.length, 9, 'expected 8 planets + Pluto');
  assert.equal(moons.length, 15, 'expected 15 major moons');
  assert.equal(SOLAR_BODY_LIST.length, 24);

  const expectedPlanets = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
  const expectedMoons = ['luna', 'phobos', 'io', 'europa', 'ganymede', 'callisto', 'enceladus', 'rhea', 'titan', 'iapetus', 'miranda', 'titania', 'oberon', 'triton', 'charon'];
  assert.deepEqual([...planets.map(b => b.id)], expectedPlanets);
  assert.deepEqual([...moons.map(b => b.id)], expectedMoons);

  // Verify embedded offline WebP textures for all 23 non-Earth bodies + Earth texture
  const texMatch = html.match(/const PLANET_TEXTURES = (\{[\s\S]*?\});/);
  assert.ok(texMatch, 'PLANET_TEXTURES block must be embedded in 3d.html');
  const textures = JSON.parse(texMatch[1]);
  assert.ok(html.includes('const EARTH_DAY_TEXTURE_URL = "data:image/'), 'Earth texture must be embedded');

  for (const b of SOLAR_BODY_LIST) {
    assert.equal(SOLAR_BODIES[b.id], b);
    assert.ok(b.mu > 0 && b.radius > 0 && b.vInf > 0 && b.isp > 200);
    if (b.id !== 'earth') {
      assert.ok(typeof textures[b.id] === 'string' && textures[b.id].startsWith('data:image/webp;base64,'),
        `missing embedded offline WebP texture for ${b.id}`);
      assert.ok(textures[b.id].length > 2000, `texture for ${b.id} unexpectedly tiny (${textures[b.id].length})`);
    }
    if (b.kind === 'moon') {
      assert.ok(b.parentSky && SOLAR_BODIES[b.parentSky.id], `moon ${b.id} should reference a valid parentSky planet`);
    }
  }
});

test('all 24 bodies x 3 difficulties are deterministic, solvable via ref & Basic controls, and have valid initial plans', () => {
  const diffs = ['easy', 'medium', 'hard'];
  for (const b of SOLAR_BODY_LIST) {
    for (const diff of diffs) {
      const seed = `SOL-${b.id.toUpperCase()}-${diff.toUpperCase()}`;
      const sc = generateVerifiedScenario(b.kind, diff, seed, b.id);
      const sc2 = generateVerifiedScenario(b.kind, diff, seed, b.id);

      // Deterministic seeding
      assert.equal(sc.bodyId, b.id);
      assert.equal(sc.targetHp, sc2.targetHp);
      assert.equal(sc.targetHa, sc2.targetHa);
      assert.equal(sc.refBurns[0].dvT, sc2.refBurns[0].dvT);
      assert.equal(sc.refBurns[1].dvT, sc2.refBurns[1].dvT);

      // Reference solution reproduces and passes with full score
      const refRun = resolveAndSimulate(sc, sc.refBurns);
      assert.equal(refRun.passed, true, `${b.id}/${diff} ref failed: ${refRun.status}`);
      assert.equal(refRun.captured, true);
      assert.equal(refRun.crashed, false);
      assert.equal(refRun.score, 100);
      assert.equal(refRun.planetary, true);

      // Initial plan fails (needs user action) and stays Basic-compatible
      const init = initialPlan(sc);
      assert.equal(init.length, 2);
      assert.equal(canSimplify(sc, init), true, `${b.id}/${diff} initialPlan should be simplifiable`);
      const initRes = resolveAndSimulate(sc, init);
      assert.equal(initRes.passed, false, `${b.id}/${diff} initialPlan should not already pass`);

      // Basic mode 2-step workflow (solve B1 aim -> solve B2 capture brake) passes
      const b1Dv = solvePlanetaryAim(sc, sc.targetHp);
      assert.ok(b1Dv !== null, `${b.id}/${diff} solvePlanetaryAim returned null`);
      const midPlan = [
        { id: 'b-1', delay: 0, dvT: b1Dv, dvR: 0, dvN: 0, targetKm: sc.targetHp },
        { id: 'b-2', dvT: 0, dvR: 0, dvN: 0 }
      ];
      const midRes = resolveAndSimulate(sc, midPlan);
      assert.equal(midRes.arrived, true, `${b.id}/${diff} should arrive after B1 aim`);
      const b2Dv = planetaryCaptureBrake(sc, midRes);
      assert.ok(b2Dv !== null && b2Dv < 0, `${b.id}/${diff} planetaryCaptureBrake returned invalid ${b2Dv}`);
      const solvedRes = resolveAndSimulate(sc, [midPlan[0], { id: 'b-2', dvT: b2Dv, dvR: 0, dvN: 0 }]);
      assert.equal(solvedRes.passed, true, `${b.id}/${diff} Basic solve failed: ${solvedRes.status}`);

      // Reference answer markup data is complete
      const ans = referenceAnswer(sc);
      assert.ok(ans.rows.length >= 4 && ans.note.length > 10);
    }
  }
});

test('delayed B1 mid-course correction propagates accurately and preserves capture physics', () => {
  const sc = generateVerifiedScenario('planet', 'medium', 'MARS-DELAY', 'mars');
  const delaySec = Math.round(sc.approachTime * 0.25);
  // Find B1 transverse correction after waiting delaySec
  const refB = sc.refBurns;
  const delayed = [
    { ...refB[0], delay: delaySec },
    { ...refB[1] }
  ];
  const r = resolveAndSimulate(sc, delayed);
  assert.equal(r.resolvedBurns[0].time, delaySec);
  assert.ok(r.segments[0].t0 === 0 && r.segments[0].t1 === delaySec);
  assert.ok(r.stateAt(delaySec * 0.5).t === delaySec * 0.5);
});

test('planetary & moon failure physics and classifyOutcome cover all 8 settlement outcomes', () => {
  function assertOutcome(out, expectedKind, expectedPassed, expectedTone) {
    assert.equal(out.kind, expectedKind);
    assert.equal(out.passed, expectedPassed);
    assert.equal(out.scene, 'planetary');
    if (expectedTone) assert.equal(out.tone, expectedTone);
    assert.ok(out.code && out.title && out.subtitle);
    assert.ok(out.duration >= 4 && out.duration <= 7);
  }

  // 1. Capture success (planet + moon)
  const mars = generateVerifiedScenario('planet', 'easy', 'MARS-SET', 'mars');
  assertOutcome(classifyOutcome(mars, mars.refResult, mars.refBurns), 'planet_capture_success', true, 'success');
  const europa = generateVerifiedScenario('moon', 'easy', 'EUR-SET', 'europa');
  assertOutcome(classifyOutcome(europa, europa.refResult, europa.refBurns), 'planet_capture_success', true, 'success');

  // 2. Airless surface impact (inbound AND post-B2 over-braking on Europa & Phobos)
  const europaCrashIn = resolveAndSimulate(europa, [
    { ...europa.refBurns[0], dvT: -europa.b1Range * 0.9 },
    { ...europa.refBurns[1] }
  ]);
  assert.equal(europaCrashIn.crashed, true);
  assert.equal(europaCrashIn.hazardEvent.kind, 'impact');
  assertOutcome(classifyOutcome(europa, europaCrashIn, europa.refBurns), 'planet_impact', false, 'catastrophe');

  const phobos = generateVerifiedScenario('moon', 'easy', 'PHO-SET', 'phobos');
  const phobosBigFuel = { ...phobos, fuelBudgetKg: 500 };
  const phobosOverBrake = resolveAndSimulate(phobosBigFuel, [
    { ...phobos.refBurns[0] },
    { ...phobos.refBurns[1], dvT: phobos.refBurns[1].dvT * 2.2 }
  ]);
  assert.equal(phobosOverBrake.crashed, true);
  assert.equal(phobosOverBrake.hazardEvent.postBurn, true);
  assert.equal(phobosOverBrake.hazardEvent.kind, 'impact');
  assertOutcome(classifyOutcome(phobosBigFuel, phobosOverBrake, phobos.refBurns), 'planet_impact', false, 'catastrophe');

  // 3. Atmospheric entry burnup (Venus & Titan)
  const venus = generateVerifiedScenario('planet', 'easy', 'VEN-SET', 'venus');
  const venusBig = { ...venus, fuelBudgetKg: 5000 };
  const venusAtm = resolveAndSimulate(venusBig, [
    { ...venus.refBurns[0], dvT: -venus.b1Range * 0.95 },
    { ...venus.refBurns[1] }
  ]);
  assert.equal(venusAtm.crashed, true);
  assert.equal(venusAtm.hazardEvent.kind, 'atm');
  assertOutcome(classifyOutcome(venusBig, venusAtm, venus.refBurns), 'planet_atm_burnup', false, 'catastrophe');

  const titan = generateVerifiedScenario('moon', 'easy', 'TIT-SET', 'titan');
  const titanBig = { ...titan, fuelBudgetKg: 5000 };
  const titanAtm = resolveAndSimulate(titanBig, [
    { ...titan.refBurns[0], dvT: -titan.b1Range * 0.95 },
    { ...titan.refBurns[1] }
  ]);
  assert.equal(titanAtm.crashed, true);
  assert.equal(titanAtm.hazardEvent.kind, 'atm');
  assertOutcome(classifyOutcome(titanBig, titanAtm, titan.refBurns), 'planet_atm_burnup', false, 'catastrophe');

  // 4. Planetary ring collision (Saturn & Uranus)
  const saturn = generateVerifiedScenario('planet', 'easy', 'SAT-SET', 'saturn');
  const satBig = { ...saturn, fuelBudgetKg: 50000 };
  const satRingDv = solvePlanetaryAim(satBig, saturn.body.radius * 0.8); // inside 2.27 R ring!
  const satRingHit = resolveAndSimulate(satBig, [
    { ...saturn.refBurns[0], dvT: satRingDv ?? -saturn.b1Range * 0.85 },
    { ...saturn.refBurns[1] }
  ]);
  assert.equal(satRingHit.crashed, true);
  assert.equal(satRingHit.hazardEvent.kind, 'ring');
  assertOutcome(classifyOutcome(satBig, satRingHit, saturn.refBurns), 'planet_ring_impact', false, 'catastrophe');

  const uranus = generateVerifiedScenario('planet', 'easy', 'URA-SET', 'uranus');
  const uraBig = { ...uranus, fuelBudgetKg: 50000 };
  const uraRingHit = resolveAndSimulate(uraBig, [
    { ...uranus.refBurns[0], dvT: -uranus.b1Range * 0.95 },
    { ...uranus.refBurns[1] }
  ]);
  assert.equal(uraRingHit.crashed, true);
  assert.equal(uraRingHit.hazardEvent.kind, 'ring');
  assertOutcome(classifyOutcome(uraBig, uraRingHit, uranus.refBurns), 'planet_ring_impact', false, 'catastrophe');

  // 5. Hyperbolic flyby escape (B2 = 0)
  const flyby = resolveAndSimulate(mars, [{ ...mars.refBurns[0] }, { id: 'b-2', dvT: 0, dvR: 0, dvN: 0 }]);
  assert.equal(flyby.arrived, true);
  assert.equal(flyby.orbit.isElliptical, false);
  assertOutcome(classifyOutcome(mars, flyby, mars.refBurns), 'planet_flyby_escape', false, 'drift');

  // 6. Missed capture window (large positive B1 raises periapsis past captureMaxR)
  const marsBig = { ...mars, fuelBudgetKg: 50000 };
  const miss = resolveAndSimulate(marsBig, [{ ...mars.refBurns[0], dvT: mars.vInf * 1200 }, { ...mars.refBurns[1] }]);
  assert.equal(miss.arrived, false);
  assert.equal(miss.crashed, false);
  assertOutcome(classifyOutcome(marsBig, miss, mars.refBurns), 'planet_miss', false, 'drift');

  // 7. Captured but orbit out of tolerance (moderate braking)
  const off = resolveAndSimulate(mars, [
    { ...mars.refBurns[0] },
    { ...mars.refBurns[1], dvT: mars.refBurns[1].dvT * 0.72 }
  ]);
  assert.equal(off.arrived, true);
  assert.equal(off.orbit.isElliptical, true);
  assert.equal(off.passed, false);
  assertOutcome(classifyOutcome(mars, off, mars.refBurns), 'planet_orbit_off', false, 'warning');

  // 8. Fuel exhausted
  const fuelOut = resolveAndSimulate(mars, [
    { ...mars.refBurns[0] },
    { ...mars.refBurns[1], dvT: -9500 }
  ]);
  assert.ok(fuelOut.fuelFailure);
  assertOutcome(classifyOutcome(mars, fuelOut, mars.refBurns), 'planet_fuel_exhausted', false, 'warning');
});

test('automatic director schedules planetary TCM, capture brake, and orbit shots cleanly', () => {
  const physics = html.slice(html.indexOf('      const MU ='), html.indexOf('      const state = {'));
  const director = html.slice(html.indexOf('      function makeShotList'), html.indexOf('      function pointCamera'));

  function preview(sc, result = sc.refResult) {
    const state = { simTime: 0, simStatus: 'running', cameraMode: 'auto', playbackSpeed: sc.body.speeds[3] };
    const threeCtx = {};
    const api = runInNewContext(physics + director + '\n({makeShotList,currentShot,directorAdvance})',
      { state, threeCtx, dom: { simStateBadge: {} }, isDock: () => false });
    const end = result.endTime ?? sc.deadlineSec;
    threeCtx.shots = api.makeShotList(result, false, end);
    return {
      state, shots: threeCtx.shots, advance: api.directorAdvance,
      at(t) { state.simTime = t; return api.currentShot(); }
    };
  }

  const saturn = generateVerifiedScenario('planet', 'medium', 'SAT-DIR', 'saturn');
  const { at, advance, state, shots } = preview(saturn);
  assert.ok(shots.some(s => s.kind === 'planet_tcm'), 'expected planet_tcm shot');
  const brakeShot = at(saturn.refResult.encounter.t);
  assert.equal(brakeShot.kind, 'planet_brake');
  assert.equal(at(saturn.refResult.endTime - 10).kind, 'planet_orbit');

  // High playback speed must clamp right to start of braking shot and not jump past it
  at(brakeShot.start - 500);
  const dt = advance(1.0);
  assert.equal(dt, 500);
  assert.equal(at(state.simTime + dt), brakeShot);

  // Miss trajectory has no braking or captured orbit shot
  const satBig = { ...saturn, fuelBudgetKg: 500000 };
  const miss = resolveAndSimulate(satBig, [{ ...saturn.refBurns[0], dvT: saturn.vInf * 4000 }, { ...saturn.refBurns[1] }]);
  assert.equal(miss.arrived, false);
  const missDir = preview(satBig, miss);
  assert.ok(!missDir.shots.some(s => s.kind === 'planet_brake' || s.kind === 'planet_orbit'));
});
