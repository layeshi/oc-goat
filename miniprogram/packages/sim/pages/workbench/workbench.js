'use strict';

const physics = require('../../../../core/physics.js');
const catalog = require('../../../../core/catalog.js');
const store = require('../../../../core/store.js');
const viewport = require('../../../../core/viewport.js');
const { createScene3DHost } = require('../../engine/scene3d-host.js');
const vm = require('./viewmodel.js');
const { drawChart, drawPrincipleDiagram } = require('./charts.js');

const {
  MU, RE, MOON_MU, MOON_R, standardAir,
  generateVerifiedScenario, createLesson1Scenario,
  resolveAndSimulate, initialPlan, canSimplify,
  planeCommand, solvePerilune, solvePlanetaryAim, planetaryCaptureBrake,
  missionFields,
} = physics;

const SPEEDS = [10, 100, 300, 1000];
const CAM_MODES = [
  { id: 'auto', label: '导播' },
  { id: '3d', label: '3D' },
  { id: 'top', label: '俯视' },
  { id: 'side', label: '侧视' },
  { id: 'follow', label: '跟随' },
];

Page({
  data: {
    ready: false,
    cinema: false,
    layoutClass: 'vp-portrait',
    pageStyle: '',
    isSplit: false,
    isShort: false,
    stageCollapsed: false,
    activeTab: 'console', // console | telemetry | analysis | debrief
    debriefDot: false,
    showPrinciple: false,
    showAnswer: false,
    constraintsExpanded: true,
    principleQuizChoice: '',
    principleFolds: { prompts: false, quiz: false, formulas: false },
    showAxes: false,
    showRef: false,
    showPicker: false,
    showSeedModal: false,
    seedInputVal: '',
    pickerGroups: [],
    difficulties: catalog.DIFFICULTIES,
    speeds: SPEEDS,
    camModes: CAM_MODES,
    cameraMode: 'auto',
    playbackSpeed: 300,
    simStatus: 'planning',
    simTime: 0,
    deadlineSec: 5400,
    stateBadge: '规划模式',
    scaleBtn: { hidden: false, text: '示意高度 3×' },
    viewportFlags: { detail: false, landing: false },
    labels: [],
    settlement: {
      visible: false,
      tone: '',
      code: '',
      title: '',
      phase: '',
      sub: '',
      barWidth: '0%',
      freeHidden: true,
      fxKind: '',
      fxActive: false,
    },
    settleMuted: false,

    // Derived ViewModels
    header: {},
    telemetry: null,
    editor: { kind: 'empty' },
    teaching: { hint: '', chartType: 'none', statCards: [], factBar: '' },
    diagnostics: [],
    briefing: null,
    debrief: null,
    constraintsCard: null,
    principle: null,
    refAnswer: null,
    burnTicks: [],
    airDraft: null,
    airExpanded: false,
  },

  onLoad(options) {
    this._state = {
      control: store.lastControl || 'basic',
      savedPlan: null,
      mode: (options && options.mode) === 'practice' ? 'practice' : 'lesson',
      scenarioType: (options && options.type) || store.lastScenarioType || 'transfer',
      lessonStage: 1,
      difficulty: (options && options.difficulty) || store.lastDifficulty || 'easy',
      scenario: null,
      burns: [],
      selectedBurnId: null,
      activeTab: 'console',
      simResult: null,
      simStatus: 'planning',
      simTime: 0,
      playbackSpeed: 300,
      showReference: false,
      cameraMode: 'auto',
      moonView: false,
      planetCloseView: false,
      selectedBodies: Object.assign({ planet: 'mars', moon: 'europa' }, store.selectedBodies),
      holdAtGates: false,
      rafId: null,
      fineZoom: false,
      pendingTargetKm: null,
    };

    if (options && options.body && (this._state.scenarioType === 'planet' || this._state.scenarioType === 'moon')) {
      this._state.selectedBodies[this._state.scenarioType] = options.body;
    }

    this._host = null;
    this._chartCtx = null;
    this._chartSize = { w: 300, h: 120 };
    this._lastHudPush = 0;
    this._resizeTimers = [];
    this._lastGlMeasure = null;
    this._applyViewport(viewport.getCurrentViewport(), false);
    this._offResize = viewport.bindWindowResize((vp) => this._applyViewport(vp, true));

    // Build quick switcher catalog
    const pickerGroups = catalog.MISSION_GROUPS.map((g) => ({
      id: g.id,
      label: g.label,
      items: g.types.map((t) => ({
        type: t,
        name: physics.SCENARIO_META[t].name,
        short: physics.SCENARIO_META[t].short,
        badge: catalog.MISSION_GUIDE[t].badge,
        accent: catalog.MISSION_GUIDE[t].accent,
      })),
    }));
    this.setData({ pickerGroups });

    // Load initial scenario (resuming saved draft if matching)
    if (this._state.mode === 'lesson') {
      const saved = store.getModeSnapshot('lesson');
      if (saved && saved.scenario) {
        this._applySnapshot(saved, 'lesson');
      } else {
        this._loadLessonMode(1, true);
      }
    } else {
      const draft = store.getDraft(this._state.scenarioType);
      const wantBody = options && options.body;
      if (draft && draft.scenario && (!wantBody || draft.scenario.bodyId === wantBody)) {
        this._applySnapshot(draft, 'practice');
      } else {
        this._loadPracticeMode(
          this._state.scenarioType,
          this._state.difficulty,
          (options && options.seed) || null,
          wantBody || this._state.selectedBodies[this._state.scenarioType],
          true
        );
      }
    }
  },

  onReady() {
    this._initWebGL();
  },

  onShow() {
    this._applyViewport(viewport.getCurrentViewport(), true);
  },

  onResize(res) {
    this._applyViewport(viewport.getCurrentViewport(res), true);
  },

  onHide() {
    this._saveCurrentDraft();
    if (this._state && this._state.simStatus === 'running') {
      this._pauseSimulation();
    }
  },

  onUnload() {
    this._saveCurrentDraft();
    this._clearResizeTimers();
    if (this._offResize) {
      this._offResize();
      this._offResize = null;
    }
    if (this._host) {
      this._host.dispose();
      this._host = null;
    }
  },

  _clearResizeTimers() {
    if (!this._resizeTimers) return;
    for (const id of this._resizeTimers) clearTimeout(id);
    this._resizeTimers = [];
  },

  _applyViewport(vp, shouldResize) {
    if (!vp) return;
    if (typeof console !== 'undefined' && console.info) {
      const sig = `${vp.width}x${vp.height}/${vp.screenWidth}x${vp.screenHeight}/${vp.layoutClass}`;
      if (sig !== this._lastVpLogSig) {
        this._lastVpLogSig = sig;
        console.info('[viewport]', sig, vp.isWindowConstrained ? '(OS/WeChat constrained)' : '');
      }
    }
    const nextCollapsed = vp.isShort ? this.data.stageCollapsed : false;
    const changed = (
      vp.layoutClass !== this.data.layoutClass ||
      vp.pageStyle !== this.data.pageStyle ||
      vp.isSplit !== this.data.isSplit ||
      vp.isShort !== this.data.isShort ||
      nextCollapsed !== this.data.stageCollapsed
    );
    if (changed) {
      this.setData({
        layoutClass: vp.layoutClass,
        pageStyle: vp.pageStyle,
        isSplit: vp.isSplit,
        isShort: vp.isShort,
        stageCollapsed: nextCollapsed,
      }, () => {
        if (shouldResize) this._scheduleViewportResize();
      });
    } else if (shouldResize) {
      this._scheduleViewportResize();
    }
  },

  // -------------------------------------------------------------------------
  // WebGL & 2D Chart Canvas Initialization
  // -------------------------------------------------------------------------
  _initWebGL() {
    const query = wx.createSelectorQuery().in(this);
    query
      .select('#glCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) {
          wx.showToast({ title: 'WebGL 画布初始化失败', icon: 'none' });
          return;
        }
        const glCanvas = res[0].node;
        const w = Math.max(1, res[0].width || 375);
        const h = Math.max(1, res[0].height || 260);
        const dpr = viewport.getCurrentViewport().pixelRatio;
        glCanvas.width = Math.round(w * dpr);
        glCanvas.height = Math.round(h * dpr);
        this._lastGlMeasure = { w: Math.round(w), h: Math.round(h), dpr };

        this._host = createScene3DHost({
          glCanvas,
          width: w,
          height: h,
          state: this._state,
          hooks: {
            firstStep: () => vm.firstStepOf(this._state),
            stepReady: () => vm.stepReadyOf(this._state),
            playbackAdvance: (dt) => this._playbackAdvance(dt),
            playbackEnd: () => this._playbackEnd(),
            pauseSimulation: () => this._pauseSimulation(),
            finishSimulation: () => this._finishSimulation(),
            updateHUD: () => this._syncTelemetryThrottled(false),
            showToast: (msg) => this._toast(msg),
            onLabels: (labels) => this.setData({ labels }),
            onSettlement: (settlement) => this.setData({ settlement }),
            onScaleButton: (scaleBtn) => this.setData({ scaleBtn }),
            onStateBadge: (stateBadge) => this.setData({ stateBadge }),
            onCameraMode: (cameraMode) => this.setData({ cameraMode }),
            onViewportFlags: (viewportFlags) => this.setData({ viewportFlags }),
          },
        });

        this._host.init();
        this._host.updateShots(this._playbackEnd());
        this._host.rebuildOrbits();
        this._host.resetCamera();
        this._host.updateSatellite();
        this.setData({ ready: true });
        this._syncAllUI();
        this._scheduleViewportResize();
      });
  },

  _measureAndResizeGL() {
    if (!this._host) return;
    const query = wx.createSelectorQuery().in(this);
    query
      .select('#glCanvas')
      .fields({ size: true })
      .exec((res) => {
        if (!res || !res[0] || !this._host) return;
        const w = Math.round(res[0].width || 0);
        const h = Math.round(res[0].height || 0);
        if (w < 2 || h < 2) return;
        const dpr = viewport.getCurrentViewport().pixelRatio;
        const prev = this._lastGlMeasure;
        if (!prev || prev.w !== w || prev.h !== h || prev.dpr !== dpr) {
          this._lastGlMeasure = { w, h, dpr };
          this._host.resize(w, h, dpr);
        }
      });
  },

  _scheduleViewportResize() {
    this._clearResizeTimers();
    const run = () => {
      this._measureAndResizeGL();
      if (this.data.activeTab === 'telemetry') {
        this._renderChartIfVisible();
      }
      if (this.data.showPrinciple) {
        this._renderPrincipleCanvasIfVisible();
      }
    };
    this._resizeTimers.push(setTimeout(run, 60));
    this._resizeTimers.push(setTimeout(run, 260));
  },

  _renderPrincipleCanvasIfVisible() {
    if (!this.data.showPrinciple || !this.data.principle || !this.data.principle.diagram) return;
    const diagram = this.data.principle.diagram;
    const query = wx.createSelectorQuery().in(this);
    query
      .select('#principleCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const w = Math.max(120, res[0].width || 300);
        const h = Math.max(70, res[0].height || 108);
        const dpr = Math.min((wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : 2) || 2, 2);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.scale(dpr, dpr);
        drawPrincipleDiagram(ctx, w, h, diagram);
        ctx.restore();
      });
  },

  _renderChartIfVisible() {
    const chartType = this.data.teaching && this.data.teaching.chartType;
    if (this.data.activeTab !== 'telemetry' || !chartType || chartType === 'none') return;
    const query = wx.createSelectorQuery().in(this);
    query
      .select('#chartCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const w = Math.max(100, res[0].width || 300);
        const h = Math.max(80, res[0].height || 120);
        const dpr = Math.min((wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : 2) || 2, 2);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.scale(dpr, dpr);
        drawChart(ctx, w, h, chartType, this._state);
        ctx.restore();
        this._chartSize = { w, h };
      });
  },

  // -------------------------------------------------------------------------
  // Scenario Loading, Snapshots & Simulation Lifecycle
  // -------------------------------------------------------------------------
  _snapshotPlan() {
    const st = this._state;
    return {
      mode: st.mode,
      scenarioType: st.scenarioType,
      lessonStage: st.lessonStage,
      difficulty: st.difficulty,
      control: st.control,
      scenario: st.scenario,
      burns: st.burns.map((b) => Object.assign({}, b)),
      savedPlan: st.savedPlan ? st.savedPlan.map((b) => Object.assign({}, b)) : null,
      selectedBurnId: st.selectedBurnId,
    };
  },

  _saveCurrentDraft() {
    const st = this._state;
    if (!st || !st.scenario) return;
    const snap = this._snapshotPlan();
    if (st.mode === 'lesson') {
      store.saveModeSnapshot('lesson', snap);
    } else {
      store.saveDraft(st.scenarioType, snap);
      store.saveModeSnapshot('practice', snap);
    }
  },

  _applySnapshot(snap, mode) {
    if (this._host) this._host.stopSettlement(false);
    Object.assign(this._state, snap, {
      mode,
      simStatus: 'planning',
      simTime: 0,
      showReference: false,
      planetCloseView: false,
      moonView: false,
      fineZoom: false,
      pendingTargetKm: null,
    });
    if ((snap.scenarioType === 'planet' || snap.scenarioType === 'moon') && snap.scenario && snap.scenario.bodyId) {
      this._state.selectedBodies[snap.scenarioType] = snap.scenario.bodyId;
    }
    this._recomputeAll();
    if (this._host) this._host.resetCamera();
    this._syncAllUI();
    this._updateNavTitle();
  },

  _loadLessonMode(stage = 1, syncUI = true) {
    if (this._host) this._host.stopSettlement(false);
    const st = this._state;
    const keepPrinciple = st.mode === 'lesson' && this.data.showPrinciple;
    st.mode = 'lesson';
    st.scenarioType = 'transfer';
    st.lessonStage = stage;
    st.scenario = createLesson1Scenario();
    if (stage === 1) {
      st.burns = [{ id: 'b1', timingMode: 'now', customTime: 0, dvT: 0, dvR: 0, dvN: 0 }];
      st.selectedBurnId = 'b1';
    } else if (stage === 2) {
      const b1 = st.burns[0] || { id: 'b1', timingMode: 'now', customTime: 0, dvT: 58, dvR: 0, dvN: 0 };
      st.burns = [b1, { id: 'b2', timingMode: 'apogee', customTime: 0, dvT: 0, dvR: 0, dvN: 0 }];
      st.selectedBurnId = 'b2';
    }
    st.savedPlan = null;
    st.simStatus = 'planning';
    st.simTime = 0;
    st.showReference = false;
    st.fineZoom = false;
    st.pendingTargetKm = null;
    this._recomputeAll();
    if (this._host) this._host.resetCamera();
    if (syncUI) {
      this.setData({ showAnswer: false, showPrinciple: keepPrinciple, principleQuizChoice: '', debriefDot: false, activeTab: 'console' });
      this._syncAllUI();
    }
    this._updateNavTitle();
  },

  _loadPracticeMode(type, difficulty, customSeed = null, bodyId = null, syncUI = true) {
    if (this._host) this._host.stopSettlement(false);
    const st = this._state;
    const sameType = st.mode === 'practice' && st.scenarioType === type;
    const keepPrinciple = sameType && this.data.showPrinciple;
    const useBody = (type === 'planet' || type === 'moon')
      ? (bodyId || st.selectedBodies[type] || (type === 'planet' ? 'mars' : 'europa'))
      : null;

    const seed = customSeed
      ? customSeed.toUpperCase()
      : `${type.slice(0, 3).toUpperCase()}-${difficulty[0].toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const sc = generateVerifiedScenario(type, difficulty, seed, useBody);
    if (!sc) {
      this._toast('未能生成有效题目，请重试');
      return false;
    }

    st.mode = 'practice';
    st.scenarioType = type;
    st.difficulty = difficulty;
    if (useBody) {
      st.selectedBodies[type] = useBody;
      store.selectedBodies[type] = useBody;
    }
    st.scenario = sc;
    st.burns = initialPlan(sc, st.control);
    st.savedPlan = null;
    st.selectedBurnId = st.burns[0].id;
    st.simStatus = 'planning';
    st.simTime = 0;
    st.showReference = false;
    st.moonView = false;
    st.planetCloseView = false;
    st.fineZoom = false;
    st.pendingTargetKm = null;
    st.playbackSpeed = type === 'docking' || type === 'reentry' ? 10 : type === 'landing' ? 1 : (type === 'lunar' || type === 'freeReturn' || type === 'planet' || type === 'moon' || type === 'l1' || type === 'geo' || type === 'constellation') ? 1000 : 300;

    store.lastDifficulty = difficulty;
    store.lastScenarioType = type;
    store.persistPrefs();

    this._recomputeAll();
    if (this._host) this._host.resetCamera();
    if (syncUI) {
      this.setData({ showAnswer: false, showPrinciple: keepPrinciple, principleQuizChoice: '', debriefDot: false, activeTab: 'console' });
      this._syncAllUI();
    }
    this._updateNavTitle();
    return true;
  },

  _updateNavTitle() {
    const sc = this._state.scenario;
    if (!sc) return;
    const title = this._state.mode === 'lesson'
      ? '引导课程 · 霍曼转移'
      : vm.isPlanetaryType(sc.type)
      ? `${physics.SCENARIO_META[sc.type].short} · ${sc.body.name}`
      : physics.SCENARIO_META[sc.type].name;
    wx.setNavigationBarTitle({ title });
  },

  _recomputeAll() {
    const st = this._state;
    st.simResult = resolveAndSimulate(st.scenario, st.burns);
    if (this._host) {
      this._host.updateShots(this._playbackEnd());
      this._host.rebuildOrbits();
      this._host.updateSatellite();
      this._host.markDirty();
    }
  },

  _beginEdit() {
    const st = this._state;
    if (this._host && this._host.settlement.active) this._host.stopSettlement(false);
    if (st.simStatus !== 'planning') {
      st.simStatus = 'planning';
      st.simTime = 0;
    }
    if (this.data.debriefDot) this.setData({ debriefDot: false });
  },

  _playbackEnd() {
    const st = this._state;
    const r = st.simResult;
    if (!r) return st.scenario ? st.scenario.deadlineSec : 1;
    if (st.scenario.type === 'docking' || st.scenario.type === 'reentry' || vm.isMissionType(st.scenario.type)) {
      return r.endTime;
    }
    if (st.scenario.type === 'lunar' || vm.isPlanetaryType(st.scenario.type)) {
      return r.endTime;
    }
    return r.entryEvent ? r.entryEvent.time : st.scenario.deadlineSec;
  },

  _playbackAdvance(dtReal) {
    const st = this._state;
    const sc = st.scenario;
    let rate = st.playbackSpeed;
    if (sc.type === 'landing') rate = Math.min(rate, 4);
    else if (sc.type === 'asteroid') rate = Math.min(rate, 25);
    else if (sc.type === 'docking') {
      const live = st.simResult.stateAt(st.simTime);
      const i = st.simResult.phases.indexOf(live.stage);
      rate = i >= 6 ? Math.min(rate, 4) : i >= 4 ? Math.min(rate, 10) : Math.min(rate, 30);
    } else if (sc.type === 'reentry') {
      const live = st.simResult.stateAt(st.simTime);
      if (st.simResult.entryEvent && live.t >= st.simResult.entryEvent.time - 20) {
        rate = Math.min(rate, 20);
      }
    }
    if (this._host && this._host.autoCamera()) {
      const shot = this._host.currentShot();
      if (shot && shot.rate) rate = Math.min(rate, shot.rate);
    }
    return dtReal * rate;
  },

  _startSimulation() {
    const st = this._state;
    if (this._host && this._host.settlement.active) this._host.stopSettlement(false);
    if (st.simStatus === 'finished' || st.simTime >= this._playbackEnd() - 0.5) {
      st.simTime = 0;
    }
    st.simStatus = 'running';
    if (this._host) this._host.markDirty();
    this._syncAllUI();
  },

  _pauseSimulation() {
    const st = this._state;
    if (st.simStatus === 'running') {
      st.simStatus = 'paused';
    }
    this._syncAllUI();
  },

  _resetToPlanning() {
    const st = this._state;
    if (this._host) this._host.stopSettlement(false);
    st.simStatus = 'planning';
    st.simTime = 0;
    this._recomputeAll();
    if (this._host) this._host.resetCamera();
    this.setData({ debriefDot: false });
    this._syncAllUI();
  },

  _finishSimulation() {
    const st = this._state;
    st.simStatus = 'finished';
    st.simTime = this._playbackEnd();
    if (st.mode === 'lesson' && st.lessonStage === 2 && st.simResult && st.simResult.passed) {
      st.lessonStage = 3;
    }
    if (this._host) {
      this._host.updateSatellite();
      this._host.startSettlement();
    }
    this.setData({ debriefDot: true, activeTab: 'debrief' });
    this._syncAllUI();
  },

  // -------------------------------------------------------------------------
  // State -> ViewModel Sync (Full & Throttled)
  // -------------------------------------------------------------------------
  _syncTelemetryThrottled(force = false) {
    const now = Date.now();
    if (!force && now - this._lastHudPush < 65) return;
    this._lastHudPush = now;
    const st = this._state;
    const telemetry = vm.buildTelemetry(st);
    const constraintsCard = vm.buildConstraintsCard(st);
    this.setData({
      telemetry,
      constraintsCard,
      simTime: Math.round(st.simTime),
      simStatus: st.simStatus,
    });
    if (this.data.activeTab === 'telemetry') {
      this._renderChartIfVisible();
    }
  },

  _syncAllUI() {
    const st = this._state;
    const telemetry = vm.buildTelemetry(st);
    const editor = vm.buildEditorModel(st);
    const teaching = vm.buildTeachingAndStats(st);
    const diagnostics = vm.buildDiagnostics(st);
    const briefing = vm.buildBriefing(st);
    const debrief = vm.buildDebrief(st);
    const constraintsCard = vm.buildConstraintsCard(st);
    const principle = this.data.showPrinciple
      ? vm.buildPrincipleGuideVM(st, this.data.principleQuizChoice)
      : this.data.principle;
    const refAnswer = this.data.showAnswer ? vm.buildReferenceAnswer(st) : this.data.refAnswer;
    const burnTicks = vm.buildBurnTicks(st);
    const header = vm.buildHeaderMeta(st);

    const patch = {
      header,
      telemetry,
      editor,
      teaching,
      diagnostics,
      briefing,
      debrief,
      constraintsCard,
      burnTicks,
      simStatus: st.simStatus,
      simTime: Math.round(st.simTime),
      deadlineSec: Math.max(1, Math.round(st.scenario ? st.scenario.deadlineSec : 5400)),
      playbackSpeed: st.playbackSpeed,
      cameraMode: st.cameraMode,
      showRef: st.showReference,
    };
    if (principle) patch.principle = principle;
    if (refAnswer) patch.refAnswer = refAnswer;
    if (editor.kind === 'return' && editor.airFields.length && !this.data.airDraft) {
      const draft = {};
      for (const f of editor.airFields) draft[f.key] = String(f.value);
      patch.airDraft = draft;
    }

    this._lastHudPush = Date.now();
    this.setData(patch, () => {
      if (this.data.activeTab === 'telemetry') {
        this._renderChartIfVisible();
      }
      if (this.data.showPrinciple) {
        this._renderPrincipleCanvasIfVisible();
      }
    });
  },

  _toast(title) {
    wx.showToast({ title: String(title), icon: 'none', duration: 2200 });
  },

  // -------------------------------------------------------------------------
  // Touch Gestures on WebGL Canvas
  // -------------------------------------------------------------------------
  onGlTouchStart(e) { if (this._host) this._host.handleTouch('touchstart', e); },
  onGlTouchMove(e) { if (this._host) this._host.handleTouch('touchmove', e); },
  onGlTouchEnd(e) { if (this._host) this._host.handleTouch('touchend', e); },

  // -------------------------------------------------------------------------
  // Header, Mode, Difficulty, Body & Scenario Picker Events
  // -------------------------------------------------------------------------
  onToggleMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (!mode || mode === this._state.mode) return;
    this._saveCurrentDraft();
    this.setData({ showPrinciple: false, showAnswer: false, principleQuizChoice: '' });
    if (mode === 'lesson') {
      const saved = store.getModeSnapshot('lesson');
      if (saved && saved.scenario) this._applySnapshot(saved, 'lesson');
      else this._loadLessonMode(1);
    } else {
      const saved = store.getModeSnapshot('practice');
      if (saved && saved.scenario) this._applySnapshot(saved, 'practice');
      else this._loadPracticeMode(this._state.scenarioType, this._state.difficulty);
    }
  },

  onRestartLesson() {
    this._loadLessonMode(1);
  },

  onOpenPicker() {
    if (this._state.simStatus === 'running') this._pauseSimulation();
    this.setData({ showPicker: true });
  },

  onClosePicker() {
    this.setData({ showPicker: false });
  },

  onPickScenario(e) {
    const type = e.currentTarget.dataset.type;
    if (!type) return;
    this._saveCurrentDraft();
    this.setData({ showPicker: false, showPrinciple: false, showAnswer: false, principleQuizChoice: '' });
    if (this._state.mode === 'practice' && this._state.scenarioType === type) return;
    const draft = store.getDraft(type);
    if (draft && draft.scenario) {
      this._applySnapshot(draft, 'practice');
      this._updateNavTitle();
    } else {
      this._loadPracticeMode(type, this._state.difficulty);
    }
  },

  onSelectBody(e) {
    const bodyId = e.currentTarget.dataset.body;
    if (!bodyId || !this._state.scenario || bodyId === this._state.scenario.bodyId) return;
    this._loadPracticeMode(this._state.scenarioType, this._state.difficulty, null, bodyId);
  },

  onSelectDifficulty(e) {
    const diff = e.currentTarget.dataset.diff;
    if (!diff || diff === this._state.difficulty) return;
    this._loadPracticeMode(this._state.scenarioType, diff, null, this._state.scenario.bodyId);
  },

  onNewRandomMission() {
    const st = this._state;
    this._loadPracticeMode(st.scenarioType, st.difficulty, null, st.scenario && st.scenario.bodyId);
    this._toast('已生成新随机题目');
  },

  onOpenSeedModal() {
    this.setData({
      showSeedModal: true,
      seedInputVal: this._state.scenario ? this._state.scenario.seed : '',
    });
  },

  onCloseSeedModal() {
    this.setData({ showSeedModal: false });
  },

  onSeedInput(e) {
    this.setData({ seedInputVal: e.detail.value });
  },

  onConfirmSeed() {
    const val = (this.data.seedInputVal || '').trim();
    if (!val) return this._toast('请输入题号');
    const st = this._state;
    if (this._loadPracticeMode(st.scenarioType, st.difficulty, val, st.scenario && st.scenario.bodyId)) {
      this.setData({ showSeedModal: false });
      this._toast(`已载入题号 ${val.toUpperCase()}`);
    }
  },

  onSwitchControl(e) {
    const control = e.currentTarget.dataset.control;
    const st = this._state;
    if (!control || control === st.control || st.mode === 'lesson') return;
    st.control = control;
    store.lastControl = control;
    store.persistPrefs();
    if (control === 'basic' && !canSimplify(st.scenario, st.burns)) {
      st.savedPlan = st.burns.map((b) => Object.assign({}, b));
    }
    this._syncAllUI();
  },

  onResetBasicPlan() {
    const st = this._state;
    this._beginEdit();
    st.burns = initialPlan(st.scenario, 'basic');
    st.selectedBurnId = st.burns[0].id;
    st.savedPlan = null;
    this._recomputeAll();
    this._syncAllUI();
  },

  onTogglePrinciple() {
    const next = !this.data.showPrinciple;
    const principle = next ? vm.buildPrincipleGuideVM(this._state, this.data.principleQuizChoice) : this.data.principle;
    this.setData({ showPrinciple: next, showAnswer: next ? false : this.data.showAnswer, principle }, () => {
      if (next) this._renderPrincipleCanvasIfVisible();
    });
  },

  onClosePrinciple() {
    if (this.data.showPrinciple) this.setData({ showPrinciple: false });
  },

  onSwitchToPrinciple() {
    const principle = vm.buildPrincipleGuideVM(this._state, this.data.principleQuizChoice);
    this.setData({ showPrinciple: true, showAnswer: false, principle }, () => {
      this._renderPrincipleCanvasIfVisible();
    });
  },

  onOpenPrincipleFromDebrief() {
    this.onSwitchToPrinciple();
  },

  onSettlePrinciple() {
    this.onSwitchToPrinciple();
  },

  onToggleConstraintsCard() {
    this.setData({ constraintsExpanded: !this.data.constraintsExpanded });
  },

  onTogglePrincipleFold(e) {
    const fold = e.currentTarget.dataset.fold;
    if (!fold) return;
    const nextFolds = Object.assign({}, this.data.principleFolds);
    nextFolds[fold] = !nextFolds[fold];
    this.setData({ principleFolds: nextFolds });
  },

  onSelectPrincipleQuiz(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    const principle = vm.buildPrincipleGuideVM(this._state, id);
    const nextFolds = Object.assign({}, this.data.principleFolds, { quiz: true });
    this.setData({ principleQuizChoice: id, principleFolds: nextFolds, principle });
  },

  onToggleAnswer() {
    const next = !this.data.showAnswer;
    const refAnswer = next ? vm.buildReferenceAnswer(this._state) : this.data.refAnswer;
    this.setData({ showAnswer: next, showPrinciple: next ? false : this.data.showPrinciple, refAnswer });
  },

  onOpenGuide() {
    wx.navigateTo({ url: '/pages/guide/guide' });
  },

  // -------------------------------------------------------------------------
  // Viewport Camera, Tools & Settlement Actions
  // -------------------------------------------------------------------------
  onSelectCamera(e) {
    const cam = e.currentTarget.dataset.cam;
    if (!cam || !this._host) return;
    if (this._host.settlement.active && this._host.settlement.cameraLock) {
      this._host.releaseSettlementCamera();
    }
    this._host.setCameraMode(cam, true);
    this.setData({ cameraMode: cam });
  },

  onToggleRef() {
    const st = this._state;
    st.showReference = !st.showReference;
    if (st.showReference && this._host && this._host.settlement.active) {
      this._host.stopSettlement(true);
    }
    if (this._host) {
      this._host.rebuildOrbits();
      this._host.markDirty();
    }
    this.setData({ showRef: st.showReference });
    this._toast(st.showReference ? '已叠加参考轨道' : '已隐藏参考轨道');
  },

  onToggleAxes() {
    const next = !this.data.showAxes;
    this.setData({ showAxes: next });
    if (this._host) this._host.setShowAxes(next);
  },

  onZoomIn() { if (this._host) this._host.zoomBy(0.8); },
  onZoomOut() { if (this._host) this._host.zoomBy(1.25); },
  onRecenter() {
    if (!this._host) return;
    if (this._host.settlement.active) this._host.stopSettlement(false);
    this._host.resetCamera();
  },

  onToggleScale() {
    if (this._host) this._host.toggleAltitudeScale();
  },

  onToggleCinema() {
    const nextCinema = !this.data.cinema;
    const patch = { cinema: nextCinema };
    if (nextCinema && this.data.stageCollapsed) patch.stageCollapsed = false;
    this.setData(patch, () => this._scheduleViewportResize());
  },

  onToggleStageCollapse() {
    this.setData({ stageCollapsed: !this.data.stageCollapsed }, () => this._scheduleViewportResize());
  },

  onSettleMute() {
    if (!this._host) return;
    const muted = this._host.toggleSettleMute();
    this.setData({ settleMuted: muted });
  },

  onSettleReplay() {
    if (this._host) this._host.startSettlement();
  },

  onSettleFree() {
    if (this._host) this._host.releaseSettlementCamera();
  },

  // -------------------------------------------------------------------------
  // Transport & Playback Controls
  // -------------------------------------------------------------------------
  onPlayOrPause() {
    if (this._state.simStatus === 'running') this._pauseSimulation();
    else this._startSimulation();
  },

  onResetSim() {
    this._resetToPlanning();
  },

  onFinishSim() {
    this._finishSimulation();
  },

  onSelectSpeed(e) {
    const speed = Number(e.currentTarget.dataset.speed);
    if (!speed) return;
    this._state.playbackSpeed = speed;
    this.setData({ playbackSpeed: speed });
  },

  onScrubChanging(e) {
    this._seekTo(Number(e.detail.value));
  },

  onScrubChange(e) {
    this._seekTo(Number(e.detail.value));
  },

  _seekTo(t) {
    const st = this._state;
    const end = this._playbackEnd();
    const clamped = Math.max(0, Math.min(end, t));
    if (this._host && this._host.settlement.active) this._host.stopSettlement(false);
    st.simTime = clamped;
    if (clamped >= end - 0.01 && st.simStatus !== 'planning') {
      this._finishSimulation();
      return;
    }
    if (st.simStatus === 'running' || st.simStatus === 'finished') st.simStatus = 'paused';
    else if (clamped > 0 && st.simStatus === 'planning') st.simStatus = 'paused';
    if (this._host) {
      this._host.updateSatellite();
      this._host.markDirty();
    }
    this._syncTelemetryThrottled(true);
  },

  onDockStepTap(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    const r = this._state.simResult;
    if (!r || !r.phases || !r.phases[idx]) return;
    if (this._host) this._host.stopSettlement(false);
    this._state.simTime = r.phases[idx].t0;
    this._state.simStatus = 'paused';
    if (this._host) {
      this._host.updateSatellite();
      this._host.markDirty();
    }
    this._syncAllUI();
  },

  onReturnEventTap(e) {
    const t = Number(e.currentTarget.dataset.time);
    if (!Number.isFinite(t)) return;
    if (t >= this._state.simResult.endTime - 0.1) {
      this._finishSimulation();
      return;
    }
    this._seekTo(t);
  },

  onChartTap(e) {
    const chartType = this.data.teaching && this.data.teaching.chartType;
    if (chartType !== 'altitude' && chartType !== 'debris') return;
    const query = wx.createSelectorQuery().in(this);
    query.select('#chartCanvas').boundingClientRect((rect) => {
      if (!rect || rect.width <= 0) return;
      const x = (e.detail.x || 0) - rect.left;
      const padL = 38;
      const padR = 12;
      const frac = Math.max(0, Math.min(1, (x - padL) / Math.max(10, rect.width - padL - padR)));
      this._seekTo(frac * this._state.scenario.deadlineSec);
    }).exec();
  },

  // -------------------------------------------------------------------------
  // Bottom Deck Tab Switching
  // -------------------------------------------------------------------------
  onTabTap(e) {
    const tab = e.currentTarget.dataset.tab;
    if (!tab || tab === this.data.activeTab) return;
    this._state.activeTab = tab;
    const patch = { activeTab: tab };
    if (tab === 'debrief') patch.debriefDot = false;
    this.setData(patch, () => {
      if (tab === 'telemetry') this._renderChartIfVisible();
    });
  },

  // -------------------------------------------------------------------------
  // Editor Controls: Basic, Mission, Return, Dock & Advanced Multi-Burn
  // -------------------------------------------------------------------------
  onMissionSlider(e) {
    const { key, scale } = e.currentTarget.dataset;
    const val = Number(e.detail.value) / Number(scale || 1);
    this._beginEdit();
    this._state.burns[0][key] = val;
    this._recomputeAll();
    this._syncAllUI();
  },

  onMissionInput(e) {
    const { key, min, max } = e.currentTarget.dataset;
    const raw = parseFloat(e.detail.value);
    if (!Number.isFinite(raw)) return this._syncAllUI();
    const val = Math.max(Number(min), Math.min(Number(max), raw));
    this._beginEdit();
    this._state.burns[0][key] = val;
    this._recomputeAll();
    this._syncAllUI();
  },

  onReturnSlider(e) {
    const { key, scale } = e.currentTarget.dataset;
    const val = Number(e.detail.value) / Number(scale || 1);
    const plan = this._state.burns[0];
    this._beginEdit();
    if (key === 'brake') plan.dvT = -val;
    else if (key === 'openKm') plan.openKm = val;
    else if (key === 'delay') plan.delay = val;
    this._recomputeAll();
    this._syncAllUI();
  },

  onReturnNominal() {
    const sc = this._state.scenario;
    this._state.burns = [Object.assign({}, sc.refBurns[0])];
    this.setData({ airDraft: null });
    this._resetToPlanning();
    this._toast('已载入参考返回方案');
  },

  onToggleAirExp() {
    this.setData({ airExpanded: !this.data.airExpanded });
  },

  onAirFieldInput(e) {
    const key = e.currentTarget.dataset.key;
    const draft = Object.assign({}, this.data.airDraft || {});
    draft[key] = e.detail.value;
    this.setData({ airDraft: draft });
  },

  onApplyAirExp() {
    const plan = this._state.burns[0];
    const draft = this.data.airDraft || {};
    const fields = this.data.editor.airFields || [];
    const next = {};
    for (const f of fields) {
      const v = parseFloat(draft[f.key]);
      if (!Number.isFinite(v) || v < f.min || v > f.max) {
        return this._toast(`${f.label} 需在 ${f.min}–${f.max} ${f.unit}`);
      }
      next[f.key] = v;
    }
    const diff = fields.some((f) => next[f.key] !== standardAir[f.key]);
    if (diff) plan.model = next;
    else delete plan.model;
    this._resetToPlanning();
    this._toast(diff ? '已应用实验大气与伞面参数' : '已恢复标准模型');
  },

  onResetAirExp() {
    delete this._state.burns[0].model;
    this.setData({ airDraft: null });
    this._resetToPlanning();
    this._toast('已恢复标准大气模型');
  },

  onDockSlider(e) {
    const { key, scale } = e.currentTarget.dataset;
    const val = Number(e.detail.value) / Number(scale || 1);
    this._changeDockParam(key, val);
  },

  onDockHoldToggle(e) {
    this._state.holdAtGates = !!e.detail.value;
    this._syncAllUI();
  },

  onDockRetreatToggle(e) {
    this._changeDockParam('retreat', !!e.detail.value);
  },

  onDockNominal() {
    const sc = this._state.scenario;
    this._state.burns = [Object.assign({}, sc.refBurns[0])];
    this._resetToPlanning();
    this._toast('已载入通过验证的交会对接方案');
  },

  _changeDockParam(key, val) {
    const st = this._state;
    const r = st.simResult;
    const at = r.phases.indexOf(r.stateAt(st.simTime).stage);
    const canResume = st.simStatus === 'paused' && [2, 4, 6].includes(at) && vm.dockEditable(key, at);
    if (!canResume) this._beginEdit();
    st.burns[0][key] = val;
    this._recomputeAll();
    this._syncAllUI();
  },

  // Basic Lunar & Planetary
  onTargetHpInput(e) {
    const v = parseFloat(e.detail.value);
    if (Number.isFinite(v)) {
      this._state.pendingTargetKm = v;
      this._syncAllUI();
    }
  },

  onSolvePlanetaryB1() {
    const st = this._state;
    const sc = st.scenario;
    const ed = this.data.editor;
    const targetKm = st.pendingTargetKm != null ? st.pendingTargetKm : ed.targetKm;
    if (!Number.isFinite(targetKm) || targetKm < ed.minHp || targetKm > ed.maxHp) {
      return this._toast(`目标近心高度需在 ${ed.minHp}–${ed.maxHp} km`);
    }
    const dvT = solvePlanetaryAim(sc, targetKm);
    if (dvT === null) return this._toast('当前目标高度超出可达范围，已保留原方案');
    this._beginEdit();
    Object.assign(st.burns[0], { dvT, targetKm, delay: 0, dvR: 0, dvN: 0 });
    st.pendingTargetKm = null;
    this._recomputeAll();
    this._syncAllUI();
  },

  onSolvePlanetaryB2() {
    const st = this._state;
    const r = st.simResult;
    if (!r.arrived) return this._toast('尚未安全抵达近心点，请先调整 B1 途中修正');
    const dv = planetaryCaptureBrake(st.scenario, r);
    if (dv === null) return this._toast('所需捕获制动超出可用范围');
    this._beginEdit();
    st.burns[1].dvT = dv;
    this._recomputeAll();
    this._syncAllUI();
  },

  onBasicPlanetaryBrakeSlider(e) {
    const { scale } = e.currentTarget.dataset;
    const val = Number(e.detail.value) / Number(scale || 1);
    const sc = this._state.scenario;
    this._beginEdit();
    this._state.burns[1].dvT = Math.max(sc.b2Min, Math.min(0, val));
    this._recomputeAll();
    this._syncAllUI();
  },

  onSolveLunarB1() {
    const st = this._state;
    const sc = st.scenario;
    const ed = this.data.editor;
    const targetKm = st.pendingTargetKm != null ? st.pendingTargetKm : ed.targetKm;
    if (!Number.isFinite(targetKm) || targetKm < 50 || targetKm > 500) {
      return this._toast('近月高度需在 50–500 km');
    }
    const dvT = solvePerilune(sc, targetKm);
    if (dvT === null) return this._toast('当前分支未找到可达解，已保留原方案');
    this._beginEdit();
    Object.assign(st.burns[0], { dvT, targetKm });
    st.burns[1].dvT = 0;
    st.pendingTargetKm = null;
    this._recomputeAll();
    this._syncAllUI();
  },

  onSolveLunarB2() {
    const st = this._state;
    const r = st.simResult;
    if (!r.arrived) return this._toast('没有有效近月点，请先调整注入量');
    const dv = 1000 * (Math.sqrt(MOON_MU / (MOON_R + r.approachAlt)) - r.approachSpeed);
    if (dv > 0 || dv < -1200) return this._toast('所需制动不在可用范围内');
    this._beginEdit();
    st.burns[1].dvT = +dv.toFixed(1);
    this._recomputeAll();
    this._syncAllUI();
  },

  // Basic Simple (transfer / plane / deorbit / debris)
  onBasicSimpleSlider(e) {
    const idx = Number(e.currentTarget.dataset.key);
    const scale = Number(e.currentTarget.dataset.scale || 1);
    const value = Number(e.detail.value) / scale;
    this._applyBasicSimpleValue(idx, value);
  },

  onBasicSimpleInput(e) {
    const { key, min, max } = e.currentTarget.dataset;
    const raw = parseFloat(e.detail.value);
    if (!Number.isFinite(raw)) return this._syncAllUI();
    const clamped = Math.max(Number(min), Math.min(Number(max), raw));
    this._applyBasicSimpleValue(Number(key), clamped);
  },

  _applyBasicSimpleValue(idx, value) {
    const st = this._state;
    const sc = st.scenario;
    const cmd = st.burns[idx];
    if (!cmd) return;
    this._beginEdit();
    st.selectedBurnId = cmd.id;
    if (sc.type === 'plane') Object.assign(cmd, planeCommand(sc, value));
    else if (sc.type === 'deorbit') cmd.dvT = -value;
    else cmd.dvT = value;
    this._recomputeAll();
    this._syncAllUI();
  },

  onAutoCircularTransfer() {
    const st = this._state;
    const first = st.simResult.resolvedBurns[0] && st.simResult.resolvedBurns[0].postElements;
    if (!first || first.e < 1e-7) return this._toast('先调节 B1 形成转移轨道');
    const radius = st.burns[1].timingMode === 'apogee' ? first.ra : first.rp;
    const dv = 1000 * (Math.sqrt(MU / radius) - Math.sqrt(MU * (2 / radius - 1 / first.a)));
    if (!Number.isFinite(dv) || Math.abs(dv) > 450) return this._toast('圆化量超出范围，请调整 B1');
    this._beginEdit();
    st.burns[1].dvT = +dv.toFixed(1);
    this._recomputeAll();
    this._syncAllUI();
  },

  // Advanced / Lesson Multi-Burn Controls
  onSelectBurnTab(e) {
    const id = e.currentTarget.dataset.id;
    if (!id || id === this._state.selectedBurnId) return;
    this._state.selectedBurnId = id;
    this._state.fineZoom = false;
    if (this._host) this._host.rebuildOrbits();
    this._syncAllUI();
  },

  onAddBurn() {
    const st = this._state;
    if (st.burns.length >= 4) return;
    this._beginEdit();
    const id = 'b' + Date.now();
    st.burns.push({ id, timingMode: 'apogee', customTime: 0, dvT: 0, dvR: 0, dvN: 0 });
    st.selectedBurnId = id;
    this._recomputeAll();
    this._syncAllUI();
  },

  onDeleteBurn() {
    const st = this._state;
    if (st.burns.length <= 1) return;
    this._beginEdit();
    st.burns = st.burns.filter((b) => b.id !== st.selectedBurnId);
    st.selectedBurnId = st.burns[0].id;
    this._recomputeAll();
    this._syncAllUI();
  },

  onSelectTiming(e) {
    const mode = e.currentTarget.dataset.mode;
    const burn = this._getActiveBurn();
    if (!burn || !mode) return;
    this._beginEdit();
    if (mode === 'custom') {
      const ti = this._state.simResult.timingInfo.find((x) => x.id === burn.id);
      burn.customTime = Math.min(this._state.scenario.deadlineSec, Math.round(ti ? ti.time : this._state.simResult.lastBurnTime));
    }
    burn.timingMode = mode;
    this._recomputeAll();
    this._syncAllUI();
  },

  onAdvSlider(e) {
    const { key, scale } = e.currentTarget.dataset;
    const val = Number(e.detail.value) / Number(scale || 1);
    this._applyAdvField(key, val);
  },

  onAdvInput(e) {
    const { key, min, max } = e.currentTarget.dataset;
    const raw = parseFloat(e.detail.value);
    if (!Number.isFinite(raw)) return this._syncAllUI();
    const clamped = Math.max(Number(min), Math.min(Number(max), raw));
    this._applyAdvField(key, clamped);
  },

  onAdvNudge(e) {
    const { key, delta, min, max, digits } = e.currentTarget.dataset;
    const burn = this._getActiveBurn();
    if (!burn) return;
    const d = Number(delta);
    const lo = Number(min);
    const hi = Number(max);
    const prec = Number(digits || 1);
    let next;
    if (d === 0) {
      next = lo > 0 ? (lo + hi) / 2 : 0;
    } else {
      next = (burn[key] || 0) + d;
    }
    next = Math.max(lo, Math.min(hi, Number(next.toFixed(prec))));
    this._applyAdvField(key, next);
  },

  onToggleFineZoom() {
    this._state.fineZoom = !this._state.fineZoom;
    this._syncAllUI();
  },

  onPlaneCompensate() {
    const st = this._state;
    const sc = st.scenario;
    const b = this._getActiveBurn();
    if (!b) return;
    const v = 1000 * Math.sqrt(MU / (RE + sc.initHp));
    const t = Math.sqrt(v * v - (b.dvN || 0) * (b.dvN || 0) - (b.dvR || 0) * (b.dvR || 0)) - v;
    if (!Number.isFinite(t) || t < -450) return this._toast('补偿量超过可用范围');
    this._beginEdit();
    b.dvT = +t.toFixed(4);
    this._recomputeAll();
    this._syncAllUI();
    this._toast(b.dvR ? '速率已保持，径向分量仍会产生偏心率' : '已计算保圆补偿');
  },

  _getActiveBurn() {
    const st = this._state;
    return st.burns.find((b) => b.id === st.selectedBurnId) || st.burns[0];
  },

  _applyAdvField(key, val) {
    const st = this._state;
    const burn = this._getActiveBurn();
    if (!burn) return;
    this._beginEdit();
    burn[key] = val;
    if ((st.scenario.type === 'lunar' || vm.isPlanetaryType(st.scenario.type)) && burn === st.burns[0] && (key === 'dvT' || key === 'dvR' || key === 'delay')) {
      delete burn.targetKm;
    }
    this._recomputeAll();
    this._syncAllUI();
  },

  // -------------------------------------------------------------------------
  // Debrief CTA Buttons
  // -------------------------------------------------------------------------
  onLessonStage1Action() {
    if (vm.stepReadyOf(this._state)) this._loadLessonMode(2);
    else this._resetToPlanning();
  },

  onGoPracticeFromLesson() {
    this._saveCurrentDraft();
    this._loadPracticeMode('transfer', 'easy');
  },

  noop() {},
});
