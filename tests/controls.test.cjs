const {test}=require('node:test');
const assert=require('node:assert/strict');
const {generateVerifiedScenario:generate,resolveAndSimulate:simulate,initialPlan,
  canSimplify,planeCommand,solvePerilune,lunarApproach,compareEncounters}=require('./solver.cjs');
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);

test('all seven basic plans are editable across all difficulties, without touching the answer',()=>{
  for(const type of ['transfer','deorbit','plane','debris','lunar','docking','reentry']){
    for(const level of ['easy','medium','hard']){
      const sc=generate(type,level,'AUDIT-1');
      const original=JSON.stringify(sc.refBurns);
      const plan=initialPlan(sc);
      assert.ok(canSimplify(sc,plan));
      assert.ok(!simulate(sc,plan).passed,type+' '+level);
      plan[0].dvT=123;
      assert.equal(original,JSON.stringify(sc.refBurns));
    }
  }
});

test('basic signed inclination control preserves a circular orbit in both directions',()=>{
  const signs=new Set();
  for(let i=0;i<32;i++){
    const sc=generate('plane','hard','PLN-'+i);
    const angle=sc.targetIncDeg-sc.initIncDeg;
    signs.add(Math.sign(angle));
    const p=Object.assign(initialPlan(sc)[0],planeCommand(sc,angle));
    const result=simulate(sc,[p]);
    assert.ok(canSimplify(sc,[p])&&result.passed);
    close(result.finalElements.hp,sc.initHp);
    close(result.finalElements.ha,sc.initHp);
    assert.ok(!canSimplify(sc,[{...p,dvT:0}]));
    assert.ok(!canSimplify(sc,[{...p,dvR:1}]));
    assert.ok(!canSimplify(sc,[p,p]));
  }
  assert.equal(signs.size,2);
});

test('half and full period waits stay distinct from apsis events',()=>{
  const sc=generate('transfer','easy','AUDIT-1');
  const [first,second]=initialPlan(sc);
  first.dvR=10;
  const run=timingMode=>simulate({...sc,deadlineSec:12000},[first,{...second,timingMode}]);
  const period=run('full').finalElements.period;
  close(run('half').lastBurnTime,period/2);
  close(run('full').lastBurnTime,period);
  assert.ok(Math.abs(run('apogee').lastBurnTime-period/2)>60);
  assert.ok(!canSimplify(sc,[first,second]));
});

test('match the same close approach before and after the most critical pass changes',()=>{
  const sc=generate('debris','easy','AUDIT-1');
  const cur=sc.refResult.debrisProfile;
  const {pairs,old,current}=compareEncounters(sc.debrisBaseline,cur);
  assert.equal(old,1);
  assert.equal(current,0);
  assert.equal(pairs.length,2);
  close(pairs[0].before.d,5.084,.002);
  close(pairs[1].after.d,92.83,.01);
  for(const p of pairs){
    assert.ok(Math.abs(p.after.t-p.before.t)<11);
    assert.ok(p.after.speed>0 && cur.samples.includes(p.after));
  }
});

test('perilune shooting is local, resolved in the actual propagator and rejects out of range requests',()=>{
  const sc=generate('lunar','hard','AUDIT-1');
  for(const km of [50,100,127,220,500]){
    const dv=solvePerilune(sc,km);
    assert.ok(Number.isFinite(dv));
    close(lunarApproach(sc,dv),km,.65);
  }
  for(const km of [NaN,0,550])assert.equal(solvePerilune(sc,km),null);
});

test('delayed impulses leave pre-burn state and propellant intact, shift the event, and respect deadline',()=>{
  for(const type of ['reentry','lunar']){
    const sc=generate(type,'hard','AUDIT-1');
    const plan=sc.refBurns.map(b=>({...b}));
    plan[0].delay=15;
    const r=simulate(sc,plan);
    assert.ok(!canSimplify(sc,plan));
    assert.equal(r.resolvedBurns[0].time,15);
    assert.equal(r.stateAt(14).fuelSoFar,0);
    assert.equal(r.stateAt(14).dvSoFar,0);
    close(r.stateAt(15).fuelSoFar,r.resolvedBurns[0].dm);
    if(type==='reentry'){
      close(r.entryEvent.time,sc.refResult.entryEvent.time+15,.001);
      assert.ok(r.stateAt(r.openTime).dynamicPressure>0);
      plan[0].delay=1800;
      const late=simulate(sc,plan);
      assert.ok(!late.passed&&late.endTime<=sc.deadlineSec);
    }else assert.ok(!r.arrived||Math.abs(r.approachAlt-sc.lunarAlt)>sc.tolKm);
  }
});

test('dock leg durations control trajectory timing, and withdrawal success is independent of locking',()=>{
  const sc=generate('docking','easy','AUDIT-1');
  const p={...sc.refBurns[0],approachSec:800,alignSec:200};
  assert.ok(!canSimplify(sc,[p]));
  const r=simulate(sc,[p]);
  close(r.endTime-sc.refResult.endTime,80);
  assert.ok(r.passed&&r.releaseOK&&!r.withdrew);
  assert.notEqual(r.totalFuelUsed,sc.refResult.totalFuelUsed);
  const retreat=simulate(sc,[{...p,retreat:true}]);
  assert.ok(retreat.withdrew&&retreat.releaseOK&&!retreat.passed);
  const automatic=simulate(sc,[{...p,speed:20}]);
  assert.ok(automatic.withdrew&&!automatic.releaseOK);
});

test('custom atmosphere and canopy affect the return, with no score or changes to the standard exercise',()=>{
  const sc=generate('reentry','easy','AUDIT-1');
  const model={scaleHeight:7.4,bodyArea:11,chuteArea:950,inflateSec:16};
  const plan=[{...sc.refBurns[0],model}];
  const r=simulate(sc,plan);
  assert.ok(r.experiment&&r.passed);
  assert.equal(r.score,null);
  assert.ok(!canSimplify(sc,plan));
  close(r.stateAt(r.openTime+8).inflation,.5);
  assert.notEqual(r.peakG,sc.refResult.peakG);
  assert.ok(r.landing.speed<sc.refResult.landing.speed);
  const restored=simulate(sc,sc.refBurns);
  assert.equal(restored.score,100);
  close(restored.peakG,sc.refResult.peakG);
});
