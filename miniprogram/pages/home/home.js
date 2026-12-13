'use strict';

const catalog = require('../../core/catalog.js');
const store = require('../../core/store.js');

Page({
  data: {
    activeGroup: 'all',
    filters: [{ id: 'all', label: '全部' }].concat(
      catalog.MISSION_GROUPS.map((g) => ({ id: g.id, label: g.label }))
    ),
    groups: [],
    totalCount: 15,
    planets: catalog.PLANETS.map((b) => ({
      id: b.id,
      short: b.short,
      name: b.name,
      accent: b.accent,
      hasRing: !!(b.ring && b.ring.opacity > 0.35),
    })),
    moons: catalog.MOONS.map((b) => ({
      id: b.id,
      short: b.short,
      name: b.name,
      accent: b.accent,
    })),
    hasLessonProgress: false,
    lessonStage: 1,
    activePlanetId: 'mars',
    activeMoonId: 'europa',
  },

  onShow() {
    this.refreshLibrary();
  },

  refreshLibrary() {
    const draftFlags = store.getDraftFlags();
    const currentType = store.lastMode === 'practice' ? store.lastScenarioType : '';
    const lessonSnap = store.getModeSnapshot('lesson');
    const filterId = this.data.activeGroup;

    const groups = [];
    let count = 0;
    for (const g of catalog.MISSION_GROUPS) {
      if (filterId !== 'all' && g.id !== filterId) continue;
      const items = g.types.map((type) => catalog.getMissionCardData(type, draftFlags, currentType));
      count += items.length;
      groups.push({ id: g.id, label: g.label, items });
    }

    this.setData({
      groups,
      totalCount: count,
      hasLessonProgress: !!lessonSnap,
      lessonStage: lessonSnap ? lessonSnap.lessonStage : 1,
      activePlanetId: store.selectedBodies.planet || 'mars',
      activeMoonId: store.selectedBodies.moon || 'europa',
    });
  },

  onFilterTap(e) {
    const id = e.currentTarget.dataset.id;
    if (id === this.data.activeGroup) return;
    this.setData({ activeGroup: id }, () => this.refreshLibrary());
  },

  onStartLesson() {
    wx.navigateTo({
      url: '/packages/sim/pages/workbench/workbench?mode=lesson',
    });
  },

  onSelectMission(e) {
    const type = e.currentTarget.dataset.type;
    if (!type) return;
    let url = `/packages/sim/pages/workbench/workbench?mode=practice&type=${type}`;
    if (type === 'planet' || type === 'moon') {
      const bodyId = store.selectedBodies[type] || (type === 'planet' ? 'mars' : 'europa');
      url += `&body=${bodyId}`;
    }
    wx.navigateTo({ url });
  },

  onSelectSolarBody(e) {
    const { kind, body } = e.currentTarget.dataset;
    if (!kind || !body) return;
    store.selectedBodies[kind] = body;
    store.persistPrefs();
    wx.navigateTo({
      url: `/packages/sim/pages/workbench/workbench?mode=practice&type=${kind}&body=${body}`,
    });
  },

  onOpenGuide() {
    wx.navigateTo({
      url: '/pages/guide/guide',
    });
  },

  noop() {},
});
