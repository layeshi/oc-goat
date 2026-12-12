const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateVerifiedScenario, resolveAndSimulate, referenceAnswer, initialPlan, canSimplify, v3Norm } = require('./solver.cjs');

const fields = {
  landing: ['ignite', 'sink', 'power', 'trim'],
  constellation: ['dvT', 'loops'],
  geo: ['dvT', 'loops'],
  freeReturn: ['dvT', 'delay']
};
function fly(sc, changes={}) {
  return resolveAndSimulate(sc, [{...sc.refBurns[0], ...changes}]);
}
for (const [type,keys] of Object.entries(fields)) {
  test(type+' can be reproduced and passed with the displayed answer in each difficulty', () => {
    for (const difficulty of ['easy','medium','hard']) {
      const sc = generateVerifiedScenario(type,difficulty,'MISSION-17');
      const copy = generateVerifiedScenario(type,difficulty,'mission-17');
      assert.deepEqual(copy.refBurns, sc.refBurns);
      assert.equal(copy.description,sc.description);
      const p = initialPlan(sc);
      assert.ok(canSimplify(sc,p));
      assert.equal(resolveAndSimulate(sc,p).passed,false);
      const {rows} = referenceAnswer(sc);
      keys.forEach((key,i)=>p[0][key]=parseFloat(rows[i][1]));
      const r = resolveAndSimulate(copy,p);
      assert.ok(r.passed);
      assert.ok(r.endTime<=sc.deadlineSec);
      assert.ok(r.totalFuelUsed<=sc.fuelBudgetKg);
      assert.equal(r.stateAt(r.endTime).fuelSoFar,r.totalFuelUsed);
      assert.equal(r.stateAt(r.endTime).dvSoFar,r.totalDvMs);
      const mid = r.stateAt(r.endTime*.4);
      r.stateAt(r.endTime*.95);
      assert.deepEqual(r.stateAt(r.endTime*.4),mid);
      p[0][keys.at(-1)]++;
      assert.equal(canSimplify(sc,p),false);
    }
  });
}

test('descent stops at contact, respects separate vertical and horizontal limits and coasts after fuel-out', () => {
  const sc=generateVerifiedScenario('landing','hard','LND-10');
  const r=fly(sc);
  assert.equal(r.final.h,0);
  assert.ok(Math.abs(r.final.down-1)<1e-9);
  assert.ok(Math.abs(r.final.vx)<1e-9);
  assert.ok(r.stateAt(r.endTime-.01).h>0);
  const late=fly(sc,{ignite:5});
  assert.ok(late.crashed&&!late.passed);
  const sideways=fly(sc,{trim:0});
  assert.ok(!sideways.passed&&!sideways.constraints.find(c=>c.key==='cross').passed);
  const empty=fly(sc,{ignite:sc.height,sink:.5});
  assert.ok(empty.fuelFailure&&!empty.passed);
  assert.ok(Math.abs(empty.totalFuelUsed-sc.fuelBudgetKg)<1e-8);
  assert.equal(empty.final.up,0);
});

test('constellation includes wrap-around gap and only releases at completed phasing revolutions', () => {
  const sc=generateVerifiedScenario('constellation','hard','NET-3');
  const r=fly(sc);
  assert.equal(r.stateAt(0).positions.length,1);
  for (const [i,[,t]] of r.events.entries()) {
    assert.equal(r.stateAt(t-.01).positions.length,i+1);
    assert.equal(r.stateAt(t).positions.length,i+2);
  }
  assert.equal(r.gaps.length,sc.count);
  assert.ok(Math.abs(r.gaps.reduce((a,b)=>a+b,0)-360)<1e-8);
  assert.ok(r.gaps.every(x=>Math.abs(x-360/sc.count)<sc.tol));
  assert.equal(fly(sc,{dvT:0}).passed,false);
  assert.equal(fly(sc,{loops:12}).complete,false);
  const failed=fly({...sc,fuelBudgetKg:0});
  assert.ok(failed.fuelFailure&&!failed.passed);
  assert.equal(failed.resolvedBurns.length,0);
  assert.equal(failed.events.length,0);
});

test('east and west drift have opposite signs and longitude is constant after circularization', () => {
  const directions=new Set();
  for(let i=0;i<12;i++){
    const sc=generateVerifiedScenario('geo','hard','GEO-'+i);
    const r=fly(sc);
    directions.add(Math.sign(sc.shift));
    assert.ok(sc.shift*sc.refBurns[0].dvT<0);
    assert.ok(Math.abs(r.stateAt(r.last+.5*sc.period).longitude-r.final.longitude)<1e-8);
    assert.ok(Math.abs(r.final.delta)<=sc.tol);
    assert.equal(fly(sc,{dvT:-sc.refBurns[0].dvT}).passed,false);
    const short=fly({...sc,deadlineSec:r.last+sc.period/2});
    assert.ok(short.complete&&!short.passed);
  }
  assert.equal(directions.size,2);
});

test('free return needs one injection, a flyby and a downward 120 km entry in the corridor', () => {
  const sc=generateVerifiedScenario('freeReturn','hard','FLY-CHECK');
  const r=fly(sc);
  assert.equal(r.resolvedBurns.length,1);
  assert.ok(r.encounter.t<r.entryEvent.time);
  const end=r.stateAt(r.endTime);
  assert.ok(Math.abs(v3Norm(end.r)-6378.137-120)<1e-6);
  assert.ok(end.r.reduce((a,x,i)=>a+x*end.v[i],0)<0);
  assert.equal(r.stateAt(r.encounter.t).fuelSoFar,end.fuelSoFar);
  const impact=fly(sc,{dvT:3095});
  assert.ok(impact.crashed&&!impact.passed&&!impact.entryEvent);
  const miss=fly(sc,{dvT:3099});
  assert.ok(miss.arrived&&!miss.entryEvent&&!miss.passed);
  const steep=fly(sc,{dvT:3100});
  assert.ok(steep.entryEvent&&steep.angle<-7&&!steep.passed);
});
