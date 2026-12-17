import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { Y, play, generate, describe, replay, hazPair } from '../server/rover.mjs';
const q = Y.generate(1);
function blind(v, curvature = 0, closedLoop = true, duration = 0) {
  return {
    op: 'blind',
    direction: v < 0 ? 'backward' : 'forward',
    distance: Math.abs(v),
    curvature,
    closedLoop,
    duration,
  };
}
const turn = (angle, direction = 'right') => ({ op: 'turn', angle, direction });
test('verified routes reach a visible subject with real heading and pose in every band', () => {
  for (const level of ['easy', 'medium', 'hard'])
    for (let i = 1; i <= 120; i++) {
      const item = generate(i, level),
        goal = item.scenario;
      const plan = goal.reference.map((a) => [a]);
      const result = play(goal, plan);
      assert.ok(result.passed);
      assert.equal(result.meters, goal.baseline);
      assert.ok(result.time < goal.budget);
      if (i === 1) {
        assert.equal(replay(item, plan).points.at(-1).meters, result.meters);
        assert.equal(describe(item).reference, undefined);
      }
    }
});
test('blind drive into danger has no protective stop, slip can be recovered before prolonged stall', () => {
  const start = { ...Y.initial(), h: 120 };
  const run = (p, v) => Y.step(q, p, [blind(v)]);
  const blocked = run(start, 3);
  assert.equal(blocked.event, '受阻');
  assert.equal(blocked.done, '');
  assert.ok(blocked.time >= 68);
  const back = run(blocked, -1);
  assert.ok(back.meters > blocked.meters + 0.8);
  assert.equal(back.blocked, 0);
  assert.match(run(start, 9).done, /陷车/);
  assert.match(run(Y.initial(), -6).done, /碰撞着陆器/);
});
test('fix changes estimate but not true pose or distance, arc and queue limits are enforced', () => {
  const p = Y.step(q, Y.initial(), [blind(4), turn(90)]);
  const b = Y.step(q, p, [{ op: 'fix' }]);
  assert.equal(p.meters, b.meters);
  assert.equal(p.x, b.x);
  assert.equal(p.y, b.y);
  assert.ok(b.drift < p.drift);
  assert.ok(b.time > p.time);
  assert.throws(() => Y.step(q, b, [{ op: 'arc', r: 1.49, v: 30 }]));
  assert.throws(() => Y.step(q, b, [blind(1), { op: 'photo' }]));
  const arc = Y.step(q, Y.initial(), [blind((Math.PI * 1.5) / 4, 1 / 1.5)]);
  assert.ok(arc.h > 220 && arc.x < 0 && arc.meters > 1);
});
test('wraparound bearing, equality at tolerance, camera direction and occlusion', () => {
  const p = { ...Y.initial(), x: 8.3, y: 3.4, h: 357 };
  const goal = { ...q, x: 8, y: 3, h: 2 };
  assert.deepEqual(Y.judge(goal, p).failed, ['目标出框']);
  const s = Y.sight(p, Y.targets[0]);
  p.yaw = s.yaw;
  p.el = s.el;
  assert.deepEqual(Y.judge(goal, p).failed, []);
  assert.equal(Y.sight({ ...p, x: -4.5, y: 6.5 }, Y.targets[1]).clear, false);
});
test('independent GNC inputs, elapsed-time blind drive and mileage limits', () => {
  const p = Y.initial();
  const first = Y.step(q, p, [blind(0, 0, true, 23)]);
  assert.ok(Math.abs(first.time - 23) < 1e-8);
  assert.ok(first.meters > 0.86 && first.meters < 0.96);
  assert.deepEqual(Y.step(q, p, [blind(2, 0, true, 23)]), first);
  assert.deepEqual(Y.step(q, p, [blind(0.5, 0, true, 23)]), Y.step(q, p, [blind(0.5)]));
  const left = Y.step(q, p, [turn(45, 'left')]),
    right = Y.step(q, p, [turn(45)]);
  assert.equal(left.meters, 0);
  assert.equal(right.meters, 0);
  assert.ok(left.h < 140 && right.h > 220);
  assert.notEqual(Y.step(q, p, [blind(1, 0, false)]).h, Y.step(q, p, [blind(1)]).h);
  assert.ok(Y.step(q, p, [blind(-1, 0.4)]).h < 180);
  for (const invalid of [
    blind(0),
    blind(1, 0.7),
    { ...blind(1), closedLoop: 1 },
    { op: 'turn', v: -30 },
    turn(-4),
    { ...turn(30), duration: 20 },
    { op: 'drive', v: 1 },
    { op: 'arc', r: 2, v: 10 },
    { ...blind(2), distance: -2 },
  ])
    assert.throws(() => Y.validate([invalid]));
});
test('old records retain their original speed and turn timing only on replay', () => {
  const p = play(q, [
    [
      { op: 'drive', v: 0.44 },
      { op: 'turn', v: 40 },
    ],
  ]);
  assert.ok(Math.abs(p.time - 20) < 1e-8);
  assert.ok(p.h > 210);
});
test('time interpolation uses the short heading arc without moving event boundaries',()=>{
  const a={...Y.initial(q),h:359}, b={...a,time:2,h:1,x:4,el:10,spin:[1,2,3,4,5,6],done:'终点'};
  const v=Y.sample(a,b,1);
  assert.equal(v.h,0);
  assert.equal(v.el,5);
  assert.equal(v.x,2);
  assert.equal(v.spin[2],1.5);
  assert.equal(v.done,'');
  assert.equal(Y.sample(a,b,2),b);
});
test('UTC, sun, waiting and energy limits are deterministic',()=>{
  const p=Y.initial(q);
  assert.ok(Math.abs(Y.solar(q).alt-31.6)<.1);
  assert.throws(()=>Y.solar({...q,utc:Date.UTC(2037,0,1)}));
  const wait=[{op:'wait',seconds:1800}];
  const full=Y.step(q,p,wait);
  assert.equal(full.wh,q.power.capacity);
  assert.ok(full.energy>0);
  const dead=Y.step({...q,power:{...q.power,wing:0}}, {...p,wh:.1},wait);
  assert.equal(dead.done,'电量耗尽');
  assert.ok(dead.time<30);
  const timeout=Y.step({...q,budget:25},p,wait);
  assert.equal(timeout.time,25);
  assert.equal(timeout.done,'任务超时');
  assert.throws(()=>Y.validate([{op:'wait',seconds:-1}]));
  assert.throws(()=>Y.validate([{op:'photo',ev:7}]));
});
test('same parking spot can fail a manual exposure then pass automatic exposure',()=>{
  const p=play(q,q.reference.slice(0,-1).map(a=>[a]));
  for(const [ev,reason] of [[-6,'欠曝'],[6,'过曝']]){
    const miss=Y.step(q,p,[{op:'photo',ev}]);
    assert.equal(miss.image.reason,reason);
    assert.equal(miss.passed,false);
    assert.ok(Y.step(q,miss,[{op:'photo'}]).passed);
  }
});
test('a night shot fails and a versionless recording retains geometric scoring',()=>{
  const p=play(q,q.reference.slice(0,-1).map(a=>[a]));
  const night={...q,utc:q.utc+14*86400000};
  assert.ok(Y.solar(night).alt<0);
  assert.equal(Y.step(night,p,[{op:'photo'}]).image.reason,'欠曝');
  const legacy={...q,utc:undefined,stations:undefined};
  assert.ok(play(legacy,q.reference.map(a=>[a])).passed);
});
test('hard route can charge first and keeps each completed station during replay',()=>{
  const item=generate(2,'hard'),goal=item.scenario;
  assert.equal(goal.reference[0].op,'wait');
  const plan=goal.reference.map(a=>[a]);
  const track=replay(item,plan);
  const photos=track.points.filter(p=>p.op==='photo');
  assert.equal(photos.length,2);
  assert.equal(photos[0].completed,1);
  assert.equal(photos[1].completed,3);
  assert.equal(photos[1].wh,play(goal,plan).wh);
});

const tracking = { ...q, wingMode: 'track' };
test('new tasks keep both asymmetric wings level with the deck by default', () => {
  assert.equal(q.wingMode, 'flat');
  const p = Y.initial(q);
  for (const h of [0, 90, 180, 270]) {
    const [left, right] = Y.wingPose(q, { ...p, h }, { roll: 6, pitch: -3 });
    assert.equal(left.angle, 0);
    assert.equal(right.angle, 0);
    assert.ok(left.width < right.width);
  }
  assert.notEqual(Y.power(q, p).watts, Y.power(tracking, p).watts);
  const { wingMode, ...oldV4 } = q;
  assert.deepEqual(Y.wingPose(oldV4, p), Y.wingPose(tracking, p));
});

test('Yutu locks its narrow left panel and tracks the Sun about the right hinge', () => {
  const p = Y.initial(q), flat = { roll: 0, pitch: 0, z: 0 };
  const sun = { e: 0.5, n: 0, u: Math.sqrt(0.75) };
  const [left, right] = Y.wingPose(tracking, p, flat, sun);
  const [otherLeft, otherRight] = Y.wingPose(tracking, { ...p, h: 0 }, flat, sun);
  const rad = Math.PI / 180;
  assert.equal(q.version, 4);
  assert.ok(Math.abs(right.width / left.width - 1.35) < 0.001);
  assert.deepEqual(otherLeft, left);
  assert.equal(left.angle, 10 * rad);
  assert.ok(Math.abs(right.angle - 30 * rad) < 1e-12);
  assert.ok(Math.abs(otherRight.angle + 30 * rad) < 1e-12);
  const rolled = Y.wingPose(tracking, p, { ...flat, roll: 7 }, sun);
  assert.ok(Math.abs(rolled[1].angle - 23 * rad) < 1e-12);
  const power = Y.power(q, p);
  const expected = 2 * q.power.wing * (power.left * left.width + power.right * right.width) / (left.width + right.width);
  assert.ok(Math.abs(power.watts - expected) < 1e-10);
  assert.equal(Y.power({ ...q, utc: q.utc + 14 * 86400000 }, p).watts, 0);
});

test('wing clearance depends on side and sunlight while v3 replays retain fixed wings', () => {
  const legacy = { ...q, version: 3 }, p = Y.initial(legacy);
  assert.ok(Math.abs(Y.power(legacy, p).watts - 116.55766725203398) < 1e-8);
  // Approach the same 84 cm boulder at (3, -6) with different wings facing it.
  const hit = (goal, x, h) => Y.step(goal, { ...p, x, y: -6, h }, [blind(0.01)]).done;
  assert.equal(hit(tracking, 1.46, 0), '太阳翼碰撞');
  assert.equal(hit(tracking, 1.46, 180), '');
  assert.equal(hit({ ...tracking, utc: q.utc + 7 * 86400000 }, 1.46, 0), '');
  assert.equal(hit(legacy, 1.46, 0), '');
  assert.equal(hit(legacy, 4.44, 0), '太阳翼碰撞');
  assert.equal(hit(tracking, 4.44, 0), '');
});

test('Hazcam is fixed to the pitched and rolled chassis, with a horizontal stereo baseline', () => {
  const p = {...Y.initial(q),h:0};
  const flat = {pitch:0,roll:0,z:0};
  const left = Y.hazPose(p,-1,flat);
  assert.deepEqual(left.origin,[-.05,p.y+.57,.6]);
  assert.ok(Math.abs(left.forward[2]+.5)<1e-12);
  assert.ok(Math.abs(Y.hazSpec.halfAngleRad*360/Math.PI-120)<.11);
  for(const h of [0,90,133,359]){
    const at={...p,h}, b={pitch:15,roll:-12,z:.4};
    const l=Y.hazPose(at,-1,b),r=Y.hazPose(at,1,b);
    assert.deepEqual(l.forward,r.forward);
    assert.deepEqual(l,Y.hazPose({...at,yaw:82,el:41},-1,b));
    const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
    assert.ok(Math.abs(dot(l.forward,l.up))<1e-12);
    assert.ok(Math.abs(dot(l.forward,l.right))<1e-12);
    assert.ok(Math.abs(Math.hypot(...l.forward)-1)<1e-12);
    assert.ok(r.origin[2]<l.origin[2]);
    assert.ok(l.forward[2]>left.forward[2]);
    for(let i=0;i<3;i++)assert.ok(Math.abs(r.origin[i]-l.origin[i]-.1*l.right[i])<1e-12);
  }
});

test('Hazcam PNGs have signed near-rock parallax and are independent of mast pointing', () => {
  const p = Object.freeze({...Y.initial(q),h:120,x:1.48,y:-5.27});
  const pair = hazPair(q,p);
  assert.equal(pair.projection,'equidistant');
  assert.equal(pair.size,160);
  assert.deepEqual(pair,hazPair(q,{...p,yaw:90,el:45}));
  assert.notEqual(pair.left,hazPair(q,{...p,h:180}).left);
  function rockCenter(uri) {
    const png=Buffer.from(uri.split(',')[1],'base64');
    assert.equal(png.readUInt32BE(16),pair.size);
    assert.equal(png.readUInt32BE(20),pair.size);
    assert.equal(png[25],0); // grayscale
    const rows=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
    // The backlit boulder interrupts bright soil near the middle scanline.
    const line=rows.subarray(70*161+1,71*161);
    const start=line.indexOf(line.find(x=>x<35));
    const end=line.findIndex((x,i)=>i>start && x>70);
    assert.ok(start>10 && end-start>45 && end<150);
    return (start+end)/2;
  }
  const disparity=rockCenter(pair.left)-rockCenter(pair.right);
  assert.ok(disparity>3 && disparity<16, String(disparity));
});
