import { canvasCommand, selectedKind, useLive } from '@/lib/live-canvas';
import { create } from "zustand";

import {
  errorMessage,
  normalizeAssets,
  normalizeSnapshot,
  setPanelLayout,
  submitDesignContext,
  v2Assets,
  v2Context,
  v2Create,
  v2Export,
  v2Fork,
  v2History,
  v2Import,
  v2ImportAsset,
  v2Patch,
  v2Read,
  v2Restore,
  v2Save,
  v2Trial,
} from "@/lib/v2-bridge";
import * as v2 from "@/lib/v2-utils";
import type {
  AssetEntry,
  Bound,
  Candidate,
  CatalogEntry,
  CollabMode,
  ComponentRule,
  HistoryEntry,
  InspectData,
  RightTab,
  SessionState,
  ThemeV2,
  TxEntry,
} from "@/lib/v2-types";
import { FALLBACK_CATALOG, SCENES } from "@/lib/v2-types";
import {
  asImages,
  asOrphans,
  asThemes,
  detail,
  imageUrl,
  invoke,
  on,
} from "@/lib/bridge";
import * as core from "@/lib/theme-model";
import { humanSize } from "@/lib/format";
import { tryCapturePreview } from "@/lib/preview-shot";
import type {
  ImageEntry,
  LibraryResponse,
  OrphanImage,
  PaneId,
  PreviewView,
  RuntimeApi,
  SidebarImage,
  Surface,
  Theme,
  ThemeBase,
  Zoom,
} from "@/lib/types";

/** 改动落盘前的防抖窗口：一次连续拖动只注册一次。 */
export const SAVE_DEBOUNCE_MS = 600;

export const PANE_TITLES: Record<PaneId, string> = {
  region: "区域",
  token: "Token",
  images: "图片",
  audit: "检查",
};

export function isValidThemeId(id: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(id);
}

/** 提示的三种语气。 */
export type ToastKind = "success" | "error" | "info";

/**
 * 一条提示。
 *
 * 同一 key 的提示互相替换：「正在导出…」原地变成「已导出…」，而不是叠两条。
 */
export type Toast = {
  id: string;
  key: string;
  kind: ToastKind;
  title: string;
  detail?: string;
  /** detail 是路径这类内容时用等宽字体。 */
  mono?: boolean;
  action?: { label: string; run: () => void };
};

export type ToastInput = Omit<Toast, "id" | "key"> & { key?: string };

/** 自动消失的时间：成功/信息看清楚就够，失败留久一点（都能手动关）。 */
const TOAST_TTL: Record<ToastKind, number> = { success: 6000, info: 4500, error: 12000 };

/** 同时最多挂几条，再多就把最老的挤掉。 */
const TOAST_LIMIT = 4;

let toastSeq = 0;
const toastTimers = new Map<string, number>();

type StudioState = {
  /* ---- 库与进程数据 ---- */
  loading: boolean;
  loaded: boolean;
  pluginId: string;
  themes: Theme[];
  active: string;
  applied: string;
  registered: string[];
  images: ImageEntry[];
  orphans: OrphanImage[];
  previewData: Record<string, string>;
  defaults: { dark: Record<string, string>; light: Record<string, string> };
  runtimeApi: RuntimeApi;

  /* ---- 界面 ---- */
  filter: string;
  region: string;
  pane: PaneId | null;
  lastPane: PaneId;
  libraryOpen: boolean;
  view: PreviewView;
  zoom: Zoom;
  status: string;
  statusError: boolean;
  /** 悬浮提示：动作的结果要看得见，而不是只在底部那行小字里换句话。 */
  toasts: Toast[];

  /* ---- v2 项目与工作台 ---- */
  v2Available: boolean | null;
  v2Error: string;
  demo: boolean;
  draft: ThemeV2 | null;
  saved: ThemeV2 | null;
  revision: number;
  dirty: boolean;
  syncing: "idle" | "patching" | "saving" | "error" | "conflict";
  conflict: { message: string } | null;
  remoteUpdate: { revision: number; draft: ThemeV2; saved: ThemeV2 } | null;
  catalog: CatalogEntry[];
  selection: string[];
  primary: string | null;
  selectedStates: string[];
  hoverComponent: string | null;
  mode: "design" | "interact";
  scene: string;
  sceneWidth: number;
  sceneHeight: number;
  preview: {
    status: "idle" | "loading" | "ready" | "fallback" | "error";
    image: string;
    bounds: Bound[];
    error: string;
    at: number;
  };
  inspect: { status: "idle" | "loading" | "ready" | "error"; data: InspectData | null; error: string };
  rightTab: RightTab;
  propsMode: "component" | "region";
  leftWidth: number;
  rightWidth: number;
  rightOpen: boolean;
  flash: { id: string; nonce: number } | null;
  history: HistoryEntry[];
  historyLoading: boolean;
  historyError: string;
  activeFile: string;
  editorSelection: { file: string; text: string; line: number } | null;
  editorJump: { file: string; line: number; nonce: number } | null;
  undoStack: ThemeV2[];
  redoStack: ThemeV2[];
  styleClipboard: ComponentRule[] | null;
  candidates: Candidate[];
  comparison: { id: string; name: string; theme: ThemeV2 } | null;
  transactions: TxEntry[];
  collabMode: CollabMode;
  collabInstruction: string;
  session: SessionState;
  assets: AssetEntry[];
  assetsLoading: boolean;
  assetsError: string;

  /* ---- 动作 ---- */
  load: () => Promise<void>;
  setStatus: (text: string, isError?: boolean, options?: { toast?: boolean }) => void;
  pushToast: (toast: ToastInput, options?: { ttl?: number | null }) => void;
  dismissToast: (id: string) => void;
  /** 把一段文本放进剪贴板，并把结果作为提示说出来（导出成功的路径按钮用它）。 */
  copyPath: (path: string) => Promise<void>;

  setFilter: (value: string) => void;
  setLibraryOpen: (open: boolean) => void;
  setView: (view: PreviewView) => void;
  setZoom: (zoom: Zoom) => void;
  openPane: (id: PaneId) => void;
  closePane: () => void;

  selectTheme: (id: string) => Promise<void>;
  applyCurrent: () => Promise<void>;
  newTheme: () => void;
  duplicateTheme: (id: string) => void;
  deleteTheme: (id: string) => void;
  rename: (label: string) => void;

  mutate: (mutator: (theme: Theme) => void) => void;
  commit: (mutator: (region: Surface) => void) => void;
  setToken: (key: string, value: string) => void;
  setSidebarImage: (image: SidebarImage) => void;
  revealUpper: () => void;

  push: (options?: { quiet?: boolean }) => Promise<void>;
  copyCss: () => Promise<void>;
  /** 导出当前主题为 zip（设计 + 图片 + 预览图 + CSS）。位置由用户在原生对话框里选。 */
  exportTheme: (shell: HTMLElement | null) => Promise<void>;
  /** 只导出预览图 PNG。 */
  exportPreview: (shell: HTMLElement | null) => Promise<void>;
  /** 导入一个导出包（zip 或解开的同名目录）。位置同样由用户选。 */
  importTheme: () => Promise<void>;

  pickRegion: (id: string) => void;
  /** 把当前设计用到的图片读成 data: URL 放进缓存（只读缺的那些）。 */
  prefetchImages: () => Promise<void>;
  refreshImages: () => Promise<void>;
  putImage: (file: File) => Promise<string | null>;
  removeImage: (id: string) => Promise<void>;
  pruneImages: () => Promise<void>;
  dropOrphan: (path: string) => Promise<void>;

  /* ---- v2 动作 ---- */
  setLeftWidth: (width: number) => void;
  setRightWidth: (width: number) => void;
  setRightOpen: (open: boolean) => void;
  setMode: (mode: "design" | "interact") => void;
  setScene: (scene: string) => void;
  setSceneSize: (width: number, height: number) => void;
  setRightTab: (tab: RightTab) => void;
  setPropsMode: (mode: "component" | "region") => void;
  selectComponent: (id: string, options?: { toggle?: boolean }) => void;
  selectComponents: (ids: string[]) => void;
  clearSelection: () => void;
  setPrimary: (id: string) => void;
  setSelectedStates: (states: string[]) => void;
  toggleState: (state: string) => void;
  setHoverComponent: (id: string | null) => void;
  locateComponent: (id: string) => void;
  selectLegacyRegion: (id: string) => void;
  applyDraft: (next: ThemeV2, options?: { undo?: boolean; schedule?: boolean }) => void;
  readV2: (id: string) => Promise<void>;
  flushPatch: () => Promise<void>;
  saveV2: (options?: { quiet?: boolean }) => Promise<boolean>;
  restoreV2: (revision: number) => Promise<void>;
  applySectionsFromHistory: (entry: HistoryEntry, sections: string[]) => Promise<void>;
  refreshHistory: () => Promise<void>;
  refreshV2: (reason?: string) => Promise<void>;
  resolveConflictReload: () => Promise<void>;
  resolveConflictOverwrite: () => Promise<void>;
  syncRemoteUpdate: () => void;
  schedulePreview: (delay?: number) => void;
  scheduleInspect: (delay?: number) => void;
  renderPreview: () => Promise<void>;
  renderInspect: () => Promise<void>;
  undo: () => void;
  redo: () => void;
  copyStyles: () => void;
  pasteStyles: () => void;
  setComponentStyle: (id: string, states: string[], property: string, value: string) => void;
  setComponentImportant: (id: string, states: string[], property: string, important: boolean) => void;
  setComponentMeta: (id: string, states: string[], patch: { kind?: string; shared?: string }) => void;
  resetComponent: (id: string, states?: string[]) => void;
  linkShared: (id: string, states: string[], name: string) => void;
  detachShared: (id: string, states: string[]) => void;
  setVariable: (key: string, value: string) => void;
  renameVariableKey: (oldKey: string, newKey: string) => void;
  deleteVariable: (key: string) => void;
  createShared: (name?: string) => void;
  setSharedStyle: (name: string, property: string, value: string) => void;
  renameShared: (oldName: string, newName: string) => void;
  deleteShared: (name: string) => void;
  setActiveFile: (file: string) => void;
  setEditorSelection: (selection: { file: string; text: string; line: number } | null) => void;
  requestEditorJump: (file: string, line: number) => void;
  setFileText: (name: string, text: string) => void;
  addFile: (name: string) => void;
  renameFile: (oldName: string, newName: string) => void;
  deleteFile: (name: string) => void;
  addCandidate: () => void;
  removeCandidate: (id: string) => void;
  renameCandidate: (id: string, name: string) => void;
  applyCandidate: (id: string) => void;
  applyThemeToDraft: (theme: ThemeV2, label: string) => void;
  setCollabMode: (mode: CollabMode) => void;
  setCollabInstruction: (text: string) => void;
  attachContext: (text: string, meta?: { title?: string; attachment?: object }) => Promise<boolean>;
  startSession: () => void;
  stopSession: () => void;
  resumeSession: () => void;
  rollbackSession: () => Promise<void>;
  clearTransactions: () => void;
  trialTheme: (id?: string) => Promise<void>;
  exportV2: (format: "plugin" | "css" | "project", variant?: 'dark' | 'light' | 'pair') => Promise<void>;
  setLayout: (mode: "focus" | "split" | "exit") => Promise<void>;
  refreshAssets: () => Promise<void>;
  importAssetFile: (file: File) => Promise<void>;
  importProjectFile: (file: File) => Promise<void>;
};

/* ---------------------------------------------------------------- 选择器 */

export function activeTheme(state: Pick<StudioState, "themes" | "active">): Theme | null {
  return state.themes.find((theme) => theme.id === state.active) ?? null;
}

/** 一份设计 = 主题里与设计有关的那部分（不含 id/label 这些元数据）。 */
export function designOf(theme: Theme | null) {
  return {
    tokens: theme?.tokens ?? {},
    sidebarImage: theme?.sidebarImage,
    regions: theme?.regions ?? {},
  };
}

export function themeBase(theme: Theme | null): ThemeBase {
  return theme?.base === "light" ? "light" : "dark";
}

export function overriddenCount(theme: Theme | null): number {
  return theme ? core.overriddenKeys(designOf(theme)).length : 0;
}

/** 列表缩略色：直接对该主题算一遍，不依赖当前选中项。 */
export function previewColors(
  theme: Pick<Theme, "base" | "tokens">,
  defaults: StudioState["defaults"],
): string[] {
  const base = themeBase(theme as Theme);
  const tokens = theme.tokens ?? {};
  const pick = (key: string): string => {
    const value = tokens[key];
    if (value) return value;
    const parsed = core.parseColor(defaults[base]?.[key]);
    if (!parsed) return "transparent";
    return parsed.a < 1 ? core.toHex8(parsed) : core.toHex(parsed);
  };
  return [pick("bg-under"), pick("bg-sidebar"), pick("accent"), pick("text-primary")];
}

/** 预览 CSS：与落盘注册共用 core.serialize，只是根选择器不同。 */
export function previewCss(
  theme: Theme | null,
  images: ImageEntry[],
  previewData: Record<string, string>,
  pluginId: string,
): string {
  return core.serialize(themeBase(theme), designOf(theme), {
    rootSelector: `.pv-root[data-theme="${themeBase(theme)}"]`,
    note: theme?.label ?? "",
    resolveImage: (image) => imageUrl(image.image ?? "", images, previewData, pluginId),
  });
}

/** 这份设计里用到的图片 id。 */
export function imageIdsIn(theme: Theme | null): string[] {
  if (!theme) return [];
  const ids: string[] = [];
  const push = (image: { on?: boolean; image?: string } | undefined) => {
    if (image && image.on === true && image.image) ids.push(image.image);
  };
  const sidebar = theme.sidebarImage;
  if (sidebar && sidebar.on === true && sidebar.kind === "image") push({ on: true, image: sidebar.image });
  for (const id of Object.keys(theme.regions ?? {})) push(theme.regions?.[id]?.image);
  return [...new Set(ids)];
}

/** 这张图被哪些主题的哪些区域用着。 */
export function imageUsage(themeList: Theme[], id: string): string[] {
  const where: string[] = [];
  for (const theme of themeList) {
    const sidebar = theme.sidebarImage;
    if (sidebar && sidebar.on === true && sidebar.kind === "image" && sidebar.image === id) {
      where.push("左栏");
    }
    for (const regionId of Object.keys(theme.regions ?? {})) {
      const image = theme.regions?.[regionId]?.image;
      if (image && image.on === true && image.image === id) {
        const definition = core.REGIONS.find((item) => item.id === regionId);
        where.push(definition?.label ?? regionId);
      }
    }
  }
  return where;
}

/* ---------------------------------------------------------------- store */

let saveTimer = 0;
let booted = false;
let patchTimer = 0;
let patchInFlight = false;
let patchAgain = false;
let patchWaiters: Array<() => void> = [];
let serverBase: ThemeV2 | null = null;
let sentDraft: ThemeV2 | null = null;
let previewTimer = 0;
let inspectTimer = 0;
let txSeq = 0;

const EMPTY_DEFAULTS = { dark: {}, light: {} };

/**
 * 内置预设是大家挑颜色时的参照物，只读：改它等于改参照物，所以一律挡住，
 * 并把「怎么继续」说出来 —— 复制一份再改。
 *
 * 界面那层另有一道蒙版（FloatingPanel），这里是兜底：键盘快捷键与面板里
 * 残留的控件都还能绕到 mutate / rename。
 */
function readonlyNotice(get: () => StudioState, theme: Theme, verb: string): void {
  get().setStatus(
    `「${theme.label}」是内置预设，${verb} —— 请先在左侧主题库右键「复制」一份`,
    false,
    { toast: true },
  );
}

export const useStudio = create<StudioState>((set, get) => {

  /** 所有改动的唯一出口：改设计 → 重绘（React 自动）→ 防抖注册。 */
  function scheduleSave(): void {
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      saveTimer = 0;
      void get().push({ quiet: true });
    }, SAVE_DEBOUNCE_MS);
  }

  function pushTx(entry: Omit<TxEntry, "id" | "at">): string {
    const id = `tx-${(txSeq += 1)}`;
    const next: TxEntry = { id, at: Date.now(), ...entry };
    set((state) => ({ transactions: [next, ...state.transactions].slice(0, 80) }));
    return id;
  }

  function updateTx(id: string, patch: Partial<TxEntry>): void {
    set((state) => ({
      transactions: state.transactions.map((tx) => (tx.id === id ? { ...tx, ...patch } : tx)),
    }));
  }

  function mergeCatalog(theme: ThemeV2 | null, incoming?: CatalogEntry[]): CatalogEntry[] {
    const out: CatalogEntry[] = [];
    const seen = new Set<string>();
    const add = (entry: CatalogEntry) => {
      if (!entry?.id || seen.has(entry.id)) return;
      seen.add(entry.id);
      out.push({ ...entry, states: [...(entry.states ?? [])] });
    };
    for (const entry of v2.ENGINE_CATALOG) add(entry);
    for (const entry of FALLBACK_CATALOG) add(entry);
    if (incoming) {
      for (const entry of incoming) {
        const existing = out.find((item) => item.id === entry.id);
        if (existing) {
          if (entry.states?.length) existing.states = [...new Set([...existing.states, ...entry.states])];
          if (entry.selector) existing.selector = entry.selector;
          if (entry.scene) existing.scene = entry.scene;
          if (entry.parent) existing.parent = entry.parent;
          if (entry.type) existing.type = entry.type;
        } else add(entry);
      }
    }
    if (theme) {
      for (const rule of theme.components ?? []) {
        if (seen.has(rule.id)) continue;
        seen.add(rule.id);
        out.push({ id: rule.id, label: rule.id, selector: "", states: [...(rule.states ?? [])] });
      }
    }
    return out;
  }

  function syncThemeList(theme: ThemeV2): void {
    set((state) => ({
      themes: state.themes.map((item) =>
        item.id === theme.id
          ? {
              ...item,
              label: theme.label,
              base: theme.base,
              tokens: theme.tokens ?? {},
              regions: theme.regions ?? {},
              sidebarImage: theme.sidebarImage,
              schemaVersion: theme.schemaVersion,
              variables: theme.variables,
              shared: theme.shared,
              components: theme.components,
              files: theme.files,
            }
          : item,
      ),
    }));
  }

  function schedulePatch(delay = 180): void {
    if (patchTimer) window.clearTimeout(patchTimer);
    patchTimer = window.setTimeout(() => {
      patchTimer = 0;
      void get().flushPatch();
    }, delay);
  }

  function applyDraft(next: ThemeV2, options: { undo?: boolean; schedule?: boolean } = {}): void {
    const prev = get().draft;
    if (prev && v2.deepEqual(prev, next)) return;
    const undoStack =
      options.undo === false || !prev ? get().undoStack : [...get().undoStack.slice(-59), v2.clone(prev)];
    const redoStack = options.undo === false || !prev ? get().redoStack : [];
    set({ draft: next, dirty: true, undoStack, redoStack });
    syncThemeList(next);
    if (options.schedule !== false) schedulePatch();
    schedulePreview();
    scheduleInspect();
  }

  function schedulePreview(delay = 220): void {
    if (previewTimer) window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(() => {
      previewTimer = 0;
      void get().renderPreview();
    }, delay);
  }

  function scheduleInspect(delay = 260): void {
    if (inspectTimer) window.clearTimeout(inspectTimer);
    inspectTimer = window.setTimeout(() => {
      inspectTimer = 0;
      void get().renderInspect();
    }, delay);
  }

  function summaryOfPatch(changes: Record<string, unknown>): string {
    const keys = Object.keys(changes);
    return keys.length ? `修改 ${keys.join("、")}` : "";
  }

  function catalogStates(id: string): string[] {
    const entry = get().catalog.find((item) => item.id === id);
    if (entry) return entry.states;
    const ruleStates = (get().draft?.components ?? [])
      .filter((rule) => rule.id === id)
      .flatMap((rule) => rule.states ?? []);
    return [...new Set(ruleStates)];
  }

  function adoptSnapshot(snapshot: { draft: ThemeV2; saved: ThemeV2; revision: number }): void {
    serverBase = v2.clone(snapshot.draft);
    const theme = snapshot.draft;
    set({
      draft: theme,
      saved: snapshot.saved,
      revision: snapshot.revision,
      dirty: !v2.deepEqual(theme, snapshot.saved),
      syncing: "idle",
      conflict: null,
      remoteUpdate: null,
      undoStack: [],
      redoStack: [],
      catalog: mergeCatalog(theme),
    });
    syncThemeList(theme);
    schedulePreview(60);
    scheduleInspect(60);
  }

  return {
    loading: false,
    loaded: false,
    pluginId: "pi.theme.studio",
    themes: [],
    active: "",
    applied: "",
    registered: [],
    images: [],
    orphans: [],
    previewData: {},
    defaults: EMPTY_DEFAULTS,
    runtimeApi: { available: null, reason: "" },

    v2Available: null,
    v2Error: "",
    demo: false,
    draft: null,
    saved: null,
    revision: 0,
    dirty: false,
    syncing: "idle",
    conflict: null,
    remoteUpdate: null,
    catalog: [],
    selection: [],
    primary: null,
    selectedStates: [],
    hoverComponent: null,
    mode: "design",
    scene: "chat",
    sceneWidth: 1280,
    sceneHeight: 800,
    preview: { status: "idle", image: "", bounds: [], error: "", at: 0 },
    inspect: { status: "idle", data: null, error: "" },
    rightTab: "props",
    propsMode: "component",
    leftWidth: 252,
    rightWidth: 372,
    rightOpen: true,
    flash: null,
    history: [],
    historyLoading: false,
    historyError: "",
    activeFile: "",
    editorSelection: null,
    editorJump: null,
    undoStack: [],
    redoStack: [],
    styleClipboard: null,
    candidates: [],
    comparison: null,
    transactions: [],
    collabMode: "analyze",
    collabInstruction: "",
    session: { active: false, stopped: false, baselineRevision: null, baselineTheme: null, startedAt: null },
    assets: [],
    assetsLoading: false,
    assetsError: "",

    filter: "",
    region: "shell",
    pane: "region",
    lastPane: "region",
    libraryOpen: true,
    view: "chat",
    zoom: "fit",
    status: "正在读取主题库…",
    statusError: false,
    toasts: [],

    setStatus: (text, isError = false, options) => {
      set({ status: text, statusError: isError });
      // 失败必须自己冒出来：底部那行 10.5px 的小字没人盯。成功类消息默认只留在
      // 状态行，需要提示的调用点自己 pushToast（内容更丰富，还能带按钮）。
      if (options?.toast ?? isError) {
        get().pushToast({ kind: isError ? "error" : "info", title: text });
      }
    },

    pushToast(input, options) {
      const key = input.key ?? `${input.kind}:${input.title}`;
      const current = get().toasts;
      const existing = current.find((toast) => toast.key === key);
      const id = existing?.id ?? `toast-${(toastSeq += 1)}`;
      const next: Toast = {
        id,
        key,
        kind: input.kind,
        title: input.title,
        detail: input.detail,
        mono: input.mono,
        action: input.action,
      };
      set({
        toasts: existing
          ? current.map((toast) => (toast.id === id ? next : toast))
          : [...current, next].slice(-TOAST_LIMIT),
      });
      const running = toastTimers.get(key);
      if (running !== undefined) {
        window.clearTimeout(running);
        toastTimers.delete(key);
      }
      const ttl = options?.ttl === undefined ? TOAST_TTL[input.kind] : options.ttl;
      if (ttl) {
        toastTimers.set(
          key,
          window.setTimeout(() => {
            toastTimers.delete(key);
            get().dismissToast(id);
          }, ttl),
        );
      }
    },

    dismissToast(id) {
      const toast = get().toasts.find((item) => item.id === id);
      if (!toast) return;
      const running = toastTimers.get(toast.key);
      if (running !== undefined) {
        window.clearTimeout(running);
        toastTimers.delete(toast.key);
      }
      set({ toasts: get().toasts.filter((item) => item.id !== id) });
    },

    async copyPath(path) {
      try {
        await invoke("clipboard.writeText", { text: path });
        get().pushToast(
          { key: "clipboard", kind: "info", title: "已复制路径到剪贴板", detail: path, mono: true },
          { ttl: 3200 },
        );
      } catch (error) {
        get().setStatus(`复制失败：${detail(error)}`, true);
      }
    },

    async load() {
      if (booted) return;
      booted = true;
      set({ loading: true });
      try {
        const library = (await invoke("studio.library")) as LibraryResponse;
        const themes = asThemes(library.themes);
        const active = library.active || themes[0]?.id || "";
        const demo = Boolean((globalThis as unknown as { __piDemoBridge?: boolean }).__piDemoBridge);
        set({
          pluginId: library.pluginId || "pi.theme.studio",
          themes,
          active,
          applied: library.applied ?? "",
          registered: Array.isArray(library.registered) ? library.registered : [],
          images: asImages(library.images),
          orphans: asOrphans(library.orphans),
          defaults: library.defaults ?? EMPTY_DEFAULTS,
          runtimeApi: library.runtimeApi ?? { available: null, reason: "" },
          demo,
          loaded: true,
          loading: false,
        });
        if (active) {
          try {
            await get().readV2(active);
            set({ v2Available: true, v2Error: "" });
            schedulePreview(0);
            scheduleInspect(0);
          } catch (error) {
            set({ v2Available: false, v2Error: errorMessage(error) });
          }
        } else {
          set({ v2Available: false, v2Error: "主题库为空" });
        }
        const { applied, themes: list, v2Available } = get();
        const label = (get().draft ?? list.find((theme) => theme.id === active))?.label ?? active;
        if (v2Available) {
          get().setStatus(
            `已就绪 · ${list.length} 个主题 · v2 草稿 r${get().revision}` +
              (applied ? ` · 当前应用：${applied}` : "") +
              ` · 正在编辑「${label}」`,
          );
        } else {
          get().setStatus(
            applied
              ? `已就绪 · ${list.length} 个主题 · 当前应用：${applied} · 正在编辑「${label}」`
              : `已读取 ${list.length} 个主题 · 需要更新宿主或插件后才能编辑`,
          );
        }
      } catch (error) {
        booted = false;
        set({ loading: false });
        get().setStatus(`读取主题库失败：${detail(error)}`, true);
      }
    },

    setFilter: (filter) => set({ filter }),
    setLibraryOpen: (libraryOpen) => set({ libraryOpen }),
    setView: (view) => set({ view }),
    setZoom: (zoom) => set({ zoom }),
    openPane: (id) => set({ pane: id, lastPane: id }),
    closePane: () => set({ pane: null }),

    selectTheme(id) {
      return (async () => {
        if (get().v2Available) {
          try {
            await get().flushPatch();
          } catch {
            /* 切换前尽量把草稿同步过去 */
          }
        }
        set({ active: id });
        const theme = get().themes.find((item) => item.id === id);
        void invoke("studio.state.put", { state: { active: id } }).catch(() => {
          /* 只是记住上次编辑的对象，失败无所谓 */
        });
        if (get().v2Available) {
          try {
            await get().readV2(id);
            const current = get().draft ?? theme;
            get().setStatus(
              current?.builtin
                ? `正在预览内置预设「${current.label ?? id}」· 只读，改动请先在左侧复制一份`
                : `正在编辑「${current?.label ?? id}」· 草稿自动保存，点「保存」写入版本`,
            );
          } catch (error) {
            get().setStatus(`读取主题失败：${errorMessage(error)}`, true);
          }
          return;
        }
        get().setStatus(
          theme?.builtin
            ? `正在预览内置预设「${theme.label ?? id}」· 只读，改动请先在左侧复制一份`
            : `正在编辑「${theme?.label ?? id}」· 改动会自动注册`,
        );
      })();
    },

    async applyCurrent() {
      const theme = get().draft ?? activeTheme(get());
      if (!theme) return;
      get().setStatus(`正在保存草稿并进入试用「${theme.label}」…`);
      try {
        if (get().v2Available) {
          // 应用前必须先把草稿 patch 并保存成版本；失败就不写活动主题。
          const saved = await get().saveV2({ quiet: true });
          if (!saved) {
            get().setStatus("保存草稿失败，已取消应用（没有写入活动主题）", true);
            return;
          }
          // v2 的应用走宿主保护试用（trial）：确认后才写入活动主题并自动恢复机制。
          await get().trialTheme(theme.id);
          return;
        } else {
          await get().push({ quiet: true });
        }
        const result = await invoke("studio.apply", { id: theme.id });
        set({ applied: result?.applied ?? theme.id });
        const hasImage = imageIdsIn(theme).length > 0;
        get().setStatus(
          `已应用「${theme.label}」· ` +
            (hasImage ? "含本地图片，应用窗口稍后换色" : "应用窗口即刻换色"),
        );
        get().pushToast(
          {
            key: "studio.apply",
            kind: "success",
            title: `已应用「${theme.label}」`,
            detail: hasImage ? "含本地图片，应用窗口稍后换色" : "应用窗口已即刻换色",
          },
          { ttl: 4200 },
        );
      } catch (error) {
        get().setStatus(`应用失败：${detail(error)}`, true);
      }
    },
    newTheme() {
      void (async () => {
        const { themes, draft } = get();
        if (!get().v2Available) {
          get().setStatus("当前宿主不支持 v2 接口，无法新建主题", true, { toast: true });
          return;
        }
        const taken = new Set(themes.map((theme) => theme.id));
        let index = 1;
        while (taken.has(`custom-${index}`)) index += 1;
        const id = `custom-${index}`;
        const theme: ThemeV2 = {
          id,
          label: `自定义 ${index}`,
          base: themeBase(draft ?? activeTheme(get())),
          schemaVersion: 2,
          tokens: {},
          regions: {},
          variables: {},
          shared: {},
          components: [],
          files: { "imported.css": "" },
        };
        try {
          const raw = await v2Create(theme);
          let actualId = id;
          try {
            actualId = normalizeSnapshot(raw, id).draft.id;
          } catch {
            /* 有些实现 create 只返回 { ok: true }，下面用请求的 id 读 */
          }
          await get().readV2(actualId);
          try {
            const library = (await invoke("studio.library")) as LibraryResponse;
            const list = asThemes(library.themes);
            set({
              themes: list.some((item) => item.id === actualId)
                ? list
                : [...get().themes.filter((item) => item.id !== actualId), { ...theme, id: actualId }],
            });
          } catch {
            set({ themes: [...get().themes.filter((item) => item.id !== actualId), { ...theme, id: actualId }] });
          }
          set({ active: actualId });
          void invoke("studio.state.put", { state: { active: actualId } }).catch(() => {});
          get().setStatus(`已新建「${theme.label}」· 草稿自动保存，点「保存」写入版本`);
        } catch (error) {
          get().setStatus(`新建失败：${errorMessage(error)}`, true);
        }
      })();
    },

    duplicateTheme(id) {
      void (async () => {
        const themes = get().themes;
        const source = get().draft?.id === id ? get().draft : themes.find((theme) => theme.id === id);
        if (!source) return;
        if (!get().v2Available) {
          get().setStatus("当前宿主不支持 v2 接口，无法复制主题", true, { toast: true });
          return;
        }
        const taken = new Set(themes.map((theme) => theme.id));
        let copyId = `${id}-copy`;
        let index = 2;
        while (taken.has(copyId)) {
          copyId = `${id}-copy-${index}`;
          index += 1;
        }
        const copyLabel = `${source.label} 副本`.slice(0, 64);
        const fallbackCopy: Theme = {
          ...JSON.parse(JSON.stringify(source)),
          id: copyId,
          label: copyLabel,
          builtin: false,
        };
        try {
          await get().flushPatch();
          await v2Fork(id, copyId);
          try {
            const library = (await invoke("studio.library")) as LibraryResponse;
            const list = asThemes(library.themes);
            set({
              themes: list.some((item) => item.id === copyId)
                ? list
                : themes.flatMap((theme) => (theme.id === id ? [theme, fallbackCopy] : [theme])),
            });
          } catch {
            set({
              themes: themes.flatMap((theme) => (theme.id === id ? [theme, fallbackCopy] : [theme])),
            });
          }
          void invoke("studio.state.put", { state: { active: copyId } }).catch(() => {});
          await get().readV2(copyId);
          get().setStatus(`已复制为「${copyLabel}」`);
        } catch (error) {
          get().setStatus(`复制失败：${errorMessage(error)}`, true);
        }
      })();
    },

    async deleteTheme(id) {
      const theme = get().themes.find((item) => item.id === id);
      if (!theme || theme.builtin || typeof window.confirm !== "function") return;
      try {
        const current = get().active === id;
        if (current) {
          await get().flushPatch();
          if (get().active !== id || get().conflict || get().remoteUpdate || get().syncing === "error") {
            throw new Error("请先同步草稿并处理版本冲突");
          }
        }
        const snapshot = current ? get() : await v2Read(id);
        const baseRevision = snapshot.revision;
        if (!window.confirm(`删除「${snapshot.draft?.label ?? theme.label}」及全部历史版本（当前 r${baseRevision}）？此操作不可撤销。`)) return;
        const result = await invoke("studio.theme.remove", { id, baseRevision });
        if (!result.ok) throw new Error("宿主未确认删除");
      } catch (error) {
        get().setStatus(`删除失败：${detail(error)}`, true);
        return;
      }
      const { themes, active, applied } = get();
      const next = themes.filter((item) => item.id !== id);
      const nextActive = active === id ? (next[0]?.id ?? "") : active;
      set({
        themes: next,
        active: nextActive,
        applied: applied === id ? "" : applied,
        ...(active === id ? { draft: null, saved: null, selection: [], primary: null, selectedStates: [] } : {}),
      });
      if (active === id) {
        serverBase = null;
        if (get().v2Available && nextActive) void get().readV2(nextActive);
        else if (!nextActive) set({ preview: { status: "idle", image: "", bounds: [], error: "", at: 0 } });
      }
      get().setStatus(`已删除「${theme.label}」`);
    },

    rename(label) {
      const theme = get().draft ?? activeTheme(get());
      if (!theme) return;
      if (theme.builtin) {
        readonlyNotice(get, theme, "不能改名");
        return;
      }
      const trimmed = label.trim().slice(0, 64);
      if (!trimmed || trimmed === theme.label) return;
      get().mutate((draft) => {
        draft.label = trimmed;
      });
      if (!get().v2Available) void get().push({ quiet: true });
    },

    mutate(mutator) {
      const { themes, active, draft, v2Available } = get();
      if (v2Available && draft) {
        if (draft.builtin || themes.find((item) => item.id === active)?.builtin) {
          readonlyNotice(get, { ...draft, builtin: true }, "不能修改");
          return;
        }
        const next = v2.clone(draft);
        mutator(next);
        applyDraft(next);
        return;
      }
      const current = themes.find((item) => item.id === active);
      if (current?.builtin) {
        readonlyNotice(get, current, "不能修改");
        return;
      }
      const next = themes.map((theme) => {
        if (theme.id !== active) return theme;
        const draft: Theme = JSON.parse(JSON.stringify(theme));
        mutator(draft);
        return draft;
      });
      set({ themes: next });
      scheduleSave();
    },

    commit(mutator) {
      const regionId = get().region || "shell";
      get().mutate((theme) => {
        const regions = (theme.regions ??= {});
        const region = regions[regionId] ?? {};
        mutator(region);
        // 清空的区域不留空声明。
        if (core.surfaceIsEmpty(region)) delete regions[regionId];
        else regions[regionId] = region;
      });
    },

    setToken(key, value) {
      get().mutate((theme) => {
        const tokens = (theme.tokens ??= {});
        if (!value) delete tokens[key];
        else tokens[key] = value;
      });
    },

    setSidebarImage(image) {
      get().mutate((theme) => {
        theme.sidebarImage = image;
      });
    },

    /**
     * 一键透出：把这个区域**上面**那些区域的底色设为透明，下层图片才看得到。
     *
     * 整窗还要连宿主的三个 token 一起放开 —— .app-shell / .sidebar /
     * .composer-shell 各有自己的不透明底色，值来自 bg-primary / bg-sidebar /
     * bg-composer。
     */
    revealUpper() {
      const definition = core.REGIONS.find((item) => item.id === (get().region || "shell"));
      if (!definition) return;
      const upper = core.REGIONS.filter((item) => item.depth > definition.depth);
      get().mutate((theme) => {
        const regions = (theme.regions ??= {});
        for (const item of upper) {
          regions[item.id] = { ...(regions[item.id] ?? {}), fill: "transparent" };
        }
        if (definition.id === "shell") {
          const tokens = (theme.tokens ??= {});
          tokens["bg-primary"] = "transparent";
          tokens["bg-sidebar"] = "transparent";
          tokens["bg-composer"] = "transparent";
        }
      });
      get().setStatus(
        `已把 ${upper.length} 个上层区域的底色设为透明 · ${upper.map((item) => item.label).join("、")}`,
      );
    },

    /**
     * 预读图片。
     *
     * 宿主的 plugin-asset:// 只为「已应用主题声明过的资源」服务，而面板要能预览
     * 任意主题；data: URL 一定可用，代价是内存里多一份 base64。只读一次，之后走
     * previewData 缓存。
     */
    async prefetchImages() {
      const theme = activeTheme(get());
      const cached = get().previewData;
      const missing = imageIdsIn(theme).filter((id) => !cached[id]);
      if (!missing.length) return;
      const loaded: Record<string, string> = {};
      await Promise.all(
        missing.map(async (id) => {
          try {
            const result = await invoke("studio.image.read", { id });
            if (result?.dataUrl) loaded[id] = result.dataUrl;
          } catch {
            /* 读不到就不预览这一张，不影响其它部分 */
          }
        }),
      );
      if (Object.keys(loaded).length) {
        set((state) => ({ previewData: { ...state.previewData, ...loaded } }));
      }
    },
    async push(options) {
      if (get().v2Available && get().draft) {
        await get().saveV2({ quiet: options?.quiet });
        return;
      }
      const theme = activeTheme(get());
      if (!theme) return;
      try {
        const result = await invoke("studio.theme.save", { theme });
        if (!options?.quiet) {
          const hasImage = imageIdsIn(theme).length > 0;
          get().setStatus(
            `已注册「${theme.label}」· ${result.bytes} 字节 CSS` +
              (hasImage ? " · 含本地图片（绝对路径）" : "") +
              (theme.id === get().applied ? " · 应用窗口已同步更新" : ""),
          );
        }
      } catch (error) {
        get().setStatus(`注册失败：${detail(error)}`, true);
      }
    },

    async copyCss() {
      const theme = get().draft ?? activeTheme(get());
      if (!theme) return;
      const { images, previewData, pluginId } = get();
      // 复制的是**给宿主看的**那份（:root 选择器），不是预览用的 .pv-root。
      const css = get().v2Available
        ? v2.compileTheme(theme, {
            resolveImage: (image) => imageUrl(image.image ?? "", images, previewData, pluginId),
          }).css
        : core.serialize(themeBase(theme), designOf(theme), {
            resolveImage: (image) => imageUrl(image.image ?? "", images, previewData, pluginId),
          });
      try {
        await invoke("clipboard.writeText", { text: css });
        get().setStatus(`已复制「${theme.label}」的 CSS（${css.length} 字符）到剪贴板`);
        get().pushToast(
          {
            key: "studio.clipboard",
            kind: "success",
            title: `已复制「${theme.label}」的 CSS`,
            detail: `${css.length} 字符 · 给宿主用的 :root 那份`,
          },
          { ttl: 3600 },
        );
      } catch (error) {
        get().setStatus(`复制失败：${detail(error)}`, true);
      }
    },

    pickRegion: (id) => set({ region: id }),

    async refreshImages() {
      try {
        const library = (await invoke("studio.library")) as LibraryResponse;
        set({ images: asImages(library.images), orphans: asOrphans(library.orphans) });

      } catch (error) {
        get().setStatus(`刷新图片库失败：${detail(error)}`, true);
      }
    },
    async exportTheme(shell) {
      const theme = get().draft ?? activeTheme(get());
      if (!theme) return;
      get().setStatus("正在生成预览图并打包…");
      // 先挂一条常驻的进行中提示：打包成功与否都会原地替换它，用户不会漏看结果。
      get().pushToast(
        {
          key: "studio.export",
          kind: "info",
          title: `正在导出「${theme.label}」…`,
          detail: "生成预览图后，在弹出的系统对话框里选保存目录",
        },
        { ttl: null },
      );
      try {
        const previewPng = await tryCapturePreview(shell);
        const result = await invoke("studio.theme.export", { theme, previewPng });
        if (result.canceled) {
          get().setStatus("已取消导出");
          get().pushToast(
            { key: "studio.export", kind: "info", title: "已取消导出，没有写出文件" },
            { ttl: 3200 },
          );
          return;
        }
        const path = String(result.path ?? "");
        const size = humanSize(result.bytes);
        const contents = `${size} · ${result.images ?? 0} 张图${result.preview ? " + 预览图" : ""}`;
        get().setStatus(`已导出「${theme.label}」→ ${path}（${contents}）`);
        get().pushToast({
          key: "studio.export",
          kind: "success",
          title: `已导出「${theme.label}」`,
          detail: `${path}\n${contents}`,
          mono: true,
          action: path ? { label: "复制路径", run: () => void get().copyPath(path) } : undefined,
        });
      } catch (error) {
        const message = detail(error);
        get().setStatus(`导出失败：${message}`, true, { toast: false });
        get().pushToast({ key: "studio.export", kind: "error", title: "导出失败", detail: message });
      }
    },

    async exportPreview(shell) {
      const theme = get().draft ?? activeTheme(get());
      if (!theme) return;
      get().setStatus("正在生成预览图…");
      get().pushToast(
        {
          key: "studio.preview",
          kind: "info",
          title: "正在生成预览图…",
          detail: "在弹出的系统对话框里选保存目录",
        },
        { ttl: null },
      );
      try {
        let png = "";
        const live = get().preview.image;
        if (get().v2Available && live) {
          png = live.startsWith("data:") ? live.slice(live.indexOf(",") + 1) : live;
        } else {
          png = await tryCapturePreview(shell);
        }
        if (!png) {
          const message = "这个宿主画不出预览画布（截图失败），导出已取消";
          get().setStatus(message, true, { toast: false });
          get().pushToast({
            key: "studio.preview",
            kind: "error",
            title: "预览截图失败",
            detail: message,
          });
          return;
        }
        const result = await invoke("studio.preview.save", { label: theme.label, png });
        if (result.canceled) {
          get().setStatus("已取消导出");
          get().pushToast(
            { key: "studio.preview", kind: "info", title: "已取消导出，没有写出文件" },
            { ttl: 3200 },
          );
          return;
        }
        const path = String(result.path ?? "");
        get().setStatus(`已导出预览图 → ${path}（${humanSize(result.bytes)}）`);
        get().pushToast({
          key: "studio.preview",
          kind: "success",
          title: `已导出「${theme.label}」的预览图`,
          detail: `${path}\n${humanSize(result.bytes)} · 1280×800`,
          mono: true,
          action: path ? { label: "复制路径", run: () => void get().copyPath(path) } : undefined,
        });
      } catch (error) {
        const message = detail(error);
        get().setStatus(`导出预览图失败：${message}`, true, { toast: false });
        get().pushToast({
          key: "studio.preview",
          kind: "error",
          title: "导出预览图失败",
          detail: message,
        });
      }
    },

    async importTheme() {
      get().setStatus("正在读取导出包…");
      get().pushToast(
        {
          key: "studio.import",
          kind: "info",
          title: "正在导入主题…",
          detail: "在弹出的系统对话框里选导出包（zip，或解开的那个目录）",
        },
        { ttl: null },
      );
      try {
        const result = await invoke("studio.theme.import");
        if (result.canceled) {
          get().setStatus("已取消导入");
          get().pushToast(
            { key: "studio.import", kind: "info", title: "已取消导入，主题库没有变化" },
            { ttl: 3200 },
          );
          return;
        }
        const library = (await invoke("studio.library")) as LibraryResponse;
        set({
          themes: asThemes(library.themes),
          images: asImages(library.images),
          orphans: asOrphans(library.orphans),
          active: result.imported?.id ?? get().active,
        });
        if (result.imported) {
          void invoke("studio.state.put", { state: { active: result.imported.id } }).catch(() => {});
          if (get().v2Available) {
            try {
              await get().readV2(result.imported.id);
            } catch (error) {
              get().setStatus(`已导入，但读取 v2 草稿失败：${errorMessage(error)}`, true);
            }
          }
        }
        const parts = [`已导入「${result.imported?.label ?? "主题"}」`];
        if (result.images) parts.push(`${result.images} 张图`);
        if (result.renamed?.length) parts.push(`id 改为 ${result.renamed.join("、")}`);
        if (result.missingImages?.length) parts.push(`缺 ${result.missingImages.length} 张图（已忽略）`);
        get().setStatus(parts.join(" · "));
        get().pushToast({
          key: "studio.import",
          kind: "success",
          title: `已导入「${result.imported?.label ?? "主题"}」`,
          detail: parts.slice(1).join("\n") || (result.imported ? humanSize(result.imported.bytes) : ""),
          action: result.imported
            ? { label: "应用这个主题", run: () => void get().applyCurrent() }
            : undefined,
        });
      } catch (error) {
        const message = detail(error);
        get().setStatus(`导入失败：${message}`, true, { toast: false });
        get().pushToast({ key: "studio.import", kind: "error", title: "导入失败", detail: message });
      }
    },

    async putImage(file) {
      const theme = activeTheme(get());
      if (!theme) return null;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const result = await invoke("studio.image.put", {
          bytes,
          name: file.name,
          themeId: theme.id,
        });
        await get().refreshImages();
        // 立刻把新图读成 data: URL 放进缓存，预览不用等宿主 scheme。
        try {
          const read = await invoke("studio.image.read", { id: result.id });
          set((state) => ({ previewData: { ...state.previewData, [result.id]: read.dataUrl } }));
        } catch {
          /* 读不到就退回宿主 scheme 兜底 */
        }
        const uploadSize = `${Math.max(1, Math.round(result.bytes / 1024))}KB`;
        get().setStatus(`已上传「${result.name}」· ${uploadSize}`);
        get().pushToast(
          {
            key: "studio.image",
            kind: "success",
            title: `已上传「${result.name}」`,
            detail: `${uploadSize} · 已存进插件的图片目录，主题 CSS 引用它的绝对路径`,
          },
          { ttl: 3600 },
        );
        return result.id;
      } catch (error) {
        get().setStatus(`上传失败：${detail(error)}`, true);
        return null;
      }
    },

    async removeImage(id) {
      try {
        await invoke("studio.image.remove", { id });
        set((state) => {
          const previewData = { ...state.previewData };
          delete previewData[id];
          return { previewData };
        });
        await get().refreshImages();
        // 引用被清掉的主题要重新注册一次，否则窗口上还挂着已经删掉的图。
        await get().push({ quiet: true });
        get().setStatus("已删除这张图片，引用它的区域已改为「没有图片」");
      } catch (error) {
        get().setStatus(`删除失败：${detail(error)}`, true);
      }
    },

    async pruneImages() {
      try {
        const result = await invoke("studio.image.prune");
        await get().refreshImages();
        get().setStatus(
          result.removed ? `已清理 ${result.removed} 张没有引用的图片` : "没有可清理的图片",
        );
      } catch (error) {
        get().setStatus(`清理失败：${detail(error)}`, true);
      }
    },

    async dropOrphan(path) {
      try {
        await invoke("studio.image.drop", { path });
        await get().refreshImages();
        get().setStatus("已删除这个孤立文件");
      } catch (error) {
        get().setStatus(`删除失败：${detail(error)}`, true);
      }
    },
    setLeftWidth: (width) => set({ leftWidth: Math.max(196, Math.min(380, Math.round(width))) }),
    setRightWidth: (width) => set({ rightWidth: Math.max(300, Math.min(600, Math.round(width))) }),
    setRightOpen: (rightOpen) => set({ rightOpen }),
    setMode: (mode) => set({ mode }),
    setScene: (scene) => {
      const def = SCENES.find((item) => item.id === scene);
      if (!def) return;
      set({ scene, ...(def.fallback ? { view: def.fallback } : {}) });
      schedulePreview(80);
      scheduleInspect(120);
    },
    setSceneSize: (width, height) => {
      const nextWidth = Math.max(320, Math.min(2560, Math.round(Number(width) || 1280)));
      const nextHeight = Math.max(240, Math.min(1600, Math.round(Number(height) || 800)));
      set({ sceneWidth: nextWidth, sceneHeight: nextHeight });
      schedulePreview(80);
      scheduleInspect(120);
    },
    setRightTab: (rightTab) => {
      set({ rightTab, rightOpen: true });
      if (rightTab === "history") void get().refreshHistory();
      if (rightTab === "assets") void get().refreshAssets();
    },
    setPropsMode: (propsMode) => set({ propsMode }),
    selectComponent: (id, options) => {
      const state = get();
      const selection = options?.toggle
        ? state.selection.includes(id)
          ? state.selection.filter((item) => item !== id)
          : [...state.selection, id]
        : [id];
      const primary = selection.includes(id) ? id : (selection[selection.length - 1] ?? null);
      const allowed = primary ? catalogStates(primary) : [];
      const selectedStates =
        primary === state.primary ? state.selectedStates.filter((item) => allowed.includes(item)) : [];
      set({
        selection,
        primary,
        selectedStates,
        rightTab: "props",
        propsMode: "component",
        rightOpen: true,
      });
      schedulePreview(90);
      scheduleInspect(90);
    },
    selectComponents: (ids) => {
      const selection = [...new Set(ids)];
      const primary = selection[selection.length - 1] ?? null;
      const allowed = primary ? catalogStates(primary) : [];
      set({
        selection,
        primary,
        selectedStates:
          primary === get().primary ? get().selectedStates.filter((item) => allowed.includes(item)) : [],
        rightTab: "props",
        propsMode: "component",
        rightOpen: true,
      });
      schedulePreview(90);
      scheduleInspect(90);
    },
    clearSelection: () => {
      set({
        selection: [],
        primary: null,
        selectedStates: [],
        hoverComponent: null,
        inspect: { status: "idle", data: null, error: "" },
      });
      schedulePreview(60);
    },
    setPrimary: (id) => {
      const state = get();
      const selection = state.selection.includes(id)
        ? [...state.selection.filter((item) => item !== id), id]
        : [...state.selection, id];
      const allowed = catalogStates(id);
      set({
        selection,
        primary: id,
        selectedStates: id === state.primary ? state.selectedStates.filter((item) => allowed.includes(item)) : [],
      });
      schedulePreview(90);
      scheduleInspect(90);
    },
    setSelectedStates: (states) => {
      const primary = get().primary;
      if (!primary) return;
      const allowed = catalogStates(primary);
      const next = [...new Set(states.filter((state) => allowed.includes(state)))];
      next.sort((a, b) => allowed.indexOf(a) - allowed.indexOf(b));
      set({ selectedStates: next });
      schedulePreview(90);
      scheduleInspect(90);
    },
    toggleState: (state) => {
      const current = get().selectedStates;
      get().setSelectedStates(
        current.includes(state) ? current.filter((item) => item !== state) : [...current, state],
      );
    },
    setHoverComponent: (hoverComponent) => set({ hoverComponent }),
    locateComponent: (id) => {
      canvasCommand('locate', { id });
    },
    selectLegacyRegion: (id) => {
      set({ region: id, rightTab: "props", propsMode: "region", rightOpen: true });
    },
    applyDraft: (next, options) => applyDraft(next, options),
    async readV2(id) {
      const snapshot = await v2Read(id);
      const theme = snapshot.draft;
      serverBase = v2.clone(theme);
      set({
        active: id,
        draft: theme,
        saved: snapshot.saved,
        revision: snapshot.revision,
        dirty: !v2.deepEqual(theme, snapshot.saved),
        syncing: "idle",
        conflict: null,
        remoteUpdate: null,
        selection: [],
        primary: null,
        selectedStates: [],
        hoverComponent: null,
        flash: null,
        catalog: mergeCatalog(theme),
        activeFile: Object.keys(theme.files ?? {})[0] ?? "",
        editorSelection: null,
        editorJump: null,
        undoStack: [],
        redoStack: [],
        history: [],
        historyLoading: false,
        historyError: "",
        candidates: [],
        comparison: null,
        transactions: [],
        session: { active: false, stopped: false, baselineRevision: null, baselineTheme: null, startedAt: null },
        assets: [],
        assetsError: "",
        inspect: { status: "idle", data: null, error: "" },
        preview: { status: "loading", image: "", bounds: [], error: "", at: 0 },
      });
      syncThemeList(theme);
      schedulePreview(0);
      scheduleInspect(0);
      void get().refreshHistory();
      if (get().rightTab === "assets") void get().refreshAssets();
    },
    async flushPatch() {
      if (get().conflict) return;
      if (!get().v2Available || !get().draft) return;
      if (patchTimer) {
        window.clearTimeout(patchTimer);
        patchTimer = 0;
      }
      if (patchInFlight) {
        patchAgain = true;
        await new Promise<void>((resolve) => patchWaiters.push(resolve));
        await get().flushPatch();
        return;
      }
      const id = get().active;
      const draft = get().draft;
      if (!id || !draft) return;
      const base = serverBase ?? get().saved ?? draft;
      const changes = v2.computeMergePatch(base, draft);
      if (!changes) {
        set({ dirty: !v2.deepEqual(draft, get().saved ?? draft) });
        return;
      }
      patchInFlight = true;
      patchAgain = false;
      sentDraft = v2.clone(draft);
      const baseRevision = get().revision;
      const txId = pushTx({
        kind: "patch",
        status: "pending",
        title: `草稿同步 r${baseRevision}`,
        detail: summaryOfPatch(changes),
      });
      set({ syncing: "patching" });
      let ok = false;
      try {
        const snapshot = await v2Patch(id, baseRevision, changes);
        if (get().active !== id) return;
        ok = true;
        const current = get().draft;
        let nextDraft = snapshot.draft;
        if (current && sentDraft && !v2.deepEqual(current, sentDraft)) {
          const pending = v2.computeMergePatch(sentDraft, current);
          if (pending) {
            nextDraft = v2.applyMergePatch(v2.clone(snapshot.draft), pending);
            patchAgain = true;
          }
        }
        serverBase = v2.clone(snapshot.draft);
        set({
          draft: nextDraft,
          saved: snapshot.saved,
          revision: snapshot.revision,
          dirty: !v2.deepEqual(nextDraft, snapshot.saved),
          syncing: "idle",
          conflict: null,
          remoteUpdate: null,
        });
        syncThemeList(nextDraft);
        updateTx(txId, {
          status: "success",
          title: `草稿已同步 r${snapshot.revision}`,
          detail: summaryOfPatch(changes),
          revision: snapshot.revision,
        });
        schedulePreview(120);
        scheduleInspect(160);
      } catch (error) {
        const message = errorMessage(error);
        if ((error as { code?: string })?.code === "CONFLICT" || /conflict|版本冲突/i.test(message)) {
          updateTx(txId, { status: "conflict", title: "版本冲突", detail: message });
          set({ syncing: "conflict", conflict: { message } });
          try {
            const remote = await v2Read(id);
            serverBase = v2.clone(remote.draft);
            set({ remoteUpdate: { revision: remote.revision, draft: remote.draft, saved: remote.saved } });
          } catch {
            /* 保留本地草稿，等待用户重试 */
          }
        } else {
          updateTx(txId, { status: "error", title: "草稿同步失败", detail: message });
          set({ syncing: "error" });
          get().setStatus(`草稿同步失败：${message}`, true, { toast: false });
        }
      } finally {
        patchInFlight = false;
        sentDraft = null;
        const waiters = patchWaiters;
        patchWaiters = [];
        for (const resolve of waiters) resolve();
      }
      if (ok && !get().conflict) {
        const pending = v2.computeMergePatch(serverBase ?? {}, get().draft ?? {});
        if (pending || patchAgain) {
          patchAgain = false;
          await get().flushPatch();
        }
      }
    },
    async saveV2(options) {
      if (!get().v2Available || !get().draft) {
        await get().push({ quiet: options?.quiet });
        return false;
      }
      const id = get().active;
      await get().flushPatch();
      if (get().active !== id || get().syncing === "error") return false;
      if (get().conflict) {
        get().setStatus("存在版本冲突，请先处理冲突再保存", true, { toast: false });
        return false;
      }
      const draft = get().draft;
      if (!draft) return false;
      if (v2.deepEqual(draft, get().saved)) {
        if (!options?.quiet) {
          get().setStatus(`「${draft.label}」没有未保存的改动 · r${get().revision}`);
          get().pushToast(
            { key: "v2.save", kind: "info", title: "没有未保存的改动", detail: `当前 r${get().revision}` },
            { ttl: 2600 },
          );
        }
        return true;
      }
      set({ syncing: "saving" });
      const txId = pushTx({
        kind: "save",
        status: "pending",
        title: `保存「${draft.label}」`,
        detail: `r${get().revision}`,
      });
      try {
        const snapshot = await v2Save(id, get().revision);
        if (get().active !== id || get().revision > snapshot.revision) return false;
        const current = get().draft;
        const pending = current && !v2.deepEqual(current, draft) ? current : snapshot.draft;
        serverBase = v2.clone(snapshot.draft);
        set({
          draft: pending,
          saved: snapshot.saved,
          revision: snapshot.revision,
          dirty: !v2.deepEqual(pending, snapshot.saved),
          syncing: "idle",
          conflict: null,
          remoteUpdate: null,
        });
        syncThemeList(pending);
        updateTx(txId, {
          status: "success",
          title: `已保存 r${snapshot.revision}`,
          revision: snapshot.revision,
        });
        void get().refreshHistory();
        schedulePreview(100);
        scheduleInspect(120);
        if (!options?.quiet) {
          get().setStatus(`已保存「${snapshot.draft.label}」· r${snapshot.revision}`);
          get().pushToast(
            {
              key: "v2.save",
              kind: "success",
              title: `已保存「${snapshot.draft.label}」`,
              detail: `版本 r${snapshot.revision}`,
            },
            { ttl: 3200 },
          );
        }
        return true;
      } catch (error) {
        const message = errorMessage(error);
        updateTx(txId, { status: "error", title: "保存失败", detail: message });
        set({ syncing: "error" });
        get().setStatus(`保存失败：${message}`, true);
        return false;
      }
    },
    async restoreV2(revision) {
      if (!get().v2Available) return;
      const id = get().active;
      await get().flushPatch();
      if (get().active !== id || get().conflict || get().syncing === "error") return;
      const before = get().draft;
      const txId = pushTx({
        kind: "restore",
        status: "pending",
        title: `恢复到 r${revision}`,
        detail: get().draft?.label,
      });
      try {
        const snapshot = await v2Restore(id, revision, get().revision);
        if (get().active !== id || get().revision > snapshot.revision) return;
        if (get().draft !== before && !v2.deepEqual(get().draft, before)) {
          set({ remoteUpdate: { revision: snapshot.revision, draft: snapshot.draft, saved: snapshot.saved } });
          updateTx(txId, { status: "conflict", title: "恢复期间有新编辑，请核对后合并" });
          return;
        }
        serverBase = v2.clone(snapshot.draft);
        set({
          draft: snapshot.draft,
          saved: snapshot.saved,
          revision: snapshot.revision,
          dirty: !v2.deepEqual(snapshot.draft, snapshot.saved),
          syncing: "idle",
          conflict: null,
          remoteUpdate: null,
          undoStack: [],
          redoStack: [],
          selection: [],
          primary: null,
          selectedStates: [],
        });
        syncThemeList(snapshot.draft);
        updateTx(txId, {
          status: "success",
          title: `已恢复到 r${revision}（新版本 r${snapshot.revision}）`,
          revision: snapshot.revision,
        });
        void get().refreshHistory();
        schedulePreview(60);
        scheduleInspect(60);
        get().setStatus(`已恢复到 r${revision} · 新版本 r${snapshot.revision}`);
        get().pushToast(
          {
            key: "v2.restore",
            kind: "success",
            title: `已恢复到 r${revision}`,
            detail: `当前版本 r${snapshot.revision}`,
          },
          { ttl: 3200 },
        );
      } catch (error) {
        const message = errorMessage(error);
        updateTx(txId, { status: "error", title: "恢复失败", detail: message });
        get().setStatus(`恢复失败：${message}`, true);
      }
    },
    async applySectionsFromHistory(entry, sections) {
      const draft = get().draft;
      if (!draft) return;
      if (!entry.theme) {
        get().setStatus("该快照没有主题数据，只能整体恢复", true, { toast: false });
        return;
      }
      const next = v2.restoreSections(draft, entry.theme, sections);
      if (v2.deepEqual(next, draft)) {
        get().setStatus("所选区块与当前一致，无需恢复");
        return;
      }
      applyDraft(next);
      await get().flushPatch();
      if (get().active !== draft.id || get().conflict || get().syncing === "error") return;
      pushTx({
        kind: "restore",
        status: "success",
        title: `选择性恢复 r${entry.revision}`,
        detail: sections.join("、"),
        revision: get().revision,
      });
      get().setStatus(`已从 r${entry.revision} 恢复：${sections.join("、")}`);
    },
    async refreshHistory() {
      if (!get().v2Available || !get().active) return;
      const id = get().active;
      set({ historyLoading: true, historyError: "" });
      try {
        const entries = await v2History(id);
        if (id !== get().active) return;
        set({ history: entries, historyLoading: false });
      } catch (error) {
        if (id !== get().active) return;
        set({ historyLoading: false, historyError: errorMessage(error) });
      }
    },
    async refreshV2(reason) {
      if (!get().v2Available || !get().active) return;
      if (get().session.stopped) return;
      if (patchInFlight || get().syncing === "saving" || get().syncing === "patching") return;
      const id = get().active;
      try {
        const remote = await v2Read(id);
        if (id !== get().active || patchInFlight) return;
        const local = get().draft;
        const pending = local && serverBase ? v2.computeMergePatch(serverBase, local) : null;
        const sameRevision = remote.revision === get().revision;
        if (sameRevision) {
          if (!pending && (!v2.deepEqual(remote.draft, get().draft) || !v2.deepEqual(remote.saved, get().saved))) {
            serverBase = v2.clone(remote.draft);
            set({
              draft: remote.draft,
              saved: remote.saved,
              dirty: !v2.deepEqual(remote.draft, remote.saved),
            });
            syncThemeList(remote.draft);
            schedulePreview(100);
          }
          return;
        }
        if (!pending) {
          serverBase = v2.clone(remote.draft);
          set({
            draft: remote.draft,
            saved: remote.saved,
            revision: remote.revision,
            dirty: !v2.deepEqual(remote.draft, remote.saved),
            remoteUpdate: null,
            conflict: null,
            syncing: "idle",
            undoStack: [],
            redoStack: [],
          });
          syncThemeList(remote.draft);
          pushTx({
            kind: "refresh",
            status: "info",
            title: `已同步外部修改 r${remote.revision}`,
            detail: reason,
            revision: remote.revision,
          });
          schedulePreview(100);
          scheduleInspect(120);
          if (get().rightTab === "history") void get().refreshHistory();
        } else {
          set({ remoteUpdate: { revision: remote.revision, draft: remote.draft, saved: remote.saved } });
          pushTx({
            kind: "refresh",
            status: "info",
            title: `检测到外部更新 r${remote.revision}`,
            detail: "本地有未提交修改，等待处理",
          });
        }
      } catch {
        /* 轮询失败静默 */
      }
    },
    async resolveConflictReload() {
      const id = get().active;
      try {
        const remote = await v2Read(id);
        serverBase = v2.clone(remote.draft);
        set({
          draft: remote.draft,
          saved: remote.saved,
          revision: remote.revision,
          dirty: false,
          conflict: null,
          remoteUpdate: null,
          syncing: "idle",
          undoStack: [],
          redoStack: [],
        });
        syncThemeList(remote.draft);
        pushTx({
          kind: "refresh",
          status: "info",
          title: `已放弃本地修改并同步 r${remote.revision}`,
          revision: remote.revision,
        });
        schedulePreview(80);
        scheduleInspect(100);
        get().setStatus(`已重新同步到 r${remote.revision}`);
      } catch (error) {
        get().setStatus(`同步失败：${errorMessage(error)}`, true);
      }
    },
    async resolveConflictOverwrite() {
      const id = get().active;
      try {
        const remote = await v2Read(id);
        serverBase = v2.clone(remote.draft);
        set({
          revision: remote.revision,
          saved: remote.saved,
          conflict: null,
          remoteUpdate: null,
          syncing: "idle",
        });
        pushTx({
          kind: "refresh",
          status: "info",
          title: `将本地修改重新应用到 r${remote.revision}`,
          revision: remote.revision,
        });
        schedulePatch(0);
        get().setStatus(`将本地修改重新应用到 r${remote.revision}`);
      } catch (error) {
        get().setStatus(`重试失败：${errorMessage(error)}`, true);
      }
    },
    syncRemoteUpdate() {
      const remote = get().remoteUpdate;
      const local = get().draft;
      if (!remote || !local) return;
      const base = serverBase ?? remote.draft;
      const pending = v2.computeMergePatch(base, local);
      const merged = pending ? v2.applyMergePatch(v2.clone(remote.draft), pending) : remote.draft;
      serverBase = v2.clone(remote.draft);
      set({
        draft: merged,
        saved: remote.saved,
        revision: remote.revision,
        dirty: !v2.deepEqual(merged, remote.saved),
        remoteUpdate: null,
        conflict: null,
        syncing: "idle",
      });
      syncThemeList(merged);
      schedulePatch(0);
      schedulePreview(100);
      scheduleInspect(120);
      pushTx({
        kind: "refresh",
        status: "info",
        title: `已把本地修改合并到 r${remote.revision}`,
        revision: remote.revision,
      });
    },
    schedulePreview: (delay) => schedulePreview(delay),
    scheduleInspect: (delay) => scheduleInspect(delay),
    async renderPreview() {
      if (!useLive.getState().ready) return;
      canvasCommand('states', get().selectedStates);
    },
    async renderInspect() {
      if (get().primary) canvasCommand('inspect');
      else set({ inspect: { status: 'idle', data: null, error: '' } });
    },
    undo() {
      const stack = get().undoStack;
      const current = get().draft;
      if (!stack.length || !current) return;
      const prev = v2.clone(stack[stack.length - 1]);
      set({
        draft: prev,
        undoStack: stack.slice(0, -1),
        redoStack: [...get().redoStack.slice(-59), v2.clone(current)],
        dirty: true,
      });
      syncThemeList(prev);
      schedulePatch();
      schedulePreview();
      scheduleInspect();
    },
    redo() {
      const stack = get().redoStack;
      const current = get().draft;
      if (!stack.length || !current) return;
      const next = v2.clone(stack[stack.length - 1]);
      set({
        draft: next,
        redoStack: stack.slice(0, -1),
        undoStack: [...get().undoStack.slice(-59), v2.clone(current)],
        dirty: true,
      });
      syncThemeList(next);
      schedulePatch();
      schedulePreview();
      scheduleInspect();
    },
    copyStyles() {
      const { draft, selection, primary } = get();
      if (!draft || !primary) {
        get().setStatus("先选中一个组件再复制样式", false, { toast: true });
        return;
      }
      const ids = selection.length ? selection : [primary];
      const rules = ids.flatMap((id) => v2.exportComponentRules(draft, id));
      if (!rules.length) {
        get().setStatus("选中的组件还没有样式可复制");
        return;
      }
      set({ styleClipboard: rules });
      void invoke("clipboard.writeText", {
        text: JSON.stringify({ kind: "theme-studio-styles", rules }),
      }).catch(() => {});
      get().setStatus(`已复制 ${ids.length} 个组件的样式（${rules.length} 条规则）`);
    },
    pasteStyles() {
      const clip = get().styleClipboard;
      if (!clip || !clip.length) {
        get().setStatus("还没有复制过组件样式（先选中组件按 Ctrl/⌘+C）", false, { toast: true });
        return;
      }
      const selection = get().selection;
      const primary = get().primary;
      const ids: string[] = selection.length ? selection : primary ? [primary] : [];
      if (!ids.length) {
        get().setStatus("先选中目标组件再粘贴样式", false, { toast: true });
        return;
      }
      get().mutate((draft) => {
        for (const id of ids) v2.pasteComponentRules(draft, id, clip);
      });
      get().setStatus(`已把样式粘贴到 ${ids.length} 个组件`);
    },
    setComponentStyle(id, states, property, value) {
      const prop = v2.normalizePropertyName(property);
      if (!prop || !v2.isValidPropertyName(prop)) {
        get().setStatus(`属性名不合法（需 kebab-case 或 --custom）：${property}`, true, { toast: false });
        return;
      }
      get().mutate((draft) => {
        v2.setRuleStyle(draft, id, states, prop, value, selectedKind(id));
      });
    },
    setComponentImportant(id, states, property, important) {
      get().mutate((draft) => {
        v2.setRuleImportant(draft, id, states, property, important, selectedKind(id));
      });
    },
    setComponentMeta(id, states, patch) {
      get().mutate((draft) => {
        v2.setRuleMeta(draft, id, states, patch, selectedKind(id));
      });
    },
    resetComponent(id, states) {
      get().mutate((draft) => {
        if (states === undefined) v2.resetComponentRules(draft, id);
        else {
          draft.components = v2
            .rulesOf(draft)
            .filter(rule => !(rule.id === id && rule.kind === selectedKind(id) && v2.sameStates(rule.states, states)));
        }
      });
      get().setStatus(states ? `已重置 ${id} 的状态样式` : `已重置组件 ${id} 的全部样式`);
    },
    linkShared(id, states, name) {
      get().mutate((draft) => {
        v2.setRuleMeta(draft, id, states, { shared: name }, selectedKind(id));
      });
    },
    detachShared(id, states) {
      get().mutate((draft) => {
        v2.detachRuleShared(draft, id, states, selectedKind(id));
      });
    },
    setVariable(key, value) {
      const clean = key.trim();
      if (!v2.isValidVariableKey(clean)) {
        get().setStatus(`变量名必须以 -- 开头且只含字母、数字、连字符：${key}`, true, { toast: false });
        return;
      }
      get().mutate((draft) => {
        const vars = (draft.variables ??= {});
        if (value.trim()) vars[clean] = value.trim();
        else delete vars[clean];
      });
    },
    renameVariableKey(oldKey, newKey) {
      const nextKey = newKey.trim();
      if (!v2.isValidVariableKey(nextKey)) {
        get().setStatus(`变量名不合法：${newKey}`, true, { toast: false });
        return;
      }
      const draft = get().draft;
      if (!draft) return;
      const next = v2.renameVariable(draft, oldKey, nextKey);
      if (v2.deepEqual(next, draft)) {
        get().setStatus("变量不存在或新名称已被占用", true, { toast: false });
        return;
      }
      applyDraft(next);
    },
    deleteVariable(key) {
      get().mutate((draft) => {
        if (draft.variables) delete draft.variables[key];
      });
    },
    createShared(name) {
      get().mutate((draft) => {
        const shared = (draft.shared ??= {});
        let next = name?.trim() ?? "";
        if (!next) {
          let index = 1;
          while (Object.hasOwn(shared, `shared-${index}`)) index += 1;
          next = `shared-${index}`;
        }
        if (Object.hasOwn(shared, next)) return;
        shared[next] = {};
      });
    },
    setSharedStyle(name, property, value) {
      const prop = v2.normalizePropertyName(property);
      if (!prop || !v2.isValidPropertyName(prop)) {
        get().setStatus(`属性名不合法：${property}`, true, { toast: false });
        return;
      }
      get().mutate((draft) => {
        const shared = (draft.shared ??= {});
        const styles = (shared[name] ??= {});
        if (value.trim()) styles[prop] = value.trim();
        else delete styles[prop];
      });
    },
    renameShared(oldName, newName) {
      const clean = newName.trim();
      if (!clean || clean === oldName) return;
      const shared = get().draft?.shared;
      if (shared && Object.hasOwn(shared, clean)) {
        get().setStatus(`共享样式名已存在：${clean}`, true, { toast: false });
        return;
      }
      get().mutate((draft) => {
        v2.renameSharedStyle(draft, oldName, clean);
      });
    },
    deleteShared(name) {
      get().mutate((draft) => {
        v2.deleteSharedStyle(draft, name);
      });
      get().setStatus(`已删除共享样式「${name}」，引用它的组件已解除关联并保留当前外观`);
    },
    setActiveFile(file) {
      set({
        activeFile: file,
        ...(get().editorSelection && get().editorSelection?.file !== file ? { editorSelection: null } : {}),
      });
    },
    setEditorSelection(editorSelection) {
      set({ editorSelection });
    },
    requestEditorJump(file, line) {
      set({
        activeFile: file,
        editorJump: { file, line, nonce: Date.now() },
        rightTab: "code",
        rightOpen: true,
      });
    },
    setFileText(name, text) {
      if (!get().draft) return;
      get().mutate((draft) => {
        draft.files = { ...(draft.files ?? {}), [name]: text };
      });
    },
    addFile(name) {
      const clean = name.trim();
      if (!v2.isValidFileName(clean)) {
        get().setStatus("文件名需为 xxx.css，且不能包含路径分隔符", true, { toast: false });
        return;
      }
      const files = get().draft?.files;
      if (files && Object.hasOwn(files, clean)) {
        get().setStatus(`文件已存在：${clean}`, true, { toast: false });
        return;
      }
      get().mutate((draft) => {
        draft.files = { ...(draft.files ?? {}), [clean]: "" };
      });
      set({ activeFile: clean });
    },
    renameFile(oldName, newName) {
      const clean = newName.trim();
      if (!v2.isValidFileName(clean) || clean === oldName) {
        get().setStatus("新文件名需为 xxx.css", true, { toast: false });
        return;
      }
      const files = get().draft?.files;
      if (files && Object.hasOwn(files, clean)) {
        get().setStatus(`文件已存在：${clean}`, true, { toast: false });
        return;
      }
      get().mutate((draft) => {
        const files = { ...(draft.files ?? {}) };
        const text = files[oldName] ?? "";
        delete files[oldName];
        files[clean] = text;
        draft.files = files;
      });
      if (get().activeFile === oldName) set({ activeFile: clean });
      if (get().editorSelection?.file === oldName) {
        set({ editorSelection: { ...get().editorSelection!, file: clean } });
      }
    },
    deleteFile(name) {
      get().mutate((draft) => {
        const files = { ...(draft.files ?? {}) };
        delete files[name];
        draft.files = files;
      });
      if (get().activeFile === name) {
        set({ activeFile: Object.keys(get().draft?.files ?? {})[0] ?? "" });
      }
    },
    addCandidate() {
      const draft = get().draft;
      if (!draft) return;
      if (get().candidates.length >= 4) {
        get().setStatus("最多保留 4 个候选，先删除一个再存", false, { toast: true });
        return;
      }
      const letter = String.fromCharCode(65 + get().candidates.length);
      const candidate: Candidate = {
        id: `cand-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: `候选 ${letter}`,
        theme: v2.clone(draft),
        createdAt: Date.now(),
        sourceRevision: get().revision,
      };
      set({ candidates: [...get().candidates, candidate] });
      pushTx({ kind: "session", status: "info", title: `已存为「${candidate.name}」`, detail: `r${get().revision}` });
      get().setStatus(`已把当前草稿存为「${candidate.name}」（r${get().revision}）`);
    },
    removeCandidate(id) {
      set({ candidates: get().candidates.filter((item) => item.id !== id), comparison: null });
    },
    renameCandidate(id, name) {
      const clean = name.trim().slice(0, 40);
      if (!clean) return;
      set({
        candidates: get().candidates.map((item) => (item.id === id ? { ...item, name: clean } : item)),
      });
    },
    applyCandidate(id) {
      const candidate = get().candidates.find((item) => item.id === id);
      const draft = get().draft;
      if (!candidate || !draft) return;
      const next = v2.clone(candidate.theme);
      next.id = draft.id;
      next.label = draft.label;
      next.builtin = draft.builtin;
      applyDraft(next);
      void get().flushPatch();
      pushTx({ kind: "session", status: "success", title: `已采用「${candidate.name}」`, revision: get().revision });
      get().setStatus(`已采用「${candidate.name}」作为当前草稿`);
      get().pushToast(
        { key: "v2.candidate", kind: "success", title: `已采用「${candidate.name}」`, detail: "可继续编辑或按 Ctrl/⌘+Z 撤销" },
        { ttl: 3200 },
      );
    },
    applyThemeToDraft(theme, label) {
      const draft = get().draft;
      if (!draft) return;
      const next = v2.clone(theme);
      next.id = draft.id;
      next.label = draft.label;
      next.builtin = draft.builtin;
      applyDraft(next);
      void get().flushPatch();
      pushTx({ kind: "session", status: "success", title: `已应用到草稿：${label}`, revision: get().revision });
      get().setStatus(`已应用「${label}」到当前草稿`);
    },
    setCollabMode: (collabMode) => set({ collabMode }),
    setCollabInstruction: (collabInstruction) => set({ collabInstruction }),
    async attachContext(text, meta) {
      const full = text.trim();
      if (!full) return false;
      if (!get().session.active) {
        set({
          session: {
            active: true,
            stopped: false,
            baselineRevision: get().revision,
            baselineTheme: get().draft ? v2.clone(get().draft) : null,
            startedAt: Date.now(),
          },
        });
      }
      const title = meta?.title ?? "附加设计上下文到宿主 AI";
      const txId = pushTx({ kind: "context", status: "pending", title, detail: `${full.length} 字符` });
      let short = "";
      let contextError = "";
      try {
        const raw = (await v2Context(full, meta?.attachment)) as { text?: unknown } | string;
        short = typeof raw === "string" ? raw : String((raw as { text?: unknown })?.text ?? "");
        short = short.replace(/\s+/g, " ").trim().slice(0, 200);
      } catch (error) {
        contextError = errorMessage(error);
      }
      if (!short) {
        try {
          await invoke("clipboard.writeText", { text: full });
          updateTx(txId, {
            status: "info",
            title: "已把完整上下文复制到剪贴板",
            detail: `${contextError || "studio.v2 context 没有返回短引用"} · ${full.length} 字符`,
          });
          get().pushToast(
            {
              key: "v2.context",
              kind: "info",
              title: "宿主 AI 输入不可用，已复制完整上下文",
              detail: `原因：${contextError || "没有拿到短引用提示词"}\n请手动粘贴到 AI 输入框。`,
            },
            { ttl: 7000 },
          );
          get().setStatus(`已复制完整上下文到剪贴板（${contextError || "没有短引用"}）`, true, { toast: false });
        } catch (clipError) {
          updateTx(txId, {
            status: "error",
            title: "附加失败",
            detail: `${contextError}；剪贴板也失败：${errorMessage(clipError)}`,
          });
          get().setStatus(`附加失败：${contextError || errorMessage(clipError)}`, true);
        }
        return false;
      }
      try {
        const result = (await submitDesignContext(short)) as { shown?: unknown; ok?: unknown; reason?: unknown };
        const shown = result?.shown ?? result?.ok ?? true;
        if (shown === false) throw new Error(String(result?.reason ?? "宿主没有显示这条建议"));
        updateTx(txId, {
          status: "success",
          title: "已把引用提示词填入宿主 AI 输入框",
          detail: `${short} · 需在输入框接纳建议后自行发送`,
        });
        get().pushToast(
          {
            key: "v2.context",
            kind: "success",
            title: "已附加到宿主 AI 输入框（建议）",
            detail: `${short}\n请确认建议内容后自行发送；完整上下文已随 studio.v2 context 记录。`,
          },
          { ttl: 5200 },
        );
        get().setStatus("已把上下文引用附加到宿主 AI 输入框 · 请确认建议后自行发送");
        return true;
      } catch (error) {
        const reason = errorMessage(error);
        try {
          await invoke("clipboard.writeText", { text: full });
          updateTx(txId, {
            status: "info",
            title: "宿主没有显示建议，已复制完整上下文",
            detail: `${reason} · ${full.length} 字符`,
          });
          get().pushToast(
            {
              key: "v2.context",
              kind: "info",
              title: "宿主 AI 输入不可用，已复制完整上下文到剪贴板",
              detail: `原因：${reason}\n请手动粘贴到 AI 输入框。`,
            },
            { ttl: 7000 },
          );
          get().setStatus(`宿主 AI 输入不可用（${reason}），已复制完整上下文到剪贴板`, true, { toast: false });
        } catch (clipError) {
          updateTx(txId, {
            status: "error",
            title: "附加失败",
            detail: `${reason}；剪贴板也失败：${errorMessage(clipError)}`,
          });
          get().setStatus(`附加失败：${reason}`, true);
        }
        return false;
      }
    },
    startSession() {
      if (get().session.active) return;
      const draft = get().draft;
      set({
        session: {
          active: true,
          stopped: false,
          baselineRevision: get().revision,
          baselineTheme: draft ? v2.clone(draft) : null,
          startedAt: Date.now(),
        },
      });
      pushTx({ kind: "session", status: "info", title: `开始协作会话 · 基线 r${get().revision}`, revision: get().revision });
      get().setStatus(`已记录协作基线 r${get().revision} · 可随时整体回退`);
    },
    stopSession() {
      if (patchTimer) {
        window.clearTimeout(patchTimer);
        patchTimer = 0;
      }
      set({ session: { ...get().session, active: true, stopped: true } });
      pushTx({ kind: "session", status: "info", title: "已停止自动同步", detail: "本地修改仍保留在草稿里，可手动保存或整体回退" });
      get().setStatus("已停止自动同步 · 本地草稿保留，可恢复同步或整体回退");
    },
    resumeSession() {
      set({ session: { ...get().session, active: true, stopped: false } });
      pushTx({ kind: "session", status: "info", title: "已恢复自动同步" });
      get().setStatus("已恢复自动同步");
      void get().refreshV2("恢复同步");
      schedulePatch(0);
    },
    async rollbackSession() {
      const session = get().session;
      if (session.baselineRevision === null && !session.baselineTheme) {
        get().setStatus("还没有协作基线，先附加一次上下文或开始会话", false, { toast: true });
        return;
      }
      const baselineRevision = session.baselineRevision;
      const baselineTheme = session.baselineTheme;
      if (baselineRevision !== null) {
        await get().restoreV2(baselineRevision);
        const current = get().draft;
        if (current && v2.deepEqual(current, baselineTheme ?? current) === false && baselineTheme) {
          /* restore 由宿主完成；若返回内容与基线不一致，以宿主结果为准 */
        }
        set({
          session: {
            ...get().session,
            active: true,
            stopped: false,
            baselineRevision: get().revision,
            baselineTheme: current ? v2.clone(current) : null,
          },
        });
        pushTx({ kind: "session", status: "success", title: `整体回退到 r${baselineRevision}`, revision: get().revision });
        return;
      }
      if (baselineTheme) {
        const draft = get().draft;
        if (!draft) return;
        const next = v2.clone(baselineTheme);
        next.id = draft.id;
        next.label = draft.label;
        next.builtin = draft.builtin;
        applyDraft(next);
        await get().flushPatch();
        set({
          session: { ...get().session, active: true, stopped: false, baselineRevision: get().revision, baselineTheme: v2.clone(next) },
        });
        pushTx({ kind: "session", status: "success", title: "整体回退到会话基线", revision: get().revision });
        get().setStatus("已回退到会话基线");
      }
    },
    clearTransactions: () => set({ transactions: [] }),
    async trialTheme(id) {
      if (get().comparison) {
        get().setStatus("正在对比候选，请先返回草稿或采用候选再试用。", true);
        return;
      }
      const target = id ?? get().active;
      if (!target) return;
      if (!get().v2Available) {
        get().setStatus("当前宿主不支持试用接口", true, { toast: true });
        return;
      }
      const txId = pushTx({ kind: "trial", status: "pending", title: `试用「${target}」15 秒` });
      try {
        const current = get().active === target;
        if (current) await get().flushPatch();
        if (current && (get().active !== target || get().conflict || get().syncing === "error")) {
          throw new Error("草稿已切换或未同步，请检查版本后重试");
        }
        const revision = current ? get().revision : (await v2Read(target)).revision;
        const raw = (await v2Trial(target, revision)) as { ok?: boolean; confirmed?: boolean; expiresAt?: number; revision?: number; applied?: string; error?: string };
        if (raw?.ok === false) throw new Error(raw.error ?? "宿主拒绝了试用");
        if (raw?.confirmed === false) {
          updateTx(txId, { status: "info", title: `已取消试用「${target}」` });
          get().setStatus("已取消试用，宿主已恢复原主题");
          get().pushToast({ key: "v2.trial", kind: "info", title: "已取消试用", detail: "宿主已恢复原主题" }, { ttl: 3200 });
          return;
        }
        if (raw?.confirmed === true) {
          set({ applied: raw?.applied ?? target });
          if (get().active === target) await get().refreshV2('同步已确认的试用版本');
          updateTx(txId, { status: "success", title: `试用已确认并应用「${target}」`, revision: raw?.revision });
          get().setStatus(`试用已确认并应用「${target}」`);
          get().pushToast({ key: "v2.trial", kind: "success", title: `试用已确认并应用「${target}」` }, { ttl: 3600 });
          return;
        }
        updateTx(txId, {
          status: "success",
          title: `已开始试用「${target}」`,
          detail: raw?.expiresAt ? `至 ${v2.formatTime(raw.expiresAt)} 自动恢复` : "15 秒后宿主自动恢复",
        });
        get().setStatus(`正在试用「${target}」· 15 秒后自动恢复`);
        get().pushToast(
          {
            key: "v2.trial",
            kind: "info",
            title: `正在试用「${target}」`,
            detail: "宿主会在 15 秒后自动恢复原主题；请在宿主的试用提示条里确认或取消。",
          },
          { ttl: 4600 },
        );
      } catch (error) {
        updateTx(txId, { status: "error", title: "试用失败", detail: errorMessage(error) });
        get().setStatus(`试用失败：${errorMessage(error)}`, true);
      }
    },
    async exportV2(format, variant) {
      const id = get().active;
      if (!id) return;
      if (!get().v2Available) {
        get().setStatus("当前宿主不支持 v2 导出", true, { toast: true });
        return;
      }
      const label = format === "plugin" ? "静态主题插件" : format === "css" ? "CSS" : "项目包";
      const txId = pushTx({ kind: "export", status: "pending", title: `导出${label}`, detail: id });
      try {
        await get().flushPatch();
        if (id !== get().active || get().syncing !== 'idle' || get().remoteUpdate) throw Error('请先解决草稿同步问题');
        const raw = (await v2Export(id, format, get().preview.image || undefined, variant)) as {
          ok?: boolean;
          canceled?: boolean;
          path?: string;
          file?: string;
          bytes?: number;
          error?: string;
          css?: string;
        };
        if (raw?.canceled) {
          updateTx(txId, { status: "info", title: "已取消导出" });
          get().setStatus("已取消导出");
          return;
        }
        if (raw?.ok === false) throw new Error(raw.error ?? "导出失败");
        const path = String(raw?.path ?? raw?.file ?? "");
        const bytes = Number(raw?.bytes ?? 0);
        if (format === "css" && typeof raw?.css === "string") {
          try {
            await invoke("clipboard.writeText", { text: raw.css });
          } catch {
            /* 剪贴板不可用不影响文件导出 */
          }
        }
        updateTx(txId, {
          status: "success",
          title: `已导出${label}`,
          detail: `${path}${bytes ? ` · ${humanSize(bytes)}` : ""}`,
        });
        get().setStatus(`已导出「${get().draft?.label ?? id}」${label}${path ? ` → ${path}` : ""}`);
        get().pushToast(
          {
            key: "v2.export",
            kind: "success",
            title: `已导出${label}`,
            detail: path || undefined,
            mono: Boolean(path),
            action: path ? { label: "复制路径", run: () => void get().copyPath(path) } : undefined,
          },
          { ttl: 5200 },
        );
      } catch (error) {
        const message = errorMessage(error);
        updateTx(txId, { status: "error", title: `导出${label}失败`, detail: message });
        get().setStatus(`导出失败：${message}`, true);
      }
    },
    async setLayout(mode) {
      try {
        await setPanelLayout(mode);
        const label = mode === "focus" ? "专注工作面板" : mode === "split" ? "并排协作" : "退出布局切换";
        get().setStatus(`已切换布局：${label}`);
      } catch (error) {
        get().setStatus(`布局切换失败：${errorMessage(error)}`, true);
      }
    },
    async refreshAssets() {
      if (!get().v2Available) return;
      set({ assetsLoading: true, assetsError: "" });
      try {
        const list = await v2Assets();
        set({ assets: normalizeAssets(list), assetsLoading: false });
      } catch (error) {
        set({ assetsLoading: false, assetsError: errorMessage(error) });
      }
    },
    async importAssetFile(file) {
      if (!get().v2Available) return;
      const txId = pushTx({ kind: "import" as never, status: "pending", title: `导入素材「${file.name}」` });
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const raw = (await v2ImportAsset(file.name, bytes)) as { ok?: boolean; id?: string; error?: string };
        if (raw?.ok === false) throw new Error(raw.error ?? "宿主拒绝了素材");
        await get().refreshAssets();
        updateTx(txId, { status: "success", title: `已导入素材「${file.name}」`, detail: raw?.id ? `id ${raw.id}` : undefined });
        get().setStatus(`已导入素材「${file.name}」`);
        get().pushToast(
          { key: "v2.asset", kind: "success", title: `已导入素材「${file.name}」`, detail: raw?.id ? `素材 ID：${raw.id}` : humanSize(file.size) },
          { ttl: 3600 },
        );
      } catch (error) {
        const message = errorMessage(error);
        updateTx(txId, { status: "error", title: "素材导入失败", detail: message });
        get().setStatus(`素材导入失败：${message}`, true);
      }
    },
    async importProjectFile(file) {
      if (!get().v2Available) return;
      const txId = pushTx({ kind: "import" as never, status: "pending", title: `导入「${file.name}」` });
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const raw = (await v2Import(file.name, bytes)) as Record<string, unknown> | undefined;
        let nextId = "";
        let snapshot: { draft: ThemeV2; saved: ThemeV2; revision: number } | null = null;
        try {
          snapshot = normalizeSnapshot(raw, String(raw?.id ?? ""));
          nextId = snapshot.draft.id;
        } catch {
          const nested = (raw?.theme ?? raw?.draft ?? raw) as { id?: string } | undefined;
          nextId = String(raw?.id ?? nested?.id ?? "");
        }
        try {
          const library = (await invoke("studio.library")) as LibraryResponse;
          set({ themes: asThemes(library.themes), images: asImages(library.images), orphans: asOrphans(library.orphans) });
        } catch {
          /* 主题库刷新失败不影响导入结果 */
        }
        if (nextId) {
          set({ active: nextId });
          void invoke("studio.state.put", { state: { active: nextId } }).catch(() => {});
          if (snapshot) adoptSnapshot(snapshot);
          else await get().readV2(nextId);
          updateTx(txId, { status: "success", title: `已导入「${file.name}」`, detail: `主题 ${nextId}` });
          get().setStatus(`已导入「${file.name}」→ ${nextId}`);
        } else {
          updateTx(txId, { status: "success", title: `已导入「${file.name}」`, detail: "主题库已刷新" });
          get().setStatus(`已导入「${file.name}」· 主题库已刷新`);
        }
      } catch (error) {
        const message = errorMessage(error);
        updateTx(txId, { status: "error", title: "导入失败", detail: message });
        get().setStatus(`导入失败：${message}`, true);
      }
    },

  };
});

/* ------------------------------------------------------------ 宿主外观 */

/**
 * 只取基调与语言：工坊自己的界面用 --ui-* 变量，永远稳定可读。
 *
 * 刻意不订阅宿主注入的插件主题 CSS —— 对一个主题编辑器来说那恰恰是错的：正在编辑
 * 的主题会顺着 .sidebar-body / .work-panel-main 这些真实选择器糊到面板自己的
 * 预览上，预览就不再等于「这份设计单独长什么样」。
 */
export function initAppearance(): () => void {
  const root = document.documentElement;
  const apply = (raw: { base?: string; locale?: string } | undefined) => {
    const value = raw?.base;
    const base =
      value === "light" || value === "dark"
        ? value
        : window.matchMedia?.("(prefers-color-scheme: light)").matches
          ? "light"
          : "dark";
    const locale = String(raw?.locale ?? navigator.language ?? "").toLowerCase();
    root.dataset.theme = base;
    root.dataset.lang = locale.startsWith("zh") ? "zh" : "en";
    root.lang = locale.startsWith("zh") ? "zh-CN" : "en";
  };
  apply({ locale: navigator.language });
  void invoke("app.getAppearance")
    .then(apply)
    .catch(() => {
      /* 旧宿主没有这个 channel：保留上面那帧 */
    });
  return on("appearance:changed", (payload) => apply(payload as { base?: string; locale?: string }));
}

useStudio.subscribe((state, previous) => {
  if (state.comparison && (state.draft !== previous.draft || state.active !== previous.active)) {
    useStudio.setState({ comparison: null });
  }
});
