# 主题工坊 2.0 决策索引

本文件索引影响 v2 产品与实现的决策，并标明证据位置。**`DEC-xx` 是本文档的索引编号，不是原始问答编号。**

## 关于 Q1–Q59 与核对边界

- TODO D01 要求「核对 Q1–Q59 及用户修订」。在 `pi-desktop-plugin-theme-studio`、`host-theme-studio` 与工作区现有文档中检索不到 Q1–Q59 的原始问答文本；它们保存在本次协作的会话记录中，不在仓库内。
- 因此本文件**不重述、不编号推测、不补写** Q1–Q59 原文。需要逐条对照原始问答时，以协调者持有的会话记录为准。
- 下文「用户明确修订」是协调者转达的当前生效决定；若早期问答或旧文档与它们冲突，**以这些修订为准**。旧文档中被推翻的表述（如「审计未通过拒绝保存」「`forceAudit`」）保留为历史记录，不再代表实现。

## A. 用户明确修订（最高优先级）

| 编号 | 决定 | 代码/文档证据 | 影响与约束 |
| --- | --- | --- | --- |
| DEC-01 | **以宿主 CSS 为上限** | 宿主 `packages/plugin-sdk/src/theme-css.ts`（`THEME_CSS_MAX_BYTES=256KiB`、`THEME_ASSET_MAX_BYTES=4MiB`、扩展名白名单、离线 `url()` 规则）；宿主 `runtimeThemes.preview/upsert` 先 `sanitizeThemeCss`；插件 `lib/v2/compiler.mjs` 只做 kebab-case/`--var`/值非空等基本过滤并给 warning，原生文件原样保留；`studio.mjs` 的 `validate/analyze` 返回宿主校验结果与对比度，不阻止 `save` | 插件不新增更严的 CSS 禁令；合法复杂 CSS（`@keyframes`、嵌套、未来规则、`!important` 等）保留并提示风险；宿主拒绝的 CSS 不能注册，但项目草稿仍可保存。诊断是提示，不是插件侧发布闸门。 |
| DEC-02 | **全界面** | `lib/v2/compiler.mjs:9-34` catalog 24 项覆盖侧栏、对话消息、工具及状态、输入栏、首页、Markdown、代码、按钮、菜单、浮层、设置、通知、对话框、工作面板；宿主预览 `apps/desktop/src/theme-preview/catalog.ts` 提供 11 个合成场景；v1 tokens/regions 仍保留 | 主题设计范围是整个宿主界面，不是只调背景与 75 个 token；新增界面元素应通过 catalog/场景与真实组件对齐，而不是另起一套只服务预览的样式。 |
| DEC-03 | **进入记录布局，关闭左栏、最大化右栏；退出恢复** | 宿主 `apps/desktop/src/lib/work-panel-focus.ts`（`focusedWorkPanelTab`、`focusTransition`、`restorePanelAfterFocus`）、`apps/desktop/electron/main/plugin-view-layout.ts`、`plugin-ui-ipc.ts` 输出 `layout`/`sidebarEntry`、宿主规范 `docs/spec/07-plugins/03-plugin-api.md` 与 E2E 用例 `E2E-plugin-work-panel-focus`、测试 `work-panel-focus.test.mjs` | `layout:\"focus\"` 的工作面板视图被激活时记录当前会话/面板/侧栏/标签快照，收起侧栏并最大化工作面板；重复进入不覆盖首次快照；`split` 回到并排且保留原宽度与侧栏状态；关闭面板/切标签/切会话/卸载按快照恢复。`sidebarEntry` 只开同一面板标签，不建中心页。 |
| DEC-04 | **只保留 15 秒试用保护** | 宿主 `plugin-theme-trial.ts`（`const seconds = 15`；确认才 `commit`，取消/关闭/超时/失败/释放恢复）；`tests/plugin-theme-trial.test.mjs` 6 项；插件 `studio.mjs` 的 `trial`（`preview validate` 通过且 head 未变、临时 id `studio_<hash>`、单飞、未确认清理）；`main.js` 的 `writeThemeFromSpec` 已移除对比度审计拒绝保存与 `forceAudit` | 保存草稿或版本不因对比度、诊断或插件偏好受阻；应用到真实窗口的唯一新增保护是宿主 15 秒试用窗口，模型传入 `confirmed` 无效；取消、超时、失败均恢复原主题。对比度检查仍可在界面展示（`CheckTab` 明示不阻断保存）。 |
| DEC-05 | **参考图分析归 AI** | `manifest.json:89`（`theme_studio_edit` 描述「参考图请由 AI 分析」）；`docs/v2/host-requirements.md:11`（AI 负责参考图理解与生成，工坊只提供设计数据与素材；不借用 `composer.insertText` 或 `composer.addFileLines`）；`studio.mjs` 无图像理解/生成动作 | 插件不引入视觉模型、不解析参考图内容、不提供生成入口；`theme_studio_assets` 只按显式字节/名称导入并校验离线素材；AI 通过工具读取设计数据、预览场景截图与素材后自行分析与创作。 |
| DEC-06 | **用户验收后才 PR** | TODO G01/G02；本轮协调者说明 | G01 用户明确验收前：不推送、不建 PR、不合并、不发布。G01 后先提交宿主 PR，再提交插件 PR，并在说明中标注版本依赖与合并顺序。TODO 中人工关卡不计入开发完成项。 |

## B. 工程与产品决策（由代码与既有记录确认）

| 编号 | 决定 | 依据 | 说明 |
| --- | --- | --- | --- |
| DEC-07 | 主题通过**运行时注册**提交宿主，不写插件包文件 | 根 `README.md` 落盘通道一节、`main.js` 的 `applyTheme/saveTheme`、宿主 ADR 0249/0255、`lib/v2/studio.mjs` `trial` 的 `upsert` | 开发监听器不会因保存而重载插件；图片以插件数据目录绝对路径被宿主解析。v1 静态贡献的 live.css 另见 manifest 的 `contributes.themes` 占位与 `themes/live*.css`。 |
| DEC-08 | v2 主题是**组件级 + 原生 CSS 文件**的模型，同时兼容 v1 字段 | `lib/v2/compiler.mjs`、`tests/v2-core.mjs:22-54` | 迁移是加法、幂等、字节兼容；v1 `tokens/regions/sidebarImage` 继续由 `theme-core.serialize` 产出，不做破坏性转换。 |
| DEC-09 | 编译产物保留**原生文件原样**，选择器作用域只在生成规则上添加 | `compiler.mjs:114-121,146-160`、`tests/v2-core.mjs:78-96` | 不改写 `@` 规则与未知 CSS；`sources` 给出可用偏移，供编辑器定位、差异与审计引用。 |
| DEC-10 | 未知组件/状态/冲突只产生诊断，不猜测、不扩宽 | `compiler.mjs:89-112,131-145`；测试 `v2-core.mjs:56-76` | 互斥状态组合、未知目标、共享缺失、重复声明都显式报告；未知目标不生成选择器。 |
| DEC-11 | 项目**版本不可变**，草稿/已保存/已应用是三指针 | `projects.mjs`、`tests/v2-core.mjs:98-113` | 每次编辑追加 revision；`save` 和试用确认只移动指针，不改写历史；便于差异、恢复和整体回退。 |
| DEC-12 | 面板与 Agent **并发写不静默覆盖**，冲突显式上报 | `revisions.mjs`、`projects.mjs:91-100`、`studio.mjs:13-15,185-186,196-197`（head 校验）、`tests/v2-core.mjs:115-142`、`tests/studio-ai.test.mjs`、store `flushPatch` | `baseRevision` 过期的补丁做三方合并；同字段冲突返回 `CONFLICT` 与 `paths/revision`；组件规则按 `(id, kind, states)` 身份合并；AI/显式 `baseRevision` 必须与 head 一致；`merge` 共享样式同名异值报 `CONFLICT`。 |
| DEC-13 | 支持成组撤销/重做、选择性恢复、事务与整体回退 | `projects.mjs:77-107,131-143`、`studio.mjs:207-234`（begin/status/stop/commit/rollback，owner+项目绑定、≤64 条）、store `restoreSections`/`applySectionsFromHistory`/`rollbackSession` | 1000ms 内同 actor、同 group 的连续 patch 合并为一条撤销；恢复可整份或按顶层区块/对象路径；事务 rollback 恢复到 `startRevision` 保留历史，不移动 saved/applied 指针。 |
| DEC-14 | 内置主题**只读**，用户主题与预设分离 | `studio.mjs:184`、`main.js:486-493`、测试 `studio-entry.test.mjs` | 修改预设先 fork/复制；受保护写动作对 `builtin` 拒绝；`builtin` 标记不可由 patch 改写；`tidal` 作为随包原创参考主题用于冒烟/独立插件验证。 |
| DEC-15 | 素材**内容寻址、只增不改**，带离线安全与授权 | `assets.mjs`、`tests/v2-exchange.test.mjs:19-46` | 文件名由 sha256 派生；重导同内容去重、不同授权冲突；SVG 禁止主动内容与外部引用；单素材 4 MiB；编辑器收 GIF，静态插件导出拒绝 GIF。 |
| DEC-16 | 导出包全部离线、拒绝外部/本地绝对引用与脚本执行 | `exchange.mjs` 的 `urls/inline`、`exchange-zip.mjs`、`tests/v2-exchange.test.mjs:90-123` | CSS 只能引用包内素材或可验证的 `data:` 位图/SVG/WOFF2；ZIP 自实现解析且不落盘；导入 `.piplug` 时不执行其 `main.js`。 |
| DEC-17 | 导出三种 v2 格式 + 兼容 v1 ZIP；导入不覆盖已有项目 | `exchange.mjs:75-199`、`studio.mjs` 的 `import/create` | `project` 保留源码版本与哈希；`plugin` 为独立静态主题插件（宿主限制 256 KiB CSS / 4 MiB 素材、拒绝 GIF）；`css` 单文件内联；v1 `theme-export` 与裸 `.css` 仍可导入；`import` 用 `create()` 派生不冲突 id。 |
| DEC-18 | 预览仅用宿主**隔离合成预览**，不可用时显式降级且不伪造画面 | `plugin-theme-preview.ts`（沙箱、无 preload、合成场景、尺寸钳制、串行队列、看门狗、释放）；`CanvasStage.tsx` 无图像时显示降级警告条与说明卡、提供重试，仍可经组件树与属性/变量/代码/历史编辑（无 `ReplicaShell` 静态复刻）；AI 预览返回图像块，失败返回 `visual:false/PREVIEW_UNAVAILABLE`；`docs/theme-preview-renderer.md` | 预览不接触真实用户页面或业务数据；插件只解释返回的截图与 `bounds` 命中；降级必须显示原因，不伪装成真实预览，模型未收到图像块时不能声称看过截图。 |
| DEC-19 | 对比度/计算值读取采用**真实渲染颜色**，且不作为保存门槛 | `useEffectiveTokens` 的 1×1 canvas `oklab()` 处理；`CheckTab`/`Workbench` 注入探针 CSS 时排除原生文件避免样式泄漏；`main.js` 的 `writeThemeFromSpec` 移除审计拦截与 `forceAudit`；DEC-04 | 半透明/`color-mix()` 默认值也能计算；结果用于展示与提示（诊断面板明示「不阻断保存」），而不是阻断。 |
| DEC-20 | 面板与 Agent 共用一份引擎与 `studio.v2` 门面 | `main.js:91,1808`、`studio.mjs:92-104,144-317`、`tests/studio-entry.test.mjs`、`tests/studio-ai.test.mjs` | 工具直接调用 `studio.request`，与面板共享项目、素材、校验与冲突语义；工具错误转为 `{ ok:false, code, error, conflicts, revision }`；非法 action 由 schema 枚举与运行时双重拒绝；schema 由运行时 `extendTool` 只读扩展，不写回 manifest。 |
| DEC-21 | 工具按风险分级开放：只读低风险动作可在 Plan/Goal 使用；高风险写入/管理需用户明确意图，删除无确认通道则拒绝 | `studio.mjs:32-56` 的 `extendTool` 给带 action 的 low 风险工具（`inspect`、`preview`）设置 `planSafeActions`；`execute` 拒绝 Plan/Goal 非 low；`main.js:1329-1339` 的 `guarded` 拒绝计划模式非 `list`；`main.js:1797-1800` 的 `toolDelete` 固定返回 `CONFIRMATION_REQUIRED` | 低风险只读工具在计划模式可见；`edit/assets/manage` 及兼容 `write` 不在计划模式执行；模型传入 `confirmed`/`forceAudit` 等布尔不构成用户确认；删除只在面板由用户确认。 |
| DEC-22 | 设计上下文交接只写为**输入框建议**，不自动发送 | 宿主 `plugin-services.ts`（`view.designContext` 校验 `composer.suggest`、可见工作面板、≤200 字符无换行、30s TTL）；`studio.mjs` 的 `context` 动作（完整上下文 64 KiB、10 分钟、最多 16 份，短提示指向 `plugin_pi_theme_studio_theme_studio_inspect`）；store `attachContext`（失败时复制完整文本到剪贴板） | 短引用填入宿主 AI 输入框，用户确认后自行发送；没有会话/建议不可用时明确提示并降级到剪贴板，不替用户新建会话或发消息。 |
| DEC-23 | 插件不借用其他插件身份或通道 | `docs/v2/host-requirements.md:11`；`plugin-view-layout.ts` 只接受可见 `ui.view` 工作面板发送者 | `composer.insertText` 是 renderer action，`composer.addFileLines` 属文件管理器；主题工坊通过自身 `composer.suggest` 与可见工作面板视图授权走上下文交接。 |
| DEC-25 | 旧编辑器移除，旧宿主**显式降级**；v1 数据与兼容工具保留 | `StudioApp.tsx` 在 `v2Available === false` 显示「当前宿主不支持主题工坊 2.0 接口」说明页（列出 `studio.v2` 与宿主隔离预览要求、`v2Error`、重新检测）；`ClassicStudio.tsx` 与 `ReplicaShell.tsx` 已删除；`main.js` 旧通道、兼容工具与数据迁移保留 | 老宿主不再渲染旧编辑器，也不改动原有主题/图片；`v2Available === null` 显示加载/读取错误页；主题数据/旧图迁移继续按 6.4。 |
| DEC-26 | 进度只以 `docs/v2/TODO.md` 为准，且只由主协调者更新 | TODO 首段规则 | 子任务/实现者不自行勾选 TODO；证据以路径、命令或验收记录注明；回归时重新打开条目。本批文档未修改 TODO。 |
| DEC-27 | 文档必须与代码/现有记录核对，不臆造 | 本次 D01 指令 | 不把未实现功能写成已完成；未验证项标注待办；验收与遗留缺口见同级 [acceptance.md](acceptance.md) 与 [TODO.md](TODO.md)，`ai.md` 为同级文档。 |
| DEC-28 | 顶栏三按钮职责分离：**保存**写快照、**试用**走 15 秒保护、**保存并应用**先保存再试用 | `src/features/v2/V2Topbar.tsx:337-353`；`src/store/studio-store.ts:822-859`（`applyCurrent` 先 `saveV2`，失败取消；成功后 `trialTheme`）、`trialTheme`（取消/超时/确认分支）；`scripts/check-headless.mjs`、TODO H06 | 保存快照与会话试用不混为一个阻断门槛；仅试用确认才保留并改变 `applied`，保存失败不会写入活动主题；旧独立「应用」按钮移除。 |
| DEC-29 | 插件与宿主预览场景统一为 **11 个同名场景** | `src/lib/v2-types.ts:127-139`：chat/settings/menu/home/markdown/code/sidebar/tools/composer/workspace/dialog；宿主 `apps/desktop/src/theme-preview/catalog.ts`；`scripts/check-headless.mjs` 断言 `capabilities.scenes.length === 11` | 不再存在 `components`/`overlays` 与宿主不对齐的问题；新增场景须两端同步，未知场景宿主仍回退。 |

## C. 未决与待验证（不是既定决策）

| 项 | 现状 | 需要谁/何时收敛 |
| --- | --- | --- |
| Q1–Q59 原始问答逐条核对 | 原始文本不在仓库；本文件只覆盖可核实修订与工程决策 | 协调者对照会话记录核对；若与上述记录冲突，更新本文件 |
| 验证与批准 | [验收记录](acceptance.md) 区分测试桥、完整客户端与外部模型；[执行清单](TODO.md) 是唯一进度依据 | 用户验收后再准备两份 PR |
| 兼容性 | 面板和宿主上限统一为 2560×1600；兼容 write 为 high，delete 拒绝直接删除 | 新增动作时同时核对静态清单和运行时注册 |

## D. 修订约定

- 新决策先写入代码/测试或宿主规范，再在本表增加条目并给出路径；推翻旧条目时保留编号并注明「已被 DEC-xx 取代」，不要静默改写历史。
- 用户修订优先于本表 B 节工程决策；两者冲突时以用户修订为准，并在 B 节对应条目写明被取代。
- 不要在本文档中复制或改写 Q 编号原文；引用原始问答请以协调者持有的记录为准。
