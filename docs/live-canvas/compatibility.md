# 实时画布改造基线

使用专用 `host-theme-studio`（`feat/theme-studio-host-api`，`daeb6ddb2`）和插件 `feat/theme-studio-v2`（`0757d5d`），两仓都已有未提交的 2.0 实现。保留原始工作树及隔离开发配置。

| 原路径和行为 | 复用或替换 | 回归入口 |
| --- | --- | --- |
| `plugin-view-layout.ts` 只允许 focus/split/exit，`useWorkPanelFocus` 失焦恢复 | 保留旧调用；新增编辑、试用，移出/停靠改走 `view.setPlacement`（可信点击直接调用）与 `view:placement` 事件，不将切 Tab 当作关闭 | `work-panel-focus.test.mjs`、`tests/panel-placement.test.mjs`、E01–03 |
| `plugin-theme-preview.ts` 隐藏窗口 + `Scenes.tsx` 单场景 | 保留无界面截图与校验。实时入口由授权能力查询协商；不支持时提示升级，不用截图冒充 | `run-theme-preview.mjs`、`check-headless.mjs`、E04–08 |
| `CanvasStage.tsx` 贴图 + `locateComponent` 切场景 | 以独立模拟应用及原位定位取代。旧版 `editor-electron.cjs` 的图片/场景假设须替换 | E07–10、E21–23 |
| `lib/v2/projects.mjs` 草稿、历史与 `studio.mjs` 事务 | 无画布的旧项目派生默认画布，保持主题数据独立；继续检查版本及权限 | `node --test tests/*.mjs`、E14–19、E24 |
| `lib/v2/compiler.mjs`、素材和打包 | 保留原生 CSS、资源限额及独立包，不导出模拟数据 | `npm run audit:presets`、`check-standalone.mjs --visual`、E12–14、E20 |

兼容顺序：新宿主须继续服务旧插件；新插件只在能力匹配时开启实时编辑。运行 `scripts/dev-theme-studio.mjs` 的隔离开发客户端加载构建产物，不将开发插件写入发行配置。

## 原型实测（Electron 43.6.0，Windows）

旧版隐藏窗口 `themePreview=1`，1280×800，连续 6 次 `themePreview.request(render)` 后 `capturePage()`。渲染/抓图分别为 64/159、8/23、7/7、8/9、6/9、6/8 ms，工作集 141444 KiB。只作本机基线，不是性能承诺。

新版从插件仓运行 `STUDIO_CHECK_LIVE=1 node scripts/check-headless.mjs ../host-theme-studio`（先构建宿主）。隔离协议 1280×800、0.8 倍缩放，首次动态树 127 个节点 0.8 ms，挂载完整会话后 394 个节点 2 ms，工作集 162572 KiB。实际 Composer 输入、Bash 展开、改 CSS 后节点及输入保持、侧栏、弹窗、菜单、父页面无法读取 frame DOM 均通过。`live-frame.ts` 以事件到下一帧记录 input/css/ai，`live-dom.ts` 记录树更新；未收到帧样本时不能推断输入延迟。

## E20 复测（同机 Electron 43.6.0）

从插件目录运行 `STUDIO_EDITOR_ONLY='E20|stress data' STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio`，4/4 通过。旧版同尺寸六次渲染/抓图为 61/138、9/7、9/15、6/7、7/12、6/10 ms，单隐藏窗口工作集 112976 KiB。实时路径不抓图，以下帧时间指事件到下一次 rAF，不等于端到端延迟。

- 70 次输入共 420 字，帧 p50/p95 2.2/5.6 ms；32 次 CSS 编辑 33 个样本，0.6/4.1 ms。连续拖动时控件已按帧调度，移除画布侧重复取消重排后，48 步圆角拖动由 2–3 个 CSS 样本增至 51 个（含起止），p95 6 ms，写入一个版本。
- 24 次真实工具 patch 共 103 ms，最终样式从开始到可见 420 ms，AI 帧 p95 29.2 ms。100 条消息装载 126 ms，40 帧滚动间隔 p50/p95 5.8/13.2 ms。
- 编辑器及模拟进程合计工作集 457712 KiB；长列表复制到 6 画布为 531176 KiB，始终一个模拟 iframe。隐藏副本恢复原快照并重置、对顶层执行 GC 后仍有 550616 KiB，**并未立即归还 OS**。销毁窗口后跟踪两个 PID，551076 KiB → 0，耗时 10428 ms。保留快照不等于释放整个进程；含编辑器的工作集不能直接与单个隐藏预览窗口比较。
