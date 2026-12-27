# 主题工坊 2.0 文档

`pi.theme.studio` 的 v2 重写：从「改 75 个 token + 9 个表面区域」升级为组件级主题设计器，同时保留 v1 主题与导出包的迁移通道。

> **状态**：2.0 仍在开发分支上，**未经用户验收**。按 TODO 约定，本仓库当前不推送、不创建 PR、不合并、不发布（人工关卡 G01/G02）。本文档是 TODO D01 的交付物，只陈述代码与现有记录能核实的事实；未完成或待验收项见 [architecture.md](architecture.md) 第 12 节与 [TODO.md](TODO.md)。

## 文档地图

| 文档 | 内容 |
| --- | --- |
| [README.md](README.md) | 产品定位、用户原则、当前状态与文档入口 |
| [architecture.md](architecture.md) | 模型、编译、项目与版本、素材、交换/导出、宿主契约、预览、交互、迁移、AI、校验与路线 |
| [decisions.md](decisions.md) | 决策索引与用户明确修订；说明 Q1–Q59 的核对边界 |
| [authoring.md](authoring.md) | 维护与扩展指南：改模型、改选择器、加场景/面板、素材规则、测试与禁区 |
| [TODO.md](TODO.md) | 两仓共用进度依据（仅主协调者更新） |
| [host-requirements.md](host-requirements.md) | 宿主接口核对单（已有能力与新增契约） |
| [acceptance.md](acceptance.md) | 验收步骤、实测结果与已知缺口（同级文档） |
| [ai.md](ai.md) | Agent 工具使用与协作细化说明（同级文档） |

仓库内其他旧文档（`docs/renderer-architecture.md`、`docs/agent-tools.md`、`docs/image-pipeline.md`、根 `README.md`）描述的是 v1 面板与 v1 工具。当前 `src/main.tsx` → `StudioApp` 在 `v2Available === true` 时渲染 v2 `Workbench`，老宿主/探测失败时只显示明确的升级说明页（`ClassicStudio` 与 `ReplicaShell` 均已移除，不再渲染旧编辑器）；旧文档仅用于核对 v1 数据兼容与迁移，涉及 v2 的地方以本目录为准。

## 产品是什么

主题工坊让用户和 AI 共同设计 PI-Desktop 的外观：

- **组件级模型**：24 个宿主组件（侧栏会话/导航、工具行及其标题/内容/状态、用户与助手消息、输入栏、首页、Markdown、代码块、按钮、菜单、浮层、设置、通知、对话框、工作面板等）可按状态（hover/focus/selected/expanded/running/error……）写样式，支持 `important`、`kind` 作用范围、共享样式与变量引用。见 `lib/v2/compiler.mjs:9-34`。
- **原生 CSS 文件**：模型里可以放多份 CSS 源码文件（`imported.css` 固定排最前），由 CodeMirror 6 编辑；未知规则与复杂 CSS 原样保留，编译不重排、不拆 `@` 规则。
- **保留 v1 设计**：`tokens` / `regions` / `sidebarImage` 继续存在并迁移成 v2；旧区域编辑入口仍保留在组件树下方的「旧版区域（v1 表面）」。
- **版本化草稿**：每次修改生成不可变 `revision`，草稿、已保存、已应用是三个指针；支持撤销/重做、历史差异、选择性恢复、复制分支与三方合并冲突报告。
- **素材库**：内容寻址（sha256）的离线素材（png/jpg/webp/avif/svg/woff2，编辑器另接受 gif），带授权说明与完整性校验。
- **真实预览**：v2 画布显示宿主隔离预览渲染器返回的模拟场景截图，并在截图上叠加可点选的组件边界；宿主预览不可用时不显示图像（无静态复刻回退），画布内明确说明并允许继续通过组件树与属性/变量/代码/历史编辑。
- **导出与迁移**：项目包 ZIP、独立静态主题插件 `.piplug`、单份 CSS；导入同时兼容 v2 项目包、静态主题插件、v1 `theme-export` ZIP 与裸 `.css`。
- **AI 协作**：6 个 v2 Agent 工具 + 4 个 v1 工具；只读低风险工具声明 `planSafeActions`，写操作在 Plan/Goal 模式被拒绝；`edit` 支持事务、候选对比/合并与 `optimize`；设计上下文以短引用附加到宿主 AI 输入框供用户确认发送；参考图分析由 AI 完成，插件只管理设计与素材结果。

## 用户明确的原则（最高优先级）

1. **以宿主 CSS 为上限**：插件不额外设置比宿主更严的 CSS 政策；宿主 `sanitizeThemeCss`（256 KiB CSS、每主题 4 MiB 素材、扩展名白名单、禁止外部资源）是最终边界。合法复杂 CSS 保留并提示风险，不因插件偏好拒绝。
2. **全界面**：覆盖整个宿主界面（侧栏、对话、工具、输入栏、Markdown/代码、首页、设置、浮层/菜单/对话框、工作面板），不是只调背景与 token。
3. **工作面板布局**：进入专注视图时记录当前布局、收起侧栏并把右栏工作面板最大化；退出（关闭面板/切换标签/切会话/卸载）恢复原布局。重复进入不覆盖首次快照。见 `host-theme-studio` 工作树的 `apps/desktop/src/lib/work-panel-focus.ts`。
4. **只保留 15 秒试用保护**：改完可保存，对比度审计不阻断保存；应用/预览给真实窗口时唯一的门槛是宿主 15 秒试用（用户确认才保留，否则自动恢复）。旧的「审计不通过拒绝保存 / `forceAudit`」已移除（`main.js` 的 `writeThemeFromSpec`，约 1717 行起）。
5. **参考图分析归 AI**：插件不分析、不理解参考图，也不内建图像生成；`theme_studio_edit` 等工具说明明确「参考图请由 AI 分析」，插件只提供设计数据、素材存取与校验。
6. **验收后才 PR**：用户明确验收（G01）之前不推送、不建 PR；G01 之后才分别提交宿主与插件 PR，并标注版本依赖与合并顺序（G02）。

## 当前状态一览

| 能力 | 状态 | 证据 |
| --- | --- | --- |
| v2 编译/迁移/变量/引用/审计计算 | 已实现，测试通过 | `lib/v2/compiler.mjs`、`tests/v2-core.mjs` |
| v2 项目存储、三方合并、历史、复制 | 已实现，测试通过 | `lib/v2/projects.mjs`、`lib/v2/revisions.mjs`、`tests/v2-core.mjs` |
| 内容寻址素材、项目/ZIP/插件/CSS 导出导入 | 已实现，测试通过 | `lib/v2/assets.mjs`、`lib/v2/exchange*.mjs`、`tests/v2-exchange.test.mjs` |
| 工作室门面（`studio.v2` 通道、试用、上下文、工具运行时扩展、事务、候选、截图降级） | 已实现，测试通过 | `lib/v2/studio.mjs`、`tests/studio-entry.test.mjs`、`tests/studio-ai.test.mjs` |
| 宿主契约（视图布局、隔离预览、15 秒试用、上下文建议） | TODO 已记录 H01/H04/H06/H07 通过：Electron 隔离预览、无面板工具、真实试用与 15 秒超时/取消/确认、安装与视觉对照；H02/H03/H05 与 D04 完整验收仍见 TODO | [host-requirements.md](host-requirements.md)、[acceptance.md](acceptance.md) |
| Agent 工具（6 新 + 4 旧） | 已注册；A01–A04 按 TODO 通过：只读/越权/冲突/事务/合并、无面板渲染与工具保存、上下文附加、候选对比/优化/回退均有记录 | `manifest.json:83-357`、`scripts/check-headless.mjs`、`tests/studio-*.test.mjs` |
| v2 工作台界面（`src/features/v2/`） | 已挂载：`StudioApp` 在 `v2Available === true` 渲染 `Workbench`，`false` 显示旧宿主不支持页；三栏、8 个右栏标签、11 个宿主对齐场景、快捷键、冲突条已实现；U01–U06 逐项实测仍见 TODO | `src/features/v2/Workbench.tsx`、`Inspector.tsx`、`src/lib/v2-types.ts:127-139` |
| 顶栏保存 / 试用 / 保存并应用 | 保存 = `saveV2()` 写入草稿版本；试用 = `trialTheme()` 对当前草稿发起宿主 15 秒保护试用（不改动已保存快照）；保存并应用 = `applyCurrent()` 先保存快照再走宿主保护试用，确认后才保留 | `src/features/v2/V2Topbar.tsx:337-353`、`src/store/studio-store.ts:822-859` |

## 快速校验

```bash
cd pi-desktop-plugin-theme-studio
node --test tests/v2-core.mjs tests/v2-exchange.test.mjs tests/studio-entry.test.mjs tests/studio-ai.test.mjs
npm run typecheck        # 本批核对时已通过
npm run build            # 产物到 renderer/
npm run audit:presets
node scripts/check-standalone.mjs ../host-theme-studio --visual
node scripts/check-headless.mjs ../host-theme-studio   # 隔离 Electron / 11 场景 / 无面板工具
```

本次 D01 写文档时实际运行结果（21 项测试通过、typecheck 通过）见 [architecture.md](architecture.md) 第 11 节；Electron、无面板与安装视觉结果详见 [TODO.md](TODO.md) 与 [acceptance.md](acceptance.md)。

## 目录速查

```text
lib/v2/compiler.mjs       模型迁移、catalog、状态/作用域选择器、compile、变量分组与引用
lib/v2/projects.mjs       项目文件、revision 快照、撤销重做、复制、历史、差异、恢复
lib/v2/revisions.mjs      JSON merge patch、三方合并、组件规则合并、路径选择
lib/v2/assets.mjs         内容寻址素材库与格式/安全校验
lib/v2/exchange.mjs       项目包/静态插件/CSS 导出与导入
lib/v2/exchange-zip.mjs   自实现 STORE ZIPC 读写（无解压落盘）
lib/v2/studio.mjs         studio.v2 请求分发、试用、上下文、导出、启动重注册
lib/v2/tidal.mjs          原创内置参考主题（用于冒烟与独立插件验证）
main.js                   插件进程：面板通道、v1 兼容、10 个 Agent 工具、启动注册
manifest.json             版本 2.0.0；视图 focus/sidebarEntry、工具声明、权限
src/lib/v2-*.ts           v2 类型、桥接与归一化、纯函数工具
src/store/studio-store.ts 唯一状态源：v1 库 + v2 草稿/同步/预览/检查/协作
src/features/v2/          v2 工作台（Workbench、三栏、8 个标签、CodeMirror 编辑器、Inspector；11 场景与宿主对齐）
src/features/shell/       StudioApp（v2 能力探测、加载/错误页、旧宿主明确不支持页）
src/features/preview/     宿主默认颜色探针与旧版区域点选辅助（ReplicaShell 已移除）
tests/                    v2 引擎、交换、插件入口与 AI 工具测试（v2-core、v2-exchange、studio-entry、studio-ai）
scripts/                  check-standalone.mjs（含 --visual）、check-headless.mjs、headless-electron.cjs、audit-presets.mjs
```
