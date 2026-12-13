'use strict';

/**
 * Headless DOM-to-MiniProgram host for the full 3D orbital engine (scene3d-core.js).
 *
 * Bridges all 3D rendering, 24-body solar system scenes, automatic camera director,
 * projected screen labels, and settlement cinematics to WeChat Mini Program state.
 */
const physics = require('../../../core/physics.js');
const { createThreeAdapter } = require('../lib/three-adapter.js');
const createScene3D = require('./scene3d-core.js');

const TEX_BASE = '/packages/sim/assets/textures/';
const TEXTURE_IDS = [
  'earth', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto',
  'io', 'europa', 'ganymede', 'callisto', 'enceladus', 'luna', 'phobos', 'rhea', 'titan',
  'iapetus', 'miranda', 'titania', 'oberon', 'triton', 'charon',
];

function buildTextureMap() {
  const map = {};
  for (const id of TEXTURE_IDS) {
    map[id] = TEX_BASE + id + '.jpg';
  }
  return map;
}

function createClassList(onChange) {
  const set = new Set();
  return {
    add(...names) {
      let changed = false;
      for (const n of names) {
        if (n && !set.has(n)) { set.add(n); changed = true; }
      }
      if (changed && onChange) onChange(set);
    },
    remove(...names) {
      let changed = false;
      for (const n of names) {
        if (set.delete(n)) changed = true;
      }
      if (changed && onChange) onChange(set);
    },
    toggle(name, force) {
      const next = force === undefined ? !set.has(name) : !!force;
      const had = set.has(name);
      if (next) set.add(name); else set.delete(name);
      if (next !== had && onChange) onChange(set);
      return next;
    },
    contains(name) {
      return set.has(name);
    },
    toArray() {
      return [...set];
    },
  };
}

function createVirtualElement(id, onMutate) {
  let _text = '';
  let _html = '';
  let _hidden = false;
  let _className = '';
  const _dataset = {};
  const _attrs = {};
  const _style = {
    setProperty(k, v) {
      _style[k] = v;
      if (onMutate) onMutate(id);
    },
    removeProperty(k) {
      delete _style[k];
      if (onMutate) onMutate(id);
    },
  };
  const styleProxy = new Proxy(_style, {
    set(target, prop, value) {
      if (target[prop] !== value) {
        target[prop] = value;
        if (onMutate) onMutate(id);
      }
      return true;
    },
  });
  const datasetProxy = new Proxy(_dataset, {
    set(target, prop, value) {
      if (target[prop] !== value) {
        target[prop] = value;
        if (onMutate) onMutate(id);
      }
      return true;
    },
  });

  const childNodes = id === 'legendBar'
    ? Array.from({ length: 6 }, () => ({ lastChild: { textContent: '' }, textContent: '', hidden: false, classList: createClassList() }))
    : [];

  const el = {
    id,
    title: '',
    disabled: false,
    childElementCount: 0,
    children: childNodes,
    lastChild: { textContent: '' },
    firstChild: { textContent: '' },
    style: styleProxy,
    dataset: datasetProxy,
    classList: createClassList(() => onMutate && onMutate(id)),
    get textContent() { return _text; },
    set textContent(v) {
      const s = String(v == null ? '' : v);
      if (_text !== s) { _text = s; if (onMutate) onMutate(id); }
    },
    get innerHTML() { return _html; },
    set innerHTML(v) {
      const s = String(v == null ? '' : v);
      if (_html !== s) { _html = s; if (onMutate) onMutate(id); }
    },
    get hidden() { return _hidden; },
    set hidden(v) {
      const b = !!v;
      if (_hidden !== b) { _hidden = b; if (onMutate) onMutate(id); }
    },
    get className() { return _className; },
    set className(v) {
      const s = String(v == null ? '' : v);
      if (_className !== s) { _className = s; if (onMutate) onMutate(id); }
    },
    setAttribute(k, v) {
      _attrs[k] = String(v);
      if (onMutate) onMutate(id);
    },
    getAttribute(k) {
      return _attrs[k];
    },
    querySelectorAll() { return []; },
    insertBefore() {},
  };
  return el;
}

function createScene3DHost({ glCanvas, width, height, state, hooks }) {
  const adapter = createThreeAdapter(glCanvas, width, height);
  const PLANET_TEXTURES = buildTextureMap();
  const EARTH_DAY_TEXTURE_URL = PLANET_TEXTURES.earth;

  const elements = new Map();
  let lastSettleSig = '';
  let emittingSettlement = false;
  let lastScaleSig = '';
  let lastBadgeSig = '';
  let lastViewportSig = '';

  const SETTLE_IDS = new Set([
    'settlementHUD', 'settlementFX', 'settleCode', 'settleTitle',
    'settlePhase', 'settleSub', 'settleBar', 'btnSettleFree',
  ]);

  function emitSettlement() {
    if (!hooks.onSettlement || emittingSettlement) return;
    emittingSettlement = true;
    try {
      const hud = getEl('settlementHUD');
      const fx = getEl('settlementFX');
      const bar = getEl('settleBar');
      const payload = {
        visible: !hud.hidden,
        tone: hud.dataset.tone || '',
        code: getEl('settleCode').textContent,
        title: getEl('settleTitle').textContent,
        phase: getEl('settlePhase').textContent,
        sub: getEl('settleSub').textContent,
        barWidth: bar.style.width || '0%',
        freeHidden: getEl('btnSettleFree').hidden,
        fxKind: fx.dataset.fx || '',
        fxActive: fx.classList.contains('on'),
      };
      const sig = JSON.stringify(payload);
      if (sig !== lastSettleSig) {
        lastSettleSig = sig;
        hooks.onSettlement(payload);
      }
    } finally {
      emittingSettlement = false;
    }
  }

  function onElementMutated(id) {
    if (SETTLE_IDS.has(id)) {
      emitSettlement();
      return;
    }
    if (id === 'scale') {
      const el = getEl('scale');
      const sig = `${el.hidden}|${el.textContent}`;
      if (sig !== lastScaleSig) {
        lastScaleSig = sig;
        if (hooks.onScaleButton) hooks.onScaleButton({ hidden: el.hidden, text: el.textContent });
      }
      return;
    }
    if (id === 'simStateBadge') {
      const el = getEl('simStateBadge');
      const sig = `${el.textContent}|${el.className}`;
      if (sig !== lastBadgeSig) {
        lastBadgeSig = sig;
        if (hooks.onStateBadge) hooks.onStateBadge(el.textContent);
      }
      return;
    }
    if (id === 'viewport3d') {
      const vp = getEl('viewport3d');
      const detail = vp.classList.contains('detail');
      const landing = vp.classList.contains('landing');
      const sig = `${detail}|${landing}`;
      if (sig !== lastViewportSig) {
        lastViewportSig = sig;
        if (hooks.onViewportFlags) hooks.onViewportFlags({ detail, landing });
      }
    }
  }

  function getEl(id) {
    if (!elements.has(id)) {
      const el = createVirtualElement(id, onElementMutated);
      elements.set(id, el);
      if (id === 'axisKey' || id === 'settlementHUD') {
        emittingSettlement = true;
        el.hidden = true;
        emittingSettlement = false;
      }
      if (id === 'viewport3d') {
        el.clientWidth = Math.max(1, width);
        el.clientHeight = Math.max(1, height);
      }
    }
    return elements.get(id);
  }

  // Camera preset buttons proxy so setCameraMode() reports active camera mode to page
  const camModes = ['auto', '3d', 'top', 'side', 'follow'];
  const camButtons = camModes.map((cam) => ({
    dataset: { cam },
    setAttribute(k, v) {
      if (k === 'aria-pressed' && (v === true || v === 'true') && hooks.onCameraMode) {
        hooks.onCameraMode(cam);
      }
    },
    className: '',
  }));
  const cameraPresetBar = getEl('cameraPresetBar');
  cameraPresetBar.querySelectorAll = () => camButtons;

  const dom = {
    viewport3d: getEl('viewport3d'),
    labelsOverlay: getEl('labelsOverlay'),
    cameraPresetBar,
    legendTargetItem: getEl('legendTargetItem'),
    simStateBadge: getEl('simStateBadge'),
  };

  const engine = createScene3D({
    THREE: adapter.THREE,
    glCanvas,
    window: adapter.window,
    document: adapter.document,
    Image: adapter.Image,
    requestAnimationFrame: adapter.requestAnimationFrame,
    cancelAnimationFrame: adapter.cancelAnimationFrame,
    physics,
    state,
    dom,
    $: getEl,
    EARTH_DAY_TEXTURE_URL,
    PLANET_TEXTURES,
    callbacks: {
      firstStep: () => hooks.firstStep(),
      stepReady: () => hooks.stepReady(),
      playbackAdvance: (dt) => hooks.playbackAdvance(dt),
      playbackEnd: () => hooks.playbackEnd(),
      pauseSimulation: () => hooks.pauseSimulation(),
      finishSimulation: () => hooks.finishSimulation(),
      updateHUD: () => hooks.updateHUD(),
      showToast: (msg) => hooks.showToast && hooks.showToast(msg),
      onLabels: (labels) => hooks.onLabels && hooks.onLabels(labels),
    },
  });

  function init() {
    engine.threeCtx.shots = [];
    engine.initThreeScene();
    engine.startMainRenderLoop();
  }

  function updateShots(endTime) {
    if (!state.simResult || !state.scenario) {
      engine.threeCtx.shots = [];
      return;
    }
    const isLun = state.scenario.type === 'lunar';
    engine.threeCtx.shots = engine.makeShotList(state.simResult, isLun, endTime);
  }

  function resize(newW, newH, nextDpr) {
    const w = Math.round(Number(newW) || 0);
    const h = Math.round(Number(newH) || 0);
    if (w < 2 || h < 2) return;
    const size = adapter.setSize(w, h, nextDpr);
    dom.viewport3d.clientWidth = size.width;
    dom.viewport3d.clientHeight = size.height;
    if (engine.threeCtx && engine.threeCtx.renderer && typeof engine.threeCtx.renderer.setPixelRatio === 'function') {
      engine.threeCtx.renderer.setPixelRatio(size.pixelRatio);
    }
    engine.resize3D();
  }

  function setShowAxes(show) {
    getEl('axisKey').hidden = !show;
    engine.threeCtx.dirty = true;
    engine.updateSatellite3D();
  }

  function handleTouch(type, wxEvent) {
    adapter.dispatchTouch(type, wxEvent);
    if (engine.threeCtx) engine.threeCtx.dirty = true;
  }

  function markDirty() {
    if (engine.threeCtx) engine.threeCtx.dirty = true;
  }

  return {
    engine,
    threeCtx: engine.threeCtx,
    settlement: engine.settlement,
    init,
    updateShots,
    resize,
    setShowAxes,
    handleTouch,
    markDirty,
    rebuildOrbits: engine.rebuild3DOrbits,
    updateSatellite: engine.updateSatellite3D,
    setCameraMode: engine.setCameraMode,
    resetCamera: engine.resetScenarioCamera,
    zoomBy: engine.zoomBy,
    toggleAltitudeScale: engine.toggleAltitudeScale,
    startSettlement: engine.startSettlement,
    stopSettlement: engine.stopSettlement,
    releaseSettlementCamera: engine.releaseSettlementCamera,
    toggleSettleMute: engine.toggleSettleMute,
    autoCamera: engine.autoCamera,
    currentShot: engine.currentShot,
    dispose: engine.dispose,
  };
}

module.exports = {
  createScene3DHost,
  TEXTURE_IDS,
};
