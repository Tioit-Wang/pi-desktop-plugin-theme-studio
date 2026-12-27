/**
 * 把 editor-session 快照接到工坊 store 上：首次就绪时恢复一次，之后只订阅
 * 编辑器界面字段的变化并合并写入（防抖 + 页面隐藏/离开时立即落盘）。
 *
 * 这里只读写 store 的编辑器 UI 字段，不碰预览结果、草稿内容、历史事务，
 * 也不触碰实时画布自己的内部状态。
 */
import { useCallback, useEffect, useRef } from "react";

import {
  captureEditorSession,
  readEditorSession,
  sameEditorSessionSource,
  writeEditorSession,
  type EditorSessionSnapshot,
  type EditorSessionSource,
} from "@/features/v2/editor-session";
import { FALLBACK_CATALOG, SCENES } from "@/lib/v2-types";
import { useStudio } from "@/store/studio-store";

type StudioState = ReturnType<typeof useStudio.getState>;

function sourceFromState(state: StudioState): EditorSessionSource {
  return {
    themeId: state.draft?.id ?? "",
    rightTab: state.rightTab,
    propsMode: state.propsMode,
    rightOpen: state.rightOpen,
    libraryOpen: state.libraryOpen,
    mode: state.mode,
    zoom: state.zoom,
    scene: state.scene,
    sceneWidth: state.sceneWidth,
    sceneHeight: state.sceneHeight,
    leftWidth: state.leftWidth,
    rightWidth: state.rightWidth,
    activeFile: state.activeFile,
    editorSelection: state.editorSelection,
    selection: state.selection,
    primary: state.primary,
    selectedStates: state.selectedStates,
  };
}

/**
 * 把快照应用到 store。主题相关内容（选区、源码文件/行号、预览场景与尺寸）
 * 只在快照来自同一主题时恢复；界面偏好（检查器标签、列宽、开关、模式）总是恢复。
 */
export function applyEditorSession(snapshot: EditorSessionSnapshot): boolean {
  const initial = useStudio.getState();
  if (!initial.draft) return false;
  const scoped = !snapshot.themeId || snapshot.themeId === initial.draft.id;

  if (snapshot.leftWidth !== undefined) initial.setLeftWidth(snapshot.leftWidth);
  if (snapshot.rightWidth !== undefined) initial.setRightWidth(snapshot.rightWidth);
  if (snapshot.mode) initial.setMode(snapshot.mode);
  if (snapshot.zoom !== undefined) initial.setZoom(snapshot.zoom);

  if (scoped) {
    if (snapshot.scene && SCENES.some((scene) => scene.id === snapshot.scene)) {
      initial.setScene(snapshot.scene);
    }
    if (snapshot.sceneWidth !== undefined && snapshot.sceneHeight !== undefined) {
      initial.setSceneSize(snapshot.sceneWidth, snapshot.sceneHeight);
    }

    const known = new Set<string>();
    for (const entry of FALLBACK_CATALOG) known.add(entry.id);
    for (const entry of initial.catalog) known.add(entry.id);
    const selection = (snapshot.selection ?? []).filter((id) => known.has(id)).slice(0, 24);
    if (selection.length) {
      initial.selectComponents(selection);
      const afterSelect = useStudio.getState();
      const primary =
        snapshot.primary && selection.includes(snapshot.primary)
          ? snapshot.primary
          : afterSelect.primary;
      if (primary && afterSelect.primary !== primary) afterSelect.setPrimary(primary);
      const afterPrimary = useStudio.getState();
      if (afterPrimary.primary && snapshot.selectedStates?.length) {
        afterPrimary.setSelectedStates(snapshot.selectedStates);
      }
    }

    const files = useStudio.getState().draft?.files ?? {};
    if (
      snapshot.activeFile &&
      Object.prototype.hasOwnProperty.call(files, snapshot.activeFile)
    ) {
      useStudio.getState().setActiveFile(snapshot.activeFile);
    }
  }

  if (snapshot.propsMode) useStudio.getState().setPropsMode(snapshot.propsMode);
  if (snapshot.rightTab) useStudio.getState().setRightTab(snapshot.rightTab);
  if (snapshot.libraryOpen !== undefined) useStudio.getState().setLibraryOpen(snapshot.libraryOpen);
  if (snapshot.rightOpen !== undefined) useStudio.getState().setRightOpen(snapshot.rightOpen);

  const finalState = useStudio.getState();
  if (
    scoped &&
    snapshot.editorLine &&
    snapshot.editorLine >= 1 &&
    finalState.activeFile &&
    finalState.activeFile === snapshot.activeFile
  ) {
    finalState.setEditorSelection({
      file: finalState.activeFile,
      text: "",
      line: snapshot.editorLine,
    });
    if (finalState.rightTab === "code" && finalState.rightOpen) {
      // 恢复源码光标所在行（列信息不在 store 中，只能恢复到行级）。
      finalState.requestEditorJump(finalState.activeFile, snapshot.editorLine);
    }
  }
  return true;
}

/**
 * ready 变为 true（主题草稿已就绪）后恢复一次跨窗口快照，并持续合并保存。
 * 返回值是立即落盘函数，用于移出 / 停靠前确保状态已经写到共享存储。
 */
export function useEditorSessionSync({ ready }: { ready: boolean }): () => void {
  const hydrated = useRef(false);
  const lastWritten = useRef("");
  const timer = useRef(0);
  const pendingWrite = useRef(false);
  const flushRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!ready) return;

    const writeNow = () => {
      if (timer.current) {
        window.clearTimeout(timer.current);
        timer.current = 0;
      }
      pendingWrite.current = false;
      const snapshot = captureEditorSession(sourceFromState(useStudio.getState()));
      const serialized = JSON.stringify(snapshot);
      if (serialized === lastWritten.current) return;
      lastWritten.current = serialized;
      writeEditorSession(snapshot);
    };

    const flushNow = () => {
      try {
        writeNow();
      } catch {
        /* 存储失败不阻断工坊 */
      }
    };
    flushRef.current = flushNow;

    if (!hydrated.current) {
      hydrated.current = true;
      const stored = readEditorSession();
      if (stored) {
        try {
          applyEditorSession(stored);
        } catch {
          /* 恢复失败不阻断工坊；保留当前状态 */
        }
      }
      // 首次落一份规范化后的基线（也确保紧接的移出能拿到最新状态）。
      const baseline = captureEditorSession(sourceFromState(useStudio.getState()));
      lastWritten.current = stored ? JSON.stringify(stored) : "";
      const baselineText = JSON.stringify(baseline);
      if (baselineText !== lastWritten.current) {
        lastWritten.current = baselineText;
        writeEditorSession(baseline);
      }
    }

    const unsubscribe = useStudio.subscribe((state, previous) => {
      const next = sourceFromState(state);
      const prev = sourceFromState(previous);
      if (sameEditorSessionSource(next, prev)) return;
      pendingWrite.current = true;
      if (timer.current) return;
      timer.current = window.setTimeout(() => {
        timer.current = 0;
        if (pendingWrite.current) flushNow();
      }, 180);
    });

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushNow();
    };
    const onPageHide = () => flushNow();
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (timer.current) {
        window.clearTimeout(timer.current);
        timer.current = 0;
      }
      unsubscribe();
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
      flushNow();
    };
  }, [ready]);

  return useCallback(() => {
    try {
      flushRef.current();
    } catch {
      /* 忽略存储异常 */
    }
  }, []);
}
