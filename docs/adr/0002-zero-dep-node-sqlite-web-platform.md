# 网页端引入零外部依赖 Node.js + SQLite 服务及独立扩展层

- **Status**: accepted

为支持多学员账号管理、跨终端持久化训练记录及教员集中检索与回放，同时严格遵守既定的“以 `3d.html` 为物理与三维引擎单一事实源、单向同步至微信小程序”的架构约定（见 ADR-0001），我们决定基于本地 Node.js（v24+）内置的 `node:http`、`node:sqlite` 与 `node:crypto` 构建零第三方依赖的轻量服务端，并将用户管理、历史记录与回放交互封装在独立的 `web/` 扩展模块中，仅在 `3d.html` 网页专属区做最小化桥接。

## Considered Options

- **纯浏览器 IndexedDB + JSON 导入导出**：保持完全离线单文件，无需启动服务，但数据受限于单一浏览器缓存，无法满足多终端共享、教员集中管理学员与跨设备回放需求。
- **将网页版拆分为现代前端构建工程并重构 `sync-miniprogram.mjs`**：前端组织更传统，但引入构建管线与外部依赖，破坏单文件直接运行与既有同步脚本稳定性，回归风险高。
- **原生 Node.js + SQLite 服务搭配 `web/` 扩展层（已选）**：零外部依赖、单文件数据库 `data/perigee.db` 易于备份，不触碰 `3d.html` 的物理与三维同步区，且直接通过 `file://` 打开 `3d.html` 时自动优雅降级为原单机实训台。

## Consequences

- 启用多用户管理与持久化训练档案需通过 `node server/index.mjs` 启动本地或局域网服务（要求 Node.js 22.5+ 以支持内置 `node:sqlite`）。
- 网页端新增功能统一落在 `server/`、`web/` 及 `3d.html` 的网页专属区（HTML 顶栏与 Sections 7–9），禁止修改 `sync-miniprogram.mjs` 依赖的同步区边界与标记。
- 运行时数据库文件位于 `data/perigee.db`，必须加入 `.gitignore` 防止提交用户凭证与实训数据。
