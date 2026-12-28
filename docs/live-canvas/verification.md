# 实时画布验收记录

以下从插件目录运行，使用独立 Electron profile，不使用真实对话数据。`STUDIO_EDITOR_ONLY` 仅用于局部复现；最终回归不得设置该变量。

| 场景 | 实测方式与结果 |
| --- | --- |
| E01 | 实际隔离客户端 1200px，侧栏隐藏、工坊 750px、真实对话 450px。手动宽度持久化、Tab 和会话切换、非所有者拒绝及关闭恢复另由宿主 work-panel / plugin-view 系列测试覆盖，见清单 L05。 |
| E02 | 在隔离客户端模拟输入框键入未发送文本，移出再停靠，frame 身份和文本保持。移出/停靠走 `view.setPlacement`（必须在可信点击内直接调用）并处理 `view:placement`，`tests/panel-placement.test.mjs` 覆盖通道分离、模拟桥和 `ui.panel` 同入口冷启动。迁移失败路径由宿主用例覆盖，跨重开状态见 E19。 |
| E03 | 隔离客户端停靠试用时侧栏 275px、工坊 360px；取消和超时（15330ms）恢复，独立试用最小化后恢复，原生确认保留成功；冻结 r2 后写入 r3 的测试只启用 r2。 |
| E04–E05 | Electron editor E04：完整 AppShell、设置、首页、工具、工作面板、弹层与菜单。live-frame 的跨域、CSP、IPC、剪贴板/网络隔离和销毁检查结合模拟服务 Vitest 5/5；宿主浏览器预览 11 场景、24 组件、22 帧，无副作用记录。 |
| E06 | `STUDIO_CHECK_LIVE=1 node scripts/check-headless.mjs ../host-theme-studio` 通过。编辑项目、会话、消息、工具状态后真实 Composer 发送；观察思考行、Bash 执行、增量回答、通知、重命名输入值、重置快照、主题 CSS 保留；复查 CSP、IPC、快捷键与销毁。 |
| E07–E08 | 全量 editor 通过：真实 Bash 行展开、未发送输入、滚动及原位样式修改；Shift 临时交互、同实例反复切换、拖边布局、锚点缩放、平移与命中。 |
| E09–E11 | `STUDIO_EDITOR_ONLY='E09\|E10\|E11' STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio` 4/4。选父级、Ctrl 多选、双击深入、原位展开、缺失提示；通用工具与 Bash 独立规则、组合锁态与伪元素编译；阴影读写按 kind 和状态定位。 |
| E12–E13 | 同上筛选 `E12\|E13`，7/7。修复本地声明存在时共享值丢失导致覆盖标志不可见的问题；批改后单次撤销还原全部组件和共享声明。 |
| E15 | 筛选 `E15`：未保存但已同步的 Bash 样式、版本及画布匹配；可选 WebP 只裁剪独立隔离样例，不截取真实窗口或声称是当前实时画面。取消选区无附件，模拟输入未进入引用；模拟对话框打开且草稿不变。隔离客户端实际点击附加，`.composer-suggestion-text` 出现 131 字引用，原 Composer 输入未变。`node --test tests/{studio-entry,live-canvas,studio-ai}.test.mjs` 20/20，含跨画布拒绝、超时、停止、重设计与权限。 |
| E16、E19、E21 | 同上筛选 `E19\|E16\|E21`，7/7。真实工具事件触发高亮后才观测到 CSS 变量；保留人类焦点和选区，首次点击或键入不重复，双任务快速切换和停止清理，跨画布 Esc 返回。修复焦点在指针按钮时忽略 Esc 及停止后观察视角残留。 |
| E18 | `STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio` 中 A/B 交互对比通过；同页同视口同滚动和展开，折叠后返回草稿不重建。`node --test tests/{studio-ai,live-compose,v2-live-source,v2-exchange}.test.mjs` 23/23；另补缺失关键帧检测后 `node --test tests/live-compose.test.mjs` 4/4。 |
| E14 | Electron 导入第三方静态 ZIP，CodeMirror 最初只读，明确解锁后修改安全声明，断言嵌套媒体规则及原文不变；创建配对并改亮色，暗色文件不变。迁移及三种导出清单另见 `tests/live-canvas.test.mjs`、`tests/v2-live-source.test.mjs`。 |
| E17、E24 | Electron 根任务、人工、子任务交错写入；历史面板打开 r4 撤销整轮，仅保留人工变量。AI 撤销自身下一轮有效，旧版本、跨任务撤销、重做、恢复、回滚和迟到写入被拒。Node 补测同属性冲突及停止时保留已完成版本。 |
| E22 | Electron 同一方案两画布各保留 draftA、draftB。隐藏 B 后任务仍绑定 B，A 显示共享样式但未执行 B 的模拟弹窗；重新打开 B 后停止并关闭，迟到写入被拒，再开保留已完成样式。 |
| E20 | [实测数据](compatibility.md)：连续输入、拖动、CSS、长列表、AI 连续更新、6 画布、释放与恢复。缺少实时画布能力时只提示升级；实际隔离客户端自动加载工坊，正式包清单、产物及内置资源扫描无开发插件或快照，打包相关测试 15/15。 |
| E23 | Electron 双向跨 599/600、899/900、1199/1200 边界；检查器、面板互斥、CSS 入口和选区保持。 |

## 实时画布首轮回归（L25）

- 插件：`npm run typecheck`、`npm run build`、`npm run audit:presets`（5/5）、`node --test tests/*.mjs`（61/61）通过；不设置 `STUDIO_EDITOR_ONLY`，运行 `STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio`，36/36 通过。`STUDIO_CHECK_LIVE=1` 另跑隔离和完整模拟交互。
- E20 独立安装：`node scripts/check-standalone.mjs ../host-theme-studio --visual`（指定已构建的 `PI_DESKTOP_HOST_BIN`），安装后的 Tidal CSS 4100 字节与编译输出相同，sidebar、tools、chat、settings 各 0 差异像素。无模型环境实测；AI 用例通过宿主工具契约直接驱动，不等于实测某个在线模型。
- 宿主：先构建 plugin-sdk 和 shared 以更新声明，再执行 desktop typecheck 和 build。SDK 448/448、shared 1604/1604、桌面端布局/视图/插件运行时/轮次与试用 290/290、模拟服务 5/5、打包 15/15。`node apps/desktop/test/run-theme-preview.mjs` 11 场景，`pnpm check:agent-policy`、`node scripts/check-architecture.mjs` 及两仓 `git diff --check` 通过。架构检查有大文件增长警告；未生成或发布发行安装器。

## 苔岩营地 · Mossblock 补充回归（M01–M05）

复现截图前，将 `PI_SCRATCH_DIR` 指向已有的可写临时目录。脚本输出 `mossblock.png` 全景及 `moss-*.png` 控件截图；截图中的营地会话是测试样例，日常打开工坊不会替换当前画布数据。

- **控件与交互**：从插件目录运行 `STUDIO_CHECK_MOSSBLOCK=1 STUDIO_CHECK_LIVE=1 node scripts/check-headless.mjs ../host-theme-studio`。在隔离的真实 AppShell 中验证模型来源切换、搜索、方向键与回车选中、推理控件、Agent 模式、权限和添加菜单；通过补全依次插入 `/palette`、`@reviewer`、`@palette.ts`，三类节点底色不同，单独移除技能后其余节点与正文保留。另测会话右上角 Session Context 的分支与文件折叠、输入框的用量详情、设置换页及外观主题菜单。9 张控件截图由 `scripts/mossblock-electron.cjs` 在字体和动画就绪后截取，菜单使用实际弹层，不是手绘替身。
- **模拟边界**：同次回归通过 E06、隔离、CSP、缩放、输入、折叠与销毁，覆盖 24 个组件、11 个场景。宿主目录 `pnpm exec vitest run apps/desktop/src/theme-preview/live-app.test.ts` 5/5，`node --test apps/desktop/test/plugin-runtime-themes.test.mjs apps/desktop/test/plugin-theme-trial.test.mjs` 7/7。模型、引用和文件变更均来自本地模拟数据，不调用真实模型或读取用户工作区。
- **编译与安装**：两仓类型检查和构建通过；插件 `npm run audit:presets` 6/6、`node --test tests/*.mjs` 62/62。Mossblock 无编译诊断，宿主 CSS 校验通过。配置 `PI_DESKTOP_HOST_BIN` 后运行 `node scripts/check-standalone.mjs ../host-theme-studio --visual --mossblock`，去掉 `--mossblock` 再测 Tidal。安装后 CSS 分别为 33,511 和 4,100 字节，与编译结果逐字节一致；两套主题的 sidebar、tools、chat、settings 均为 0 差异像素。此对比验证安装前后一致性，视觉取舍由用户验收。
- **升级与试用边界**：在宿主目录用 `node scripts/dev-theme-studio.mjs ../pi-desktop-plugin-theme-studio --seed-only` 更新隔离快照，再启动隔离客户端。原 r1（`camp.css`）保留，r2 由系统追加 `refresh`，包含 `camp.css`、`menus.css`、`nodes.css`、`settings.css`、`context.css`，与预设源码迁移结果一致。其余 7 个项目文件哈希不变，再次启动后全部 8 个项目哈希不变。选中预设后画布显示苔绿色、直角输入框和 7 条工具行，真实宿主主题未变，`appliedRevision` 仍为空。`node --test tests/v2-core.mjs` 11/11 另覆盖已应用版本、副本、本地改动和同名项目保护。替换已启用版本仍需用户重新试用并确认。

[TODO.md](TODO.md) 的 G01 等待用户验收及明确授权，G02 等待 G01 后按宿主、插件顺序提交 PR。
