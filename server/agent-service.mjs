import * as planning from './planning.mjs';
import * as rover from './rover.mjs';
function compareRows(a,b){
 if(a.routeRatio!=null)return b.passed-a.passed||a.routeRatio-b.routeRatio||a.roverSeconds-b.roverSeconds||(a.roverWh||0)-(b.roverWh||0);
 return b.score-a.score;
}
import { handleMcp } from './agent-http.mjs';
import { KERNEL_VERSION } from './db.mjs';
import { randomUUID as uuid, randomInt, randomBytes, createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { scoreParticipant } from './agent-scoring.mjs';

const json = JSON.stringify,
  parse = JSON.parse;
const now = () => new Date().toISOString();
const hash = (token) => createHash('sha256').update(token).digest('hex');
const levels = ['easy', 'medium', 'hard'];
function check(ok, message = '参数错误', statusCode = 400) {
  if (!ok)
    throw Object.assign(new Error(message), {
      statusCode,
      code: {
        400: 'INVALID_INPUT',
        401: 'UNAUTHORIZED',
        403: 'FORBIDDEN',
        404: 'NOT_FOUND',
        409: 'CONFLICT',
        405: 'METHOD_NOT_ALLOWED',
      }[statusCode],
    });
}
function str(value, max = 128) {
  check(typeof value === 'string' && value.trim() && value.length <= max, '缺少必填文本或长度超限');
  return value.trim();
}
function requireRow(value) {
  check(value, '记录不存在', 404);
  return value;
}
function meta({ id, type, difficulty, bodyId,settings }) {
  if(settings)return {id,...settings};
  return { id, type, difficulty, bodyId };
}

export function createAgentService(db, kernel) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agent_configs (
      id TEXT PRIMARY KEY, profile TEXT NOT NULL, digest TEXT UNIQUE NOT NULL, declared TEXT
    );
    CREATE TABLE IF NOT EXISTS agent_papers (
      id TEXT PRIMARY KEY, info TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS agent_questions (
      id TEXT PRIMARY KEY, paper TEXT REFERENCES agent_papers(id), owner TEXT REFERENCES agent_configs(id),
      fingerprint TEXT NOT NULL, content TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS agent_questions_paper ON agent_questions(paper);
    CREATE INDEX IF NOT EXISTS agent_questions_key ON agent_questions(fingerprint);
    CREATE TABLE IF NOT EXISTS agent_sessions (
      id TEXT PRIMARY KEY, info TEXT NOT NULL, deadline TEXT
    );
    CREATE TABLE IF NOT EXISTS agent_entries (
      session TEXT REFERENCES agent_sessions(id), config TEXT REFERENCES agent_configs(id),
      snapshot TEXT NOT NULL, progress TEXT NOT NULL DEFAULT '{}', finished TEXT,
      PRIMARY KEY(session,config)
    );
    CREATE TABLE IF NOT EXISTS agent_applications (
      session TEXT REFERENCES agent_sessions(id), config TEXT REFERENCES agent_configs(id),
      requested TEXT NOT NULL, decision TEXT NOT NULL DEFAULT 'pending',
      PRIMARY KEY(session,config)
    );
    CREATE TABLE IF NOT EXISTS agent_attempts (
      id TEXT PRIMARY KEY, session TEXT, config TEXT NOT NULL REFERENCES agent_configs(id),
      question TEXT NOT NULL REFERENCES agent_questions(id), request TEXT NOT NULL,
      state TEXT NOT NULL, detail TEXT NOT NULL, UNIQUE(config, request),
      FOREIGN KEY(session, config) REFERENCES agent_entries(session,config)
    );
    CREATE INDEX IF NOT EXISTS agent_attempts_entry ON agent_attempts(session,config,question);
    CREATE TABLE IF NOT EXISTS rover_segments (
      config TEXT, question TEXT, session TEXT, request TEXT, part TEXT, explanation TEXT,
      PRIMARY KEY(config,request)
    );
    CREATE INDEX IF NOT EXISTS rover_path ON rover_segments(config,question,session);
    CREATE TABLE IF NOT EXISTS mission_grades (
      session TEXT, config TEXT, snapshot TEXT NOT NULL, PRIMARY KEY(session,config)
    );
    CREATE TABLE IF NOT EXISTS agent_audit (
      at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, status INTEGER NOT NULL, target TEXT
    );
  `);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  // If the clock expires or the entry closes mid-route, keep the unfinished
  // path as one failed attempt. Never invent an attempt for an untouched task.
  function closeRovers(sid=null,config=null){
    missions.freeze(sid,config);
    for(const row of all(`SELECT e.* FROM agent_entries e JOIN agent_sessions s ON s.id=e.session
        LEFT JOIN mission_grades g ON g.session=e.session AND g.config=e.config
        WHERE g.snapshot IS NULL AND e.finished IS NOT NULL AND json_extract(s.info,'$.level') IS NOT NULL
          AND (? IS NULL OR e.session=?) AND (? IS NULL OR e.config=?)`,sid,sid,config,config)){
      const saved=summarize(session(row.session),row);
      run('INSERT INTO mission_grades VALUES(?,?,?)',row.session,row.config,json(saved))
    }
    const open=all(`SELECT DISTINCT r.config,r.question,r.session
      FROM rover_segments r JOIN agent_entries e USING(session,config)
      LEFT JOIN agent_attempts a USING(session,config,question)
      WHERE e.finished IS NOT NULL AND a.id IS NULL
      AND (? IS NULL OR r.session=?) AND (? IS NULL OR r.config=?)`,sid,sid,config,config);
    for(const row of open){
      const request=uuid();
      const segment=run('INSERT INTO rover_segments VALUES(?,?,?,?,?,?)',row.config,row.question,row.session,request,json([{op:'end'}]),'');
      roverProgress({...row,request,rowid:Number(segment.lastInsertRowid)},true);
    }
  }
  function expire() {
    const update=run(
      `UPDATE agent_entries SET finished=(SELECT deadline FROM agent_sessions WHERE id=session)
      WHERE finished IS NULL AND session IN (SELECT id FROM agent_sessions WHERE deadline<=?)`,
      now(),
    );
    if(update.changes)closeRovers();
  }
  const profile = (id) =>
    parse(requireRow(get('SELECT profile FROM agent_configs WHERE id=?', str(id))).profile);
  const paper = (id) => parse(requireRow(get('SELECT info FROM agent_papers WHERE id=?', str(id))).info);
  function activePaper(id) {
    const p = paper(id);
    check(!p.deletedAt, '试卷已删除，请先恢复', 409);
    return p;
  }
  function changeDeletion(id, deleting) {
    const p = paper(id);
    if (deleting) {
      const refs = all("SELECT id FROM agent_sessions WHERE json_extract(info,'$.paperId')=?", p.id);
      check(refs.every(r => session(r.id).status === 'closed'), '试卷仍有进行中或结算中的场次，暂不能删除', 409);
      p.deletedAt ??= now();
    } else delete p.deletedAt;
    run('UPDATE agent_papers SET info=? WHERE id=?', json(p), p.id);
    return { paper: p };
  }
  const entry = (sid, cid) =>
    requireRow(get('SELECT * FROM agent_entries WHERE session=? AND config=?', sid, cid));
  const content = (id) =>
    parse(requireRow(get('SELECT content FROM agent_questions WHERE id=?', str(id))).content);
  const entries = (sid) =>
    all(
      `SELECT e.*, EXISTS(SELECT 1 FROM agent_attempts a
      WHERE a.session=e.session AND a.config=e.config AND state='pending') AS pending
      FROM agent_entries e WHERE session=?`,
      sid,
    );
  const state = (e) => (!e.finished ? 'open' : e.pending ? 'settling' : 'closed');
  function session(id, cid) {
    const s = parse(requireRow(get('SELECT info FROM agent_sessions WHERE id=?', str(id))).info);
    const list = entries(id);
    s.total = list.length;
    s.finished = list.filter((e) => e.finished).length;
    s.status = s.finished < s.total ? 'open' : list.some((e) => e.pending) ? 'settling' : 'closed';
    if (!list.length && s.enrollment && !s.ended && (!s.deadline || s.deadline > now())) s.status = 'open';
    if (cid) {
      s.myStatus = state(requireRow(list.find((e) => e.config === cid)));
      if (s.status !== 'closed') delete s.finished;
    }
    return s;
  }
  const missions=planning.install({db,run,all,get,check,content,session,entry,str});
  function configure(action, b) {
    const prior = action === 'config' ? b.id : str(b.configId);
    const c = prior ? profile(prior) : { id: uuid(), enabled: true };
    if (action === 'config') {
      if(b.solver!=null)c.solver=String(b.solver).slice(0,256);
      for (const key of ['name', 'version', 'model', 'coding', 'tools', 'network']) {
        c[key] = str(b[key] ?? c[key], key === 'tools' ? 2000 : 256);
      }
      check(
        !get(
          `SELECT id FROM agent_configs WHERE id<>? AND json_extract(profile,'$.name')=?
        AND json_extract(profile,'$.version')=?`,
          c.id,
          c.name,
          c.version,
        ),
        '配置版本已存在',
        409,
      );
    }
    if (action === 'access' || b.enabled !== undefined) {
      check(typeof b.enabled === 'boolean');
      c.enabled = b.enabled;
    }
    const token = !prior || action === 'token' ? 'agt_' + randomBytes(32).toString('hex') : undefined;
    if (!prior) run('INSERT INTO agent_configs(id,profile,digest) VALUES(?,?,?)', c.id, json(c), hash(token));
    else if (token) run('UPDATE agent_configs SET digest=?,declared=NULL WHERE id=?', hash(token), c.id);
    else run('UPDATE agent_configs SET profile=? WHERE id=?', json(c), c.id);
    return { config: c, token };
  }
  function generate(spec, excluded) {
    const { tasks, bodies } = kernel.catalog();
    if(spec.level){
      const item=planning.make(spec)
      check(!excluded.has(item.fingerprint),'题目重复',409)
      excluded.add(item.fingerprint)
      return {...item,id:uuid()}
    }
    check((spec.type==='rover'||tasks.some((t) => t.id === spec.type)) && levels.includes(spec.difficulty), '任务类型或难度无效');
    check(!spec.bodyId || bodies.some((t) => t.id === spec.bodyId), '天体无效');
    for (let i = 0; i < 80; i++) {
      let item;
      try {
        item = spec.type==='rover'?rover.generate(randomInt(1,2147483647),spec.difficulty):kernel.generate({
          type: spec.type,
          difficulty: spec.difficulty,
          bodyId: spec.bodyId || undefined,
          seed: randomInt(1, 2147483647),
        });
      } catch (err) {
        if (err.status === 400 || err.statusCode === 400) check(false, err.message);
        throw err;
      }
      check(typeof item.fingerprint === 'string' && item.fingerprint.length, '缺少题目条件标识');
      if (!excluded.has(item.fingerprint)) {
        excluded.add(item.fingerprint);
        return { ...item, id: uuid() };
      }
    }
    check(false, '指定条件下无法生成更多不同的题目', 409);
  }
  function saveQuestion(item, pid, cid) {
    run('INSERT INTO agent_questions VALUES(?,?,?,?,?)', item.id, pid, cid, item.fingerprint, json(item));
  }
  // Published fingerprints remain excluded even if permission is later revoked.
  function blocked(parentId = null) {
    return new Set(
      all(
        `SELECT DISTINCT q.fingerprint FROM agent_questions q
      LEFT JOIN agent_papers p ON p.id=q.paper
      WHERE q.paper IS NULL OR q.paper=? OR json_extract(p.info,'$.public')=1`,
        parentId,
      ).map((r) => r.fingerprint),
    );
  }
  async function createPaper(b) {
    const parent = b.parentId && activePaper(b.parentId);
    const kind = b.kind || parent?.kind;
    check(['quick', 'standard', 'full', 'custom'].includes(kind), '试卷类型无效');
    const family = parent?.family || uuid();

    const p = {
      id: uuid(),
      name: str(b.name ?? parent?.name),
      kind,
      family,
      public: false,
      answers: false,
      solutions: false,
      replays: false,
      createdAt: now(),
    };
    const specs =
      !b.kind && parent
        ? parent.items
        : kind === 'custom'
          ? b.items
          : kernel.catalog().tasks.flatMap(({ id: type }) =>
              (kind === 'quick' ? ['medium'] : levels).map((difficulty) => ({
                type,
                difficulty,
                count: kind === 'full' ? 3 : 1,
              })),
            );
    check(Array.isArray(specs) && specs.length > 0 && specs.length <= 500, '题量须为 1–500');
    if(specs.some(s=>s?.level)){
      p.level=specs[0].level
      check(specs.every(x=>x.level===p.level)&&['L2','L3'].includes(p.level),'按层级单独组卷')
      p.extreme=specs.some(x=>x.size||x.scenarios||x.fuelScale&&x.fuelScale!==1||x.timeScale&&x.timeScale!==1)
    }
    if(specs.some(s=>s?.type==='rover')){
      check(specs.every(s=>s?.type==='rover'&&!s.bodyId)&&!b.bodyId,'月面巡视须单独组卷');
      p.rover=true;
    }
    const excluded = blocked(parent?.id);
    const body = kernel.catalog().bodies.find((t) => t.id === b.bodyId);
    check(!b.bodyId || body, '天体无效');
    const items = [];
    for (const spec of specs) {
      const n = spec?.count ?? 1;
      check(spec && Number.isInteger(n) && n > 0 && items.length + n <= 500, '题量须为 1–500');
      for (let i = 0; i < n; i++) {
        await new Promise((resolve) => setImmediate(resolve));
        const bodyId = body?.kind === spec.type ? body.id : spec.bodyId;
        items.push(generate({ ...spec, bodyId }, excluded));
      }
    }
    p.items = items.map(meta);
    p.count = items.length;
    return transaction(() => {
      if (parent) activePaper(parent.id);
      const current = blocked();
      check(
        items.every((item) => !current.has(item.fingerprint)),
        '组卷期间题目已公开，请重试',
        409,
      );
      p.version =
        1 + get("SELECT count(*) n FROM agent_papers WHERE json_extract(info,'$.family')=?", family).n;
      run('INSERT INTO agent_papers VALUES(?,?)', p.id, json(p));
      for (const item of items) saveQuestion(item, p.id, null);
      return { paper: p };
    });
  }
  function publish(b) {
    const p = activePaper(b.paperId);
    const sessions = all(
      `SELECT id FROM agent_sessions WHERE json_extract(info,'$.paperId') IN
      (SELECT paper FROM agent_questions WHERE fingerprint IN
        (SELECT fingerprint FROM agent_questions WHERE paper=?))`,
      p.id,
    );
    check(
      sessions.every((r) => session(r.id).status === 'closed'),
      '仍有场次未结算',
      409,
    );
    for (const k of ['answers', 'solutions', 'replays']) {
      if (b[k] !== undefined) {
        check(typeof b[k] === 'boolean');
        p[k] = b[k];
      }
    }
    p.public = true;
    run('UPDATE agent_papers SET info=? WHERE id=?', json(p), p.id);
    return { paper: p };
  }
  function createSession(b) {
    const p = activePaper(b.paperId);
    check(!p.public, '公开试卷不能用于正式评测', 409);
    check(
      !get(
        `SELECT 1 FROM agent_questions q JOIN agent_questions other USING(fingerprint)
        JOIN agent_papers p ON p.id=other.paper WHERE q.paper=? AND json_extract(p.info,'$.public')=1`,
        p.id,
      ),
      '含已公开原题，请生成新版本',
      409,
    );
    const enrollment = b.enrollment === true;
    const ids = b.configIds ?? [];
    check(Array.isArray(ids) && (ids.length || enrollment), '请选择配置或开放报名');
    const limit = p.rover||p.level==='L3' ? 1 : b.limit ?? (p.level?3:5),
      explanation = b.explanation ?? 'optional';
    check(Number.isSafeInteger(limit) && limit > 0 && ['optional', 'off', 'required'].includes(explanation));
    check(
      !b.deadline || (typeof b.deadline === 'string' && Date.parse(b.deadline) > Date.now()),
      '截止时间无效',
    );
    const deadline = b.deadline ? new Date(b.deadline).toISOString() : null;
    const s = {
      id: uuid(),
      name: str(b.name),
      paperId: p.id,
      ...(p.level?{level:p.level,extreme:p.extreme,previewLimit:b.previewLimit??10,timeBase:b.timeBase??p.count*300}:{}),
      deadline,
      limit,
      explanation,
      enrollment,
      createdAt: now(),
      count: p.count,
    };
    if(p.level)check(Number.isInteger(s.previewLimit)&&s.previewLimit>=0&&Number.isFinite(s.timeBase)&&s.timeBase>0,'时间或预演上限无效')
    run('INSERT INTO agent_sessions VALUES(?,?,?)', s.id, json(s), deadline);
    if (ids.length) invite(s.id, ids);
    return { session: session(s.id) };
  }
  function invite(sid, ids) {
    check(Array.isArray(ids) && ids.length && ids.length === new Set(ids).size, '请选择不同的配置');
    for (const id of ids) {
      const config = profile(id);
      check(config.enabled, '不能邀请停用配置');
      check(!get('SELECT 1 FROM agent_entries WHERE session=? AND config=?', sid, id), '该配置已参评', 409);
      run('INSERT INTO agent_entries(session,config,snapshot) VALUES(?,?,?)', sid, id, json(config));
      run("UPDATE agent_applications SET decision='approved' WHERE session=? AND config=?", sid, id);
    }
  }
  function openSession(id) {
    const s = session(id);
    check(s.status === 'open' && (!s.deadline || s.deadline > now()), '场次已停止接收参评者', 409);
    return s;
  }
  function manage(action, b) {
    const s = openSession(b.sessionId);
    if (action === 'invite') invite(s.id, b.configIds);
    if (action === 'enrollment') {
      check(typeof b.enabled === 'boolean');
      check(b.enabled || s.total, '空场次请直接结束或先邀请配置');
      run("UPDATE agent_sessions SET info=json_set(info,'$.enrollment',json(?)) WHERE id=?", json(b.enabled), s.id);
    }
    if (action === 'review') {
      check(typeof b.approve === 'boolean');
      const cid = str(b.configId);
      check(get("SELECT 1 FROM agent_applications WHERE session=? AND config=? AND decision='pending'", s.id, cid),
        '没有待审批申请', 409);
      if (b.approve) invite(s.id, [cid]);
      else run("UPDATE agent_applications SET decision='rejected' WHERE session=? AND config=?", s.id, cid);
    }
    return { session: session(s.id) };
  }
  function opportunities(cid) {
    const rows = all(`SELECT s.id,a.decision FROM agent_sessions s
      LEFT JOIN agent_applications a ON a.session=s.id AND a.config=?
      WHERE json_extract(s.info,'$.enrollment')=1
      AND NOT EXISTS(SELECT 1 FROM agent_entries e WHERE e.session=s.id AND e.config=?)
      ORDER BY s.rowid DESC`, cid, cid);
    return rows.flatMap(({ id, decision }) => {
      const { name, count, deadline, limit, explanation, status } = session(id);
      return status === 'open' ? [{ id, name, count, deadline, limit, explanation, decision: decision || 'available' }] : [];
    });
  }
  function apply(sid, cid) {
    const s = openSession(sid);
    check(s.enrollment, '未开放报名', 403);
    check(!get('SELECT 1 FROM agent_entries WHERE session=? AND config=?', sid, cid), '已参评', 409);
    run('INSERT OR IGNORE INTO agent_applications(session,config,requested) VALUES(?,?,?)', sid, cid, now());
    return { sessionId: sid, decision: get('SELECT decision FROM agent_applications WHERE session=? AND config=?', sid, cid).decision };
  }
  function leaderboard(anchor, cid) {
    if (cid) check(anchor.status === 'closed', '本人所在场次结束后可查看总榜', 403);
    const ranking = [], retakes = [], seen = new Set(), cache = new Map();
    const rows = all(`SELECT e.session,e.config FROM agent_entries e JOIN agent_sessions s ON s.id=e.session
      WHERE json_extract(s.info,'$.paperId')=? AND json_extract(s.info,'$.limit')=?
      AND json_extract(s.info,'$.explanation')=? ORDER BY e.rowid`, anchor.paperId, anchor.limit, anchor.explanation);
    for (const row of rows) {
      if(anchor.level){
        const other=session(row.session)
        if(anchor.timeBase!==other.timeBase||anchor.previewLimit!==other.previewLimit) continue
      }
      const repeat = seen.has(row.config);
      seen.add(row.config);
      if (!cache.has(row.session)) cache.set(row.session, session(row.session));
      const s = cache.get(row.session);
      if (s.status !== 'closed') continue;
      const { questions, ...summary } = summarize(s, entry(s.id, row.config));
      (repeat ? retakes : ranking).push({ ...summary, sessionId: s.id, sessionName: s.name, deadline: s.deadline,
        submissions: questions.reduce((n,q) => n + q.used, 0), seconds: summary.wall??questions.reduce((n,q) => n + q.seconds, 0) });
    }
    ranking.sort(compareRows);
    ranking.forEach((r,i) => { r.rank = i && compareRows(ranking[i-1],r) === 0 ? ranking[i-1].rank : i+1; });
    return { paperId: anchor.paperId, limit: anchor.limit, explanation: anchor.explanation, ranking, retakes };
  }
  function summarize(s, e) {
    if(s.level&&e.finished){
      const frozen=get('SELECT snapshot FROM mission_grades WHERE session=? AND config=?',s.id,e.config)
      if(frozen)return parse(frozen.snapshot)
    }
    const progress = parse(e.progress);
    const attempts = new Map();
    for (const row of all(
      'SELECT question,detail FROM agent_attempts WHERE session=? AND config=? ORDER BY rowid',
      s.id,
      e.config,
    )) {
      if (!attempts.has(row.question)) attempts.set(row.question, []);
      attempts.get(row.question).push(parse(row.detail));
    }
    const questions = paper(s.paperId).items.map((q) => {
      const { activeSince, skipped = false, elapsed = 0 } = progress[q.id] || {};
      const seconds =
        (elapsed +
          (activeSince ? Math.max(0, Date.parse(e.finished || now()) - Date.parse(activeSince)) : 0)) /
        1000;
      return { ...q, skipped, seconds, attempts: attempts.get(q.id) || [] };
    });
    const summary=scoreParticipant(parse(e.snapshot), state(e), questions, s.limit);
    if(s.level)missions.summary(s,e,summary);
    if(questions[0]?.type==='rover'){
      const results=questions.flatMap(q=>q.attempts.filter(a=>a.result?.passed).map(a=>a.result));
      summary.routeRatio=results.reduce((v,r)=>v+r.ratio,0);
      summary.roverWh=results.reduce((v,r)=>v+(r.actual.energyWh||0),0);
      summary.roverSeconds=results.reduce((v,r)=>v+r.actual.endTime,0);
      summary.score=100*summary.passed/questions.length;
    }
    return summary;
  }
  function report(s, cid) {
    const out = { session: s };
    if (!cid || s.status === 'closed') {
      const rows = entries(s.id)
        .map((e) => summarize(s, e))
        .sort(compareRows);
      out.ranking = rows.map(({ questions, ...summary }) => summary);
      const grants = paper(s.paperId);
      if (!cid || grants.solutions) out.participants = rows;
      if (cid && grants.replays) {
        out.replays = rows.flatMap((row) =>
          row.questions.flatMap((q) =>
            q.attempts
              .filter((a) => a.status === 'complete')
              .map((a) => ({ configId: row.configId, questionId: q.id, attemptId: a.id, number: a.number })),
          ),
        );
      }
      if (cid) out.participant = rows.find((r) => r.configId === cid);
    } else out.participant = summarize(s, entry(s.id, cid));
    return out;
  }
  // One active wall clock per entry. Disconnection doesn't end an interval.
  // Reading starts/resumes it. Switching, skipping or handing in stops it.
  // A late simulation must never move the clock back to an earlier question.
  function mark(e, qid, skipped, submittedAt) {
    const progress = parse(e.progress);
    const q = (progress[qid] ??= {});
    if (submittedAt) {
      if (q.changedAt && q.changedAt >= submittedAt) return;
      q.skipped = false;
    } else {
      const at = now();
      for (const old of Object.values(progress)) {
        if (old.activeSince && (!skipped || old === q)) {
          old.elapsed = (old.elapsed || 0) + Math.max(0, Date.parse(at) - Date.parse(old.activeSince));
          delete old.activeSince;
        }
      }
      q.changedAt = at;
      q.skipped = skipped;
      if (!skipped) q.activeSince = at;
    }
    run(
      'UPDATE agent_entries SET progress=? WHERE session=? AND config=?',
      json(progress),
      e.session,
      e.config,
    );
  }
  function practiceStats(cid = null) {
    return all(
      `SELECT c.id AS configId, count(DISTINCT a.question) AS answered,
      count(DISTINCT a.question) FILTER(WHERE json_extract(a.detail,'$.result.passed')=1) AS passed,
      count(a.id) AS attempts
      FROM agent_configs c LEFT JOIN agent_attempts a ON a.config=c.id AND a.session IS NULL AND a.state='complete'
      WHERE ? IS NULL OR c.id=? GROUP BY c.id`,
      cid,
      cid,
    );
  }
  function practice(b, cid) {
    let item,
      help = true;
    if (b.paperId) {
      const p = activePaper(b.paperId);
      check(p.public && p.items.some((q) => q.id === b.questionId), '试题未公开', 403);
      item = { ...content(b.questionId), id: uuid(), sourcePaper: p.id };
      help = p.answers;
    } else {
      const excluded = new Set(
        all('SELECT DISTINCT fingerprint FROM agent_questions WHERE paper IS NOT NULL').map(
          (r) => r.fingerprint,
        ),
      );
      // Reuse one independent example per selection to preserve finite pools.
      const key = b.level?json([b.level,b.type,b.difficulty,b.real,b.size,b.scenarios,b.errors,b.fuelScale,b.timeScale]):json([str(b.type), str(b.difficulty), b.bodyId ? str(b.bodyId) : null]);
      const example = get(
        "SELECT content FROM agent_questions WHERE paper IS NULL AND json_extract(content,'$.example')=? LIMIT 1",
        key,
      );
      item = example ? { ...parse(example.content), id: uuid() } : { ...generate(b, excluded), example: key };
    }
    item.help = help;
    saveQuestion(item, null, cid);
    return { practiceId: item.id, question:item.q?planning.describe(item):item.type==="rover"?rover.describe(item,help):kernel.describe(item, help) };
  }
  function replay(b, cid) {
    const a = requireRow(
      get('SELECT * FROM agent_attempts WHERE id=? AND session IS NOT NULL', str(b.attemptId)),
    );
    const s = session(a.session, cid),
      p = paper(s.paperId);
    check(!cid || (s.status === 'closed' && p.public && p.replays), '尚未授权回放', 403);
    check(a.state === 'complete', '该提交暂无结果', 409);
    const item = content(a.question),
      attempt = parse(a.detail);
    if(item.q){
      check(!cid,'规划详细回放限教员',403)
      const i=item.level==='L3'?attempt.number-1:0
      return {attempt,replay:{type:'planning',item,index:i,plan:attempt.plan}}
    }
    if(item.type==='rover'){
      const replay=rover.replay(item,attempt.plan);
      const {id,number,questionId,result}=attempt;
      return {replay,attempt:cid&&cid!==a.config&&!p.solutions?{id,number,questionId,result}:attempt};
    }
    const out = {
      attempt,
      replay: kernel.replay(item, attempt.plan, !cid),
      question: kernel.describe(item, !cid || p.answers),
    };
    if (cid && cid !== a.config && !p.solutions) {
      const {
        id,
        number,
        questionId,
        kernelVersion,
        result: { score, passed },
      } = attempt;
      out.attempt = { id, number, questionId, kernelVersion, result: { score, passed } };
      const { radius, unit, points } = out.replay;
      out.replay = { radius, unit, points: points.map(({ t, r, target }) => ({ t, r, target })) };
    }
    if (!cid) out.workbench = kernel.workbench(item, attempt.plan);
    return out;
  }

  // Reserve before simulation. One outstanding request per question keeps
  // ordinals deterministic, including across process restart and retries.
  function admit(b, cid, practiceMode, declared) {
    const keys = [
      'requestId',
      'plan',
      'explanation',
      ...(practiceMode ? ['practiceId'] : ['sessionId', 'questionId']),
    ];
    check(
      Object.keys(b).every((key) => keys.includes(key)),
      '禁止提交自定义参数',
    );
    const requestId = str(b.requestId),
      sid = practiceMode ? null : str(b.sessionId);
    const qid = str(practiceMode ? b.practiceId : b.questionId);
    const saved=get('SELECT * FROM mission_requests WHERE c=? AND id=?',cid,requestId)
    if(saved){
      check(isDeepStrictEqual(parse(saved.body),{action:practiceMode?'practice-submit':'submit',b}),'请求编号冲突',409)
      return parse(saved.reply)
    }
    const previous = get('SELECT * FROM agent_attempts WHERE config=? AND request=?', cid, requestId);
    const explanation = b.explanation ?? '';
    const repeated=get('SELECT rowid,* FROM rover_segments WHERE config=? AND request=?',cid,requestId);
    if(repeated){
      check(repeated.session===sid&&repeated.question===qid&&isDeepStrictEqual(parse(repeated.part),b.plan)&&repeated.explanation===explanation,'请求编号已使用',409);
      return roverProgress(repeated);
    }
    if (previous) {
      const attempt = parse(previous.detail);
      check(
        previous.session === sid &&
          previous.question === qid &&
          isDeepStrictEqual(attempt.plan, b.plan) &&
          attempt.explanation === explanation,
        '请求编号已用于其他提交',
        409,
      );
      return { attempt };
    }
    check(typeof explanation === 'string' && explanation.length <= 16000, '解题说明格式错误');
    let s, e;
    if (sid) {
      check(declared, '请先声明诚信参评', 403);
      s = session(sid, cid);
      e = entry(sid, cid);
      check(!e.finished, '已交卷', 409);
      check(s.explanation !== 'required' || explanation.trim(), '请填写解题说明');
      check(s.explanation !== 'off' || !explanation, '本场不接受说明');
      requireRow(get('SELECT id FROM agent_questions WHERE id=? AND paper=?', qid, s.paperId));
    } else requireRow(get('SELECT id FROM agent_questions WHERE id=? AND owner=?', qid, cid));
    const item = content(qid);
    if(item.q){
      check(item.level==='L2','L3 请使用分阶段执行接口')
      return missions.handle(practiceMode?'practice-submit':'submit',b,{id:cid,declared})
    }
    try {
      if(item.type==='rover')rover.Y.validate(b.plan);
      else kernel.validate(item, b.plan);
    } catch (error) {
      check(false, error.message);
    }
    const { used, pending } = get(
      `SELECT count(*) FILTER(WHERE state='complete') used,
      count(*) FILTER(WHERE state='pending') pending FROM agent_attempts
      WHERE session IS ? AND config=? AND question=?`,
      sid,
      cid,
      qid,
    );
    check(!pending, '本题有待结算提交，请先查询状态', 409);
    check(!s || used < s.limit, '已用完作答次数', 409);
    const at = now();
    check(!s?.deadline || at < s.deadline, '已截止', 409);
    if(item.type==='rover'){
      check(!used,'本次巡视已结束，请领取新练习',409);
      const segment=run('INSERT INTO rover_segments VALUES(?,?,?,?,?,?)',cid,qid,sid,requestId,json(b.plan),explanation);
      return roverProgress({config:cid,question:qid,session:sid,rowid:Number(segment.lastInsertRowid),request:requestId},true);
    }
    const attempt = {
      id: uuid(),
      requestId,
      questionId: qid,
      kernelVersion: KERNEL_VERSION,
      plan: b.plan,
      explanation,
      at,
      status: 'pending',
      number: used + 1,
      remaining: s ? s.limit - used - 1 : null,
    };

    run(
      'INSERT INTO agent_attempts VALUES(?,?,?,?,?,?,?)',
      attempt.id,
      sid,
      cid,
      qid,
      requestId,
      'pending',
      json(attempt),
    );
    return { reserved: attempt.id };
  }
  function parts(cid,qid,sid,until=Number.MAX_SAFE_INTEGER){
    return all('SELECT part FROM rover_segments WHERE config=? AND question=? AND session IS ? AND rowid<=? ORDER BY rowid',cid,qid,sid,until).map(r=>parse(r.part));
  }
  function roverProgress(row,write=false){
    const {config:cid,question:qid,session:sid,request}=row;
    const plan=parts(cid,qid,sid,row.rowid),q=content(qid).scenario,p=rover.play(q,plan);
    const observation=rover.observation(q,p);
    if(!p.done)return {status:'driving',requestId:request,observation};
    if(!write)return {attempt:parse(get('SELECT detail FROM agent_attempts WHERE config=? AND request=?',cid,request).detail),observation};
    const at=now(),explanation=all('SELECT explanation FROM rover_segments WHERE config=? AND question=? AND session IS ? ORDER BY rowid',cid,qid,sid).map(r=>r.explanation).filter(Boolean).join('\n');
    const attempt={id:uuid(),requestId:request,questionId:qid,kernelVersion:q.version>=4?'yutu-4':q.utc?'yutu-3':'yutu-2',plan,explanation,at,status:'complete',number:1,remaining:0,result:rover.result(q,p),settledAt:at};
    run('INSERT INTO agent_attempts VALUES(?,?,?,?,?,?,?)',attempt.id,sid,cid,qid,request,'complete',json(attempt));
    if(sid)mark(entry(sid,cid),qid,false,at);
    return {attempt,observation};
  }
  function settle(id) {
    const row = get('SELECT * FROM agent_attempts WHERE id=?', id);
    const attempt = parse(row.detail);
    if (attempt.status === 'pending') {
      try {
        const item = content(row.question);
        const help = !row.session && item.help && (!item.sourcePaper || paper(item.sourcePaper).answers);
        const result = kernel.simulate(item, attempt.plan, help);
        if (typeof result.passed !== 'boolean' || !Number.isFinite(result.score))
          throw Error('Invalid simulation result');
        attempt.result = result;
        attempt.status = 'complete';
      } catch {
        attempt.status = 'error';
        attempt.number = null;
        if (attempt.remaining !== null) attempt.remaining++;
      }
      attempt.kernelVersion = KERNEL_VERSION;
      attempt.settledAt = now();
      transaction(() => {
        const updated = run(
          "UPDATE agent_attempts SET detail=?,state=? WHERE id=? AND state='pending'",
          json(attempt),
          attempt.status,
          id,
        );
        if (updated.changes && row.session && attempt.status === 'complete') {
          mark(entry(row.session, row.config), row.question, false, attempt.at);
        }
      });
    }
    return { attempt: parse(get('SELECT detail FROM agent_attempts WHERE id=?', id).detail) };
  }
  function admin(action, b) {
    switch (action) {
      case 'overview':
        return {
          practice: practiceStats(),
          configs: all('SELECT profile FROM agent_configs ORDER BY rowid DESC').map((r) => parse(r.profile)),
          papers: all('SELECT info FROM agent_papers ORDER BY rowid DESC').map((r) => parse(r.info)),
          sessions: all('SELECT id FROM agent_sessions ORDER BY rowid DESC').map(({ id }) => ({
            ...session(id), configIds: entries(id).map(e => e.config),
            applications: all("SELECT config AS configId,requested FROM agent_applications WHERE session=? AND decision='pending'", id),
          })),
          catalog: {...kernel.catalog(),surfaceTasks:[rover.task],planning:planning.catalog},
          audit: all('SELECT * FROM agent_audit ORDER BY rowid DESC LIMIT 100'),
        };
      case 'config':
      case 'access':
      case 'token':
        return configure(action, b);

      case 'delete-paper':
      case 'restore-paper':
        return changeDeletion(b.paperId, action === 'delete-paper');
      case 'publish':
        return publish(b);
      case 'session':
        return createSession(b);
      case 'invite':
      case 'enrollment':
      case 'review':
        return manage(action, b);
      case 'leaderboard':
        return leaderboard(session(b.sessionId));
      case 'end':
        run("UPDATE agent_sessions SET info=json_set(info,'$.ended',1) WHERE id=?", str(b.sessionId));
        run(
          'UPDATE agent_entries SET finished=? WHERE session=? AND finished IS NULL',
          now(),
          str(b.sessionId),
        );
        closeRovers(b.sessionId);
        return { session: session(b.sessionId) };
      case 'report':
        return report(session(b.sessionId));
      case 'replay':
        return replay(b);
      default:
        check(false, '接口不存在', 404);
    }
  }
  function agent(action, b, c) {
    const cid = c.id;
    if(/^mission-(state|preview|execute|coast|advance|history|finish|next-scenario|report)$/.test(action))return missions.handle(action,b,c)
    switch (action) {
      case 'ping':
        return {
          practice: practiceStats(cid)[0],
          config: parse(c.profile),
          catalog: {...kernel.catalog(),surfaceTasks:[rover.task],planning:planning.catalog},
          integrity: !!c.declared,
        };
      case 'declare':
        check(b.agree === true, '请确认诚信声明');
        run('UPDATE agent_configs SET declared=? WHERE id=?', now(), cid);
        return { integrity: true };
      case 'apply':
        return apply(str(b.sessionId), cid);
      case 'leaderboard':
        return leaderboard(session(b.sessionId, cid), cid);
      case 'sessions':
        return {
          opportunities: opportunities(cid),
          sessions: all('SELECT session FROM agent_entries WHERE config=? ORDER BY rowid DESC', cid).map(
            (r) => session(r.session, cid),
          ),
        };
      case 'papers':
        return {
          papers: all('SELECT info FROM agent_papers')
            .map((r) => parse(r.info))
            .filter((p) => p.public && !p.deletedAt),
        };
      case 'practice':
        return practice(b, cid);
      case 'practice-submit':
      case 'submit':
        return admit(b, cid, action === 'practice-submit', c.declared);
      case 'status': {
        const m=get('SELECT reply FROM mission_requests WHERE c=? AND id=?',cid,str(b.requestId))
        if(m)return parse(m.reply)
        const segment=get('SELECT rowid,* FROM rover_segments WHERE config=? AND request=?',cid,str(b.requestId));
        if(segment)return roverProgress(segment);
        return {
          attempt: parse(
            requireRow(
              get('SELECT detail FROM agent_attempts WHERE config=? AND request=?', cid, str(b.requestId)),
            ).detail,
          ),
        };
      }
      case 'replay':
        return replay(b, cid);
      case 'finish':
      case 'report':
      case 'progress':
        if (action === 'finish') check(c.declared, '请先声明诚信参评', 403);
        if (action === 'finish')
          run(
            'UPDATE agent_entries SET finished=? WHERE session=? AND config=? AND finished IS NULL',
            now(),
            str(b.sessionId),
            cid,
          );
        if (action === 'finish') closeRovers(b.sessionId,cid);
        return report(session(b.sessionId, cid), cid);
      case 'skip':
      case 'question': {
        check(c.declared, '请先声明诚信参评', 403);
        const s = session(b.sessionId, cid),
          e = entry(s.id, cid),
          p = paper(s.paperId);
        const qid = str(b.questionId);
        requireRow(p.items.find((q) => q.id === qid));
        if (!e.finished) mark(e, qid, action === 'skip');
        else check(action !== 'skip', '已交卷', 409);
        const progress = summarize(s, entry(s.id, cid)).questions.find((q) => q.id === qid);
        if (action === 'skip') return { progress };
        const item=content(qid);
        if(item.q)return {progress,question:planning.describe(item),mission:missions.handle('mission-state',{sessionId:s.id,questionId:qid},c)}
        if(item.type==='rover')return {progress,question:rover.describe(item,p.answers,rover.play(item.scenario,parts(cid,qid,s.id)))};
        return { progress, question: kernel.describe(item, p.answers) };
      }
      default:
        check(false, '接口不存在', 404);
    }
  }
  function authenticate(header) {
    const token = /^Bearer (agt_[a-f0-9]{64})$/i.exec(header)?.[1];
    const c = token && get('SELECT * FROM agent_configs WHERE digest=?', hash(token));
    check(c && parse(c.profile).enabled, '无效凭证或配置已停用', 401);
    return c;
  }
  const reads = ['ping', 'sessions', 'papers', 'progress', 'report', 'status', 'replay', 'overview'];
  async function dispatch(req, res, url, sessionInfo, readBody, send) {
    const instructor = url.pathname.startsWith('/api/admin/agents/');
    const action = url.pathname.slice((instructor ? '/api/admin/agents/' : '/api/agent/').length);
    if (url.pathname === '/api/agent/mcp') {
      return handleMcp(req, res, url, readBody, send, authenticate, execute);
    }
    const data = await execute(action);
    send(res, 200, data);

    async function execute(action, args) {
      let actor = 'anonymous',
        status = 200,
        target = null;
      try {
        if (instructor) {
          check(sessionInfo, '请先登录', 401);
          actor = 'user:' + sessionInfo.user.id;
          check(
            sessionInfo.user.role === 'instructor' && !sessionInfo.user.mustChangePassword,
            '请以教员身份登录并完成密码修改',
            403,
          );
        } else actor = authenticate(req.headers.authorization).id;
        check(req.method === 'POST' || (req.method === 'GET' && reads.includes(action)), '请求方式错误', 405);
        const b = args ?? (req.method === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams));
        transaction(expire);
        let result =
          instructor && action === 'paper'
            ? await createPaper(b)
            : transaction(() =>
                instructor ? admin(action, b) : agent(action, b, authenticate(req.headers.authorization)),
              );
        if (result.reserved) {
          target = result.reserved;
          await new Promise((resolve) => setImmediate(resolve));
          result = settle(target);
        }
        target =
          result.attempt?.id ||
          result.session?.id ||
          result.paper?.id ||
          result.config?.id ||
          result.practiceId ||
          null;
        return result;
      } catch (error) {
        status = error.statusCode || 500;
        throw error;
      } finally {
        const safeAction = /^[a-z-]{1,32}$/.test(action) ? action : 'unknown';
        run(
          'INSERT INTO agent_audit VALUES(?,?,?,?,?)',
          now(),
          actor,
          (instructor ? 'admin/' : 'agent/') + safeAction,
          status,
          target,
        );
      }
    }
  }
  transaction(expire);
  for (const row of all("SELECT id FROM agent_attempts WHERE state='pending'")) settle(row.id);
  const timer = setInterval(() => transaction(expire), 1000);
  timer.unref();
  dispatch.close = () => clearInterval(timer);
  return dispatch;
}
