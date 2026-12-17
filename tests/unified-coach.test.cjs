// Regression tests for the unified guidance & diagnostics dock across L1, L2/L3, and Rover.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');
const { runInNewContext } = require('node:vm');

const rootDir = join(__dirname, '..');
const coachJs = readFileSync(join(rootDir, 'training/coach.js'), 'utf8');
const coachCss = readFileSync(join(rootDir, 'training/coach.css'), 'utf8');
const studioJs = readFileSync(join(rootDir, 'planning/studio.js'), 'utf8');
const studioHtml = readFileSync(join(rootDir, 'planning/studio.html'), 'utf8');

function makeMockDom() {
  const byId = new Map();
  class MockClassList {
    constructor(el) {
      this.el = el;
      this.set = new Set();
    }
    add(...cls) {
      for (const c of cls) {
        if (c) this.set.add(c);
      }
    }
    remove(...cls) {
      for (const c of cls) this.set.delete(c);
    }
    contains(c) {
      return this.set.has(c);
    }
  }
  class MockElement {
    constructor(tagName) {
      this.tagName = String(tagName || 'DIV').toUpperCase();
      this.children = [];
      this.parentElement = null;
      this.dataset = {};
      this.style = {};
      this.attrs = {};
      this.listeners = {};
      this.hidden = false;
      this.open = false;
      this.disabled = false;
      this.value = '';
      this._id = '';
      this._className = '';
      this._text = '';
      this.classList = new MockClassList(this);
    }
    get id() {
      return this._id;
    }
    set id(v) {
      if (this._id && byId.get(this._id) === this) byId.delete(this._id);
      this._id = String(v || '');
      if (this._id) byId.set(this._id, this);
    }
    get className() {
      return this._className;
    }
    set className(v) {
      this._className = String(v || '');
      this.classList.set = new Set(this._className.split(/\s+/).filter(Boolean));
    }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this._text = v == null ? '' : String(v);
      this.children = [];
    }
    get isConnected() {
      return true;
    }
    setAttribute(k, v) {
      if (k === 'id') this.id = v;
      else if (k === 'class') this.className = v;
      else this.attrs[k] = String(v);
    }
    getAttribute(k) {
      return this.attrs[k] ?? null;
    }
    addEventListener(type, fn) {
      (this.listeners[type] ||= []).push(fn);
    }
    click() {
      for (const fn of this.listeners.click || []) fn({ target: this, stopPropagation() {} });
    }
    appendChild(child) {
      if (!child) return child;
      if (child._isFrag) {
        for (const c of child.children.slice()) this.appendChild(c);
        return child;
      }
      child.parentElement = this;
      this.children.push(child);
      return child;
    }
    prepend(child) {
      if (!child) return child;
      child.parentElement = this;
      this.children.unshift(child);
      return child;
    }
    replaceChildren(...nodes) {
      this.children = [];
      this._text = '';
      for (const n of nodes) this.appendChild(n);
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
    querySelectorAll(sel) {
      const out = [];
      const visit = (node) => {
        for (const c of node.children) {
          if (matches(c, sel)) out.push(c);
          visit(c);
        }
      };
      visit(this);
      return out;
    }
    closest() {
      return null;
    }
    scrollIntoView() {}
    getBoundingClientRect() {
      return { top: 20, left: 20, bottom: 50, right: 200, width: 180, height: 30 };
    }
  }
  function matches(el, sel) {
    if (sel.startsWith('#')) return el.id === sel.slice(1);
    if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
    const m = sel.match(/^#([\w-]+)\s+\.([\w-]+)$/);
    if (m) return el.classList.contains(m[2]);
    return false;
  }

  const body = new MockElement('BODY');
  const document = {
    readyState: 'complete',
    body,
    activeElement: body,
    createElement: (tag) => new MockElement(tag),
    createTextNode: (txt) => ({ textContent: String(txt || ''), children: [] }),
    createDocumentFragment: () => ({ _isFrag: true, children: [], appendChild(c) { this.children.push(c); } }),
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => {
      if (sel === '#orbitLab .ol-col-right') return byId.get('ol-col-right') || null;
      if (sel === '#ce3 .panel') return byId.get('ypanel') || null;
      return body.querySelector(sel);
    },
    querySelectorAll: (sel) => body.querySelectorAll(sel),
    addEventListener: () => {},
  };

  return { document, MockElement, byId };
}

function bootCoachInMock({ kind = 'lab', mode = 'guided', level = 'L2', id = 'transfer' } = {}) {
  const { document, MockElement } = makeMockDom();
  const helpCalls = [];
  let activeTask = { id, level, difficulty: 'easy', mode, step: 0 };

  const orbitLab = new MockElement('DIALOG');
  orbitLab.id = 'orbitLab';
  orbitLab.open = kind === 'lab';
  const olRight = new MockElement('SECTION');
  olRight.id = 'ol-col-right';
  olRight.className = 'ol-col-right';
  const olType = new MockElement('SELECT');
  olType.id = 'ol-type';
  olType.value = id === 'transfer' ? 'orbit' : id;
  const olLevel = new MockElement('SELECT');
  olLevel.id = 'ol-level';
  olLevel.value = level;
  const olMsg = new MockElement('DIV');
  olMsg.id = 'ol-msg';
  const olDisturb = new MockElement('DIV');
  olDisturb.id = 'ol-disturb';
  olDisturb.hidden = true;
  const olPlanError = new MockElement('DIV');
  olPlanError.id = 'ol-plan-error';
  olPlanError.hidden = true;
  const olGoal = new MockElement('STRONG');
  olGoal.id = 'ol-goal';
  olGoal.textContent = '目标轨道 600 km';
  orbitLab.appendChild(olRight);
  orbitLab.appendChild(olMsg);
  orbitLab.appendChild(olDisturb);
  orbitLab.appendChild(olPlanError);
  orbitLab.appendChild(olGoal);

  const ce3 = new MockElement('DIALOG');
  ce3.id = 'ce3';
  ce3.open = kind === 'rover';
  const ypanel = new MockElement('DIV');
  ypanel.id = 'ypanel';
  ypanel.className = 'panel';
  const ylockBanner = new MockElement('DIV');
  ylockBanner.id = 'ylockBanner';
  ylockBanner.hidden = true;
  const ylockText = new MockElement('SPAN');
  ylockText.id = 'ylockText';
  const ylockAction = new MockElement('BUTTON');
  ylockAction.id = 'ylockAction';
  const yflowTip = new MockElement('DIV');
  yflowTip.id = 'yflowTip';
  const yphotoDiag = new MockElement('DIV');
  yphotoDiag.id = 'yphotoDiag';
  yphotoDiag.hidden = true;
  ylockBanner.appendChild(ylockText);
  ylockBanner.appendChild(ylockAction);
  ce3.appendChild(ypanel);
  ce3.appendChild(ylockBanner);
  ce3.appendChild(yflowTip);
  ce3.appendChild(yphotoDiag);

  const consoleBay = new MockElement('DIV');
  consoleBay.id = 'consoleBay';
  const hintBox = new MockElement('DIV');
  hintBox.id = 'teachingHintBox';
  const hintText = new MockElement('DIV');
  hintText.id = 'teachingHintText';

  document.body.dataset.trainMode = mode;
  document.body.dataset.trainView = 'guided';
  document.body.appendChild(orbitLab);
  document.body.appendChild(ce3);
  document.body.appendChild(consoleBay);
  document.body.appendChild(hintBox);
  document.body.appendChild(hintText);

  const windowObj = {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: () => {},
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    Train: {
      current: () => activeTask,
      touch: () => {},
      help: (kindArg) => helpCalls.push(kindArg),
      start: (nid, nl, nd, nm) => {
        activeTask = { id: nid, level: nl, difficulty: nd, mode: nm, step: 0 };
      },
    },
  };

  const rafQueue = [];
  let rafSeq = 0;
  const flushRaf = () => {
    while (rafQueue.length) {
      const fn = rafQueue.shift();
      fn();
    }
  };
  const sandbox = {
    window: windowObj,
    document,
    Element: MockElement,
    MutationObserver: class {
      observe() {}
    },
    requestAnimationFrame: (fn) => {
      rafSeq += 1;
      rafQueue.push(fn);
      return rafSeq;
    },
    cancelAnimationFrame: () => {},
    setTimeout,
    clearTimeout,
  };
  sandbox.window.document = document;
  runInNewContext(coachJs, sandbox);
  flushRaf();

  const findByClass = (root, cls) => {
    const res = [];
    const walk = (n) => {
      if (n.classList?.contains(cls)) res.push(n);
      for (const c of n.children || []) walk(c);
    };
    walk(root);
    return res;
  };

  return {
    document,
    window: windowObj,
    host: document.getElementById('trainCoachHost'),
    orbitLab,
    ce3,
    olMsg,
    olDisturb,
    olPlanError,
    ylockBanner,
    ylockText,
    ylockAction,
    yflowTip,
    hintBox,
    hintText,
    helpCalls,
    findByClass,
    flushRaf,
    syncNow: () => {
      windowObj.TrainCoach.sync();
      flushRaf();
    },
  };
}

test('unified coach defaults to compact 1-2 line dock and opens tabs on demand', () => {
  const ctx = bootCoachInMock({ kind: 'lab', mode: 'guided', level: 'L2', id: 'transfer' });
  assert.equal(ctx.document.body.dataset.unifiedCoach, '1');
  assert.equal(ctx.orbitLab.dataset.unifiedCoach, '1');
  assert.equal(ctx.ce3.dataset.unifiedCoach, '1');

  // Default state: compact .tc-dock visible, .tc-drawer absent
  const docks = ctx.findByClass(ctx.host, 'tc-dock');
  const drawers = ctx.findByClass(ctx.host, 'tc-drawer');
  assert.equal(docks.length, 1);
  assert.equal(drawers.length, 0);
  assert.equal(docks[0].dataset.open, 'false');

  // Click '步骤' tab -> drawer opens with steps
  const tabBtns = ctx.findByClass(ctx.host, 'tc-tab-btn');
  assert.equal(tabBtns.length, 3);
  tabBtns[0].click();
  ctx.flushRaf();
  assert.equal(ctx.findByClass(ctx.host, 'tc-drawer').length, 1);
  assert.equal(ctx.findByClass(ctx.host, 'tc-stepper').length, 1);

  // Click '建议' tab -> calls Train.help('hint') and opens hint box
  ctx.findByClass(ctx.host, 'tc-tab-btn')[1].click();
  ctx.flushRaf();
  assert.deepEqual(ctx.helpCalls, ['hint']);
  assert.equal(ctx.findByClass(ctx.host, 'tc-hint-box').length, 1);

  // Click '建议' again -> collapses drawer back to compact dock
  ctx.findByClass(ctx.host, 'tc-tab-btn')[1].click();
  ctx.flushRaf();
  assert.equal(ctx.findByClass(ctx.host, 'tc-drawer').length, 0);
});

test('L2/L3 unified banner resolves priority: plan error > disturbance > status msg', () => {
  const ctx = bootCoachInMock({ kind: 'lab', mode: 'guided', level: 'L3', id: 'meet' });

  ctx.olMsg.textContent = '已预演（名义模型）';
  ctx.olMsg.className = 'ol-status-box is-ok';
  ctx.syncNow();
  assert.equal(ctx.findByClass(ctx.host, 'tc-dock-pill')[0].textContent, '预演达标');
  assert.equal(ctx.findByClass(ctx.host, 'tc-dock-msg')[0].textContent, '已预演（名义模型）');

  // Disturbance overrides status msg
  ctx.olDisturb.hidden = false;
  ctx.olDisturb.textContent = '⚠ 突发任务条件变化 · T+600.0 s';
  ctx.syncNow();
  assert.equal(ctx.findByClass(ctx.host, 'tc-dock-pill')[0].textContent, '条件变化');
  assert.match(ctx.findByClass(ctx.host, 'tc-dock-msg')[0].textContent, /突发任务条件变化/);

  // Plan error overrides disturbance
  ctx.olPlanError.hidden = false;
  ctx.olPlanError.textContent = '• 第 2 步缺少 Δv 参数';
  ctx.syncNow();
  assert.equal(ctx.findByClass(ctx.host, 'tc-dock-pill')[0].textContent, '指令有误');
  assert.equal(ctx.findByClass(ctx.host, 'tc-dock-msg')[0].textContent, '第 2 步缺少 Δv 参数');
});

test('Rover unified banner forwards lock banner and mirrors quick-action click', () => {
  const ctx = bootCoachInMock({ kind: 'rover', mode: 'guided', level: 'remote', id: 'rover' });
  let actionClicked = 0;
  ctx.ylockBanner.hidden = false;
  ctx.ylockText.textContent = '队列已有 2 条待发移动指令，单步执行已锁定。';
  ctx.ylockAction.textContent = '发送 2 条';
  ctx.ylockAction.addEventListener('click', () => {
    actionClicked += 1;
  });
  ctx.syncNow();

  assert.equal(ctx.findByClass(ctx.host, 'tc-dock-pill')[0].textContent, '操作锁定');
  const quickBtn = ctx.findByClass(ctx.host, 'tc-btn-primary')[0];
  assert.equal(quickBtn.textContent, '发送 2 条');
  quickBtn.click();
  assert.equal(actionClicked, 1);
});

test('L1 unified banner strips duplicate goal prefix and preserves independent hint behavior', () => {
  const ctx = bootCoachInMock({ kind: 'l1', mode: 'independent', level: 'L1', id: 'transfer' });
  ctx.hintText.textContent = '目标 600±10 km 圆轨道。调大 B1 正向增量。';
  ctx.syncNow();

  assert.equal(ctx.findByClass(ctx.host, 'tc-dock-msg')[0].textContent, '调大 B1 正向增量。');
  assert.equal(ctx.findByClass(ctx.host, 'tc-tab-btn')[0].textContent, '要点');
  ctx.findByClass(ctx.host, 'tc-tab-btn')[0].click();
  ctx.flushRaf();
  assert.equal(ctx.findByClass(ctx.host, 'tc-ind-list').length, 1);
});

test('CSS absorption preserves #ol-msg accessibility for innerText while hiding clutter', () => {
  // #ol-msg must NOT be display:none so innerText('#ol-msg') keeps returning text
  assert.match(coachCss, /#orbitLab\[data-unified-coach="1"\]\s*:is\(#ol-msg,\s*#ol-disturb,\s*#ol-plan-error\)\s*\{[^}]*clip-path:\s*inset\(50%\)/);
  assert.match(coachCss, /#orbitLab\[data-unified-coach="1"\]\s*#ol-empty-guide\s*:is\(#ol-empty-title,\s*#ol-empty-desc,\s*\.ol-help-note\)\s*\{[^}]*display:\s*none\s*!important/);
  assert.match(coachCss, /body\[data-unified-coach="1"\]\s*#viewport3d\s*#teachingHintBox/);
  assert.match(coachCss, /#ce3\[data-unified-coach="1"\]\s*#yflow/);
  assert.match(coachCss, /body\.minimal:not\(\.cinema\)\s*\.tc-root/);
});

test('L2/L3 command cards collapse timing helper into details.ol-inline-help and keep empty guide actions', () => {
  assert.match(studioJs, /className:\s*'ol-inline-help'/);
  assert.match(studioHtml, /details\.ol-inline-help/);
  assert.match(studioHtml, /id="ol-guide-example"/);
  assert.match(studioHtml, /id="ol-guide-add"/);
});

test('Rover headOk parses 车头偏差 checkmarks and 3d.html keeps 3-zone cockpit invariants', () => {
  const ctx = bootCoachInMock({ kind: 'rover', mode: 'guided', level: 'practice', id: 'rover' });
  const yerror = ctx.document.createElement('div');
  yerror.id = 'yerror';
  yerror.textContent = '停车偏差 0.12 m ✓　车头偏差 1.4° ✓';
  ctx.ce3.appendChild(yerror);
  ctx.syncNow();

  ctx.findByClass(ctx.host, 'tc-tab-btn')[0].click();
  ctx.flushRaf();
  const pills = ctx.findByClass(ctx.host, 'tc-step-pill');
  assert.equal(pills[1].dataset.state, 'done');
  assert.equal(pills[2].dataset.state, 'done');

  const html = readFileSync(join(rootDir, '3d.html'), 'utf8');
  for (const token of [
    'id="ysidecar"',
    'id="ytabs"',
    'id="ydeckBody"',
    'id="ycontrol"',
    'id="ycamera"',
    'id="ylight"',
    'id="yrecSec"',
    'id="ysummary"',
    'id="yfix"',
    'id="ymap"',
    'id="ypanel"',
    'class="yled-grid"',
    'id="ydriveUiSwitch"',
    'id="ydriveStick"',
    'id="yturnDial"',
    'id="ygimbalPad"',
    'class="yreticle"',
    'reveal: revealRoverElement',
    '--r-inst-bg:#edf2f7',
    '--r-inst-lbl:#475569',
    '--r-curve-bg:#f8fafc',
    'isLightTheme',
    "attributeFilter: ['data-theme']",
  ]) {
    assert.ok(html.includes(token), `3d.html missing ${token}`);
  }
});

test('3d.html stays in sync with planning and training bundles', () => {
  execFileSync(process.execPath, [join(rootDir, 'scripts/sync-planning.mjs'), '--check'], { stdio: 'pipe' });
  execFileSync(process.execPath, [join(rootDir, 'scripts/sync-training.mjs'), '--check'], { stdio: 'pipe' });
});
