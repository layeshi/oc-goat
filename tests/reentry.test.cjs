const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateVerifiedScenario: generate, resolveAndSimulate: simulate, v3Norm } = require('./solver.cjs');

const close = (a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const sc=generate('reentry','hard','A0');
const run=(dvT,openKm=4)=>simulate(sc,[{...sc.refBurns[0],dvT,openKm}]);

test('seeded returns pass through the interface, heat and load peaks, deployment and touchdown',()=>{
  for(const level of ['easy','medium','hard']){
    for(const seed of ['A0','A1','A8']){
      const task=generate('reentry',level,seed);
      const r=simulate(task,task.refBurns);
      assert.ok(r.passed);
      assert.equal(r.score,100);
      assert.ok(r.entryEvent.time<r.heatTime && r.heatTime<r.peakTime);
      assert.ok(r.peakTime<r.openTime && r.openTime+12<r.endTime && r.endTime<task.deadlineSec);
      close(r.stateAt(r.entryEvent.time).elements.alt,120);
      close(r.stateAt(r.peakTime).loadG,r.peakG);
      close(r.stateAt(r.heatTime).heat,r.peakHeat);
      close(r.stateAt(r.openTime).elements.alt,task.refBurns[0].openKm);
      close(r.stateAt(r.openTime+6).inflation,.5);
      const ground=r.stateAt(task.deadlineSec);
      close(ground.t,r.landing.time);
      close(ground.elements.alt,0);
      close(ground.speed,r.landing.speed);
      // Atmospheric velocity includes Earth's rotation, even at rest on the surface.
      assert.ok(v3Norm(ground.v)>.45 && ground.speed<task.maxTouchSpeed);
      assert.equal(ground.inflation,1);
      assert.equal(r.stateAt(r.openTime-1).inflation,0);
      assert.equal(r.stateAt(0).loadG,0);
    }
  }
});

test('entry alone is insufficient, including a grazing flight back out of the atmosphere',()=>{
  assert.equal(sc.initHp,400);
  const shallow=run(-85);
  assert.ok(shallow.entryEvent && !shallow.landing && !shallow.passed);
  assert.equal(shallow.stateAt(shallow.endTime).stage,'再次出界');
  assert.equal(shallow.stateAt(shallow.endTime).loadG,0);
  assert.equal(run(0).entryEvent,null);
  const blocked=run(-190);
  assert.ok(blocked.fuelFailure && !blocked.passed);
  assert.equal(blocked.resolvedBurns.length,0);
  assert.equal(blocked.totalFuelUsed,0);
  assert.equal(blocked.totalDvMs,0);
  close(blocked.stateAt(blocked.endTime).elements.alt,400);
});

test('overload, opening above speed limit, late opening and timeout fail independently',()=>{
  const steep=run(-165);
  assert.ok(!steep.passed && steep.peakG>sc.maxG && steep.landing.speed<sc.maxTouchSpeed);
  const locked=run(-115,12);
  assert.ok(!locked.passed && locked.openAttempt.speed>sc.maxOpenSpeed);
  assert.equal(locked.openTime,null);
  assert.equal(locked.stateAt(locked.endTime).inflation,0);
  assert.ok(locked.landing.speed>sc.maxTouchSpeed);
  const late=run(-115,.1);
  assert.ok(!late.passed && late.openTime && late.landing.speed>sc.maxTouchSpeed);
  assert.ok(late.stateAt(late.endTime).inflation<1);
  const timeout=simulate({...sc,deadlineSec:sc.refResult.openTime+15},sc.refBurns);
  assert.ok(timeout.openTime && !timeout.landing && !timeout.passed);
  assert.ok(timeout.stateAt(timeout.endTime).elements.alt>0);
});
