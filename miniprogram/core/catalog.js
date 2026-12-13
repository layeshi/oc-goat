'use strict';

const physics = require('./physics.js');

const MISSION_GROUPS = [
  { id: 'earth', label: '地球轨道', types: ['transfer', 'plane', 'geo', 'constellation'] },
  { id: 'ops', label: '在轨与返回', types: ['debris', 'docking', 'deorbit', 'reentry'] },
  { id: 'lunar', label: '地月探索', types: ['lunar', 'freeReturn', 'landing'] },
  { id: 'planetary', label: '行星探测', types: ['planet', 'moon'] },
  { id: 'deep', label: '深空探测', types: ['l1', 'asteroid'] },
];

const MISSION_GUIDE = {
  transfer: {
    objective: '将卫星从初始轨道送入指定高度的圆轨道，兼顾时间和燃料预算。',
    training: '先改变轨道另一端的高度，再在到达目标高度时点火圆化。检查近、远地点是否都在容差内。',
    code: 'GNC · 变轨',
    accent: '#56e5d2',
    badge: '霍曼转移',
  },
  plane: {
    objective: '卫星需要改变轨道倾角，同时保持原有的圆轨道高度。',
    training: '在轨道交点调整倾角。进阶时配合法向与切向变速，比较轨道面夹角和高度变化。',
    code: 'PLANE · 改面',
    accent: '#a78bfa',
    badge: '倾角调整',
  },
  geo: {
    objective: '把赤道上空的静止卫星移到指定经度，并在定点后跟踪一圈。',
    training: '通过加速或减速选择向西或向东漂移，调整漂移圈数，检查自动圆化后的经度偏差。',
    code: 'GEO · 定点',
    accent: '#38bdf8',
    badge: '经度漂移',
  },
  constellation: {
    objective: '在同一条圆轨道上分批部署多颗卫星，形成等角间隔的星座。',
    training: '调整调相轨道的切向速度和释放间隔，观察每颗星入列，检查包含首尾在内的最大间隔误差。',
    code: 'CONST · 组网',
    accent: '#60a5fa',
    badge: '多星调相',
  },
  debris: {
    objective: '高速碎片即将经过卫星附近。整个预警时段都要保持安全间距。',
    training: '提前变速错开交会时刻，查看距离曲线的最低点，再检查卫星是否仍在允许的高度范围内。',
    code: 'COL · 避撞',
    accent: '#fb7185',
    badge: 'DCA / TCA',
  },
  docking: {
    objective: '从较低轨道追赶目标飞船，经分段停泊和对准，完成接触与锁紧。',
    training: '设置追赶用时和接触速度，在 5 米处检查位置和角度偏差，练习判断继续靠拢或撤离。',
    code: 'RVD · 对接',
    accent: '#56e5d2',
    badge: 'CW 相对运动',
  },
  deorbit: {
    objective: '寿命到期的卫星需要离轨，在截止前向下穿越 120 km 大气层界面。',
    training: '调整逆向制动量，观察近地点下降。用时间轴确认实际穿越时刻，尝试减少燃料消耗。',
    code: 'DEORBIT · 离轨',
    accent: '#fb923c',
    badge: '受控再入',
  },
  reentry: {
    objective: '飞船从圆轨道返回地面，经历离轨制动、大气减速和降落伞着陆。',
    training: '配合调整制动量和开伞高度，检查峰值过载、开伞速度与触地速度是否满足限制。',
    code: 'ENTRY · 返回',
    accent: '#f97316',
    badge: '气动热与伞降',
  },
  lunar: {
    objective: '从地球圆轨道出发，在首次近月时制动，让探测器进入环月圆轨道。',
    training: '设定近月高度并反算注入速度，再调整近月点制动量，检查捕获后的近月点和远月点。',
    code: 'TLI · 奔月',
    accent: '#fbbf24',
    badge: '三体轨道',
  },
  freeReturn: {
    objective: '从 400 km 圆轨道一次点火飞向月球，借月球引力转向后无动力返回地球。',
    training: '微调注入速度，观察近月高度和返航路径。确保 9 天内穿越 120 km 界面，且入界角合格。',
    code: 'TLI · 返航',
    accent: '#f59e0b',
    badge: '自由返回',
  },
  landing: {
    objective: '着陆器已到达月面上方数百米，需要在燃料耗尽前平稳落入指定区域。',
    training: '选择点火高度和末段下降速度，进阶时调整推力及水平制动，兼顾落点和两个方向的触地速度。',
    code: 'LGC · 着陆',
    accent: '#fcd34d',
    badge: '动力下降',
  },
  planet: {
    objective: '覆盖水星至海王星及冥王星共 9 颗行星，执行双曲线进近途中修正与近心点逆向捕获制动。',
    training: '在工作台顶部一键切换目标行星：B1 调整近心高度避开大气层与行星环，B2 逆向制动进入环绕轨道。',
    code: 'POI · 行星',
    accent: '#f59e0b',
    badge: '9 颗行星',
  },
  moon: {
    objective: '覆盖月球、火卫一、伽利略四卫星、土卫二/五/六/八、天卫三/四/五、海卫一与冥卫一共 15 颗主要卫星。',
    training: '在顶部切换目标卫星，观察背后巨行星天景与差异悬殊的引力井，完成精密途中修正与近心捕获入轨。',
    code: 'MOI · 卫星',
    accent: '#67e8f9',
    badge: '15 颗卫星',
  },
  l1: {
    objective: '探测器在距地球约 150 万公里的日地 L1 点附近运行，微小速度误差会使它逐渐偏离标称轨道。',
    training: '沿日地连线及其垂直方向修正速度，比较不同点火时机下 30 天内的最大位置偏差和末端速度偏差。',
    code: 'L1 · 维持',
    accent: '#38bdf8',
    badge: '拉格朗日点',
  },
  asteroid: {
    objective: '探测器将飞越一颗半径 10 km 的模拟小行星，需要留出安全距离并在最近点附近拍摄。',
    training: '先用横向变速调整飞越高度，再根据预计最近点时刻提前或推迟拍摄，检查高度与拍摄时差。',
    code: 'FLYBY · 飞越',
    accent: '#a3e635',
    badge: '深空飞越',
  },
};

const STATION_NAMES = {
  l1: 'L1 · 轨道维持控制席',
  asteroid: 'FLYBY · 小行星探测席',
  landing: 'LGC · 月面着陆制导席',
  docking: 'RVD · 交会对接操控席',
  reentry: 'ENTRY · 返回再入控制席',
  lunar: 'TLI · 地月转移操控席',
  freeReturn: 'TLI · 绕月返航操控席',
  geo: 'GEO · 同步定点调相席',
  constellation: 'CONST · 星座部署调相席',
  debris: 'COL · 碎片规避控制席',
  plane: 'PLANE · 轨道面控制席',
  deorbit: 'DEORBIT · 受控离轨席',
  transfer: 'GNC · 轨道机动操控席',
  planet: 'POI · 行星捕获控制席',
  moon: 'MOI · 卫星捕获控制席',
};

const DIFFICULTIES = [
  { id: 'easy', label: '基础' },
  { id: 'medium', label: '标准' },
  { id: 'hard', label: '挑战' },
];

const PLANETS = physics.SOLAR_BODY_LIST.filter((b) => b.kind === 'planet');
const MOONS = physics.SOLAR_BODY_LIST.filter((b) => b.kind === 'moon');

const GUIDE_SECTIONS = [
  {
    title: '操作说明与触控手势',
    items: [
      '引导课程从 400 km 圆轨道出发：调节点火速度，观察预测值，点击「执行仿真」即可观看三维变轨过程。',
      '单指在三维视图中拖动可旋转视角，双指捏合可缩放，也可点击工具栏 + / − 按钮缩放或点击「复位」回到默认视角。',
      '默认启用「导播」模式：播放时依据真实轨道事件自动切换全景与特写并在关键时刻自动降速；手动拖动或点击 3D / 俯视 / 侧视 / 跟随可随时接管镜头。',
      '入门模式提供辅助控制与一键反算；进阶模式开放完整 RTN 三轴指令、自定义点火时刻及模型实验。切换控制模式保留当前方案。',
      '速度增量单位为 m/s：正 T（青色）是轨道面内垂直于半径的横向；正 R（玫红）指向地心/天体中心外侧径向；正 N（紫色）沿轨道角动量法向。',
    ],
  },
  {
    title: '1. 轨道升降（霍曼转移）',
    items: [
      '圆轨道上没有唯一的近、远地点，可立即点火或按半圈、一圈安排等待时间。',
      '升轨时先施加正向 +T 脉冲抬高远地点，滑行半圈到达远地点后再施加 +T 脉冲圆化轨道；降轨则相反使用逆向 −T 脉冲。',
    ],
  },
  {
    title: '2. 降低近地点（受控离轨）',
    items: [
      '在远地点施加逆向 −T 脉冲，将对侧近地点压低至 120 km 大气层再入阈值以下。',
      '仿真在航天器向下穿越 120 km 高度界面时结束，并检查穿越时刻是否在任务时限内。',
    ],
  },
  {
    title: '3. 轨道面调整（倾角变更）',
    items: [
      '升降交点以目标轨道面为基准。若一次瞬时点火转入目标面，应在初始面与目标面的交线（升交点 AN / 降交点 DN）处施加法向 N 脉冲。',
      '若只施加纯法向 ΔvN，合成速度会增大并把圆轨道拉成椭圆；保持圆轨道需配合微小逆向 ΔvT = v·(cos Δi − 1)，使速度矢量纯旋转而不改变速率。',
    ],
  },
  {
    title: '4. 空间碎片规避（DCA / TCA）',
    items: [
      '提前半圈施加微小的横向 ±T 脉冲改变轨道周期，只需数 m/s 的 Δv 即可让卫星提前或滞后到达交汇区，大幅拉开最小交会距离（DCA）。',
      '同时需确保整个预警窗口内卫星高度保持在任务允许的轨道高度带内。',
    ],
  },
  {
    title: '5. 地月空间转移、自由返回与月面软着陆',
    items: [
      '地月转移采用共面圆型限制性三体模型：B1 沿 +T 加速奔月，首次在月面上方 60000 km 内经过近月点时，B2 自动沿月心 −T 制动捕获。',
      '绕月自由返回只需一次离地注入，借月球引力转向后无动力返航并在 9 天内按合格入界角穿越 120 km 地球大气界面。',
      '月球软着陆模拟月面恒重力下的末段动力下降，兼顾目标着陆点距离及垂直/水平触地速度限制。',
    ],
  },
  {
    title: '6. 交会对接全过程',
    items: [
      '低轨追赶后使用 CW 线性相对运动方程瞄准 400 m 停泊点，近距段依次停泊于 400 m、30 m 和 5 m，并检查径向余差、轴线夹角与接触速度。',
      '勾选「停泊点暂停」可在停泊点实时调整对准或撤离指令；5 m 检查未通过或主动撤离时安全退回 30 m 停泊点。',
    ],
  },
  {
    title: '7. 飞船返回再入',
    items: [
      '在 120 km 界面从二体轨道切换为含指数大气阻力的弹道飞行。制动过浅可能反弹跳出大气层，过深则会造成峰值过载超限。',
      '主伞在设定高度尝试开启一次，超速则锁止；展开需 12 s（标准模型），过晚开伞将导致触地速度超标。进阶模式支持大气与伞面参数实验。',
    ],
  },
  {
    title: '8. 太阳系行星与主要卫星捕获（24 颗天体）',
    items: [
      '涵盖水星至海王星及冥王星 9 颗行星，以及月球、火卫一、伽利略四卫星、土卫二/五/六/八、天卫三/四/五、海卫一、冥卫一 15 颗主要卫星。',
      '探测器沿双曲线进入引力圈：先以 B1 途中修正瞄准安全近心点（规避撞击、高层大气烧毁及土星/天王星主星环危险带），再于首次近心点施加 B2 逆向捕获制动进入目标环绕轨道。',
    ],
  },
  {
    title: '物理模型说明',
    items: [
      '本程序用于航天轨道力学教学与实训。轨道机动采用瞬时脉冲，推进剂不足时该次点火及后续指令不执行。',
      '三维视图中的航天器尺寸、大气散射、云层光照与结算动画用于直观展示，核心轨道计算与网页版共享同一套确定性物理内核。',
    ],
  },
];

function getMissionCardData(type, draftMap, currentPracticeType) {
  const meta = physics.SCENARIO_META[type];
  const g = MISSION_GUIDE[type];
  return {
    type,
    name: meta.name,
    short: meta.short,
    code: g.code,
    accent: g.accent,
    badge: g.badge,
    objective: g.objective,
    training: g.training,
    isCurrent: currentPracticeType === type,
    hasDraft: !!(draftMap && draftMap[type]),
  };
}

function getStationLabel(scenario) {
  if (!scenario) return 'GNC · 轨道操控席';
  if ((scenario.type === 'planet' || scenario.type === 'moon') && scenario.body) {
    return `${scenario.body.code} · ${scenario.body.short}捕获控制席`;
  }
  return STATION_NAMES[scenario.type] || 'GNC · 轨道操控席';
}

module.exports = {
  MISSION_GROUPS,
  MISSION_GUIDE,
  STATION_NAMES,
  DIFFICULTIES,
  PLANETS,
  MOONS,
  GUIDE_SECTIONS,
  getMissionCardData,
  getStationLabel,
};
