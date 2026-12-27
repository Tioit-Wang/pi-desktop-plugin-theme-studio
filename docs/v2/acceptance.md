# Theme Studio 2.0 本地验收

## 启动与隔离

本机从两个仓库的共同父目录双击 `Start-Theme-Studio.cmd`。它是工作区快捷入口，不进入正式包。已有测试窗口时先退出该窗口，避免同一份测试数据被两份客户端同时使用。启动器将插件运行文件复制到独立目录并通过 Rust `plugins.loadDev` 登记，不需要手工安装。正式版不预装工坊。

其他环境需要先按宿主说明构建桌面端和 Rust host-core，在插件仓运行 `npm ci && npm run build`。从宿主仓运行：

```bash
# 若 target/debug 中没有二进制，先将 PI_DESKTOP_HOST_BIN 指向已有的 host-core 可执行文件。
node scripts/dev-theme-studio.mjs ../pi-desktop-plugin-theme-studio
```

加 `--seed-only` 只更新插件快照并验证登记。运行时文件位于宿主仓 `.pi-desktop-test/theme-studio/` 下：`profile` 是 Electron 配置，`data` 是测试客户端数据，`home` 是隔离用户目录，`workspace` 是示例会话的工作区，`pi.theme.studio` 是插件快照。测试记录会保留，重新启动不会重置草稿或已确认的试用。不要把正式资料复制到这里，也不要编辑快照作为源码。

## 建议验收路径

1. 若出现首次启动引导，先完成或关闭引导。打开示例会话 **Theme Studio**，记下左右栏状态与宽度，从左侧栏打开主题工坊。预期左栏关闭、工作面板铺满；退出工坊后恢复原布局。
2. 选择 **潮汐 · Tidal** 并复制，内置预设只读。搜索 `sidebar.session`，修改选中状态背景；再选 `chat.tool`，修改边框和阴影。设计模式下点击标题、Alt 选父级、Ctrl 多选，交互模式下点击工具标题展开或折叠。切换场景和尺寸检查。
3. 在代码页添加 `.tool-row { outline: 2px solid #ff3388; }`，核对画布和计算值。保存后修改变量，展开历史版本，只恢复变量，确认代码仍在。保存不会切换客户端主题。
4. 单击**试用**，不操作约 15 秒，检查恢复。再试一次并取消；最后用**保存并应用**，只在独立确认窗口保留后才持久生效。
5. 选择组件，在协作页预览上下文并附加，检查并排布局、输入框建议和 Tab/Esc 行为。发送由用户决定。参考图解读与图像生成交给具备对应能力的模型，不由插件自行分析。
6. 导出可编辑项目，重新导入检查组件和原生 CSS。分发给不使用工坊的人时改为导出独立静态主题 `.piplug`，在支持静态主题的宿主中安装。

7. 复制一份可丢弃的主题，在编辑其他项目时右键试用该副本。取消试用后，先取消删除，再确认删除；重新打开工坊，副本应不再出现，原项目不受影响。内置预设不可删除，当前应用的主题须先切换到其他主题再删。
## 验证证据与复现

本地开发构建，Windows、Node 22.19、Electron 43.6；宿主基线 `daeb6ddb2`，插件基线 `0757d5d`，均为工作树改动，不是已提交的 PR 候选。逐项证据见 [TODO](TODO.md)。

| 层级 | 结果 |
|---|---|
| 完整客户端与真实 Rust 登记 | 侧栏进入，聚焦宽度 1200、并排 360，退出恢复侧栏并卸载原生视图。六个预设可渲染，QQ 2008 的 8×8 旧图解码成功；复制 Tidal 后工具行保存至 r2，计算色为 `rgb(255, 51, 136)`。多选上下文在真实输入框显示建议，未自动发送。 |
| 试用 | 实测主窗 `--tide`：取消 247 ms、超时 15135 ms 后恢复，确认 158 ms 后保留。独立测试覆盖关闭、重复请求和清理。 |
| 浏览器契约 | 16 个宿主 JSX 来源，24 个组件，11 场景 × 两组尺寸/明暗共 22 帧；命中、组合状态、样式来源、未知 ID、拒绝资源和销毁通过。 |
| Electron 工具与工作台 | 临时 IPC 测试桥加载已构建工作台，调用真实项目引擎和隔离预览。1440×900、760×720，属性计算、代码编辑、资源、差异与选择性恢复、旧通道拒绝通过。无面板工具返回 11 张可解码截图；一次运行首帧 2037 ms，其余 26–84 ms，非性能承诺。 |
| 删除与右键试用复核 | `studio-entry.test.mjs` 经真实插件入口验证删除后重载、内置/应用中/过期版本保护。`editor-electron.cjs` 在测试桥模拟试用取消和删除拒绝，验证右键目标与版本、取消/失败时列表不变；确认成功时用临时项目存储验证实际移除。 |
| 迁移与分发 | 旧主题、ZIP、素材路径与重启使用测试数据。独立主题经 Rust 实装，4100 字节 CSS 一致；960×680 侧栏、工具、聊天、设置四场景源设计与安装后截图均为 0 像素差异。 |

插件仓：

```bash
npm run typecheck && npm run build && npm run audit:presets
node --test tests/*.mjs
STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio
node scripts/check-standalone.mjs ../host-theme-studio --visual
```

宿主仓：

```bash
pnpm --filter @pi-desktop/desktop typecheck && pnpm --filter @pi-desktop/desktop build
node --experimental-strip-types --test apps/desktop/test/{plugin-runtime-themes,plugin-theme-trial,work-panel-focus,plugin-themes,plugin-page-routing}.test.mjs
node apps/desktop/test/run-theme-preview.mjs
pnpm --filter @pi-desktop/plugin-sdk test && pnpm --filter @pi-desktop/shared test
pnpm check:agent-policy && node scripts/check-architecture.mjs
```

插件测试 21 项、宿主定向测试 37 项；SDK 与 shared 的 Vitest 报告分别为 448、1604 项（含 src/dist，不代表互异用例数）。Vite 提示单包超过 500 kB；宿主架构检查提示已有 SDK 入口与 useAppShellRuntime 两个大文件增长。均非阻断。

## 边界

- 整个桌面的样式可用原生 CSS 扩展，但预览只覆盖固定模拟场景，不访问真实会话或实时 DOM，也不保证所有宿主状态逐像素一致。当前宿主公布 CSS 256 KiB、资源 4 MiB；授权和离线规则仍生效。
- 未调用付费或外部模型，未验证具体模型对参考图的理解。旧数据验证不涉及正式用户配置。测试桥会模拟不支持通道的旧宿主，日志出现对应拒绝是预期行为。
- [决策索引](decisions.md) 记录可核实的产品决策和用户修订，未取得完整 Q1–Q59 逐题原文，不把推断写成原始答复。
- 本次为本地验收，不替代最新主线上的提交候选与 PR 集成测试。用户明确验收后才准备两仓 PR，先宿主接口、后依赖接口的插件。
