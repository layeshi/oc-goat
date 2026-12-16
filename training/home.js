(() => {
  'use strict';

  const FALLBACK_CATALOG = [
    { id: 'transfer', name: '轨道转移', group: '地球轨道', levels: ['L1', 'L2', 'L3'] },
    { id: 'plane', name: '轨道面调整', group: '地球轨道', levels: ['L1'] },
    { id: 'geo', name: '同步卫星定点', group: '地球轨道', levels: ['L1'] },
    { id: 'constellation', name: '星座部署', group: '地球轨道', levels: ['L1', 'L2', 'L3'] },
    { id: 'debris', name: '碎片规避', group: '在轨与返回', levels: ['L1'] },
    { id: 'docking', name: '交会对接全过程', group: '在轨与返回', levels: ['L1'] },
    { id: 'deorbit', name: '降低近地点', group: '在轨与返回', levels: ['L1'] },
    { id: 'reentry', name: '飞船返回再入', group: '在轨与返回', levels: ['L1'] },
    { id: 'lunar', name: '地月转移与捕获', group: '地月探索', levels: ['L1', 'L2', 'L3'] },
    { id: 'freeReturn', name: '绕月自由返回', group: '地月探索', levels: ['L1', 'L2', 'L3'] },
    { id: 'landing', name: '月球软着陆', group: '地月探索', levels: ['L1'] },
    { id: 'rover', name: '月面巡视器探测', group: '地月探索', levels: ['practice', 'remote'] },
    { id: 'planet', name: '太阳系行星捕获', group: '行星探测', levels: ['L1'] },
    { id: 'moon', name: '主要卫星捕获', group: '行星探测', levels: ['L1'] },
    { id: 'l1', name: '日地 L1 点轨道维持', group: '深空探测', levels: ['L1'] },
    { id: 'asteroid', name: '小行星飞越探测', group: '深空探测', levels: ['L1'] },
    { id: 'meet', name: '多目标交会', group: '在轨与返回', levels: ['L2', 'L3'] },
    { id: 'tour', name: '多天体巡访', group: '行星探测', levels: ['L2', 'L3'] }
  ];

  const STAGES = [
    {
      id: 'intro',
      badge: 'STAGE 01',
      title: '轨道入门',
      goal: '建立速度增量与轨道形状的直觉，掌握变轨、改倾角与静止轨道定点。',
      subjects: ['transfer', 'plane', 'geo']
    },
    {
      id: 'leo',
      badge: 'STAGE 02',
      title: '近地基础与安全返回',
      goal: '演练多星调相组网、碰撞规避、分段交会对接及离轨再入全流程约束。',
      subjects: ['constellation', 'debris', 'docking', 'deorbit', 'reentry']
    },
    {
      id: 'lunar',
      badge: 'STAGE 03',
      title: '地月探索与月面巡视',
      goal: '跨越地月空间，完成地月转移捕获、自由返回走廊、月球软着陆与玉兔号巡视。',
      subjects: ['lunar', 'freeReturn', 'landing', 'rover']
    },
    {
      id: 'deep',
      badge: 'STAGE 04',
      title: '行星与深空探测',
      goal: '应对行星与卫星差异化引力井、日地 L1 点轨道维持及小行星安全飞越拍摄。',
      subjects: ['planet', 'moon', 'l1', 'asteroid']
    },
    {
      id: 'auto',
      badge: 'STAGE 05',
      title: '多目标规划与自主决策',
      goal: '在多目标交会与多天体巡访中权衡时间窗、燃料与收益，演练动态重规划。',
      subjects: ['meet', 'tour']
    }
  ];

  const SUBJECT_META = {
    transfer: {
      name: '轨道转移',
      desc: '双脉冲升降轨起步，逐步统筹高度、倾角、轨道形状与点火偏差修正。',
      levels: {
        L1: '完成双脉冲升轨或降轨，使近、远地点落入目标容差并控制燃料预算。',
        L2: '同时统筹高度、倾角与轨道形状，编排多约束转移方案。',
        L3: '依据实测点火偏差动态重算后续机动，完成自主入轨决策。'
      }
    },
    plane: {
      name: '轨道面调整',
      desc: '在轨道交点改变轨道倾角，同时维持圆轨道高度约束。',
      levels: { L1: '识别升/降交点并施加法向与切向组合脉冲，精确达成目标倾角。' }
    },
    geo: {
      name: '同步卫星定点',
      desc: '通过加速或减速控制东西向漂移，将静止卫星移至目标经度。',
      levels: { L1: '判断漂移方向与圈数，完成静止轨道切点圆化并保持经度精度。' }
    },
    constellation: {
      name: '星座部署',
      desc: '在单轨道面或多轨道面分批释放多颗卫星，形成均匀相位星座。',
      levels: {
        L1: '调节调相轨道速度与释放间隔，控制包含首尾在内的最大相位误差。',
        L2: '统筹多轨道面调相与分批释放计划，兼顾燃料与部署周期。',
        L3: '结合前序入轨实际偏差实时修正后续释放与调相指令。'
      }
    },
    debris: {
      name: '碎片规避',
      desc: '提前施加变速错开高速碎片交会，全程保持安全间距与轨道高度。',
      levels: { L1: '定位最危险接近事件并调整规避脉冲，避免引发次生过近接触。' }
    },
    docking: {
      name: '交会对接全过程',
      desc: '经 400 m → 30 m → 5 m 分段停泊与对准，完成接触锁紧或安全撤离。',
      levels: { L1: '规划追赶用时与接触速度，在停泊点检查偏差并决策靠拢或撤离。' }
    },
    deorbit: {
      name: '降低近地点',
      desc: '在截止时刻前施加逆向制动，使卫星向下穿越 120 km 大气层界面。',
      levels: { L1: '平衡逆向制动量与穿越时刻，在截止前以更低燃料安全离轨。' }
    },
    reentry: {
      name: '飞船返回再入',
      desc: '统筹离轨制动、气动减速与开伞高度，满足过载与着陆速度上限。',
      levels: { L1: '协同调节制动量与开伞高度，确保峰值过载、开伞与触地均合格。' }
    },
    lunar: {
      name: '地月转移与捕获',
      desc: '从地球轨道注入奔月，并在首次近月点制动进入目标环月轨道。',
      levels: {
        L1: '设定近月高度并反算注入速度，完成近月点逆向捕获制动。',
        L2: '编排地月注入、中途修正与近月捕获的多阶段转移计划。',
        L3: '依据注入偏差与途中测量分步重瞄，执行自主捕获决策。'
      }
    },
    freeReturn: {
      name: '绕月自由返回',
      desc: '借月球引力转向，沿指定返回走廊在时限内无动力返回地球。',
      levels: {
        L1: '单次微调奔月注入速度，兼顾近月高度、返回时限与再入角走廊。',
        L2: '规划奔月飞越与中途修正，精确约束地月返回走廊。',
        L3: '结合实测轨态在飞越前动态修正返回轨道参数。'
      }
    },
    landing: {
      name: '月球软着陆',
      desc: '在有限燃料下控制动力下降剖面，平稳落入月面指定着陆区。',
      levels: { L1: '协调点火高度、主制动与末段水平/垂直速度，实现精准软着陆。' }
    },
    rover: {
      name: '月面巡视器探测',
      desc: '驾驶玉兔号按“到停车点 → 对准车头 → 转相机 → 拍照”完成月面勘察。',
      levels: {
        practice: '自由练习：环绕观察月面地形，实时查看停车误差、车头与相机视场。',
        remote: '受限遥操作：仅凭相机成像与遥测指令指挥巡视，结束后对照真实轨迹。'
      }
    },
    planet: {
      name: '太阳系行星捕获',
      desc: '覆盖九大目标行星，完成途中修正并避开大气与环带实现近心捕获。',
      levels: { L1: '切换不同行星引力井，调节近心安全高度并完成近心点逆向制动。' }
    },
    moon: {
      name: '主要卫星捕获',
      desc: '覆盖十五颗太阳系主要卫星，应对悬殊引力条件完成精密捕获入轨。',
      levels: { L1: '结合母星与卫星引力尺度，规划途中修正与卫星近心捕获机动。' }
    },
    l1: {
      name: '日地 L1 点轨道维持',
      desc: '在距地球约 150 万公里的日地拉格朗日 L1 点附近执行精密轨控维持。',
      levels: { L1: '沿日地连线与垂直方向微调速度，抑制 30 天内的位置与速度发散。' }
    },
    asteroid: {
      name: '小行星飞越探测',
      desc: '调整横向变速留出安全飞越高度，并在最近点附近准确触发拍摄。',
      levels: { L1: '先确保飞越安全距离，再按最近点前后偏移精确对准拍摄时机。' }
    },
    meet: {
      name: '多目标交会',
      desc: '在有限时间与燃料下筛选高价值目标并编排多目标交会顺序。',
      levels: {
        L2: '权衡各目标时间窗、轨道消耗与收益，编排最优多目标交会计划。',
        L3: '面对目标轨道更新与实测偏差，动态调整后续交会序列。'
      }
    },
    tour: {
      name: '多天体巡访',
      desc: '规划跨天体转移序列，在窗口期内连续访问多个太阳系天体。',
      levels: {
        L2: '设计跨天体访问顺序与各段转移轨道，衔接多窗口抵达时刻。',
        L3: '根据到达偏差与剩余窗口实时重排巡访顺序与转移机动。'
      }
    }
  };

  const LEVEL_LABEL = {
    L1: 'L1 基础计算',
    L2: 'L2 综合规划',
    L3: 'L3 自主决策',
    practice: '自由练习',
    remote: '受限遥操作'
  };

  const LEVEL_CODE = {
    L1: 'L1',
    L2: 'L2',
    L3: 'L3',
    practice: '自由',
    remote: '遥操作'
  };

  const DIFF_LABEL = { easy: '简单', medium: '中等', hard: '困难' };
  const MODE_LABEL = { guided: '引导', independent: '独立' };
  const STATUS_LABEL = ['未学习', '学习中', '已学会', '已掌握'];
  const KIND_LABEL = { auto: '自动存档', manual: '手动存档', record: '训练记录' };

  const ICONS = {
    brand:
      '<svg class="th-brand-logo" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
      '<rect width="48" height="48" rx="12" fill="#0a1220"/>' +
      '<defs>' +
      '<linearGradient id="thPgOrb" x1="10.59" y1="35.4" x2="40.61" y2="10.2" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="#7efce8"/><stop offset="50%" stop-color="#48c4f4"/><stop offset="100%" stop-color="#356dd9" stop-opacity=".82"/></linearGradient>' +
      '<linearGradient id="thPgBurn" x1="10.59" y1="35.4" x2="10.55" y2="16.48" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="#fff5cc"/><stop offset="40%" stop-color="#ffc366"/><stop offset="100%" stop-color="#56e5d2" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="thPgPl" cx="28%" cy="72%" r="76%">' +
      '<stop offset="0%" stop-color="#7bf5ea"/><stop offset="40%" stop-color="#228db5"/><stop offset="100%" stop-color="#071222"/></radialGradient>' +
      '</defs>' +
      '<circle cx="17" cy="30" r="7.5" stroke="#56e5d2" stroke-opacity=".55" stroke-width="1.5"/>' +
      '<ellipse cx="25" cy="23" rx="18" ry="13.5" transform="rotate(-38 25 23)" stroke="url(#thPgOrb)" stroke-width="2.6"/>' +
      '<path d="M14.5 38.2C9.5 36.2 7.2 31.2 7.8 25.2C8.3 20.4 10.6 16.5 12.2 14.8" stroke="url(#thPgBurn)" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="17" cy="30" r="4.8" fill="url(#thPgPl)"/>' +
      '<circle cx="38.8" cy="11.8" r="2.5" fill="#7cd2ff" stroke="#0a1220" stroke-width="1.2"/>' +
      '<circle cx="11.2" cy="34.8" r="3.4" fill="#ffd98a"/><circle cx="11.2" cy="34.8" r="1.5" fill="#ffffff"/>' +
      '</svg>',
    sun:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    monitor:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    book:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    rocket:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/>' +
      '<path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>' +
      '<path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
    map:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>',
    layers:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    archive:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="2" y="4" width="20" height="5" rx="2"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg>',
    play:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    search:
      '<svg class="th-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    save:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
    upload:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    arrow:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>'
  };

  const ORBITAL_SVG =
    '<svg class="th-orbital-svg" viewBox="0 0 560 400" fill="none" role="img" aria-label="地球轨道与双脉冲转移卫星动态示意图">' +
    '<defs>' +
    '<radialGradient id="thAtmo" cx="50%" cy="50%" r="50%">' +
    '<stop offset="68%" stop-color="#56e5d2" stop-opacity="0"/>' +
    '<stop offset="86%" stop-color="#48c4f4" stop-opacity=".28"/>' +
    '<stop offset="100%" stop-color="#56e5d2" stop-opacity="0"/>' +
    '</radialGradient>' +
    '<radialGradient id="thEarthSphere" cx="34%" cy="32%" r="72%">' +
    '<stop offset="0%" stop-color="#58d5e8"/>' +
    '<stop offset="32%" stop-color="#1d6fa8"/>' +
    '<stop offset="72%" stop-color="#0d2f58"/>' +
    '<stop offset="100%" stop-color="#071326"/>' +
    '</radialGradient>' +
    '<radialGradient id="thTerminator" cx="76%" cy="74%" r="64%">' +
    '<stop offset="0%" stop-color="#040b18" stop-opacity=".78"/>' +
    '<stop offset="62%" stop-color="#040b18" stop-opacity=".24"/>' +
    '<stop offset="100%" stop-color="#040b18" stop-opacity="0"/>' +
    '</radialGradient>' +
    '<linearGradient id="thTransStroke" x1="150" y1="265" x2="452" y2="136" gradientUnits="userSpaceOnUse">' +
    '<stop offset="0%" stop-color="#ffc278"/>' +
    '<stop offset="48%" stop-color="#56e5d2"/>' +
    '<stop offset="100%" stop-color="#66c4ff"/>' +
    '</linearGradient>' +
    '<radialGradient id="thBurnGlow" cx="50%" cy="50%" r="50%">' +
    '<stop offset="0%" stop-color="#fff6d6" stop-opacity="1"/>' +
    '<stop offset="45%" stop-color="#ffb84d" stop-opacity=".62"/>' +
    '<stop offset="100%" stop-color="#ff8a1f" stop-opacity="0"/>' +
    '</radialGradient>' +
    '<clipPath id="thEarthClip"><circle cx="248" cy="212" r="88"/></clipPath>' +
    '</defs>' +
    '<g class="th-anim-twinkle" fill="#b8e2ff">' +
    '<circle cx="48" cy="54" r="1.2"/><circle cx="114" cy="36" r="1"/><circle cx="204" cy="48" r="1.4"/>' +
    '<circle cx="342" cy="34" r="1.1"/><circle cx="468" cy="64" r="1.5"/><circle cx="518" cy="118" r="1.1"/>' +
    '<circle cx="64" cy="318" r="1.3"/><circle cx="496" cy="336" r="1.2"/><circle cx="412" cy="362" r="1"/>' +
    '</g>' +
    '<g class="th-anim-twinkle-2" fill="#7ff5e6">' +
    '<circle cx="88" cy="112" r="1.1"/><circle cx="288" cy="66" r=".9"/><circle cx="426" cy="96" r="1.3"/>' +
    '<circle cx="524" cy="238" r="1.1"/><circle cx="136" cy="356" r="1.2"/><circle cx="332" cy="342" r=".9"/>' +
    '</g>' +
    '<ellipse cx="280" cy="206" rx="236" ry="126" transform="rotate(-14 280 206)" stroke="var(--th-orb-grid)" stroke-width="1" stroke-dasharray="3 6"/>' +
    '<ellipse cx="272" cy="206" rx="198" ry="104" transform="rotate(-14 272 206)" stroke="var(--th-orb-target)" stroke-width="1.6" stroke-dasharray="7 6"/>' +
    '<ellipse cx="248" cy="212" rx="126" ry="66" transform="rotate(-14 248 212)" stroke="var(--th-orb-ring)" stroke-width="1.7"/>' +
    '<path id="thTransferPath" d="M 126 242 A 164 84 -14 1 1 446 164 A 164 84 -14 1 1 126 242 Z" stroke="url(#thTransStroke)" stroke-width="2.4" stroke-dasharray="9 5" class="th-anim-dash"/>' +
    '<circle cx="248" cy="212" r="110" fill="url(#thAtmo)"/>' +
    '<circle cx="248" cy="212" r="88" fill="url(#thEarthSphere)"/>' +
    '<g clip-path="url(#thEarthClip)">' +
    '<g class="th-anim-earth" opacity=".52">' +
    '<path d="M168 176c16-12 34-16 48-8 10 6 12 18 24 18 14 0 24-12 38-8 10 3 16 14 12 24-5 12-22 14-28 24-7 11-2 24-14 28-14 4-24-10-38-12-16-2-28 8-40-2-10-8-14-24-6-38 4-8 2-18 4-26z" fill="#46c9b8"/>' +
    '<path d="M272 152c14-6 32-2 42 10 9 11 10 26 2 38-7 10-20 12-28 22-8 10-6 26-18 30-10 4-22-4-22-16 0-12 10-20 10-32 0-12-10-22-4-34 4-8 10-14 18-18z" fill="#3bb6a8"/>' +
    '<path d="M232 176c16-12 34-16 48-8 10 6 12 18 24 18 14 0 24-12 38-8 10 3 16 14 12 24-5 12-22 14-28 24-7 11-2 24-14 28-14 4-24-10-38-12-16-2-28 8-40-2-10-8-14-24-6-38 4-8 2-18 4-26z" fill="#46c9b8"/>' +
    '</g>' +
    '<g stroke="#9ce8ff" stroke-opacity=".22" stroke-width="1">' +
    '<ellipse cx="248" cy="212" rx="88" ry="30" transform="rotate(-14 248 212)"/>' +
    '<ellipse cx="248" cy="212" rx="88" ry="58" transform="rotate(-14 248 212)"/>' +
    '<ellipse cx="248" cy="212" rx="44" ry="88" transform="rotate(-14 248 212)"/>' +
    '<line x1="160" y1="234" x2="336" y2="190"/>' +
    '</g>' +
    '<circle cx="248" cy="212" r="88" fill="url(#thTerminator)"/>' +
    '<path d="M180 156 A88 88 0 0 1 286 132" stroke="#b8fff6" stroke-opacity=".58" stroke-width="2.2" stroke-linecap="round"/>' +
    '</g>' +
    '<circle cx="248" cy="212" r="88.5" stroke="#7fece0" stroke-opacity=".35" stroke-width="1.2"/>' +
    '<g>' +
    '<circle cx="126" cy="242" r="17" fill="url(#thBurnGlow)"/>' +
    '<circle cx="126" cy="242" r="10" stroke="#ffc278" stroke-width="1.5" class="th-anim-pulse"/>' +
    '<circle cx="126" cy="242" r="4.5" fill="#fff5d6" stroke="#ff9f38" stroke-width="1.6"/>' +
    '<path d="M126 242 L114 214" stroke="#ffc278" stroke-width="1.8" stroke-linecap="round"/>' +
    '<polygon points="111,209 119,215 112,219" fill="#ffc278"/>' +
    '</g>' +
    '<g>' +
    '<circle cx="446" cy="164" r="11" stroke="#56e5d2" stroke-width="1.4" stroke-opacity=".75" class="th-anim-pulse"/>' +
    '<circle cx="446" cy="164" r="4.2" fill="#56e5d2" stroke="#071326" stroke-width="1.4"/>' +
    '</g>' +
    '<g>' +
    '<path d="M-16 -3.5 H-5 V3.5 H-16 Z M5 -3.5 H16 V3.5 H5 Z" fill="#3fa9f5" stroke="#c8f2ff" stroke-width=".8"/>' +
    '<rect x="-4.8" y="-4.8" width="9.6" height="9.6" rx="2" fill="#ffd98a" stroke="#fff6db" stroke-width=".9"/>' +
    '<circle cx="0" cy="-8" r="2.2" fill="#56e5d2"/>' +
    '<path d="M-9 0 L-18 0" stroke="#ffb84d" stroke-width="2" stroke-linecap="round" opacity=".8"/>' +
    '<animateMotion dur="18s" repeatCount="indefinite" rotate="auto"><mpath href="#thTransferPath"/></animateMotion>' +
    '</g>' +
    '<g>' +
    '<circle cx="0" cy="0" r="3.4" fill="#66c4ff" stroke="#ffffff" stroke-width="1"/>' +
    '<animateMotion dur="28s" repeatCount="indefinite" path="M 74 254 A 198 104 -14 1 1 470 158 A 198 104 -14 1 1 74 254 Z"/>' +
    '</g>' +
    '</svg>';

  const state = {
    mounted: false,
    visible: false,
    dirty: false,
    page: 'home',
    stageFilter: 'all',
    statusFilter: 'all',
    defaultDiff: 'easy',
    rowDiff: Object.create(null),
    archiveKind: 'all',
    archiveQuery: '',
    saveAsOpen: false,
    editingKey: null,
    editingDraft: '',
    confirmDeleteKey: null,
    feedback: null,
    busyKey: null,
    sigs: { topbar: '', home: '', route: '', archive: '' }
  };

  let root = null;
  let refs = {};
  let updateQueued = false;
  let themeObserver = null;
  let feedbackTimer = null;

  function getTrain() {
    return window.Train || null;
  }

  function getPlatform() {
    return window.TrainPlatform || null;
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'dataset') {
          for (const dk in v) {
            if (v[dk] !== undefined && v[dk] !== null) node.dataset[dk] = String(v[dk]);
          }
        } else if (k === 'on') {
          for (const ev in v) node.addEventListener(ev, v[ev]);
        } else if (k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'value') {
          node[k] = v;
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      }
    }
    if (children !== undefined && children !== null) {
      appendChildren(node, children);
    }
    return node;
  }

  function appendChildren(parent, children) {
    if (Array.isArray(children)) {
      for (let i = 0; i < children.length; i++) appendChildren(parent, children[i]);
    } else if (children instanceof Node) {
      parent.appendChild(children);
    } else if (children !== undefined && children !== null && children !== false) {
      parent.appendChild(document.createTextNode(String(children)));
    }
  }

  function staticSvg(markup) {
    const wrap = document.createElement('span');
    wrap.style.display = 'contents';
    wrap.innerHTML = markup;
    return wrap.firstElementChild || wrap;
  }

  function getCatalog() {
    const T = getTrain();
    try {
      const list = T && typeof T.catalog === 'function' ? T.catalog() : null;
      if (Array.isArray(list) && list.length > 0) return list;
    } catch (_) {}
    return FALLBACK_CATALOG;
  }

  function getStatus(id, level) {
    const T = getTrain();
    try {
      const raw = T && typeof T.status === 'function' ? Number(T.status(id, level)) : 0;
      return raw >= 0 && raw <= 3 ? raw : 0;
    } catch (_) {
      return 0;
    }
  }

  function getSaved() {
    const T = getTrain();
    try {
      const list = T && typeof T.saved === 'function' ? T.saved() : null;
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function getCurrent() {
    const T = getTrain();
    try {
      return T && typeof T.current === 'function' ? T.current() : null;
    } catch (_) {
      return null;
    }
  }

  function getUser() {
    const T = getTrain();
    try {
      return T && typeof T.user === 'function' ? T.user() : null;
    } catch (_) {
      return null;
    }
  }

  function getMessage() {
    const T = getTrain();
    try {
      const msg = T && typeof T.message === 'function' ? T.message() : '';
      return msg ? String(msg) : '';
    } catch (_) {
      return '';
    }
  }

  function getQuickStart() {
    const T = getTrain();
    try {
      return Boolean(T && typeof T.quickStart === 'function' && T.quickStart());
    } catch (_) {
      return false;
    }
  }

  function subjectName(id, fallbackName) {
    if (id === 'lesson') return '第一课 · 双脉冲升轨';
    return (SUBJECT_META[id] && SUBJECT_META[id].name) || fallbackName || id || '实训任务';
  }

  function levelName(level) {
    return LEVEL_LABEL[level] || String(level || '');
  }

  function levelCode(level) {
    return LEVEL_CODE[level] || String(level || '');
  }

  function formatTime(ms) {
    const n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return '时间未知';
    const diff = Date.now() - n;
    if (diff >= 0 && diff < 60000) return '刚刚';
    if (diff >= 0 && diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
    const d = new Date(n);
    const pad = v => (v < 10 ? '0' + v : String(v));
    const dateStr = pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    return d.getFullYear() === new Date().getFullYear() ? dateStr : d.getFullYear() + '-' + dateStr;
  }

  function defaultSaveName() {
    const cur = getCurrent();
    const d = new Date();
    const pad = v => (v < 10 ? '0' + v : String(v));
    const stamp = pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (cur && cur.title) return cur.title + ' · ' + stamp;
    if (cur && cur.id) return subjectName(cur.id) + ' · ' + levelCode(cur.level) + ' · ' + stamp;
    return '手动存档 · ' + stamp;
  }

  function buildStageBuckets(catalog) {
    const byId = new Map();
    for (let i = 0; i < catalog.length; i++) byId.set(catalog[i].id, catalog[i]);
    const used = new Set();
    const buckets = [];
    for (let i = 0; i < STAGES.length; i++) {
      const st = STAGES[i];
      const items = [];
      for (let j = 0; j < st.subjects.length; j++) {
        const sub = byId.get(st.subjects[j]);
        if (sub) {
          items.push(sub);
          used.add(sub.id);
        }
      }
      if (items.length) buckets.push({ id: st.id, badge: st.badge, title: st.title, goal: st.goal, subjects: items });
    }
    const extras = [];
    for (let i = 0; i < catalog.length; i++) {
      if (!used.has(catalog[i].id)) extras.push(catalog[i]);
    }
    if (extras.length) {
      buckets.push({
        id: 'other',
        badge: 'EXTRA',
        title: '扩展实训科目',
        goal: '按科目自由选择层级、模式与难度开展实训。',
        subjects: extras
      });
    }
    return buckets;
  }

  function computeMetrics(catalog) {
    let startedSubjects = 0;
    let learnedSubjects = 0;
    let masteredSubjects = 0;
    let totalItems = 0;
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < catalog.length; i++) {
      const sub = catalog[i];
      const levels = Array.isArray(sub.levels) ? sub.levels : [];
      let maxSt = 0;
      for (let j = 0; j < levels.length; j++) {
        const st = getStatus(sub.id, levels[j]);
        counts[st]++;
        totalItems++;
        if (st > maxSt) maxSt = st;
      }
      if (maxSt >= 1) startedSubjects++;
      if (maxSt >= 2) learnedSubjects++;
      if (maxSt >= 3) masteredSubjects++;
    }
    return {
      totalSubjects: catalog.length,
      startedSubjects,
      learnedSubjects,
      masteredSubjects,
      totalItems,
      counts
    };
  }

  function pickContinueSave(saved) {
    let firstResumable = null;
    for (let i = 0; i < saved.length; i++) {
      const item = saved[i];
      if (!item || item.kind === 'record') continue;
      if (!item.done) return item;
      if (!firstResumable) firstResumable = item;
    }
    return firstResumable;
  }

  function pickRecommendedNext(buckets) {
    const tL1 = getStatus('transfer', 'L1');
    if (tL1 === 0 || tL1 === 1) {
      return {
        id: 'lesson',
        level: 'L1',
        difficulty: 'easy',
        mode: 'guided',
        title: '第一课 · 双脉冲升轨',
        badge: '阶段一 · 推荐起步',
        reason: tL1 === 1 ? '继续完成首课双脉冲引导，建立变轨直觉。' : '通过两次点火直观掌握近地点加速与远地点圆化。',
        cta: tL1 === 1 ? '继续第一课' : '开始第一课'
      };
    }
    if (tL1 === 2) {
      return {
        id: 'transfer',
        level: 'L1',
        difficulty: 'easy',
        mode: 'independent',
        title: '轨道转移 · L1 独立挑战',
        badge: '阶段一 · 巩固掌握',
        reason: '已完成首课引导，建议独立解出一道基础轨道转移题取得「已掌握」。',
        cta: '开始独立挑战'
      };
    }

    const primary = [];
    const advanced = [];
    for (let i = 0; i < buckets.length; i++) {
      const st = buckets[i];
      for (let j = 0; j < st.subjects.length; j++) {
        const sub = st.subjects[j];
        const lvls = Array.isArray(sub.levels) ? sub.levels : [];
        for (let k = 0; k < lvls.length; k++) {
          const lv = lvls[k];
          const entry = { stage: st, sub, level: lv, status: getStatus(sub.id, lv) };
          if (k === 0) primary.push(entry);
          else advanced.push(entry);
        }
      }
    }
    const ordered = primary.concat(advanced);

    const inProg = ordered.find(e => e.status === 1);
    if (inProg) {
      return {
        id: inProg.sub.id,
        level: inProg.level,
        difficulty: 'easy',
        mode: 'guided',
        title: subjectName(inProg.sub.id, inProg.sub.name) + ' · ' + levelName(inProg.level),
        badge: inProg.stage.title + ' · 学习中',
        reason: '继续推进已开始的训练节点，完成当前阶段的引导目标。',
        cta: '继续本课引导'
      };
    }

    const nextNew = ordered.find(e => e.status === 0);
    if (nextNew) {
      const metaGoal =
        (SUBJECT_META[nextNew.sub.id] &&
          SUBJECT_META[nextNew.sub.id].levels &&
          SUBJECT_META[nextNew.sub.id].levels[nextNew.level]) ||
        nextNew.stage.goal;
      return {
        id: nextNew.sub.id,
        level: nextNew.level,
        difficulty: 'easy',
        mode: 'guided',
        title: subjectName(nextNew.sub.id, nextNew.sub.name) + ' · ' + levelName(nextNew.level),
        badge: nextNew.stage.title + ' · 推荐下一课',
        reason: metaGoal,
        cta: '开始引导练习'
      };
    }

    const toMaster = ordered.find(e => e.status === 2);
    if (toMaster) {
      return {
        id: toMaster.sub.id,
        level: toMaster.level,
        difficulty: 'medium',
        mode: 'independent',
        title: subjectName(toMaster.sub.id, toMaster.sub.name) + ' · ' + levelName(toMaster.level),
        badge: toMaster.stage.title + ' · 冲击掌握',
        reason: '该项已完成引导，建议不使用参考答案独立达标，升级为「已掌握」。',
        cta: '开始独立练习'
      };
    }

    return {
      id: 'transfer',
      level: 'L3',
      difficulty: 'hard',
      mode: 'independent',
      title: '全科目已掌握 · 高难自由挑战',
      badge: '全部 29 项达成',
      reason: '你已掌握全部 18 科目 29 项实训，可挑战困难级 L3 自主决策或进入自由实训库。',
      cta: '挑战困难 L3'
    };
  }

  function startTask(id, level, difficulty, mode) {
    const T = getTrain();
    if (T && typeof T.start === 'function') {
      T.start(id, level, difficulty || 'easy', mode || 'independent');
    }
  }

  function switchPage(page) {
    const next = page === 'route' || page === 'archive' ? page : 'home';
    const T = getTrain();
    if (next === 'route' && T && typeof T.route === 'function') {
      T.route();
      return;
    }
    if (next === 'archive' && T && typeof T.archive === 'function') {
      T.archive();
      return;
    }
    show(next);
  }

  function applyThemePref(pref) {
    const existing = document.querySelector('#themeSwitch [data-theme-pref="' + pref + '"]');
    if (existing && typeof existing.click === 'function') {
      existing.click();
    } else {
      const valid = pref === 'light' || pref === 'dark' || pref === 'system' ? pref : 'system';
      const mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
      const effective = valid === 'system' ? (mq ? 'light' : 'dark') : valid;
      document.documentElement.dataset.themePref = valid;
      document.documentElement.dataset.theme = effective;
      try {
        localStorage.setItem('perigee-theme', valid);
      } catch (_) {}
    }
    syncThemeButtons();
  }

  function syncThemeButtons() {
    if (!refs.themeButtons) return;
    const pref = document.documentElement.dataset.themePref || document.documentElement.dataset.theme || 'system';
    for (let i = 0; i < refs.themeButtons.length; i++) {
      const btn = refs.themeButtons[i];
      btn.setAttribute('aria-pressed', String(btn.dataset.themePref === pref));
    }
  }

  function openGuide() {
    const btn = document.getElementById('btnOpenGlossary');
    if (btn && typeof btn.click === 'function') btn.click();
  }

  function setFeedback(text, isError) {
    state.feedback = text ? { text: String(text), isError: Boolean(isError) } : null;
    if (feedbackTimer) {
      clearTimeout(feedbackTimer);
      feedbackTimer = null;
    }
    if (state.feedback) {
      feedbackTimer = setTimeout(() => {
        state.feedback = null;
        renderArchiveFeedback();
      }, 4500);
    }
    renderArchiveFeedback();
  }

  function renderArchiveFeedback() {
    if (!refs.archiveFeedback) return;
    const box = refs.archiveFeedback;
    if (!state.feedback) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.classList.toggle('is-error', state.feedback.isError);
    box.textContent = '';
    box.appendChild(el('span', { text: state.feedback.text }));
    box.appendChild(
      el('button', {
        type: 'button',
        className: 'th-btn-ghost th-btn-sm',
        text: '知道了',
        on: { click: () => setFeedback(null) }
      })
    );
  }

  async function runArchiveAction(key, fn, okMsg) {
    if (state.busyKey) return;
    state.busyKey = key || '__op__';
    try {
      await Promise.resolve(fn());
      if (okMsg) setFeedback(okMsg, false);
    } catch (err) {
      const msg = err && err.message ? err.message : '操作未完成，请稍后重试';
      setFeedback(msg, true);
    } finally {
      state.busyKey = null;
      state.sigs.archive = '';
      state.sigs.home = '';
      scheduleUpdate();
    }
  }

  function captureFocus(container) {
    const active = document.activeElement;
    if (!active || !container || !container.contains(active)) return null;
    const id = active.dataset && active.dataset.focusId;
    return id ? { id } : null;
  }

  function restoreFocus(container, token) {
    if (!token || !container) return;
    const selector = '[data-focus-id="' + token.id.replace(/["\\]/g, '\\$&') + '"]';
    const target = container.querySelector(selector);
    if (target && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
    }
  }

  function replacePreservingFocus(container, builder) {
    const token = captureFocus(container);
    const frag = document.createDocumentFragment();
    builder(frag);
    container.textContent = '';
    container.appendChild(frag);
    restoreFocus(container, token);
  }

  /* --------------------------------------------------------------------------
     Static Skeleton Mount (created once; inputs & chrome never recreated)
     -------------------------------------------------------------------------- */
  function ensureMounted() {
    if (state.mounted) return true;
    if (!document.body) return false;

    root = el('div', {
      id: 'trainHomeRoot',
      hidden: true,
      'aria-hidden': 'true',
      dataset: { page: state.page }
    });

    // Topbar
    const brandBtn = el(
      'button',
      {
        type: 'button',
        className: 'th-brand-btn',
        'aria-label': '返回近地点实训首页',
        on: { click: () => switchPage('home') }
      },
      [
        staticSvg(ICONS.brand),
        el('span', { className: 'th-brand-text' }, [
          el('span', { className: 'th-brand-name', text: '近地点' }),
          el('span', { className: 'th-brand-sub', text: '轨道力学交互实训' })
        ])
      ]
    );

    const navHome = el('button', {
      type: 'button',
      role: 'tab',
      className: 'th-nav-btn',
      dataset: { navPage: 'home' },
      'aria-selected': 'true',
      text: '实训首页',
      on: { click: () => switchPage('home') }
    });
    const navRoute = el('button', {
      type: 'button',
      role: 'tab',
      className: 'th-nav-btn',
      dataset: { navPage: 'route' },
      'aria-selected': 'false',
      text: '学习路线',
      on: { click: () => switchPage('route') }
    });
    const navArchive = el('button', {
      type: 'button',
      role: 'tab',
      className: 'th-nav-btn',
      dataset: { navPage: 'archive' },
      'aria-selected': 'false',
      text: '实训档案',
      on: { click: () => switchPage('archive') }
    });
    const navLib = el(
      'button',
      {
        type: 'button',
        className: 'th-nav-btn th-nav-library',
        text: '自由实训',
        on: { click: () => getTrain()?.library?.() }
      },
      []
    );
    const navBar = el('div', { className: 'th-nav', role: 'tablist', 'aria-label': '实训导航' }, [
      navHome,
      navRoute,
      navArchive,
      el('span', { className: 'th-nav-sep', 'aria-hidden': 'true' }),
      navLib
    ]);

    const themeSpecs = [
      { pref: 'light', label: '浅色', icon: ICONS.sun },
      { pref: 'dark', label: '深色', icon: ICONS.moon },
      { pref: 'system', label: '系统', icon: ICONS.monitor }
    ];
    refs.themeButtons = themeSpecs.map(s =>
      el(
        'button',
        {
          type: 'button',
          className: 'th-theme-btn',
          dataset: { themePref: s.pref },
          'aria-pressed': 'false',
          title: s.label + '主题',
          on: { click: () => applyThemePref(s.pref) }
        },
        [staticSvg(s.icon), el('span', { text: s.label })]
      )
    );
    const themeGroup = el('div', { className: 'th-theme-group', role: 'group', 'aria-label': '外观主题' }, refs.themeButtons);

    const guideBtn = el(
      'button',
      {
        type: 'button',
        className: 'th-util-btn',
        title: '操作指南与快捷键',
        on: { click: openGuide }
      },
      [staticSvg(ICONS.book), el('span', { text: '操作指南' })]
    );

    const accountSlot = el('div', { className: 'th-account-slot' });

    const topbar = el('div', { className: 'th-topbar', role: 'banner' }, [
      el('div', { className: 'th-topbar-inner' }, [
        brandBtn,
        navBar,
        el('div', { className: 'th-topbar-right' }, [themeGroup, guideBtn, accountSlot])
      ])
    ]);

    // Panel 1: Home
    const homeDynamic = el('div', { className: 'th-home-dynamic' });
    const quickStartInput = el('input', {
      type: 'checkbox',
      id: 'thQuickStartCheckbox',
      className: 'th-switch-input',
      on: {
        change: e => {
          const checked = Boolean(e.target.checked);
          getTrain()?.quickStart?.(checked);
        }
      }
    });
    const prefMsg = el('span', { className: 'th-sync-pill', hidden: true });
    const prefBar = el('section', { className: 'th-pref-bar', 'aria-label': '快捷设置' }, [
      el('label', { className: 'th-switch-label', for: 'thQuickStartCheckbox' }, [
        quickStartInput,
        el('span', { text: '启动时继续上次' }),
        el('span', { className: 'th-switch-hint', text: '下次打开自动进入上次工作台，随时可返回首页' })
      ]),
      el('div', { className: 'th-pref-actions' }, [
        prefMsg,
        el('button', {
          type: 'button',
          className: 'th-btn-ghost th-btn-sm',
          text: '操作指南',
          on: { click: openGuide }
        }),
        el('button', {
          type: 'button',
          className: 'th-btn-ghost th-btn-sm',
          text: '打开场景库',
          on: { click: () => getTrain()?.library?.() }
        })
      ])
    ]);
    const homePanel = el('section', { className: 'th-panel', role: 'tabpanel', dataset: { pagePanel: 'home' } }, [
      homeDynamic,
      prefBar
    ]);

    // Panel 2: Route
    const routeBanner = el('div', { className: 'th-route-banner' });
    const routeStageFilters = el('div', { className: 'th-filter-row', role: 'group', 'aria-label': '按训练阶段筛选' });
    const routeStatusFilters = el('div', { className: 'th-filter-row', role: 'group', 'aria-label': '按掌握状态筛选' });
    const routeDiffButtons = ['easy', 'medium', 'hard'].map(d =>
      el('button', {
        type: 'button',
        className: 'th-diff-btn',
        dataset: { diffOpt: d },
        'aria-pressed': String(state.defaultDiff === d),
        text: DIFF_LABEL[d],
        on: {
          click: () => {
            state.defaultDiff = d;
            state.rowDiff = Object.create(null);
            syncRouteControls();
            state.sigs.route = '';
            renderRoute(true);
          }
        }
      })
    );
    const routeToolbar = el('div', { className: 'th-toolbar' }, [
      el('div', { style: 'display:flex;flex-direction:column;gap:8px;min-width:0;flex:1' }, [
        routeStageFilters,
        routeStatusFilters
      ]),
      el('div', { className: 'th-diff-toolbar' }, [
        el('span', { className: 'th-diff-label', text: '默认难度' }),
        el('div', { className: 'th-diff-group', role: 'group', 'aria-label': '默认难度' }, routeDiffButtons)
      ])
    ]);
    const routeLegend = el('div', { className: 'th-legend-bar' }, [
      el('span', { className: 'th-legend-item' }, [statusPill(0), '尚未开始']),
      el('span', { className: 'th-legend-item' }, [statusPill(1), '已开始未通关']),
      el('span', { className: 'th-legend-item' }, [statusPill(2), '已完成引导练习']),
      el('span', { className: 'th-legend-item' }, [statusPill(3), '独立达标且未使用具体建议或答案'])
    ]);
    const routeBody = el('div', { className: 'th-stage-list' });
    const routePanel = el(
      'section',
      { className: 'th-panel', role: 'tabpanel', hidden: true, dataset: { pagePanel: 'route' } },
      [routeBanner, routeToolbar, routeLegend, routeBody]
    );

    // Panel 3: Archive
    const importInput = el('input', {
      type: 'file',
      accept: '.json,application/json',
      hidden: true,
      on: {
        change: e => {
          const file = e.target.files && e.target.files[0];
          e.target.value = '';
          if (!file) return;
          runArchiveAction('import', () => getTrain()?.importFile?.(file), '已导入存档文件：' + file.name);
        }
      }
    });
    const saveAsInput = el('input', {
      type: 'text',
      className: 'th-input',
      maxlength: '80',
      placeholder: '输入手动存档名称（如：轨道转移 L1 试验）',
      'aria-label': '手动存档名称',
      on: {
        keydown: e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submitSaveAs();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            toggleSaveAs(false);
          }
        }
      }
    });
    const saveAsForm = el('div', { className: 'th-inline-form', hidden: true }, [
      saveAsInput,
      el('button', {
        type: 'button',
        className: 'th-btn-primary th-btn-sm',
        text: '确认保存',
        on: { click: submitSaveAs }
      }),
      el('button', {
        type: 'button',
        className: 'th-btn-ghost th-btn-sm',
        text: '取消',
        on: { click: () => toggleSaveAs(false) }
      })
    ]);

    const archiveSearch = el('input', {
      type: 'search',
      className: 'th-input',
      placeholder: '搜索存档标题、科目或备注...',
      'aria-label': '搜索存档',
      on: {
        input: e => {
          state.archiveQuery = e.target.value || '';
          state.sigs.archive = '';
          renderArchiveList(true);
        }
      }
    });
    const archiveKindButtons = [
      { id: 'all', label: '全部' },
      { id: 'auto', label: '自动存档' },
      { id: 'manual', label: '手动存档' },
      { id: 'record', label: '训练记录' }
    ].map(k =>
      el('button', {
        type: 'button',
        className: 'th-filter-btn',
        dataset: { archiveKind: k.id },
        'aria-pressed': String(state.archiveKind === k.id),
        text: k.label,
        on: {
          click: () => {
            state.archiveKind = k.id;
            syncArchiveKindButtons();
            state.sigs.archive = '';
            renderArchiveList(true);
          }
        }
      })
    );

    const archiveBanner = el('div', { className: 'th-archive-banner' });
    const archiveFeedback = el('div', { className: 'th-feedback', role: 'status', 'aria-live': 'polite', hidden: true });
    const archiveOnlineBar = el('div', { className: 'th-online-bar', hidden: true });
    const archiveToolbar = el('div', { className: 'th-toolbar' }, [
      el('div', { className: 'th-filter-row', role: 'group', 'aria-label': '存档类型筛选' }, archiveKindButtons),
      el('div', { className: 'th-search-wrap' }, [staticSvg(ICONS.search), archiveSearch])
    ]);
    const archiveList = el('div', { className: 'th-save-list' });
    const archivePanel = el(
      'section',
      { className: 'th-panel', role: 'tabpanel', hidden: true, dataset: { pagePanel: 'archive' } },
      [importInput, archiveBanner, saveAsForm, archiveFeedback, archiveOnlineBar, archiveToolbar, archiveList]
    );

    const mainWrap = el('div', { className: 'th-main', role: 'main' }, [homePanel, routePanel, archivePanel]);
    root.appendChild(topbar);
    root.appendChild(mainWrap);
    document.body.appendChild(root);

    refs = {
      navButtons: [navHome, navRoute, navArchive],
      themeButtons: refs.themeButtons,
      accountSlot,
      homePanel,
      homeDynamic,
      quickStartInput,
      prefMsg,
      routePanel,
      routeBanner,
      routeStageFilters,
      routeStatusFilters,
      routeDiffButtons,
      routeBody,
      archivePanel,
      archiveBanner,
      importInput,
      saveAsForm,
      saveAsInput,
      archiveFeedback,
      archiveOnlineBar,
      archiveKindButtons,
      archiveSearch,
      archiveList
    };

    root.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (state.saveAsOpen) {
        e.stopPropagation();
        toggleSaveAs(false);
      } else if (state.editingKey || state.confirmDeleteKey) {
        e.stopPropagation();
        state.editingKey = null;
        state.confirmDeleteKey = null;
        state.sigs.archive = '';
        renderArchiveList(true);
      }
    });

    if (typeof MutationObserver === 'function') {
      themeObserver = new MutationObserver(syncThemeButtons);
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme-pref', 'data-theme']
      });
    }
    syncThemeButtons();
    state.mounted = true;
    return true;
  }

  function statusPill(st) {
    return el('span', { className: 'th-status', dataset: { state: st } }, [
      el('span', { className: 'th-status-dot', 'aria-hidden': 'true' }),
      el('span', { text: STATUS_LABEL[st] || STATUS_LABEL[0] })
    ]);
  }

  function toggleSaveAs(open) {
    state.saveAsOpen = Boolean(open);
    if (!refs.saveAsForm) return;
    refs.saveAsForm.hidden = !state.saveAsOpen;
    if (state.saveAsOpen) {
      refs.saveAsInput.value = defaultSaveName();
      refs.saveAsInput.focus();
      refs.saveAsInput.select();
    }
  }

  function submitSaveAs() {
    const name = (refs.saveAsInput.value || '').trim();
    if (!name) {
      setFeedback('请输入存档名称后再保存', true);
      refs.saveAsInput.focus();
      return;
    }
    toggleSaveAs(false);
    runArchiveAction('saveAs', () => getTrain()?.saveAs?.(name), '已保存手动存档：' + name);
  }

  /* --------------------------------------------------------------------------
     Topbar Render (in-place update, focus-safe)
     -------------------------------------------------------------------------- */
  function renderTopbar(force) {
    const user = getUser();
    const pf = getPlatform();
    const qs = getQuickStart();
    const msg = getMessage();
    const isInstr = Boolean(user && user.role === 'instructor');
    const sig = [
      state.page,
      pf ? '1' : '0',
      user ? user.id + '|' + user.role + '|' + user.displayName : 'guest',
      qs ? '1' : '0',
      msg
    ].join('::');

    if (refs.quickStartInput && document.activeElement !== refs.quickStartInput) {
      refs.quickStartInput.checked = qs;
    }
    if (refs.prefMsg) {
      refs.prefMsg.hidden = !msg;
      refs.prefMsg.textContent = msg;
    }

    if (!force && sig === state.sigs.topbar) return;
    state.sigs.topbar = sig;

    for (let i = 0; i < refs.navButtons.length; i++) {
      const btn = refs.navButtons[i];
      const active = btn.dataset.navPage === state.page;
      btn.setAttribute('aria-selected', String(active));
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    }

    replacePreservingFocus(refs.accountSlot, frag => {
      if (!pf) {
        frag.appendChild(
          el('span', { className: 'th-offline-pill', title: '离线单机模式，所有进度与存档保存在本机' }, [
            el('span', { className: 'th-offline-dot', 'aria-hidden': 'true' }),
            el('span', { text: '离线单机' })
          ])
        );
        return;
      }
      if (!user) {
        frag.appendChild(
          el('button', {
            type: 'button',
            className: 'th-login-btn',
            dataset: { focusId: 'top-login' },
            text: '登录 / 注册',
            on: { click: () => getPlatform()?.login?.() }
          })
        );
        return;
      }
      frag.appendChild(
        el('button', {
          type: 'button',
          className: 'th-util-btn',
          dataset: { focusId: 'top-records' },
          text: '云端记录',
          on: { click: () => getPlatform()?.records?.() }
        })
      );
      if (isInstr) {
        frag.appendChild(
          el('button', {
            type: 'button',
            className: 'th-util-btn',
            dataset: { focusId: 'top-admin' },
            text: '教学管理',
            on: { click: () => getPlatform()?.admin?.() }
          })
        );
        frag.appendChild(
          el('button', {
            type: 'button',
            className: 'th-util-btn',
            dataset: { focusId: 'top-agents' },
            text: '智能体评测',
            on: { click: () => getPlatform()?.agents?.() }
          })
        );
      }
      const label = user.displayName || '已登录';
      const initial = label.slice(0, 1).toUpperCase();
      frag.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: 'th-user-btn',
            dataset: { focusId: 'top-profile' },
            title: '打开个人中心',
            on: { click: () => getPlatform()?.profile?.() }
          },
          [
            el('span', { className: 'th-avatar', text: initial, 'aria-hidden': 'true' }),
            el('span', { text: label }),
            el('span', {
              className: 'th-role-badge' + (isInstr ? ' is-instructor' : ''),
              text: isInstr ? '教员' : '学员'
            })
          ]
        )
      );
    });
  }

  /* --------------------------------------------------------------------------
     Page 1: HOME
     -------------------------------------------------------------------------- */
  function renderHome(force) {
    const catalog = getCatalog();
    const buckets = buildStageBuckets(catalog);
    const metrics = computeMetrics(catalog);
    const saved = getSaved();
    const current = getCurrent();
    const user = getUser();
    const pf = getPlatform();
    const msg = getMessage();
    const cont = pickContinueSave(saved);
    const rec = pickRecommendedNext(buckets);
    const isReturning = metrics.startedSubjects > 0 || saved.length > 0 || Boolean(current);

    const sig = JSON.stringify({
      m: metrics,
      c: cont ? [cont.key, cont.title, cont.updatedAt, cont.done] : null,
      r: [rec.id, rec.level, rec.mode, rec.title],
      cur: current ? [current.id, current.level, current.title] : null,
      u: user ? [user.id, user.role, user.displayName] : null,
      pf: Boolean(pf),
      msg,
      top3: saved.slice(0, 3).map(s => [s.key, s.title, s.kind, s.updatedAt, s.passed, s.done])
    });
    if (!force && sig === state.sigs.home) return;
    state.sigs.home = sig;

    replacePreservingFocus(refs.homeDynamic, frag => {
      // Hero
      const heroLeft = el('div', { className: 'th-hero-left' });
      const eyebrow = el('div', { className: 'th-eyebrow-row' }, [
        el('span', { className: 'th-kicker' }, [
          el('span', { className: 'th-kicker-dot', 'aria-hidden': 'true' }),
          el('span', { text: isReturning ? '近地点 · 续练工作台' : '近地点 · 航天轨道实训' })
        ]),
        msg ? el('span', { className: 'th-sync-pill', text: msg }) : null
      ]);
      heroLeft.appendChild(eyebrow);

      if (!isReturning) {
        heroLeft.appendChild(el('h1', { className: 'th-hero-title', text: '从第一次点火开始，掌握轨道力学' }));
        heroLeft.appendChild(
          el('p', {
            className: 'th-hero-desc',
            text: '在实时三维力学环境中系统演练 18 个航天科目、29 项分层实训——从双脉冲升轨起步，进阶多目标规划与月面巡视。'
          })
        );
        heroLeft.appendChild(
          el('div', { className: 'th-hero-actions' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'th-btn-primary',
                dataset: { focusId: 'home-start-lesson' },
                on: { click: () => startTask('lesson', 'L1', 'easy', 'guided') }
              },
              [staticSvg(ICONS.rocket), el('span', { text: '开始第一课 · 双脉冲升轨' })]
            ),
            el('button', {
              type: 'button',
              className: 'th-btn-secondary',
              dataset: { focusId: 'home-open-route' },
              text: '浏览 18 科目路线',
              on: { click: () => switchPage('route') }
            }),
            el('button', {
              type: 'button',
              className: 'th-btn-ghost',
              dataset: { focusId: 'home-open-lib' },
              text: '自由实训',
              on: { click: () => getTrain()?.library?.() }
            })
          ])
        );
        heroLeft.appendChild(
          el('div', { className: 'th-first-steps' }, [
            el('div', { className: 'th-step-chip' }, [el('span', { className: 'th-step-num', text: '01' }), '观察初轨与目标']),
            el('div', { className: 'th-step-chip' }, [el('span', { className: 'th-step-num', text: '02' }), '调节近地点加速']),
            el('div', { className: 'th-step-chip' }, [el('span', { className: 'th-step-num', text: '03' }), '远地点点火圆化']),
            el('div', { className: 'th-step-chip' }, [el('span', { className: 'th-step-num', text: '04' }), '复盘并独立通关'])
          ])
        );
      } else {
        const greeting = user && user.displayName ? '欢迎回来，' + user.displayName : '继续你的轨道实训';
        heroLeft.appendChild(el('h1', { className: 'th-hero-title', text: greeting }));

        const returnGrid = el('div', { className: 'th-return-grid' + (cont ? '' : ' is-single') });

        if (cont) {
          const scopeLabel = user ? '账号存档 · ' + user.displayName : '本机存档';
          returnGrid.appendChild(
            el('div', { className: 'th-focus-card is-resume' }, [
              el('div', { className: 'th-focus-card-label' }, [
                el('span', { text: cont.done ? '最近训练存档' : '未完成任务 · 断点续练' }),
                el('span', { text: formatTime(cont.updatedAt) })
              ]),
              el('div', { className: 'th-focus-card-title', text: cont.title || subjectName(cont.id) }),
              el('div', {
                className: 'th-focus-card-meta',
                text: [
                  subjectName(cont.id),
                  levelName(cont.level),
                  DIFF_LABEL[cont.difficulty] || '',
                  MODE_LABEL[cont.mode] || '',
                  scopeLabel
                ]
                  .filter(Boolean)
                  .join(' · ')
              }),
              el('div', { className: 'th-focus-card-foot' }, [
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'th-btn-primary th-btn-sm',
                    dataset: { focusId: 'home-resume' },
                    on: { click: () => runArchiveAction('resume:' + cont.key, () => getTrain()?.resume?.(cont.key)) }
                  },
                  [staticSvg(ICONS.play), el('span', { text: '继续训练' })]
                ),
                el('button', {
                  type: 'button',
                  className: 'th-btn-ghost th-btn-sm',
                  dataset: { focusId: 'home-to-archive' },
                  text: '全部存档',
                  on: { click: () => switchPage('archive') }
                })
              ])
            ])
          );
        }

        returnGrid.appendChild(
          el('div', { className: 'th-focus-card' }, [
            el('div', { className: 'th-focus-card-label' }, [
              el('span', { text: rec.badge }),
              el('span', { text: MODE_LABEL[rec.mode] + '练习' })
            ]),
            el('div', { className: 'th-focus-card-title', text: rec.title }),
            el('div', { className: 'th-focus-card-meta', text: rec.reason }),
            el('div', { className: 'th-focus-card-foot' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: cont ? 'th-btn-secondary th-btn-sm' : 'th-btn-primary th-btn-sm',
                  dataset: { focusId: 'home-recommended' },
                  on: { click: () => startTask(rec.id, rec.level, rec.difficulty, rec.mode) }
                },
                [el('span', { text: rec.cta }), staticSvg(ICONS.arrow)]
              ),
              rec.id !== 'lesson'
                ? el('button', {
                    type: 'button',
                    className: 'th-btn-ghost th-btn-sm',
                    dataset: { focusId: 'home-revisit-lesson' },
                    text: '重温第一课',
                    on: { click: () => startTask('lesson', 'L1', 'easy', 'guided') }
                  })
                : null
            ])
          ])
        );
        heroLeft.appendChild(returnGrid);

        // 18-subject progress bar
        const total = Math.max(1, metrics.totalItems);
        const pct3 = (metrics.counts[3] / total) * 100;
        const pct2 = (metrics.counts[2] / total) * 100;
        const pct1 = (metrics.counts[1] / total) * 100;
        heroLeft.appendChild(
          el('div', { className: 'th-progress-box' }, [
            el('div', { className: 'th-progress-top' }, [
              el('div', { className: 'th-progress-main' }, [
                '科目进度 ',
                el('strong', { text: metrics.learnedSubjects + ' / ' + metrics.totalSubjects }),
                ' 科目已学会/掌握'
              ]),
              el('div', { className: 'th-progress-counts' }, [
                el('span', {}, ['已掌握 ', el('b', { text: metrics.counts[3] })]),
                el('span', {}, ['已学会 ', el('b', { text: metrics.counts[2] })]),
                el('span', {}, ['学习中 ', el('b', { text: metrics.counts[1] })]),
                el('span', {}, ['共 ', el('b', { text: metrics.totalItems }), ' 项'])
              ])
            ]),
            el('div', { className: 'th-progress-track', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(metrics.counts[2] + metrics.counts[3]) }, [
              el('div', { className: 'th-progress-seg-mastered', style: 'width:' + pct3.toFixed(1) + '%' }),
              el('div', { className: 'th-progress-seg-learned', style: 'width:' + pct2.toFixed(1) + '%' }),
              el('div', { className: 'th-progress-seg-learning', style: 'width:' + pct1.toFixed(1) + '%' })
            ])
          ])
        );
      }

      // Hero Right: Dynamic Orbital Earth Visual
      const heroRight = el('div', { className: 'th-hero-right' }, [
        el('div', { className: 'th-orbital-stage' }, [
          staticSvg(ORBITAL_SVG),
          el('div', { className: 'th-orb-hud th-orb-hud-tl' }, [
            el('span', { className: 'th-orb-dot is-blue', 'aria-hidden': 'true' }),
            el('span', { text: 'LEO ' }),
            el('strong', { text: '400 → 600 km' })
          ]),
          el('div', { className: 'th-orb-hud th-orb-hud-tr' }, [
            el('span', { className: 'th-orb-dot', 'aria-hidden': 'true' }),
            el('strong', { text: metrics.totalSubjects + ' 科目 · ' + metrics.totalItems + ' 项' })
          ]),
          el('div', { className: 'th-orb-hud th-orb-hud-bl' }, [
            el('span', { className: 'th-orb-dot is-gold', 'aria-hidden': 'true' }),
            el('span', { text: '近地点 B1 加速抬高远地点' })
          ]),
          el('div', { className: 'th-orb-hud th-orb-hud-br' }, [
            el('span', { text: '三维轨道动力学引擎' })
          ])
        ])
      ]);

      frag.appendChild(el('section', { className: 'th-hero', 'aria-label': '实训总览' }, [heroLeft, heroRight]));

      // Four Core Entry Cards
      const entries = [
        {
          id: 'start',
          icon: ICONS.rocket,
          tone: '',
          title: '开始学习',
          desc: '从双脉冲升轨第一课起步，按推荐路线由浅入深掌握轨道控制。',
          cta: '进入第一课',
          onClick: () => startTask('lesson', 'L1', 'easy', 'guided')
        },
        {
          id: 'route',
          icon: ICONS.map,
          tone: 'is-blue',
          title: '学习路线',
          desc: '5 阶段 18 科目、29 种层级与巡视模式，逐项选择引导或独立练习。',
          cta: '查看全部路线',
          onClick: () => switchPage('route')
        },
        {
          id: 'library',
          icon: ICONS.layers,
          tone: 'is-gold',
          title: '自由实训',
          desc: '直接打开三维场景库，自选天体、层级、难度与题号开展专项练习。',
          cta: '打开场景库',
          onClick: () => getTrain()?.library?.()
        },
        {
          id: 'archive',
          icon: ICONS.archive,
          tone: 'is-emerald',
          title: '实训档案',
          desc: '管理自动/手动断点存档、导入导出备份，查看历史训练记录。',
          cta: saved.length ? '查看 ' + saved.length + ' 条档案' : '管理本地档案',
          onClick: () => switchPage('archive')
        }
      ];

      frag.appendChild(
        el(
          'section',
          { className: 'th-entries', 'aria-label': '主要入口' },
          entries.map(item =>
            el(
              'button',
              {
                type: 'button',
                className: 'th-entry-card',
                dataset: { focusId: 'entry-' + item.id },
                on: { click: item.onClick }
              },
              [
                el('div', { className: 'th-entry-top' }, [
                  el('span', { className: 'th-entry-icon ' + item.tone }, [staticSvg(item.icon)]),
                  el('span', { className: 'th-entry-cta' }, [el('span', { text: item.cta }), staticSvg(ICONS.arrow)])
                ]),
                el('div', { className: 'th-entry-title', text: item.title }),
                el('div', { className: 'th-entry-desc', text: item.desc })
              ]
            )
          )
        )
      );

      // Instructor 3 Portals (strictly only when online AND instructor)
      if (pf && user && user.role === 'instructor') {
        frag.appendChild(
          el('section', { className: 'th-instructor-band', 'aria-label': '教员工作入口' }, [
            el('div', { className: 'th-section-head', style: 'margin-bottom:0' }, [
              el('div', {}, [
                el('h2', { className: 'th-section-title', text: '教员工作台' }),
                el('p', { className: 'th-section-sub', text: '面向教员的课堂演示、学员管理与智能体评测快捷入口' })
              ]),
              el('span', { className: 'th-pill th-pill-gold', text: '教员专属' })
            ]),
            el('div', { className: 'th-instructor-grid' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: 'th-instructor-card',
                  dataset: { focusId: 'instr-practice' },
                  on: { click: () => getTrain()?.library?.() }
                },
                [
                  el('strong', { text: '人工实训' }),
                  el('span', { text: '打开 18 科目场景库，自主演练或向学员实时演示轨道过程。' })
                ]
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'th-instructor-card',
                  dataset: { focusId: 'instr-admin' },
                  on: { click: () => getPlatform()?.admin?.() }
                },
                [
                  el('strong', { text: '教学管理' }),
                  el('span', { text: '管理班级与学员账号，查看学习进度、分析成绩回放并撰写评语。' })
                ]
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'th-instructor-card',
                  dataset: { focusId: 'instr-agents' },
                  on: { click: () => getPlatform()?.agents?.() }
                },
                [
                  el('strong', { text: '智能体评测' }),
                  el('span', { text: '管理参评配置、生成保密试卷、组织评测场次并查看排名分析。' })
                ]
              )
            ])
          ])
        );
      }

      // Lower Split: 5-Stage Overview + Recent Saves
      const stageCard = el('section', { className: 'th-card', 'aria-label': '阶段学习概览' }, [
        el('div', { className: 'th-section-head' }, [
          el('div', {}, [
            el('h2', { className: 'th-section-title', text: '分阶段学习路线' }),
            el('p', { className: 'th-section-sub', text: '按训练目标分为 5 个阶段，可随时跳选任一科目' })
          ]),
          el('button', {
            type: 'button',
            className: 'th-btn-ghost th-btn-sm',
            dataset: { focusId: 'home-all-stages' },
            text: '展开全部',
            on: {
              click: () => {
                state.stageFilter = 'all';
                switchPage('route');
              }
            }
          })
        ]),
        el(
          'div',
          { className: 'th-stage-mini-list' },
          buckets.map(st => {
            let doneCnt = 0;
            let totalCnt = 0;
            for (let i = 0; i < st.subjects.length; i++) {
              const lvls = st.subjects[i].levels || [];
              for (let j = 0; j < lvls.length; j++) {
                totalCnt++;
                if (getStatus(st.subjects[i].id, lvls[j]) >= 2) doneCnt++;
              }
            }
            return el(
              'button',
              {
                type: 'button',
                className: 'th-stage-mini',
                dataset: { focusId: 'mini-stage-' + st.id },
                on: {
                  click: () => {
                    state.stageFilter = st.id;
                    switchPage('route');
                  }
                }
              },
              [
                el('div', { className: 'th-stage-mini-info' }, [
                  el('div', { className: 'th-stage-mini-name' }, [
                    el('span', { className: 'th-stage-badge', text: st.badge }),
                    el('span', { text: st.title + '（' + st.subjects.length + ' 科目）' })
                  ]),
                  el('div', { className: 'th-stage-mini-goal', text: st.goal })
                ]),
                el('span', { className: 'th-stage-mini-stat', text: doneCnt + ' / ' + totalCnt })
              ]
            );
          })
        )
      ]);

      const recentItems = saved.slice(0, 4);
      const recentCard = el('section', { className: 'th-card', 'aria-label': '最近存档与记录' }, [
        el('div', { className: 'th-section-head' }, [
          el('div', {}, [
            el('h2', { className: 'th-section-title', text: '最近存档与记录' }),
            el('p', { className: 'th-section-sub', text: user ? '当前账号：' + user.displayName : '自动保存在当前设备，支持导入导出' })
          ]),
          el('button', {
            type: 'button',
            className: 'th-btn-ghost th-btn-sm',
            dataset: { focusId: 'home-manage-saves' },
            text: '管理档案',
            on: { click: () => switchPage('archive') }
          })
        ]),
        recentItems.length
          ? el(
              'div',
              { className: 'th-recent-list' },
              recentItems.map(item =>
                el('div', { className: 'th-recent-item' }, [
                  el('div', { className: 'th-recent-info' }, [
                    el('div', { className: 'th-recent-title', text: item.title || subjectName(item.id) }),
                    el('div', { className: 'th-recent-meta' }, [
                      el('span', { text: KIND_LABEL[item.kind] || '存档' }),
                      el('span', { text: '·' }),
                      el('span', { text: subjectName(item.id) + ' ' + levelCode(item.level) }),
                      el('span', { text: '·' }),
                      el('span', { text: formatTime(item.updatedAt) })
                    ])
                  ]),
                  el('button', {
                    type: 'button',
                    className: 'th-btn-secondary th-btn-sm',
                    dataset: { focusId: 'home-open-save-' + item.key },
                    text: item.kind === 'record' ? '查看' : '续练',
                    on: { click: () => runArchiveAction('resume:' + item.key, () => getTrain()?.resume?.(item.key)) }
                  })
                ])
              )
            )
          : el('div', { className: 'th-empty', style: 'padding:24px 16px' }, [
              el('strong', { text: '还没有实训存档' }),
              el('p', { text: '开始任意课程后会自动记录断点，也可以随时另存手动快照。' }),
              el('button', {
                type: 'button',
                className: 'th-btn-primary th-btn-sm',
                dataset: { focusId: 'home-empty-start' },
                text: '开始第一课',
                on: { click: () => startTask('lesson', 'L1', 'easy', 'guided') }
              })
            ])
      ]);

      frag.appendChild(el('div', { className: 'th-home-lower' }, [stageCard, recentCard]));
    });
  }

  /* --------------------------------------------------------------------------
     Page 2: LEARNING ROUTE (18 subjects, 5 stages, 29 level/mode rows)
     -------------------------------------------------------------------------- */
  function syncRouteControls() {
    if (!refs.routeDiffButtons) return;
    for (let i = 0; i < refs.routeDiffButtons.length; i++) {
      const btn = refs.routeDiffButtons[i];
      btn.setAttribute('aria-pressed', String(btn.dataset.diffOpt === state.defaultDiff));
    }
  }

  function renderRoute(force) {
    const catalog = getCatalog();
    const buckets = buildStageBuckets(catalog);
    const metrics = computeMetrics(catalog);
    const statuses = [];
    for (let i = 0; i < catalog.length; i++) {
      const sub = catalog[i];
      const lvls = sub.levels || [];
      for (let j = 0; j < lvls.length; j++) statuses.push(sub.id + ':' + lvls[j] + '=' + getStatus(sub.id, lvls[j]));
    }
    const sig = [state.stageFilter, state.statusFilter, state.defaultDiff, statuses.join(',')].join('|');
    if (!force && sig === state.sigs.route) return;
    state.sigs.route = sig;

    syncRouteControls();

    // Banner stats
    replacePreservingFocus(refs.routeBanner, frag => {
      frag.appendChild(
        el('div', { className: 'th-page-banner' }, [
          el('div', {}, [
            el('h1', { className: 'th-page-title', text: '学习路线 · 18 科目分层实训' }),
            el('p', {
              className: 'th-page-desc',
              text: '覆盖全部 ' + metrics.totalSubjects + ' 个科目、' + metrics.totalItems + ' 种层级与巡视模式。每项均可自由选择难度，并开展引导练习或独立练习。'
            })
          ]),
          el('div', { className: 'th-stat-strip' }, [
            el('div', { className: 'th-stat-chip is-mastered' }, [
              el('span', { text: '已掌握' }),
              el('strong', { text: metrics.counts[3] + ' / ' + metrics.totalItems })
            ]),
            el('div', { className: 'th-stat-chip is-learned' }, [
              el('span', { text: '已学会' }),
              el('strong', { text: String(metrics.counts[2]) })
            ]),
            el('div', { className: 'th-stat-chip is-learning' }, [
              el('span', { text: '学习中' }),
              el('strong', { text: String(metrics.counts[1]) })
            ]),
            el('div', { className: 'th-stat-chip' }, [
              el('span', { text: '未学习' }),
              el('strong', { text: String(metrics.counts[0]) })
            ])
          ])
        ])
      );
    });

    // Stage Filter Chips
    replacePreservingFocus(refs.routeStageFilters, frag => {
      const opts = [{ id: 'all', label: '全部阶段' }].concat(buckets.map(b => ({ id: b.id, label: b.title })));
      for (let i = 0; i < opts.length; i++) {
        const opt = opts[i];
        frag.appendChild(
          el('button', {
            type: 'button',
            className: 'th-filter-btn',
            dataset: { focusId: 'route-stage-' + opt.id },
            'aria-pressed': String(state.stageFilter === opt.id),
            text: opt.label,
            on: {
              click: () => {
                state.stageFilter = opt.id;
                state.sigs.route = '';
                renderRoute(true);
              }
            }
          })
        );
      }
    });

    // Status Filter Chips
    replacePreservingFocus(refs.routeStatusFilters, frag => {
      const opts = [
        { id: 'all', label: '全部状态' },
        { id: '0', label: '未学习 (' + metrics.counts[0] + ')' },
        { id: '1', label: '学习中 (' + metrics.counts[1] + ')' },
        { id: '2', label: '已学会 (' + metrics.counts[2] + ')' },
        { id: '3', label: '已掌握 (' + metrics.counts[3] + ')' }
      ];
      for (let i = 0; i < opts.length; i++) {
        const opt = opts[i];
        frag.appendChild(
          el('button', {
            type: 'button',
            className: 'th-filter-btn',
            dataset: { focusId: 'route-st-' + opt.id },
            'aria-pressed': String(state.statusFilter === opt.id),
            text: opt.label,
            on: {
              click: () => {
                state.statusFilter = opt.id;
                state.sigs.route = '';
                renderRoute(true);
              }
            }
          })
        );
      }
    });

    // Stage Sections & Subject Cards
    replacePreservingFocus(refs.routeBody, frag => {
      let shownStages = 0;
      for (let i = 0; i < buckets.length; i++) {
        const st = buckets[i];
        if (state.stageFilter !== 'all' && state.stageFilter !== st.id) continue;

        const subjectCards = [];
        let stageDone = 0;
        let stageTotal = 0;

        for (let j = 0; j < st.subjects.length; j++) {
          const sub = st.subjects[j];
          const lvls = Array.isArray(sub.levels) ? sub.levels : [];
          const matchedRows = [];

          for (let k = 0; k < lvls.length; k++) {
            const lv = lvls[k];
            const stVal = getStatus(sub.id, lv);
            stageTotal++;
            if (stVal >= 2) stageDone++;
            if (state.statusFilter !== 'all' && String(stVal) !== state.statusFilter) continue;

            const rowKey = sub.id + ':' + lv;
            const curDiff = state.rowDiff[rowKey] || state.defaultDiff;
            const levelGoal =
              (SUBJECT_META[sub.id] && SUBJECT_META[sub.id].levels && SUBJECT_META[sub.id].levels[lv]) ||
              '完成当前层级任务目标并检验约束达标。';
            const codeClass =
              lv === 'L2' ? 'is-l2' : lv === 'L3' ? 'is-l3' : lv === 'remote' ? 'is-remote' : '';

            const diffSelect = el(
              'select',
              {
                className: 'th-level-diff',
                'aria-label': subjectName(sub.id, sub.name) + ' ' + levelName(lv) + ' 难度',
                dataset: { focusId: 'diff-' + rowKey },
                on: {
                  change: e => {
                    state.rowDiff[rowKey] = e.target.value;
                  }
                }
              },
              ['easy', 'medium', 'hard'].map(d =>
                el('option', { value: d, text: '难度：' + DIFF_LABEL[d] })
              )
            );
            diffSelect.value = curDiff;

            const actionRow = el('div', { className: 'th-level-actions' }, [
              sub.id === 'transfer' && lv === 'L1'
                ? el('button', {
                    type: 'button',
                    className: 'th-btn-primary th-btn-sm',
                    dataset: { focusId: 'lesson-' + rowKey },
                    text: '第一课入门',
                    on: { click: () => startTask('lesson', 'L1', 'easy', 'guided') }
                  })
                : null,
              el('button', {
                type: 'button',
                className: 'th-btn-guided',
                dataset: { focusId: 'guided-' + rowKey },
                text: '引导练习',
                on: { click: () => startTask(sub.id, lv, state.rowDiff[rowKey] || state.defaultDiff, 'guided') }
              }),
              el('button', {
                type: 'button',
                className: 'th-btn-indep',
                dataset: { focusId: 'indep-' + rowKey },
                text: '独立练习',
                on: { click: () => startTask(sub.id, lv, state.rowDiff[rowKey] || state.defaultDiff, 'independent') }
              })
            ]);

            matchedRows.push(
              el('div', { className: 'th-level-row' }, [
                el('div', { className: 'th-level-top' }, [
                  el('span', { className: 'th-level-id' }, [
                    el('span', { className: 'th-level-code ' + codeClass, text: levelCode(lv) }),
                    el('span', { text: levelName(lv) })
                  ]),
                  statusPill(stVal)
                ]),
                el('div', { className: 'th-level-goal', text: levelGoal }),
                el('div', { className: 'th-level-controls' }, [diffSelect, actionRow])
              ])
            );
          }

          if (!matchedRows.length) continue;

          const subDesc = (SUBJECT_META[sub.id] && SUBJECT_META[sub.id].desc) || sub.group || '';
          subjectCards.push(
            el('article', { className: 'th-subject-card' }, [
              el('div', { className: 'th-subject-head' }, [
                el('div', {}, [
                  el('div', { className: 'th-subject-name-row' }, [
                    el('h3', { className: 'th-subject-name', text: subjectName(sub.id, sub.name) }),
                    sub.group ? el('span', { className: 'th-pill', text: sub.group }) : null
                  ]),
                  subDesc ? el('p', { className: 'th-subject-desc', text: subDesc }) : null
                ])
              ]),
              el('div', { className: 'th-level-list' }, matchedRows)
            ])
          );
        }

        if (!subjectCards.length) continue;
        shownStages++;
        frag.appendChild(
          el('section', { className: 'th-stage-section', 'aria-label': st.title }, [
            el('div', { className: 'th-stage-head' }, [
              el('div', {}, [
                el('div', { className: 'th-stage-title-row' }, [
                  el('span', { className: 'th-stage-badge', text: st.badge }),
                  el('h2', { className: 'th-stage-title', text: st.title })
                ]),
                el('p', { className: 'th-stage-goal', text: st.goal })
              ]),
              el('span', { className: 'th-stage-progress', text: '已学会/掌握 ' + stageDone + ' / ' + stageTotal })
            ]),
            el('div', { className: 'th-subject-grid' }, subjectCards)
          ])
        );
      }

      if (!shownStages) {
        frag.appendChild(
          el('div', { className: 'th-empty' }, [
            el('strong', { text: '当前筛选条件下没有匹配科目' }),
            el('p', { text: '可以清除阶段或状态筛选，浏览全部 18 个科目和 29 项分层实训。' }),
            el('button', {
              type: 'button',
              className: 'th-btn-secondary th-btn-sm',
              dataset: { focusId: 'route-clear-filter' },
              text: '重置筛选',
              on: {
                click: () => {
                  state.stageFilter = 'all';
                  state.statusFilter = 'all';
                  state.sigs.route = '';
                  renderRoute(true);
                }
              }
            })
          ])
        );
      }
    });
  }

  /* --------------------------------------------------------------------------
     Page 3: ARCHIVE (Auto/Manual Saves CRUD, Import/Export, Online Entries)
     -------------------------------------------------------------------------- */
  function syncArchiveKindButtons() {
    if (!refs.archiveKindButtons) return;
    for (let i = 0; i < refs.archiveKindButtons.length; i++) {
      const btn = refs.archiveKindButtons[i];
      btn.setAttribute('aria-pressed', String(btn.dataset.archiveKind === state.archiveKind));
    }
  }

  function renderArchive(force) {
    const saved = getSaved();
    const cur = getCurrent();
    const user = getUser();
    const pf = getPlatform();
    const msg = getMessage();

    const sig = JSON.stringify({
      k: state.archiveKind,
      q: state.archiveQuery,
      ed: state.editingKey,
      del: state.confirmDeleteKey,
      cur: cur ? [cur.id, cur.level, cur.title] : null,
      u: user ? [user.id, user.role, user.displayName] : null,
      pf: Boolean(pf),
      msg,
      list: saved.map(s => [s.key, s.title, s.kind, s.updatedAt, s.passed, s.done, s.summary])
    });

    if (!force && sig === state.sigs.archive) return;
    state.sigs.archive = sig;

    syncArchiveKindButtons();

    // Banner
    replacePreservingFocus(refs.archiveBanner, frag => {
      const autoCnt = saved.filter(s => s.kind === 'auto').length;
      const manualCnt = saved.filter(s => s.kind === 'manual').length;
      const recCnt = saved.filter(s => s.kind === 'record').length;
      const scopeDesc = user
        ? '当前账号「' + user.displayName + '」存档与本机备份；训练存档用于断点续练，训练记录用于复盘。'
        : '游客与离线存档保存在当前浏览器；支持导出 JSON 文件跨设备迁移。';

      frag.appendChild(
        el('div', { className: 'th-page-banner' }, [
          el('div', {}, [
            el('h1', { className: 'th-page-title', text: '实训档案与存档管理' }),
            el('p', { className: 'th-page-desc', text: scopeDesc }),
            el('div', { className: 'th-eyebrow-row', style: 'margin-top:8px' }, [
              el('span', { className: 'th-pill th-pill-blue', text: '自动存档 ' + autoCnt }),
              el('span', { className: 'th-pill th-pill-accent', text: '手动存档 ' + manualCnt }),
              el('span', { className: 'th-pill th-pill-emerald', text: '训练记录 ' + recCnt }),
              msg ? el('span', { className: 'th-sync-pill', text: msg }) : null
            ])
          ]),
          el('div', { className: 'th-archive-actions' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'th-btn-primary th-btn-sm',
                dataset: { focusId: 'archive-save-as' },
                title: cur ? '将当前任务另存为手动存档' : '进入任意任务后可另存为手动存档',
                on: {
                  click: () => {
                    if (!getCurrent()) {
                      setFeedback('当前没有进行中的任务，请先从首页或学习路线进入任务后再另存手动存档。', false);
                      return;
                    }
                    toggleSaveAs(!state.saveAsOpen);
                  }
                }
              },
              [staticSvg(ICONS.save), el('span', { text: '另存当前进度' })]
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'th-btn-secondary th-btn-sm',
                dataset: { focusId: 'archive-import' },
                on: { click: () => refs.importInput.click() }
              },
              [staticSvg(ICONS.upload), el('span', { text: '导入存档文件' })]
            )
          ])
        ])
      );
    });

    // Online Platform Records & Instructor Bar
    if (!pf) {
      refs.archiveOnlineBar.hidden = true;
    } else {
      refs.archiveOnlineBar.hidden = false;
      const isInstr = Boolean(user && user.role === 'instructor');
      replacePreservingFocus(refs.archiveOnlineBar, frag => {
        if (!user) {
          frag.appendChild(
            el('div', { className: 'th-online-info' }, [
              el('strong', { text: '在线平台云端档案' }),
              el('span', { text: '登录账号后可跨设备同步训练进度，并查看云端正式训练记录与教员评语。' })
            ])
          );
          frag.appendChild(
            el('button', {
              type: 'button',
              className: 'th-btn-primary th-btn-sm',
              dataset: { focusId: 'archive-online-login' },
              text: '登录 / 注册',
              on: { click: () => getPlatform()?.login?.() }
            })
          );
        } else {
          frag.appendChild(
            el('div', { className: 'th-online-info' }, [
              el('strong', { text: isInstr ? '在线教学记录与教员中心' : '在线云端训练记录' }),
              el('span', { text: '已登录：' + user.displayName + (isInstr ? '（教员）' : '（学员）') })
            ])
          );
          frag.appendChild(
            el('div', { className: 'th-archive-actions' }, [
              el('button', {
                type: 'button',
                className: 'th-btn-secondary th-btn-sm',
                dataset: { focusId: 'archive-online-records' },
                text: '在线训练记录',
                on: { click: () => getPlatform()?.records?.() }
              }),
              isInstr
                ? el('button', {
                    type: 'button',
                    className: 'th-btn-secondary th-btn-sm',
                    dataset: { focusId: 'archive-online-admin' },
                    text: '教学管理',
                    on: { click: () => getPlatform()?.admin?.() }
                  })
                : null,
              isInstr
                ? el('button', {
                    type: 'button',
                    className: 'th-btn-secondary th-btn-sm',
                    dataset: { focusId: 'archive-online-agents' },
                    text: '智能体评测',
                    on: { click: () => getPlatform()?.agents?.() }
                  })
                : null
            ])
          );
        }
      });
    }

    renderArchiveFeedback();
    renderArchiveList(force);
  }

  function renderArchiveList(force) {
    // Never clobber an active inline rename input while the user is typing
    if (
      !force &&
      state.editingKey &&
      document.activeElement &&
      refs.archiveList.contains(document.activeElement) &&
      document.activeElement.tagName === 'INPUT'
    ) {
      return;
    }

    const saved = getSaved();
    const q = (state.archiveQuery || '').trim().toLowerCase();
    const filtered = saved.filter(item => {
      if (!item) return false;
      if (state.archiveKind !== 'all' && item.kind !== state.archiveKind) return false;
      if (!q) return true;
      const hay = [item.title, subjectName(item.id), levelName(item.level), item.summary, item.id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    replacePreservingFocus(refs.archiveList, frag => {
      if (!saved.length) {
        frag.appendChild(
          el('div', { className: 'th-empty' }, [
            el('strong', { text: '暂无本地存档或训练记录' }),
            el('p', { text: '开始训练后会自动保存断点进度，也可以随时导入已导出的 JSON 存档文件。' }),
            el('div', { className: 'th-empty-actions' }, [
              el('button', {
                type: 'button',
                className: 'th-btn-primary th-btn-sm',
                dataset: { focusId: 'archive-empty-lesson' },
                text: '开始第一课',
                on: { click: () => startTask('lesson', 'L1', 'easy', 'guided') }
              }),
              el('button', {
                type: 'button',
                className: 'th-btn-secondary th-btn-sm',
                dataset: { focusId: 'archive-empty-import' },
                text: '导入存档文件',
                on: { click: () => refs.importInput.click() }
              })
            ])
          ])
        );
        return;
      }

      if (!filtered.length) {
        frag.appendChild(
          el('div', { className: 'th-empty' }, [
            el('strong', { text: '没有匹配的存档记录' }),
            el('p', { text: '请尝试调整筛选类型或清空搜索关键词。' }),
            el('button', {
              type: 'button',
              className: 'th-btn-secondary th-btn-sm',
              dataset: { focusId: 'archive-clear-filter' },
              text: '清除筛选',
              on: {
                click: () => {
                  state.archiveKind = 'all';
                  state.archiveQuery = '';
                  refs.archiveSearch.value = '';
                  syncArchiveKindButtons();
                  state.sigs.archive = '';
                  renderArchiveList(true);
                }
              }
            })
          ])
        );
        return;
      }

      for (let i = 0; i < filtered.length; i++) {
        const item = filtered[i];
        const key = String(item.key);
        const isEditing = state.editingKey === key;
        const isConfirmDel = state.confirmDeleteKey === key;
        const kindTone =
          item.kind === 'manual' ? 'th-pill-accent' : item.kind === 'record' ? 'th-pill-emerald' : 'th-pill-blue';

        const badges = [
          el('span', { className: 'th-pill ' + kindTone, text: KIND_LABEL[item.kind] || '存档' }),
          el('span', { className: 'th-pill', text: subjectName(item.id) + ' · ' + levelName(item.level) })
        ];
        if (item.difficulty) badges.push(el('span', { className: 'th-pill', text: DIFF_LABEL[item.difficulty] || item.difficulty }));
        if (item.mode) badges.push(el('span', { className: 'th-pill', text: (MODE_LABEL[item.mode] || item.mode) + '练习' }));
        if (item.kind === 'record' || item.done) {
          badges.push(
            el('span', {
              className: 'th-pill ' + (item.passed ? 'th-pill-emerald' : item.passed === false ? 'th-pill-rose' : ''),
              text: item.passed ? '已达标' : item.passed === false ? '未达标' : '已结算'
            })
          );
        } else {
          badges.push(el('span', { className: 'th-pill th-pill-gold', text: '进行中 · 可续练' }));
        }

        const mainCol = el('div', { className: 'th-save-main' }, [el('div', { className: 'th-save-badges' }, badges)]);

        if (isEditing) {
          const renameInput = el('input', {
            type: 'text',
            className: 'th-input',
            value: state.editingDraft,
            maxlength: '80',
            'aria-label': '重命名存档',
            dataset: { focusId: 'rename-input-' + key },
            on: {
              input: e => {
                state.editingDraft = e.target.value;
              },
              keydown: e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitRename(key);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  state.editingKey = null;
                  state.sigs.archive = '';
                  renderArchiveList(true);
                }
              }
            }
          });
          mainCol.appendChild(
            el('div', { className: 'th-rename-row' }, [
              renameInput,
              el('button', {
                type: 'button',
                className: 'th-btn-primary th-btn-sm',
                text: '保存名称',
                on: { click: () => commitRename(key) }
              }),
              el('button', {
                type: 'button',
                className: 'th-btn-ghost th-btn-sm',
                text: '取消',
                on: {
                  click: () => {
                    state.editingKey = null;
                    state.sigs.archive = '';
                    renderArchiveList(true);
                  }
                }
              })
            ])
          );
          queueMicrotask(() => {
            if (document.body.contains(renameInput)) {
              renameInput.focus();
              renameInput.select();
            }
          });
        } else {
          mainCol.appendChild(el('div', { className: 'th-save-title', text: item.title || '未命名存档' }));
        }

        if (item.summary) {
          mainCol.appendChild(el('div', { className: 'th-save-summary', text: item.summary }));
        }
        mainCol.appendChild(
          el('div', { className: 'th-save-meta' }, [
            el('span', { text: '更新时间：' + formatTime(item.updatedAt) })
          ])
        );

        const ops = el('div', { className: 'th-save-ops' });
        if (isConfirmDel) {
          ops.appendChild(
            el('button', {
              type: 'button',
              className: 'th-btn-danger th-btn-sm',
              dataset: { focusId: 'confirm-del-' + key },
              text: '确认删除',
              on: {
                click: () => {
                  state.confirmDeleteKey = null;
                  runArchiveAction('remove:' + key, () => getTrain()?.remove?.(key), '已删除存档');
                }
              }
            })
          );
          ops.appendChild(
            el('button', {
              type: 'button',
              className: 'th-btn-ghost th-btn-sm',
              dataset: { focusId: 'cancel-del-' + key },
              text: '取消',
              on: {
                click: () => {
                  state.confirmDeleteKey = null;
                  state.sigs.archive = '';
                  renderArchiveList(true);
                }
              }
            })
          );
        } else {
          ops.appendChild(
            el('button', {
              type: 'button',
              className: 'th-btn-primary th-btn-sm',
              dataset: { focusId: 'resume-' + key },
              text: item.kind === 'record' ? '载入复盘' : '继续训练',
              on: { click: () => runArchiveAction('resume:' + key, () => getTrain()?.resume?.(key)) }
            })
          );
          if (item.kind !== 'record') ops.appendChild(
            el('button', {
              type: 'button',
              className: 'th-btn-ghost th-btn-sm',
              dataset: { focusId: 'rename-' + key },
              text: '重命名',
              on: {
                click: () => {
                  state.editingKey = key;
                  state.editingDraft = item.title || '';
                  state.confirmDeleteKey = null;
                  state.sigs.archive = '';
                  renderArchiveList(true);
                }
              }
            })
          );
          ops.appendChild(
            el('button', {
              type: 'button',
              className: 'th-btn-ghost th-btn-sm',
              dataset: { focusId: 'export-' + key },
              text: '导出',
              on: { click: () => runArchiveAction('export:' + key, () => getTrain()?.exportFile?.(key), '已开始导出存档文件') }
            })
          );
          ops.appendChild(
            el('button', {
              type: 'button',
              className: 'th-btn-danger th-btn-sm',
              dataset: { focusId: 'del-' + key },
              text: '删除',
              on: {
                click: () => {
                  state.confirmDeleteKey = key;
                  state.editingKey = null;
                  state.sigs.archive = '';
                  renderArchiveList(true);
                }
              }
            })
          );
        }

        frag.appendChild(el('article', { className: 'th-save-card' }, [mainCol, ops]));
      }
    });
  }

  function commitRename(key) {
    const next = (state.editingDraft || '').trim();
    if (!next) {
      setFeedback('存档名称不能为空', true);
      return;
    }
    state.editingKey = null;
    runArchiveAction('rename:' + key, () => getTrain()?.rename?.(key, next), '已重命名为：' + next);
  }

  /* --------------------------------------------------------------------------
     Update Scheduler & Public API (window.TrainHome)
     -------------------------------------------------------------------------- */
  function update(force) {
    if (!state.mounted || !state.visible) {
      state.dirty = true;
      return;
    }
    state.dirty = false;
    renderTopbar(force);
    refs.homePanel.hidden = state.page !== 'home';
    refs.routePanel.hidden = state.page !== 'route';
    refs.archivePanel.hidden = state.page !== 'archive';
    root.dataset.page = state.page;

    if (state.page === 'home') renderHome(force);
    else if (state.page === 'route') renderRoute(force);
    else if (state.page === 'archive') renderArchive(force);
  }

  function scheduleUpdate() {
    if (!state.visible) {
      state.dirty = true;
      return;
    }
    if (updateQueued) return;
    updateQueued = true;
    queueMicrotask(() => {
      updateQueued = false;
      update(false);
    });
  }

  function show(page) {
    const nextPage = page === 'route' || page === 'archive' ? page : 'home';
    const pageChanged = state.page !== nextPage;
    state.page = nextPage;
    if (!ensureMounted()) {
      document.addEventListener('DOMContentLoaded', () => show(nextPage), { once: true });
      return;
    }
    const wasHidden = !state.visible;
    state.visible = true;
    root.hidden = false;
    root.setAttribute('aria-hidden', 'false');
    root.dataset.page = nextPage;
    syncThemeButtons();
    update(wasHidden || pageChanged || state.dirty);
    if (wasHidden || pageChanged) {
      root.scrollTop = 0;
    }
  }

  function hide() {
    state.visible = false;
    state.saveAsOpen = false;
    state.editingKey = null;
    state.confirmDeleteKey = null;
    if (root) {
      root.hidden = true;
      root.setAttribute('aria-hidden', 'true');
      if (refs.saveAsForm) refs.saveAsForm.hidden = true;
    }
  }

  window.addEventListener('trainchange', scheduleUpdate);
  window.addEventListener('trainstart', scheduleUpdate);
  window.addEventListener('load', scheduleUpdate, { once: true });

  window.TrainHome = { show, hide };
})();
