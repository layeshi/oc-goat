import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFile } from 'node:child_process';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { createAppServer } from '../server/index.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('real stdio and REST share practice and official submissions, Python resumes safely', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'perigee-mcp-'));
  const app = createAppServer({ dbPath: join(dir, 'test.db'), port: 0, adminPassword: 'TestPassword123' });
  t.after(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const { url } = await app.start();
  let cookie = '',
    token;
  async function post(path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (path.startsWith('agent/')) headers.Authorization = 'Bearer ' + token;
    else headers.Cookie = cookie;
    const r = await fetch(url + '/api/' + path, { method: 'POST', body: JSON.stringify(body), headers });
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    const data = await r.json();
    assert.equal(r.status, 200, JSON.stringify(data.error));
    return data;
  }
  await post('auth/login', { username: 'admin', password: 'TestPassword123' });
  await post('auth/change-password', {
    currentPassword: 'TestPassword123',
    newPassword: 'BetterPassword123',
  });
  const cfg = await post('admin/agents/config', {
    name: 'Example',
    version: 'test',
    coding: 'yes',
    network: 'local',
    model: 'none',
    tools: 'python',
  });
  token = cfg.token;
  const env = { ...process.env, PERIGEE_URL: url, PERIGEE_AGENT_TOKEN: token };
  const child = spawn(process.execPath, ['server/agent-mcp.mjs'], { env });
  t.after(() => child.kill());
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let id = 0;
  async function rpc(method, params) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const line = (await lines.next()).value;
    assert.ok(!line.includes(token));
    const obj = JSON.parse(line);
    assert.equal(obj.id, id);
    return obj.result;
  }
  async function call(action, args = {}) {
    const result = await rpc('tools/call', { name: 'perigee_' + action, arguments: args });
    assert.equal(result.isError, false, result.content[0].text.slice(0, 200));
    return JSON.parse(result.content[0].text);
  }
  assert.ok((await rpc('initialize', { protocolVersion: '2025-06-18' })).capabilities.tools);
  child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  assert.equal((await rpc('tools/list')).tools.length, 14);
  assert.equal((await call('ping')).config.id, cfg.config.id);
  const spec = { type: 'asteroid', difficulty: 'hard' };
  const { practiceId } = await call('practice', spec);
  const plan = [{ dvY: 0, delay: 0, shutter: 0 }];
  const { attempt: a } = await post('agent/practice-submit', { practiceId, requestId: 'rest', plan });
  const { attempt: b } = await call('practice_submit', { practiceId, requestId: 'mcp', plan });
  assert.deepEqual(a.result, b.result);
  const { paper } = await post('admin/agents/paper', {
    kind: 'custom',
    name: 'Test',
    items: [{ ...spec, count: 2 }],
  });
  const { session } = await post('admin/agents/session', {
    name: 'Run',
    configIds: [cfg.config.id],
    paperId: paper.id,
  });
  await call('declare', { agree: true });
  const form = { sessionId: session.id, questionId: paper.items[0].id, plan, requestId: 'lost' };
  const { attempt } = await post('agent/submit', form);
  assert.deepEqual((await call('submit', form)).attempt, attempt);
  assert.deepEqual((await call('status', { requestId: 'lost' })).attempt, attempt);
  async function python(mode) {
    const { stdout } = await promisify(execFile)('python3', ['examples/agent.py', mode], { env });
    return JSON.parse(stdout.trim().split('\n').at(-1));
  }
  assert.ok((await python('practice')).result.passed);
  await python('batch');
  await python('batch');
  const { participant } = await call('progress', { sessionId: session.id });
  assert.deepEqual(
    participant.questions.map((q) => q.used),
    [1, 1],
  );
  assert.equal(participant.questions[1].passed, true);
});
