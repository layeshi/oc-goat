'use strict';

const catalog = require('../../core/catalog.js');
const viewport = require('../../core/viewport.js');

Page({
  data: {
    layoutClass: 'vp-portrait',
    pageStyle: '',
    sections: catalog.GUIDE_SECTIONS,
  },

  onLoad() {
    this._syncViewport();
    this._offResize = viewport.bindWindowResize((vp) => this._applyViewport(vp));
  },

  onShow() {
    this._syncViewport();
  },

  onResize(res) {
    this._syncViewport(res);
  },

  onUnload() {
    if (this._offResize) {
      this._offResize();
      this._offResize = null;
    }
  },

  _syncViewport(overrideSize) {
    this._applyViewport(viewport.getCurrentViewport(overrideSize));
  },

  _applyViewport(vp) {
    if (!vp) return;
    if (vp.layoutClass !== this.data.layoutClass || vp.pageStyle !== this.data.pageStyle) {
      this.setData({
        layoutClass: vp.layoutClass,
        pageStyle: vp.pageStyle,
      });
    }
  },
});
