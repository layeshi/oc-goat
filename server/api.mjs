import { trainingSync } from './training-sync.mjs';
import { createAgentService } from './agent-service.mjs';
import * as kernel from './agent-kernel.mjs';
import {
  SESSION_TTL_SEC,
  buildClearSessionCookie,
  buildSessionCookie,
  generateRandomPassword,
  generateSessionToken,
  getClientIp,
  hashPassword,
  hashSessionToken,
  parseCookies,
  validatePassword,
  validateUsername,
  verifyPassword,
} from './auth.mjs';
import {
  KERNEL_VERSION,
  countActiveInstructors,
  deleteUserSessions,
  getDbInfo,
  getSetting,
  pruneExpiredSessions,
  serializeRecordDetail,
  serializeRecordSummary,
  serializeUser,
  setSetting,
} from './db.mjs';

const MAX_BODY_BYTES = 512 * 1024;

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function sendError(res, statusCode, code, message, extra = {}) {
  sendJson(res, statusCode, {
    error: { code, message, ...extra },
  });
}

async function readJsonBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > limit) {
        settled = true;
        const err = new Error('请求体过大');
        err.statusCode = 413;
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('请求体必须是 JSON 对象');
          err.statusCode = 400;
          err.code = 'INVALID_JSON';
          reject(err);
          return;
        }
        resolve(parsed);
      } catch {
        const err = new Error('JSON 解析失败');
        err.statusCode = 400;
        err.code = 'INVALID_JSON';
        reject(err);
      }
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function sanitizeShortText(value, maxLen = 120) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeNoteText(value, maxLen = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function toFiniteNumberOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function csvEscapeCell(value, { protectFormula = true } = {}) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (protectFormula && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvNumericCell(value) {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  if (!Number.isFinite(num)) return '';
  return String(num);
}

function buildRecordFilterWhere(query, currentUser) {
  const clauses = [];
  const params = [];

  if (currentUser.role !== 'instructor') {
    clauses.push('r.user_id = ?');
    params.push(currentUser.id);
  } else {
    const userIdParam = toFiniteNumberOrNull(query.get('userId'));
    if (userIdParam && Number.isInteger(userIdParam) && userIdParam > 0) {
      clauses.push('r.user_id = ?');
      params.push(userIdParam);
    }
    const classGroup = query.get('classGroup');
    if (classGroup !== null && classGroup !== '') {
      if (classGroup === '__NONE__') {
        clauses.push(`COALESCE(u.class_group, '') = ''`);
      } else {
        clauses.push('u.class_group = ?');
        params.push(classGroup.trim());
      }
    }
  }

  const mode = query.get('mode');
  if (mode === 'lesson' || mode === 'practice') {
    clauses.push('r.mode = ?');
    params.push(mode);
  }

  const scenarioType = query.get('scenarioType');
  if (scenarioType && scenarioType.trim()) {
    clauses.push('r.scenario_type = ?');
    params.push(scenarioType.trim());
  }

  const difficulty = query.get('difficulty');
  if (difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard') {
    clauses.push('r.difficulty = ?');
    params.push(difficulty);
  }

  const passed = query.get('passed');
  if (passed === '1' || passed === '0') {
    clauses.push('r.passed = ?');
    params.push(Number(passed));
  }

  const experiment = query.get('experiment');
  if (experiment === '1' || experiment === '0') {
    clauses.push('r.is_experiment = ?');
    params.push(Number(experiment));
  }

  const dateFrom = query.get('dateFrom');
  if (dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(dateFrom.trim())) {
    clauses.push('r.created_at >= ?');
    params.push(`${dateFrom.trim()}T00:00:00.000Z`);
  }

  const dateTo = query.get('dateTo');
  if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(dateTo.trim())) {
    clauses.push('r.created_at <= ?');
    params.push(`${dateTo.trim()}T23:59:59.999Z`);
  }

  const q = query.get('q');
  if (q && q.trim()) {
    const like = `%${q.trim()}%`;
    clauses.push(
      `(u.username LIKE ? OR u.display_name LIKE ? OR u.student_no LIKE ? OR u.class_group LIKE ? OR r.seed LIKE ? OR r.scenario_name LIKE ? OR COALESCE(r.body_name, '') LIKE ? OR r.learner_note LIKE ? OR r.instructor_comment LIKE ?)`
    );
    for (let i = 0; i < 9; i++) params.push(like);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  return { whereSql, params };
}

function parseBulkUsersText(text) {
  if (typeof text !== 'string') return [];
  const rawLines = text.split(/\r?\n/);
  const rows = [];
  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNo = idx + 1;
    const trimmed = rawLines[idx].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const sep = trimmed.includes('\t') ? '\t' : trimmed.includes('，') && !trimmed.includes(',') ? '，' : ',';
    const cols = trimmed.split(sep).map((c) => c.trim());
    if (
      rows.length === 0 &&
      cols.length >= 2 &&
      /^(账号|用户名|username)$/i.test(cols[0])
    ) {
      continue;
    }
    rows.push({ lineNo, cols, raw: trimmed });
  }
  return rows;
}

/**
 * Build the /api/* request handler backed by SQLite and rate limiter.
 */
export function createApiHandler({ db, dbPath, rateLimiter }) {
  function createSessionForUser(userId, req) {
    pruneExpiredSessions(db);
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const nowMs = Date.now();
    const createdAt = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + SESSION_TTL_SEC * 1000).toISOString();
    const userAgent = sanitizeShortText(req.headers['user-agent'] || '', 240);
    const ip = getClientIp(req);
    db.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent, ip)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(tokenHash, userId, createdAt, expiresAt, userAgent, ip);
    return { token, cookie: buildSessionCookie(token, SESSION_TTL_SEC) };
  }

  function resolveSession(req) {
    const cookies = parseCookies(req);
    const token = cookies.perigee_sid;
    if (!token) return null;
    const tokenHash = hashSessionToken(token);
    const row = db
      .prepare(
        `SELECT s.token_hash, s.expires_at, u.*
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`
      )
      .get(tokenHash);
    if (!row) return null;
    if (row.expires_at <= new Date().toISOString() || row.status !== 'active') {
      db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
      return null;
    }
    return {
      tokenHash,
      user: serializeUser(row),
      userRow: row,
    };
  }

  function requireAuth(req, res, session, { allowDuringPasswordReset = false } = {}) {
    if (!session) {
      sendError(res, 401, 'UNAUTHORIZED', '请先登录');
      return false;
    }
    if (!allowDuringPasswordReset && session.user.mustChangePassword) {
      sendError(
        res,
        403,
        'PASSWORD_CHANGE_REQUIRED',
        '首次登录或密码已重置，请先修改密码'
      );
      return false;
    }
    return true;
  }

  function requireInstructor(req, res, session) {
    if (!requireAuth(req, res, session)) return false;
    if (session.user.role !== 'instructor') {
      sendError(res, 403, 'FORBIDDEN', '仅教员可执行该操作');
      return false;
    }
    return true;
  }

  const saves = trainingSync(db);
  const agents = createAgentService(db, kernel);
  async function handleApi(req, res, urlObj) {
    const method = (req.method || 'GET').toUpperCase();
    const pathname = urlObj.pathname;
    const session = resolveSession(req);

    try {
      if (pathname.startsWith('/api/agent/') || pathname.startsWith('/api/admin/agents/')) {
        return await agents(req, res, urlObj, session, readJsonBody, sendJson);
      }
      if (pathname.startsWith('/api/training/')) {
        if (!requireAuth(req, res, session)) return;
        return await saves(req,res,urlObj,session.user,readJsonBody,sendJson,sendError);
      }
      // 1. Health
      if (method === 'GET' && pathname === '/api/health') {
        const out = { ok: true, kernelVersion: KERNEL_VERSION };
        if (session?.user?.role === 'instructor') {
          out.dbInfo = getDbInfo(db, dbPath);
        }
        return sendJson(res, 200, out);
      }

      // 2. Auth Me
      if (method === 'GET' && pathname === '/api/auth/me') {
        const allowSelfRegister = getSetting(db, 'allow_self_register', 'true') === 'true';
        const out = {
          authenticated: Boolean(session),
          user: session ? session.user : null,
          allowSelfRegister,
          kernelVersion: KERNEL_VERSION,
        };
        if (session?.user?.role === 'instructor') {
          out.dbInfo = getDbInfo(db, dbPath);
        }
        return sendJson(res, 200, out);
      }

      // 3. Login
      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const ip = getClientIp(req);

        if (!username || !password) {
          return sendError(res, 400, 'BAD_REQUEST', '请输入账号与密码');
        }

        const check = rateLimiter.check(ip, username);
        if (!check.allowed) {
          return sendError(
            res,
            429,
            'RATE_LIMITED',
            `登录失败次数过多，请 ${check.retryAfterSec} 秒后再试`,
            { retryAfterSec: check.retryAfterSec }
          );
        }

        const userRow = db
          .prepare(`SELECT * FROM users WHERE username = ? COLLATE NOCASE`)
          .get(username);

        if (!userRow || !verifyPassword(password, userRow.password_hash)) {
          rateLimiter.recordFailure(ip, username);
          return sendError(res, 401, 'INVALID_CREDENTIALS', '账号或密码错误');
        }

        if (userRow.status !== 'active') {
          return sendError(res, 403, 'ACCOUNT_DISABLED', '账号已被停用，请联系教员');
        }

        rateLimiter.recordSuccess(ip, username);
        const now = new Date().toISOString();
        db.prepare(`UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?`).run(
          now,
          now,
          userRow.id
        );
        const freshRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userRow.id);
        const { cookie } = createSessionForUser(userRow.id, req);
        return sendJson(
          res,
          200,
          { user: serializeUser(freshRow) },
          { 'Set-Cookie': cookie }
        );
      }

      // 4. Self Register (Learner)
      if (method === 'POST' && pathname === '/api/auth/register') {
        const allowSelfRegister = getSetting(db, 'allow_self_register', 'true') === 'true';
        if (!allowSelfRegister) {
          return sendError(res, 403, 'REGISTRATION_CLOSED', '当前已关闭学员自助注册，请联系教员开通账号');
        }

        const body = await readJsonBody(req);
        const uCheck = validateUsername(body.username);
        if (!uCheck.ok) return sendError(res, 400, 'BAD_REQUEST', uCheck.error);
        const pCheck = validatePassword(body.password);
        if (!pCheck.ok) return sendError(res, 400, 'BAD_REQUEST', pCheck.error);

        const displayName = sanitizeShortText(body.displayName, 40);
        if (!displayName) {
          return sendError(res, 400, 'BAD_REQUEST', '请输入姓名');
        }
        const classGroup = sanitizeShortText(body.classGroup || '', 40);
        const studentNo = sanitizeShortText(body.studentNo || '', 40);

        const existing = db
          .prepare(`SELECT id FROM users WHERE username = ? COLLATE NOCASE`)
          .get(uCheck.value);
        if (existing) {
          return sendError(res, 409, 'USERNAME_EXISTS', '该登录账号已被使用');
        }

        const now = new Date().toISOString();
        const pwHash = hashPassword(pCheck.value);
        const info = db
          .prepare(
            `INSERT INTO users (
              username, password_hash, display_name, role, class_group, student_no,
              note, status, must_change_password, created_at, updated_at, last_login_at
            ) VALUES (?, ?, ?, 'learner', ?, ?, '', 'active', 0, ?, ?, ?)`
          )
          .run(uCheck.value, pwHash, displayName, classGroup, studentNo, now, now, now);

        const newRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(info.lastInsertRowid);
        const { cookie } = createSessionForUser(newRow.id, req);
        return sendJson(
          res,
          201,
          { user: serializeUser(newRow) },
          { 'Set-Cookie': cookie }
        );
      }

      // 5. Logout
      if (method === 'POST' && pathname === '/api/auth/logout') {
        if (session) {
          db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(session.tokenHash);
        }
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': buildClearSessionCookie() }
        );
      }

      // 6. Change Password (allowed during mustChangePassword)
      if (method === 'POST' && pathname === '/api/auth/change-password') {
        if (!requireAuth(req, res, session, { allowDuringPasswordReset: true })) return;
        const body = await readJsonBody(req);
        const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
        const newPasswordCheck = validatePassword(body.newPassword);
        if (!currentPassword) {
          return sendError(res, 400, 'BAD_REQUEST', '请输入当前密码');
        }
        if (!newPasswordCheck.ok) {
          return sendError(res, 400, 'BAD_REQUEST', newPasswordCheck.error);
        }
        if (!verifyPassword(currentPassword, session.userRow.password_hash)) {
          return sendError(res, 400, 'INVALID_PASSWORD', '当前密码不正确');
        }
        if (currentPassword === newPasswordCheck.value) {
          return sendError(res, 400, 'SAME_PASSWORD', '新密码不能与当前密码相同');
        }

        const now = new Date().toISOString();
        const newHash = hashPassword(newPasswordCheck.value);
        db.prepare(
          `UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?`
        ).run(newHash, now, session.user.id);
        deleteUserSessions(db, session.user.id);
        const { cookie } = createSessionForUser(session.user.id, req);
        const freshRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(session.user.id);
        return sendJson(
          res,
          200,
          { ok: true, user: serializeUser(freshRow) },
          { 'Set-Cookie': cookie }
        );
      }

      // 7. Profile Self-Edit (only displayName, studentNo, note)
      if (method === 'PATCH' && pathname === '/api/profile') {
        if (!requireAuth(req, res, session)) return;
        const body = await readJsonBody(req);
        const displayName =
          body.displayName !== undefined
            ? sanitizeShortText(body.displayName, 40)
            : session.user.displayName;
        if (!displayName) {
          return sendError(res, 400, 'BAD_REQUEST', '姓名不能为空');
        }
        const studentNo =
          body.studentNo !== undefined
            ? sanitizeShortText(body.studentNo, 40)
            : session.user.studentNo;
        const note =
          body.note !== undefined ? sanitizeNoteText(body.note, 500) : session.user.note;

        const now = new Date().toISOString();
        db.prepare(
          `UPDATE users SET display_name = ?, student_no = ?, note = ?, updated_at = ? WHERE id = ?`
        ).run(displayName, studentNo, note, now, session.user.id);
        const freshRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(session.user.id);
        return sendJson(res, 200, { user: serializeUser(freshRow) });
      }

      // 8. Create Training Record
      if (method === 'POST' && pathname === '/api/records') {
        if (!requireAuth(req, res, session)) return;
        const body = await readJsonBody(req);

        if (body.ownerId != null && body.ownerId !== session.user.id)
          return sendError(res,409,'ACCOUNT_CHANGED','账号已切换，请回原账号继续保存');
        const clientId=body.clientId;
        if (clientId != null && (typeof clientId!=='string' || !/^[a-zA-Z0-9:_-]{1,120}$/.test(clientId)))
          return sendError(res,400,'BAD_REQUEST','保存编号无效');
        if (clientId) {
          const previous=db.prepare('SELECT * FROM training_records WHERE user_id=? AND client_id=?').get(session.user.id,clientId);
          if(previous) return sendJson(res,200,{record:serializeRecordDetail(previous)});
        }
        const mode = body.mode;
        if (mode !== 'lesson' && mode !== 'practice') {
          return sendError(res, 400, 'BAD_REQUEST', '训练模式无效');
        }
        const scenarioType = sanitizeShortText(body.scenarioType, 40);
        const scenarioName = sanitizeShortText(body.scenarioName || scenarioType, 80);
        if (!scenarioType) {
          return sendError(res, 400, 'BAD_REQUEST', '缺少训练科目类型');
        }
        const difficulty = body.difficulty;
        if (difficulty !== 'easy' && difficulty !== 'medium' && difficulty !== 'hard') {
          return sendError(res, 400, 'BAD_REQUEST', '训练难度无效');
        }
        const seed = sanitizeShortText(body.seed, 64);
        if (!seed) {
          return sendError(res, 400, 'BAD_REQUEST', '缺少任务题号');
        }
        const controlMode = body.controlMode;
        if (controlMode !== 'basic' && controlMode !== 'pro') {
          return sendError(res, 400, 'BAD_REQUEST', '控制模式无效');
        }
        if (!Array.isArray(body.burns)) {
          return sendError(res, 400, 'BAD_REQUEST', '机动方案参数无效');
        }
        if (!body.resultSnapshot || typeof body.resultSnapshot !== 'object' || Array.isArray(body.resultSnapshot)) {
          return sendError(res, 400, 'BAD_REQUEST', '判分结果快照无效');
        }

        const lessonStage =
          mode === 'lesson' ? toFiniteNumberOrNull(body.lessonStage) ?? 1 : null;
        const bodyId = body.bodyId ? sanitizeShortText(String(body.bodyId), 40) : null;
        const bodyName = body.bodyName ? sanitizeShortText(String(body.bodyName), 40) : null;
        const holdAtGates = body.holdAtGates ? 1 : 0;
        const passed = body.passed ? 1 : 0;
        const isExperiment = body.isExperiment ? 1 : 0;
        const score = isExperiment ? null : toFiniteNumberOrNull(body.score);
        const grade = isExperiment ? null : sanitizeShortText(body.grade || '', 16) || null;
        const totalFuelUsed = toFiniteNumberOrNull(body.totalFuelUsed);
        const fuelBudget = toFiniteNumberOrNull(body.fuelBudget);
        const totalDvMs = toFiniteNumberOrNull(body.totalDvMs);
        const simEndTime = toFiniteNumberOrNull(body.simEndTime);
        const planningDurationSec = Math.max(
          0,
          Math.min(86400, Math.round(toFiniteNumberOrNull(body.planningDurationSec) ?? 0))
        );
        const usedReferenceAnswer = body.usedReferenceAnswer ? 1 : 0;
        const usedPrincipleGuide = body.usedPrincipleGuide ? 1 : 0;
        const diagnosisTitle = sanitizeShortText(body.diagnosisTitle || '', 160);
        const diagnosisSummary = sanitizeNoteText(body.diagnosisSummary || '', 1200);
        const learnerNote = sanitizeNoteText(body.learnerNote || '', 2000);
        const kernelVersion = sanitizeShortText(body.kernelVersion || KERNEL_VERSION, 32) || KERNEL_VERSION;

        const burnsJson = JSON.stringify(body.burns);
        const snapshotJson = JSON.stringify(body.resultSnapshot);
        const now = new Date().toISOString();

        const info = db
          .prepare(
            `INSERT INTO training_records (
              user_id, mode, lesson_stage, scenario_type, scenario_name, body_id, body_name,
              difficulty, seed, control_mode, hold_at_gates, burns_json, passed, score, grade,
              total_fuel_used, fuel_budget, total_dv_ms, sim_end_time, planning_duration_sec,
              used_reference_answer, used_principle_guide, is_experiment,
              diagnosis_title, diagnosis_summary, result_snapshot_json, kernel_version,
              learner_note, created_at, client_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            session.user.id,
            mode,
            lessonStage,
            scenarioType,
            scenarioName,
            bodyId,
            bodyName,
            difficulty,
            seed,
            controlMode,
            holdAtGates,
            burnsJson,
            passed,
            score,
            grade,
            totalFuelUsed,
            fuelBudget,
            totalDvMs,
            simEndTime,
            planningDurationSec,
            usedReferenceAnswer,
            usedPrincipleGuide,
            isExperiment,
            diagnosisTitle,
            diagnosisSummary,
            snapshotJson,
            kernelVersion,
            learnerNote,
            now,
            clientId ?? null
          );

        db.prepare(`UPDATE users SET last_training_at = ?, updated_at = ? WHERE id = ?`).run(
          now,
          now,
          session.user.id
        );

        const row = db
          .prepare(
            `SELECT r.*, u.username, u.display_name, u.class_group, u.student_no,
                    cu.display_name AS instructor_comment_by_name
             FROM training_records r
             JOIN users u ON u.id = r.user_id
             LEFT JOIN users cu ON cu.id = r.instructor_comment_by
             WHERE r.id = ?`
          )
          .get(info.lastInsertRowid);

        return sendJson(res, 201, { record: serializeRecordDetail(row) });
      }

      // 9. Export CSV (MUST match before /api/records/:id)
      if (method === 'GET' && pathname === '/api/records/export.csv') {
        if (!requireAuth(req, res, session)) return;
        const { whereSql, params } = buildRecordFilterWhere(urlObj.searchParams, session.user);
        const rows = db
          .prepare(
            `SELECT r.*, u.username, u.display_name, u.class_group, u.student_no
             FROM training_records r
             JOIN users u ON u.id = r.user_id
             ${whereSql}
             ORDER BY r.created_at DESC, r.id DESC
             LIMIT 10000`
          )
          .all(...params);

        const header = [
          '记录ID',
          '训练时间',
          '账号',
          '姓名',
          '班级',
          '学号',
          '模式',
          '阶段',
          '科目',
          '天体',
          '难度',
          '题号',
          '控制方式',
          '达标',
          '得分',
          '评级',
          '推进剂消耗(kg)',
          '预算(kg)',
          '总Δv(m/s)',
          '规划耗时(秒)',
          '参考答案',
          '原理引导',
          '实验模式',
          '诊断主根因',
          '学员笔记',
          '教员评语',
        ];

        const diffMap = { easy: '入门', medium: '标准', hard: '挑战' };
        const ctrlMap = { basic: '入门控制', pro: '进阶控制' };

        const lines = [header.map((c) => csvEscapeCell(c, { protectFormula: false })).join(',')];
        for (const r of rows) {
          const line = [
            csvNumericCell(r.id),
            csvEscapeCell(r.created_at, { protectFormula: false }),
            csvEscapeCell(r.username),
            csvEscapeCell(r.display_name),
            csvEscapeCell(r.class_group || ''),
            csvEscapeCell(r.student_no || ''),
            csvEscapeCell(r.mode === 'lesson' ? '引导课程' : '自由实训', { protectFormula: false }),
            csvEscapeCell(r.mode === 'lesson' ? `第${r.lesson_stage || 1}步` : '', { protectFormula: false }),
            csvEscapeCell(r.scenario_name),
            csvEscapeCell(r.body_name || ''),
            csvEscapeCell(diffMap[r.difficulty] || r.difficulty, { protectFormula: false }),
            csvEscapeCell(r.seed),
            csvEscapeCell(ctrlMap[r.control_mode] || r.control_mode, { protectFormula: false }),
            csvEscapeCell(r.is_experiment ? '实验模式' : r.passed ? '达标' : '未达标', { protectFormula: false }),
            csvNumericCell(r.is_experiment ? '' : r.score),
            csvEscapeCell(r.is_experiment ? '' : r.grade || '', { protectFormula: false }),
            csvNumericCell(r.total_fuel_used !== null && r.total_fuel_used !== undefined ? Number(r.total_fuel_used).toFixed(2) : ''),
            csvNumericCell(r.fuel_budget !== null && r.fuel_budget !== undefined ? Number(r.fuel_budget).toFixed(2) : ''),
            csvNumericCell(r.total_dv_ms !== null && r.total_dv_ms !== undefined ? Number(r.total_dv_ms).toFixed(2) : ''),
            csvNumericCell(r.planning_duration_sec ?? 0),
            csvEscapeCell(r.used_reference_answer ? '是' : '否', { protectFormula: false }),
            csvEscapeCell(r.used_principle_guide ? '是' : '否', { protectFormula: false }),
            csvEscapeCell(r.is_experiment ? '是' : '否', { protectFormula: false }),
            csvEscapeCell(r.diagnosis_title || ''),
            csvEscapeCell(r.learner_note || ''),
            csvEscapeCell(r.instructor_comment || ''),
          ];
          lines.push(line.join(','));
        }

        const csvBody = '\uFEFF' + lines.join('\r\n') + '\r\n';
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="perigee-training-records.csv"',
          'Cache-Control': 'no-store',
        });
        res.end(csvBody);
        return;
      }

      // 10. List Training Records
      if (method === 'GET' && pathname === '/api/records') {
        if (!requireAuth(req, res, session)) return;
        const page = Math.max(1, Math.floor(toFiniteNumberOrNull(urlObj.searchParams.get('page')) ?? 1));
        const rawSize = Math.floor(toFiniteNumberOrNull(urlObj.searchParams.get('pageSize')) ?? 20);
        const pageSize = Math.max(1, Math.min(100, rawSize));
        const offset = (page - 1) * pageSize;

        const { whereSql, params } = buildRecordFilterWhere(urlObj.searchParams, session.user);
        const totalRow = db
          .prepare(
            `SELECT COUNT(*) AS c
             FROM training_records r
             JOIN users u ON u.id = r.user_id
             ${whereSql}`
          )
          .get(...params);

        const rows = db
          .prepare(
            `SELECT r.*, u.username, u.display_name, u.class_group, u.student_no,
                    cu.display_name AS instructor_comment_by_name
             FROM training_records r
             JOIN users u ON u.id = r.user_id
             LEFT JOIN users cu ON cu.id = r.instructor_comment_by
             ${whereSql}
             ORDER BY r.created_at DESC, r.id DESC
             LIMIT ? OFFSET ?`
          )
          .all(...params, pageSize, offset);

        return sendJson(res, 200, {
          items: rows.map(serializeRecordSummary),
          total: totalRow?.c ?? 0,
          page,
          pageSize,
        });
      }

      // 11. Stats Summary
      if (method === 'GET' && pathname === '/api/stats/summary') {
        if (!requireAuth(req, res, session)) return;
        const clauses = [];
        const params = [];
        let targetUserId = null;

        if (session.user.role !== 'instructor') {
          targetUserId = session.user.id;
          clauses.push('r.user_id = ?');
          params.push(targetUserId);
        } else {
          const uid = toFiniteNumberOrNull(urlObj.searchParams.get('userId'));
          if (uid && Number.isInteger(uid) && uid > 0) {
            targetUserId = uid;
            clauses.push('r.user_id = ?');
            params.push(uid);
          }
          const classGroup = urlObj.searchParams.get('classGroup');
          if (classGroup !== null && classGroup !== '') {
            if (classGroup === '__NONE__') {
              clauses.push(`COALESCE(u.class_group, '') = ''`);
            } else {
              clauses.push('u.class_group = ?');
              params.push(classGroup.trim());
            }
          }
        }

        const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
        const agg = db
          .prepare(
            `SELECT
               COUNT(*) AS totalAttempts,
               COALESCE(SUM(CASE WHEN r.is_experiment = 0 THEN 1 ELSE 0 END), 0) AS scoredAttempts,
               COALESCE(SUM(CASE WHEN r.is_experiment = 1 THEN 1 ELSE 0 END), 0) AS experimentAttempts,
               COALESCE(SUM(CASE WHEN r.is_experiment = 0 AND r.passed = 1 THEN 1 ELSE 0 END), 0) AS passedAttempts,
               AVG(CASE WHEN r.is_experiment = 0 AND r.score IS NOT NULL THEN r.score ELSE NULL END) AS avgScore,
               COUNT(DISTINCT r.scenario_type) AS distinctMissions,
               COALESCE(SUM(r.planning_duration_sec), 0) AS totalPlanningSec,
               MAX(r.created_at) AS lastTrainingAt
             FROM training_records r
             JOIN users u ON u.id = r.user_id
             ${whereSql}`
          )
          .get(...params);

        const byScenarioRows = db
          .prepare(
            `SELECT
               r.scenario_type AS scenarioType,
               MAX(r.scenario_name) AS scenarioName,
               COUNT(*) AS attempts,
               COALESCE(SUM(CASE WHEN r.is_experiment = 0 THEN 1 ELSE 0 END), 0) AS scoredAttempts,
               COALESCE(SUM(CASE WHEN r.is_experiment = 0 AND r.passed = 1 THEN 1 ELSE 0 END), 0) AS passed,
               MAX(CASE WHEN r.is_experiment = 0 THEN r.score ELSE NULL END) AS bestScore,
               MAX(r.created_at) AS lastAt
             FROM training_records r
             JOIN users u ON u.id = r.user_id
             ${whereSql}
             GROUP BY r.scenario_type
             ORDER BY attempts DESC, lastAt DESC`
          )
          .all(...params);

        const scoredAttempts = agg?.scoredAttempts ?? 0;
        const passedAttempts = agg?.passedAttempts ?? 0;
        const summary = {
          totalAttempts: agg?.totalAttempts ?? 0,
          scoredAttempts,
          experimentAttempts: agg?.experimentAttempts ?? 0,
          passedAttempts,
          passRate: scoredAttempts > 0 ? Math.round((passedAttempts / scoredAttempts) * 1000) / 10 : null,
          avgScore: agg?.avgScore !== null && agg?.avgScore !== undefined ? Math.round(agg.avgScore * 10) / 10 : null,
          distinctMissions: agg?.distinctMissions ?? 0,
          totalPlanningSec: agg?.totalPlanningSec ?? 0,
          lastTrainingAt: agg?.lastTrainingAt || null,
          byScenario: byScenarioRows.map((s) => ({
            scenarioType: s.scenarioType,
            scenarioName: s.scenarioName,
            attempts: s.attempts,
            scoredAttempts: s.scoredAttempts,
            passed: s.passed,
            passRate: s.scoredAttempts > 0 ? Math.round((s.passed / s.scoredAttempts) * 1000) / 10 : null,
            bestScore: s.bestScore !== null && s.bestScore !== undefined ? Math.round(s.bestScore * 10) / 10 : null,
            lastAt: s.lastAt,
          })),
        };

        if (session.user.role === 'instructor' && !targetUserId) {
          const uAgg = db
            .prepare(
              `SELECT
                 COUNT(*) AS totalUsers,
                 COALESCE(SUM(CASE WHEN role = 'learner' THEN 1 ELSE 0 END), 0) AS learners,
                 COALESCE(SUM(CASE WHEN role = 'learner' AND status = 'active' THEN 1 ELSE 0 END), 0) AS activeLearners,
                 COALESCE(SUM(CASE WHEN role = 'instructor' THEN 1 ELSE 0 END), 0) AS instructors
               FROM users`
            )
            .get();
          const classes = db
            .prepare(
              `SELECT DISTINCT class_group AS classGroup FROM users WHERE class_group != '' ORDER BY class_group ASC`
            )
            .all()
            .map((r) => r.classGroup);
          summary.userStats = {
            totalUsers: uAgg?.totalUsers ?? 0,
            learners: uAgg?.learners ?? 0,
            activeLearners: uAgg?.activeLearners ?? 0,
            instructors: uAgg?.instructors ?? 0,
          };
          summary.classGroups = classes;
        }

        return sendJson(res, 200, summary);
      }

      // 12. Record Detail / Update Note / Delete Record
      const recordMatch = pathname.match(/^\/api\/records\/(\d+)$/);
      if (recordMatch) {
        const recordId = Number(recordMatch[1]);
        if (method === 'GET') {
          if (!requireAuth(req, res, session)) return;
          const row = db
            .prepare(
              `SELECT r.*, u.username, u.display_name, u.class_group, u.student_no,
                      cu.display_name AS instructor_comment_by_name
               FROM training_records r
               JOIN users u ON u.id = r.user_id
               LEFT JOIN users cu ON cu.id = r.instructor_comment_by
               WHERE r.id = ?`
            )
            .get(recordId);
          if (!row) {
            return sendError(res, 404, 'NOT_FOUND', '未找到该训练记录');
          }
          if (session.user.role !== 'instructor' && row.user_id !== session.user.id) {
            return sendError(res, 403, 'FORBIDDEN', '无权查看该训练记录');
          }
          return sendJson(res, 200, { record: serializeRecordDetail(row) });
        }

        if (method === 'PATCH') {
          if (!requireAuth(req, res, session)) return;
          const row = db.prepare(`SELECT * FROM training_records WHERE id = ?`).get(recordId);
          if (!row) {
            return sendError(res, 404, 'NOT_FOUND', '未找到该训练记录');
          }
          const isOwner = row.user_id === session.user.id;
          const isInstructor = session.user.role === 'instructor';
          if (!isOwner && !isInstructor) {
            return sendError(res, 403, 'FORBIDDEN', '无权修改该训练记录');
          }

          const body = await readJsonBody(req);
          const hasLearnerNote = Object.prototype.hasOwnProperty.call(body, 'learnerNote');
          const hasInstructorComment = Object.prototype.hasOwnProperty.call(body, 'instructorComment');

          if (!isInstructor && hasInstructorComment) {
            return sendError(res, 403, 'FORBIDDEN', '仅教员可撰写或修改教员评语');
          }
          if (!isOwner && hasLearnerNote) {
            return sendError(res, 403, 'FORBIDDEN', '仅记录所属人可编辑学员笔记');
          }

          if (hasLearnerNote && isOwner) {
            const learnerNote = sanitizeNoteText(body.learnerNote || '', 2000);
            db.prepare(`UPDATE training_records SET learner_note = ? WHERE id = ?`).run(
              learnerNote,
              recordId
            );
          }

          if (hasInstructorComment && isInstructor) {
            const comment = sanitizeNoteText(body.instructorComment || '', 2000);
            const now = new Date().toISOString();
            db.prepare(
              `UPDATE training_records
               SET instructor_comment = ?,
                   instructor_comment_by = ?,
                   instructor_comment_at = ?
               WHERE id = ?`
            ).run(comment, comment ? session.user.id : null, comment ? now : null, recordId);
          }

          const freshRow = db
            .prepare(
              `SELECT r.*, u.username, u.display_name, u.class_group, u.student_no,
                      cu.display_name AS instructor_comment_by_name
               FROM training_records r
               JOIN users u ON u.id = r.user_id
               LEFT JOIN users cu ON cu.id = r.instructor_comment_by
               WHERE r.id = ?`
            )
            .get(recordId);
          return sendJson(res, 200, { record: serializeRecordDetail(freshRow) });
        }

        if (method === 'DELETE') {
          if (!requireInstructor(req, res, session)) return;
          const row = db.prepare(`SELECT id FROM training_records WHERE id = ?`).get(recordId);
          if (!row) {
            return sendError(res, 404, 'NOT_FOUND', '未找到该训练记录');
          }
          db.prepare(`DELETE FROM training_records WHERE id = ?`).run(recordId);
          return sendJson(res, 200, { ok: true });
        }
      }

      // 13. Instructor Settings
      if (pathname === '/api/admin/settings') {
        if (!requireInstructor(req, res, session)) return;
        if (method === 'GET') {
          return sendJson(res, 200, {
            allowSelfRegister: getSetting(db, 'allow_self_register', 'true') === 'true',
          });
        }
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          if (typeof body.allowSelfRegister !== 'boolean') {
            return sendError(res, 400, 'BAD_REQUEST', 'allowSelfRegister 必须为布尔值');
          }
          setSetting(db, 'allow_self_register', body.allowSelfRegister ? 'true' : 'false');
          return sendJson(res, 200, { allowSelfRegister: body.allowSelfRegister });
        }
      }

      // 14. Instructor User List & Create
      if (pathname === '/api/admin/users') {
        if (!requireInstructor(req, res, session)) return;

        if (method === 'GET') {
          const clauses = [];
          const params = [];
          const q = urlObj.searchParams.get('q');
          if (q && q.trim()) {
            const like = `%${q.trim()}%`;
            clauses.push(`(u.username LIKE ? OR u.display_name LIKE ? OR u.student_no LIKE ? OR u.class_group LIKE ?)`);
            params.push(like, like, like, like);
          }
          const classGroup = urlObj.searchParams.get('classGroup');
          if (classGroup !== null && classGroup !== '') {
            if (classGroup === '__NONE__') clauses.push(`COALESCE(u.class_group, '') = ''`);
            else {
              clauses.push(`u.class_group = ?`);
              params.push(classGroup.trim());
            }
          }
          const role = urlObj.searchParams.get('role');
          if (role === 'learner' || role === 'instructor') {
            clauses.push(`u.role = ?`);
            params.push(role);
          }
          const status = urlObj.searchParams.get('status');
          if (status === 'active' || status === 'disabled') {
            clauses.push(`u.status = ?`);
            params.push(status);
          }

          const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
          const rows = db
            .prepare(
              `SELECT u.*,
                      COUNT(r.id) AS record_count,
                      COALESCE(SUM(CASE WHEN r.is_experiment = 0 THEN 1 ELSE 0 END), 0) AS scored_count,
                      COALESCE(SUM(CASE WHEN r.is_experiment = 0 AND r.passed = 1 THEN 1 ELSE 0 END), 0) AS pass_count
               FROM users u
               LEFT JOIN training_records r ON r.user_id = u.id
               ${whereSql}
               GROUP BY u.id
               ORDER BY CASE u.role WHEN 'instructor' THEN 0 ELSE 1 END, u.created_at DESC, u.id DESC`
            )
            .all(...params);

          const classGroups = db
            .prepare(`SELECT DISTINCT class_group FROM users WHERE class_group != '' ORDER BY class_group ASC`)
            .all()
            .map((r) => r.class_group);

          return sendJson(res, 200, {
            items: rows.map((row) => ({
              ...serializeUser(row),
              recordCount: row.record_count ?? 0,
              scoredCount: row.scored_count ?? 0,
              passCount: row.pass_count ?? 0,
              passRate:
                (row.scored_count ?? 0) > 0
                  ? Math.round(((row.pass_count ?? 0) / row.scored_count) * 1000) / 10
                  : null,
            })),
            classGroups,
            dbInfo: getDbInfo(db, dbPath),
          });
        }

        if (method === 'POST') {
          const body = await readJsonBody(req);
          const uCheck = validateUsername(body.username);
          if (!uCheck.ok) return sendError(res, 400, 'BAD_REQUEST', uCheck.error);
          const pCheck = validatePassword(body.password);
          if (!pCheck.ok) return sendError(res, 400, 'BAD_REQUEST', pCheck.error);
          const displayName = sanitizeShortText(body.displayName, 40);
          if (!displayName) return sendError(res, 400, 'BAD_REQUEST', '请输入姓名');

          const role = body.role === 'instructor' ? 'instructor' : 'learner';
          const classGroup = sanitizeShortText(body.classGroup || '', 40);
          const studentNo = sanitizeShortText(body.studentNo || '', 40);
          const note = sanitizeNoteText(body.note || '', 500);
          const mustChange = body.mustChangePassword === false ? 0 : 1;

          const existing = db
            .prepare(`SELECT id FROM users WHERE username = ? COLLATE NOCASE`)
            .get(uCheck.value);
          if (existing) {
            return sendError(res, 409, 'USERNAME_EXISTS', '该登录账号已存在');
          }

          const now = new Date().toISOString();
          const info = db
            .prepare(
              `INSERT INTO users (
                username, password_hash, display_name, role, class_group, student_no,
                note, status, must_change_password, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
            )
            .run(
              uCheck.value,
              hashPassword(pCheck.value),
              displayName,
              role,
              classGroup,
              studentNo,
              note,
              mustChange,
              now,
              now
            );

          const row = db.prepare(`SELECT * FROM users WHERE id = ?`).get(info.lastInsertRowid);
          return sendJson(res, 201, { user: serializeUser(row) });
        }
      }

      // 15. Bulk Create Learners
      if (method === 'POST' && pathname === '/api/admin/users/bulk') {
        if (!requireInstructor(req, res, session)) return;
        const body = await readJsonBody(req);
        if (typeof body.text !== 'string' || !body.text.trim()) {
          return sendError(res, 400, 'BAD_REQUEST', '请粘贴需要批量创建的学员名单');
        }
        const parsed = parseBulkUsersText(body.text);
        if (parsed.length === 0) {
          return sendError(res, 400, 'BAD_REQUEST', '未解析到有效学员数据行');
        }
        if (parsed.length > 200) {
          return sendError(res, 400, 'BAD_REQUEST', '单次最多批量创建 200 名学员');
        }

        const results = [];
        let createdCount = 0;
        let failedCount = 0;

        const checkDup = db.prepare(`SELECT id FROM users WHERE username = ? COLLATE NOCASE`);
        const insertStmt = db.prepare(
          `INSERT INTO users (
            username, password_hash, display_name, role, class_group, student_no,
            note, status, must_change_password, created_at, updated_at
          ) VALUES (?, ?, ?, 'learner', ?, ?, '', 'active', 1, ?, ?)`
        );

        for (const item of parsed) {
          const [rawUsername = '', rawName = '', rawClass = '', rawStuNo = '', rawPass = ''] = item.cols;
          const uCheck = validateUsername(rawUsername);
          const displayName = sanitizeShortText(rawName, 40);
          const pCheck = validatePassword(rawPass);

          if (!uCheck.ok) {
            failedCount += 1;
            results.push({ line: item.lineNo, username: rawUsername, displayName, ok: false, error: uCheck.error });
            continue;
          }
          if (!displayName) {
            failedCount += 1;
            results.push({ line: item.lineNo, username: uCheck.value, displayName: '', ok: false, error: '姓名为空' });
            continue;
          }
          if (!pCheck.ok) {
            failedCount += 1;
            results.push({ line: item.lineNo, username: uCheck.value, displayName, ok: false, error: pCheck.error });
            continue;
          }
          if (checkDup.get(uCheck.value)) {
            failedCount += 1;
            results.push({ line: item.lineNo, username: uCheck.value, displayName, ok: false, error: '账号已存在' });
            continue;
          }

          const now = new Date().toISOString();
          insertStmt.run(
            uCheck.value,
            hashPassword(pCheck.value),
            displayName,
            sanitizeShortText(rawClass, 40),
            sanitizeShortText(rawStuNo, 40),
            now,
            now
          );
          createdCount += 1;
          results.push({ line: item.lineNo, username: uCheck.value, displayName, ok: true });
        }

        return sendJson(res, 200, { createdCount, failedCount, results });
      }

      // 16. Reset User Password
      const resetMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/reset-password$/);
      if (method === 'POST' && resetMatch) {
        if (!requireInstructor(req, res, session)) return;
        const targetId = Number(resetMatch[1]);
        const target = db.prepare(`SELECT * FROM users WHERE id = ?`).get(targetId);
        if (!target) {
          return sendError(res, 404, 'NOT_FOUND', '未找到该账号');
        }

        const body = await readJsonBody(req);
        let tempPassword;
        if (body.generateRandom) {
          tempPassword = generateRandomPassword(10);
        } else {
          const pCheck = validatePassword(body.newPassword);
          if (!pCheck.ok) return sendError(res, 400, 'BAD_REQUEST', pCheck.error);
          tempPassword = pCheck.value;
        }
        const mustChange = body.mustChangePassword === false ? 0 : 1;
        const now = new Date().toISOString();

        db.prepare(
          `UPDATE users SET password_hash = ?, must_change_password = ?, updated_at = ? WHERE id = ?`
        ).run(hashPassword(tempPassword), mustChange, now, targetId);
        deleteUserSessions(db, targetId);

        return sendJson(res, 200, {
          ok: true,
          temporaryPassword: tempPassword,
          mustChangePassword: Boolean(mustChange),
        });
      }

      // 17. Edit / Delete Single User
      const userMatch = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
      if (userMatch) {
        if (!requireInstructor(req, res, session)) return;
        const targetId = Number(userMatch[1]);
        const target = db.prepare(`SELECT * FROM users WHERE id = ?`).get(targetId);
        if (!target) {
          return sendError(res, 404, 'NOT_FOUND', '未找到该账号');
        }

        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          let nextUsername = target.username;
          if (body.username !== undefined && body.username !== target.username) {
            const uCheck = validateUsername(body.username);
            if (!uCheck.ok) return sendError(res, 400, 'BAD_REQUEST', uCheck.error);
            const dup = db
              .prepare(`SELECT id FROM users WHERE username = ? COLLATE NOCASE AND id != ?`)
              .get(uCheck.value, targetId);
            if (dup) return sendError(res, 409, 'USERNAME_EXISTS', '该登录账号已被使用');
            nextUsername = uCheck.value;
          }

          const nextDisplayName =
            body.displayName !== undefined
              ? sanitizeShortText(body.displayName, 40)
              : target.display_name;
          if (!nextDisplayName) {
            return sendError(res, 400, 'BAD_REQUEST', '姓名不能为空');
          }

          const nextRole =
            body.role !== undefined
              ? body.role === 'instructor'
                ? 'instructor'
                : body.role === 'learner'
                ? 'learner'
                : null
              : target.role;
          if (!nextRole) {
            return sendError(res, 400, 'BAD_REQUEST', '角色值无效');
          }

          const nextStatus =
            body.status !== undefined
              ? body.status === 'active'
                ? 'active'
                : body.status === 'disabled'
                ? 'disabled'
                : null
              : target.status;
          if (!nextStatus) {
            return sendError(res, 400, 'BAD_REQUEST', '账号状态无效');
          }

          const isSelf = targetId === session.user.id;
          if (isSelf && (nextRole !== target.role || nextStatus !== target.status)) {
            return sendError(res, 400, 'SELF_PROTECTED', '禁止对当前登录教员账号执行降级或停用操作');
          }

          const wasActiveInstructor =
            target.role === 'instructor' && target.status === 'active';
          const staysActiveInstructor =
            nextRole === 'instructor' && nextStatus === 'active';
          if (wasActiveInstructor && !staysActiveInstructor && countActiveInstructors(db) <= 1) {
            return sendError(
              res,
              400,
              'LAST_INSTRUCTOR',
              '系统至少需保留一名启用中的教员账号，无法执行此更改'
            );
          }

          const nextClassGroup =
            body.classGroup !== undefined
              ? sanitizeShortText(body.classGroup, 40)
              : target.class_group;
          const nextStudentNo =
            body.studentNo !== undefined
              ? sanitizeShortText(body.studentNo, 40)
              : target.student_no;
          const nextNote =
            body.note !== undefined ? sanitizeNoteText(body.note, 500) : target.note;

          const now = new Date().toISOString();
          db.prepare(
            `UPDATE users
             SET username = ?, display_name = ?, role = ?, class_group = ?, student_no = ?,
                 note = ?, status = ?, updated_at = ?
             WHERE id = ?`
          ).run(
            nextUsername,
            nextDisplayName,
            nextRole,
            nextClassGroup,
            nextStudentNo,
            nextNote,
            nextStatus,
            now,
            targetId
          );

          if (nextStatus === 'disabled') {
            deleteUserSessions(db, targetId);
          }

          const freshRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(targetId);
          return sendJson(res, 200, { user: serializeUser(freshRow) });
        }

        if (method === 'DELETE') {
          if (targetId === session.user.id) {
            return sendError(res, 400, 'SELF_PROTECTED', '禁止删除当前登录账号');
          }
          if (
            target.role === 'instructor' &&
            target.status === 'active' &&
            countActiveInstructors(db) <= 1
          ) {
            return sendError(res, 400, 'LAST_INSTRUCTOR', '禁止删除最后一名启用中的教员账号');
          }

          const body = await readJsonBody(req);
          const confirm = typeof body.confirmUsername === 'string' ? body.confirmUsername.trim() : '';
          if (confirm.toLowerCase() !== target.username.toLowerCase()) {
            return sendError(res, 400, 'CONFIRM_MISMATCH', '二次确认账号名不匹配，未执行删除');
          }

          db.prepare(`DELETE FROM users WHERE id = ?`).run(targetId);
          return sendJson(res, 200, { ok: true });
        }
      }

      return sendError(res, 404, 'NOT_FOUND', '接口不存在');
    } catch (err) {
      if (err && err.statusCode) {
        return sendError(res, err.statusCode, err.code || 'BAD_REQUEST', err.message);
      }
      console.error('[api] unexpected error:', err);
      return sendError(res, 500, 'INTERNAL_ERROR', '服务器内部错误');
    }
  }
  handleApi.close = agents.close;
  return handleApi;
}
