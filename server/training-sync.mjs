// Mutable human-practice saves have independent versions. Never use them as ranked submissions.
const basic = new Set(
  'transfer plane geo constellation debris docking deorbit reentry lunar freeReturn landing planet moon l1 asteroid'.split(
    ' ',
  ),
);
const planning = new Set('transfer constellation lunar freeReturn meet tour'.split(' '));
const keyPattern = /^[a-zA-Z0-9:_-]{1,120}$/;

function validate(value) {
  if (!value)
    throw Object.assign(new Error('训练存档内容或版本无效'), { statusCode: 400, code: 'INVALID_SAVE' });
}

function checkLevel({ id, level }) {
  validate(
    level === 'L1'
      ? basic.has(id) || id === 'lesson'
      : level === 'L2' || level === 'L3'
        ? planning.has(id)
        : id === 'rover' && (level === 'practice' || level === 'remote'),
  );
}

function cleanEntry(data) {
  if (data === null) return null;
  validate(data && typeof data === 'object');
  checkLevel(data);
  const { title, id, level, difficulty, mode, kind, updatedAt, summary, score, snapshot, step } = data;
  validate(
    typeof title === 'string' &&
      title.length <= 150 &&
      Number.isSafeInteger(updatedAt) &&
      updatedAt > 0 &&
      updatedAt < 8640000000000000 &&
      ['easy', 'medium', 'hard'].includes(difficulty) &&
      ['guided', 'independent'].includes(mode) &&
      ['auto', 'manual', 'record'].includes(kind) &&
      snapshot &&
      typeof snapshot === 'object' &&
      !Array.isArray(snapshot),
  );
  return {
    title,
    id,
    level,
    difficulty,
    mode,
    kind,
    updatedAt,
    summary: typeof summary === 'string' ? summary.slice(0, 2000) : '',
    score: Number.isFinite(score) ? score : null,
    done: data.done === true,
    passed: data.passed === true,
    assisted: data.assisted === true,
    step: Number.isSafeInteger(step) ? step : 0,
    snapshot,
  };
}

export function trainingSync(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS practice_slots(
      owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      slot TEXT NOT NULL, revision INTEGER NOT NULL, mutation TEXT NOT NULL, payload TEXT,
      PRIMARY KEY(owner,slot)
    );
    CREATE TABLE IF NOT EXISTS practice_progress(
      owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id TEXT NOT NULL, level TEXT NOT NULL, status INTEGER NOT NULL, updatedAt INTEGER NOT NULL,
      PRIMARY KEY(owner,id,level)
    );
  `);
  const fetchSlot = db.prepare(
    'SELECT revision,mutation,payload FROM practice_slots WHERE owner=? AND slot=?',
  );
  const getProgress = db.prepare('SELECT id,level,status,updatedAt FROM practice_progress WHERE owner=?');
  const write = db.prepare(`INSERT INTO practice_slots VALUES(?,?,?,?,?)
    ON CONFLICT(owner,slot) DO UPDATE SET revision=excluded.revision,mutation=excluded.mutation,payload=excluded.payload`);
  const mark = db.prepare(`INSERT INTO practice_progress VALUES(?,?,?,?,?)
    ON CONFLICT(owner,id,level) DO UPDATE SET status=excluded.status, updatedAt=excluded.updatedAt
    WHERE excluded.status>status`);
  const unpack = (row) => ({
    rev: row?.revision || 0,
    mutation: row?.mutation,
    value: row?.payload ? JSON.parse(row.payload) : null,
  });
  return async function sync(req, res, url, user, readJson, send, error) {
    const route = url.pathname.slice('/api/training/'.length);
    const owner = user.id;
    const target = Number(url.searchParams.get('userId') ?? owner);
    if (target !== owner && (user.role !== 'instructor' || !['progress', 'history'].includes(route))) {
      return error(res, 403, 'FORBIDDEN', '无权读取该账户的训练数据');
    }
    if (req.method === 'GET') {
      if (route === 'progress') return send(res, 200, { progress: getProgress.all(target) });
      if (route === 'history') {
        const records = db
          .prepare(
            `SELECT json_remove(payload,'$.snapshot') AS brief FROM practice_slots
          WHERE owner=? AND json_extract(payload,'$.kind')='record'
          ORDER BY json_extract(payload,'$.updatedAt') DESC`,
          )
          .all(target)
          .map((r) => JSON.parse(r.brief));
        return send(res, 200, { records });
      }
      if (route === 'saves') {
        if (url.searchParams.has('key'))
          return send(res, 200, { owner, ...unpack(fetchSlot.get(owner, url.searchParams.get('key'))) });
        const slots = db
          .prepare(
            'SELECT slot AS key, revision AS rev, mutation, payload IS NULL AS deleted FROM practice_slots WHERE owner=?',
          )
          .all(owner);
        return send(res, 200, { owner, slots, progress: getProgress.all(owner) });
      }
    }
    if (req.method === 'POST' && route === 'saves') {
      const body = await readJson(req, 4 * 1024 * 1024);
      if (body.owner !== owner) return error(res, 409, 'ACCOUNT_CHANGED', '当前账号已切换，暂停同步');
      const { key, rev, mutation, progress = [] } = body;
      validate(Array.isArray(progress) && progress.length <= 29);
      for (const p of progress) {
        validate(p && [1, 2, 3].includes(p.status) && p.id !== 'lesson');
        checkLevel(p);
      }
      if (key !== undefined)
        validate(
          typeof key === 'string' &&
            keyPattern.test(key) &&
            Number.isSafeInteger(rev) &&
            rev >= 0 &&
            typeof mutation === 'string' &&
            keyPattern.test(mutation),
        );
      const value = key === undefined ? null : cleanEntry(body.value);
      db.exec('BEGIN IMMEDIATE');
      try {
        const current = key === undefined ? null : fetchSlot.get(owner, key);
        const duplicate = current?.mutation === mutation && current;
        if (key !== undefined && !duplicate && (current?.revision || 0) !== rev) {
          db.exec('ROLLBACK');
          return error(res, 409, 'VERSION_CONFLICT', '另一设备已修改该存档', unpack(current));
        }
        if (key !== undefined && !duplicate) {
          if (current?.payload && JSON.parse(current.payload).kind === 'record' && value !== null) {
            db.exec('ROLLBACK');
            return error(res, 409, 'FROZEN', '已结算记录不能改写');
          }
          write.run(owner, key, rev + 1, mutation, value === null ? null : JSON.stringify(value));
        }
        for (const p of progress) mark.run(owner, p.id, p.level, p.status, Date.now());
        db.exec('COMMIT');
        return send(res, 200, { owner, rev: duplicate ? current.revision : rev + 1, mutation });
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    }
    return error(res, 404, 'NOT_FOUND', '接口不存在');
  };
}
