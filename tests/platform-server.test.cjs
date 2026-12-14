const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function makeTempDbPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perigee-test-'));
  return { dir, dbPath: path.join(dir, 'perigee.db') };
}

class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  _updateCookies(resp) {
    const rawList = resp.headers.getSetCookie ? resp.headers.getSetCookie() : [];
    for (const raw of rawList) {
      const [pair] = raw.split(';');
      const idx = pair.indexOf('=');
      if (idx <= 0) continue;
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (!v || /Max-Age=0/i.test(raw)) {
        this.cookies.delete(k);
      } else {
        this.cookies.set(k, v);
      }
    }
  }

  _cookieHeader() {
    if (this.cookies.size === 0) return undefined;
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async request(urlPath, { method = 'GET', body, headers = {} } = {}) {
    const reqHeaders = { ...headers };
    const ck = this._cookieHeader();
    if (ck) reqHeaders.Cookie = ck;
    let payload;
    if (body !== undefined) {
      reqHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const resp = await fetch(`${this.baseUrl}${urlPath}`, {
      method,
      headers: reqHeaders,
      body: payload,
    });
    this._updateCookies(resp);
    const rawBytes = Buffer.from(await resp.arrayBuffer());
    const text = rawBytes.toString('utf8');
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: resp.status, headers: resp.headers, rawBytes, text, json };
  }
}

test('instructor bootstrap, must-change-password enforcement, rate limiting, and static route split', async () => {
  const { createAppServer } = await import('../server/index.mjs');
  const { dir, dbPath } = makeTempDbPath();
  const app = createAppServer({
    dbPath,
    port: 0,
    adminPassword: 'InitPass123',
    rateLimiterOptions: { maxAttempts: 3, windowMs: 60_000, lockMs: 60_000 },
  });

  try {
    const info = await app.start();
    assert.equal(app.bootstrapInfo.created, true);
    assert.equal(app.bootstrapInfo.username, 'admin');
    assert.equal(app.bootstrapInfo.initialPassword, 'InitPass123');

    // Static serving: / injects platform assets; /3d.html and /standalone stay pure single-file
    const platformHtml = await fetch(`${info.url}/`).then((r) => r.text());
    assert.match(platformHtml, /\/web\/platform\.css/);
    assert.match(platformHtml, /\/web\/platform\.js/);

    const rawHtml = await fetch(`${info.url}/3d.html`).then((r) => r.text());
    const standaloneHtml = await fetch(`${info.url}/standalone`).then((r) => r.text());
    assert.doesNotMatch(rawHtml, /\/web\/platform\.js/);
    assert.doesNotMatch(rawHtml, /\/web\/platform\.css/);
    assert.equal(rawHtml, standaloneHtml);

    const cssRes = await fetch(`${info.url}/web/platform.css`);
    assert.equal(cssRes.status, 200);
    const jsRes = await fetch(`${info.url}/web/platform.js`);
    assert.equal(jsRes.status, 200);

    // Login rate limiting
    const attacker = new CookieClient(info.url);
    for (let i = 0; i < 3; i++) {
      const fail = await attacker.request('/api/auth/login', {
        method: 'POST',
        body: { username: 'admin', password: 'wrong-password' },
      });
      assert.equal(fail.status, 401);
    }
    const locked = await attacker.request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'InitPass123' },
    });
    assert.equal(locked.status, 429);
    assert.equal(locked.json.error.code, 'RATE_LIMITED');

    // Reset limiter and test valid admin login + forced password change
    app.rateLimiter.reset();
    const admin = new CookieClient(info.url);
    const loginRes = await admin.request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'InitPass123' },
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.json.user.mustChangePassword, true);
    assert.match(loginRes.headers.getSetCookie()[0], /HttpOnly/i);
    assert.match(loginRes.headers.getSetCookie()[0], /SameSite=Lax/i);

    // Blocked from admin/records endpoints until password is changed
    const blocked = await admin.request('/api/admin/users');
    assert.equal(blocked.status, 403);
    assert.equal(blocked.json.error.code, 'PASSWORD_CHANGE_REQUIRED');

    // Change password succeeds and unlocks APIs
    const changed = await admin.request('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword: 'InitPass123', newPassword: 'NewStrongPass99' },
    });
    assert.equal(changed.status, 200);
    assert.equal(changed.json.user.mustChangePassword, false);

    const unlocked = await admin.request('/api/admin/users');
    assert.equal(unlocked.status, 200);
    assert.equal(unlocked.json.items.length, 1);
  } finally {
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('user lifecycle, self-register toggle, RBAC, training records, stats, CSV export, and cascades', async () => {
  const { createAppServer } = await import('../server/index.mjs');
  const { dir, dbPath } = makeTempDbPath();
  const app = createAppServer({ dbPath, port: 0, adminPassword: 'AdminPass123' });

  try {
    const info = await app.start();
    const admin = new CookieClient(info.url);
    await admin.request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'AdminPass123' },
    });
    await admin.request('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword: 'AdminPass123', newPassword: 'AdminPass456' },
    });

    // Self-registration is open by default
    const stuA = new CookieClient(info.url);
    const regA = await stuA.request('/api/auth/register', {
      method: 'POST',
      body: {
        username: 'stu_a',
        password: 'Password1',
        displayName: '学员甲',
        classGroup: '轨道一班',
        studentNo: '202601',
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.json.user.role, 'learner');

    // Learner self-edit cannot mutate role, classGroup, username, or status
    const profEdit = await stuA.request('/api/profile', {
      method: 'PATCH',
      body: {
        displayName: '学员甲改名',
        studentNo: '202601-X',
        note: '自我备注',
        role: 'instructor',
        classGroup: '黑客班',
        username: 'hacked',
      },
    });
    assert.equal(profEdit.status, 200);
    assert.equal(profEdit.json.user.displayName, '学员甲改名');
    assert.equal(profEdit.json.user.role, 'learner');
    assert.equal(profEdit.json.user.classGroup, '轨道一班');
    assert.equal(profEdit.json.user.username, 'stu_a');

    // Toggle self-register off -> registration rejected
    const toggleOff = await admin.request('/api/admin/settings', {
      method: 'PATCH',
      body: { allowSelfRegister: false },
    });
    assert.equal(toggleOff.status, 200);
    assert.equal(toggleOff.json.allowSelfRegister, false);

    const stuBlocked = new CookieClient(info.url);
    const regClosed = await stuBlocked.request('/api/auth/register', {
      method: 'POST',
      body: { username: 'stu_closed', password: 'Password1', displayName: '受限' },
    });
    assert.equal(regClosed.status, 403);
    assert.equal(regClosed.json.error.code, 'REGISTRATION_CLOSED');

    // Bulk learner creation (header + valid + duplicate + invalid password)
    const bulkRes = await admin.request('/api/admin/users/bulk', {
      method: 'POST',
      body: {
        text: [
          '账号,姓名,班级,学号,初始密码',
          'stu_b,学员乙,轨道二班,202602,PassB123',
          'stu_a,重复甲,轨道一班,202601,PassDup1',
          'stu_bad,短密码,轨道二班,202603,123',
        ].join('\n'),
      },
    });
    assert.equal(bulkRes.status, 200);
    assert.equal(bulkRes.json.createdCount, 1);
    assert.equal(bulkRes.json.failedCount, 2);

    // Stu A creates 1 normal passed record, 1 normal failed record, and 1 experiment record
    const baseRecord = {
      mode: 'practice',
      scenarioType: 'transfer',
      scenarioName: '同面轨道转移',
      difficulty: 'easy',
      seed: 'TRF-10001',
      controlMode: 'basic',
      burns: [{ id: 'b-1', timingMode: 'now', customTime: 0, dvT: 56.2, dvR: 0, dvN: 0, enabled: true }],
      totalFuelUsed: 12.34,
      fuelBudget: 25,
      totalDvMs: 110.5,
      simEndTime: 3200,
      planningDurationSec: 45,
      usedReferenceAnswer: false,
      usedPrincipleGuide: true,
      diagnosisTitle: '双脉冲霍曼转移成功',
      diagnosisSummary: '近地点加速抬高远地点并圆化',
    };

    const recPass = await stuA.request('/api/records', {
      method: 'POST',
      body: {
        ...baseRecord,
        passed: true,
        score: 94.5,
        grade: 'A',
        isExperiment: false,
        resultSnapshot: { passed: true, score: 94.5, grade: 'A', constraints: [] },
      },
    });
    assert.equal(recPass.status, 201);
    const rec1Id = recPass.json.record.id;

    const recFail = await stuA.request('/api/records', {
      method: 'POST',
      body: {
        ...baseRecord,
        seed: 'TRF-10002',
        passed: false,
        score: 40,
        grade: 'D',
        isExperiment: false,
        usedReferenceAnswer: true,
        resultSnapshot: { passed: false, score: 40, grade: 'D', constraints: [] },
      },
    });
    assert.equal(recFail.status, 201);

    const recExp = await stuA.request('/api/records', {
      method: 'POST',
      body: {
        ...baseRecord,
        scenarioType: 'reentry',
        scenarioName: '飞船返回再入',
        seed: 'RET-99999',
        passed: false,
        score: null,
        grade: null,
        isExperiment: true,
        learnerNote: '=SUM(1,2) 实验测试笔记',
        resultSnapshot: { passed: false, experiment: true, constraints: [] },
      },
    });
    assert.equal(recExp.status, 201);

    // Stats exclude experiment mode from passRate & avgScore
    const stuStats = await stuA.request('/api/stats/summary');
    assert.equal(stuStats.status, 200);
    assert.equal(stuStats.json.totalAttempts, 3);
    assert.equal(stuStats.json.scoredAttempts, 2);
    assert.equal(stuStats.json.experimentAttempts, 1);
    assert.equal(stuStats.json.passedAttempts, 1);
    assert.equal(stuStats.json.passRate, 50);
    assert.equal(stuStats.json.avgScore, 67.3);

    // Stu B logs in, changes forced password, and cannot read/edit Stu A's record or delete own
    const stuB = new CookieClient(info.url);
    await stuB.request('/api/auth/login', {
      method: 'POST',
      body: { username: 'stu_b', password: 'PassB123' },
    });
    await stuB.request('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword: 'PassB123', newPassword: 'PassBNew9' },
    });

    const bReadA = await stuB.request(`/api/records/${rec1Id}`);
    assert.equal(bReadA.status, 403);
    const bList = await stuB.request('/api/records');
    assert.equal(bList.json.total, 0);

    // Stu A cannot delete own record or write instructorComment
    const aDel = await stuA.request(`/api/records/${rec1Id}`, { method: 'DELETE' });
    assert.equal(aDel.status, 403);
    const aComment = await stuA.request(`/api/records/${rec1Id}`, {
      method: 'PATCH',
      body: { instructorComment: '伪造评语' },
    });
    assert.equal(aComment.status, 403);

    // Stu A updates learnerNote; Instructor reads and writes instructorComment
    const aNote = await stuA.request(`/api/records/${rec1Id}`, {
      method: 'PATCH',
      body: { learnerNote: '第一次成功入轨' },
    });
    assert.equal(aNote.status, 200);
    assert.equal(aNote.json.record.learnerNote, '第一次成功入轨');

    const instrDetail = await admin.request(`/api/records/${rec1Id}`);
    assert.equal(instrDetail.status, 200);
    const instrComment = await admin.request(`/api/records/${rec1Id}`, {
      method: 'PATCH',
      body: { instructorComment: '霍曼转移切向脉冲精准' },
    });
    assert.equal(instrComment.status, 200);
    assert.equal(instrComment.json.record.instructorComment, '霍曼转移切向脉冲精准');

    // CSV export contains UTF-8 BOM and formula-safe text cell
    const csvResp = await admin.request('/api/records/export.csv?classGroup=' + encodeURIComponent('轨道一班'));
    assert.equal(csvResp.status, 200);
    assert.ok(csvResp.rawBytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])));
    assert.ok(csvResp.text.startsWith('\uFEFF'));
    assert.match(csvResp.text, /'=SUM\(1,2\) 实验测试笔记/);
    assert.match(csvResp.text, /霍曼转移切向脉冲精准/);

    // Reset password invalidates Stu B's active session
    const usersList = await admin.request('/api/admin/users');
    const stuBRow = usersList.json.items.find((u) => u.username === 'stu_b');
    const stuARow = usersList.json.items.find((u) => u.username === 'stu_a');

    const resetRes = await admin.request(`/api/admin/users/${stuBRow.id}/reset-password`, {
      method: 'POST',
      body: { generateRandom: true, mustChangePassword: true },
    });
    assert.equal(resetRes.status, 200);
    assert.ok(resetRes.json.temporaryPassword.length >= 8);

    const bAfterReset = await stuB.request('/api/auth/me');
    assert.equal(bAfterReset.json.authenticated, false);

    // Disabling Stu A immediately invalidates Stu A session and blocks login while preserving records
    const disRes = await admin.request(`/api/admin/users/${stuARow.id}`, {
      method: 'PATCH',
      body: { status: 'disabled' },
    });
    assert.equal(disRes.status, 200);
    const aAfterDisable = await stuA.request('/api/records');
    assert.equal(aAfterDisable.status, 401);
    const aLoginDisabled = await stuA.request('/api/auth/login', {
      method: 'POST',
      body: { username: 'stu_a', password: 'Password1' },
    });
    assert.equal(aLoginDisabled.status, 403);

    const adminRecordsStillThere = await admin.request(`/api/records?userId=${stuARow.id}`);
    assert.equal(adminRecordsStillThere.json.total, 3);

    // Self-protection & last active instructor guard
    const selfRow = usersList.json.items.find((u) => u.username === 'admin');
    const selfDemote = await admin.request(`/api/admin/users/${selfRow.id}`, {
      method: 'PATCH',
      body: { role: 'learner' },
    });
    assert.equal(selfDemote.status, 400);

    // Hard delete requires exact confirmUsername and cascades records
    const wrongConfirm = await admin.request(`/api/admin/users/${stuARow.id}`, {
      method: 'DELETE',
      body: { confirmUsername: 'wrong_name' },
    });
    assert.equal(wrongConfirm.status, 400);

    const deletedStuA = await admin.request(`/api/admin/users/${stuARow.id}`, {
      method: 'DELETE',
      body: { confirmUsername: 'stu_a' },
    });
    assert.equal(deletedStuA.status, 200);

    const afterCascade = await admin.request(`/api/records?userId=${stuARow.id}`);
    assert.equal(afterCascade.json.total, 0);
  } finally {
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
