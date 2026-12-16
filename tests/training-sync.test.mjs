import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server/index.mjs';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

async function setup(t) {
  const app = createAppServer({ dbPath: ':memory:', port: 0 });
  const { url } = await app.start();
  t.after(() => app.close());
  async function account(name) {
    let cookie;
    async function request(path, data) {
      const res = await fetch(url + '/api/' + path, {
        method: data ? 'POST' : 'GET',
        headers: { cookie: cookie || '', 'content-type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
      });
      cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie;
      return { status: res.status, ...(await res.json()) };
    }
    const r = await request('auth/register', {
      username: name,
      displayName: name,
      password: 'dummy-training',
    });
    const id = r.user.id;
    return {
      id,
      request,
      device(local = {}) {
        const localStorage = new Proxy(local, {
          get(t, k) {
            if (k === 'getItem') return (n) => t[n] ?? null;
            if (k === 'setItem') return (n, v) => (t[n] = v);
            return t[k];
          },
        });
        const context = {
          window: {},
          localStorage,
          crypto,
          navigator: { onLine: true },
          clearTimeout,
          setTimeout: () => 0,
          fetch: (path, o) => fetch(url + path, { ...o, headers: { ...o.headers, cookie } }),
        };
        runInNewContext(readFileSync(new URL('../training/store.js', import.meta.url), 'utf8'), context);
        return context.window.createTrainingStore(
          id,
          () => {},
          () => false,
        );
      },
    };
  }
  return { account, app };
}
const plan = (n) => ({
  title: '轨道转移',
  id: 'transfer',
  level: 'L1',
  kind: 'auto',
  difficulty: 'easy',
  mode: 'independent',
  updatedAt: Date.now(),
  snapshot: { speed: n },
});
const key = 'auto:transfer:L1';
test('offline concurrent edits keep both versions after reconnect and reload', async (t) => {
  const { account } = await setup(t);
  const a = await account('parallel');
  const local = {},
    first = a.device(),
    second = a.device(local);
  first.change(key, plan(50));
  first.mark('transfer', 'L1', 2);
  await first.sync();
  await second.sync();
  assert.equal(second.read(key).snapshot.speed, 50);
  first.change(key, plan(53));
  second.change(key, plan(57));
  second.stop();
  first.mark('transfer', 'L1', 3);
  await first.sync();
  const resumed = a.device(local);
  await resumed.sync();
  await resumed.sync();
  const third = a.device();
  await third.sync();
  assert.deepEqual(Array.from(third.list(), (x) => third.read(x.key).snapshot.speed).sort(), [53, 57]);
  assert.equal(third.status('transfer', 'L1'), 3);
  first.change(key, null);
  await first.sync();
  await third.sync();
  assert.equal(third.read(key), null);
});
test('version checks, idempotent retry, identity, invalid levels, instructor summaries, frozen history', async (t) => {
  const { account, app } = await setup(t);
  const a = await account('one'),
    b = await account('two');
  const path = 'training/saves',
    body = { owner: a.id, key, rev: 0, mutation: 'm1', value: plan(10) };
  assert.equal((await a.request(path, body)).rev, 1);
  assert.equal((await a.request(path, body)).rev, 1);
  assert.equal((await a.request(path, { ...body, mutation: 'm2' })).error.code, 'VERSION_CONFLICT');
  assert.equal((await b.request(path, body)).error.code, 'ACCOUNT_CHANGED');
  assert.equal((await b.request(path)).slots.length, 0);
  assert.equal((await a.request(path, { ...body, value: { ...plan(10), id: 'tour' } })).status, 400);
  assert.equal((await b.request('training/history?userId=' + a.id)).status, 403);
  app.db.prepare("UPDATE users SET role='instructor' WHERE id=?").run(b.id);
  assert.equal((await b.request(path + '?userId=' + a.id)).status, 403);
  const record = {
    ...body,
    key: 'record:x',
    value: { ...plan(10), kind: 'record', done: true, passed: true },
  };
  assert.equal((await a.request(path, record)).rev, 1);
  assert.equal((await a.request(path, { ...record, rev: 1, mutation: 'm2' })).error.code, 'FROZEN');
  const result = await b.request('training/history?userId=' + a.id);
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].snapshot, undefined);
});

test('independent mastery is scoped to level, requests for concrete help survive restoring a save', async () => {
  const body = { dataset: {} };
  const context = {
    window: new EventTarget(),
    document: { body, hidden: false, addEventListener() {}, getElementById() {} },
    localStorage: {
      getItem() {
        return null;
      },
      setItem() {},
    },
    Event,
    location: { search: '' },
    URLSearchParams,
    queueMicrotask,
    crypto,
    clearTimeout,
    setTimeout() {
      return 1;
    },
    addEventListener() {},
    confirm: () => true,
    alert: assert.fail,
  };
  const win = context.window;
  let speed = 50;
  win.TrainL1 = {
    catalog: () => [{ name: '轨道转移', id: 'transfer', levels: ['L1', 'L2', 'L3'] }],
    start() {},
    leave() {},
    capture: () => ({ speed }),
    restore: (s) => {
      speed = s.speed;
    },
  };
  win.TrainHome = { show() {}, hide() {} };
  win.__PERIGEE_BRIDGE__ = { showToast() {} };
  for (const mod of ['store', 'runtime'])
    runInNewContext(readFileSync(new URL('../training/' + mod + '.js', import.meta.url), 'utf8'), context);
  win.dispatchEvent(new Event('load'));
  const api = win.Train;
  api.start('transfer', 'L1', 'easy', 'guided');
  api.finish({ passed: true, summary: '已达标' });
  assert.equal(api.status('transfer', 'L1'), 2);
  api.start('transfer', 'L1');
  api.help('hint');
  const key = api.saveAs('测试');
  speed = 5;
  api.resume(key);
  assert.equal(speed, 50);
  api.finish({ passed: true, summary: '借助提示达标' });
  assert.equal(api.status('transfer', 'L1'), 2);
  api.start('transfer', 'L1');
  api.help('principle');
  api.finish({ passed: true, summary: '独立达标' });
  assert.equal(api.status('transfer', 'L1'), 3);
  assert.equal(api.status('transfer', 'L3'), 0);
  assert.equal(api.saved().filter((x) => x.kind === 'record').length, 3);
});
