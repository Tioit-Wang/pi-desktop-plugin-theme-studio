# 宿主接口核对单

基线：`vastsa/PI-Desktop` `daeb6ddb2`。开发使用独立 worktree。条目是接口依据，不代替 TODO 中的运行验收。

## 已有能力（复用）

- `apps/desktop/electron/main/plugin-runtime.ts` 的 registerThemes 和 themes.upsert 都走 `packages/plugin-sdk/src/theme-css.ts` 的 sanitizeThemeCss，均限 256 KiB，允许普通组件选择器。静态包解析声明素材，运行时使用 externalThemeAsset，不能直接复用静态相对 URL。声明素材预算 4 MiB，扩展名 png/jpg/jpeg/webp/avif/svg/woff2。其他格式按能力诊断，保留项目源码，不假设能应用。
- `ui.theme` 管理本插件的 upsert/remove/list，`app.setTheme` 持久化选择。改写正在应用的同名主题会立即生效；草稿不能 upsert，试用必须用独立 ID。`plugin-theme-services.ts` 负责设置广播。
- `contributes.views` 的 sidebar placement 是中心页，不是右侧工作面板；`ui.revealView` 打开工作面板。已有布局原语由宿主组合，打开前拍快照，视图切换、关闭和卸载均释放。无需工坊直接操纵其他视图。
- `plugins.loadDev` 登记开发插件，`runtime/lifecycle.ts` 恢复监听。`scripts/dev-theme-studio.mjs` 在独立 home/profile/data 中登记；已以现有 Rust host 执行 `--seed-only` 成功。仅测试启动脚本引用插件路径。
- `packages/plugin-sdk/src/renderer.ts` 的 composer.insertText 是 renderer action，不等于普通工作面板授权；`services/plugin-services.ts` 的 composer.addFileLines 仅文件管理器。不得借用这两个身份。AI 负责参考图理解与生成，工坊只提供设计数据与素材。

## 新增契约和验证

- 视图 `layout: focus` + `sidebarEntry: true` 为可选声明；旧版不依赖此能力。验证首次进入、重复进入、并排、切换、卸载恢复。
- `pi.themes.preview(input)` 需要 ui.theme，处理 capabilities/validate/components/render/hitTest/inspect/interact/dispose。只接收受限尺寸与模拟场景；复用实际渲染器和主题校验，无用户页面引用。核对 bounds、样式来源和截图，卸载销毁。同一插件串行渲染，能力缺失时明确报告。
- `pi.themes.trial(localId)` 只接受已注册的本插件主题；15 秒保护确认，只有保留才持久化。验证超时、取消、关闭和并发。
- 用户发起的 `view.designContext` 通过 `composer.suggest` 提供短引用建议；用户自行接受、补充并发送。引用仅暂存内存，最多 16 条、有效期 10 分钟。无可用会话时明确提示，不替用户创建或发送消息。
- 窗口分离 `view.setPlacement`（`{ placement: "detached" | "docked" }`）只在可信点击内同步调用；宿主校验 `ui.panel`/`ui.view`、手势和发送者后移出/停靠，并回发 `view:placement`（`{ placement }`）。`view.setLayout` 仅保留 `focus|split|exit|edit|trial`，传入 `detach|redock` 应拒绝。`ui.panel` 与 `contributes.views[].entry` 保持同一 `renderer/index.html`，独立冷启动可识别并停靠回去；模拟桥与测试覆盖这两个通道。

API 变更同时更新宿主 SDK、进程桥、权限校验、测试、规格和 ADR。实际交付状态见 [TODO](TODO.md)。
