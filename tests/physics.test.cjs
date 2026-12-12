// Regression cases for the teaching model. No browser or external data needed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateVerifiedScenario: generate, resolveAndSimulate: simulate,
        moonRelative, v3Norm } = require('./solver.cjs');

const burn = (dvT,timingMode='now',customTime=0)=>({timingMode,customTime,dvT});
const check = (r,key)=>r.constraints.find(c=>c.key===key);
const close = (x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,`${x} vs ${y}`);
const dot = (a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);

test('an excursion outside the allowed band cannot be erased by restoring the final orbit',()=>{
  const sc=generate('debris','hard','TEST-2');
  for(const sign of [1,-1]){
    const first=burn(7*sign);
    const period=simulate(sc,[first]).finalElements.period;
    const r=simulate(sc,[first,burn(-7*sign,'custom',Math.round(period))]);
    close(r.finalElements.hp,780,.01);
    close(r.finalElements.ha,780,.01);
    close(sign>0?r.maxAltAll:r.minAltAll,r.stateAt(period/2).elements.alt);
    assert.equal(check(r,'keep').passed,false);
    assert.equal(r.passed,false);
    assert.ok(check(r,'dca').passed && check(r,'fuel').passed);
  }
  const short=simulate(sc,[burn(7),burn(-7,'custom',1)]);
  assert.ok(check(short,'keep').passed); // never reached the intermediate orbit's apogee
});

test('entry terminates propagation and accounting before an underground burn',()=>{
  const sc=generate('deorbit','easy','EARTH-1');
  const r=simulate(sc,[burn(-180),burn(100,'custom',2500),burn(1)]);
  assert.ok(!r.passed && r.lateBurn);
  assert.equal(r.resolvedBurns.length,1);
  close(r.endTime,1744.14558,.001);
  assert.equal(r.segments.at(-1).t1,r.entryEvent.time);
  const end=r.stateAt(sc.deadlineSec);
  assert.equal(end.t,r.endTime);
  close(end.elements.alt,120);
  close(r.minAltAll,120);
  close(end.elements.hp,r.finalElements.hp);
  close(r.totalFuelUsed,40.07237,.0001);
  close(end.fuelSoFar,r.totalFuelUsed);
  assert.equal(end.dvSoFar,180);
  assert.ok(simulate(sc,[burn(-180)]).passed);
});

test('insufficient propellant rejects the entire impulse and subsequent commands',()=>{
  const sc=generate('deorbit','easy','EARTH-1');
  const r=simulate(sc,[burn(-450),burn(-130)]);
  assert.equal(r.fuelFailure.index,0);
  assert.ok(!r.passed && !r.entryEvent);
  assert.equal(r.totalFuelUsed,0);
  assert.equal(r.resolvedBurns.length,0);
  close(r.stateAt(0).elements.hp,sc.initHp);
  const second=simulate(sc,[burn(80),burn(450),burn(-10)]);
  assert.equal(second.fuelFailure.index,1);
  assert.equal(second.resolvedBurns.length,1);
  assert.ok(second.resolvedBurns[0].postMass>=sc.dryMassKg);
  close(second.totalFuelUsed,second.stateAt(sc.deadlineSec).fuelSoFar);
});

test('negative instantaneous lunar energy does not rule out a later impact',()=>{
  const sc=generate('lunar','easy','LUN-0');
  const r=simulate(sc,[burn(3074),burn(-950)]);
  assert.ok(r.orbit.energy<0 && check(r,'bound').passed);
  assert.equal(r.status,'撞月');
  assert.ok(r.crashed && !check(r,'safe').passed);
  close(r.endTime-r.encounter.t,17446.0961,.1); // independent barycentric DOP853 solution
  close(moonRelative(sc,r.stateAt(r.endTime)).altitude,0);
  const ok=sc.refResult;
  assert.ok(ok.tracking.periTime>ok.encounter.t && ok.endTime>=ok.tracking.until);
  const pre=moonRelative(sc,ok.encounter);
  close(dot(pre.v,ok.resolvedBurns[1].deltaV)/v3Norm(pre.v),sc.refBurns[1].dvT);
});

test('the 400 m braking impulse cannot create a fuel-free stop or lock',()=>{
  const sc=generate('docking','easy','RDV-01');
  const r=simulate(sc,[{...sc.refBurns[0],minutes:14}]);
  assert.equal(r.fuelFailure.name,'400 m 制动');
  assert.equal(r.resolvedBurns.length,1);
  assert.equal(r.phases.length,2);
  const p=r.stateAt(r.endTime);
  assert.ok(!r.go && !r.passed && p.lock===0 && Math.hypot(p.vx,p.vy)>3);
  close(p.fuelSoFar,r.totalFuelUsed);
  const limited=simulate({...sc,fuelBudgetKg:4},sc.refBurns);
  assert.ok(limited.fuelFailure && !limited.go);
  assert.ok(limited.totalFuelUsed<=4 && limited.stateAt(limited.endTime).lock===0);
});

test('ascending and descending are relative to the target, with pre-burn inertial thrust',()=>{
  const sc=generate('plane','easy','EARTH-1');
  assert.equal(sc.refBurns[0].timingMode,'dn');
  const i=sc.targetIncDeg*Math.PI/180;
  const normal=[0,-Math.sin(i),Math.cos(i)];
  for(const mode of ['an','dn']){
    const b={...sc.refBurns[0],timingMode:mode,dvN:(mode==='an'?-1:1)*sc.refBurns[0].dvN};
    const r=simulate({...sc,deadlineSec:10000},[b]);
    assert.ok(r.passed);
    const rb=r.resolvedBurns[0], before=r.stateAt(rb.time-.00001);
    close(dot(rb.r,normal),0);
    assert.ok(dot(before.v,normal)*(mode==='an'?1:-1)>0);
    close(dot(rb.deltaV,before.rtn.N),b.dvN);
    close(dot(rb.deltaV,before.rtn.T),b.dvT);
    close(v3Norm(rb.deltaV),rb.dvMagMs);
  }
  const coplanar=simulate(sc,[...sc.refBurns,burn(0,'an')]);
  assert.ok(coplanar.nodeError && !coplanar.passed);
  assert.equal(coplanar.resolvedBurns.length,1);
});

test('circular waits are half/full revolutions and transverse is perpendicular to radial',()=>{
  const sc=generate('transfer','easy','EARTH-1');
  const period=2*Math.PI*Math.sqrt((6378.137+sc.initHp)**3/398600.4418);
  for(const [mode,dt] of [['apogee',period/2],['perigee',period]]){
    const r=simulate(sc,[burn(0,mode)]);
    assert.ok(r.timingInfo[0].circular);
    close(r.lastBurnTime,dt);
  }
  assert.equal(sc.refResult.timingInfo[1].circular,false);
  const st=sc.refResult.stateAt(sc.refResult.lastBurnTime/2);
  close(dot(st.rtn.T,st.rtn.R),0);
  assert.ok(Math.abs(dot(st.rtn.R,st.v))>.01);
});

test('a weak lunar capture reaching the propagation limit stays unverified',()=>{
  const sc=generate('lunar','easy','LUN-0');
  const r=simulate(sc,[burn(3086.1),burn(-220)]);
  close(r.endTime-r.encounter.t,5*86400);
  assert.ok(r.orbit.isElliptical && !r.crashed && r.endTime<r.tracking.until);
  assert.equal(r.status,'安全未确认');
  assert.equal(check(r,'safe').passed,false);
  assert.match(check(r,'safe').diffText,/后续未验证/);
});
