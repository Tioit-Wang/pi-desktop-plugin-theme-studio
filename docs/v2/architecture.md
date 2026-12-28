# 主题工坊 2.0 架构

本文按代码现状记录 v2 的结构、契约、测试与缺口。宿主侧文件位于并行工作树 `host-theme-studio`（分支 `feat/theme-studio-host-api`），路径在文中以 `apps/...` 标注，其余路径均指本插件仓库。行号以当前工作树为准，只用于定位。

## 1. 系统边界与进程

```text
┌───────────────────────── PI-Desktop 宿主（Electron 主进程 / Rust host） ─────────────────────────┐
│  plugin-runtime.ts        插件加载、权限、主题注册表、preview/trial/asset 服务                  │
│  plugin-runtime-themes.ts preview / trial / upsert / remove 的权限与归属校验                     │
│  plugin-theme-preview.ts  隔离预览窗（无 preload、沙箱、capabilities/render/inspect/hitTest）    │
│  plugin-theme-trial.ts    15 秒试用窗口：确认才写入，取消/超时/释放恢复原主题                     │
│  plugin-view-layout.ts + work-panel-focus.ts  工作面板专注布局快照与恢复                         │
│  plugin-services.ts       view.setLayout / view.setPlacement / designContext（发送者/手势/权限）  │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
                 │ pi.* API、IPC、pluginBridge.invoke(通道)
┌────────────────┴──────────────────────── 插件包 pi.theme.studio ───────────────────────────────┐
│  main.js（插件进程，CJS）  onLoad / onUnload / onPanelInvoke                                    │
│    · 面板通道白名单 PANEL_HANDLERS（含 studio.v2 → studio.request）                            │
│    · v1 兼容：状态读写、旧 PNG 图片库、旧 ZIP 导入导出、运行时注册、10 个 Agent 工具              │
│  lib/theme-core.mjs（ESM） v1 主题模型与审计；lib/presets.mjs 内置预设                           │
│  lib/v2/  compiler.mjs  projects.mjs  revisions.mjs  assets.mjs  exchange.mjs                   │
│           exchange-zip.mjs  studio.mjs  tidal.mjs                                               │
│  src/（渲染层，React + Tailwind + shadcn 风格组件，Vite 打成单包 IIFE 到 renderer/）             │
│    · src/main.tsx → StudioApp → Workbench（v2）或旧宿主不支持页（无旧编辑器）           │
│    · src/features/v2/*（三栏、8 个右栏标签、11 场景、CodeMirror、Inspector）；ReplicaShell 已删 │
│    · src/lib/v2-types.ts / v2-bridge.ts / v2-utils.ts / v2-model.ts                              │
│    · src/store/studio-store.ts（唯一状态源）                                                     │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

约束与来源：

- 插件进程先 `require` 入口，`main.js` 保持 CJS；ESM 的 `lib/*.mjs` 动态 `import()`。面板经 `file://` 加载，产物必须经典脚本单包 IIFE（`vite.config.mts` 注释与 `docs/renderer-architecture.md`）。
- 插件包内不写文件；数据都在 `pi.plugin.getDataPath()` 下的数据目录或插件 settings（`studioState`）。
- 插件不申请网络、不申请 `fs.write`；`fs.read` 用于宿主原生「选目录」对话框，旧 ZIP 路径的读写用 `node:fs` 且只限用户刚选的目录。

## 2. 主题模型（ThemeV2）

顶层字段（`lib/v2/compiler.mjs`、`lib/v2/compiler.d.mts`、`src/lib/v2-types.ts`）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `[a-zA-Z][\w-]{0,63}` | 项目标识；存储时以 UTF-8 hex 作文件名避免 Windows 大小写/设备名冲突（`projects.mjs:43`） |
| `schemaVersion` | `2` | `migrateTheme` 只接受缺省、1、2；其它值直接报错 |
| `label` / `base` | string / `dark` \| `light` | 主题名与基底；`base` 决定编译根选择器 `:root[data-theme="dark"|"light"]` |
| `tokens` / `regions` / `sidebarImage` | v1 | 75 个 `--ds-*` token（只存覆盖项）、9 个表面区域、左栏底图；由 `theme-core.serialize` 输出，v2 原样携带 |
| `variables` | `Record<string,string>` | 自定义 CSS 变量，键必须 `--[\w-]+` |
| `shared` | `Record<string, Styles>` | 具名共享样式块 |
| `components` | `ComponentRule[]` | `{ id, states?, kind?, shared?, styles, important? }` |
| `files` | `Record<string,string>` | 原生 CSS 文件；`imported.css` 恒排最前，其余按对象键序 |

组件契约（`compiler.mjs:9-34`，24 项）：`sidebar.session`（`.thread-item`，selected/archived/pinned/running 等）、`sidebar.session.title`、`sidebar.nav`、`chat.tool` / `.header` / `.content` / `.status`、`chat.message.user` / `.assistant`、`composer` / `composer.input`、`home`、`markdown`、`code`、`button`、`menu` / `menu.item`、`overlay`、`settings` / `settings.toggle`、`notification`、`dialog`、`workspace` / `workspace.review`。工具相关 id 共享 `.tool-row` 归属：生命周期状态（open/status-* 等）加在父行，交互态（hover 等）加在子元素，见 `compiler.mjs:99-111`。

模型辅助：

- `migrateTheme(theme)`：补 `variables/shared/components/files`，置 `schemaVersion:2`，幂等。
- `detachShared(theme, index)`：把共享样式并入组件自身并解除关联。
- `variableGroups(theme)`：v1 token 沿用 `TOKEN_GROUPS` 分组；自定义变量按 `--` 后首段命名空间分组（如 `--ink-main` → `ink`）。
- `references(theme, key)`：递归扫描 `var(--key)` 在 `variables/shared/components/regions/files` 中的引用位置。

## 3. 编译（`lib/v2/compiler.mjs`）

`compile(theme, opts)` 输出 `{ css, diagnostics, sources }`：

1. 先追加 `files['imported.css']`（若有），使导入样式位于最前。
2. 追加 `serialize(base, theme, opts)` 的 v1 核心规则（tokens、regions、左栏底图；根选择器默认 `selectorFor(base)`，可用 `opts.rootSelector` 覆盖）。
3. 追加 `:root`（`opts.rootSelector` 或 `selectorFor(base)`）下的 `variables` 声明。
4. 逐条 `components` 编译为 `${root} ${selector}`：`scope()` 依据 catalog 生成选择器；`kind` 追加 `:is([data-theme-kind="…"],[data-tool-kind="…"],[data-kind="…"])`；共享样式先展开再由本地 `styles` 覆盖；`important` 中的属性若值没有 `!important` 则补上。
5. 逐份追加其余原生 `files`，原样不改写空白、不拆 `@` 规则、不注入预览根。

诊断（均为 `warning`，不抛错、不扩宽未知目标）：

| code | 触发 |
| --- | --- |
| `unknown-component` / `unknown-state` | id 不在 catalog / states 不在该 id 支持集 |
| `invalid-kind` | kind 不匹配 `^[\w.:-]+$` |
| `incompatible-states` | 同条规则里互斥状态（如 expanded+collapsed、多个非交互生命周期状态） |
| `missing-shared` | 引用了不存在的共享样式名 |
| `invalid-declaration` | 非 `--var` 或非 kebab 属性名；值非字符串或空；variables 来源只能用自定义属性 |
| `conflict` | 同一选择器（同状态组合展开后）重复声明同一属性，`previous` 指向先出现的来源 |

`sources` 记录每段 `{ type: file|core|variables|component, file/id/index/selector, start, end, startLine, endLine }`；`start/end` 是 UTF-16 偏移，行号从 1 起，供编辑器定位与差异使用。测试覆盖 CRLF、BOM、Unicode 与 `@keyframes`/`@layer`/未知 @ 规则原样往返（`tests/v2-core.mjs:78-96`）。

## 4. 项目、版本与并发（`projects.mjs`、`revisions.mjs`）

- **落盘**：`${dataDir}/projects-v2/<hex(id)>.json`。写入用同目录临时文件 `wx` + `rename`，失败不破坏旧项目（测试模拟 rename 失败）。每次操作重新读盘，不依赖进程缓存。
- **数据结构**：`{ id, entries[], savedRevision, appliedRevision, undo[], redo[] }`；`entries[i].draft` 为不可变快照，`view()` 返回 `{ id, revision, draft, saved, savedRevision, applied, appliedRevision, dirty, canUndo, canRedo }`。
- **指针语义**：`patch`/`restore`/`undo`/`redo` 追加新 revision；`save` 只移动 `savedRevision`；`markApplied` 只移动 `appliedRevision`。相同草稿不追加（undo/redo 除外）。连续同一 actor、同一 `group`、同属 `patch` 且距上次 <1000ms 的修改合并为一条撤销记录（滑块/连续输入）。
- **补丁与合并**：`mergePatch(base, changes)` 是 JSON Merge Patch（对象递归合并，`null` 删除字段，数组/标量整体替换）。`patch(id, baseRevision, changes)` 先把补丁应用到 `base`，再用 `reconcile(base, current, proposed)` 与当前头部做三方合并：
  - 仅在一边变化 → 取该边；
  - 两边改了不同字段 → 合并；
  - 两边改同一叶子 → `CONFLICT`，错误带 `paths` 与 `revision`；
  - `components` 按规则身份 `(id, kind, 排序后的 states 集合)` 合并，同身份可重复规则保持为一个不可分割单元；两边同时重排选择器顺序也报冲突，不猜层叠顺序。
- **其他操作**：`restore(id, revision, paths?)` 支持整份或按对象路径选择性恢复（`selectPaths` 只允许指向对象字段的路径数组）；`history` 返回按 revision 倒序的条目并标注 saved/applied；`diff(from, to)` 输出 `{ path, before, after }`；`fork(id, newId)` 生成独立项目（`exclusive` 冲突抛错）。
- **只读保护**：`studio.request` 对 `draft.builtin` 拒绝 `patch/merge/undo/redo/restore`；`patch` 明确禁止修改 `builtin` 标记。fork 出来的副本 `builtin:false`。

## 5. 素材（`lib/v2/assets.mjs`）

- **存储**：`${dataDir}/assets-v2/<sha256>.<ext>` 与同名 `.json` 元数据。内容寻址、只增不改；文件名只由校验后的 64 位 hex 与扩展名派生，拒绝路径输入。
- **限制**：单素材 ≤ 4 MiB（`MAX_ASSET`）；支持 `png/jpg/jpeg/webp/avif/svg/woff2`（编辑器另收 `gif`，但导出静态插件时拒绝 GIF 并提示用动画 WebP，见 `exchange.mjs:86`）。扩展名与文件头同时校验（PNG 8 字节魔数、JPEG `ffd8ff`、WebP `RIFF…WEBP`、AVIF `ftypavif/avis`、WOFF2 `wOF2`、GIF `GIF89a` 等）。
- **SVG 安全**：必须是 `<svg…>` 文档，拒绝 `<!DOCTYPE`/处理指令（xml 声明除外）、`script/style/foreignObject/iframe/object/embed/set/animate*`、`on*=` 事件属性、外部 `href/src` 与 `url()`、`@import`、实体与转义；测试覆盖主动内容拒绝（`tests/v2-exchange.test.mjs:36-46`）。
- **授权**：`license` 自由文本 ≤64 KiB；同内容再次导入若授权不同且旧记录已有授权 → 「授权冲突」；旧记录无授权时仅补写授权并把 `name` 保持旧值。
- **完整性**：`load(id)` 重算大小、魔数与 sha256，不一致报错；`listAssets()` 对缺失或损坏条目返回 `{ id, missing:true, error }`；`resolveAsset(id)` 返回绝对路径供运行时主题 CSS 引用。
- **与编辑器/宿主的预算**：项目源码（`files` 内）用 `theme-asset://<sha256>` 离线引用；非便携编译把引用替换为素材库绝对路径（宿主运行时主题按插件数据目录解析）；便携导出把字节打进包内。

## 6. 导出、导入与迁移

### 6.1 导出（`exchange.mjs:75-124`）

| 格式 | 产物 | 规则 |
| --- | --- | --- |
| `project` | `<id>.zip` | `theme.json`（完整 ThemeV2）、`theme.css`、可选 `preview.png`、`assets/<hash>.<ext>`、`manifest.json`（`format:"pi.theme.studio/project"`, `schemaVersion:2`, `assets` 元数据、逐文件 sha256）。素材总计 ≤ 16 MiB。 |
| `plugin` | `local.theme.<id>-1.0.0.piplug` | STORE ZIP；`manifest.json` 权限仅 `ui.theme`，`contributes.themes[0]` 含 `id/label/base/path/assets[]`；`theme.css` 中素材改为相对 `assets/…` 并受宿主 256 KiB CSS 上限与 4 MiB 素材上限约束；`main.js` 为固定空实现；含 `LICENSE`（若主题有授权）与 `asset-licenses.json`。 |
| `css` | `<id>.css` | `theme-asset://` 与可内联的 `data:` 素材全部内联为 base64 `data:` URL；附 `/*! … */` 授权注释；总大小 ≤ 16 MiB。 |

`urls()` 只改写真实 `url()` 构造，不碰注释、字符串与 `@import`；遇到外部/转义引用、`file:`、`http(s)`、非离线 `data:` 直接报错。导出前 `studio.build(theme, images, portable=true)` 会把相对/本地图片导入素材库并改写引用，丢图即失败。写入目标目录用 `flag:'wx'` 不覆盖已有文件。

### 6.2 ZIP 实现（`exchange-zip.mjs`）

- 自实现 STORE 写入与 STORE/DEFLATE 读取，不依赖第三方库，不向磁盘解压。
- 上限：32 MiB 包、512 条目；校验中央目录与本地头一致性、偏移边界、重叠、CRC32、解压长度、UTF-8 与名称冲突（NFC 小写化）、非法字符/Windows 设备名/`..`/绝对路径。
- 导入第三方静态插件的 `main.js` 从不执行；只读取清单、CSS、素材与授权文件。

### 6.3 导入（`exchange.mjs:126-199`）

`importPackage({ name, bytes })` 支持：

- 项目包：校验 `manifest.format` 与 `schemaVersion:2`、哈希完整性、`manifest.assets` 与 `theme-asset://` 引用一一对应；素材进入本机素材库，`theme.json` 保持离线引用原样。
- 静态主题插件（`.piplug`/`.zip` 且 `manifest.contributes.themes` 长度必须为 1）：读取 `entry.path` 的 CSS（校验 `.css`）、`entry.assets[]` 路径映射为包内资源引用并导入素材库；`assets` 缺失即失败；保留 `license` 与可选的 `originalCss`。
- 旧版 `theme-export` ZIP（v1）；把 `sidebarImage.image` 与 `regions[].image.image` 指向 `images/<file>.png` 的字节导入素材库并改写引用。
- 裸 `.css`：直接作为 `files['imported.css']`，离线限制同 `urls()`。

导入的项目由 `studio.create()` 分配新 id（冲突自动派生成新 id，不覆盖已有项目）；`studio.request` 的 `import` action 走这条路径。

### 6.4 迁移

- **v1 主题 → v2**：`migrateTheme` 只补字段，不改变 v1 语义；测试断言 5 套内置预设与旧样本迁移前后 `compile` 输出与 `serialize` 字节兼容（`tests/v2-core.mjs:22-36`）。
- **启动载入**：`studio.load({ themes, images, studioApplied, ... })` 把 settings 中的旧主题逐个 `seed` 到 `projects-v2`（已存在则保持），再 seed 内置参考主题 `tidal`；若 `studioApplied` 指向已应用 revision，则重编译并 `pi.themes.upsert` 回运行时注册表。`main.js` 每次 `onLoad` 仍按旧逻辑重建所有运行时注册，确保「主题存在 = 插件启用」。
- **旧保存路径**：`saveTheme` 仍先写 settings，同时把主题 `seed`/`patch`/`save` 进 v2 项目（`main.js:486-493`）；`readLibrary().themes` 优先返回 v2 项目的 `draft`（`main.js:128`）。
- **v1 图片库**：`state.images` + `${dataDir}/images/*.png` 保留给旧面板和旧主题；v2 素材库独立在 `assets-v2`，便携导出时把旧图片字节转入素材库。
- **验证范围**：以隔离数据核对旧项目、预设图片与 ZIP；没有访问真实用户资料。旧图片按导出需要惰性搬入 `assets-v2`。

### 6.5 工作室门面（`lib/v2/studio.mjs`）

`createStudio({ pi, dataDir, readState, persist, pickDirectory, imagePath, deriveThemeId })` 返回 `{ request, load, toolDescriptors, build, db, exists }`；面板通道 `studio.v2` 与所有 v2 工具都调用 `request(payload, actor, ctx)`（`actor` 为 `user` 或 `AI`，`ctx` 可带 `signal`/`sessionId`/`mode`）。`build(theme, images, portable)` 做一次编译：`portable=true` 时把本地图片导入素材库并改写 `theme-asset://`；非便携时把 `theme-asset://` 换成素材库绝对路径；`load(state)` 迁移旧主题、seed `tidal` 并在有 `studioApplied` 时重注册对应 revision 的临时主题。

动作分组（`studio.mjs:144-317`）：

| 类别 | action | 说明 |
| --- | --- | --- |
| 项目与版本 | `list/read/create/fork/history/diff/patch/restore/undo/redo/save/merge` | `patch` 走 `db.patch` 三方合并；内置预设的 `patch/optimize/merge/undo/redo/restore/begin/rollback` 被拒绝；`merge` 复制来源组件规则及共享样式并拒绝冲突 |
| 事务 | `begin/status/stop/commit/rollback` | 绑定 owner（AI 按 `sessionId` 区分）与项目，最多 64 条；`transactionId` 与 `patch/optimize/merge/status/stop/commit/rollback` 一起校验；`rollback` 恢复到 `startRevision` |
| 分析 | `validate/analyze/capabilities/components/references/context/compare` | 只读；`analyze` 返回宿主 validate、引擎诊断、对比度、字节数与来源；`compare` 对 1–8 个候选给出差异与对比度 |
| 预览/检查 | `preview/inspect/interact/hitTest` | 用当前草稿编译 CSS 调宿主隔离预览；面板得到原始结果，AI 的 `preview` 经 `screenshot()` 转为文本+图像内容块，失败时返回 `PREVIEW_UNAVAILABLE` 降级 |
| 素材与交换 | `assets/importAsset/import/export` | `export` 选择目录后写文件（`wx` 不覆盖），`import` 复用 `exchange.importPackage` 并用 `create()` 分配不冲突 id |
| 应用 | `trial` | 单飞（`trying`）；先宿主 `preview validate`（须 `ok === true`）、校验项目 head，再以 `studio_<hash>` 临时 id `upsert` 并 `pi.themes.trial(local)`；确认后 `markApplied` 并持久化 `studioApplied`，否则清理临时注册 |
| 工具 schema | `toolDescriptors(manifest)` | 只取六个 v2 工具，`extendTool` 运行时补动作/字段/描述与低风险 `planSafeActions`；执行前校验 action 枚举、Plan/Goal 限制、取消信号 |

并发与取消守卫：AI 调用或显式传 `baseRevision` 的写动作必须与项目 head 一致，否则 `CONFLICT`；`checkSignal` 在编译/预览/校验前后和工具执行入口检查 `ctx.signal`；`trial` 在确认前重复校验 head，防止校验期间项目被改写。`context` 完整文本保存 10 分钟、最多 16 份，AI 取用时按 id 返回，过期报「设计选区已过期」。`create()` 对重名 id 通过 `deriveThemeId` 派生新 id，不覆盖已有项目。`load()` 与 `saveTheme()` 的旧数据同步见 6.4。

## 7. 宿主契约（`host-theme-studio` 工作树）

宿主侧改动目前是工作树中的未提交实现；契约与核对见 [host-requirements.md](host-requirements.md) 与宿主 `docs/spec/07-plugins/03-plugin-api.md`、`02-plugin-manifest-schema.md`。摘要：

- **视图声明**：`contributes.views[]` 可加 `layout:"focus"` 与 `sidebarEntry:true`；仅 `placement` 为工作面板（非 `sidebar`）时合法，SDK `validateContributions` 校验类型与组合。`layout:"focus"` 的视图在进入时收起侧栏、把工作面板最大化；`sidebarEntry` 在本地会话侧栏提供快捷入口，打开同一个面板标签而非中心页（宿主 `plugin-ui-ipc.ts`、`SidebarPluginEntries.tsx`）。
- **布局快照与恢复**：`work-panel-focus.ts` 的 `focusTransition` / `restorePanelAfterFocus` 记录并恢复会话、面板开关/宽度、侧栏折叠与自动折叠状态、原标签与前一个布局；重复进入或并排（`split`）时保留首次快照；切会话/切标签/关面板/卸载视图只做各自该做的恢复。`plugin-view-layout.ts` 校验请求来自当前可见、已授权 `ui.view`、且声明了 `layout:"focus"` 的所属面板视图，再向渲染层发 `pluginViewLayout` IPC。布局切换用 `view.setLayout`（`focus|split|exit|edit|trial`）触发；入口按钮/命令经 `pi.ui.revealView({ viewId })`。
- **窗口分离（placement）**：移出 / 停靠不走 `view.setLayout`，面板在可信点击处理栈内同步调用 `window.pluginBridge.invoke("view.setPlacement", { placement: "detached" | "docked" })`；宿主校验 `ui.panel`/`ui.view`、用户手势与发送者，再移出或停靠并回发 `view:placement`（`{ placement }`）。面板用 `bridge.on("view:placement")` 更新表面状态。`ui.panel` 与 `contributes.views[].entry` 共用 `renderer/index.html`：独立冷启动时 preload 写入的 `data-pi-plugin-panel-shape="panel"` 直接识别为 detached，可再次停靠回工作面板。
- **`pi.themes.preview(input)`**：需 `ui.theme`；支持 `capabilities/components/render/validate/inspect/interact/hitTest/dispose`。插件进程经 `runtimeThemes.preview` 先 `sanitizeThemeCss`（256 KiB 上限；只放行本插件数据目录内的绝对素材路径并映射成宿主素材 URL），再交给主进程 `previewTheme`：隐藏、无 preload、`sandbox` 的独立 BrowserWindow 加载渲染层 `?themePreview=1`，串行排队（每 owner 最多 4 个挂起任务，单任务 15s 看门狗，空闲 30s 释放，窗口总数上限 4）。渲染层是合成场景与模拟数据，不读用户页面。
- **`pi.themes.trial(localId)`**：只接受本插件已注册 id；宿主 `createThemeTrial` 显示 15 秒倒计时保护窗（隔离窗口）。确认在期限内才 `settings.set` 写入并保持；取消、关闭、超时、窗口加载失败、写入失败或服务释放均恢复尝试前主题；同一宿主同时只允许一个试用，过期回答不影响后续试用。面板侧 `studio.mjs` 的 `trial`：先 `preview({action:'validate', css})` 并要求通过，再检查项目 head、以派生临时 id `studio_<hash>` `upsert`，调用 `pi.themes.trial(localId)`；确认后 `markApplied` 并写 `studioState.studioApplied`；未确认/异常则在 `finally` 清理临时注册（除非已有更新试用接管）。
- **上下文建议**：面板通道 `view.designContext` 需 `composer.suggest` 权限、发送者必须是可见工作面板视图、文本 1–200 字符且无换行；主进程经 `composerSuggestion.offer` 提供 30 秒有效期的输入框建议（不会自动发送）。`view.setLayout`/`view.setPlacement`/`view.designContext` 都拒绝不可见/过期/未授权发送者（`view.setPlacement` 另要求可信点击手势，`plugin-view-layout.ts` / `plugin-panel-host.ts` / `plugin-services.ts`）。插件不借用 `composer.insertText` 或文件管理器的 `composer.addFileLines`。
- **运行时主题注册**：`runtimeThemes` 的 `upsert/remove` 校验归属与 `sanitizeThemeCss`；改写正在应用的同名主题立即生效。`plugin-theme-services.ts` 在 `setThemePreference`、试用提交、主题变更广播、`releaseThemePreview` 时协调外观与预览释放。

宿主测试（TODO 已记录结果，未在本批重跑）：`work-panel-focus.test.mjs` 4 项、`plugin-theme-trial.test.mjs` 6 项、`plugin-runtime-themes.test.mjs`、`plugin-page-routing.test.mjs`，真实 Rust host 安装与独立包视觉对照（TODO P08），以及隔离 Electron 无面板工具、真实 15 秒试用与安装视觉结果（TODO H04/H06/H07/A02/P08）；详见 TODO 与同级 [acceptance.md](acceptance.md)。D04 完整逐项记录仍为 TODO 空框。

## 8. 面板、状态与工作台交互

### 8.1 状态源与同步（`src/store/studio-store.ts`）

- Zustand 单 store：v1 库/图片/面板状态 + v2 `draft/saved/revision/dirty/conflict/remoteUpdate/selection/primary/selectedStates/mode/scene/sceneWidth/sceneHeight/preview/inspect/history/editor/candidates/transactions/session/assets`。
- `load()`：先读 `studio.library`，再尝试 `studio.v2 read`；成功 `v2Available:true`（进入 `Workbench`），失败置 `v2Available:false` 并记录 `v2Error`（`StudioApp` 显示旧宿主不支持页，不再回退旧编辑器）。
- 草稿编辑走 `applyDraft`（本地更新、压入 undo/redo 栈、开关 dirty、排 600ms 同步与预览/检查刷新）。`mutate`/`commit` 在 `draft.builtin` 时拒绝编辑并提示复制。
- `flushPatch()`：按 `serverBase` 与当前草稿计算 merge patch，带 `baseRevision` 调 `studio.v2 patch`；若发送后本地继续修改，把增量应用回响应草稿并再次同步；遇到 `CONFLICT` 时拉取远端快照存入 `remoteUpdate`，由用户选择「重新同步（丢弃或重放本地）」处理。串行化在途请求，避免并发静默覆盖。
- `saveV2()` 调 `studio.v2 save`（只移动 saved 指针），`restoreV2()` 调 restore，`refreshHistory()` 拉 history；`applySectionsFromHistory` 用 `restoreSections` 计算选择性恢复并作为 patch 提交。`refreshV2`/`syncRemoteUpdate` 处理远端更新。
- 风格剪贴板：`copyStyles()`/`pasteStyles()` 复制组件全部状态的规则并合并粘贴，不依赖系统剪贴板。

### 8.2 v2 工作台组件（`src/features/v2/`）

`src/main.tsx` 先导入 `demo-bridge`（无宿主时安装内存演示桥）再渲染 `StudioApp`；`StudioApp` 在 `v2Available === null` 时显示读取/错误页，为 `true` 时渲染 `Workbench`，为 `false` 时显示旧宿主不支持页（见 8.3）。`Workbench.tsx` 组装：

- 顶栏 `V2Topbar` + 左栏 `LeftColumn` + 左右 `Resizer`（左 196–380，右 300–600，双击回默认）+ 中栏 `CanvasStage` + 右栏 `Inspector` + 底部状态栏（冲突/状态文字、同步指示、`rN` 修订号、快捷键提示）；`Toaster` 与探针 `<style>`。
- 顶部状态横幅：演示模式提示；`conflict` 时提供「放弃本地并同步」「重试应用本地修改」；有 `remoteUpdate` 且本地无冲突时提供「合并本地修改」「采用外部版本」；`session.stopped` 时提供「恢复同步」「整体回退」。
- 轮询/聚焦同步：可见时每 5 秒、窗口聚焦与 `visibilitychange` 调 `refreshV2`；有本地未提交修改时只提示不静默覆盖。
- 全局快捷键（`INPUT/TEXTAREA/SELECT/contentEditable` 与 `.cm-editor` 内不抢键）：Ctrl/⌘+S `saveV2`；Ctrl/⌘+R 聚焦主题名；Ctrl/⌘+Z、Ctrl/⌘+Shift+Z 或 Ctrl/⌘+Y 撤销/重做；无文本选区且已选组件时 Ctrl/⌘+C 复制样式，有样式剪贴板时 Ctrl/⌘+V 粘贴；Esc 清除选择。

组件职责：

- `LeftColumn.tsx`：主题库（搜索、我的主题/内置预设分组、右键菜单：应用/试用 15 秒/复制/重命名/删除、底部新建/复制）；组件树按侧栏/对话/输入栏/其他分组、搜索、单选定位、Ctrl/⌘/Shift 多选、共享/规则数标记；「旧版区域（v1 表面）」可折叠列出 `core.REGIONS`，点选切到旧区域面板。
- `CanvasStage.tsx`：设计/交互模式切换；场景下拉（`SCENES` 11 项，与宿主一致）与尺寸预设/自定义；缩放（fit、步进、Ctrl/⌘+滚轮，`WHEEL_STEPS` 0.25–2）；真实预览 `img` + 绝对定位命中层：悬停/点击命中最内层，Alt 选父级，Ctrl/⌘/Shift 多选，点击空白清除，交互模式点选并切换 hover 状态；选中/悬停显示边界标签与状态；宿主预览不可用时显示降级警告条与画布说明卡、提供重试，不再渲染 `ReplicaShell`；底栏提示交互与预览状态。
- `PropertiesTab.tsx`：未选时快捷组件；多选批量设置默认状态属性；单选组件时状态 chips、规则列表、kind/shared 关联与解除、重置、属性分组（布局、间距、字体、填充与描边、阴影、图标、动画 7 组共 50 余属性）、`important`、自定义属性、实际计算值/命中规则检查（`studio.v2 inspect`）。
- `VariablesTab.tsx`：自定义变量增删改、引用查询（`references`、`variableUsages`）、改名同步所有 `var(--x)`、旧版 `TokenPanel` 入口。
- `SharedTab.tsx`：共享样式增删改、改名、引用它的组件列表。
- `CodeTab.tsx` + `CodeEditor.tsx`：多文件 CSS 管理（新增/重命名/删除/切换）、CodeMirror 6 编辑器（CSS 语言补全、lint gutter、本地括号/未定义变量诊断、颜色块、搜索、选区/光标上报）、格式化（`formatCss`）、来源定位（`locateComponentSource`）与 `CodeDiff`（`MergeView` 只读对比）。
- `V2Topbar.tsx`：主题名改名、基底徽标、覆盖/规则/变量统计、最低对比度、使用中/同步状态、撤销/重做、AI 协作入口、工作面板布局菜单（focus/split/exit）、导出菜单（静态插件/CSS/项目包/旧 ZIP/预览图/复制 CSS/导入旧包/导入文件/试用 15 秒）、左右栏开关，以及 **保存**（`saveV2()` 写入草稿快照）、**试用**（`trialTheme()` 对当前草稿发起宿主 15 秒保护试用，不改动已保存快照）、**保存并应用**（`applyCurrent()`：先保存快照，失败则取消并不写活动主题；成功后走宿主保护试用，确认才设为应用）。旧的独立「应用」按钮已移除。
- `Inspector.tsx` + 8 个右栏标签：`props`、`vars`、`shared`、`code`、`history`（版本列表、差异摘要、按区块选择性恢复/整份恢复）、`check`（引擎诊断 + 本地 CSS 检查 + 宿主诊断 + 对比度表，明示「不阻断保存」）、`assets`（主题统计、v2 素材库列表/导入/刷新、旧图片面板）、`collab`（协作模式与指令、上下文附加、候选保存/重命名/预览/采用、事务与运行反馈、会话基线/停止/回退）。标签标题用 `TAB_TITLE`/`TAB_META`。

### 8.3 旧宿主与旧编辑器移除

`ClassicStudio.tsx` 与 `ReplicaShell.tsx` 已删除，`src/main.tsx` 只引入 `styles.css`、`host-tokens.css`、`v2.css` 并挂载 `StudioApp`。`StudioApp` 在 `v2Available === null` 时显示读取/错误页（可重新加载），为 `true` 时渲染 `Workbench`，为 `false` 时只显示「当前宿主不支持主题工坊 2.0 接口」说明页：列出 `studio.v2` 能力与宿主隔离预览要求、提示更新 PI-Desktop 与插件后重新打开、展示 `v2Error` 并提供「重新检测」按钮；不再渲染旧编辑器，也不改动插件设置与数据目录里原有主题/图片。store 仍保留非 v2 兼容分支，但该分支在界面上不再有入口。

## 9. 预览

当前只有**宿主隔离合成预览**一条图像路径（旧静态复刻已删除）：

1. **宿主隔离真实预览**：`studio.request` 对 `preview/inspect/interact/hitTest` 用当前草稿编译 CSS（非便携构建，素材解析成插件数据目录绝对路径），转给 `pi.themes.preview`。宿主 `previewTheme` 在隔离窗内用真实渲染组件与固定样例数据渲染场景，返回截图 data URL、组件 `bounds`（`{id,x,y,width,height}`，视口 CSS 像素）与组件目录。能力查询（`capabilities`）返回版本、最大 CSS/素材字节与宿主场景列表（11 项）；`render`/`interact` 附带截图。视口尺寸宿主钳制宽 240–2560、高 240–1600，最多 4 个并发排队任务。
2. **宿主不支持预览时的降级**：`CanvasStage` 不渲染静态复刻或假图像。`preview.status === "fallback"` 或无图像且有错误时显示警告条「当前宿主不支持隔离预览，画布已降级」与错误原因、重试按钮；画布内显示说明卡片（当前宿主不支持隔离预览 / H04、H05 未就绪）并保留「重试预览」。组件树、属性/变量/代码/历史仍可编辑，宿主恢复后重新渲染即可恢复；底栏标记「预览降级（无图像）」。宿主若连 `studio.v2` 通道也没有，由 `StudioApp` 显示旧宿主不支持页（见 8.3）。

注意点：

- 插件 `SCENES` 与宿主预览均为 11 个同名场景：`chat/settings/menu/home/markdown/code/sidebar/tools/composer/workspace/dialog`（`src/lib/v2-types.ts:127-139`）；宿主仍对未知场景回退到组件样例或 chat。
- 预览截图上的交互由插件命中层解释 `bounds`，不是宿主页面的真实事件注入；`interact` 仅是状态/展开切换的合成渲染。
- 对比度与计算值：`studio.v2 validate/analyze` 调宿主 `preview validate`（只做 CSS 校验）并返回 `core.auditDesign` 的对比度结果；保存不因对比度阻断（见第 12 节）。工作台注入文档的探针 CSS 用 `compileTheme` 且故意传 `files:{}`（避免原生 `.sidebar`/`button` 规则泄漏到工坊 UI），`useEffectiveTokens` 在无 DOM 复刻体时临时挂隐藏 `.pv-root` 读取真实颜色；`CheckTab` 另行完整编译（含原生文件）汇总诊断。

## 10. AI 协作

- **工具面**：`manifest.json:83-357` 声明 10 个工具 = 6 个 v2（`theme_studio_inspect` low、`theme_studio_edit` medium、`theme_studio_assets` medium、`theme_studio_preview` low、`theme_studio_validate` low、`theme_studio_manage` high）+ 4 个 v1 兼容（`list/import_image/write/delete`，其中 `write` 升为 high、`delete` 固定返回 `CONFIRMATION_REQUIRED`）。`main.js:1808` 的 `registerAgentTools()` 把 `studio.toolDescriptors(manifest)` 接在前面；工具名/描述与 manifest 必须一致，但 schema 由 `studio.mjs:32-56` 的 `extendTool()` 在运行时只读克隆后扩展（静态 manifest 不写回）：`inspect` 加 `compare/status/analyze` 与 `ids/transactionId`，`edit` 加 `begin/commit/stop/rollback/optimize` 与 `sourceRevision/transactionId`，`manage` 加 `baseRevision`，`preview` 补视觉降级说明；`risk === "low"` 且有 `action` 枚举的工具获得 `planSafeActions`（即 `inspect`、`preview`；`validate` 无 action 字段不设）。工具执行拒绝 Plan/Goal 模式的非 low 工具、校验 action 枚举、检查 `ctx.signal`；错误统一为 `{ ok:false, code, error, conflicts, revision }`。
- **动作语义**：`inspect` 读项目/组件契约/能力/历史/差异/引用/上下文，并提供只读 `analyze`（编译+宿主 validate+对比度，不写入）、`compare`（1–8 个候选的差异与对比度）与事务 `status`；`edit` 执行 `create/patch/fork/undo/redo/restore/merge` 以及 `begin/commit/stop/rollback/optimize`：`merge` 传来源 `newId/sourceRevision/components`，复制所选组件规则及共享样式、同名共享冲突报 `CONFLICT`、变量与文件不自动移植；`optimize` 在写入前对 before/after 做宿主校验，after 不通过则不写；`begin` 起事务后分步 `patch`，事务绑定 owner（AI 以 `sessionId` 区分）与项目，最多 64 条，`rollback` 恢复到 `startRevision`。`assets` 列素材或从 base64+文件名导入返回 `theme-asset://`；`preview` 无面板渲染；`validate` 只读分析；`manage` 保存快照（AI 必须带 `baseRevision`）、导入/导出、发起 15 秒试用（AI 必须带 `baseRevision`，调用方传 `confirmed` 无效，并发试用由 `trying` 拒绝）。兼容工具 `write` 改走项目库，已有项目必须带 `baseRevision`，`apply:true` 也只发起试用；`delete` 不做删除。工具与面板共用同一份 `lib/v2/studio.mjs` 与引擎。
- **截图与视觉降级**：`preview/preview` 对 AI 返回 `screenshot()` 结果：先校验 `image` 是 `data:image/(png|jpeg|webp);base64`，返回 `{ visual:true, content:[{type:"text", text: meta JSON + 提示}, {type:"image", mimeType, data}] }`（不把 base64 重复塞进文本）；面板调用保持原始宿主返回（含 `image`）。宿主缺能力、截图为空/格式异常、渲染失败或取消时，AI 得到 `visual:false, code:"PREVIEW_UNAVAILABLE", fallback` 提示改用 `inspect`/`validate` 静态分析，不伪造视觉结论。`capabilities` 对 AI 同样走该降级。
- **设计上下文交接**：面板 `attachContext`（`studio-store.ts:2396`）先 `studio.v2 context` 存储完整文本（≤64 KiB、TTL 10 分钟、最多 16 份），得到不超过 200 字符的短引用（提示词指向 `plugin_pi_theme_studio_theme_studio_inspect(action="context", id=…)`）；把界面切到并排（`view.setLayout split`，失败不阻塞），再经 `view.designContext` 交给宿主输入框建议（30 秒有效）。短引用失败或宿主不可用时把完整上下文复制到剪贴板并明确提示。不替用户发送消息。
- **参考图与生成**：参考图理解、主题创意生成全部归宿主 AI；插件的 `assets` 工具只做离线素材（含 base64 文件）存取与校验，`preview` 只回传模拟场景截图供分析。`manifest.json` 工具描述写明「参考图请由 AI 分析」。工具使用与验收细节见同级 [ai.md](ai.md) 与 [acceptance.md](acceptance.md)。
- **面板协作（A02–A04，TODO 已记录通过）**：store 实现 `collabMode: analyze|optimize`、`addCandidate/applyCandidate/renderCandidatePreview`（最多 4 个候选，内存中，不持久化）、事务记录 `transactions`（上限 80）、会话基线 `startSession/stopSession/resumeSession/rollbackSession`（停止自动同步、整体回退到基线）以及 `buildContextText` 构造上下文；`CollabTab.tsx` 提供模式/指令、上下文附加、候选对比、事务列表与会话控制。无面板工具创建/截图/修改/保存、上下文附加与并排、候选对比与回退均有 `scripts/check-headless.mjs`、`scripts/headless-electron.cjs`、`tests/studio-ai.test.mjs` 与 TODO A02–A04 记录；细节见同级 [acceptance.md](acceptance.md) 与 [ai.md](ai.md)。

## 11. 校验与测试

插件仓库：

```bash
node --test tests/v2-core.mjs tests/v2-exchange.test.mjs tests/studio-entry.test.mjs tests/studio-ai.test.mjs
npm run typecheck
npm run build
npm run audit:presets
node scripts/check-standalone.mjs ../host-theme-studio --visual
node scripts/check-headless.mjs ../host-theme-studio
```

- `tests/v2-core.mjs`（10 个测试）：迁移字节兼容与幂等、共享继承/覆盖/重置/解除、工具生命周期与子元素状态、未知目标不扩宽与冲突诊断、原生文件原样与行偏移、项目读写/保存/应用隔离、三方合并与冲突、组件并行编辑、撤销重做差异选择性恢复与分支隔离、原子失败回滚。
- `tests/v2-exchange.test.mjs`（6 个测试）：素材去重/授权/缺失/篡改、SVG/WOFF2/WebP/大小边界、项目包源码保真与哈希校验、静态插件与 CSS 往返、旧 ZIP 图片重映射与 DEFLATE、路径/冲突/CRC/离线引用拒绝。
- `tests/studio-entry.test.mjs`（1 个综合测试）：面板与 Agent 共享 revision、10 个工具注册/卸载、上下文短引用与过期 id、内置只读与冲突、校验与宿主拒绝、AI 截图内容块与面板原始图、AI 忽略调用者 `confirmed`、试用确认/取消与清理、兼容写法的 `baseRevision` 与删除拒绝、导出导入副本、重启快照恢复。
- `tests/studio-ai.test.mjs`（4 个测试）：运行时 schema 扩展与无面板 create→截图→inspect→patch→save、视觉/宿主不可用降级（`visual:false` / `PREVIEW_UNAVAILABLE` / 宿主校验失败）、候选 `compare` 与跨来源 `merge` 的共享样式依赖及过期 head 冲突、只读 `analyze`、会话归属事务、`begin/status/patch/optimize/stop/rollback` 及取消信号阻止写入。

本次核对时的实际结果：

- `node --test tests/v2-core.mjs tests/v2-exchange.test.mjs tests/studio-entry.test.mjs tests/studio-ai.test.mjs`：**21 passed / 0 failed**（10 + 6 + 1 + 4）。
- `npm run typecheck`：**通过**（`tsc --noEmit` 无输出）。
- 更完整的测试入口、性能观测值及边界见 [验收记录](acceptance.md)。`STUDIO_CHECK_EDITOR=1` 额外运行构建后工作台，验证按版本加载快照、选择性恢复和 CodeMirror。

## 12. 路线与已知缺口

开发验证与人工关卡只在 [TODO.md](TODO.md) 记录。先验收配套测试客户端，用户确认后再分别准备宿主与插件 PR；宿主接口应先落地。插件面向整套桌面 CSS，语义清单和 11 个模拟场景不是所有运行态的穷举，新增宿主组件时需同步选择器、场景与测试。

`history(id)` 仅返回摘要；展开版本时读取 `history(id, revision)`，避免一次传输所有 CSS。恢复写入新草稿，保存与激活仍是独立操作。尺寸上限为 2560×1600。隔离测试没有调用外部模型，也没有迁移用户正在使用的客户端。
