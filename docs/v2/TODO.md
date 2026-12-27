# Theme Studio 2.0 执行清单

这是两仓共用的进度依据。每次继续前读本文件；依赖满足的任务并行做，不按阶段等批准。逐项复核后立即把 `[ ]` 改为 `[x]`，在该行注明证据（路径、命令或验收记录）；失败或未测保留空框并记录原因。若回归，重新打开受影响项。只有主协调者更新本文件。交付前查找所有空框，逐一说明。用户验收和 PR 是外部关卡，不计入开发完成项。

## 工作环境与契约

- [x] W01 插件独立分支 `feat/theme-studio-v2`，基线 `0757d5d`；宿主独立工作树 `host-theme-studio` 分支 `feat/theme-studio-host-api`，从 `origin/main` 的 `daeb6ddb2` 建立。原工作树改动留在原处，两个 Git 创建命令成功。
- [x] W02 已核对宿主 SDK、CSS、资源、布局、上下文与试用，见 [接口核对单](host-requirements.md)；实测 Rust `plugins.loadDev` 隔离登记成功，完整运行测试另见 D04。
- [x] W03 `scripts/dev-theme-studio.mjs` 在 `.pi-desktop-test/theme-studio` 生成隔离快照；Electron 43.6 实跑选择示例会话 → 侧栏打开 → 读取 6 个项目和 11 场景 → 截图及检查。扫描正式打包输入 `out/`、`resources/plugins/` 无工坊 ID 或测试路径。

## 宿主（与插件并行）

- [x] H01 `work-panel-focus.test.mjs` 四项通过：重复打开、并排/退出、切换、卸载、宽度和可见实例授权；实际窗口联调另记 D04。
- [x] H02 `run-theme-preview.mjs` 核对 16 个宿主 JSX 来源；`theme-preview.browser.mjs` 验证 24 个 ID、选择器、父级、实例数和可见边界；工具类型与组合状态见 A02。
- [x] H03 同一浏览器测试覆盖 11 场景、全部扩展组件，断言契约 v1、未知场景回退对话、未知标识返回 null。
- [x] H04 `scripts/check-headless.mjs` 实跑隔离 Electron：无宿主桥、无 Node、隐藏窗口，11 个固定模拟场景切换且不注册主题，dispose 后窗口销毁；核对 Scenes 业务回调为模拟实现。
- [x] H05 `theme-preview.browser.mjs` 22 帧（360×640 浅色、720×480 深色），组合状态、交互、命中、边界、计算值、宿主/预览规则来源和释放均通过；面板实测见 D02，无面板截图见 A02。
- [x] H06 `plugin-theme-trial.test.mjs` 六项通过；整机 Electron 三次连续试用，独立确认窗取消 247ms、超时 15,135ms 恢复原值，确认 158ms 保留；三次均实测主窗口 `--tide` 变化。
- [x] H07 真实宿主返回 256 KiB/4 MiB 能力；`plugin-runtime-themes.test.mjs`、`scripts/check-headless.mjs` 拒绝未授权 URL/本地路径/跨插件资源。Electron 解码 QQ 2008 的授权 8×8 图片，Tidal 嵌套 CSS、内联 SVG 通过；试用确认窗独立于主题样式。

## 插件引擎与项目

- [x] P01 `tests/v2-core.mjs`：变量、共享继承/覆盖/重置/解除及组件状态用例通过。
- [x] P02 `tests/v2-core.mjs`：工具状态、选择器冲突、原生文件与行偏移往返通过。
- [x] P03 `v2-core.mjs`、`v2-exchange.test.mjs`、`studio-entry.test.mjs`：v1 图片/预设/ZIP、原子失败与重启快照通过。复核先复现删除后仍在库中，修正 v2 持久删除后，重载不复现；内置、已应用、过期版本删除均被拒绝。
- [x] P04 `tests/v2-core.mjs`：嵌套与组件并发、成组撤销、重做、历史差异、选择恢复与分支隔离通过。
- [x] P05 `tests/v2-exchange.test.mjs`：素材去重、引用、离线许可、SVG、WOFF2、动图与缺失/体积检查通过。
- [x] P06 审计分级：`node --test tests/studio-entry.test.mjs` 通过，低对比度和被拒 CSS 可存，模拟宿主拒绝时无注册；真实环境保护另验 H07。
- [x] P07 `tests/v2-exchange.test.mjs`：项目、独立插件、CSS、旧 ZIP 往返及路径、CRC、离线限制、禁执行脚本用例通过。
- [x] P08 `node scripts/check-standalone.mjs ../host-theme-studio --visual` 复测退出码 0：Rust 实装独立包，CSS 4,100 字节一致；Electron 960×680 侧栏/工具/对话/设置相对无主题基线均有明显变化，源设计与安装后四场景均 0 像素差异。格式往返见 P07。

## 设计工作台

- [x] U01 `scripts/editor-electron.cjs` 1440×900 与 760×720，双栏键盘调宽/折叠、主题与组件搜索、设置→工具定位、面包屑、1024×720 截图及缩放通过。
- [x] U02 `scripts/editor-electron.cjs` 画布悬停、点击、Alt 父级、Ctrl 多选、Esc 清空、交互展开/折叠、C/V 样式复制粘贴、重置、Z/Y 撤销重做与 S 保存通过。
- [x] U03 工作台新增填充、描边、阴影、内间距、字号、遮罩图形、动画时长和字距后，真实宿主 inspect 八项计算值通过；bash 类型和多状态作用范围见 A02。
- [x] U04 `scripts/editor-electron.cjs`：变量引用与新增、共享样式、SVG、审计、r1 选择性恢复通过；补验右键试用非当前项目传入目标版本，取消或后端拒绝删除时保留项目，确认成功才移除且不影响当前设计。
- [x] U05 同一脚本在 CodeMirror 新建 probe.css，验证未闭合括号报错、补全弹窗、色块、搜索、格式化、差异、双向定位，保存后原文件及自定义声明均保留。
- [x] U06 H04/H05 和六个预设真实渲染通过（含 QQ 2008 图片）；无 ReplicaShell，Electron 模拟旧通道拒绝后显示升级页，未显示伪预览。

## AI 协作

- [x] A01 六个新工具与四个兼容工具：`tests/studio-entry.test.mjs` 验证注册/卸载、只读越权拒绝、组件批改、CSS 文件和版本往返。
- [x] A02 `node scripts/check-headless.mjs ../host-theme-studio`：直接调用工具描述符，真实宿主渲染 11 场景、解码图片、检查并修改 bash 组合状态、命中和保存；`tests/studio-*.mjs` 检查无视觉降级和伪造确认拒绝。未调用外部模型。
- [x] A03 Electron 选中 chat.tool + sidebar.session、勾选源码和审计，预览上下文并点击附加；自动切换并排，宿主真实输入框显示短引用和“Tab 接受 · Esc 忽略”，未发送。参考图处理归 AI。
- [x] A04 `tests/studio-ai.test.mjs` 四项通过：多候选比较与选择性合并、只分析与优化前后反馈、跨会话隔离、停止和回退、异步中止、并发改动拒绝覆盖。

## 联调与交付

- [x] D01 `docs/v2/` 八份文档链接核验通过，根 README 标记旧版归档；宿主 ADR 和规范已索引。已核对可见答复、保留的决策及后续修订，Q1–Q59 完整逐题原文不可得，未声称逐题复核，见 `decisions.md`。
- [x] D02 `lib/v2/tidal.mjs` 原创纹理、字体、SVG、工具状态和动效；Electron 纯 UI 复制为 tidal-copy → 工具行改色 → 保存 r2，inspect 实测 rgb(255, 51, 136)；无面板工具创建 ocean → 组合状态改色实测 rgb(16, 32, 48)，见 `scripts/headless-electron.cjs`。
- [x] D03 插件 typecheck/build、五个旧预设审计、21 项测试通过；宿主 desktop typecheck/build、定向 37 项、浏览器 22 帧、SDK 448 和 shared 1604 项（含 src/dist）通过。两仓 diff --check、策略与架构检查通过，构建体积和两个旧大文件增长警告见验收记录。
- [x] D04 `acceptance.md` 记录完整 Electron 侧栏进出、并排、编辑、试用、上下文建议、旧数据样本、独立安装和视觉差异；测试桥 11 场景一次首帧 2037 ms、后续 26–84 ms。未访问正式资料或调用外部模型。
- [x] D05 工作区 `Start-Theme-Studio.cmd --seed-only` 成功登记 2.0.0，快照与源码/构建产物一致；最终 Electron 构建实跑侧栏 → 工坊 → 真实预览 → 输入建议通过，正式打包输入扫描干净。测试数据位置、验收步骤和限制见 [验收记录](acceptance.md)。两仓未提交、未推送、未建 PR。

## 人工关卡

- [ ] G01 用户明确验收通过后，记录确认；未经确认不推送、不创建 PR、不合并、不发布。
- [ ] G02 仅在 G01 之后分别提交宿主和插件 PR，标明版本依赖与合并顺序。
