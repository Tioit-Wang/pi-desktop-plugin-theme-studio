/**
 * 工坊与宿主之间的实时布局衔接。
 *
 * 窗口分离与布局切换是两条独立通道：
 *  - `view.setPlacement`（{ placement: "detached" | "docked" }）：移出独立窗口 / 停靠回工作面板。
 *    宿主只接受可信点击内的直接调用，且回发 `view:placement`（{ placement }）。
 *  - `view.setLayout`（沿用原 { mode } 调用格式）：
 *    - edit：进入 / 恢复编辑布局（宿主负责隐藏宿主左栏、保留对话与记忆编辑宽度）
 *    - trial：临时收缩（停靠）或最小化并前置宿主（独立窗口）
 *    - focus / split / exit：旧宿主已有的布局切换，保持兼容
 *
 * 页面不自行写宿主面板宽度，也不自行决定首次对话区宽度；这些都由宿主负责。
 * 独立窗口 / 停靠视图的身份由宿主 preload 写入的
 * data-pi-plugin-panel-shape 与 view:placement 事件共同提供（ui.panel 独立冷启动
 * 时属性为 panel，映射为 detached）。
 */
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

import { bridge } from "@/lib/bridge";
import { errorMessage, setPanelLayout } from "@/lib/v2-bridge";
import {
  PANEL_SHAPE_ATTRIBUTE,
  isLayoutUnsupportedMessage,
  layoutErrorMessage,
  placementErrorMessage,
  placementFromEvent,
  placementToggleForSurface,
  surfaceFromShape,
  type PanelPlacement,
  type PanelSurface,
} from "./panel-placement";

export type { PanelPlacement, PanelSurface };
export {
  isLayoutUnsupportedMessage,
  layoutErrorMessage,
  placementErrorMessage,
  placementToggleForSurface,
};

export type LiveLayoutMode = Parameters<typeof setPanelLayout>[0];

/** Q83：按工坊可用宽度划分的响应式档位。 */
export type LayoutBucket = "wide" | "left-float" | "both-float" | "compact";

export type LayoutRequestResult =
  | { ok: true }
  | { ok: false; error: string; unsupported: boolean };

function readPanelSurface(): PanelSurface {
  if (typeof document === "undefined") return "docked";
  return surfaceFromShape(document.documentElement?.getAttribute(PANEL_SHAPE_ATTRIBUTE));
}

let currentSurface: PanelSurface = readPanelSurface();
let surfaceListening = false;
const surfaceListeners = new Set<() => void>();

function publishSurface(next: PanelSurface): void {
  if (next === currentSurface) return;
  currentSurface = next;
  for (const listener of [...surfaceListeners]) listener();
}

function ensureSurfaceListener(): void {
  if (surfaceListening || typeof window === "undefined") return;
  surfaceListening = true;
  try {
    bridge?.on("view:placement", (payload) => {
      const placement = placementFromEvent(payload);
      if (placement) {
        publishSurface(placement);
        return;
      }
      publishSurface(readPanelSurface());
    });
  } catch {
    /* 旧宿主没有该事件：退回属性观察。 */
  }
  if (typeof MutationObserver !== "undefined" && document.documentElement) {
    new MutationObserver(() => publishSurface(readPanelSurface())).observe(
      document.documentElement,
      { attributes: true, attributeFilter: [PANEL_SHAPE_ATTRIBUTE] },
    );
  }
}

function subscribeSurface(listener: () => void): () => void {
  ensureSurfaceListener();
  surfaceListeners.add(listener);
  return () => {
    surfaceListeners.delete(listener);
  };
}

/** 当前面板是停靠视图还是独立窗口（响应宿主 view:placement 与形态属性）。 */
export function usePanelSurface(): PanelSurface {
  return useSyncExternalStore(subscribeSurface, () => currentSurface, () => "docked");
}

export async function requestLiveLayout(mode: LiveLayoutMode): Promise<LayoutRequestResult> {
  try {
    await setPanelLayout(mode);
    return { ok: true };
  } catch (error) {
    const message = errorMessage(error);
    return { ok: false, error: message, unsupported: isLayoutUnsupportedMessage(message) };
  }
}

export function layoutBucketForWidth(width: number): LayoutBucket {
  const value = Number.isFinite(width) ? width : 1200;
  if (value >= 1200) return "wide";
  if (value >= 900) return "left-float";
  if (value >= 600) return "both-float";
  return "compact";
}

/** 观察工坊容器自身宽度（而不是浏览器窗口），阈值：1200 / 900 / 600。 */
export function useLayoutBucket(ref: RefObject<HTMLElement | null>): LayoutBucket {
  const [bucket, setBucket] = useState<LayoutBucket>(() =>
    typeof window === "undefined"
      ? "wide"
      : layoutBucketForWidth(ref.current?.clientWidth ?? window.innerWidth),
  );
  useEffect(() => {
    const measure = () => {
      const element = ref.current;
      const width = element ? element.clientWidth : window.innerWidth;
      const next = layoutBucketForWidth(width);
      setBucket((previous) => (previous === next ? previous : next));
    };
    measure();
    const element = ref.current;
    const observer =
      typeof ResizeObserver !== "undefined" && element ? new ResizeObserver(measure) : null;
    if (element && observer) observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [ref]);
  return bucket;
}

/**
 * 以 store 里的 trial pending 事务为唯一依据进入 / 退出试用布局。
 * 这样顶栏、左栏右键菜单、AI 工具（applyCurrent）等所有入口都会走同一条链路。
 */
export function useLiveLayoutLifecycle(trialPending: boolean): void {
  const lastSent = useRef<boolean | null>(null);
  useEffect(() => {
    let disposed = false;
    const send = () => {
      if (lastSent.current === trialPending) return;
      lastSent.current = trialPending;
      void requestLiveLayout(trialPending ? "trial" : "edit").then(result => {
        if (!result.ok && !disposed && lastSent.current === trialPending) lastSent.current = null;
      });
    };
    const off = bridge?.on('view:visible', payload => {
      if ((payload as { visible?: boolean })?.visible) send();
    });
    send();
    return () => { disposed = true; off?.(); };
  }, [trialPending]);
}
