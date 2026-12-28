/**
 * 面板位置与布局切换的纯协议逻辑（不依赖 React / DOM / 路径别名，便于单元测试）。
 *
 * 窗口分离只走宿主新契约：
 *  - `view.setPlacement`（{ placement: "detached" | "docked" }，必须由可信点击直接调用）
 *  - 宿主回发 `view:placement`（{ placement }）
 * 其他工作面板布局（focus / split / exit / edit / trial）仍走 `view.setLayout`。
 */

/** 当前面板是停靠视图还是独立窗口（`widget` 是宿主浮窗，不算独立工作窗口）。 */
export type PanelSurface = "docked" | "detached" | "widget";

/** 移出 / 停靠请求的目标位置。 */
export type PanelPlacement = "docked" | "detached";

export const PANEL_SHAPE_ATTRIBUTE = "data-pi-plugin-panel-shape";

export function isPanelPlacement(value: unknown): value is PanelPlacement {
  return value === "docked" || value === "detached";
}

export function surfaceFromShape(shape: string | null | undefined): PanelSurface {
  if (shape === "panel") return "detached";
  if (shape === "widget") return "widget";
  return "docked";
}

/** 按钮点击时应该请求的目标位置：独立窗口要停靠，其余要移出。 */
export function placementToggleForSurface(surface: PanelSurface): PanelPlacement {
  return surface === "detached" ? "docked" : "detached";
}

/** 解析宿主 `view:placement` 事件载荷；非法或缺失时返回 null。 */
export function placementFromEvent(payload: unknown): PanelPlacement | null {
  if (!payload || typeof payload !== "object") return null;
  const placement = (payload as { placement?: unknown }).placement;
  return isPanelPlacement(placement) ? placement : null;
}

export function isLayoutUnsupportedMessage(message: string): boolean {
  return /expected focus|unsupported work panel layout|INVALID_ARGUMENT.*(layout|mode|placement)|unsupported panel channel|not supported|不支持/i.test(
    message,
  );
}

export function layoutErrorMessage(
  _mode: "focus" | "split" | "exit" | "edit" | "trial",
  error: string,
): string {
  if (isLayoutUnsupportedMessage(error)) return "当前宿主不支持该工作面板布局";
  return `布局切换失败：${error}`;
}

export function placementErrorMessage(placement: PanelPlacement, error: string): string {
  if (isLayoutUnsupportedMessage(error)) {
    if (placement === "detached") return "当前宿主不支持移出为独立窗口，请更新 PI-Desktop";
    return "当前宿主不支持停靠回工作面板，请更新 PI-Desktop";
  }
  return `窗口切换失败：${error}`;
}
