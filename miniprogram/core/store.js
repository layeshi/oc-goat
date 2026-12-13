'use strict';

/**
 * Shared application session & draft store across pages (home <-> workbench).
 * Preserves per-scenario drafts, selected solar system bodies, and last active session.
 */
const STORAGE_KEY = 'perigee_mp_prefs_v1';

const store = {
  drafts: Object.create(null),
  storedModes: {
    lesson: null,
    practice: null,
  },
  selectedBodies: {
    planet: 'mars',
    moon: 'europa',
  },
  lastMode: 'lesson',
  lastScenarioType: 'transfer',
  lastDifficulty: 'easy',
  lastControl: 'basic',

  hydrate() {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return;
    try {
      const saved = wx.getStorageSync(STORAGE_KEY);
      if (saved && typeof saved === 'object') {
        if (saved.selectedBodies) {
          this.selectedBodies = Object.assign({}, this.selectedBodies, saved.selectedBodies);
        }
        if (saved.lastDifficulty) this.lastDifficulty = saved.lastDifficulty;
        if (saved.lastControl) this.lastControl = saved.lastControl;
        if (saved.lastScenarioType) this.lastScenarioType = saved.lastScenarioType;
      }
    } catch (e) {}
  },

  persistPrefs() {
    if (typeof wx === 'undefined' || typeof wx.setStorageSync !== 'function') return;
    try {
      wx.setStorageSync(STORAGE_KEY, {
        selectedBodies: this.selectedBodies,
        lastDifficulty: this.lastDifficulty,
        lastControl: this.lastControl,
        lastScenarioType: this.lastScenarioType,
      });
    } catch (e) {}
  },

  saveDraft(type, snapshot) {
    if (!type || !snapshot) return;
    this.drafts[type] = cloneSnapshot(snapshot);
    this.lastScenarioType = type;
    if ((type === 'planet' || type === 'moon') && snapshot.scenario && snapshot.scenario.bodyId) {
      this.selectedBodies[type] = snapshot.scenario.bodyId;
    }
    this.persistPrefs();
  },

  getDraft(type) {
    return this.drafts[type] ? cloneSnapshot(this.drafts[type]) : null;
  },

  saveModeSnapshot(mode, snapshot) {
    if (!snapshot) return;
    this.storedModes[mode] = cloneSnapshot(snapshot);
    this.lastMode = mode;
    this.persistPrefs();
  },

  getModeSnapshot(mode) {
    return this.storedModes[mode] ? cloneSnapshot(this.storedModes[mode]) : null;
  },

  hasDraft(type) {
    return !!this.drafts[type];
  },

  getDraftFlags() {
    const out = {};
    for (const k of Object.keys(this.drafts)) out[k] = true;
    return out;
  },
};

function cloneSnapshot(snap) {
  return {
    mode: snap.mode,
    scenarioType: snap.scenarioType,
    lessonStage: snap.lessonStage,
    difficulty: snap.difficulty,
    control: snap.control,
    scenario: snap.scenario,
    burns: Array.isArray(snap.burns) ? snap.burns.map((b) => Object.assign({}, b)) : [],
    savedPlan: Array.isArray(snap.savedPlan) ? snap.savedPlan.map((b) => Object.assign({}, b)) : null,
    selectedBurnId: snap.selectedBurnId,
  };
}

module.exports = store;
