const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateVerifiedScenario, resolveAndSimulate } = require('./solver.cjs');

const scenario = (difficulty='easy',seed='RDV-01') => generateVerifiedScenario('docking',difficulty,seed);
const simulate = (sc,changes) => resolveAndSimulate(sc,[{...sc.refBurns[0],...changes}]);

test('reference plans rendezvous, stop three times, capture and lock across difficulties', () => {
  for(const level of ['easy','medium','hard']){
    for(let k=0;k<34;k++){
      const sc=scenario(level,'RDV-'+k);
      const r=simulate(sc,{});
      assert.ok(r.passed);
      assert.equal(r.score,100);
      assert.equal(r.phases.length,11);
      for(const [i,distance] of [[2,400],[4,30],[6,5]]){
        const p=r.stateAt(r.phases[i].t0);
        assert.equal(p.y,-distance);
        assert.equal(Math.hypot(p.vx,p.vy),0);
      }
      for(let i=1;i<r.phases.length;i++){
        const left=r.phases[i-1].sample(1),right=r.phases[i].sample(0);
        assert.ok(Math.hypot(left.x-right.x,left.y-right.y)<1e-7);
        assert.ok(r.phases[i].dv0>=r.phases[i-1].dv0);
      }
      const contact=r.stateAt(r.phases[8].t0);
      assert.equal(contact.distance,0);
      assert.equal(contact.vy,.05);
      assert.equal(contact.lock,0);
      const end=r.stateAt(r.endTime);
      assert.equal(end.lock,1);
      assert.equal(end.vy,0);
      assert.equal(end.fuelSoFar,r.totalFuelUsed);
    }
  }
});

test('manual withdrawal or failed release checks lead to a 30 m hold without contact', () => {
  const sc=scenario('hard');
  for(const change of [{retreat:true},{speed:2},{speed:7},{angle:0},{trim:0}]){
    const r=simulate(sc,change);
    assert.ok(!r.passed&&!r.go);
    assert.equal(r.phases.at(-2).name,'安全撤离');
    for(const phase of r.phases){
      for(let i=0;i<=20;i++)assert.ok(phase.sample(i/20).y<=-5);
    }
    const end=r.stateAt(r.endTime);
    assert.equal(end.distance,30);
    assert.equal(end.vy,0);
    assert.equal(end.lock,0);
  }
});

test('inclusive release limits and separate fuel and time constraints', () => {
  const sc=scenario('hard');
  const ref=sc.refBurns[0];
  const limit=simulate(sc,{trim:ref.trim+sc.maxCm,angle:ref.angle-sc.maxDeg,speed:sc.maxSpeed});
  assert.ok(limit.go&&limit.passed);
  const fast=simulate(sc,{minutes:14});
  assert.ok(!fast.passed && !fast.go && fast.fuelFailure);
  assert.ok(fast.fuelFailure.requiredKg>sc.fuelBudgetKg);
  assert.ok(fast.totalFuelUsed<=sc.fuelBudgetKg);
  assert.equal(fast.stateAt(fast.endTime).lock,0);
  const late=simulate(sc,{minutes:38});
  assert.ok(!late.passed&&late.endTime>sc.deadlineSec);
  assert.deepEqual(scenario('hard').refBurns,sc.refBurns);
});
