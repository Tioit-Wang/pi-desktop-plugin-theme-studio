# 主题工坊：Agent 工具使用说明

无需打开工坊面板。下文用 `inspect` 等后缀简写；插件注册名是 `theme_studio_inspect`，PI Desktop 将其暴露为 `plugin_pi_theme_studio_theme_studio_inspect`，其余同理。以会话实际下发的工具名和 schema 为准。运行时注册会扩充静态清单中的动作和参数，不必修改清单或额外加载工具。返回 `ok:false` 表示操作失败，即使宿主 RPC 成功也不能当作已执行。

## 无面板操作示例

每行是一次工具调用。示例假设新建返回 `id=night, revision=1`，请用实际返回值（重名可能改名）。

```text
inspect  {"action":"capabilities"}
inspect  {"action":"components","query":"sidebar.session"}
edit     {"action":"create","theme":{"id":"night","label":"夜色","base":"dark"}}
preview  {"action":"preview","id":"night","scene":"sidebar","width":1280,"height":800}
preview  {"action":"inspect","id":"night","scene":"sidebar","component":"sidebar.session","states":["selected"]}
edit     {"action":"patch","id":"night","baseRevision":1,"changes":{"components":[{"id":"sidebar.session","states":["selected"],"styles":{"color":"#ffdb86"}}]}}
validate {"id":"night"}
preview  {"action":"preview","id":"night","scene":"sidebar"}
manage   {"action":"save","id":"night","baseRevision":2}
```

- `preview` 渲染的是宿主模拟场景，不是用户会话。用 `capabilities.scenes` 选择场景；`hitTest` 传 `x,y`，再按命中的组件 ID 查计算值。截图工具返回 `content` 中的文本和 `{type:"image",mimeType:"image/png",data:…}` 图像块，`data` 是纯 base64。面板仍收到原始 `image` data URL。
- **只有实际收到图像块才作视觉判断。** 无视觉模型可能只收到文本。宿主缺失、渲染失败或没有截图时返回 `visual:false` 和降级提示。明确说明限制，优先查计算值；不可用则用 `inspect/read`、`inspect/analyze`，区分静态诊断与宿主验证 `host.ok`。不要把未命中的组件当成已验证。
- `inspect/list`、`read`、`history`、`diff`（`from,to`）、`references`（`query`）只读。面板发来的选区用 `context` 和原始 `id` 获取，十分钟有效。`inspect`、`preview` 的只读动作声明为 plan-safe；计划模式下用 `inspect/analyze` 代替 `validate`。
- `changes` 是合并补丁，`null` 删除字段，数组是完整替换，先读已有规则。内置预设先 `edit/fork`，传原 `id` 与唯一的 `newId`。`assets/assets` 列出资源，`assets/importAsset` 传 `name,base64,license`，使用返回的 `theme-asset://` 引用。`manage/import` 传包名 `name` 和 `base64`；`export` 传 `id` 和 `format`（`project`、`plugin`、`css`），由用户选择目录。

## 分析、候选与组合

仅要求分析时只用只读工具。`validate` 或 `inspect/analyze` 不会写入建议。用户要求优化时，由 Agent 依据分析构造 `changes`，再调 `edit/optimize`，传 `id,baseRevision,changes`。工具对比 `before,after`，只在提案通过宿主校验且版本未变时写草稿；通过校验不代表对比度一定提高。

分别 fork 出 `a,b` 并编辑，按同一场景与尺寸截图，再比较：

```text
inspect {"action":"compare","id":"night","ids":["a","b"]}
edit    {"action":"merge","id":"night","baseRevision":2,"newId":"a","sourceRevision":3,"components":["sidebar.session"]}
```

`compare` 返回基准版本、1–8 个候选的版本、差异和对比度问题。`merge` 从 `newId` 复制所选组件全部规则及其共享样式，替换目标中同 ID 的规则；缺失组件或同名异值共享样式会拒绝合并。变量和 CSS 文件不会自动移植。合并第二个来源时更新目标版本。

## 多步事务与并发

1. `edit/begin` 传 `id,baseRevision`，记下 `transactionId,startRevision`。后续每步 `patch`、`optimize` 或 `merge` 带 `id,transactionId,baseRevision`，使用上一步返回的 `revision`。
2. 每步直接写入可预览的草稿，返回 `transaction`。用 `inspect/status` 传 `id,transactionId` 查询 `status,steps,revision,head`。反馈是逐次调用和查询，不是宿主推送。
3. `edit/commit` 传 `id,transactionId,baseRevision` 结束编辑，**不等于保存**。`edit/stop` 传 `id,transactionId` 阻止此事务继续写入，保留已做的更改。宿主取消本次调用也不自动撤销之前的步骤。
4. 要全部撤销，用 `edit/rollback` 传 `id,transactionId,baseRevision`，将草稿恢复到开始版本，保留历史，不移动保存或应用指针。事务绑定会话和项目，仅在当前插件实例有效，最多保留 64 条，优先移除已结束记录。重启后用 `history`、`diff` 核对，再 `edit/restore` 传当前 `baseRevision` 和目标 `revision`。
5. 普通 `patch` 允许不相交修改三方合并。事务遇到外部版本变化、保存或试用版本过期、`undo/redo/restore` 版本不符时返回 `CONFLICT`。检查 `revision,conflicts`，重读双方差异后再决定；不要自动用最新版本重试覆盖或回退。

## 权限与试用

`manage/save` 只保存指定草稿。仅在用户要求切换时调用 `manage` 传 `{"action":"trial","id":"night","baseRevision":2}`。宿主校验后发起保护试用，只有宿主返回 `confirmed:true` 才保留该快照；取消、超时、缺少试用能力都不能改用直接应用。模型传入 `confirmed` 无效。

兼容工具 `list`、`write` 使用同一项目库；已有自定义项目写入要传 `baseRevision`，`apply:true` 也只能发起试用。`import_image` 只用于用户指定的本地 PNG。宿主未提供可信删除确认回调，`delete` 返回 `CONFIRMATION_REQUIRED`，不会删除项目或清理图片，请用户自行在面板确认操作。高风险工具授权不等于确认删除。
