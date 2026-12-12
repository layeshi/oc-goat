const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateVerifiedScenario, resolveAndSimulate, referenceAnswer, initialPlan, canSimplify, v3Norm } = require('./solver.cjs');

const fields = {
  l1: ['dx', 'dy', 'waitHours'],
  asteroid: ['dvY', 'shutter', 'delay'],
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

test('L1 holds a moving nominal orbit and accounts for accumulated error before a delayed correction',()=>{
  const sc=generateVerifiedScenario('l1','hard','L1-HOLD');
  const good=fly(sc);
  assert.equal(good.endTime,30*86400);
  assert.equal(good.peak,0);
  assert.equal(good.final.drift,0);
  assert.ok(Math.hypot(good.final.x-good.stateAt(0).x,good.final.y-good.stateAt(0).y)>1000);
  const delayed=fly(sc,{waitHours:120});
  const t=120*3600;
  assert.equal(delayed.stateAt(t-1).fuelSoFar,0);
  assert.equal(delayed.stateAt(t).fuelSoFar,good.totalFuelUsed);
  assert.ok(delayed.stateAt(t).error>sc.tol);
  assert.ok(!delayed.passed);
  const coast=fly(sc,{dx:0,dy:0});
  assert.equal(delayed.stateAt(t).error,coast.stateAt(t).error);
  assert.ok(delayed.stateAt(t).drift<coast.stateAt(t).drift);
  assert.ok(coast.final.error>sc.tol);
  assert.ok(Math.abs(coast.stateAt(1).error-Math.hypot(sc.biasX,sc.biasY)/1000)<1e-8);
});

test('asteroid flyby separates altitude, safety, exposure timing and first surface contact',()=>{
  const sc=generateVerifiedScenario('asteroid','hard','AST-3');
  const r=fly(sc),s=r.encounter;
  assert.ok(Math.abs(s.x*sc.speed+s.y*sc.refBurns[0].dvY/1000)<1e-9);
  assert.ok(r.stateAt(s.t-.1).alt>s.alt&&r.stateAt(s.t+.1).alt>s.alt);
  const late=fly(sc,{shutter:100});
  assert.equal(late.encounter.alt,s.alt);
  assert.deepEqual(Array.from(late.constraints.filter(c=>!c.passed),c=>c.key),['photo']);
  const delayed=fly(sc,{delay:300});
  assert.equal(delayed.stateAt(299).y,sc.offset);
  assert.ok(delayed.encounter.alt<s.alt&&!delayed.passed);
  const unsafe=fly(sc,{dvY:(25-sc.offset)*1000/sc.crossTime});
  assert.ok(!unsafe.crashed&&!unsafe.constraints.find(c=>c.key==='safe').passed);
  const crash=fly(sc,{dvY:-sc.offset*1000/sc.crossTime,shutter:10});
  assert.ok(crash.crashed&&!crash.passed&&!crash.photo);
  assert.ok(crash.endTime<sc.crossTime);
  assert.ok(Math.abs(Math.hypot(crash.final.x,crash.final.y)-sc.radius)<1e-8);
  assert.ok(crash.stateAt(crash.endTime-.01).alt>0);
  assert.deepEqual(crash.stateAt(sc.deadlineSec),crash.final);
});

test('insufficient propellant rejects a deep-space correction without changing the trajectory',()=>{
  for(const type of ['l1','asteroid']){
    const sc=generateVerifiedScenario(type,'hard','NO-FUEL');
    const empty=fly({...sc,fuelBudgetKg:0});
    assert.ok(empty.fuelFailure&&!empty.passed);
    assert.equal(empty.resolvedBurns.length,0);
    assert.equal(empty.totalFuelUsed,0);
    assert.deepEqual(empty.final,resolveAndSimulate(sc,initialPlan(sc)).final);
  }
});
