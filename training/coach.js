(() => {
  'use strict';

  const PLANNING_TO_SUBJECT = {
    orbit: 'transfer',
    deploy: 'constellation',
    capture: 'lunar',
    return: 'freeReturn',
    meet: 'meet',
    tour: 'tour',
  };

  const GLOSSARY = {
    perigee: {
      name: '近地点 / 近心点',
      def: '轨道上距离中心天体表面最近的点，此处飞行速度最大。',
      tip: '在近地点顺向加速会抬高对侧远地点；逆向减速则先压低远地点。',
    },
    apogee: {
      name: '远地点 / 远心点',
      def: '轨道上距离中心天体表面最远的点，此处飞行速度最小。',
      tip: '在远地点加速会抬高对侧近地点，常用于升轨后的圆化或高空低耗转面。',
    },
    dv: {
      name: '速度增量 Δv',
      def: '推进系统施加给航天器的瞬时速度变化量（m/s），直接决定燃料消耗。',
      tip: '正值 +T 沿飞行方向加速，负值 −T 逆向减速。',
    },
    hohmann: {
      name: '霍曼转移',
      def: '两个共面圆轨道间最省能量的双脉冲转移：先变椭圆触及目标高度，再到对侧拱点圆化。',
      tip: '升轨两次均加速（远地点圆化）；降轨两次均减速（近地点圆化）。',
    },
    rtn: {
      name: 'RTN 轨道坐标系',
      def: 'R 径向（背离地心向外）、T 横向/切向（沿飞行方向）、N 法向（垂直轨道面）。',
      tip: 'T 改轨道大小与能量，N 改轨道倾角，R 主要旋转拱线与偏心率。',
    },
    inclination: {
      name: '轨道倾角与 Δi',
      def: '轨道平面与参考赤道面的夹角；任务输入的是带符号的变化量 Δi 而非目标倾角。',
      tip: '改变倾角必须在交点处施加法向增量，并配合切向负补偿保持圆轨。',
    },
    node: {
      name: '轨道交点（升/降交点）',
      def: '当前轨道平面与目标轨道平面的两条交线位置，是纯改倾角唯一有效点火点。',
      tip: '远离交点施加法向机动会引入多余的升交点赤经偏移。',
    },
    phasing: {
      name: '调相轨道',
      def: '利用半长轴与周期的对应关系，通过暂入偏心轨道改变一圈用时，从而调整经度或星间相位。',
      tip: '加速抬轨周期变长反而向西慢漂；减速降轨周期变短反而向东快追。',
    },
    dca: {
      name: '最小交会距离 DCA',
      def: '整个预警时段内航天器与空间碎片之间的最短空间距离。',
      tip: '避撞需排查全部接近谷底，避免躲过第一次却引入新的过近接触。',
    },
    dockGate: {
      name: '停泊点与放行联锁',
      def: '交会对接在 400 m、30 m、5 m 设置的分段停泊核验点，确认位置、姿态与速度达标才放行。',
      tip: '5 m 处若位置或轴线角超限，应先修正或撤离至 30 m 安全点。',
    },
    reentryCorridor: {
      name: '再入走廊',
      def: '飞船切入 120 km 大气界面的允许角度与速度区间：过浅会弹跳逃逸，过陡则过载与热流超限。',
      tip: '离轨制动决定再入角，开伞高度平衡开伞动压与触地速度。',
    },
    capture: {
      name: '引力捕获',
      def: '探测器在近心点逆向减速，使相对中心天体速度低于逃逸速度，从双曲线飞掠转为闭合椭圆环绕。',
      tip: '先确保近心高度避开大气或行星环红线，再在近心点实施捕获制动。',
    },
    oberth: {
      name: '奥伯特效应',
      def: '在引力井最深、速度最快的近心点点火，单位 Δv 带来的轨道能量变化最大、最省推进剂。',
      tip: '地月/行星捕获制动通常选在首次近心点进行。',
    },
    freeReturn: {
      name: '自由返回轨迹',
      def: '完成允许的最后一次机动后，不再点火，完全依靠月球引力转向自然返回地球入界走廊。',
      tip: 'L1 只允许地球轨道一次注入；L2/L3 须在月球飞越前完成必要中途修正。',
    },
    gravityLoss: {
      name: '重力损耗',
      def: '月球软着陆期间，发动机对抗重力悬停或缓降所白白消耗的额外速度增量。',
      tip: '点火过早会拉长悬停时间大幅耗油；过晚则来不及减到安全触地速度。',
    },
    lagrangeL1: {
      name: '日地 L1 点',
      def: '位于太阳与地球连线上、距地球约 150 万公里的引力平衡鞍点（注意区别于 L1 基础计算层级）。',
      tip: '该点动力不稳定，微小速度偏差会在数周内指数级放大，宜尽早反向修正。',
    },
    flyby: {
      name: '近距飞越与拍摄偏移',
      def: '探测器不减速入轨而高速掠过小天体；拍摄偏移以预计最近点时刻为零点（负为前、正为后）。',
      tip: '先通过横向修正确保安全飞越高度，再用带符号秒数对准最近点拍摄。',
    },
    lambert: {
      name: '兰伯特转移与发射窗口',
      def: '已知起点、终点位置与飞行时间，反求两端所需转移速度的经典轨道求解方法。',
      tip: '在 L2/L3 辅助计算工具中可先查发射窗口再做兰伯特计算，降低总 Δv。',
    },
    preview: {
      name: '规划预演与正式执行',
      def: '预演按名义模型预测轨迹，不扣燃料也不揭示未来扰动；L3 正式执行会推进真实状态且不可撤销。',
      tip: '每次修改待执行计划后应重新预演，执行一步后务必核对实际与计划偏差。',
    },
    robustness: {
      name: '方案优化分与鲁棒性',
      def: '达标后相对基准计优化分（达基准 100 分，优于基准可超 100）；鲁棒性衡量 L3 跨扰动场景保底能力。',
      tip: 'L2 不计鲁棒性；硬约束全部通过是取得优化分的前提。',
    },
    blindWalk: {
      name: '盲走与移动队列',
      def: '巡视器按给定方向、闭环标志、曲率（0 为直行）和里程/时间行驶，途中不主动避障。',
      tip: '加入队列后单步执行按钮会锁定，核对顺序后点击「发送队列」统一下发。',
    },
    parkingHeading: {
      name: '停车朝向与相机云台',
      def: '车头朝向按北起顺时针量取；相机云台方位以当前车头为 0°（右正）、俯仰上正，两者分开计算。',
      tip: '车头合格不等于目标入框，停稳对准车头后仍需转动云台瞄准目标。',
    },
    effectiveImaging: {
      name: '有效成像与排查顺序',
      def: '目标指定部位入框、无视线遮挡且光照清晰。照片“有效样本 100%”仅表示曝光未截断。',
      tip: '拍照未通过时按「停车位置 → 车头朝向 → 入框与遮挡 → 光照曝光」顺序排查。',
    },
    visualFix: {
      name: '受限遥操作与视觉定位',
      def: '无外部上帝视角时，盲走会累积打滑里程计误差；停车执行视觉定位可重新收敛位姿估计。',
      tip: '受限模式仅提供估计位姿与相机画面，任务结束后才显示真实轨迹供复盘。',
    },
  };

  function step(title, action, observe, why, selectors, tag, check) {
    return { title, action, observe, why, selectors, tag, check };
  }

  function makeL2Plan(subjectName, specGoal, buildTip, previewTip, terms) {
    return {
      subject: subjectName,
      levelLabel: 'L2 综合规划',
      terms,
      steps: [
        step(
          '核对任务硬约束与目标清单',
          '阅读场景上方的目标，展开「全部条件」，记下关键轨道、时间与推进剂边界。',
          '对照目标卡中的当前差距和剩余推进剂。',
          specGoal,
          ['#ol-goal', '#ol-spec', '#ol-state'],
          '查看目标与状态',
          (c) => c.actions.labInspect || c.lab.hasPlan || c.lab.done
        ),
        step(
          '编排待执行指令或调用辅助计算',
          buildTip,
          '观察「待执行计划」，选中一步调整参数。',
          '指令按顺序衔接飞行阶段，合理选择机动时机可兼顾多约束并显著省燃料。',
          ['#ol-guide-add', '#ol-op', '#ol-add', '#ol-tools', '#ol-cards'],
          '编排机动计划',
          (c) => c.lab.hasPlan || c.lab.done
        ),
        step(
          '先预演再定位首个未通过项',
          '点击「预演」查看橙色虚线预测轨迹与诊断提示，优先修正第一项超差约束。',
          previewTip,
          '规划预演零燃耗、不改变飞行状态，可反复迭代至硬约束全部通过。',
          ['#ol-preview', '#ol-msg', '#ol-sky'],
          '点击预演验证',
          (c) => c.actions.labPreview || c.lab.previewPass || c.lab.done
        ),
        step(
          '提交完整方案并解读优化分',
          '确认预演达标后点击「提交完整方案」，完成后可对比「叠加基准」复盘节油空间。',
          '观察状态栏达标结论、方案优化分（优于基准可超 100）与剩余资源。',
          'L2 一次性提交整套方案，满足全部硬约束后仍可通过优化时机提升效率分。',
          ['#ol-step', '#ol-report', '#ol-ref'],
          '提交完整方案',
          (c) => c.lab.done
        ),
      ],
    };
  }

  function makeL3Plan(subjectName, riskWhy, reactTip, terms) {
    return {
      subject: subjectName,
      levelLabel: 'L3 自主决策',
      terms,
      steps: [
        step(
          '确认目标约束与扰动场景规则',
          '查看当前目标约束与顶部「扰动场景」序号，明确已执行指令及燃耗不可撤销。',
          '观察顶部剩余推进剂、场景进度与目标卡里的达标条件。',
          riskWhy,
          ['#ol-goal', '#ol-kpi', '#ol-state'],
          '确认目标与场景',
          (c) => c.lab.hasPlan || c.lab.executed > 0 || c.lab.done
        ),
        step(
          '编排计划并先做名义预演',
          '在右侧编排初步指令（可借助辅助计算工具）并点击「预演」检验名义可行性。',
          '观察橙色预测轨迹与诊断提示（预演不耗燃料，也不预知未来扰动）。',
          '先在名义模型下验证方案逻辑，再分步进入含真实偏差的正式执行。',
          ['#ol-cards', '#ol-tools', '#ol-preview'],
          '预演名义方案',
          (c) => c.actions.labPreview || c.lab.executed > 0 || c.lab.done
        ),
        step(
          '分步「执行一步」并核对实测偏差',
          '点击「执行一步」推进单条指令，随即核对「执行明细」中的计划与实际 Δv 偏差。',
          '观察时间轴已执行历程（✓）、实耗燃料、以及是否出现条件变化提示。',
          '执行后上一次预演即过期，必须依据最新实测轨道与剩余推进剂决定下一步。',
          ['#ol-step', '#ol-audit', '#ol-log'],
          '分步正式执行',
          (c) => c.lab.executed > 0 || c.lab.done
        ),
        step(
          '在线修订后续计划并完成结算',
          reactTip,
          '观察重预演结果、本场景得分；完成后可切换「下一场景」检验鲁棒性。',
          '「结束」会立即结算当前场景；若仍有待执行机动，请执行完毕后再结算，练手可用分支保留原历程。',
          ['#ol-cards', '#ol-preview', '#ol-end', '#ol-next', '#ol-branch'],
          '修订计划或结算',
          (c) => c.lab.done
        ),
      ],
    };
  }

  const CURRICULUM = {
    'lesson:L1': {
      subject: '首课 · 霍曼转移升轨',
      levelLabel: '入门首课',
      terms: ['hohmann', 'apogee', 'perigee', 'dv'],
      steps: [
        step(
          '对照原轨道并设定首次加速',
          '先观察 400 km 原圆轨（0 m/s 仿真会停在原轨），再拖动 B1 加速滑块提高增量。',
          '观察遥测区「预计远地点」数值及三维虚线椭圆向 600 km 抬升。',
          '沿飞行方向加速会增加轨道能量，把 180° 对侧的远地点抬高，点火点成为近地点。',
          ['#inputDvT', '#simpleRange0', '#hudCard2Val'],
          '拖动加速滑块',
          (c) => c.l1.lessonStage > 1 || (Math.abs(c.l1.dv0) > 0.5 && c.l1.haOk)
        ),
        step(
          '播放转移过程，观察回落现象',
          '预计远地点进入 590–610 km 后启动仿真，看卫星经过最高点后为何仍会下落。',
          '观察三维转移椭圆和遥测「近地点」仍停在 400 km。',
          '单次加速只能抬高对侧顶点，卫星到远地点时速度低于圆轨道速度，必须二次点火保持高度。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '启动仿真观察',
          (c) => c.l1.lessonStage >= 2 || c.actions.l1Play
        ),
        step(
          '在远地点二次加速圆化轨道',
          '进入第二步后确认选中 B2，拖动第二次加速滑块，把近地点抬升到 590–610 km。',
          '观察遥测「预计近地点」与右侧达标芯片变化。',
          '在远地点沿切向补足圆轨道速度，轨道另一端（原近地点）随之抬起并完成圆化。',
          ['#inputDvT', '#burnTabsRow', '#hudCard1Val'],
          '调节第二次加速',
          (c) => c.l1.lessonStage >= 3 || (c.l1.lessonStage === 2 && c.l1.passed)
        ),
        step(
          '验证全程达标，挑战独立试题',
          '点击运行仿真完成首课校验，随后可点击下方「独立试题」独立解一道轨道转移题。',
          '观察两端高度、燃耗均达标后的复盘结论。',
          '掌握“先抬对侧、再到拱点圆化”的因果后，独立题将检验升轨与降轨方向的灵活迁移。',
          ['#btnQuickSim', '#btnRunSim', '#missionConstraintsCard'],
          '运行验证并巩固',
          (c) => c.l1.lessonStage >= 3 || (c.l1.finished && c.l1.passed)
        ),
      ],
    },

    'transfer:L1': {
      subject: '轨道转移',
      levelLabel: 'L1 基础计算',
      terms: ['hohmann', 'dv', 'perigee', 'apogee'],
      steps: [
        step(
          '判断升轨还是降轨方向',
          '对比当前初始轨道与目标圆轨区间，先确定本题需要升轨（正值 +T）还是降轨（负值 −T）。',
          '观察任务约束卡中的目标高度范围与三维目标轨道圈。',
          '切向正值加速抬高对侧顶点，负值减速压低对侧顶点，判断方向可避免符号输反。',
          ['#missionConstraintsCard', '#hudCard1Val', '#hudCard2Val'],
          '核对目标高度',
          (c) => Math.abs(c.l1.dv0) > 0.1 || c.l1.passed
        ),
        step(
          '调节 B1 改变对侧拱点高度',
          '拖动第一次点火滑块（升轨取正、降轨取负），让转移轨道的另一端落入目标高度区间。',
          '观察预测远地点（升轨）或近地点（降轨）及三维虚线转移椭圆。',
          '第一次脉冲改变轨道半长轴，使卫星沿椭圆过渡轨道刚好触及目标高度。',
          ['#simpleRange0', '#inputDvT', '#burnTabsRow'],
          '调节第一次点火',
          (c) => c.l1.farEndOk || c.l1.passed
        ),
        step(
          '在对应拱点用 B2 圆化轨道',
          '调节第二次点火（进阶请切换 B2 并核对远/近地点时机），把轨道另一端也拉入目标区间。',
          '观察预测近/远地点同时进入容差范围，状态芯片变为预计达标。',
          '升轨在远地点加速圆化，降轨在近地点减速圆化；两端高度一致才形成圆轨道。',
          ['#simpleRange1', '#burnTabsRow button:nth-child(2)', '#autoCircular', '#inputDvT'],
          '调节第二次圆化',
          (c) => c.l1.passed
        ),
        step(
          '核验推进剂并运行仿真',
          '确认预计燃耗不超过预算后点击开始仿真，观察完整双脉冲变轨过程。',
          '观察三维轨道过渡、点火时机与最终判分结果。',
          '霍曼转移在共面圆轨道间耗能最小，仿真可核验实际执行时刻与燃料余量。',
          ['#btnQuickSim', '#btnRunSim', '#hudFuelUsed'],
          '启动仿真验证',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'plane:L1': {
      subject: '轨道面调整',
      levelLabel: 'L1 基础计算',
      terms: ['inclination', 'node', 'rtn', 'dv'],
      steps: [
        step(
          '计算倾角变化量 Δi（非最终倾角）',
          '对照初始倾角与目标倾角，确定需要调整的带符号倾角变化量 Δi。',
          '观察任务约束卡中的目标倾角、允许夹角及三维轨道交线。',
          '轨道面旋转需绕过地心的交线进行，输入变化量 Δi 而非目标倾角本身。',
          ['#missionConstraintsCard', '#viewport3d'],
          '核对倾角变化量',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '确认在升交点或降交点实施机动',
          '入门控制已自动对齐交点；进阶控制请在时机栏确认升交点或降交点再调法向分量 ΔvN。',
          '观察三维中当前轨道面与目标轨道面的夹角收缩情况。',
          '只有轨道交点同时位于新旧两轨道面上，在此转向才不会产生额外的轨道面偏斜。',
          ['.timing', '#simpleRange0', '#inputDvN'],
          '在交点调节转面',
          (c) => c.l1.angleOk || c.l1.passed
        ),
        step(
          '法向转面配合切向保圆补偿',
          '调节倾角变化量或法向分量；进阶下可点击「按当前 N、R 补偿横向速度」消除轨道拉长。',
          '观察预测夹角与近/远地点高度是否同时保持在目标圆轨范围内。',
          '纯法向脉冲会增大合速率使远地点升高，配合略微逆向 ΔvT 才能保持原圆轨高度。',
          ['#simpleRange0', '#compensate', '#inputDvT', '#prevVal1'],
          '兼顾夹角与圆轨',
          (c) => c.l1.passed
        ),
        step(
          '检查高额燃耗并播放验证',
          '确认倾角夹角、轨道高度与燃料预算全部达标后运行仿真，观察三维轨道面转向。',
          '观察燃耗占比及交点点火瞬间的速度矢量偏转。',
          '改倾角所需 Δv = 2v·sin(Δi/2)，在低轨高速条件下尤为耗油。',
          ['#btnQuickSim', '#btnRunSim', '#hudFuelUsed'],
          '运行转面仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'geo:L1': {
      subject: '同步卫星定点',
      levelLabel: 'L1 基础计算',
      terms: ['phasing', 'dv', 'perigee', 'apogee'],
      steps: [
        step(
          '判断向东还是向西漂移',
          '查看起点经度与目标经度差，明确卫星需要相对地表向东漂还是向西漂。',
          '观察任务约束卡、曲线区任务统计及当前星下点经度。',
          '同步轨与地球同速自转；要向西漂需周期变长，要向东漂需周期变短。',
          ['#missionConstraintsCard', '#missionStats', '#hudCard1Val'],
          '判断漂移方向',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '用切向变速建立调相漂移轨',
          '拖动切向变速滑块：向西漂给正值（抬高轨道慢漂），向东漂给负值（降低轨道快追）。',
          '观察预测「定点偏差」收敛方向与三维漂移椭圆。',
          '开普勒第三定律决定轨道越高周期越长——“加速反而变慢向西，减速反而变快向东”。',
          ['#range-dvT', '#cmd-dvT', '#prevVal1'],
          '调节切向漂移量',
          (c) => Math.abs(c.l1.dv0) > 0.05 || c.l1.passed
        ),
        step(
          '权衡漂移圈数、用时与燃料',
          '核对预计漂移用时与燃料预算；进阶模式可调整漂移圈数，以时间换燃料或加速到位。',
          '观察预测用时、燃料余量与状态芯片。',
          '漂移圈数越多，每圈所需周期差越小，往返变轨 Δv 越省燃料，但须守住截止时间。',
          ['#range-loops', '#cmd-loops', '#prevVal2', '#hudFuelUsed'],
          '核对圈数与时限',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真确认圆化定点保持',
          '预测达标后启动仿真，观察卫星漂移到位后自动圆化并在目标经度稳定保持一圈。',
          '观察星下点经度与目标偏差实时归零并保持稳定。',
          '到位后须以等大反向脉冲恢复 24 小时同步周期，否则卫星会继续漂过目标经度。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '启动定点仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'constellation:L1': {
      subject: '星座部署',
      levelLabel: 'L1 基础计算',
      terms: ['phasing', 'dv', 'perigee', 'apogee'],
      steps: [
        step(
          '明确星座星数与目标相位间隔',
          '查看需部署卫星总数与每次释放应错开的相位角（360° / N），兼顾单星燃料与总时限。',
          '观察任务约束卡与三维圆轨道上的分布空槽。',
          '同一圆轨多星部署依赖调相椭圆的周期差，让母星每次回到切点时错开固定相位。',
          ['#missionConstraintsCard', '#missionStats'],
          '查看星数与间隔',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '调节调相切向速度 Δv',
          '拖动切向变速滑块，使调相轨周期与目标圆轨之差恰好对应一个相邻星相位间隔。',
          '观察预测「最大间隔误差」及下方「曲线与态势」中的相邻间隔。',
          '周期差决定每圈的相位推进量，切向 Δv 精度直接决定整条星座的均匀程度。',
          ['#range-dvT', '#cmd-dvT', '#prevVal1'],
          '调节调相速度',
          (c) => Math.abs(c.l1.dv0) > 0.05 || c.l1.passed
        ),
        step(
          '检查含首尾闭环的最大间隔误差',
          '核对含首尾两星在内的闭环间隔误差，以及释放间隔圈数（进阶）与燃料预算。',
          '观察状态芯片与预计部署总用时。',
          '单次微小相位误差会在多次释放后累积到末星与首星之间，必须整体闭环达标。',
          ['#range-loops', '#tabBtnPlanner', '#previewPassChip'],
          '核对闭环均匀度',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真观看分批释放入列',
          '方案达标后启动仿真，观察各颗卫星在切点依次入轨均匀布满整圆。',
          '观察遥测「已入列」星数逐步满额与三维星座成型。',
          '分批调相释放能以一次发射完成同轨面多星等距组网。',
          ['#btnQuickSim', '#btnRunSim', '#hudCard1Val'],
          '运行部署仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'debris:L1': {
      subject: '碎片规避',
      levelLabel: 'L1 基础计算',
      terms: ['dca', 'dv', 'phasing', 'perigee'],
      steps: [
        step(
          '排查全部接近事件与最危险时刻',
          '展开下方「曲线与态势」查看相对距离曲线，找到低于安全门槛（DCA）的最低谷时刻。',
          '观察距离曲线中的全部极小值波谷与三维红色碎片轨道。',
          '周期性轨道交会往往不止一次接近，躲开第一次后仍可能在下个周期再次迫近。',
          ['#tabBtnPlanner', '#debrisChartBox', '#missionConstraintsCard'],
          '查看接近曲线',
          (c) => c.actions.l1Tab || c.actions.l1Edit || c.l1.passed
        ),
        step(
          '提前施加小幅切向机动错开交会',
          '拖动切向规避滑块（正值加速或负值减速均可尝试），提前微调周期以错开交会时刻。',
          '观察距离曲线谷底整体抬高以及预测最小间距变化。',
          '提前施加几米每秒的小脉冲，经数十分钟飞行就能累积出数公里的沿轨错开安全距。',
          ['#simpleRange0', '#inputDvT', '#debrisChartBox'],
          '小幅切向避撞',
          (c) => Math.abs(c.l1.dv0) > 0.05 || c.l1.passed
        ),
        step(
          '检查是否引入新接近并守住高度窗',
          '核对整个预警期内所有接近点均 ≥ 安全距离，且近/远地点仍在任务允许高度区间内。',
          '观察约束卡中每一项状态与预计燃料消耗。',
          '过猛的避撞会破坏工作轨道高度，或无意中将卫星推入另一颗碎片的交会窗口。',
          ['#missionConstraintsCard', '#previewPassChip', '#hudCard1Val'],
          '核对高度与全谷底',
          (c) => c.l1.passed
        ),
        step(
          '仿真核验全程安全通过',
          '全部约束达标后启动仿真，或点击曲线危险时刻跳转特写确认安全间距。',
          '观察交会瞬间与碎片的实际错开距离。',
          '真实在轨避撞需兼顾碰撞概率、任务轨道保持与最小推进剂消耗。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '播放避撞检验',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'docking:L1': {
      subject: '交会对接全过程',
      levelLabel: 'L1 基础计算',
      terms: ['dockGate', 'phasing', 'dv', 'rtn'],
      steps: [
        step(
          '了解 400 m → 30 m → 5 m 停泊节点',
          '阅读任务约束卡中的位置、轴线角与接触速度范围，了解三级停泊安全门流程。',
          '观察约束指标与三维双星相对位置。',
          '低轨交会对接必须逐级减速并分段停泊核对，防止高速逼近导致结构碰撞。',
          ['#missionConstraintsCard', '#dockSteps'],
          '查看对接约束',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '设置远程交会用时与接触速度',
          '调节「远程交会用时」平衡燃耗与时限，并将「接触速度」调入允许速度窗口。',
          '观察预计燃耗、剩余时限与状态芯片。',
          '追赶过快消耗额外变轨燃料；接触速度过快超冲击上限，过慢则难以触发捕获锁紧。',
          ['#dock-minutes', '#dock-speed', '#previewPassChip'],
          '调节交会与接触速',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '核对 5 m 放行联锁与偏差修正',
          '查看 5 m 放行联锁检查栏；进阶可调节径向/轴线修正，或开启「各停泊点暂停」练习放行与撤离。',
          '观察「5 m 放行联锁检查」读数与放行判定。',
          '5 m 是接触前最后防线，任一位置或姿态角超限都必须修正或主动撤离至 30 m。',
          ['#dockReadings', '#dock-trim', '#dock-angle', '#dockHold', '#dockRetreat'],
          '核对 5 m 联锁',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真并执行停泊确认',
          '启动仿真；若启用停泊暂停，在 400 m / 30 m / 5 m 暂停提示时确认参数后再点继续直至对接。',
          '观察停泊阶段指示、相对距离与末端接触锁紧。',
          '分段停泊确认模拟载人交会中地面与航天员的联合安全决策。',
          ['#btnQuickSim', '#btnRunSim', '#dockPhase'],
          '运行并确认停泊',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'deorbit:L1': {
      subject: '降低近地点',
      levelLabel: 'L1 基础计算',
      terms: ['perigee', 'dv', 'reentryCorridor', 'rtn'],
      steps: [
        step(
          '确认 120 km 大气界限与截止时限',
          '读取初始轨道高度、燃料预算以及「截止前向下穿越 120 km」的考核条件。',
          '观察任务约束卡与三维地球大气界限层。',
          '受控离轨只需在规定时间内使轨迹下降穿越 120 km，不必把轨道压成圆。',
          ['#missionConstraintsCard', '#hudCard1Val'],
          '确认入界条件',
          (c) => Math.abs(c.l1.dv0) > 0.5 || c.l1.passed
        ),
        step(
          '增加逆向制动压低对侧近地点',
          '调大逆向制动量（进阶输负值 ΔvT），使预计近地点明显低于 120 km。',
          '观察遥测「预计近地点」下降与三维椭圆切入大气层。',
          '逆向减速削减轨道能量，最有效压低 180° 对侧的近地点高度。',
          ['#simpleRange0', '#inputDvT', '#prevVal1'],
          '调节逆向制动',
          (c) => c.l1.hpBelow120 || c.l1.passed
        ),
        step(
          '区分近地点够低与穿越过晚',
          '查看预计穿越 120 km 时刻是否在截止前；若近地点已低于 120 km 仍未达标，请再略增制动提前切入。',
          '观察状态芯片与时间轴上的入界标记。',
          '刚好擦到 120 km 需飞近半圈才到达，略加大制动可明显缩短入界耗时。',
          ['#previewPassChip', '#timeScrubber', '#simpleRange0', '#inputDvT'],
          '核对穿越时刻',
          (c) => c.l1.passed
        ),
        step(
          '适度节油并播放离轨验证',
          '在满足截止时间前提下收敛多余制动量以节省推进剂，然后运行仿真观察入界。',
          '观察燃耗与卫星向下穿越 120 km 大气界面的瞬间。',
          '卫星寿命末期余油紧张，精准离轨能在确保受控再入时节省推进剂。',
          ['#btnQuickSim', '#btnRunSim', '#hudFuelUsed'],
          '启动离轨仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'reentry:L1': {
      subject: '飞船返回再入',
      levelLabel: 'L1 基础计算',
      terms: ['reentryCorridor', 'dv', 'perigee'],
      steps: [
        step(
          '梳理再入、开伞、着陆三道硬约束',
          '读取峰值过载上限、主伞开伞速率上限、触地速率上限及返回总时限。',
          '观察任务约束卡与下方「曲线与态势」的返回事件节点。',
          '制动、气动减速与伞降前后强耦合，按时间顺序定位首个超限节点最清晰。',
          ['#missionConstraintsCard', '#profile'],
          '查看三阶段约束',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '调节离轨制动量控制过载与入界',
          '先调「制动量 −T」：制动不足会无法入界或滞空超时，制动过大则再入过陡导致过载超限。',
          '观察返回过程面板的入界速率、峰值过载与状态提示。',
          '制动量决定再入角：角度越陡切入稠密大气越快，气动减速峰值过载急剧增大。',
          ['#returnBrake', '#profile'],
          '调节离轨制动',
          (c) => c.l1.entryOk || c.l1.passed
        ),
        step(
          '调节开伞高度平衡开伞速与触地速',
          '再调「开伞高度」：开伞太高速度仍快会触发超速锁止；开伞太低来不及减速会触地过快。',
          '观察返回过程面板的「开伞速率」与「主伞状态」。',
          '飞船须借低空稠密大气降至亚声速再开伞，同时留足下降高度让主伞充分充气减速。',
          ['#returnOpen', '#returnEvents', '#previewPassChip'],
          '调节开伞高度',
          (c) => c.l1.passed
        ),
        step(
          '播放全过程并点选关键事件复盘',
          '达标后运行仿真，可点击「入界 / 过载峰 / 开伞 / 触地」按钮跳转观察三维态势。',
          '观察三维再入轨迹、过载变化与伞降着陆瞬间。',
          '回看气动峰值与开伞衔接，能直观体会载人飞船返回走廊的狭窄边界。',
          ['#btnQuickSim', '#returnEvents', '#viewport3d'],
          '仿真并查看事件',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'lunar:L1': {
      subject: '地月转移与捕获',
      levelLabel: 'L1 基础计算',
      terms: ['capture', 'oberth', 'perigee', 'dv'],
      steps: [
        step(
          '分清三阶段：近月、捕获、目标轨',
          '查看目标环月圆轨道高度及容差，明确 B1 负责奔月瞄准近月点，B2 负责近月制动捕获。',
          '观察任务约束卡、入门分步状态条与三维地月空间。',
          '到达近月点不等于被捕获，必须减速至逃逸速度以下才会从双曲线转为环月椭圆。',
          ['#missionConstraintsCard', '#basicStepGuide'],
          '明确地月两阶段',
          (c) => c.actions.l1Edit || c.l1.lunarArrived || c.l1.passed
        ),
        step(
          '设置 B1 奔月注入瞄准目标近月高度',
          '入门模式填期望近月高度后点「反算并应用 B1」（注意反算会重置 B2）；进阶用局部精调微调 B1 ΔvT。',
          '观察「预计近月高度」与三维奔月轨迹是否准确掠过目标高度。',
          '地月相距 38.4 万公里，地球出发速度 0.01 m/s 的微小变化就会使近月点偏移数十公里。',
          ['#targetPerilune', '#solveInjection', '#inputDvT', '#zoomInjection'],
          '瞄准近月高度',
          (c) => c.l1.lunarHpOk || c.l1.passed
        ),
        step(
          '在近月点施加 B2 逆向制动捕获圆化',
          '近月高度到位后，点「确认圆化 B2」（进阶切换 B2 调负值）先降到逃逸速度下实现捕获，再收敛远月点。',
          '观察近/远月点高度与状态芯片是否进入目标环月圆轨。',
          '依据奥伯特效应，在近月点最低处逆向制动最省推进剂；制动不足将飞掠逃逸。',
          ['#circularize', '#burnTabsRow button:nth-child(2)', '#inputDvT', '#previewPassChip'],
          '近月逆向制动',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真观察地月转移与近月制动',
          '全部硬约束达标后启动仿真，追踪探测器离地注入、地月巡航与近月捕获全过程。',
          '观察三维奔月弧段、近月点火特写与最终燃耗。',
          '完整的地月任务串联了地球引力井脱逸与月球引力井捕获两次关键机动。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '运行地月仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'freeReturn:L1': {
      subject: '绕月自由返回',
      levelLabel: 'L1 基础计算',
      terms: ['freeReturn', 'reentryCorridor', 'dv', 'perigee'],
      steps: [
        step(
          '明确 L1 单次点火与双重走廊约束',
          '读取目标近月高度范围、9 天返回时限与地球 120 km 入界角容差，注意本题仅近地轨道点火一次。',
          '观察任务约束卡与三维地月 8 字形轨迹。',
          '自由返回注入后不再使用发动机，完全依靠月球引力偏转将飞船送回地球大气走廊。',
          ['#missionConstraintsCard', '#missionStats'],
          '核对返回走廊',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '极小步长微调注入速度观察耦合变化',
          '以小步长微调「地月注入 Δv」，同步观察预计近月高度与返地入界角如何联动变化。',
          '观察遥测区「近月高度」与「入界角」两项预测值。',
          '注入速度微小变化会改变近月距离，进而放大月球引力偏转角，显著改变返地再入角。',
          ['#range-dvT', '#cmd-dvT', '#prevVal1', '#prevVal2'],
          '微调地月注入 Δv',
          (c) => c.l1.lunarArrived || c.l1.passed
        ),
        step(
          '同时收敛近月高度与地球入界走廊',
          '持续精细收敛注入量（进阶可配合注入前等待），使近月安全、9 天内返回与入界角同步达标。',
          '观察状态芯片与曲线区的地月相位、返回状态。',
          '入界角过浅会擦大气逃逸，过陡则过载致命，必须把两项指标同时压入允许窗口。',
          ['#range-dvT', '#range-delay', '#previewPassChip'],
          '收敛双项指标',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真观察无动力绕月返航',
          '全部达标后启动仿真，观察探测器绕过月球背面被折返并准确切入地球走廊。',
          '观察三维 8 字形返航路径及实时地心/月面高度。',
          '阿波罗任务采用自由返回轨道作为应急安全背书，确保主发动机失效也能自然回地。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '启动自由返回仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'landing:L1': {
      subject: '月球软着陆',
      levelLabel: 'L1 基础计算',
      terms: ['gravityLoss', 'dv', 'rtn'],
      steps: [
        step(
          '梳理初始高度、速度与着陆目标',
          '查看起始高度、下沉/水平初速、前方目标距离以及触地速度与推进剂上限。',
          '观察任务约束卡与任务统计中的初始运动状态。',
          '月球无大气可用降落伞，全程必须靠反推发动机消耗燃料将速度降至安全触地门限。',
          ['#missionConstraintsCard', '#missionStats'],
          '读取初始落区条件',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '设定主制动点火高度平衡安全与燃料',
          '调节「点火高度」：过低会制动不及硬着陆，过高则会延长悬停导致推进剂耗尽。',
          '观察预测「触地垂速」「落点偏差」与「预计燃耗」。',
          '点火越早重力损耗越大、越费燃料；点火越晚越省燃料但接近撞击边界。',
          ['#range-ignite', '#cmd-ignite', '#prevVal2', '#hudFuelUsed'],
          '调节主制动高度',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '协调末段下降速度与水平制动',
          '将「末段下降速度」控在安全上限内；进阶模式下协同调推力加速度与水平制动收敛落点偏差。',
          '观察预计落点偏差、触地垂速及状态芯片。',
          '软着陆需同时消去竖直和水平速度，否则即使垂速合格也可能偏离着陆区或侧翻。',
          ['#range-sink', '#range-power', '#range-trim', '#previewPassChip'],
          '收敛末段与落点',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真观察完整动力下降剖面',
          '全部指标达标后启动仿真，观察自由下落、主减速与末段缓降平稳衔接。',
          '观察三维月面逼近、实时高度与触地瞬间速度。',
          '合理衔接各下降段是月面着陆制导兼顾精度与燃料效率的核心。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '启动软着陆仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'planet:L1': {
      subject: '太阳系行星捕获',
      levelLabel: 'L1 基础计算',
      terms: ['capture', 'oberth', 'perigee', 'apogee'],
      steps: [
        step(
          '识别目标行星引力井与安全红线',
          '查看顶部当前行星（可一键切换 9 颗行星），分清不可穿越的大气/星环下限与目标捕获区间。',
          '观察顶部天体栏、约束卡及下方天体参数（μ、半径、安全净空）。',
          '各行星质量、大气厚度与行星环外缘差异极大，安全下限是红线，目标区是轨道指标。',
          ['#bodyPickerBar', '#missionConstraintsCard', '#profile'],
          '核对天体与安全红线',
          (c) => c.actions.l1Edit || c.l1.lunarArrived || c.l1.passed
        ),
        step(
          'B1 途中修正瞄准安全近心高度',
          '入门填期望近心高度并点「反算并应用 B1」；进阶微调 B1 途中修正，让进近轨安全落入近心目标区。',
          '观察「预计近心高度」与三维双曲线进近段是否远离红线。',
          '远离行星时施加极小横向速度即可大幅调整近心距，远比临近行星再纠偏省燃料。',
          ['#targetPeriapsis', '#solvePlanetaryB1', '#inputDvT', '#zoomInjection'],
          '瞄准行星近心点',
          (c) => c.l1.lunarHpOk || c.l1.passed
        ),
        step(
          'B2 近心逆向制动实现引力捕获',
          '安全抵达近心点后调大 B2 逆向制动（或点「计算捕获制动 B2」），先跌破逃逸速度再收敛远心点。',
          '观察捕获状态从双曲线转为椭圆，并核对近/远心点与燃耗。',
          '制动不足会继续逃逸飞掠；制动过强则会把远心点拉入大气层或行星环引发坠毁。',
          ['#solvePlanetaryB2', '#basicBrakeRange', '#burnTabsRow button:nth-child(2)', '#inputDvT'],
          '近心捕获制动',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真验证行星捕获入轨',
          '全部达标后启动仿真，观察探测器在目标行星近心点点火捕获并进入环绕轨道。',
          '观察三维捕获过程、速率跌破逃逸速度及最终轨道形态。',
          '深空行星任务常先捕获入大椭圆科学轨，在有限燃料内锁住深引力井。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '运行行星捕获仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'moon:L1': {
      subject: '主要卫星捕获',
      levelLabel: 'L1 基础计算',
      terms: ['capture', 'oberth', 'perigee', 'apogee'],
      steps: [
        step(
          '区分捕获目标卫星与背景母行星',
          '确认顶部选中的目标卫星（共 15 颗），注意近心高度一律从该卫星表面算起，母星仅作背景。',
          '观察顶部卫星栏与下方引力常数 μ、半径等尺度参数。',
          '卫星引力井远浅于行星（如火卫一速度仅米每秒级），必须以目标卫星自身尺度判断 Δv。',
          ['#bodyPickerBar', '#missionConstraintsCard', '#profile'],
          '确认目标卫星尺度',
          (c) => c.actions.l1Edit || c.l1.lunarArrived || c.l1.passed
        ),
        step(
          'B1 途中修正瞄准卫星近心高度',
          '输入期望近心高度并反算 B1（或进阶微调 B1），使进近轨安全掠过卫星表面进入目标近心区。',
          '观察预计近心高度与安全状态，避免撞击表面或飞偏。',
          '卫星半径小、引力作用区窄，途中瞄准精度直接决定能否进入可捕获近心窗口。',
          ['#targetPeriapsis', '#solvePlanetaryB1', '#inputDvT', '#zoomInjection'],
          '瞄准卫星近心点',
          (c) => c.l1.lunarHpOk || c.l1.passed
        ),
        step(
          'B2 近心点制动进入环卫轨道',
          '抵达目标近心高度后施加 B2 逆向制动，先低于逃逸速度完成捕获，再微调远心高度入差。',
          '观察捕获后近/远心点与推进剂预算芯片。',
          '在近心点实施逆向制动利用奥伯特效应最省燃料，过大制动同样会导致撞击卫星表面。',
          ['#solvePlanetaryB2', '#basicBrakeRange', '#burnTabsRow button:nth-child(2)', '#inputDvT'],
          '近心制动入轨',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真体验不同卫星引力井',
          '达标后启动仿真，观察巨行星天景下的卫星捕获过程，也可切换其他卫星横向对比。',
          '观察三维捕获轨道与实时速率变化。',
          '对比木卫、土卫与火卫一的捕获 Δv，可直观理解天体引力常数对任务代价的影响。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '运行卫星捕获仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'l1:L1': {
      subject: '日地 L1 点轨道维持',
      levelLabel: 'L1 基础计算',
      terms: ['lagrangeL1', 'dv', 'rtn'],
      steps: [
        step(
          '读懂日地旋转系与初始速度偏差',
          '明确“日地 L1 点”是空间拉格朗日平衡点：X 正向指地球，Y 正向沿公转方向；读取初始偏差。',
          '观察任务统计与约束卡中的初始 X/Y 速度偏差和 30 天位置/速度容差。',
          '日地 L1 点呈鞍点不稳定，毫不起眼的速度扰动会在数周内呈指数级发散飘离。',
          ['#missionConstraintsCard', '#missionStats'],
          '核对初始速度偏差',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '反向抵消 X 向与 Y 向速度偏差',
          '调节「X 向修正」与「Y 向修正」，施加与初始偏差相反方向的精细脉冲。',
          '观察遥测「预计最大位置偏差」与「末端速度偏差」迅速收敛。',
          '及时消除不稳定流形方向上的初始速度误差，可把探测器稳定约束在标称轨道附近。',
          ['#range-dx', '#range-dy', '#cmd-dx', '#cmd-dy'],
          '反向修正 X/Y 速度',
          (c) => c.l1.passed
        ),
        step(
          '理解延迟修正的指数放大效应',
          '核对极小的推进剂预算；进阶模式可试调「修正前等待」观察拖延数小时后位置偏差如何剧增。',
          '观察状态芯片与预测最大位置偏差的敏感度变化。',
          '在鞍点区域，修正拖延越久，漂移越大、拉回所需燃料也成倍攀升。',
          ['#range-waitHours', '#hudFuelUsed', '#previewPassChip'],
          '核对时机与燃料',
          (c) => c.l1.passed
        ),
        step(
          '运行 30 天深空轨道维持仿真',
          '全部指标达标后启动仿真，观察 30 天内探测器在日地旋转系中的受控轨迹。',
          '观察三维旋转系轨迹及实时位置、速度偏差读数。',
          '真实太阳观测卫星（如 SOHO、DSCOVR）需定期执行厘米/秒级的精微维持机动。',
          ['#btnQuickSim', '#btnRunSim', '#viewport3d'],
          '运行 30 天维持仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'asteroid:L1': {
      subject: '小行星飞越探测',
      levelLabel: 'L1 基础计算',
      terms: ['flyby', 'dv', 'rtn'],
      steps: [
        step(
          '先保安全飞越，再对准拍摄时机',
          '查看目标安全飞越高度区间与允许拍摄时差，记住拍摄偏移 0 s 对应预计最近点时刻。',
          '观察任务约束卡与预计最近点时刻提示。',
          '先确定安全几何航迹再调载荷快门时序，撞击或过远都会使飞越成像失效。',
          ['#missionConstraintsCard', '#missionStats'],
          '查看飞越与拍摄窗',
          (c) => c.actions.l1Edit || c.l1.passed
        ),
        step(
          '用横向修正调整最近点飞越高度',
          '拖动「横向修正」滑块（进阶可配合修正前等待），将预计最近点高度收敛至安全目标区间。',
          '观察遥测「预计最近点高度」与三维飞越航迹安全掠过小行星。',
          '提前施加横向速度改变瞄准距，既规避撞击风险，又保证成像所需的近距离分辨率。',
          ['#range-dvY', '#cmd-dvY', '#prevVal1'],
          '调节飞越高度',
          (c) => c.l1.asteroidAltOk || c.l1.passed
        ),
        step(
          '用带符号拍摄偏移瞄准最近点',
          '拖动「拍摄偏移」滑块（负值最近点前、正值最近点后），把预计拍摄时差压入容差范围。',
          '观察遥测「预计拍摄时差」趋近 0 s 且状态芯片变为预计达标。',
          '小行星飞越相对速度快，最佳拍摄窗口极短，快门提前或滞后都会错过目标视角。',
          ['#range-shutter', '#cmd-shutter', '#prevVal2'],
          '校准拍摄偏移',
          (c) => c.l1.passed
        ),
        step(
          '运行仿真验证安全飞越与成像',
          '全部达标后启动仿真，观看探测器安全掠过小行星并在最近点附近完成快门拍摄。',
          '观察三维飞越瞬间与遥测「拍摄状态」由待拍摄变为已拍摄。',
          '先航迹安全、后载荷对时，是深空小天体飞越探测的标准协同流程。',
          ['#btnQuickSim', '#btnRunSim', '#hudCard3Val'],
          '运行飞越仿真',
          (c) => c.l1.finished && c.l1.passed
        ),
      ],
    },

    'transfer:L2': makeL2Plan(
      '轨道转移',
      'L2 需统筹高度、轨道倾角、到达时刻与燃料预算，多约束之间相互耦合。',
      '组合近/远地点推进与惯性 Δv 点火；可展开「辅助计算工具」用霍曼转移或速度修正写入计划。',
      '观察三维橙色预测轨与状态提示，先分辨是高度、倾角还是燃耗率先超差。',
      ['hohmann', 'inclination', 'preview', 'robustness']
    ),

    'constellation:L2': makeL2Plan(
      '星座部署',
      '多轨道面多星部署需协调母星调相、转面与逐星释放时机，兼顾 30 km 位置精度与 50 m 最小间距。',
      '编排调相机动与指定编号的 release 释放指令，可借助兰伯特与轨道预报工具对齐各星槽位。',
      '观察预测轨迹与状态提示，排查哪颗星位置偏差或最小安全间距率先超限。',
      ['phasing', 'lambert', 'preview', 'robustness']
    ),

    'lunar:L2': makeL2Plan(
      '地月转移与捕获',
      '地球注入、途中滑行修正与近月捕获三段首尾相接，前段误差与耗油会直接影响近月捕获可行性。',
      '组合注入 burn、moonPeri 到达近月点与近月逆向制动，必要时加中途微修，可用辅助工具估算速度修正。',
      '观察预测轨是否到达近月点、是否转为椭圆捕获，以及近/远月高度偏差。',
      ['capture', 'oberth', 'preview', 'robustness']
    ),

    'freeReturn:L2': makeL2Plan(
      '绕月自由返回',
      '须在允许的最后修正时点（月球飞越前）完成全部机动，使近月高度与地球 −6.5° 入界走廊同步达标。',
      '编排地月注入与飞越前小幅中途修正指令，并推进至返地结束。',
      '观察三维 8 字形预测轨，同时核对近月高度（100–3000 km）与 120 km 入界角误差。',
      ['freeReturn', 'reentryCorridor', 'preview', 'robustness']
    ),

    'meet:L2': makeL2Plan(
      '多目标交会',
      '不必访问全部目标，核心是在时间窗与燃料预算内挑选顺路、高价值的交会序列。',
      '展开「辅助计算工具」使用「发射窗口」与「兰伯特转移」评估各目标代价，编排 burn → advance → visit 序列。',
      '观察预演已达成交会数、收益与剩余燃料；若油紧或超窗，调整顺序或舍弃低性价比目标。',
      ['lambert', 'phasing', 'preview', 'robustness']
    ),

    'tour:L2': makeL2Plan(
      '多天体巡访',
      '深空多天体受会合窗口约束，上一段到达时刻直接决定下一段是否落在低耗能窗口内。',
      '借助「发射窗口」与「兰伯特转移」编排多段转移与 visit 访问（必要时填引力辅助近心半径）。',
      '观察整体巡访预测航线，找出最耗油或错过时间窗的航段进行顺序/时刻优化。',
      ['lambert', 'flyby', 'preview', 'robustness']
    ),

    'transfer:L3': makeL3Plan(
      '轨道转移',
      'L3 存在真实推力幅值与指向偏差，无法靠开局固定计划直达，必须按实测状态逐段修正。',
      '依据执行偏差修订后续待执行指令并再次预演，全部机动执行完后再点「结束」结算并进入下一场景。',
      ['preview', 'robustness', 'hohmann', 'inclination']
    ),

    'constellation:L3': makeL3Plan(
      '星座部署',
      '已释放子星不可撤回，母星点火偏差或入轨误差会传导到后续待释放槽位。',
      '查看「各星状态与轨道根数」对比实测与计划星位，修正母星后续调相与释放时机后再执行，完成后结算切换下一场景。',
      ['preview', 'robustness', 'phasing', 'lambert']
    ),

    'lunar:L3': makeL3Plan(
      '地月转移与捕获',
      '地月注入的微小实际偏差经 38 万公里放大后，会导致近月高度大幅偏移甚至撞月或逃逸。',
      '注入执行后立即用「预演」检查偏离，在奔月途中追加小幅修正再推进至近月点制动，完成后结算测试下一场景。',
      ['preview', 'robustness', 'capture', 'oberth']
    ),

    'freeReturn:L3': makeL3Plan(
      '绕月自由返回',
      '注入偏差会使名义自由返回轨偏离地球入界走廊，必须在飞越月球前发现并完成中途纠偏。',
      '注入后根据实测偏差在飞越前插入小幅修正并反复预演，直至近月高度与入界角重回走廊再分步执行。',
      ['preview', 'robustness', 'freeReturn', 'reentryCorridor']
    ),

    'meet:L3': makeL3Plan(
      '多目标交会',
      '执行途中可能出现轨道偏差或目标条件更新事件，原定后续访问可能失效或耗油陡增。',
      '若状态栏提示「任务条件已变化」，查看「各星状态」更新信息，移除失效待执行项并用工具重排高收益可达目标。',
      ['preview', 'robustness', 'lambert', 'phasing']
    ),

    'tour:L3': makeL3Plan(
      '多天体巡访',
      '前段到达偏差或条件改变会连锁压缩后续天体的转移窗口与剩余燃料。',
      '核对执行明细与余窗，若原定下一天体失窗或耗油过高，果断调整访问顺序或改赴备选目标后再预演执行。',
      ['preview', 'robustness', 'lambert', 'flyby']
    ),

    'rover:practice': {
      subject: '月面巡视器探测',
      levelLabel: '自由练习',
      terms: ['blindWalk', 'parkingHeading', 'effectiveImaging'],
      steps: [
        step(
          '认识环境、能源与目标停车点',
          '查看左上目标坐标、车头朝向与拍摄目标，结合「着陆区底图」与「日照与能源」核对电量和地形。',
          '观察三维环绕画面、橙色目标车位、青色车头方向及电量余量。',
          '月面巡视需同时满足安全地形、电量时限、停车位置、车头朝向与有效成像五类约束。',
          ['#ymap', '#ylight', '#yorbit', '#ygoal'],
          '查看环境与目标',
          (c) => c.actions.roverView || c.rover.cmdCount > 0 || c.rover.passed
        ),
        step(
          '规划转向与盲走到目标停车点',
          '先「原地转向」对准目标方向，再设「盲走」里程或时间（曲率 0 直行）；可立即执行或加入队列后点「发送队列」。',
          '观察预计路程、底图轨迹与「停车偏差」缩小至 ✓ 容差内（有队列时单步按钮会暂时锁定）。',
          '盲走途中不主动避障且存在月壤打滑，分段推进更容易修正坡度与转向偏差。',
          ['#ycontrol', '#ywalk', '#yturn', '#ysend', '#yerror'],
          '转向并盲走到位',
          (c) => c.rover.posOk || c.rover.passed
        ),
        step(
          '在停车点精细对准车头朝向',
          '停车位置达标后，使用「原地转向」将车头朝向偏差收敛至绿色 ✓ 允许范围内。',
          '观察车体遥测中的当前航向与「朝向偏差」提示。',
          '车头朝向与相机云台分开判分，车头对准同时决定了太阳翼受光与云台 0° 基准。',
          ['#yrotation', '#ydegrees', '#yturn', '#yerror'],
          '对准车头朝向',
          (c) => (c.rover.posOk && c.rover.headOk) || c.rover.passed
        ),
        step(
          '转动全景相机云台并核对光照',
          '切换「全景相机」，调节方位（右正）和俯仰（上正）点「转动云台」让目标居中；阴影过暗可查看日照并适当「停车等待」。',
          '观察全景相机画幅中目标是否清晰完整、无遮挡且受光良好。',
          '车头合格不代表相机对准了目标，必须调整云台光轴并确保处于有效拍摄光照窗口。',
          ['#yphoto', '#yyaw', '#yel', '#yaim', '#ywait'],
          '对准全景相机',
          (c) => c.actions.roverAim || c.rover.photoCount > 0 || c.rover.passed
        ),
        step(
          '拍照检验并按优先级排查结果',
          '点击「拍照检验」；若未通过，严格按「停车位置 → 车头朝向 → 目标入框/遮挡 → 光照曝光」排查，勿过早点结束放弃。',
          '观察顶部状态结论、巡视日志与缩略图（有效样本 100% 仅指曝光未截断）。',
          '定位或朝向未达标时调曝光无法过关，按因果优先级排查最快找到根因。',
          ['#yshoot', '#ymsg', '#ylog', '#yphotos'],
          '拍照检验结果',
          (c) => c.rover.passed
        ),
      ],
    },

    'rover:remote': {
      subject: '月面巡视器探测',
      levelLabel: '受限遥操作',
      terms: ['visualFix', 'blindWalk', 'parkingHeading', 'effectiveImaging'],
      steps: [
        step(
          '建立受限遥操作视野与能源基线',
          '用「导航相机」看远处，切换「避障相机」对照左右眼检查前轮附近的坑石，再核对底图与车体遥测。',
          '观察导航相机前方地形特征、估计位姿读数与太阳高度。',
          '受限遥操作没有外部上帝视角，也不能预知隐藏地形与未来轨迹，必须靠机载传感决策。',
          ['#ynav', '#yhaz', '#yphoto', '#ystat', '#ylight'],
          '检查遥测与相机',
          (c) => c.actions.roverView || c.rover.cmdCount > 0 || c.rover.passed
        ),
        step(
          '结合导航画面短距分段盲走',
          '先转向对准安全通道，再以较短里程分段「盲走」（闭环可抑制航向漂移），避免盲目长距直冲未知坡坑。',
          '观察导航相机视野变化与「估计停车偏差」（注意这是里程计估计值而非真值）。',
          '月壤打滑会令里程计误差随距离累积，单段步长越短越容易及时纠偏避险。',
          ['#ycontrol', '#ywalk', '#yturn', '#ysend'],
          '短距分段行驶',
          (c) => c.rover.cmdCount > 0 || c.rover.passed
        ),
        step(
          '停车执行视觉定位收敛估计偏差',
          '行进一段或临近目标区时，点击「视觉定位」借助已知地形与着陆器特征校正当前位置与航向估计。',
          '观察日志与「车体遥测」中估计位姿与估计偏差的更新变化。',
          '内部轮速编码器无法察觉打滑，周期性视觉定位是受限模式下重建位姿可信度的关键。',
          ['#yfix', '#ystat', '#yerror'],
          '执行视觉定位',
          (c) => c.actions.roverFix || c.rover.passed
        ),
        step(
          '对准估计车头并用全景相机搜寻目标',
          '待估计位置与车头朝向均进入容差，切至「全景相机」并调云台方位/俯仰，在实拍画面中确认目标居中无遮挡。',
          '观察全景相机实拍画面中的目标位置、遮挡与明暗状态。',
          '相机画面是受限模式最直接的外部实证，能直观验证几何指向与光照条件。',
          ['#yphoto', '#yyaw', '#yel', '#yaim'],
          '实拍核对目标',
          (c) => c.actions.roverAim || c.rover.photoCount > 0 || c.rover.passed
        ),
        step(
          '拍照检验并依据可观测现象修正',
          '点击「拍照检验」；若未通过，仅结合照片画面、日志反馈与再次视觉定位微调，切勿误点「结束本次巡视」放弃任务。',
          '观察状态结论与日志反馈；完整任务结束后系统才会展示真实轨迹用于复盘对照。',
          '受限遥操作遵循真实深空探测“观测—定位—修正—再拍”的闭环流程。',
          ['#yshoot', '#ymsg', '#ylog', '#yphotos'],
          '拍照检验闭环',
          (c) => c.rover.passed
        ),
      ],
    },
  };

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'dataset') {
          for (const [dk, dv] of Object.entries(v)) {
            if (dv != null) node.dataset[dk] = String(dv);
          }
        } else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      }
    }
    for (const child of children) {
      if (child == null || child === false) continue;
      if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function isVisible(node) {
    if (!node || !node.isConnected) return false;
    if (node.hidden) return false;
    const style = window.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    const rect = node.getBoundingClientRect();
    return rect.width > 1 && rect.height > 1;
  }

  function getActiveHostKind() {
    const ce3 = document.getElementById('ce3');
    if (ce3 && ce3.open) return 'rover';
    const lab = document.getElementById('orbitLab');
    if (lab && lab.open) return 'lab';
    return 'l1';
  }

  function getActiveRoot(kind) {
    if (kind === 'rover') return document.getElementById('ce3') || document.body;
    if (kind === 'lab') return document.getElementById('orbitLab') || document.body;
    return document;
  }

  function getOverlayParent(kind) {
    if (kind === 'rover') return document.getElementById('ce3') || document.body;
    if (kind === 'lab') return document.getElementById('orbitLab') || document.body;
    return document.body;
  }

  function resolveTask() {
    const kind = getActiveHostKind();
    const cur = window.Train?.current?.() || null;
    const bodyMode = document.body.dataset.trainMode;
    const view = document.body.dataset.trainView || 'guided';
    const home = document.body.dataset.trainHome === '1';
    const bridge = window.__PERIGEE_BRIDGE__?.getState?.() || null;
    const replay =
      document.body.dataset.replay === 'true' ||
      Boolean(bridge?.replayMode) ||
      (kind === 'rover' && Boolean(document.getElementById('ycontrol')?.hidden && document.getElementById('ynew')?.hidden)) ||
      (kind === 'lab' && Boolean(document.getElementById('ol-edit')?.hidden));

    let id = cur?.id || '';
    let level = cur?.level || '';
    let difficulty = cur?.difficulty || 'easy';
    let mode = cur?.mode || (bodyMode === 'guided' || bodyMode === 'independent' ? bodyMode : '');

    if (kind === 'rover') {
      id = 'rover';
      const yMode = document.getElementById('ymode')?.value;
      level = yMode === 'remote' ? 'remote' : (level === 'remote' ? 'remote' : 'practice');
      difficulty = document.getElementById('ylevel')?.value || difficulty;
    } else if (kind === 'lab') {
      const olType = document.getElementById('ol-type')?.value;
      const olLevel = document.getElementById('ol-level')?.value;
      const mapped = PLANNING_TO_SUBJECT[olType] || PLANNING_TO_SUBJECT[id] || id || 'transfer';
      id = mapped;
      level = olLevel === 'L3' || olLevel === 'L2' ? olLevel : (level === 'L3' ? 'L3' : 'L2');
      difficulty = document.getElementById('ol-diff')?.value || difficulty;
    } else if (bridge) {
      if (bridge.mode === 'lesson') {
        id = 'lesson';
        level = 'L1';
        difficulty = 'easy';
      } else {
        id = bridge.scenarioType || id || 'transfer';
        level = 'L1';
        difficulty = bridge.difficulty || difficulty;
      }
    } else {
      id = PLANNING_TO_SUBJECT[id] || id || 'transfer';
      level = level || 'L1';
    }

    if (!mode) {
      mode = id === 'lesson' ? 'guided' : (view === 'guided' ? 'guided' : 'independent');
    }

    const key = CURRICULUM[id + ':' + level] ? id + ':' + level : 'transfer:L1';
    return { kind, id, level, difficulty, mode, view, home, replay, key, cur, bridge };
  }

  function collectContext(task, actions) {
    const l1 = {
      lessonStage: 1,
      dv0: 0,
      dv1: 0,
      passed: false,
      finished: false,
      haOk: false,
      farEndOk: false,
      angleOk: false,
      hpBelow120: false,
      entryOk: false,
      lunarArrived: false,
      lunarHpOk: false,
      asteroidAltOk: false,
      simStatus: 'planning',
      hintText: '',
      hintWarn: false,
      sc: null,
      res: null,
      burns: [],
      control: 'basic',
    };

    const st = task.bridge;
    if (task.kind === 'l1') {
      l1.hintText = (document.getElementById('teachingHintText')?.textContent || '').trim();
      l1.hintWarn = document.getElementById('teachingHintBox')?.dataset?.warn === 'true';
    }
    if (task.kind === 'l1' && st) {
      const sc = st.scenario || {};
      const r = st.simResult || {};
      const burns = Array.isArray(st.burns) ? st.burns : [];
      const b0 = burns[0] || {};
      const b1 = burns[1] || {};
      l1.sc = sc;
      l1.res = r;
      l1.burns = burns;
      l1.control = st.control || 'basic';
      l1.lessonStage = st.lessonStage || 1;
      l1.simStatus = st.simStatus || 'planning';
      l1.dv0 = Number(b0.dvT ?? b0.dx ?? b0.dvY ?? b0.dvN ?? 0) || 0;
      l1.dv1 = Number(b1.dvT ?? 0) || 0;
      l1.passed = Boolean(r.passed);
      l1.finished = st.simStatus === 'finished';

      const cs = Array.isArray(r.constraints) ? r.constraints : [];
      const findC = (k) => cs.find((x) => x.key === k);
      l1.haOk = Boolean(findC('ha')?.passed);
      const isRaise = (sc.targetAltKm ?? 600) >= (sc.initHa ?? 400);
      l1.farEndOk = isRaise ? Boolean(findC('ha')?.passed) : Boolean(findC('hp')?.passed);
      l1.angleOk = Boolean(findC('angle')?.passed || findC('inc')?.passed);
      l1.hpBelow120 = Number.isFinite(r.finalElements?.hp) && r.finalElements.hp < 120;
      l1.entryOk = Boolean(r.entryEvent) && (!Number.isFinite(sc.maxG) || (r.peakG ?? 0) <= sc.maxG);
      l1.lunarArrived = Boolean(r.arrived);
      if (sc.type === 'lunar') {
        l1.lunarHpOk = Boolean(r.arrived && Math.abs((r.approachAlt ?? 1e9) - (sc.lunarAlt ?? 100)) <= (sc.tolKm ?? 15));
      } else if (sc.type === 'planet' || sc.type === 'moon') {
        l1.lunarHpOk = Boolean(r.arrived && !r.crashed && Math.abs((r.approachAlt ?? 1e9) - (sc.targetHp ?? 0)) <= (sc.tolHp ?? 50));
      }
      if (sc.type === 'asteroid') {
        l1.asteroidAltOk = Boolean(!r.crashed && findC('alt')?.passed);
      }
    }

    const lab = {
      hasPlan: false,
      planCount: 0,
      executed: 0,
      done: false,
      previewPass: false,
      msg: '',
      msgTone: 'info',
      disturbVisible: false,
      disturbText: '',
      planErrorVisible: false,
      planErrorText: '',
      report: '',
      goal: '',
      stateText: '',
    };
    if (task.kind === 'lab') {
      lab.planCount = document.querySelectorAll('#ol-cards .ol-step-card').length;
      lab.hasPlan = lab.planCount > 0;
      lab.executed = document.querySelectorAll('#ol-log button.done').length;
      const msgEl = document.getElementById('ol-msg');
      lab.msg = (msgEl?.textContent || '').trim();
      lab.msgTone = msgEl?.classList.contains('is-err')
        ? 'err'
        : msgEl?.classList.contains('is-ok')
          ? 'ok'
          : msgEl?.classList.contains('is-warn')
            ? 'warn'
            : 'info';
      const disturbEl = document.getElementById('ol-disturb');
      lab.disturbVisible = Boolean(disturbEl && !disturbEl.hidden);
      lab.disturbText = (disturbEl?.textContent || '').replace(/\s+/g, ' ').trim();
      const planErrEl = document.getElementById('ol-plan-error');
      lab.planErrorVisible = Boolean(planErrEl && !planErrEl.hidden);
      lab.planErrorText = (planErrEl?.textContent || '').trim();
      lab.report = (document.getElementById('ol-report')?.textContent || '').trim();
      lab.goal = (document.getElementById('ol-goal')?.textContent || '').trim();
      lab.stateText = (document.getElementById('ol-state')?.textContent || '').trim();
      lab.done = Boolean(document.getElementById('ol-step')?.disabled) || /^(任务达标|未达标)/.test(lab.msg);
      lab.previewPass = /预演\s*·\s*达标/.test(lab.msg);
    }

    const rover = {
      remote: task.level === 'remote' || document.getElementById('ymode')?.value === 'remote',
      errText: '',
      msgText: '',
      logText: '',
      sunText: '',
      lowBattery: false,
      queueLen: 0,
      posOk: false,
      headOk: false,
      cmdCount: 0,
      photoCount: 0,
      passed: false,
      lockVisible: false,
      lockText: '',
      lockActionLabel: '',
      flowTip: '',
      flowSteps: [],
      photoDiagFailed: false,
      photoDiagSummary: '',
    };
    if (task.kind === 'rover') {
      rover.errText = (document.getElementById('yerror')?.textContent || '').trim();
      rover.msgText = (document.getElementById('ymsg')?.textContent || '').trim();
      rover.logText = (document.getElementById('ylog')?.textContent || '').trim();
      rover.sunText = (document.getElementById('ysun')?.textContent || '').trim();
      rover.lowBattery = Boolean(document.getElementById('ysun')?.classList.contains('low'));
      const batchEl = document.getElementById('ybatch');
      rover.queueLen = batchEl && !batchEl.hidden ? Math.max(1, (document.getElementById('yqueue')?.textContent || '').split('→').length) : 0;
      const errParts = rover.errText.split(/朝向偏差|车头偏差/);
      rover.posOk = Boolean(errParts[0] && errParts[0].includes('✓'));
      rover.headOk = Boolean(errParts[1] && errParts[1].includes('✓'));
      const timeText = document.getElementById('ytime')?.textContent || '';
      const mCmd = timeText.match(/(\d+)\s*\/\s*120/);
      rover.cmdCount = mCmd ? Number(mCmd[1]) : 0;
      rover.photoCount = document.querySelectorAll('#yphotos a').length;
      rover.passed = /完成|通过|成功|达标/.test(rover.msgText) && !/未通过|失败|放弃|超限|撞|陷/.test(rover.msgText);
      const lockEl = document.getElementById('ylockBanner');
      rover.lockVisible = Boolean(lockEl && !lockEl.hidden);
      rover.lockText = (document.getElementById('ylockText')?.textContent || '').trim();
      rover.lockActionLabel = (document.getElementById('ylockAction')?.textContent || '').trim();
      rover.flowTip = (document.getElementById('yflowTip')?.textContent || '').trim();
      rover.flowSteps = Array.from(document.querySelectorAll('#yflowSteps .yflow-step')).map((btn) => ({
        title: (btn.querySelector('b')?.textContent || '').trim(),
        status: (btn.querySelector('span')?.textContent || '').trim(),
        state: btn.dataset?.state || 'todo',
        jump: btn.dataset?.jump || '',
      }));
      const diagEl = document.getElementById('yphotoDiag');
      rover.photoDiagFailed = Boolean(diagEl && !diagEl.hidden && diagEl.dataset?.ok === '0');
      rover.photoDiagSummary = [
        document.getElementById('ydiagHead')?.textContent,
        document.getElementById('ydiagAction')?.textContent,
      ]
        .map((s) => (s || '').trim())
        .filter(Boolean)
        .join(' · ');
    }

    return { task, actions, l1, lab, rover };
  }

  function buildLiveStatus(ctx) {
    const { task, l1, lab, rover } = ctx;
    if (task.kind === 'l1') {
      const r = l1.res;
      const sc = l1.sc;
      if (!r || !sc) return { tone: 'info', text: '准备就绪：按当前步骤观察目标并调节参数。' };
      if (r.passed) {
        return {
          tone: 'ok',
          text: l1.finished ? '仿真已结束且全部硬约束达标！' : '当前预测已满足全部约束，可点击开始仿真验证。',
        };
      }
      if (r.fuelFailure) {
        return {
          tone: 'warn',
          text: '预计燃耗超出预算（' + (r.totalFuelUsed || 0).toFixed(1) + ' / ' + (sc.fuelBudgetKg || 0).toFixed(1) + ' kg）。',
        };
      }
      if (task.id === 'lesson' && Math.abs(l1.dv0) < 1e-6) {
        return {
          tone: 'info',
          text: '当前增量 0 m/s（对照状态）：仿真会保持 400 km 原轨道，先拖动滑块加速观察远地点抬升。',
        };
      }
      const firstFail = (r.constraints || []).find((c) => !c.passed);
      if (firstFail) {
        return {
          tone: 'warn',
          text: '当前首要差距：' + firstFail.label + ' ' + firstFail.actualText + '（' + firstFail.diffText + '）。',
        };
      }
      return { tone: 'info', text: '正在规划方案，调节参数后观察遥测实时变化。' };
    }

    if (task.kind === 'lab') {
      if (lab.done) {
        return {
          tone: /任务达标/.test(lab.msg) ? 'ok' : 'warn',
          text: lab.msg || '当前场景已结算，可查看执行明细或切换下一场景。',
        };
      }
      if (task.level === 'L3' && lab.executed > 0) {
        const eventChanged = /条件已变化/.test(lab.msg);
        return {
          tone: eventChanged ? 'warn' : 'info',
          text: eventChanged
            ? lab.msg
            : '已正式执行 ' + lab.executed + ' 步，待执行 ' + lab.planCount + ' 条；修改后续计划后请重新预演。',
        };
      }
      if (lab.previewPass) {
        return {
          tone: 'ok',
          text: task.level === 'L2' ? '预演全部硬约束通过，可点击「提交完整方案」。' : '名义预演通过，可点击「执行一步」进入正式执行。',
        };
      }
      if (!lab.hasPlan) {
        return { tone: 'info', text: '待执行计划为空：请先添加指令或使用右下角「辅助计算工具」。' };
      }
      if (lab.msg && /预演/.test(lab.msg)) {
        return { tone: 'warn', text: lab.msg };
      }
      return { tone: 'info', text: '已编排 ' + lab.planCount + ' 条待执行指令，建议先点击「预演」检查轨迹。' };
    }

    if (task.kind === 'rover') {
      if (rover.passed) return { tone: 'ok', text: '本次拍照检验已通过！可查看照片记录或切换挑战。' };
      if (rover.lowBattery) return { tone: 'warn', text: '当前电量偏低，建议先查看「日照与能源」并考虑停车充电。' };
      if (rover.queueLen > 0) {
        return { tone: 'warn', text: '移动队列有 ' + rover.queueLen + ' 条待发指令，单步执行已锁定，请点「发送队列」或「移除末条」。' };
      }
      if (rover.errText) {
        return {
          tone: rover.posOk && rover.headOk ? 'ok' : 'info',
          text: rover.errText + (rover.remote ? '（受限模式仅显示估计值）' : ''),
        };
      }
      return { tone: 'info', text: rover.remote ? '受限模式：依靠相机与遥测分段指挥巡视器。' : '自由练习：观察底图与三维画面规划停车与拍摄。' };
    }

    return { tone: 'info', text: '按步骤观察并操作相应控件。' };
  }

  function buildUnifiedBanner(ctx, course, stepIdx, steps) {
    const { task, l1, lab, rover } = ctx;
    const defaultPill = task.mode === 'independent' ? '独立' : '步骤 ' + (stepIdx + 1) + '/' + steps.length;

    if (task.kind === 'lab') {
      if (lab.planErrorVisible && lab.planErrorText) {
        return {
          tone: 'err',
          pill: '指令有误',
          text: lab.planErrorText.split('\n')[0].replace(/^•\s*/, ''),
          fullText: lab.planErrorText,
        };
      }
      if (lab.disturbVisible && lab.disturbText) {
        return {
          tone: 'warn',
          pill: '条件变化',
          text: lab.disturbText,
          fullText: lab.disturbText,
        };
      }
      if (lab.done) {
        const ok = /任务达标/.test(lab.msg);
        return {
          tone: ok ? 'ok' : 'warn',
          pill: ok ? '已达标' : '已结算',
          text: lab.msg || '当前场景已结算，可查看执行明细或切换下一场景。',
        };
      }
      if (lab.msg) {
        const pill =
          lab.msgTone === 'ok'
            ? '预演达标'
            : lab.msgTone === 'err'
              ? '执行异常'
              : lab.msgTone === 'warn'
                ? '需关注'
                : defaultPill;
        return {
          tone: lab.msgTone,
          pill,
          text: lab.msg,
        };
      }
      if (!lab.hasPlan && lab.executed === 0) {
        return {
          tone: 'info',
          pill: '待编排',
          text:
            task.level === 'L2'
              ? '尚未编排计划：可用下方示例走一遍，或添加首条指令。'
              : 'L3 分步执行：可先用示例预演，或添加第一步机动。',
        };
      }
      const fallback = buildLiveStatus(ctx);
      return { tone: fallback.tone, pill: defaultPill, text: fallback.text };
    }

    if (task.kind === 'l1') {
      if (l1.hintText) {
        const stripped = l1.hintText.replace(/^目标\s*[^。]+。\s*/, '').trim() || l1.hintText;
        const tone = l1.res?.passed ? 'ok' : l1.hintWarn || l1.res?.fuelFailure || l1.res?.crashed ? 'warn' : 'info';
        const pill = l1.res?.passed ? '预计达标' : tone === 'warn' ? '需调整' : defaultPill;
        return {
          tone,
          pill,
          text: stripped,
          fullText: l1.hintText,
        };
      }
      const fallback = buildLiveStatus(ctx);
      return { tone: fallback.tone, pill: defaultPill, text: fallback.text };
    }

    if (task.kind === 'rover') {
      if (rover.lockVisible && rover.lockText) {
        return {
          tone: 'warn',
          pill: '操作锁定',
          text: rover.lockText,
          quickAction: rover.lockActionLabel
            ? {
                label: rover.lockActionLabel,
                onClick: () => document.getElementById('ylockAction')?.click(),
              }
            : null,
        };
      }
      if (rover.photoDiagFailed && rover.photoDiagSummary) {
        return {
          tone: 'err',
          pill: '拍照未过',
          text: rover.photoDiagSummary,
        };
      }
      if (rover.passed) {
        return {
          tone: 'ok',
          pill: '已达标',
          text: '本次巡视任务已达标！可复盘真实轨迹或切换挑战。',
        };
      }
      if (rover.lowBattery) {
        return {
          tone: 'warn',
          pill: '低电量',
          text: '当前电量偏低，建议先查看「日照与能源」并停车充电。',
        };
      }
      if (rover.flowTip) {
        const activeFlow = rover.flowSteps.find((s) => s.state === 'active');
        return {
          tone: rover.posOk && rover.headOk ? 'ok' : 'info',
          pill: activeFlow ? activeFlow.title : defaultPill,
          text: rover.flowTip,
        };
      }
      const fallback = buildLiveStatus(ctx);
      return { tone: fallback.tone, pill: defaultPill, text: fallback.text };
    }

    const fallback = buildLiveStatus(ctx);
    return { tone: fallback.tone, pill: defaultPill, text: fallback.text };
  }

  /* 严格遵循不直接给参考答案、受限遥操作不给真值的动态调整建议 */
  function buildAdaptiveHint(ctx) {
    const { task, l1, lab, rover } = ctx;

    if (task.kind === 'rover') {
      if (rover.remote) {
        if (rover.queueLen > 0) {
          return '移动队列已有待发指令导致单步按钮锁定。请先核对队列内容，再点「发送队列」下发或「移除末条」撤回。';
        }
        if (rover.lowBattery) {
          return '当前电量偏低。请先观察「日照与能源」发电与负载差值，必要时执行一次「停车等待」补电后再行驶。';
        }
        if (/遮挡|出框|光照|暗|过曝/.test(rover.msgText + rover.logText)) {
          return '目标成像未满足要求。请先切至「全景相机」微调云台方位（右正）与俯仰（上正）确认目标居中无遮挡，再核对太阳高度或曝光设置。';
        }
        if (!rover.posOk || !rover.headOk) {
          return '受限模式下位姿为里程计估计值。建议先点一次「视觉定位」校正当前估计，再结合导航相机前方安全区域做 1–2 m 短距分段转向与盲走。';
        }
        return '估计停车位置与朝向均已进入容差。请切至「全景相机」微调云台确认目标清晰入框后，再点击「拍照检验」。';
      }

      if (rover.passed) return '本次巡视已达标！可保存照片复盘，或点击「独立试题」/ 切换受限遥操作继续练习。';
      if (rover.queueLen > 0) return '移动队列非空，单步按钮已锁定；请点击「发送队列」执行或点「移除末条」清空队列。';
      if (rover.lowBattery) return '电量偏低，先展开「日照与能源」查看发电功率，必要时用「停车等待」充电再移动。';
      if (!rover.posOk) return '优先修正停车位置：对照底图青色车头与橙色目标车位，先用「原地转向」对准方向，再按剩余距离做直行盲走（曲率 0）。';
      if (!rover.headOk) return '停车位置已达标，暂勿调整曝光！请使用「原地转向」把车头朝向偏差收敛到容差内。';
      return '车体位置与朝向均已达标！切至「全景相机」，调节云台方位与俯仰使目标居中无遮挡，核对光照后点击「拍照检验」。';
    }

    if (task.kind === 'lab') {
      if (lab.done) return '当前场景已结算。可查看「执行明细」定位最大损耗步骤，或点「叠加基准」对比轨道时机差异。';
      if (!lab.hasPlan && lab.executed === 0) {
        return '待执行计划为空。建议展开右下角「辅助计算工具」（霍曼/兰伯特/发射窗口）试算首段机动并写入计划，然后先点「预演」。';
      }
      if (task.level === 'L3' && lab.executed > 0) {
        if (/条件已变化/.test(lab.msg)) {
          return '任务条件已更新！请先打开「全部条件」查看最新目标与截止时间，移除失效的待执行指令并重新计算与预演。';
        }
        return '已执行 ' + lab.executed + ' 步。先在「执行明细」中核对实际与计划 Δv 偏差及剩余燃料，再基于最新状态调整待执行指令并重新「预演」。';
      }
      if (!ctx.actions.labPreview) {
        return '尚未运行预演。请先点击「预演」查看橙色预测轨迹与首项未通过原因（预演不消耗燃料）。';
      }
      const typeTips = {
        transfer: '若高度与倾角同时超差，尝试先调准高拱点，再在远地点附近把圆化与改倾角合并以省燃料。',
        constellation: '检查首个超差槽位对应的释放时刻，微调前一段调相速度或滑行时长后再预演。',
        lunar: '先确认预测是否安全抵达近月点，若已到达但未捕获，请在近月点加大逆向 Δv 幅度。',
        freeReturn: '若近月高度或入界角偏出走廊，请在月球飞越前插入一条小幅中途修正再预演观察联动变化。',
        meet: '若燃料紧张或交会数不足，用「发射窗口」与「兰伯特转移」重选更顺路的高价值目标顺序。',
        tour: '检查哪一段转移耗时或耗油异常，调整该目标的到达时刻或更换访问顺序以对齐低耗窗口。',
      };
      return (lab.msg ? '当前预演反馈：「' + lab.msg + '」。' : '') + (typeTips[task.id] || '优先针对首个未达标约束微调机动时机与 Δv 后重新预演。');
    }

    /* L1 动态物理方向与步长建议（绝不读取 refBurns） */
    const sc = l1.sc;
    const r = l1.res;
    if (!sc || !r) return '先调节当前步骤对应的主参数滑块，并观察遥测预测值如何朝目标区间移动。';
    if (r.passed) return '当前预测已满足全部约束！直接点击「开始仿真」观察完整过程，或适度微调进一步省燃料。';
    if (r.fuelFailure) return '当前推进剂超预算。先减小总速度增量幅度，并确认点火位于拱点或交点等高效率位置。';

    const elFin = r.finalElements || {};
    const stepAdvice = (gapKm) => {
      const g = Math.abs(gapKm);
      if (g > 35) return '差距较大（约 ' + g.toFixed(1) + ' km），可先以 ±5~10 m/s 粗调观察趋势。';
      if (g > 10) return '还差约 ' + g.toFixed(1) + ' km，先试 ±1~2 m/s 步进调整。';
      return '已接近容差边界（差约 ' + g.toFixed(1) + ' km），改用 ±0.1~0.5 m/s 精细微调。';
    };

    if (task.id === 'lesson' || task.id === 'transfer') {
      const target = sc.targetAltKm ?? 600;
      const isRaise = target >= (sc.initHa ?? 400);
      if (Math.abs(l1.dv0) < 0.05) {
        return isRaise
          ? '当前 B1 为 0 m/s，卫星保持原轨。本题需升轨，先将 B1 调至正值（如先试增大 20~50 m/s）观察远地点上升。'
          : '当前 B1 为 0 m/s，卫星保持原轨。本题需降轨，先将 B1 调至负值（如先试减小 20~50 m/s）观察近地点下降。';
      }
      if (task.id === 'lesson' && l1.lessonStage === 1) {
        const ha = elFin.ha ?? 400;
        const dir = ha < target - (sc.tolKm ?? 10) ? '增大 B1 加速量' : '略微减小 B1 加速量（当前已超调）';
        return '第 1 步聚焦远地点：请' + dir + '。' + stepAdvice(target - ha);
      }
      const farAlt = isRaise ? (elFin.ha ?? sc.initHa) : (elFin.hp ?? sc.initHp);
      const nearAlt = isRaise ? (elFin.hp ?? sc.initHp) : (elFin.ha ?? sc.initHa);
      if (!l1.farEndOk) {
        const needMore = isRaise ? farAlt < target : farAlt > target;
        const dir = isRaise
          ? (needMore ? '增大 B1 正值加速' : '减小 B1 正值（已超调）')
          : (needMore ? '加大 B1 负值减速幅度' : '减小 B1 负值减速幅度（已过低）');
        return '先调 B1 使对侧高度入差：请' + dir + '。' + stepAdvice(target - farAlt);
      }
      const needMore2 = isRaise ? nearAlt < target : nearAlt > target;
      const dir2 = isRaise
        ? (needMore2 ? '增大 B2 正值加速' : '减小 B2 正值（已超调）')
        : (needMore2 ? '加大 B2 负值减速幅度' : '减小 B2 负值减速幅度（已过低）');
      return '对侧高度已入差，现在调 B2 完成圆化：请' + dir2 + '。' + stepAdvice(target - nearAlt);
    }

    if (task.id === 'plane') {
      const diff = (sc.targetIncDeg ?? 0) - (sc.initIncDeg ?? 0);
      return (
        '当前需将倾角从 ' + (sc.initIncDeg ?? 0) + '° 调至 ' + (sc.targetIncDeg ?? 0) + '°（变化量方向为' + (diff >= 0 ? '正' : '负') + '）。' +
        (l1.control === 'pro' ? '进阶下调完 ΔvN 后，记得点击「按当前 N、R 补偿横向速度」以维持圆轨高度。' : '按变化量符号微调 Δi 滑块即可同步保圆。')
      );
    }

    if (task.id === 'geo') {
      const east = (sc.shift ?? 0) > 0;
      return (
        '目标在当前位置以' + (east ? '东' : '西') + '：需用' + (east ? '负值（降轨缩短周期）' : '正值（升轨延长周期）') +
        '产生漂移。观察预测定点偏差，若未漂够请增大 |Δv|，若漂过头则减小 |Δv|。'
      );
    }

    if (task.id === 'constellation') {
      return '观察「预计最大间隔误差」：试着以 ±0.5~1 m/s 调节切向速度 Δv 确认误差减小方向，接近目标后再用 ±0.1 m/s 精细收敛首尾闭环间隔。';
    }

    if (task.id === 'debris') {
      const dcaFail = (r.constraints || []).find((c) => !c.passed && /DCA|距离|间距/.test(c.label));
      if (dcaFail) {
        return '仍有过近接近事件。尝试小幅调整切向速度（±1~3 m/s）错开交会时刻，并在下方距离曲线确认所有波谷均高于安全线。';
      }
      return '最小安全距离已满足，但轨道高度偏离允许范围。请减小 |Δv| 幅度或尝试反方向小幅机动。';
    }

    if (task.id === 'docking') {
      const issue = (r.constraints || []).find((c) => !c.passed);
      if (issue && /速度/.test(issue.label)) return '优先调节「接触速度」滑块，使其落入允许速度窗口内。';
      if (issue && /时|限/.test(issue.label)) return '当前总耗时超限，试着缩短「远程交会用时」（留意燃耗不要超预算）。';
      if (issue && /径向|轴线|角|位置/.test(issue.label)) return '5 m 放行联锁偏差超限，请微调「径向修正」与「轴线角修正」使读数进入允许范围。';
      return '按「交会用时 → 5 m 偏差修正 → 接触速度」依次微调，使联锁检查与时限同步通过。';
    }

    if (task.id === 'deorbit') {
      if (!l1.hpBelow120) return '当前近地点仍高于 120 km，请继续加大逆向制动（先增 5~15 m/s）直到近地点落入大气层内。';
      return '近地点已低于 120 km，但穿越时刻晚于截止时间。请再适当加大 3~8 m/s 逆向制动以提前切入 120 km。';
    }

    if (task.id === 'reentry') {
      if (!r.entryEvent) return '当前制动不足、未入界。先增加 5~10 m/s 制动量使飞船切入 120 km 大气层。';
      if (r.peakG > sc.maxG) return '峰值过载超限，说明再入角偏陡。试着减小 2~5 m/s 制动量以缓和再入过程。';
      if (r.openAttempt && r.openTime === null) return '开伞瞬间超速锁止。请适当降低 0.5~1.5 km 开伞高度，让低空大气多减速一段时间。';
      if (!r.landing) return '伞降耗时过长超出总时限，尝试略微降低开伞高度或略增制动量。';
      return '触地速度偏快，说明主伞展开后减速高度不够，请提高 0.5~1 km 开伞高度。';
    }

    if (task.id === 'lunar' || task.id === 'planet' || task.id === 'moon') {
      if (r.crashed && !r.hazardEvent?.postBurn) return '进近轨过低触发撞击/红线风险！先调高 B1 期望近心高度（或微增 B1 正向修正）远离红线。';
      if (r.crashed && r.hazardEvent?.postBurn) return 'B2 逆向制动过猛把远侧拉入危险区！请减小 B2 制动幅度。';
      if (!l1.lunarHpOk) return '先调整 B1 使近心高度进入目标范围（入门模式修改期望高度后记得点击反算 B1）。';
      if (!r.orbit?.isElliptical) return '已安全抵达近心点，但仍处于双曲线逃逸！请继续增大 B2 逆向制动幅度，将速度压到逃逸速度以下。';
      return '已被目标天体捕获！根据远心点偏高或偏低，以小步长微调 B2 逆向制动幅度（更负压低远心点，减负抬高远心点）。';
    }

    if (task.id === 'freeReturn') {
      if (!r.arrived || r.crashed) return '当前未安全绕月，试着以 ±0.5~2 m/s 调整地月注入 Δv，先把近月高度拉进安全范围。';
      return '已绕月飞越，请以极小步长（±0.05~0.2 m/s）微调注入 Δv，同时观察「近月高度」与「入界角」收敛方向。';
    }

    if (task.id === 'landing') {
      if (r.crashed) return '当前触地速度过快（硬着陆）。试着提高 10~30 m「点火高度」，或将「末段下降速度」调低至安全门限内。';
      if (!r.landed) return '尚未在时限内触地，试着适当降低点火高度或略提高末段下降速度。';
      return '已安全触地，若落点偏差或水平速度超限，请小幅调整「点火高度」（进阶配合水平制动量与推力）观察落点收敛。';
    }

    if (task.id === 'l1') {
      return 'X/Y 修正应与初始速度偏差方向相反：试着向初始偏差反方向以 0.05~0.2 m/s 逐步微调 X/Y 修正，并尽量减少修正前等待时间。';
    }

    if (task.id === 'asteroid') {
      if (!l1.asteroidAltOk) return '先保证安全飞越高度：以 ±2~5 m/s 调节「横向修正」，让预计最近点高度落入安全目标区间。';
      const lag = Number(r.lag || 0);
      return (
        '飞越高度已安全！当前拍摄时差为 ' + (lag >= 0 ? '+' : '') + lag.toFixed(1) +
        ' s，请朝反方向微调「拍摄偏移」（' + (lag > 0 ? '减小秒数提前拍' : '增大秒数推迟拍') + '）。'
      );
    }

    return '观察任务约束卡中的第一项未通过指标，朝误差缩小的方向小步长试调并观察实时预测。';
  }

  /* ── 控制器状态 ── */
  const state = {
    sessionKey: '',
    taskKey: '',
    lastView: '',
    lastMode: '',
    stepIdx: 0,
    activeTab: '',
    hintShown: false,
    activeTerm: '',
    showAllTerms: false,
    actions: {},
    renderSig: '',
    rafId: 0,
    focusedEl: null,
    hostEl: null,
    tagEl: null,
    bridgeBound: false,
  };

  function markUnifiedHost(kind) {
    if (document.body) document.body.dataset.unifiedCoach = '1';
    const labEl = document.getElementById('orbitLab');
    if (labEl) labEl.dataset.unifiedCoach = '1';
    const ce3El = document.getElementById('ce3');
    if (ce3El) ce3El.dataset.unifiedCoach = '1';
    if (kind === 'lab' && labEl) labEl.dataset.unifiedCoach = '1';
    if (kind === 'rover' && ce3El) ce3El.dataset.unifiedCoach = '1';
  }

  function ensureElements() {
    if (!state.hostEl) {
      state.hostEl = el('aside', {
        id: 'trainCoachHost',
        className: 'tc-root',
        'aria-label': '教学引导与交互提示',
      });
    }
    if (!state.tagEl) {
      state.tagEl = el('div', {
        id: 'trainCoachTag',
        className: 'tc-target-tag',
        role: 'presentation',
        hidden: true,
      });
    }
  }

  function mountHost(kind) {
    ensureElements();
    markUnifiedHost(kind);
    let container = null;
    if (kind === 'rover') {
      container = document.querySelector('#ce3 .panel');
    } else if (kind === 'lab') {
      container = document.querySelector('#orbitLab .ol-col-right');
    } else {
      container = document.getElementById('consoleBay') || document.getElementById('controlPanel');
    }
    if (container && state.hostEl.parentElement !== container) {
      container.prepend(state.hostEl);
    }
    const overlayParent = getOverlayParent(kind);
    if (overlayParent && state.tagEl.parentElement !== overlayParent) {
      overlayParent.appendChild(state.tagEl);
    }
    observeSourceNodes();
  }

  function clearHighlight() {
    if (state.focusedEl) {
      state.focusedEl.classList.remove('tc-target-focus');
      state.focusedEl = null;
    }
    if (state.tagEl) state.tagEl.hidden = true;
  }

  function findStepTarget(stepObj, kind, revealHidden) {
    if (!stepObj || !Array.isArray(stepObj.selectors)) return null;
    const root = getActiveRoot(kind);
    for (const sel of stepObj.selectors) {
      let found = null;
      try {
        found = root.querySelector(sel);
      } catch {
        found = null;
      }
      if (found && isVisible(found)) return found;
    }
    if (revealHidden && kind === 'rover' && window.TrainRover?.reveal) {
      for (const sel of stepObj.selectors) {
        let found = null;
        try {
          found = root.querySelector(sel);
        } catch {
          found = null;
        }
        if (found) {
          window.TrainRover.reveal(found);
          if (isVisible(found)) return found;
        }
      }
    }
    return null;
  }

  function positionTargetTag() {
    if (!state.tagEl || !state.focusedEl || !isVisible(state.focusedEl)) {
      if (state.tagEl) state.tagEl.hidden = true;
      return;
    }
    const rect = state.focusedEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.bottom < 8 || rect.top > vh - 8 || rect.right < 8 || rect.left > vw - 8) {
      state.tagEl.hidden = true;
      return;
    }
    state.tagEl.hidden = false;
    const tagRect = state.tagEl.getBoundingClientRect();
    let top = rect.top - tagRect.height - 8;
    if (top < 8) top = Math.min(vh - tagRect.height - 8, rect.bottom + 8);
    let left = rect.left;
    if (left + tagRect.width > vw - 10) left = Math.max(10, vw - tagRect.width - 10);
    if (left < 10) left = 10;
    state.tagEl.style.top = Math.round(top) + 'px';
    state.tagEl.style.left = Math.round(left) + 'px';
  }

  function applyHighlight(stepObj, kind, scrollIntoView) {
    clearHighlight();
    if (!stepObj) return;
    const target = findStepTarget(stepObj, kind, Boolean(scrollIntoView));
    if (!target) return;
    state.focusedEl = target;
    target.classList.add('tc-target-focus');
    if (state.tagEl) {
      state.tagEl.textContent = '当前操作 · ' + (stepObj.tag || stepObj.title);
    }
    if (scrollIntoView) {
      try {
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      } catch {
        target.scrollIntoView();
      }
    }
    requestAnimationFrame(positionTargetTag);
  }

  function initSession(forceReset) {
    const task = resolveTask();
    const nextSession = task.id + '|' + task.level + '|' + task.mode + '|' + task.difficulty;
    if (!forceReset && state.sessionKey === nextSession && state.taskKey === task.key) {
      scheduleSync();
      return;
    }
    state.sessionKey = nextSession;
    state.taskKey = task.key;
    state.lastView = task.view;
    state.lastMode = task.mode;
    state.stepIdx = Math.max(0, window.Train?.current?.()?.step || 0);
    state.activeTab = '';
    state.hintShown = false;
    state.activeTerm = '';
    state.showAllTerms = false;
    state.actions = {};
    state.renderSig = '';

    if (task.id === 'lesson' && task.bridge) {
      const stage = task.bridge.lessonStage || 1;
      state.stepIdx = stage >= 3 ? 3 : stage === 2 ? 2 : 0;
    }

    scheduleSync();
  }

  function launchIndependent(task) {
    const targetId = task.id === 'lesson' ? 'transfer' : task.id;
    const targetLevel = task.id === 'lesson' ? 'L1' : task.level;
    const targetDiff = task.difficulty || 'easy';
    if (window.Train && typeof window.Train.start === 'function') {
      window.Train.start(targetId, targetLevel, targetDiff, 'independent');
    } else {
      state.activeTab = '';
      state.hintShown = false;
      state.renderSig = '';
      scheduleSync();
    }
  }

  function launchGuided(task) {
    if (window.Train && typeof window.Train.start === 'function') {
      window.Train.start(task.id, task.level, task.difficulty || 'easy', 'guided');
    } else {
      state.activeTab = 'steps';
      state.renderSig = '';
      scheduleSync();
    }
  }

  function requestHint() {
    state.hintShown = true;
    state.activeTab = 'hint';
    try {
      window.Train?.help?.('hint');
    } catch {
      /* Ignore if runtime unavailable */
    }
    state.renderSig = '';
    scheduleSync();
  }

  function renderGlossaryBlock(course) {
    const keys = state.showAllTerms ? Object.keys(GLOSSARY) : (course.terms || []);
    const row = el(
      'div',
      { className: 'tc-terms-row' },
      el('span', { className: 'tc-terms-label', text: '术语速查：' }),
      ...keys.map((k) => {
        const g = GLOSSARY[k];
        if (!g) return null;
        return el('button', {
          type: 'button',
          className: 'tc-term-chip',
          'aria-expanded': state.activeTerm === k ? 'true' : 'false',
          text: g.name,
          onClick: () => {
            state.activeTerm = state.activeTerm === k ? '' : k;
            state.renderSig = '';
            scheduleSync();
          },
        });
      }),
      el('button', {
        type: 'button',
        className: 'tc-btn tc-btn-ghost tc-btn-sm',
        text: state.showAllTerms ? '仅看本课' : '全部术语',
        onClick: () => {
          state.showAllTerms = !state.showAllTerms;
          state.renderSig = '';
          scheduleSync();
        },
      })
    );

    const frag = document.createDocumentFragment();
    frag.appendChild(row);
    if (state.activeTerm && GLOSSARY[state.activeTerm]) {
      const g = GLOSSARY[state.activeTerm];
      frag.appendChild(
        el(
          'div',
          { className: 'tc-term-card', role: 'region', 'aria-label': g.name + '术语解释' },
          el(
            'div',
            { className: 'tc-term-card-head' },
            el('strong', { text: g.name }),
            el('button', {
              type: 'button',
              className: 'tc-btn tc-btn-ghost tc-btn-sm',
              text: '收起',
              onClick: () => {
                state.activeTerm = '';
                state.renderSig = '';
                scheduleSync();
              },
            })
          ),
          el('p', { text: g.def }),
          el('p', { className: 'tc-term-tip', text: '实操提示：' + g.tip })
        )
      );
    }
    return frag;
  }

  function render() {
    const task = resolveTask();
    ensureElements();

    if (task.home || task.replay || task.view === 'cinema' || document.body.classList.contains('cinema')) {
      state.hostEl.hidden = true;
      clearHighlight();
      return;
    }

    /* 仅在任务主题/层级或视图/模式真正变化时同步折叠状态，避免 trainchange 误重置步骤 */
    if (state.taskKey && state.taskKey !== task.key) {
      initSession(true);
      return;
    }
    if (!state.taskKey) {
      initSession(true);
      return;
    }

    if (state.lastView !== task.view || state.lastMode !== task.mode) {
      state.lastView = task.view;
      state.lastMode = task.mode;
      if (task.view === 'pro' || task.mode === 'independent') {
        state.activeTab = '';
      }
      state.renderSig = '';
    }

    mountHost(task.kind);
    state.hostEl.hidden = false;

    const course = CURRICULUM[task.key] || CURRICULUM['transfer:L1'];
    const ctx = collectContext(task, state.actions);
    const steps = course.steps;
    if (state.stepIdx >= steps.length) state.stepIdx = steps.length - 1;
    if (state.stepIdx < 0) state.stepIdx = 0;
    const session = window.Train?.current?.();
    if (session && session.id === task.id && session.step !== state.stepIdx) {
      session.step = state.stepIdx;
      window.Train.touch();
    }

    const checks = steps.map((s) => {
      try {
        return Boolean(s.check && s.check(ctx));
      } catch {
        return false;
      }
    });
    const curStep = steps[state.stepIdx];
    const banner = buildUnifiedBanner(ctx, course, state.stepIdx, steps);
    const hintText = state.activeTab === 'hint' || state.hintShown ? buildAdaptiveHint(ctx) : '';
    const roverStepsSig = ctx.rover.flowSteps.map((s) => s.state + ':' + s.status).join(',');

    const sig = [
      task.key,
      task.mode,
      task.view,
      task.kind,
      state.activeTab,
      state.stepIdx,
      checks.map((b) => (b ? '1' : '0')).join(''),
      banner.tone,
      banner.pill,
      banner.text,
      banner.quickAction?.label || '',
      state.activeTab === 'hint' ? hintText : '',
      state.activeTerm,
      state.showAllTerms ? '1' : '0',
      roverStepsSig,
    ].join('|');

    if (sig === state.renderSig) {
      positionTargetTag();
      return;
    }
    state.renderSig = sig;

    state.hostEl.replaceChildren();

    const isInd = task.mode === 'independent';
    const toggleTab = (tab) => {
      if (state.activeTab === tab) {
        state.activeTab = '';
      } else if (tab === 'hint') {
        requestHint();
        return;
      } else {
        state.activeTab = tab;
      }
      state.renderSig = '';
      scheduleSync(tab === 'steps');
    };

    /* 统一 1–2 行紧凑提示与诊断条 */
    const dock = el(
      'div',
      {
        className: 'tc-dock',
        dataset: { tone: banner.tone, open: state.activeTab ? 'true' : 'false' },
      },
      el(
        'div',
        { className: 'tc-dock-main' },
        el(
          'div',
          { className: 'tc-dock-lead' },
          el('span', { className: 'tc-dock-pill', text: banner.pill }),
          el('span', {
            className: 'tc-dock-msg',
            text: banner.text,
            title: banner.fullText || banner.text,
          })
        ),
        el(
          'div',
          { className: 'tc-dock-actions' },
          banner.quickAction
            ? el('button', {
                type: 'button',
                className: 'tc-btn tc-btn-primary tc-btn-sm',
                text: banner.quickAction.label,
                onClick: banner.quickAction.onClick,
              })
            : null,
          el('button', {
            type: 'button',
            className: 'tc-btn tc-btn-sm tc-tab-btn',
            'aria-expanded': state.activeTab === 'steps' ? 'true' : 'false',
            dataset: { active: state.activeTab === 'steps' ? 'true' : 'false' },
            text: isInd ? '要点' : '步骤',
            title: isInd ? '展开/收起本课原理要点' : '展开/收起分步教学引导',
            onClick: () => toggleTab('steps'),
          }),
          el('button', {
            type: 'button',
            className: 'tc-btn tc-btn-hint tc-btn-sm tc-tab-btn',
            'aria-expanded': state.activeTab === 'hint' ? 'true' : 'false',
            dataset: { active: state.activeTab === 'hint' ? 'true' : 'false' },
            text: '建议',
            title: isInd ? '按需查看调整方向（会记录本次辅助使用）' : '查看针对当前偏差的试调方向',
            onClick: () => toggleTab('hint'),
          }),
          el('button', {
            type: 'button',
            className: 'tc-btn tc-btn-sm tc-tab-btn',
            'aria-expanded': state.activeTab === 'terms' ? 'true' : 'false',
            dataset: { active: state.activeTab === 'terms' ? 'true' : 'false' },
            text: '术语',
            title: '查看本课术语与原理入口',
            onClick: () => toggleTab('terms'),
          })
        )
      )
    );
    state.hostEl.appendChild(dock);

    if (!state.activeTab) {
      clearHighlight();
      return;
    }

    const drawerHead = el(
      'div',
      { className: 'tc-head' },
      el(
        'div',
        { className: 'tc-head-left' },
        el('span', {
          className: 'tc-badge',
          dataset: { tone: task.level === 'remote' ? 'remote' : 'normal' },
          text: course.levelLabel,
        }),
        el('span', {
          className: 'tc-subject',
          text: course.subject + (isInd ? ' · 独立练习' : ''),
        })
      ),
      el(
        'div',
        { className: 'tc-head-right' },
        state.activeTab === 'steps' && !isInd
          ? el('button', {
              type: 'button',
              className: 'tc-btn tc-btn-ghost tc-btn-sm',
              text: '定位控件',
              title: '突出显示并滚动到本步对应控件',
              onClick: () => applyHighlight(curStep, task.kind, true),
            })
          : null,
        el('button', {
          type: 'button',
          className: 'tc-btn tc-btn-ghost tc-btn-sm',
          text: '收起 ×',
          title: '收起引导面板 (Esc)',
          onClick: () => {
            state.activeTab = '';
            clearHighlight();
            state.renderSig = '';
            scheduleSync();
          },
        })
      )
    );

    const drawer = el('section', {
      className: 'tc-card tc-drawer',
      'aria-label': course.subject + ' 教学与诊断详情',
    });
    drawer.appendChild(drawerHead);

    if (state.activeTab === 'steps') {
      const roverJumpGrid =
        task.kind === 'rover' && ctx.rover.flowSteps.length
          ? el(
              'div',
              { className: 'tc-rover-jumps', role: 'navigation', 'aria-label': '巡视流程跳转' },
              ...ctx.rover.flowSteps.map((s) =>
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'tc-rover-chip',
                    dataset: { state: s.state },
                    onClick: () => {
                      const rawTarget = s.jump ? document.getElementById(s.jump) : null;
                      const target = window.TrainRover?.reveal ? window.TrainRover.reveal(rawTarget || s.jump) : rawTarget;
                      if (target) {
                        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        target.classList.add('tc-highlight');
                        setTimeout(() => target.classList.remove('tc-highlight'), 1400);
                      }
                    },
                  },
                  el('b', { text: s.title }),
                  el('span', { text: s.status })
                )
              )
            )
          : null;

      if (isInd) {
        clearHighlight();
        drawer.appendChild(
          el(
            'div',
            { className: 'tc-body' },
            roverJumpGrid,
            el(
              'ul',
              { className: 'tc-ind-list' },
              ...steps.map((s) => el('li', { text: s.title + '：' + s.why }))
            )
          )
        );
        drawer.appendChild(
          el(
            'div',
            { className: 'tc-foot' },
            el(
              'div',
              { className: 'tc-foot-group' },
              el('button', {
                type: 'button',
                className: 'tc-btn tc-btn-hint tc-btn-sm',
                text: '获取调整建议',
                title: '点击后将记录辅助使用，不会直接给答案',
                onClick: () => requestHint(),
              })
            ),
            el(
              'div',
              { className: 'tc-foot-group' },
              el('button', {
                type: 'button',
                className: 'tc-btn tc-btn-sm',
                text: '切回分步引导',
                onClick: () => launchGuided(task),
              })
            )
          )
        );
        state.hostEl.appendChild(drawer);
        return;
      }

      const stepDone = checks[state.stepIdx];
      const isFirst = state.stepIdx === 0;
      const isLast = state.stepIdx === steps.length - 1;

      drawer.appendChild(
        el(
          'div',
          { className: 'tc-stepper', role: 'tablist', 'aria-label': '教学步骤' },
          ...steps.map((s, idx) =>
            el('button', {
              type: 'button',
              role: 'tab',
              className: 'tc-step-pill',
              'aria-selected': idx === state.stepIdx ? 'true' : 'false',
              title: '第 ' + (idx + 1) + ' 步：' + s.title,
              dataset: {
                state: checks[idx] ? 'done' : idx === state.stepIdx ? 'active' : 'pending',
                active: idx === state.stepIdx ? 'true' : 'false',
              },
              text: checks[idx] ? '✓' + (idx + 1) : String(idx + 1),
              onClick: () => {
                state.stepIdx = idx;
                state.renderSig = '';
                scheduleSync(true);
              },
            })
          ),
          el('span', { className: 'tc-step-count', text: '步骤 ' + (state.stepIdx + 1) + ' / ' + steps.length })
        )
      );
      drawer.appendChild(
        el(
          'div',
          { className: 'tc-body' },
          roverJumpGrid,
          el(
            'div',
            { className: 'tc-step-header' },
            el('h4', { className: 'tc-step-title', text: curStep.title }),
            el('span', {
              className: 'tc-goal-chip',
              dataset: { done: stepDone ? 'true' : 'false' },
              text: stepDone ? '本步已达成 ✓' : '待操作',
            })
          ),
          el(
            'div',
            { className: 'tc-rows' },
            el(
              'div',
              { className: 'tc-row', dataset: { kind: 'action' } },
              el('span', { className: 'tc-row-tag', text: '操作' }),
              el('p', { className: 'tc-row-text', text: curStep.action })
            ),
            el(
              'div',
              { className: 'tc-row', dataset: { kind: 'observe' } },
              el('span', { className: 'tc-row-tag', text: '观察' }),
              el('p', { className: 'tc-row-text', text: curStep.observe })
            ),
            el(
              'div',
              { className: 'tc-row', dataset: { kind: 'why' } },
              el('span', { className: 'tc-row-tag', text: '原理' }),
              el('p', { className: 'tc-row-text', text: curStep.why })
            )
          )
        )
      );
      drawer.appendChild(
        el(
          'div',
          { className: 'tc-foot' },
          el(
            'div',
            { className: 'tc-foot-group' },
            el('button', {
              type: 'button',
              className: 'tc-btn tc-btn-sm',
              disabled: isFirst,
              title: '上一步 (Alt+[)',
              text: '上一步',
              onClick: () => {
                if (state.stepIdx > 0) {
                  state.stepIdx -= 1;
                  state.renderSig = '';
                  scheduleSync(true);
                }
              },
            }),
            el('button', {
              type: 'button',
              className: 'tc-btn tc-btn-primary tc-btn-sm',
              title: isLast ? '进入独立试题检验掌握程度' : '下一步 (Alt+])',
              text: isLast ? '去做独立试题' : stepDone ? '下一步 ✓' : '下一步',
              onClick: () => {
                if (isLast) {
                  launchIndependent(task);
                } else {
                  state.stepIdx += 1;
                  state.renderSig = '';
                  scheduleSync(true);
                }
              },
            })
          ),
          el(
            'div',
            { className: 'tc-foot-group' },
            el('button', {
              type: 'button',
              className: 'tc-btn tc-btn-sm',
              text: '重新学习',
              title: '回到第 1 步重新阅读引导（保留已执行操作与消耗）',
              onClick: () => {
                state.stepIdx = 0;
                state.renderSig = '';
                scheduleSync(true);
              },
            }),
            !isLast
              ? el('button', {
                  type: 'button',
                  className: 'tc-btn tc-btn-sm',
                  text: '独立试题',
                  title: '直接切到本科目独立练习',
                  onClick: () => launchIndependent(task),
                })
              : null
          )
        )
      );

      state.hostEl.appendChild(drawer);
      applyHighlight(curStep, task.kind, false);
      return;
    }

    if (state.activeTab === 'hint') {
      clearHighlight();
      drawer.appendChild(
        el(
          'div',
          { className: 'tc-body' },
          banner.fullText && banner.fullText !== banner.text
            ? el('div', { className: 'tc-live', dataset: { tone: banner.tone }, text: banner.fullText })
            : null,
          el(
            'div',
            { className: 'tc-hint-box', role: 'status' },
            el(
              'div',
              { className: 'tc-hint-head' },
              el('span', {
                text:
                  task.level === 'remote'
                    ? '遥操作安全建议（不揭示真值）'
                    : isInd
                      ? '具体调整建议（不直接提供参考答案）'
                      : '动态调整建议（不直接给答案）',
              }),
              el('button', {
                type: 'button',
                className: 'tc-btn tc-btn-ghost tc-btn-sm',
                text: '刷新建议',
                onClick: () => requestHint(),
              })
            ),
            el('div', { text: hintText }),
            isInd
              ? el('div', {
                  className: 'tc-hint-note',
                  text: '已记录本次辅助使用（Train.help）。达标仍保留真实成绩；下次独立无辅助达标可获「已掌握」。',
                })
              : null
          )
        )
      );
      state.hostEl.appendChild(drawer);
      return;
    }

    /* 术语与原理入口 */
    clearHighlight();
    drawer.appendChild(el('div', { className: 'tc-body' }, renderGlossaryBlock(course)));
    if (task.kind === 'l1') {
      drawer.appendChild(
        el(
          'div',
          { className: 'tc-foot' },
          el(
            'div',
            { className: 'tc-foot-group' },
            el('button', {
              type: 'button',
              className: 'tc-btn tc-btn-sm',
              text: '打开原理图解',
              onClick: () => document.getElementById('btnPrinciple')?.click(),
            }),
            el('button', {
              type: 'button',
              className: 'tc-btn tc-btn-sm',
              text: '操作指南',
              onClick: () => document.getElementById('btnOpenGlossary')?.click(),
            })
          )
        )
      );
    }
    state.hostEl.appendChild(drawer);
  }

  let pendingScroll = false;
  function scheduleSync(scrollHighlight) {
    if (scrollHighlight) pendingScroll = true;
    if (state.rafId) return;
    state.rafId = requestAnimationFrame(() => {
      state.rafId = 0;
      const doScroll = pendingScroll;
      pendingScroll = false;
      render();
      if (doScroll && state.focusedEl) {
        try {
          state.focusedEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        } catch {
          /* Ignore */
        }
        requestAnimationFrame(positionTargetTag);
      }
    });
  }

  function recordAction(e) {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.closest('#trainCoachHost')) return;

    const id = t.id || '';
    if (t.closest('#activeBurnEditor') || t.closest('#missionEditor')) {
      state.actions.l1Edit = true;
      scheduleSync();
      return;
    }
    if (id === 'btnQuickSim' || id === 'btnRunSim' || t.closest('#btnQuickSim, #btnRunSim')) {
      state.actions.l1Play = true;
      scheduleSync();
      return;
    }
    if (id === 'tabBtnPlanner' || id === 'inspectPlan' || t.closest('#tabBtnPlanner, #inspectPlan')) {
      state.actions.l1Tab = true;
      scheduleSync();
      return;
    }
    if (t.closest('#orbitLab')) {
      if (id === 'ol-preview') state.actions.labPreview = true;
      if (id === 'ol-more' || id === 'ol-spec' || id === 'ol-goal' || t.closest('#orbitLab details')) state.actions.labInspect = true;
      if (id === 'ol-type' || id === 'ol-level') {
        setTimeout(() => initSession(true), 20);
        return;
      }
      scheduleSync();
      return;
    }
    if (t.closest('#ce3')) {
      if (id === 'yorbit' || id === 'ynav' || id === 'yhaz' || id === 'yphoto') state.actions.roverView = true;
      if (id === 'yaim' || id === 'yyaw' || id === 'yel') state.actions.roverAim = true;
      if (id === 'yfix') state.actions.roverFix = true;
      if (id === 'ymode') {
        setTimeout(() => initSession(true), 20);
        return;
      }
      scheduleSync();
    }
  }

  function bindBridgeOnce() {
    if (state.bridgeBound) return;
    const b = window.__PERIGEE_BRIDGE__;
    if (!b || typeof b.on !== 'function') return;
    state.bridgeBound = true;
    b.on('taskLoaded', () => {
      const task = resolveTask();
      if (task.key !== state.taskKey) initSession(true);
      else scheduleSync();
    });
    b.on('simulationFinished', () => {
      state.actions.l1Play = true;
      scheduleSync();
    });
  }

  const observedSources = new WeakSet();
  let sourceObserver = null;
  function observeSourceNodes() {
    if (!sourceObserver) {
      sourceObserver = new MutationObserver(() => scheduleSync());
    }
    const ids = [
      'teachingHintBox',
      'teachingHintText',
      'ol-msg',
      'ol-disturb',
      'ol-plan-error',
      'ol-empty-guide',
      'yflowTip',
      'yflowSteps',
      'ylockBanner',
      'yphotoDiag',
      'ymsg',
      'yerror',
    ];
    for (const id of ids) {
      const node = document.getElementById(id);
      if (!node || observedSources.has(node)) continue;
      observedSources.add(node);
      sourceObserver.observe(node, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden', 'class', 'data-warn', 'data-empty', 'data-ok'],
      });
    }
  }

  function bindGlobalListeners() {
    window.addEventListener('trainstart', () => initSession(true));
    window.addEventListener('trainchange', () => {
      bindBridgeOnce();
      scheduleSync();
    });

    document.addEventListener('input', recordAction, true);
    document.addEventListener('change', recordAction, true);
    document.addEventListener('click', recordAction, true);

    window.addEventListener('resize', () => requestAnimationFrame(positionTargetTag), { passive: true });
    document.addEventListener('scroll', () => requestAnimationFrame(positionTargetTag), true);

    document.addEventListener(
      'keydown',
      (e) => {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.key === 'Escape') {
          if (state.activeTerm) {
            state.activeTerm = '';
            state.renderSig = '';
            e.stopPropagation();
            scheduleSync();
            return;
          }
          if (state.activeTab) {
            state.activeTab = '';
            clearHighlight();
            state.renderSig = '';
            e.stopPropagation();
            scheduleSync();
            return;
          }
        }
        if (state.activeTab !== 'steps') return;
        if (e.altKey && e.key === '[') {
          e.preventDefault();
          if (state.stepIdx > 0) {
            state.stepIdx -= 1;
            state.renderSig = '';
            scheduleSync(true);
          }
        } else if (e.altKey && e.key === ']') {
          e.preventDefault();
          const course = CURRICULUM[state.taskKey];
          if (course && state.stepIdx < course.steps.length - 1) {
            state.stepIdx += 1;
            state.renderSig = '';
            scheduleSync(true);
          }
        }
      },
      true
    );

    const mo = new MutationObserver(() => {
      bindBridgeOnce();
      observeSourceNodes();
      scheduleSync();
    });
    mo.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-train-home', 'data-train-view', 'data-train-mode', 'data-replay', 'class'],
    });
    for (const dlgId of ['orbitLab', 'ce3']) {
      const dlg = document.getElementById(dlgId);
      if (dlg) {
        mo.observe(dlg, { attributes: true, attributeFilter: ['open'] });
        dlg.addEventListener('close', () => {
          clearHighlight();
          scheduleSync();
        });
      }
    }
    observeSourceNodes();
  }

  function boot() {
    markUnifiedHost();
    bindBridgeOnce();
    bindGlobalListeners();
    initSession(true);
  }

  window.TrainCoach = {
    sync: () => scheduleSync(),
    reset: () => initSession(true),
    glossary: GLOSSARY,
    curriculumKeys: () => Object.keys(CURRICULUM),
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
