const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const source = readFileSync(join(__dirname, '../web/agents.js'), 'utf8');

function page() {
  const window = {};
  runInNewContext(source, { window, location: { origin: 'http://localhost' } });
  const nodes = new Map();
  const root = {
    isConnected: true,
    setAttribute() {},
    removeAttribute() {},
    querySelectorAll: () => [],
    querySelector(selector) {
      if (!nodes.has(selector))
        nodes.set(selector, {
          querySelector: root.querySelector,
          replaceChildren() {
            this.innerHTML = '';
          },
          showModal() {
            this.open = true;
          },
          close() {
            this.open = false;
          },
        });
      return nodes.get(selector);
    },
  };
  const opts = {
    user: { role: 'instructor', displayName: 'test' },
    mountOverlay: () => root,
    escapeHtml: (v) => String(v ?? '').replaceAll('<', '&lt;'),
    formatDateTime: (v) => v,
  };
  const click = async (act, value = '') => {
    root.onclick({ target: { closest: () => ({ dataset: { act }, value }) } });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(root.querySelector('.ag-error').textContent, '');
  };
  return { open: window.PerigeeAgents.open, root, opts, click };
}

test('the evaluation UI never mounts for learners or instructors awaiting a password change', () => {
  const { open } = page();
  for (const user of [{ role: 'student' }, { role: 'instructor', mustChangePassword: true }]) {
    open({ user, mountOverlay: () => assert.fail('unexpected access') });
  }
});

test('closing the center discards an outstanding overview response', async () => {
  const { open, root, opts } = page();
  let resolve;
  open({
    ...opts,
    apiFetch: () =>
      new Promise((done) => {
        resolve = done;
      }),
  });
  root.isConnected = false;
  resolve({ sessions: [], configs: [], papers: [] });
  await new Promise((done) => setImmediate(done));
  assert.equal(root.querySelector('.ag-body').innerHTML, undefined);
});

test('tabs render escaped snapshot names, authorized attempt results, radar and task pass rates', async () => {
  const { open, root, opts, click } = page();
  const config = { name: '<img>', version: 'v1', enabled: true, id: 'a' };
  const session = { id: 's', paperId: 'p', name: 'Round', total: 1, count: 1, finished: 1, status: 'closed' };
  const attempt = {
    id: 'a1',
    number: 1,
    plan: [],
    explanation: '<script>',
    status: 'complete',
    result: { passed: true, score: 95 },
  };
  const question = {
    id: 'q',
    type: 'moon',
    difficulty: 'easy',
    passed: true,
    attempts: [attempt],
    used: 1,
    bestId: 'a1',
    remaining: 4,
  };
  const overview = {
    configs: [config],
    papers: [{ id: 'p', items: [question] }],
    sessions: [session],
    catalog: { tasks: [{ id: 'moon', name: 'Moon' }], bodies: [] },
  };
  const report = {
    session,
    participants: [
      {
        configId: 'a',
        config: { ...config, name: '<old>' },
        questions: [question],
        status: 'closed',
        score: 99,
        firstRate: 100,
        finalRate: 100,
        quality: 95,
        efficiency: 100,
      },
    ],
  };
  open({ ...opts, apiFetch: async (path) => (path.endsWith('/overview') ? overview : report) });
  await new Promise((done) => setImmediate(done));
  const body = root.querySelector('.ag-body');
  for (let i = 1; i <= 6; i++) {
    await click('tab', String(i));
    assert.doesNotMatch(body.innerHTML, /<(img|script|old)>/);
    if (i === 1) assert.match(body.innerHTML, /&lt;img>/);
    if (i === 3) assert.match(body.innerHTML, /&lt;old>/);
    if (i === 4) {
      assert.match(body.innerHTML, /polygon/);
      assert.match(body.innerHTML, /100% · 1\/1/);
    }
    if (i === 5) {
      assert.match(body.innerHTML, /&lt;script>/);
      assert.match(body.innerHTML, /三维回放/);
    }
  }
});
