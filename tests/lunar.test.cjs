// Run with node --test tests/lunar.test.cjs. Exercise the offline page's
// actual solver without starting Three.js or requiring browser dependencies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateVerifiedScenario, resolveAndSimulate, moonRelative, v3Norm } = require('./solver.cjs');

test('reference burns reach the intended altitude at lunar periapsis across difficulties', () => {
  for (const level of ['easy','medium','hard']) {
    for (const seed of ['LUN-0','LUN-38','LUN-2026']) {
      const sc = generateVerifiedScenario('lunar',level,seed);
      const result = resolveAndSimulate(sc,sc.refBurns);
      assert.ok(result.passed);
      assert.equal(result.score,100);
      assert.ok(result.encounter.t < sc.deadlineSec);
      const peri = moonRelative(sc,result.encounter);
      assert.ok(Math.abs(peri.altitude - sc.lunarAlt) < 0.05);
      assert.ok(Math.abs(peri.radial) < 1e-4);
      const after = moonRelative(sc,result.stateAt(result.encounter.t));
      assert.ok(Math.abs(v3Norm(after.v)-v3Norm(peri.v)-sc.refBurns[1].dvT/1000) < 1e-8);
      const end = moonRelative(sc,result.stateAt(result.endTime));
      assert.ok(Math.abs(end.altitude - sc.lunarAlt) < 1);
    }
  }
});

test('miss, collision, flyby and fuel overrun do not pass', () => {
  const sc = generateVerifiedScenario('lunar','easy','LUN-0');
  const simulate = (dv1,dv2) => resolveAndSimulate(sc,
    sc.refBurns.map((b,i)=>({...b,dvT:i?dv2:dv1})));
  for (const [dv,status] of [[3030,'错过月球'],[3085,'撞月']]) {
    const res = simulate(dv,-846);
    assert.equal(res.status,status);
    assert.equal(res.passed,false);
    assert.equal(res.resolvedBurns.length,1);
    assert.equal(res.totalDvMs,dv);
  }
  assert.equal(simulate(3086.1,0).status,'未捕获');
  const denied=simulate(3086.1,-1200);
  assert.equal(denied.fuelFailure.index,1);
  assert.equal(denied.resolvedBurns.length,1);
  assert.equal(denied.orbit,null);
  assert.ok(!denied.passed && denied.totalFuelUsed<=sc.fuelBudgetKg);
  // Supply enough propellant to actually execute the excessive brake.
  const crash = resolveAndSimulate({...sc,fuelBudgetKg:900},
    sc.refBurns.map((b,i)=>({...b,dvT:i?-1200:3086.1})));
  assert.equal(crash.status,'撞月');
  assert.equal(crash.resolvedBurns.length,2);
  assert.ok(Math.abs(moonRelative(sc,crash.stateAt(crash.endTime)).altitude)<1e-5);
  assert.ok(simulate(3086.1,-846).passed);
  const blocked=resolveAndSimulate({...sc,fuelBudgetKg:100},sc.refBurns);
  assert.equal(blocked.passed,false);
  assert.equal(blocked.resolvedBurns.length,0);
  assert.equal(blocked.totalFuelUsed,0);
  assert.equal(blocked.stateAt(0).dvSoFar,0);
});

test('existing Earth orbit scenarios still accept their reference plans', () => {
  for (const type of ['transfer','deorbit','plane','debris']) {
    const sc = generateVerifiedScenario(type,'easy','EARTH-1');
    assert.ok(resolveAndSimulate(sc,sc.refBurns).passed,type);
  }
});
