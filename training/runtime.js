// Common practice lifecycle. Views and engines register independently of the account service.
(() => {
  const body = document.body,
    bridge = window.__PERIGEE_BRIDGE__;
  let db,
    user = null,
    current = null,
    writeTimer,
    busy = false,
    booted = false,
    accountReady = false,
    opened = false;
  let starting = false,
    pendingChange = false,
    awaitingStart = false;
  const catalog = () => window.TrainL1.catalog();
  const slot = (id, level) => 'auto:' + id + ':' + level;
  const activeKey = () => current && slot(current.id, current.level);
  const engine = (task) =>
    task.id === 'rover' ? window.TrainRover : task.level === 'L1' ? window.TrainL1 : window.TrainLab;
  const toast = (message) => bridge.showToast(message);
  function notify() {
    if (pendingChange) return;
    pendingChange = true;
    queueMicrotask(() => {
      pendingChange = false;
      window.dispatchEvent(new Event('trainchange'));
    });
  }
  function use(owner) {
    db?.stop();
    db = window.createTrainingStore(owner, notify, (key) => activeKey() === key);
  }
  use('guest');
  function pref(k, v) {
    try {
      k = 'perigee:pref:' + db.owner + ':' + k;
      if (v !== undefined) localStorage.setItem(k, String(v));
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }
  function view(v) {
    if (v === undefined) return body.dataset.trainView;
    if (!['guided', 'pro', 'cinema'].includes(v)) return;
    body.dataset.trainView = v;
    if (v !== 'cinema') pref('view', v);
    notify();
  }
  function label(id) {
    return id === 'lesson' ? '第一课 · 霍曼转移' : catalog().find((x) => x.id === id)?.name;
  }
  function clean(data) {
    return JSON.parse(JSON.stringify(data), (key, value) => {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) throw Error('存档字段无效');
      return value;
    });
  }
  function capture() {
    if (!current || busy || document.body.dataset.replay) return;
    const snapshot = engine(current).capture();
    if (!snapshot) return;
    return clean({ ...current, updatedAt: Date.now(), snapshot });
  }
  function flush() {
    clearTimeout(writeTimer);
    if (!current || current.done || busy) return;
    try {
      const value = capture();
      if (value) db.change(activeKey(), { ...value, kind: 'auto' });
    } catch (e) {
      toast('无法保存进度 · ' + e.message);
    }
  }
  function touch() {
    if (!current || busy || body.dataset.replay) return;
    clearTimeout(writeTimer);
    writeTimer = setTimeout(flush, 250);
  }
  function leave() {
    flush();
    busy = true;
    try {
      document.getElementById('missionPicker')?.close();
      if (current) engine(current).leave();
      current = null;
    } finally {
      busy = false;
    }
  }
  function page(name) {
    if (body.dataset.replay) {
      toast('请先退出回放');
      return;
    }
    leave();
    opened = true;
    body.dataset.trainHome = '1';
    window.TrainHome.show(name);
    notify();
  }
  function hideHome() {
    opened = true;
    delete body.dataset.trainHome;
    window.TrainHome?.hide();
  }
  function activate(task) {
    current = task;
    body.dataset.trainMode = current.mode;
    hideHome();
    db.mark(task.id, task.level, 1);
    view(pref('view') || 'guided');
    queueMicrotask(() => {
      if (current !== task) return;
      window.dispatchEvent(new Event('trainstart'));
      touch();
    });
  }
  function begin(id, level, difficulty, mode) {
    if (busy || !booted || body.dataset.replay || !label(id)) return;
    clearTimeout(writeTimer);
    activate({
      id,
      level,
      difficulty,
      mode: mode || (id === 'lesson' ? 'guided' : 'independent'),
      title: label(id),
      done: false,
      assisted: false,
      step: 0,
    });
  }
  function allowReplace(id, level) {
    if (starting || busy) return true;
    flush();
    const old = db.read(slot(id, level));
    if (!old || old.done) return true;
    return confirm('开始新题会替换「' + old.title + '」的自动存档。取消后可先另存副本。继续吗？');
  }
  function start(id, level, difficulty = 'easy', mode = 'independent') {
    if (!allowReplace(id, level)) return false;
    leave();
    starting = busy = true;
    try {
      window.TrainL1.start(id, level, difficulty);
    } catch (e) {
      alert('未能打开训练 · ' + e.message);
      return false;
    } finally {
      starting = busy = false;
    }
    begin(id, level, difficulty, id === 'lesson' ? 'guided' : mode);
    return true;
  }
  function finish(result) {
    if (!current || busy || current.done || body.dataset.replay) return;
    if (current.id === 'lesson' && bridge.getState().lessonStage === 1) return;
    const v = capture();
    if (!v) return;
    current.done = true;
    clearTimeout(writeTimer);
    const row = {
      ...v,
      done: true,
      passed: !!result.passed,
      summary: String(result.summary || '').slice(0, 2000),
      score: result.score ?? null,
    };
    db.change(activeKey(), { ...row, kind: 'auto' });
    db.change('record:' + db.uid(), { ...row, kind: 'record' });
    if (row.passed) db.mark(v.id, v.level, v.mode === 'guided' ? 2 : v.assisted ? 1 : 3);
    notify();
  }
  function validSave(v) {
    const subject = catalog().find((t) => t.id === (v?.id === 'lesson' ? 'transfer' : v?.id));
    if (
      !subject?.levels.includes(v.level) ||
      (v.id === 'lesson' && v.level !== 'L1') ||
      !['easy', 'medium', 'hard'].includes(v.difficulty) ||
      !v.snapshot ||
      typeof v.snapshot !== 'object'
    )
      throw Error('无法识别该存档，请保留原件并检查文件版本');
  }
  function resume(key) {
    const v = db.read(key);
    if (!v) return false;
    if (v.kind !== 'record' && key !== slot(v.id, v.level) && !allowReplace(v.id, v.level)) return false;
    try {
      validSave(v);
      leave();
      busy = true;
      engine(v).restore(clean(v.snapshot), { review: v.kind === 'record' });
      const { id, level, difficulty, mode, step } = v;
      activate({
        id,
        level,
        difficulty,
        mode,
        title: label(id),
        step,
        done: v.kind === 'record',
        assisted: !!v.assisted || v.kind === 'record',
      });
      return true;
    } catch (e) {
      alert('恢复失败，原存档已保留。' + e.message);
      return false;
    } finally {
      busy = false;
    }
  }
  function saveAs(name) {
    const v = capture();
    if (!v || !name?.trim()) return;
    const key = 'manual:' + db.uid();
    db.change(key, { ...v, title: name.trim().slice(0, 100), kind: 'manual' });
    toast(db.message());
    return key;
  }
  function rename(key, name) {
    const v = db.read(key);
    if (v && v.kind !== 'record' && name?.trim())
      db.change(key, { ...v, title: name.trim().slice(0, 100), updatedAt: Date.now() });
  }
  function exportFile(key) {
    const save = db.read(key);
    if (!save) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ format: 'perigee-v1', save })], { type: 'application/json' }),
    );
    a.download = save.title + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function importFile(file) {
    const target = db;
    if (!file || file.size > 4000000) throw Error('请选择不超过 4 MB 的训练存档');
    const data = clean(JSON.parse(await file.text()));
    if (target !== db) throw Error('账号已切换，请重新选择文件');
    if (data.format !== 'perigee-v1') throw Error('无法识别此文件。旧版规划文件请在规划工作台导入。');
    const v = data.save;
    validSave(v);
    const key = 'manual:' + db.uid();
    db.change(key, {
      title: String(v.title || label(v.id)).slice(0, 100),
      id: v.id,
      level: v.level,
      difficulty: v.difficulty,
      mode: v.mode === 'guided' ? 'guided' : 'independent',
      snapshot: v.snapshot,
      step: v.step,
      kind: 'manual',
      updatedAt: Date.now(),
      assisted: true,
      done: false,
    });
    return key;
  }
  function startup() {
    if (!booted || !accountReady || opened || awaitingStart) return;
    if (new URLSearchParams(location.search).has('replay')) return;
    if (pref('quick') === 'true') {
      const latest = db.list().find((x) => x.kind === 'auto' && !x.done);
      if (latest && resume(latest.key)) return;
    }
    page('home');
  }
  async function account(next) {
    const first = !accountReady;
    accountReady = true;
    if (next?.mustChangePassword) next = null;
    if (user?.id === next?.id) {
      user = next;
      notify();
      startup();
      return;
    }
    const old = db;
    const activeGuest = !user && !first && current;
    if (current) leave();
    user = next;
    use(user?.id || 'guest');
    const mine = db;
    awaitingStart = true;
    await mine.sync();
    if (mine !== db) return;
    awaitingStart = false;
    if (
      old.owner === 'guest' &&
      user &&
      !first &&
      old.list().length &&
      confirm('将本机游客进度合并到「' + user.displayName + '」？未选择合并的进度仍留在本机。')
    ) {
      let activeKeyToResume;
      for (const { key } of old.list()) {
        const row = old.read(key);
        let target = key;
        if (mine.read(key)) {
          const kind = row.kind === 'record' ? 'record' : 'manual';
          target = kind + ':' + mine.uid();
          mine.change(target, { ...row, kind });
        } else mine.change(key, row);
        if (activeGuest && key === slot(activeGuest.id, activeGuest.level) && !row.done)
          activeKeyToResume = target;
      }
      for (const p of old.progress()) mine.mark(p.id, p.level, p.status);
      if (activeKeyToResume) resume(activeKeyToResume);
    }
    if (!current && opened && !body.dataset.replay) page('home');
    notify();
    startup();
  }
  window.Train = {
    catalog,
    view,
    begin,
    allowReplace,
    start,
    finish,
    touch,
    resume,
    saveAs,
    rename,
    exportFile,
    importFile,
    saved: () => db.list(),
    status: (id, l) => db.status(id, l),
    message: () => db.message(),
    current: () => current,
    user: () => user,
    quickStart: (v) => pref('quick', v) === 'true',
    account,
    help(kind) {
      if (current && (kind === 'hint' || kind === 'answer')) {
        current.assisted = true;
        touch();
      }
    },
    remove(key) {
      if (db.read(key)) db.change(key, null);
    },
    home: () => page('home'),
    route: () => page('route'),
    archive: () => page('archive'),
    library: () => window.openMissionLibrary(),
    hideHome,
  };
  window.addEventListener('load', () => {
    booted = true;
    if (!window.orbitAccount) accountReady = true;
    startup();
  });
  addEventListener('online', () => db.sync());
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => (document.hidden ? flush() : db.sync()));
})();
