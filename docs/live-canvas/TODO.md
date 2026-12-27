# 实时画布执行清单

这是新版两仓进度依据。先读[设计决策](README.md)和[验收场景](acceptance.md)。旧版勾选不继承。获准开发后，按依赖并行，不设分阶段审批。只有主协调者可更新清单：每项复核通过立即勾选并在原行追加证据（路径、命令及结果或验收记录）。未测、失败、阻塞保持空框并写原因，回归重新打开。交付前逐个解释余下空框。

## 契约和验证基础

- [x] L01 `git status --short`、`git branch --show-current`、`git rev-parse --short HEAD` 核对两仓，阅读场景、定位、布局、历史源码，见[兼容与回归矩阵](compatibility.md)。
- [x] L02 `STUDIO_CHECK_LIVE=1 node scripts/check-headless.mjs ../host-theme-studio` 通过；已接入 input/css/tree/ai 和内存测量，见[原型基线](compatibility.md)。压力测试和持续帧采样归 L23。
- [x] L03 `STUDIO_CHECK_LIVE=1 node scripts/check-headless.mjs ../host-theme-studio` 通过裁剪命中、菜单/对话框、Ctrl+0、滚轮锚点、四预设和自定义尺寸、跟随中断、跨域隔离、CSP、模拟桥拒绝和销毁；宿主 `node --experimental-strip-types --test test/plugin-runtime-themes.test.mjs` 1/1 验证能力授权、归属、资源及非变更预览。`CanvasStage.tsx` 校验版本和 URL，不支持时提示升级。
- [x] L04 已记录 [Q75–84 正式决策](README.md)并补齐[验收场景](acceptance.md)：Q80 → E15，Q75–77、Q81 → E21，Q78–79 → E22，Q82–83 → E23，Q84 → E24。仅完成决策记录，非功能验收。

## 宿主和工坊

- [x] L05 隔离 Electron 首开 1200px 窗口、左栏隐藏、工坊 750px、对话 450px，移出恢复左栏 275px、停靠恢复 750px。宿主 `node --experimental-strip-types --test test/work-panel*.test.mjs test/plugin-view-*.test.mjs test/plugin-panel-*.test.mjs test/plugin-work-panel-views.test.mjs` 216/216，#103、163 覆盖跨 Tab/会话、编辑宽度记忆、限幅和试用恢复。
- [x] L06 项目、方案、画布与版本持久化：`node --test tests/*.mjs` 53/53 含迁移、重启和历史隔离；`STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio` E19 通过跨项目、复制、切换、隐藏、重开及重载恢复选区、草稿和视口。
- [x] L07 隔离 Electron 在模拟 Composer 写入 migration，detach → redock 后原 frame 实例标记及未发送输入均在；L05 测试 #30 验证单页面迁移、失败恢复和最小化恢复；E19 验证重开持久化。
- [x] L08 隔离 Electron 从顶栏试用：275px 左栏/360px 工坊、点恢复及 15330ms 超时均还原原主题和 750px；独立试用 isMinimized 为 true → false；重新停靠后原生确认窗点击保留，新主题生效、布局还原。`node --test tests/*.mjs` 54/54，#24 验证试用 r2 后新改 r3，确认只保存并启用 r2。
- [x] L09 `STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio` E04 验证真实 AppShell、设置、首页、工作面板、弹层；L03 的 Electron CSP、模拟桥拒绝、跨域检查和 `live-app.test.ts` 5/5 验证模拟服务边界。
- [x] L10 可编辑可重置的模拟数据和发送、流式、工具、弹窗流程（E06）。`STUDIO_CHECK_LIVE=1 node scripts/check-headless.mjs ../host-theme-studio` 通过：项目、会话、消息、工具错误状态，原生输入发送、思考、Bash 运行到成功、流式增量、通知与重命名框；重置恢复默认快照、清空弹层且保留 CSS，后续隔离和销毁回归通过。
- [x] L11 `STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio` E07、E08 通过 Bash 类型隔离、草稿/滚动保留、Shift 临时切换、模式切换不重挂、输入与 CSS 压测、预设/自定义/拖边、锚点缩放与平移。
- [x] L12 动态双树、原位展开和定位、缺失数据询问、选择范围、伪元素与组合锁态（E09、E10）。Electron editor E09–E11 4/4：Alt 父级、Ctrl 多选、双击深入与脆弱提示；通用与 Bash 独立编辑并验证 Read 实际计算值；hover + focus 锁定和解除，::before 导出为标准 CSS 且不含模拟 ID。

## 设计与输出

- [x] L13 `STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio` E11、E23 通过间距拖动、边框圆角、效果、计算值冲突、覆盖和源码跳转、599/600、899/900、1199/1200 双向布局及 CSS 可达性。
- [x] L14 完成色彩、多层背景、渐变、图标、动画及减少动态效果（依赖 L13；E12）。Electron editor-values E12 4/4：四种颜色格式、透明度、色板、WCAG、原生表达式、三类渐变及排序隐藏恢复、动画和减少动态效果媒体规则、离线 SVG 替换。
- [x] L15 实现变量、共享样式、覆盖、混合值和多选单步撤销（依赖 L06、L13；E13）。Electron editor-values E13 3/3：提取、重命名、引用定位与 CSS 解析，循环诊断与恢复，共享样式局部覆盖、混合值批改后单次撤销精确还原组件和共享声明。
- [x] L16 `node --test tests/*.mjs` 53/53，新增 #22、23 验证服务端拒绝锁定写入、AI 不可代为解锁、显式解锁仍保留原稿、面板导出配对/仅深色/仅浅色 ZIP 清单。保留导入源码和只读底稿，支持显式解锁、可识别声明双向编辑、明暗配对（E14）。`node --test tests/*.mjs` 37/37，#14、18、30–35、37 覆盖迁移、原文、声明、配对和离线往返；复核 `CodeTab.tsx` 只读、解锁与原稿差异入口。真实界面复测归 L25。
- [x] L17 `PI_DESKTOP_HOST_BIN=… node scripts/check-standalone.mjs ../host-theme-studio --visual` 真实安装后 CSS 4100 字节与编译一致，sidebar/tools/chat/settings 四场景均 0 差异像素；`node --test tests/*.mjs` 54/54 含资源授权、校验、限额、来源和离线打包。

## 原生 AI 协作

- [x] L18 宿主原生任务身份及事件 48/48，插件 `node --test tests/*.mjs` 53/53 覆盖重设计、自然结束后后台 Task 继承、停止关闭及无界面操作；`STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio` E19 跨项目绑定、下一轮重取和多画布重开通过。
- [x] L19 用户主动附加结构化选区、可选隔离样例局部图、模拟交互、设计与验证及授权（E15）。Electron 选区/取消/模拟弹窗通过，隔离 PadDesk 原生 Composer 收到 131 字建议且未改输入，相关 Node 测试 20/20。
- [x] L20 独立选区、真实事件预高亮、并发虚拟指针、跨画布跟随与退出恢复、限队列慢放、停止清理（E16、E21）。Electron editor-follow 5/5：真实 patch 先见箭头与目标框再见 CSS 变量，保持焦点、选区；屏外及跨画布 Esc 恢复；首次点击和键入恰好一次；减少动态效果下双子任务共用事务、切换跟随、高频更新及停止清理。
- [x] L21 根事务合并、历史子步骤、并发冲突、允许 AI 撤销、停止保存及 Q84 权限：`node --test tests/*.mjs` 51/51，`tests/live-canvas.test.mjs` 覆盖人机交错、整组撤销、版本冲突、迟到写入与后台 Task，`studio-ai.test.mjs` 覆盖原有回滚限制；宿主执行/身份/轮次四套测试 48/48。`HistoryTab.tsx` 按组展示步骤并校验版本。
- [x] L22 候选同状态比较、跨方案依赖组合、AI 资产持久化及来源校验（依赖 L15、L16、L19；E18）。证据：Electron editor E18 同实例切换 A/B，尺寸、会话、滚动、展开、输入不变，可折叠工具且草稿和版本不变；studio-ai、live-compose、v2-live-source、v2-exchange 共 23/23，覆盖依赖追踪、冲突、素材来源、授权及离线导出。

## 联调与交付

- [x] L23 `STUDIO_EDITOR_ONLY='E20|stress data' STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio` 4/4。修复拖动连续取消下一帧，48 步产生 51 次 CSS 帧样本、仅 1 次持久化；6 画布共用一个 iframe，恢复原快照，销毁后 10.4 秒两个渲染进程退出。数据见 compatibility.md。
- [x] L24 更新宿主 `docs/spec/07-plugins/README.md`、插件 `README.md`。E20 旧能力返回后显示升级提示、无画布；隔离启动验证侧栏及原生输入建议；检查 electron-builder 清单、out 和 resources/plugins 无测试快照、注册或启动器，packaging-footprint 与 release-asar 15/15。
- [x] L25 两仓类型检查、构建、差异检查及宿主策略/架构通过。插件 61/61、预设 5/5、SDK 448/448、shared 1604/1604、宿主相关 290+5+15 项全部通过；完整 Electron editor 36/36、隔离模拟、无界面 11 场景和独立安装四场景 0 差异像素。见 [E01–E24 验收记录](verification.md)。仅余以下两个外部关卡。

## 内置主题 · 苔岩营地（补充验收）

- [x] M01 核对宿主真实菜单、输入节点、设置和会话上下文卡片；确认入口与弹层是不同的选择器。
- [x] M02 内置预设按系统版本更新，保留原已应用版本、用户副本和同名项目。`node --test tests/v2-core.mjs` 11/11。
- [x] M03 补齐模型与推理、Agent、权限、输入节点、设置及两类上下文弹层，在模拟画布中提供对应的本地示例数据。宿主、插件类型检查和构建通过，编译诊断为空，宿主 CSS 校验通过。
- [x] M04 Electron 实测模型来源、搜索与键盘选中，权限、加号、Agent、补全，三类引用插入和单独移除，Session Context 折叠、容量详情、设置切页及弹层。插件测试 62/62、预设 6/6，苔岩和潮汐各四个独立安装场景 0 差异像素。
- [x] M05 已同步隔离开发版并选中苔岩营地，`MOSS_PASS` 确认只更新画布。原 r1 保留，r2 与源码一致；其余 7 项哈希不变，重启后 8 项均不变。已生成 9 张控件截图和汇总图，见[补充验收记录](verification.md)。
- [x] M06 旧版 Electron 截图两侧 6 列各 520 个像素都是 `#171e21`，新像素断言在 `x=311` 复现。预设及编译 CSS 均只有侧栏风景，没有主对话背景规则。
- [x] M07 已加月夜松林、湖面与篝火背景，`STUDIO_CHECK_MOSSBLOCK=1 STUDIO_CHECK_LIVE=1` 验证两侧像素、透明滚动层、输入区遮罩、780×560 窄窗、首页、重置与清除样式；旧版失败，新版通过。
- [ ] M08 验证离线安装和隔离开发版升级，交付主对话截图。

## 内置主题扩展与旧库适配

- [ ] P01 并行制作苦力怕、末影龙，分别核验字体、主对话和真实控件。
- [ ] P02 调研同花顺客户端，落地「股市无情」的行情排版、图形和状态语义。
- [ ] P03 制作「喜羊羊与灰太狼」插画和界面，控制离线体积，确保正文可读。
- [ ] P04 重新设计 QQ 2008、中国红、高对比、潮汐，退库重复配色；不删项目或覆盖已应用版本。
- [ ] P05 统一预设清单、升级和离线审计，验证真实组件交互、字号与独立安装。
- [ ] P06 同步隔离开发客户端、截图、使用说明和验收记录。

## 外部关卡（不计开发完成）

- [ ] G01 用户在隔离开发版验收新版并明确同意提交 PR（依赖 L25）。
- [ ] G02 验收后先提宿主 PR，再提引用宿主依赖的插件 PR，记录链接（依赖 G01）。此前不推送、不提 PR、不合并或发布。
