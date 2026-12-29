import { LoaderCircle, TriangleAlert, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffectiveTokens } from "@/features/preview/use-effective-tokens";
import { CanvasStage } from "@/features/v2/CanvasStage";
import { Inspector } from "@/features/v2/Inspector";
import { LeftColumn } from "@/features/v2/LeftColumn";
import { V2Topbar } from "@/features/v2/V2Topbar";
import { Resizer } from "@/features/v2/controls";
import { useLayoutBucket, useLiveLayoutLifecycle } from "@/features/v2/live-layout";
import { useEditorSessionSync } from "@/features/v2/use-editor-session";
import { imageUrl } from "@/lib/bridge";
import * as core from "@/lib/theme-model";
import type { RightTab } from "@/lib/v2-types";
import * as v2 from "@/lib/v2-utils";
import { cn } from "@/lib/utils";
import { themeBase, useStudio } from "@/store/studio-store";

const DEFAULT_LEFT = 252;
const DEFAULT_RIGHT = 372;

export function Workbench() {
  const s = useStudio();
  const draft = s.draft;
  const base = draft ? themeBase(draft) : "dark";
  const emptyRef = useRef<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const trialPending = useStudio((state) =>
    state.transactions.some((tx) => tx.kind === "trial" && tx.status === "pending"),
  );
  const trialTitle = useStudio((state) => {
    const tx = state.transactions.find(
      (item) => item.kind === "trial" && item.status === "pending",
    );
    return tx?.title ?? "";
  });

  // Q83：按工坊自身可用宽度分档（1200 / 900 / 600）。
  const bucket = useLayoutBucket(rootRef);
  const compact = bucket === "compact";
  // L05/L08：进入编辑布局；store 里出现 trial pending 事务（任意入口）→ 临时紧凑试用布局，
  // 事务结束（确认 / 取消 / 超时 / 失败）→ 恢复编辑布局。
  useLiveLayoutLifecycle(trialPending);

  // L07：跨窗口编辑器状态持久化与恢复（仅编辑器 UI 偏好，不碰实时画布内部状态）。
  const ready = Boolean(s.loaded && s.v2Available === true && draft);
  const flushEditorSession = useEditorSessionSync({ ready });

  // 紧凑布局下左右栏改成互斥抽屉，不改变 store 里的列宽偏好。
  const [compactPanel, setCompactPanel] = useState<"left" | "right" | null>(null);
  const compactPanelRef = useRef<"left" | "right" | null>(compactPanel);
  compactPanelRef.current = compactPanel;

  useEffect(() => {
    if (bucket !== "compact" || trialPending) setCompactPanel(null);
  }, [bucket, trialPending]);
  useEffect(() => {
    if (compactPanel === "left" && !s.libraryOpen) setCompactPanel(null);
    else if (compactPanel === "right" && !s.rightOpen) setCompactPanel(null);
  }, [compactPanel, s.libraryOpen, s.rightOpen]);

  const compactVisible: "left" | "right" | "none" =
    bucket === "compact" && !trialPending && compactPanel === "left" && s.libraryOpen
      ? "left"
      : bucket === "compact" && !trialPending && compactPanel === "right" && s.rightOpen
        ? "right"
        : "none";

  const lastOpenedPanel = useRef<"left" | "right" | null>(null);
  useEffect(() => {
    if (compactVisible === "none") {
      lastOpenedPanel.current = null;
      return;
    }
    if (lastOpenedPanel.current === compactVisible) return;
    lastOpenedPanel.current = compactVisible;
    const selector =
      compactVisible === "left"
        ? '.v2-workspace > aside:not([aria-label="检查器"])'
        : '.v2-workspace > aside[aria-label="检查器"]';
    const panel = rootRef.current?.querySelector<HTMLElement>(selector);
    const target = panel?.querySelector<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    target?.focus({ preventScroll: true });
  }, [compactVisible]);

  const toggleLeft = () => {
    if (trialPending) return;
    if (bucket === "compact") {
      if (compactPanel === "left") {
        setCompactPanel(null);
      } else {
        if (!s.libraryOpen) s.setLibraryOpen(true);
        setCompactPanel("left");
      }
      return;
    }
    s.setLibraryOpen(!s.libraryOpen);
  };

  const toggleRight = () => {
    if (trialPending) return;
    if (bucket === "compact") {
      if (compactPanel === "right") {
        setCompactPanel(null);
      } else {
        if (!s.rightOpen) s.setRightOpen(true);
        setCompactPanel("right");
      }
      return;
    }
    s.setRightOpen(!s.rightOpen);
  };

  const openInspector = (tab: RightTab) => {
    if (trialPending) return;
    if (bucket === "compact") {
      if (!s.rightOpen) s.setRightOpen(true);
      setCompactPanel("right");
    }
    s.setRightTab(tab);
  };

  // The detached contrast probe only inherits root declarations. Neither the
  // live canvas's component rules nor raw files belong in the editor document.
  const probeTheme = useMemo(() => (draft ? { ...draft, components: [], files: {} } : null), [draft]);
  const css = useMemo(() => {
    if (!probeTheme) return "";
    return v2.compileTheme(probeTheme, {
      rootSelector: `.pv-root[data-theme="${base}"]`,
      resolveImage: (image) => imageUrl(image.image ?? "", s.images, s.previewData, s.pluginId),
    }).css;
  }, [probeTheme, base, s.images, s.previewData, s.pluginId]);

  const effective = useEffectiveTokens(
    emptyRef,
    [css],
    base,
  );
  const worst = useMemo(() => {
    const rows = Object.keys(effective).length ? core.audit(effective) : [];
    return rows.length ? core.worstRatio(rows) : 0;
  }, [effective]);

  // 轮询 / 聚焦同步：外部（AI 工具或其它窗口）改了主题时刷新草稿；有本地未提交修改时不静默覆盖。
  useEffect(() => {
    if (!s.v2Available) return;
    const tick = () => {
      if (document.visibilityState === "visible") void useStudio.getState().refreshV2("定时同步");
    };
    const timer = window.setInterval(tick, 5000);
    const onFocus = () => void useStudio.getState().refreshV2("窗口聚焦");
    const onVisible = () => {
      if (document.visibilityState === "visible") void useStudio.getState().refreshV2("页面可见");
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [s.v2Available]);

  // 全局快捷键（输入框 / CodeMirror 聚焦时让编辑器自己处理）
  useEffect(() => {
    const isEditing = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el || typeof el.closest !== "function") return false;
      if (el.closest(".cm-editor")) return true;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const state = useStudio.getState();
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const busy = state.transactions.some(
        (tx) => tx.kind === "trial" && tx.status === "pending",
      );
      if (event.key === "Escape" && compactPanelRef.current) {
        event.preventDefault();
        setCompactPanel(null);
        return;
      }
      if (mod && key === "s") {
        event.preventDefault();
        if (!busy) void state.saveV2();
        return;
      }
      if (mod && key === "r") {
        if (busy) return;
        event.preventDefault();
        const input = document.querySelector<HTMLInputElement>("[data-theme-name]");
        input?.focus();
        input?.select();
        return;
      }
      if (isEditing(event.target)) return;
      if (busy) {
        if (mod && (key === "z" || key === "y" || key === "v")) event.preventDefault();
        return;
      }
      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
        return;
      }
      if (mod && key === "y") {
        event.preventDefault();
        state.redo();
        return;
      }
      if (mod && key === "c") {
        if (window.getSelection()?.toString()) return;
        if (state.primary) {
          event.preventDefault();
          state.copyStyles();
        }
        return;
      }
      if (mod && key === "v") {
        if (state.styleClipboard && state.primary) {
          event.preventDefault();
          state.pasteStyles();
        }
        return;
      }
      if (event.key === "Escape") {
        if (state.selection.length) {
          event.preventDefault();
          state.clearSelection();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const statusText = s.conflict
    ? `版本冲突：${s.conflict.message} · 本地草稿已保留`
    : s.syncing === "saving"
      ? "正在保存主题…"
      : s.status || "就绪";

  const leftOpenForTopbar = bucket === "compact" ? compactVisible === "left" : s.libraryOpen;
  const rightOpenForTopbar = bucket === "compact" ? compactVisible === "right" : s.rightOpen;

  return (
    <TooltipProvider>
      <div
        ref={rootRef}
        className={cn(
          "v2-workbench flex h-screen flex-col overflow-hidden bg-background text-ink",
        )}
        data-v2-layout={bucket}
        data-v2-trial={trialPending ? "pending" : "idle"}
        data-v2-panel={compactVisible}
      >
        <V2Topbar
          worst={worst}
          bucket={bucket}
          trialPending={trialPending}
          leftOpen={leftOpenForTopbar}
          rightOpen={rightOpenForTopbar}
          onToggleLeft={toggleLeft}
          onToggleRight={toggleRight}
          onOpenInspector={openInspector}
          onBeforeSurfaceChange={flushEditorSession}
        />

        {s.demo ? (
          <div className="flex flex-none items-center gap-2 border-b border-line bg-tile px-3 py-1 text-ui-2xs text-muted">
            <TriangleAlert className="size-3 flex-none text-warning" />
            <span className="truncate">
              演示模式 · 未连接宿主：当前是内存里的演示数据（不会写入任何文件）；真实面板会由宿主注入 pluginBridge 并调用 studio.v2。
            </span>
          </div>
        ) : null}

        {s.conflict ? (
          <div role="alert" className="flex flex-none flex-wrap items-center gap-2 border-b border-line bg-danger/10 px-3 py-1.5 text-ui-2xs text-danger">
            <TriangleAlert className="size-3.5 flex-none" />
            <span className="max-h-16 min-w-40 flex-1 overflow-auto break-all" title={s.conflict.message}>
              版本冲突：{s.conflict.message} · 本地草稿已保留，请选择同步方式
            </span>
            {s.remoteUpdate && <>
              <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => void s.chooseConflict('local')}>
                冲突项用本地
              </Button>
              <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => void s.chooseConflict('remote')}>
                冲突项用外部
              </Button>
            </>}
            <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => void s.resolveConflictReload()}>
              放弃本地并同步
            </Button>
            <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => void s.resolveConflictOverwrite()}>
              重试合并
            </Button>
          </div>
        ) : null}

        {s.syncing === 'error' && !s.remoteUpdate ? (
          <div role="alert" className="flex flex-none items-center gap-2 border-b border-line bg-warning/10 px-3 py-1.5 text-ui-2xs text-warning">
            <span className="min-w-0 flex-1 truncate" title={s.status}>同步失败，本地草稿已保留。{s.status}</span>
            <Button variant="ghost" size="sm" onClick={() => void s.saveV2()}>重试保存</Button>
            <Button variant="ghost" size="sm" onClick={() => void s.resolveConflictReload()}>放弃本地并同步</Button>
          </div>
        ) : null}

        {!s.conflict && s.remoteUpdate ? (
          <div role="status" className="flex flex-none items-center gap-2 border-b border-line bg-warning/10 px-3 py-1.5 text-ui-2xs text-warning">
            <TriangleAlert className="size-3.5 flex-none" />
            <span className="min-w-0 flex-1 truncate">
              检测到外部更新 r{s.remoteUpdate.revision}，本地有未提交修改（不会静默覆盖）
            </span>
            <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => void s.syncRemoteUpdate()}>
              合并本地修改
            </Button>
            <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => void s.resolveConflictReload()}>
              放弃本地并同步
            </Button>
          </div>
        ) : null}

        {s.session.stopped ? (
          <div role="status" className="flex flex-none items-center gap-2 border-b border-line bg-tile px-3 py-1 text-ui-2xs text-muted">
            <X className="size-3 flex-none" />
            <span className="min-w-0 flex-1 truncate">已停止自动同步（外部修改不会刷新，本地草稿保留）</span>
            <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => s.resumeSession()}>
              恢复同步
            </Button>
            <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => void s.rollbackSession()}>
              整体回退
            </Button>
          </div>
        ) : null}

        {trialPending ? (
          <div
            role="status"
            aria-live="polite"
            className="v2-trial-bar flex flex-none items-center gap-2 border-b border-line bg-warning/10 px-2.5 py-1 text-ui-2xs text-warning"
          >
            <LoaderCircle className="v2-spin size-3 flex-none" />
            <span className="min-w-0 flex-1 truncate text-ink-2" title={trialTitle || "正在试用"}>
              <b className="font-semibold text-ink">试用中</b>
              {trialTitle ? ` · ${trialTitle}` : ""}
              {compact ? null : " · 取消或 15 秒超时自动恢复；保留请使用宿主确认窗口"}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-5.5 flex-none px-1.5 text-ui-2xs"
              disabled={!draft}
              onClick={() => void s.copyCss()}
            >
              复制 CSS
            </Button>
          </div>
        ) : null}

        <div
          className="v2-workspace relative flex min-h-0 flex-1"
          aria-busy={trialPending || undefined}
          inert={trialPending || undefined}
        >
          <LeftColumn />
          {s.libraryOpen ? (
            <div className="v2-resizer-slot v2-resizer-slot-left flex">
              <Resizer
                side="left"
                width={s.leftWidth}
                min={196}
                max={380}
                onWidth={s.setLeftWidth}
                onReset={() => s.setLeftWidth(DEFAULT_LEFT)}
              />
            </div>
          ) : null}
          {s.preview.status === 'error' ? (
            <section role="alert" className="flex min-w-0 flex-1 flex-col items-center justify-center gap-3 p-4 text-center text-ui-sm text-muted">
              <p className="break-all">{s.preview.error}</p>
              <Button size="sm" onClick={() => void s.checkPreview()}>重新检测实时画布</Button>
            </section>
          ) : <CanvasStage />}
          {s.rightOpen ? (
            <div className="v2-resizer-slot v2-resizer-slot-right flex">
              <Resizer
                side="right"
                width={s.rightWidth}
                min={300}
                max={600}
                onWidth={s.setRightWidth}
                onReset={() => s.setRightWidth(DEFAULT_RIGHT)}
              />
            </div>
          ) : null}
          <Inspector />
          {compactVisible !== "none" ? (
            <div
              className="v2-drawer-scrim"
              aria-hidden="true"
              onClick={() => setCompactPanel(null)}
            />
          ) : null}
        </div>

        <footer
          role="status"
          className={cn(
            "flex h-7 flex-none items-center gap-2 border-t border-line px-3 text-ui-2xs",
            s.statusError || s.conflict ? "text-danger" : "text-faint",
          )}
        >
          <span className="min-w-0 flex-1 truncate" title={statusText}>
            {statusText}
          </span>
          {s.demo ? <span className="flex-none text-warning">演示数据</span> : null}
          {s.syncing === "patching" || s.syncing === "saving" ? (
            <span className="flex flex-none items-center gap-1">
              <LoaderCircle className="v2-spin size-2.5" />
              {s.syncing === "saving" ? "保存中" : "同步中"}
            </span>
          ) : null}
          <span className="flex-none font-mono">r{s.revision}</span>
          {compact ? null : (
            <span className="hidden flex-none sm:inline">Ctrl/⌘+S 保存 · Z 撤销 · C/V 样式</span>
          )}
        </footer>

        <Toaster />
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </div>
    </TooltipProvider>
  );
}
