# 将原理引导、原理诊断与任务约束视图模型置于 3d.html 纯物理同步区

- **Status**: accepted

为保证网页端与微信小程序端在全部 15 类实训任务及 24 颗太阳系天体上的教学引导、失败归因和约束判分完全一致，我们决定将 `buildMissionConstraintsView`、`diagnosePrinciple` 与 `buildPrincipleGuide` 作为纯确定性函数直接写入 `3d.html` 的物理内核同步区（由 `scripts/sync-miniprogram.mjs` 自动提取并导出至 `miniprogram/core/physics.js`），示意图采用平台无关的 `diagram` 结构描述并由网页端 SVG 与小程序端 2D Canvas 各自渲染。

## Considered Options

- **仅在 `miniprogram/core/catalog.js` 维护或双端分别编写**：实现快，但 15 类任务、24 颗天体特征及多层级异常诊断逻辑极易在 Web 与小程序之间发生漂移，且 Node 单测难以统一校验防剧透与双端一致性。
- **拆分为外部 JSON/JS 构建管线再内联回 `3d.html`**：破坏当前仓库“无需构建步骤、单文件 `3d.html` 直接运行且 `sync-miniprogram.mjs` 单向同步”的既定约定。
- **置于 `3d.html` 纯物理同步区并导出平台无关描述（已选）**：保持 `3d.html` 单一事实源，支持在 Node 测试环境中直接遍历全场景校验防剧透与诊断优先级，同时避免将 DOM/SVG 或微信小程序 Canvas API 耦合进核心计算模块。

## Consequences

- `miniprogram/core/physics.js` 体积有所增加（约 40–55 KB），但主包与仿真分包仍远低于微信小程序 2 MB 体积上限。
- 新增或修改 3d.html 内核区顶层符号时，必须保持 6 空格缩进且避免与 Section 6 局部标识符重名，并在修改后执行 `node scripts/sync-miniprogram.mjs` 保持双端同步。
