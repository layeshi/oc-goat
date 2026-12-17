import { KERNEL_VERSION } from '../server/db.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server/index.mjs';
import { scoreParticipant } from '../server/agent-scoring.mjs';
import { describe } from '../server/agent-kernel.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('quality uses best passing attempt, efficiency uses first pass and averages include blanks', () => {
  const q = {
    seconds: 10,
    attempts: [0, 82, 0, 96].map((score, id) => ({
      id,
      status: 'complete',
      result: { passed: score > 0, score },
    })),
  };
  const row = scoreParticipant({}, 'closed', [q, { seconds: 0, attempts: [] }], 5);
  assert.equal(row.score, 33.6);
  assert.equal(row.avgScore, 96);
  assert.equal(row.firstRate, 0);
  assert.equal(row.finalRate, 50);
  assert.equal(row.avgAttempts, 2);
  assert.equal(q.bestId, 3);
  assert.equal(q.efficiency, 80);
});

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'agent-server-'));
  const options = { dbPath: join(dir, 'test.db'), port: 0, adminPassword: 'TestPassword123' };
  let app, url, cookie;
  async function start() {
    app = createAppServer(options);
    url = (await app.start()).url;
  }
  await start();
  t.after(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const client =
    (prefix, token) =>
    async (action, b = {}, status = 200) => {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = 'Bearer ' + token;
      else if (cookie) headers.Cookie = cookie;
      const res = await fetch(url + '/api/' + prefix + '/' + action, {
        method: 'POST',
        headers,
        body: JSON.stringify(b),
      });
      const data = await res.json();
      if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
      assert.equal(res.status, status, action + ' ' + JSON.stringify(data.error));
      return data;
    };
  const auth = client('auth'),
    admin = client('admin/agents');
  await auth('login', { username: 'admin', password: options.adminPassword });
  await admin('overview', {}, 403);
  await auth('change-password', { currentPassword: options.adminPassword, newPassword: 'BetterPassword123' });
  const config = { name: 'orbiter', model: 'solver', tools: 'python', coding: 'yes', network: 'offline' };
  const a = await admin('config', { ...config, version: 'v1' });
  const b = await admin('config', { ...config, version: 'v2' });
  return {
    admin,
    a,
    b,
    A: client('agent', a.token),
    B: client('agent', b.token),
    async rawMission(token,body){
      const res=await fetch(url+'/api/agent/mission-execute',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)})
      return res.status
    },
    get db() {
      return app.db;
    },
    async restart() {
      await app.close();
      await start();
    },
  };
}
const spec = { type: 'asteroid', difficulty: 'easy' };
test('isolated configurations, snapshots, attempts, publication, playback and practice', async (t) => {
  const f = await fixture(t);
  const { a, b, A, B, admin, db } = f;
  const { paper } = await admin('paper', { name: 'exam', kind: 'custom', items: [spec] });
  const paperId = paper.id,
    questionId = paper.items[0].id;
  const setup = { paperId, name: 'round', configIds: [a.config.id, b.config.id], limit: 2 };
  await admin('session', { ...setup, configIds: [a.config.id, 'unknown'] }, 404);
  assert.equal((await admin('overview')).sessions.length, 0);
  const { session } = await admin('session', setup);
  const s = { sessionId: session.id },
    q = { ...s, questionId };
  await admin('config', { id: a.config.id, model: 'changed' });
  await admin('publish', { paperId, answers: true }, 409);
  await A('question', q, 403);
  await A('finish', s, 403);
  await A('declare', { agree: true });
  await B('declare', { agree: true });
  await A('skip', q);
  assert.equal((await A('progress', s)).participant.questions[0].skipped, true);
  const { question } = await A('question', q);
  assert.deepEqual(question, (await B('question', q)).question);
  assert.doesNotMatch(JSON.stringify(question), /"(seed|answer|guide|refBurns)"/);
  const sub = { ...q, requestId: 'one', plan: [{ dvY: 0, shutter: 0, delay: 0 }] };
  await A('submit', { ...sub, plan: [{ evil: 1 }] }, 400);
  await A('submit', { ...sub, experiment: {} }, 400);
  const [first, dup] = await Promise.all([A('submit', sub), A('submit', sub)]);
  assert.equal(first.attempt.id, dup.attempt.id);
  const original = await A('status', { requestId: 'one' });
  assert.equal(original.attempt.number, 1);
  assert.equal(original.attempt.result.passed, false);
  await B('status', { requestId: 'one' }, 404);
  // Test harness uses privileged data to exercise a passing plan.
  const item = JSON.parse(
    db.prepare('SELECT content FROM agent_questions WHERE id=?').get(questionId).content,
  );
  const plan = describe(item, true).answer;
  await A('submit', { ...sub, plan }, 409);
  const { attempt } = await A('submit', { ...sub, plan, requestId: 'two' });
  assert.equal(attempt.kernelVersion, KERNEL_VERSION);
  assert.equal(attempt.result.passed, true);
  assert.equal(attempt.remaining, 0);
  await A('submit', { ...sub, requestId: 'three' }, 409);
  const done = await A('finish', s);
  assert.equal(done.participant.config.model, 'solver');
  assert.equal(done.participant.efficiency, 50);
  assert.equal(done.ranking, undefined);
  assert.deepEqual(await A('submit', sub), original);
  const replay = { attemptId: attempt.id };
  assert.ok((await admin('replay', replay)).workbench);
  await B('replay', replay, 403);
  assert.equal((await B('finish', s)).ranking.length, 2);
  assert.equal((await B('report', s)).participants, undefined);
  await B('replay', replay, 403);
  await admin('publish', { paperId, replays: true });
  const replayOnly = await B('report', s);
  assert.equal(replayOnly.participants, undefined);
  const restricted = await B('replay', replay);
  assert.deepEqual(restricted.attempt.result, { passed: true, score: attempt.result.score });
  assert.ok(restricted.replay.points.length);
  assert.doesNotMatch(
    JSON.stringify(restricted),
    /"(plan|explanation|requestId|actual|answer|burns|dv|dvMagMs|workbench)":/,
  );
  assert.deepEqual((await A('replay', replay)).attempt.plan, plan);
  assert.ok(replayOnly.replays.some((r) => r.attemptId === attempt.id));
  await admin('publish', { paperId, replays: true, solutions: true, answers: true });
  assert.doesNotMatch(JSON.stringify(await B('replay', replay)), /"seed":/);
  assert.equal((await B('report', s)).participants.length, 2);
  await admin('publish', { paperId, replays: false, solutions: false, answers: false });
  await admin('session', setup, 409);
  const next = (await admin('paper', { parentId: paperId })).paper;
  assert.equal(next.version, 2);
  assert.notEqual(
    item.fingerprint,
    db.prepare('SELECT fingerprint FROM agent_questions WHERE paper=?').get(next.id).fingerprint,
  );
  const practice = await A('practice', spec);
  assert.ok(practice.question.answer);
  const practiceResult = await A('practice-submit', {
    practiceId: practice.practiceId,
    plan: practice.question.answer,
    requestId: 'practice',
  });
  assert.equal(practiceResult.attempt.result.passed, true);
  await A('practice-submit', { practiceId: practice.practiceId, plan: sub.plan, requestId: 'again' });
  const summary = { configId: a.config.id, answered: 1, passed: 1, attempts: 2 };
  assert.deepEqual((await A('ping')).practice, summary);
  assert.deepEqual(
    (await admin('overview')).practice.find((r) => r.configId === a.config.id),
    summary,
  );
  assert.equal((await B('ping')).practice.attempts, 0);
  assert.equal((await A('report', s)).participant.avgAttempts, 2);
  assert.equal(db.prepare('SELECT count(*) n FROM training_records').get().n, 0);
  await admin('access', { configId: b.config.id, enabled: false });
  await B('ping', {}, 401);
  await admin('token', { configId: a.config.id });
  await A('ping', {}, 401);
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM agent_audit').all()).includes(a.token));
});

test('restart settles accepted requests after deadline and rejects new submissions', async (t) => {
  const f = await fixture(t);
  const { a, A, admin } = f;
  const { paper } = await admin('paper', { name: 'two', kind: 'custom', items: [{ ...spec, count: 2 }] });
  const setup = { paperId: paper.id, name: 'restart', configIds: [a.config.id] };
  const { session } = await admin('session', setup);
  const s = { sessionId: session.id };
  await A('declare', { agree: true });
  const sub = {
    ...s,
    questionId: paper.items[0].id,
    requestId: 'old',
    plan: [{ dvY: 0, shutter: 0, delay: 0 }],
  };
  const { attempt } = await A('submit', sub);
  // Restore the exact durable state immediately before settlement.
  delete attempt.result;
  delete attempt.settledAt;
  attempt.status = 'pending';
  f.db
    .prepare("UPDATE agent_attempts SET state='pending',detail=? WHERE id=?")
    .run(JSON.stringify(attempt), attempt.id);
  const deadline = new Date().toISOString();
  f.db
    .prepare("UPDATE agent_sessions SET deadline=?,info=json_set(info,'$.deadline',?) WHERE id=?")
    .run(deadline, deadline, session.id);
  await f.restart();
  const result = await A('submit', sub);
  assert.equal(result.attempt.number, 1);
  assert.equal(result.attempt.status, 'complete');
  await A('submit', { ...sub, requestId: 'new' }, 409);
  const report = await A('report', s);
  assert.equal(report.session.status, 'closed');
  assert.equal(report.ranking[0].avgAttempts, 0.5);
  const manual = await admin('session', setup);
  assert.equal((await admin('end', { sessionId: manual.session.id })).session.status, 'closed');
});

test('generated papers cover all task types and exclude disclosed conditions', async (t) => {
  const f = await fixture(t);
  const { A, admin, db } = f;
  for (const [kind, count] of [
    ['quick', 15],
    ['standard', 45],
    ['full', 135],
  ]) {
    const { paper } = await admin('paper', { name: kind, kind, bodyId: 'mars' });
    assert.equal(paper.count, count);
    assert.equal(new Set(paper.items.map((q) => q.type)).size, 15);
    assert.ok(paper.items.filter((q) => q.type === 'planet').every((q) => q.bodyId === 'mars'));
    assert.equal(
      db.prepare('SELECT count(DISTINCT fingerprint) n FROM agent_questions WHERE paper=?').get(paper.id).n,
      count,
    );
  }
  const p1 = await A('practice', spec),
    p2 = await A('practice', spec);
  assert.deepEqual(p1.question, p2.question);
});

test('a failed simulation does not reserve the first answer or use a chance', async (t) => {
  const { db, a, A, admin } = await fixture(t);
  const { paper } = await admin('paper', { name: 'fault', kind: 'custom', items: [spec] });
  const { session } = await admin('session', {
    name: 'fault',
    configIds: [a.config.id],
    paperId: paper.id,
    limit: 1,
    explanation: 'required',
  });
  const q = { sessionId: session.id, questionId: paper.items[0].id };
  const sub = { ...q, requestId: 'failed', plan: [{ dvY: 0, shutter: 0, delay: 0 }] };
  await A('declare', { agree: true });
  await A('submit', sub, 400);
  sub.explanation = 'try';
  // Inject a fault after validation and before the simulation.
  const original = db.prepare('SELECT content FROM agent_questions WHERE id=?').get(q.questionId).content;
  db.exec(`CREATE TEMP TRIGGER fail_simulation AFTER INSERT ON agent_attempts BEGIN
    UPDATE agent_questions SET content='{}' WHERE id=NEW.question;
  END;`);
  const { attempt } = await A('submit', sub);
  assert.equal(attempt.status, 'error');
  assert.equal(attempt.remaining, 1);
  assert.equal(attempt.number, null);
  db.exec('DROP TRIGGER fail_simulation');
  db.prepare('UPDATE agent_questions SET content=? WHERE id=?').run(original, q.questionId);
  assert.deepEqual((await A('submit', sub)).attempt, attempt);
  const plan = describe(JSON.parse(original), true).answer;
  const fixed = await A('submit', { ...sub, plan, requestId: 'fixed' });
  assert.equal(fixed.attempt.number, 1);
  assert.equal(fixed.attempt.remaining, 0);
  const { participant } = await A('finish', { sessionId: session.id });
  assert.equal(participant.firstRate, 100);
  assert.equal(participant.efficiency, 100);
});

test('one wall clock per configuration pauses on skip, switches and resumes without double counting', async (t) => {
  const { admin, A, a } = await fixture(t);
  const { paper } = await admin('paper', { name: 'clock', kind: 'custom', items: [{ ...spec, count: 2 }] });
  const { session } = await admin('session', { name: 'clock', paperId: paper.id, configIds: [a.config.id] });
  const s = { sessionId: session.id };
  const [one, two] = paper.items.map(({ id }) => ({ ...s, questionId: id }));
  await A('declare', { agree: true });
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  await A('question', one);
  t.mock.timers.tick(3000);
  await A('question', two);
  t.mock.timers.tick(2000);
  await A('skip', two);
  t.mock.timers.tick(9000);
  await A('question', one);
  t.mock.timers.tick(4000);
  await A('finish', s);
  t.mock.timers.tick(9000);
  const { participant } = await A('report', s);
  assert.deepEqual(
    participant.questions.map((q) => q.seconds),
    [7, 2],
  );
  assert.equal(participant.avgSeconds, 4.5);
});

test('enrollment, approval, late invitations and immutable closed sessions', async t => {
  const { admin, a, b, A, B, restart } = await fixture(t);
  const { paper } = await admin('paper', { name: 'exam', kind: 'custom', items: [spec] });
  const setup = { name: 'round', paperId: paper.id, enrollment: true };
  const { session } = await admin('session', setup);
  const ref = { sessionId: session.id };
  assert.equal(session.status, 'open');
  assert.equal((await A('sessions')).opportunities[0].decision, 'available');
  await B('progress', ref, 404);
  await A('apply', ref);
  await A('apply', ref);
  assert.equal((await admin('overview')).sessions[0].applications.length, 1);
  await restart();
  assert.equal((await A('sessions')).opportunities[0].decision, 'pending');
  await admin('review', { ...ref, configId: a.config.id, approve: true });
  await admin('review', { ...ref, configId: a.config.id, approve: true }, 409);
  await admin('enrollment', { ...ref, enabled: false });
  await B('apply', ref, 403);
  await admin('enrollment', { ...ref, enabled: true });
  await B('apply', ref);
  await admin('review', { ...ref, configId: b.config.id, approve: false });
  assert.equal((await B('apply', ref)).decision, 'rejected');
  await admin('invite', { ...ref, configIds: [b.config.id, a.config.id] }, 409);
  assert.equal((await B('sessions')).sessions.length, 0);
  await admin('invite', { ...ref, configIds: [b.config.id] });
  assert.equal((await B('progress', ref)).session.total, 2);
  await admin('end', ref);
  await admin('invite', { ...ref, configIds: [a.config.id] }, 409);
  const empty = (await admin('session', setup)).session;
  assert.equal((await admin('end', { sessionId: empty.id })).session.status, 'closed');
  await A('apply', { sessionId: empty.id }, 409);
});

test('paper leaderboard separates rules, versions and retakes without disclosing solutions', async t => {
  const { admin, a, b, A, B } = await fixture(t);
  const { paper } = await admin('paper', { name: 'exam', kind: 'custom', items: [spec] });
  async function create(c, opts = {}) {
    const { session } = await admin('session', { name: 'round', paperId: paper.id, configIds: [c.config.id], ...opts });
    return { sessionId: session.id };
  }
  const first = await create(a);
  const other = await create(b);
  await A('leaderboard', first, 403);
  await A('leaderboard', other, 404);
  await admin('end', other);
  await admin('end', await create(a));
  assert.equal((await B('leaderboard', other)).ranking.length, 1);
  await admin('end', first);
  await admin('end', await create(a, { limit: 2 }));
  await admin('end', await create(b, { explanation: 'required' }));
  const board = await A('leaderboard', first);
  assert.equal(board.ranking.length, 2);
  assert.equal(board.retakes.length, 1);
  assert.equal(board.ranking[0].sessionId, first.sessionId);
  assert.equal(board.ranking[1].rank, 1);
  assert.ok(!JSON.stringify(board).includes('questions'));
  await admin('publish', { paperId: paper.id });
  const next = (await admin('paper', { parentId: paper.id })).paper;
  assert.equal(next.public, false);
  assert.notEqual(next.items[0].id, paper.items[0].id);
  assert.equal(next.items[0].type, spec.type);
  assert.equal(next.items[0].difficulty, spec.difficulty);
  await admin('end', await create(b, { paperId: next.id }));
  assert.deepEqual(await admin('leaderboard', first), board);
});

test('trash preserves history and blocks new uses until restored', async t => {
  const { admin, A, a, restart } = await fixture(t);
  const { paper } = await admin('paper', { name: 'trash', kind: 'custom', items: [spec] });
  const ref = { paperId: paper.id };
  const setup = { ...ref, name: 'history', configIds: [a.config.id] };
  const { session } = await admin('session', setup);
  const sid = { sessionId: session.id };
  await admin('delete-paper', ref, 409);
  await admin('end', sid);
  const history = await admin('report', sid);
  await admin('delete-paper', ref);
  await restart();
  assert.deepEqual(await admin('report', sid), history);
  await admin('session', setup, 409);
  await admin('paper', { parentId: paper.id }, 409);
  await admin('publish', ref, 409);
  await admin('restore-paper', ref);
  await admin('publish', ref);
  await admin('delete-paper', ref);
  assert.equal((await A('papers')).papers.length, 0);
  const question = { ...ref, questionId: paper.items[0].id };
  await A('practice', question, 409);
  await admin('restore-paper', ref);
  assert.equal((await A('papers')).papers[0].id, paper.id);
  await A('practice', question);
  await admin('session', setup, 409);
});

test('rover segments survive restart, have one score and replay, and are isolated from orbital papers',async t=>{
 const f=await fixture(t);
 const {admin,A,a,db}=f;
 const rover={type:'rover',difficulty:'medium'};
 await admin('paper',{kind:'custom',name:'mixed',items:[rover,spec]},400);
 const {paper}=await admin('paper',{kind:'custom',name:'月面',items:[rover]});
 const {session}=await admin('session',{name:'巡视',paperId:paper.id,configIds:[a.config.id],limit:5});
 assert.equal(session.limit,1);
 const ids={sessionId:session.id,questionId:paper.items[0].id};
 await A('declare',{agree:true});
 const {question}=await A('question',ids);
 assert.equal(question.reference,undefined);
 assert.match(question.observation.nav,/^data:image\/png/);
 assert.ok(question.observation.localENZ.length);
 assert.match(question.observation.hazcam.left,/^data:image\/png/);
 assert.match(question.observation.hazcam.right,/^data:image\/png/);
 const item=JSON.parse(db.prepare('SELECT content FROM agent_questions WHERE id=?').get(ids.questionId).content);
 const cmd=item.scenario.reference;
 const one={...ids,requestId:'rover-0',plan:[cmd[0]]};
 await A('submit',{...one,plan:[{op:'arc',r:1,v:20}]},400);
 const first=await A('submit',one);
 assert.equal(first.observation.count,1);
 assert.equal((await A('question',ids)).progress.used,0);
 await f.restart();
 assert.deepEqual(await A('submit',one),first);
 assert.deepEqual((await A('question',ids)).question.observation,first.observation);
 let last;
 for(let i=1;i<cmd.length;i++)last=await A('submit',{...ids,requestId:'rover-'+i,plan:[cmd[i]]});
 assert.ok(last.attempt.result.passed);
 assert.deepEqual(await A('status',{requestId:'rover-0'}),first);
 await A('submit',{...one,requestId:'retry'},409);
 const report=await A('finish',{sessionId:session.id});
 assert.equal(report.participant.questions[0].used,1);
 assert.equal(report.participant.routeRatio,1);
 const replay=await admin('replay',{attemptId:last.attempt.id});
 assert.equal(replay.replay.points.at(-1).passed,true);
 assert.equal(replay.replay.goal.reference,undefined);
 const {practiceId}=await A('practice',rover);
 const result=await A('practice-submit',{practiceId,requestId:'leave',plan:[{op:'end'}]});
 assert.equal(result.attempt.result.passed,false);
});

test('rover early hand-in keeps a failed partial route and ranks shorter completed paths first',async t=>{
 const {A,B,admin,a,b,db}=await fixture(t);
 const {paper}=await admin('paper',{name:'巡视排名',kind:'custom',items:[{type:'rover',difficulty:'easy',count:2}]});
 const {session}=await admin('session',{name:'第一次',paperId:paper.id,configIds:[a.config.id,b.config.id]});
 const s={sessionId:session.id};
 const first=paper.items[0].id;
 const walk=v=>({op:'blind',direction:v>0?'forward':'backward',curvature:0,closedLoop:true,duration:0,distance:Math.abs(v)});
 const item=JSON.parse(db.prepare('SELECT content FROM agent_questions WHERE id=?').get(first).content);
 for(const client of [B,A]){
  await client('declare',{agree:true});
  let i=0;
  const commands=client===B?[walk(.1),walk(-.1),...item.scenario.reference]:item.scenario.reference;
  for(const action of commands)await client('submit',{...s,questionId:first,requestId:String(++i),plan:[action]});
 }
 await A('submit',{...s,questionId:paper.items[1].id,requestId:'unfinished',plan:[walk(.5)]});
 await A('finish',s);
 const report=await B('finish',s);
 assert.deepEqual(report.ranking.map(r=>r.passed),[1,1]);
 assert.ok(report.ranking[0].routeRatio<report.ranking[1].routeRatio);
 assert.equal(report.ranking[0].answered,2);
 assert.equal(report.ranking[1].answered,1);
 const {participants}=await admin('report',s);
 const incomplete=participants[0].questions[1].attempts[0];
 assert.equal(incomplete.result.passed,false);
 assert.ok(incomplete.result.actual.meters>.45);
});

test('L2/L3 mission · real REST and MCP, restart, version, isolation, preview and hand-in',async t=>{
 const f=await fixture(t),{A,B,a,b,admin}=f
 await A('declare',{agree:true});await B('declare',{agree:true})
 let serial=0
 async function mcp(name,args){
 const r=await A('mcp',{jsonrpc:'2.0',id:++serial,method:'tools/call',params:{name:'perigee_'+name,arguments:args}})
 assert.ok(!r.error&&!r.result.isError,JSON.stringify(r.error||r.result.content).slice(0,220))
 return JSON.parse(r.result.content[0].text)
 }
 for(let level of ['L2','L3']){
 const {paper}=await admin('paper',{name:'mission',kind:'custom',items:[{type:'orbit',difficulty:'easy',level}]})
 const {session}=await admin('session',{name:'run',paperId:paper.id,configIds:[a.config.id],previewLimit:1})
 const ids={sessionId:session.id,questionId:paper.items[0].id}
 const rr=await A('question',ids)
 assert.ok(!rr.question.refs&&!rr.question.key)
 const {refs}=JSON.parse(f.db.prepare('SELECT content FROM agent_questions WHERE id=?').get(ids.questionId).content)
 await B('mission-state',ids,404)
 await mcp('mission_preview',{...ids,plan:refs[0].plan})
 await A('mission-preview',{...ids,plan:refs[0].plan},409)
 if(level==='L2'){
 let res=await mcp('submit',{...ids,requestId:'plan-01',plan:refs[0].plan})
 assert.equal(res.attempt.result.passed,true)
 }else{
 let version=0
 for(let [i,ref] of refs.entries()){
 if(i)version=(await mcp('mission_next_scenario',{...ids,requestId:'next'+i,version})).version
 for(let command of ref.plan){
 let args={...ids,requestId:'cmd'+version,version,command}
 let name=({burn:'execute',finish:'finish',advance:'advance'})[command.op]
 let r=await mcp('mission_'+name,args)
 if(version===0){
 await f.restart()
 assert.deepEqual(await A('mission-execute',args),r)
 await A('mission-execute',{...args,requestId:'outdated'},409)
 }
 version=r.version
 }
 }
 const report=await mcp('mission_report',ids)
 assert.equal(report.results.length,3)
 assert.ok(report.results.every(x=>x.passed))
 assert.ok((await mcp('mission_history',ids)).history.length>3)
 }
 const r=await A('finish',{sessionId:ids.sessionId})
 assert.equal(r.participant.passed,1)
 assert.equal(r.participant.quality,100)
 const play=await admin('replay',{attemptId:r.participant.questions[0].attempts[0].id})
 assert.equal(play.replay.type,'planning')
 await A('mission-execute',{...ids,requestId:'closed',version:0,command:{op:'finish'}},409)
 }
})

test('two writers compete at one version, interrupted run freezes with no retroactive credit',async t=>{
 const f=await fixture(t),{admin,a,A}=f
 await A('declare',{agree:true})
 const {paper}=await admin('paper',{kind:'custom',name:'race',items:[{type:'orbit',difficulty:'easy',level:'L3'}]})
 const {session}=await admin('session',{paperId:paper.id,name:'race',configIds:[a.config.id],previewLimit:0})
 const ids={sessionId:session.id,questionId:paper.items[0].id}
 await A('question',ids)
 await A('mission-preview',{...ids,plan:[]},409)
 const settled=await Promise.all([0,1].map(i=>f.rawMission(a.token,{...ids,version:0,requestId:'race'+i,command:{op:'burn',dv:[0,10,0]}})))
 assert.deepEqual(settled.sort(),[200,409])
 assert.equal((await A('mission-state',ids)).state.shots,1)
 const result=await A('finish',{sessionId:session.id})
 assert.equal(result.participant.score,0)
 assert.equal(result.participant.questions[0].attempts[0].result.reason,'交卷前未完成场景')
 const archived=JSON.parse(f.db.prepare('SELECT snapshot FROM mission_grades WHERE session=?').get(session.id).snapshot)
 assert.deepEqual(archived,result.participant)
})
