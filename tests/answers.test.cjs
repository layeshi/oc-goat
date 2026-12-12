const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createLesson1Scenario,generateVerifiedScenario,initialPlan,referenceAnswer,resolveAndSimulate}=require('./solver.cjs');

function checkAnswer(sc){
  const original=JSON.stringify(sc.refBurns);
  const {rows,note}=referenceAnswer(sc);
  assert.equal(JSON.stringify(sc.refBurns),original);
  assert.doesNotMatch(JSON.stringify({rows,note}),/undefined|NaN/);
  const values=rows.map(([,value])=>parseFloat(value));
  assert.ok(values.every(Number.isFinite));
  const plan=initialPlan(sc);
  const first=plan[0];
  switch(sc.type){
    case 'docking':
      [first.minutes,first.speed,first.trim,first.angle,first.approachSec,first.alignSec]=values;
      break;
    case 'reentry':
      first.delay=values[0];first.dvT=-values[1];first.openKm=values[2];
      break;
    case 'lunar':
      assert.equal(values[0],sc.lunarAlt);
      [first.delay,first.dvT,plan[1].dvT]=values.slice(1);
      break;
    case 'plane':
      assert.equal(values[0],sc.targetIncDeg-sc.initIncDeg);
      [first.dvT,first.dvN]=values.slice(1);
      break;
    case 'deorbit':
      assert.equal(values[0],-values[1]);
      first.dvT=values[1];
      break;
    default:
      plan.forEach((burn,i)=>burn.dvT=values[i]);
  }
  assert.ok(resolveAndSimulate(sc,plan).passed,sc.type+' '+sc.difficulty);
}

test('lesson answer separates immediate and apogee burns',()=>{
  const sc=createLesson1Scenario();
  const {rows}=referenceAnswer(sc);
  assert.match(rows[0][0],/B1 · 立即/);
  assert.match(rows[1][0],/B2 · 远地点/);
  checkAnswer(sc);
});

test('displayed reference values pass at editor precision across all scenarios and difficulties',()=>{
  for(const type of ['transfer','deorbit','plane','debris','lunar','docking','reentry']){
    for(const difficulty of ['easy','medium','hard']){
      checkAnswer(generateVerifiedScenario(type,difficulty,'ANSWER-1'));
    }
  }
});
