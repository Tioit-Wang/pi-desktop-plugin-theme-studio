# 主题工坊 2.0 维护与扩展指南

给后续维护者（人工或 Agent）的实操说明：改哪、怎么改、怎么验证、哪些不能碰。先读 [architecture.md](architecture.md) 和 [decisions.md](decisions.md)。

## 0. 通用规则

- **进度只记在 [TODO.md](TODO.md)**，且只由主协调者勾选。实现者不改 TODO，不自行标完成。
- `renderer/` 是 `npm run build` 的产物，不手改；改 `src/` 后构建。
- 插件包内不写文件：设计/版本在数据目录 `projects-v2`、`assets-v2`，旧状态在 settings，素材只进数据目录。旧面板的 ZIP 导入导出只写用户刚在原生对话框选中的目录，文件名固定，用 `flag:'wx'`。
- 文本文件统一 LF（`.gitattributes`）；UTF-8。
- 不要为了「看起来更严格」增加宿主没有的限制：**宿主 CSS 校验是上限**（DEC-01）；保存不设审计门槛，应用只有宿主 15 秒试用（DEC-04）；参考图分析不在插件做（DEC-05）。
- 未获用户明确验收（G01）前不推送、不建 PR（DEC-06）。
- 文档与代码一致：改行为时同步本目录；不要复制或改写 Q1–Q59 原文。

## 1. 目录与职责

| 想改什么 | 改哪里 | 注意 |
| --- | --- | --- |
| 组件契约（可设计组件、选择器、可用状态） | `lib/v2/compiler.mjs` 的 `catalog` | 唯一真相；`src/lib/v2-types.ts` 的 `FALLBACK_CATALOG` 只是引擎不可用兜底，应与 catalog 同构；宿主预览 `theme-preview/catalog.ts` 与渲染器真实类名必须能对上 |
| 状态 → 选择器后缀 | `compiler.mjs` 的 `suffix` 与 `scope()` | 生命周期状态加在父行、交互态加在子元素；未知状态不生成选择器；互斥状态要进诊断 |
| 编译顺序、来源区间 | `compiler.mjs` 的 `compile()` | `imported.css` 最前、其余原生文件最后且原样输出；`sources` 行号从 1 起、偏移为 UTF-16；不要重排/拆分原生 CSS |
| 变量分组/引用 | `compiler.mjs` 的 `variableGroups`/`references`，`src/lib/v2-utils.ts` 的 `variableUsages`/`renameVariable` | 不要另写一套变量解析 |
| 项目存储、版本、合并 | `lib/v2/projects.mjs`、`lib/v2/revisions.mjs` | 写入必须同目录临时文件 + rename；禁止原地修改 entries；改合并算法前先补 `tests/v2-core.mjs` |
| 素材格式/安全/上限 | `lib/v2/assets.mjs` | 白名单、魔数、SVG 主动内容、授权冲突、完整性；加类型要同时更新宿主 `THEME_ASSET_EXTENSIONS` 与 `exchange.mjs` 导出限制 |
| 导出包/导入 | `lib/v2/exchange.mjs`、`exchange-zip.mjs` | 离线引用改写只碰真实 `url()`；`.piplug` 的 `main.js` 永不执行；不要引第三方 ZIP 依赖 |
| 面板/工具统一动作 | `lib/v2/studio.mjs` 的 `request()` | 面板与 Agent 共用；新动作要写清 actor 权限、错误结构与审计影响 |
| v1 兼容与工具注册 | `main.js` | 面板通道改 `PANEL_HANDLERS`；v1 工具 descriptors 与 `manifest.json` 的 `contributes.agentTools[]` 同步；v2 工具由 `studio.toolDescriptors(manifest)` 从 manifest 生成，不重复硬编码 |
| 宿主契约 | `host-theme-studio` 工作树（另仓） | 同时改宿主 SDK、协议、主进程、渲染层、测试与 `docs/spec`；见 `docs/v2/host-requirements.md`；本插件不改宿主源码，除非任务明确包含宿主仓 |
| 渲染层桥接与归一化 | `src/lib/v2-bridge.ts`、`v2-types.ts`、`src/lib/bridge.ts` | 新通道两端同改；对旧宿主错误保持 `isUnsupportedError` 可识别；返回值宽容归一化，界面只消费 `v2-types.ts` 类型 |
| 状态与同步 | `src/store/studio-store.ts` | 唯一状态源；新增交互优先复用已有 action；写入走 `applyDraft` 保持 undo/redo 与 600ms 同步；不要绕过 `flushPatch` 并发直写 |
| 纯函数工具 | `src/lib/v2-utils.ts` | 不依赖 React/store，便于测试；已含 merge patch、差异、选择性恢复、变量引用、本地 CSS 检查、格式化、选择器定位、上下文文本 |
| v2 工作台 UI | `src/features/v2/` | 已挂载，见第 2 节；`npm run typecheck` 必须保持通过 |
| 宿主能力探测与旧宿主页 | `src/features/shell/StudioApp.tsx`、`features/preview/host-tokens.css`、`use-effective-tokens.ts`、`panels/` | `v2Available=false` 只显示不支持页；`ReplicaShell`/`ClassicStudio` 已删除；`host-replica.css`、`preview-overlay.css` 不再被入口引入；不要恢复静态复刻或旧编辑器 |

## 2. 维护与完成 v2 工作台（U01–U06）

当前 `src/main.tsx` → `StudioApp` 在 `v2Available === true` 时渲染 `Workbench`，在 `false` 时只显示旧宿主不支持页（`ClassicStudio`/`ReplicaShell` 已删除），在 `null` 时显示加载/读取错误页。`src/features/v2/` 包含 `Workbench`、`LeftColumn`、`CanvasStage`、`V2Topbar`、`Inspector`、`PropertiesTab`、`VariablesTab`、`SharedTab`、`CodeTab/CodeEditor`、`HistoryTab`、`CheckTab`、`AssetsTab`、`CollabTab` 与 `controls.tsx`/`v2.css`。继续完成/回归 U 系列时：

1. 保持 `npm run typecheck` 通过；不要为省事把 `src/features/v2` 排除出 `tsconfig`。
2. 逐项实测（对应 TODO U01–U06）：三栏折叠/调宽与宽窄窗、主题库/组件树/搜索/面包屑/场景尺寸/缩放、设计/交互模式、悬浮与层级点选、多选、复制粘贴、重置、定位与快捷键；动态属性/状态与作用域经画布验证实际生效；变量引用/共享/素材/诊断/历史的可视化编辑到保存恢复；CodeMirror 多文件补全/诊断/色块/搜索/格式化/差异/源码与画布定位，未知 CSS 保留。
3. 顶栏职责保持分离：**保存** = `saveV2()` 写快照；**试用** = `trialTheme()` 对当前草稿发起宿主 15 秒保护试用（不改动已保存快照）；**保存并应用** = `applyCurrent()` 先保存（失败取消）再试用，宿主确认才保留。v2 草稿注册只走 `studio.v2 trial`（临时 `studio_<hash>` id + `pi.themes.trial`），不要再走旧的 `studio.apply` 直接切换路径。
4. 场景已对齐 11 个（`src/lib/v2-types.ts:127-139` 与宿主 `theme-preview/catalog.ts` 同名）；`scripts/check-headless.mjs` 断言能力返回 11 场景并逐场景截图。新增场景须两端同改，不再保留 `components`/`overlays` 旧名。
5. `CanvasStage` 自定义输入为 320–2560 × 240–1600，最大尺寸与宿主同步；改动后核对截图实际尺寸与命中层坐标。
6. 预览不可用时 `CanvasStage` 显示明确的降级警告与说明卡（无静态复刻、无假图像），组件树与属性/变量/代码/历史仍可编辑；`ClassicStudio`/`ReplicaShell` 已删除，旧宿主（`v2Available === false`）由 `StudioApp` 只显示不支持页，不要恢复旧编辑器。
7. 新增/调整工作台交互时，同步更新 `docs/v2/architecture.md` 第 8、9、12 节与本文件；面板与 Agent 共用动作时同时更新 `tests/studio-entry.test.mjs`/`tests/studio-ai.test.mjs`。

## 3. 加一个可设计组件或状态

1. 在宿主真实组件里确定稳定选择器（生产 CSS 可用的类名/属性，不依赖预览专用 `data-theme-component`）与可出现的状态。
2. 更新 `lib/v2/compiler.mjs` 的 `catalog`；如需新状态后缀，更新 `suffix`；若是生命周期类状态加父行、交互类加子元素，检查 `scope()` 的父子拼接逻辑与互斥判断。
3. 同步 `src/lib/v2-types.ts` 的 `FALLBACK_CATALOG`、`STATE_LABELS` 与 `SCENES`（11 个场景与宿主同名：chat/settings/menu/home/markdown/code/sidebar/tools/composer/workspace/dialog）；如需宿主预览新场景，更新宿主 `theme-preview/catalog.ts`、`Scenes.tsx` 与 `plugin-theme-preview.ts` 的 scenes 列表及 `docs/theme-preview-renderer.md`。
4. 更新 `lib/v2/tidal.mjs`（参考主题可选）和测试：`tests/v2-core.mjs` 已有「每个 catalog 条目都出现在编译结果」的断言，加条目会自动覆盖选择器存在性；手工补状态/互斥/冲突用例。
5. 若组件属于新界面区域，更新宿主视图/预览并确认 DEC-02「全界面」覆盖。

## 4. 改模型或加字段

- 加 v2 顶层字段必须：`compiler.mjs` 的 `migrateTheme` 补默认值 → `projects.mjs` 的 `validate` 校验形状 → `exchange.mjs` 的 `validate` 与项目包格式（`schemaVersion` 变更需新格式号与兼容导入，不破坏旧 `schemaVersion:2` 导入）→ `src/lib/v2-types.ts`、`v2-bridge.ts` 归一化、`v2-utils.ts` 差异/选择性恢复（`RESTORE_SECTIONS`、`diffThemes`）→ store 与 UI → 测试。
- 加字段默认值必须幂等、不改变旧主题编译输出（`tests/v2-core.mjs` 第一条测试是字节兼容守门）。
- 改 `components` 的合并身份或数组语义会直接影响并发测试，先写冲突/合并用例。

## 5. 加一个面板/工具动作

1. 引擎侧动作写在 `lib/v2/studio.mjs` 的 `request()`（或 `projects.mjs`/`exchange.mjs` 并在门面暴露）。面板与 Agent 都从这里调用；写动作要考虑 `actor`、`ctx.signal`、`baseRevision`/head 校验与内置只读。
2. 若暴露给 Agent：`contributes.agentTools[]` 是静态基础声明（`name`/`risk`/`description`/`schema`/`timeoutMs`）；六个 v2 工具的 schema 由 `studio.mjs:32-56` 的 `extendTool()` 在运行时只读克隆后补动作/字段/描述（`inspect` 加 `compare/status/analyze`，`edit` 加 `begin/commit/stop/rollback/optimize`，`manage` 加 `baseRevision`）。给已有 v2 工具加动作应改 `extendTool()` 并同步静态描述与测试；不要把运行时扩展写回 manifest，也不要新增未注册的工具名（`toolDescriptors` 只筛 `theme_studio_(inspect|edit|assets|preview|validate|manage)` 六个）。
3. `risk === "low"` 且 schema 有 `action` 的工具自动获得 `planSafeActions`（当前 `inspect`、`preview`）；不要给 `edit/assets/manage` 或兼容写工具设置计划安全动作。`execute` 会拒绝 Plan/Goal 模式的非 low 工具并校验 action 枚举；兼容工具 `guarded` 也拒绝计划模式非 `list`。
4. 桥接层加通道类型（`src/lib/bridge.ts` 的 `Channels` 与你使用的新通道名）和 `v2-bridge.ts` 封装；除 `studio.v2` 外只有宿主已有通道（`view.setLayout`、`view.setPlacement`、`view.designContext`、`clipboard.writeText` 等），新通道必须先在宿主实现并过授权/发送者校验。窗口分离固定走 `view.setPlacement`（`detached`/`docked`，必须在可信点击内直接调用 `window.pluginBridge.invoke` 并监听 `view:placement`），不要混入 `view.setLayout`。`src/lib/demo-bridge.ts` 与 `scripts/editor-electron.cjs` 的模拟桥需同步实现这两条通道。
5. store 里新增 action，由 `applyDraft`/`flushPatch` 驱动；返回结构写进 `v2-types.ts`；错误转成可读中文状态并保留 `code/conflicts/revision`。
6. 工具风险分级：只读/无副作用 `low`；写草稿、导入素材 `medium`；保存/试用/导入导出/不可逆删除 `high`。模型传入的 `confirmed`、`forceAudit` 等布尔不构成确认；删除类操作若宿主没有可信确认回调，应返回 `CONFIRMATION_REQUIRED` 并请用户在面板操作。
7. 更新 `tests/studio-entry.test.mjs`（工具数、注册/卸载、越权/非法动作、往返）与 `tests/studio-ai.test.mjs`（schema 扩展、事务/回滚、compare/merge、取消/视觉降级）；如改动 `manifest.json` 权限或视图声明，跑宿主 `plugin-runtime-themes.test.mjs` / `check-standalone.mjs`。

## 6. 素材与导出规则速查

- 编辑器可存：`png/jpg/jpeg/webp/avif/svg/woff2/gif`，单张 ≤ 4 MiB；静态主题插件导出拒绝 GIF（用动画 WebP）；宿主静态主题资源白名单只有 `png/jpg/jpeg/webp/avif/svg/woff2`（不含 gif）。
- `assets-v2` 文件只由内容哈希命名；不要接受用户路径或通过路径拼素材 URL。SVG 严禁脚本、事件属性、外部链接、`@import`、实体。
- 项目源码里只写 `theme-asset://<sha256>`；非便携编译才替换成数据目录绝对路径（这是宿主 `externalThemeAsset` 接受的路径，且必须落在插件数据目录内）；便携导出/插件导出改写为包内 `assets/…` 或 CSS 内联 `data:`。
- 宿主限制不是插件可调参数：CSS ≤ 256 KiB（v2 `project` 的 `theme.css` 不裁；`.piplug` 的 `theme.css` 检查 256 KiB；`css` 导出 ≤16 MiB）；每主题素材合计 ≤4 MiB（`.piplug`）。超限时明确报错，不要静默裁剪。
- ZIP 读写只用 `exchange-zip.mjs`，不要引库、不要 `extractAll`。

## 7. 校验清单

```bash
node --test tests/v2-core.mjs tests/v2-exchange.test.mjs tests/studio-entry.test.mjs tests/studio-ai.test.mjs
npm run typecheck
npm run build
npm run audit:presets
node scripts/check-standalone.mjs ../host-theme-studio --visual
node scripts/check-headless.mjs ../host-theme-studio   # 隔离 Electron：11 场景 / 无面板工具 / 未授权 URL 拒绝
```

- 改引擎/交换/门面：至少跑 `tests/v2-core.mjs`、`tests/v2-exchange.test.mjs`、`tests/studio-entry.test.mjs`、`tests/studio-ai.test.mjs` 四个 `node --test` 文件（本批核对时共 21 项通过）；改动涉及宿主契约时在宿主工作树跑对应测试（见 TODO 记录），并更新 `docs/v2/host-requirements.md` 的核对结论。
- `npm run build` 后确认 `renderer/index.html` 仍是经典 `<script defer>` 单包（`vite.config.mts` 的 `classicScriptTag` 插件负责）；不要引入 code split 或 `type="module"`。
- 写文档或改默认行为后，检查 `docs/v2/` 四个主文档（README/architecture/decisions/authoring）与同级 `ai.md`、`acceptance.md` 是否一致；本文不替代验收记录。

## 8. 调试提示

- **保存不生效/找不到主题**：确认 `v2Available`（`true` 渲染 `Workbench`；`false` 只显示旧宿主不支持页与 `v2Error`，不再渲染旧编辑器）；`studio.v2` 需要插件进程已加载 `lib/v2/studio.mjs`（`main.js` `onLoad`）；旧宿主可能只支持 v1 通道。顶栏「保存」走 `saveV2()`；「试用」走 `trialTheme()` 宿主 15 秒保护；「保存并应用」走 `applyCurrent()`（先保存快照，失败即取消；成功后试用，确认才保留）。
- **版本冲突**：`CONFLICT` 带 `paths` 与 `revision`；store 会把远端快照放进 `remoteUpdate`。不要绕过 `baseRevision` 重试覆盖。
- **对比度显示 `—` 或 0**：宿主默认值里有 `color-mix()`，解析结果是 `oklab()`；用 `useEffectiveTokens` 的 canvas 取色，别改回纯字符串解析。
- **预览不更新/视觉不可用**：检查 `studio.v2 preview` 是否抛错，宿主能力 `capabilities.scenes` 是否包含请求场景，素材 URL 是否在插件数据目录内；`previewTheme` 有 15s 看门狗与 30s 空闲释放与 4 并发上限，错误会显式抛出而不是永久挂起。AI 调用在缺能力/截图不是合法 data URL 时返回 `visual:false` + `PREVIEW_UNAVAILABLE`（面板仍走原始返回）；不要把它当成成功截图。
- **类型检查失败**：先修具体错误（本批核对时 `npm run typecheck` 通过）；不要把 `src/features/v2` 排除出 `tsconfig` 或改 `strict` 绕过。
- **演示/无宿主环境**：`src/lib/demo-bridge.ts` 在无 `pluginBridge` 时提供内存演示数据并显示「演示数据」标记；它只用于浏览器自检，不代表真实宿主行为。

## 9. 明确不要做

- 不在插件里做参考图理解、视觉分析或图像生成（DEC-05）；不借 `composer.insertText`/`composer.addFileLines` 发送用户内容（DEC-23）。
- 不给保存增加对比度/诊断/风险拦截，不恢复 `forceAudit` 式门槛（DEC-04）；预览与注册前的 CSS 校验交给宿主 `sanitizeThemeCss`（DEC-01）。
- 不在插件侧写比宿主更严的 CSS 语法黑名单来「清理」合法 CSS；需要提示时用诊断 warning。`Workbench` 的探针 CSS 故意不注入原生 `files` 以免样式泄漏，`CheckTab` 才完整编译用于诊断。
- 不把 `.pv-root` 样式泄漏到工坊界面，也不要重新引入 `ReplicaShell`/`ClassicStudio` 静态复刻或旧编辑器；旧宿主只显示明确不支持页（两条 CSS 变量线的历史说明见 `docs/renderer-architecture.md`）。
- 不写插件包内文件、不加网络请求、不申请 `fs.write`、不在用户选择目录之外写文件。
- 不修改 `host-theme-studio` 工作树以外的宿主/插件文件（除非任务明确包含）；不提交 `.scratch`、`node_modules`、临时文件；不删除 `assets-v2`/`projects-v2` 之外的无关数据。
- 不在 G01 之前推送、开 PR、合并或发布；不自行更新 `TODO.md`。
