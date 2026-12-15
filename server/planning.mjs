import { OrbitLab as K } from '../planning/kernel.mjs';
import { randomInt, randomUUID, createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
const json = JSON.stringify,
  parse = JSON.parse;
export const catalog = Object.entries(K.names).map(([type, name]) => ({ id: type, name }));
export function make(spec) {
  const { type, difficulty, level, size, scenarios, real, timeScale, fuelScale, errors } = spec;
  const settings = { type, difficulty, level, size, scenarios, real, timeScale, fuelScale, errors };
  K.check(
    ['L2', 'L3'].includes(level) && K.levels.includes(difficulty) && Object.hasOwn(K.names, type),
    '规划规格无效',
  );
  let item;
  for (let t = 0; t < 5; t++) {
    try {
      item = K.generate({ ...settings, seed: randomInt(1, 2147483647) }, randomInt(1, 2147483647));
      break;
    } catch (e) {
      if (t === 4 || size > 30 || e.message.includes('设置无效')) throw e;
    }
  }
  return {
    ...item,
    type,
    level,
    difficulty,
    settings,
    fingerprint: createHash('sha256').update(json(item.q)).digest('hex'),
  };
}
export function describe(item) {
  const { q } = item;
  return {
    ...q,
    units: '惯性系 km、km/s、s、kg、角度 °，phase 为 rad，burn.dv 为惯性三轴 m/s。编号从 0 开始。',
    physics: {
      G0: 9.80665,
      mu: q.mu,
      earthRadius: 6378.137,
      J2: q.j2 ? 0.00108262668 : 0,
      moonMu: 4902.8,
      moonRadius: 1737.4,
      moonDistance: 384400,
      model: q.lunar
        ? '三维地心圆型限制性三体，月球初相位 phase，逆时针匀速圆轨'
        : '瞬时脉冲二体，按题面启用 J2 或拼接圆锥曲线',
    },
    actions:
      'burn{dv:[x,y,z],id?}，coast{dt}，advance{at?,event?:peri|apo|moonPeri}，release{id}，visit{id,periKm?,reverse?}，finish。L2 submit 整个 plan；L3 每次执行一条，先 mission_state 读 version，命令置于 command。',
    constraints: {
      orbit:
        '近远地点误差小于 tol km，倾角误差小于 0.15°，中高难度 RAAN 误差小于 0.003 rad，困难到达时差小于 2 s 且位置误差小于 tol。',
      deploy: '各星到达旋转相位目标，位置误差小于 30 km、速度误差小于 40 m/s，最小间距 separation。',
      meet: '在目标窗口 time ± window 内满足 distance 和 speed 并 visit。',
      tour: '目标从历元起按日心二体运动。flyby 仅限距离与窗口，match 同时要求速度。',
      return: '5 天内飞越，120 km 入界。简单仅一次机动，其余飞越前可修正，限 correction m/s。',
      capture: '近远月点均为 alt ± tol，困难题倾角误差小于 0.4°，月心赤道高度绝对值小于 30 km。',
    }[q.type],
    scoring:
      q.objective === 'gain'
        ? '最大化已访问价值总和'
        : q.type === 'deploy'
          ? '最小化平均耗油 kg + 10 × 时间占比 + 最大构型误差 km / 3'
          : '最小化耗油 kg',
  };
}
export function install({ db, run, all, get, check, content, session, entry, str }) {
  db.exec(`CREATE TABLE IF NOT EXISTS mission_runs(s TEXT,c TEXT,q TEXT,data TEXT,PRIMARY KEY(s,c,q));
 CREATE TABLE IF NOT EXISTS mission_requests(c TEXT,id TEXT,body TEXT,reply TEXT,PRIMARY KEY(c,id));`);
  function handle(action, b, c) {
    const cid = c.id,
      sid = b.practiceId ? '' : str(b.sessionId),
      qid = str(b.practiceId || b.questionId);
    const keys = [sid, cid, qid];
    const ses = sid && session(sid, cid);
    check(!sid || c.declared, '请先声明诚信参评', 403);
    check(
      get(
        'select id from agent_questions where id=? AND ' + (sid ? 'paper' : 'owner') + '=?',
        qid,
        sid ? ses.paperId : cid,
      ),
      '无权访问该题',
      403,
    );
    const item = content(qid),
      { q, key, refs } = item;
    check(q, '非规划题');
    const initial = Date.now(),
      data = parse(
        get('SELECT data FROM mission_runs WHERE s=? AND c=? AND q=?', ...keys)?.data || 'null',
      ) ?? {
        i: 0,
        state: K.start(q),
        v: 0,
        log: [],
        plans: [[]],
        results: [],
        opened: initial,
        sim: 0,
        calls: 0,
        previews: 0,
        finished: false,
      };
    const read = ['mission-state', 'mission-history', 'mission-report'].includes(action);
    const preview = action === 'mission-preview',
      l2 = q.level === 'L2';
    if (!read && !preview) {
      const prev = get('SELECT * FROM mission_requests WHERE c=? AND id=?', cid, str(b.requestId));
      if (prev) {
        check(isDeepStrictEqual(parse(prev.body), { action, b }), '请求编号冲突', 409);
        return parse(prev.reply);
      }
      check(
        !get('SELECT id FROM agent_attempts WHERE config=? AND request=?', cid, b.requestId) &&
          !get('SELECT request FROM rover_segments WHERE config=? AND request=?', cid, b.requestId),
        '请求编号已使用',
        409,
      );
    }
    const closed = sid && entry(sid, cid).finished;
    check(read || !closed, '已交卷', 409);
    check(!q.level || item.version === K.version || read, '当前内核与试卷版本不匹配', 409);
    const i = data.i;
    let reply = {},
      s = data.state;
    if (!closed) data.calls++;
    function record(plan, result) {
      const id = randomUUID(),
        number = data.results.length;
      const attempt = {
        id,
        requestId: b.requestId,
        questionId: qid,
        at: new Date(initial).toISOString(),
        settledAt: new Date().toISOString(),
        status: 'complete',
        number,
        remaining: l2 ? (ses?.limit ?? number) - number : 0,
        kernelVersion: q.version,
        explanation: b.explanation ?? '',
        plan,
        result: {
          ...result,
          actual: { endTime: s.t },
          resources: { totalFuelUsed: s.used },
          constraints: Object.entries(result.tests).map(([label, passed]) => ({
            label,
            passed,
            actualText: String(result.metric[label]),
            targetText: '题面约束',
          })),
        },
      };
      run(
        "INSERT INTO agent_attempts VALUES(?,?,?,?,?,'complete',?)",
        id,
        sid || null,
        cid,
        qid,
        b.requestId,
        json(attempt),
      );
      reply.attempt = attempt;
    }
    if (read) {
      if (action === 'mission-history') reply.history = data.log;
      if (action === 'mission-report') {
        reply.results = data.results;
        reply.provisional = K.grade(
          q,
          l2
            ? data.results
                .slice()
                .sort((a, b) => K.grade(q, [b]).score - K.grade(q, [a]).score)
                .slice(0, 1)
            : data.results,
        );
      }
    } else if (preview) {
      check(!sid || data.previews < ses.previewLimit, '预演已关闭或次数用尽', 409);
      data.previews++;
      const p = K.play(q, b.plan, 0, i, l2 ? K.start(q) : s);
      reply.prediction = K.snapshot(q, p);
    } else {
      check(!data.finished, '已完成', 409);
      if (sid && ses.explanation === 'off') check(!b.explanation, '本场不接受说明');
      check(!b.explanation || (typeof b.explanation === 'string' && b.explanation.length <= 16000));
      if (l2) {
        check(action === 'submit' || action === 'practice-submit', 'L2 请提交完整方案');
        check(!sid || data.results.length < ses.limit, '次数用尽', 409);
        check(b.plan?.length > 0);
        s = K.play(q, b.plan);
        s.done = true;
        data.plans[data.results.length] = b.plan;
      } else {
        check(b.version === data.v, '状态版本不符，请重新读状态', 409);
        if (action === 'mission-next-scenario') {
          check(s.done && i + 1 < q.count, '场景尚未完成或已全部结束', 409);
          data.i++;
          s = K.start(q);
          data.plans.push([]);
        } else {
          const op = {
            'mission-finish': 'finish',
            'mission-execute': b.command?.op,
            'mission-coast': 'coast',
            'mission-advance': 'advance',
          }[action];
          check(['burn', 'release', 'visit', 'finish', 'coast', 'advance'].includes(op), '无效操作');
          const cmd = { ...b.command, op };
          check(
            action !== 'mission-execute' || ['visit', 'release', 'burn'].includes(op),
            '请使用对应推进指令',
          );
          check(
            Object.keys(cmd).every((k) =>
              ['op', 'id', 'at', 'dt', 'event', 'dv', 'periKm', 'reverse'].includes(k),
            ),
            '未知指令字段',
          );
          check(data.plans[i].length < 1024, '指令过多');
          s = K.run(q, s, cmd, key, i);
          data.plans[i].push(cmd);
        }
      }
      if (s.done) {
        if (sid && ses.explanation === 'required') check(b.explanation?.trim(), '请填写说明');
        const r = K.evaluate(q, s, refs[i]);
        data.results.push(r);
        data.finished = l2 ? !!sid && data.results.length >= ses.limit : i + 1 === q.count;
        record(l2 ? b.plan : data.plans[i], r);
      }
      data.v++;
      data.log.push({
        at: initial,
        scenario: data.i,
        version: data.v,
        op: action,
        command: b.command,
        requestId: b.requestId,
        elapsed: initial - (data.last ?? data.opened),
        t: s.t,
        dv: s.lastDv,
        used: s.used,
        event: s.event,
        reason: s.reason,
      });
      data.last = Date.now();
      data.state = s;
    }
    if (!closed) {
      if (!read) data.sim += Math.max(0, Date.now() - initial);
      run('INSERT OR REPLACE INTO mission_runs VALUES(?,?,?,?)', ...keys, json(data));
    }
    Object.assign(reply, {
      version: data.v,
      scenario: data.i,
      count: q.count,
      state: K.snapshot(q, s),
      finished: !!closed || data.finished,
      used: data.results.length,
    });
    if (!read && !preview)
      run('INSERT INTO mission_requests VALUES(?,?,?,?)', cid, b.requestId, json({ action, b }), json(reply));
    return reply;
  }
  function summary(s, e, summary) {
    let start = Infinity,
      end = 0,
      sim = 0,
      calls = 0;
    const intervals = [];
    for (const q of summary.questions) {
      const data = parse(
        get('SELECT data FROM mission_runs WHERE s=? AND c=? AND q=?', s.id, e.config, q.id)?.data || 'null',
      );
      if (data) {
        q.kernelVersion = content(q.id).version;
        const until =
          data.finished || (s.level === 'L2' && data.results.length)
            ? data.last
            : Date.parse(e.finished || new Date().toISOString());
        start = Math.min(start, data.opened);
        end = Math.max(end, until);
        sim += data.sim;
        calls += data.calls;
        q.seconds = (until - data.opened) / 1000;
        q.decisions = data.log.map(({ elapsed, at, t, version }) => ({ elapsed, at, t, version }));
        intervals.push([data.opened, 1], [until, -1]);
      }
    }
    const wall = Math.max(0, (e.finished ? Date.parse(e.finished) : end) - start) / 1000;
    const eff = start === Infinity ? 0 : 100 * Math.min(1, s.timeBase / Math.max(0.001, wall - sim / 1000));
    let peak = 0,
      cur = 0;
    for (const [, n] of intervals.sort((a, b) => a[0] - b[0])) peak = Math.max(peak, (cur += n));
    for (const question of summary.questions) {
      const a = question.attempts;
      const { q } = content(question.id);
      const best =
        q.level === 'L2'
          ? a.slice().sort((x, y) => K.grade(q, [y.result], eff).score - K.grade(q, [x.result], eff).score)[0]
          : null;
      question.grade = K.grade(q, best ? [best.result] : a.map((x) => x.result), eff);
      question.passed = question.grade.passed;
      question.bestId = best?.id ?? a.at(-1)?.id ?? null;
      question.remaining = q.level === 'L3' ? q.count - a.length : question.remaining;
    }
    const qs = summary.questions,
      n = qs.length;
    const avg = (k) => qs.reduce((v, x) => v + x.grade[k], 0) / n;
    Object.assign(summary, {
      level: s.level,
      wall,
      simulationSeconds: sim / 1000,
      peak,
      calls,
      efficiency: eff,
      score: avg('score'),
      finalRate: avg('completion'),
      quality: avg('quality'),
      robust: avg('robust'),
      margin: avg('margin'),
      passed: qs.filter((x) => x.passed).length,
      avgSeconds: wall / n,
    });
  }
  function freeze(sid, cid) {
    // Keep interrupted executions for replay without inventing successful completions.
    for (const row of all(
      `SELECT r.* FROM mission_runs r JOIN agent_entries e ON e.config=r.c AND e.session=r.s
 WHERE e.finished IS NOT NULL AND (? IS NULL OR r.s=?) AND (? IS NULL OR r.c=?) AND json_extract(r.data,'$.finished')=0`,
      sid,
      sid,
      cid,
      cid,
    )) {
      const d = parse(row.data),
        item = content(row.q);
      if (item.level === 'L3' && !d.state.done && d.plans[d.i].length) {
        const id = randomUUID(),
          request = 'closed-' + id;
        const result = K.evaluate(item.q, { ...d.state, reason: '交卷前未完成场景' }, item.refs[d.i]);
        const a = {
          id,
          requestId: request,
          questionId: row.q,
          kernelVersion: item.version,
          number: d.i + 1,
          at: new Date().toISOString(),
          status: 'complete',
          plan: d.plans[d.i],
          result: {
            ...result,
            constraints: [],
            actual: { endTime: d.state.t },
            resources: { totalFuelUsed: d.state.used },
          },
        };
        run(
          "INSERT INTO agent_attempts VALUES(?,?,?,?,?,'complete',?)",
          id,
          row.s,
          row.c,
          row.q,
          request,
          json(a),
        );
        d.results.push(result);
      }
      d.finished = true;
      d.last = d.last || d.opened;
      run('UPDATE mission_runs SET data=? WHERE s=? AND c=? AND q=?', json(d), row.s, row.c, row.q);
    }
  }
  return { handle, summary, freeze };
}
