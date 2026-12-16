// Human practice data. Each operation keeps its original owner and revision until acknowledged.
(() => {
  const uid = () =>
    crypto.randomUUID?.() ||
    Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join('-');
  const api = '/api/training/saves';
  function create(owner, notify, protect) {
    const prefix = 'perigee:practice:v1:' + owner + ':';
    const entries = new Map();
    const marks = new Map();
    let notice = owner === 'guest' ? '进度保存在本机' : '正在读取训练进度';
    let task,
      timer,
      stopped = false,
      failed = false,
      pendingMarks = false;
    function disk(name, data) {
      try {
        localStorage.setItem(prefix + name, JSON.stringify(data));
        return true;
      } catch {
        notice = '本机保存失败，请立即导出文件';
        failed = true;
        notify();
        return false;
      }
    }
    function put(key, value, rev, dirty, mutation = uid()) {
      const row = { value, rev, dirty, mutation };
      entries.set(key, row);
      disk('slot:' + key, row);
    }
    function status(id, level) {
      return marks.get((id === 'lesson' ? 'transfer' : id) + ':' + level)?.status || 0;
    }
    function mark(id, level, n) {
      if (id === 'lesson') id = 'transfer';
      if (n <= status(id, level)) return;
      marks.set(id + ':' + level, { id, level, status: n });
      pendingMarks = true;
      disk('progress', [...marks.values()]);
      schedule();
    }
    function change(key, value) {
      const prev = entries.get(key);
      put(key, value, prev?.rev || 0, owner !== 'guest');
      if (!failed) notice = owner === 'guest' ? '已保存到本机' : '已保存到本机，等待同步';
      schedule();
      notify();
    }
    function schedule() {
      if (owner === 'guest' || stopped) return;
      clearTimeout(timer);
      timer = setTimeout(sync, 900);
    }
    function saveCopy(value) {
      const key = 'manual:' + uid();
      change(key, { ...value, kind: 'manual', title: value.title.slice(0, 105) + ' · 另一版本' });
    }
    function reconcile(key, remote) {
      const old = entries.get(key);
      if (old?.rev >= remote.rev) return;
      if (old && old.mutation !== remote.mutation && (old.dirty || protect(key))) {
        // Active plans stay open. Keep a copy of the other device's revision.
        if (old.value && remote.value && old.value.kind !== 'record' && protect(key)) {
          saveCopy(remote.value);
          put(key, old.value, remote.rev, true);
          schedule();
          return;
        }
        if (old.dirty && old.value) saveCopy(old.value);
      }
      put(key, remote.value, remote.rev, false, remote.mutation);
    }
    async function exchange(suffix = '', data) {
      const r = await fetch(
        api + suffix,
        data
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ owner, ...data }),
            }
          : { cache: 'no-store' },
      );
      const j = await r.json();
      if (stopped) throw Error('已切换账号');
      if (r.status === 409 && j.error?.code === 'VERSION_CONFLICT') return { conflict: j.error };
      if (!r.ok || j.owner !== owner) throw Error(j.error?.message || '当前账号已变化');
      return j;
    }
    async function run() {
      const { slots, progress } = await exchange();
      for (const p of progress) {
        if (status(p.id, p.level) < p.status) marks.set(p.id + ':' + p.level, p);
      }
      disk('progress', [...marks.values()]);
      for (const slot of slots) {
        if ((entries.get(slot.key)?.rev || 0) >= slot.rev) continue;
        const remote = slot.deleted
          ? { ...slot, value: null }
          : await exchange('?key=' + encodeURIComponent(slot.key));
        reconcile(slot.key, remote);
      }
      for (const [key, row] of [...entries]) {
        if (!row.dirty || stopped) continue;
        const reply = await exchange('', { key, rev: row.rev, mutation: row.mutation, value: row.value });
        if (reply.conflict) {
          reconcile(key, reply.conflict);
          continue;
        }
        const now = entries.get(key);
        // Edits made while the request was in flight still need uploading.
        put(key, now.value, reply.rev, now !== row, now.mutation);
      }
      if (pendingMarks) {
        pendingMarks = false;
        try {
          await exchange('', { progress: [...marks.values()] });
        } catch (e) {
          pendingMarks = true;
          throw e;
        }
      }
      const again = [...entries.values()].some((e) => e.dirty) || pendingMarks;
      if (!failed) notice = again ? '正在同步' : '已同步到账号';
      if (again) schedule();
    }
    function sync() {
      if (owner === 'guest' || stopped) return;
      if (task) return task;
      task = run()
        .catch((err) => {
          if (!failed) notice = '待同步 · ' + (navigator.onLine ? err.message : '网络离线');
        })
        .finally(() => {
          task = null;
          if (!stopped) notify();
        });
      return task;
    }
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix + 'slot:')) continue;
        try {
          entries.set(key.slice(prefix.length + 5), JSON.parse(localStorage.getItem(key)));
        } catch {
          notice = '有存档无法读取，已保留原件';
        }
      }
      for (const p of JSON.parse(localStorage.getItem(prefix + 'progress') || '[]'))
        marks.set(p.id + ':' + p.level, p);
      pendingMarks = marks.size > 0;
    } catch {
      notice = '无法读取本机进度，请检查浏览器存储设置';
    }
    return {
      uid,
      owner,
      status,
      mark,
      change,
      sync,
      message: () => notice,
      stop() {
        stopped = true;
        clearTimeout(timer);
      },
      read: (key) => entries.get(key)?.value,
      progress: () => [...marks.values()],
      list: () =>
        [...entries]
          .filter(([, r]) => r.value)
          .map(([key, { value }]) => {
            const { snapshot, ...meta } = value;
            return { key, ...meta };
          })
          .sort((a, b) => b.updatedAt - a.updatedAt),
    };
  }
  window.createTrainingStore = create;
})();
