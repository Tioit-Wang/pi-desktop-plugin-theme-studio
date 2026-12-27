/**
 * v2 主题模型与面板通道的数据形状。
 *
 * 主题顶层字段（schemaVersion / variables / shared / components / files）与
 * lib/v2/compiler.mjs 的 ThemeV2 对齐；跨进程请求/响应由 src/lib/v2-bridge.ts
 * 做容错归一化，界面永远只看到这里的类型。
 */
import type { PreviewView, Theme, ThemeComponentRule } from "@/lib/types";

export type Styles = Record<string, string>;

export type ComponentRule = ThemeComponentRule;

export type ThemeV2 = Theme & {
  schemaVersion?: number;
  variables?: Styles;
  shared?: Record<string, Styles>;
  components?: ComponentRule[];
  files?: Record<string, string>;
};

export type CatalogEntry = {
  id: string;
  scene?: string;
  parent?: string;
  type?: string;
  label: string;
  selector: string;
  states: string[];
};

export type Bound = { id: string; x: number; y: number; width: number; height: number };

export type V2Snapshot = { draft: ThemeV2; saved: ThemeV2; revision: number };

export type HistoryEntry = {
  aiGroup?: string;
  canUndoGroup?: boolean;
  revision: number;
  savedAt?: number;
  label?: string;
  theme?: ThemeV2;
  raw?: unknown;
};

export type DiagnosticItem = {
  severity: "error" | "warning" | "info";
  code?: string;
  message: string;
  id?: string;
  file?: string;
  index?: number;
  line?: number;
  column?: number;
  from?: number;
  to?: number;
  source?: "engine" | "local" | "host";
};

export type InspectRule = {
  selector?: string;
  styles?: Styles;
  source?: string;
  file?: string;
  line?: number;
};

export type InspectData = {
  styles: Styles;
  rules: InspectRule[];
  variables: Styles;
  diagnostics: DiagnosticItem[];
  raw: unknown;
};

export type PreviewData = {
  image: string;
  bounds: Bound[];
  components: CatalogEntry[];
};

export type SceneDef = {
  id: string;
  label: string;
  width: number;
  height: number;
  /** 对应的旧版预览视图（仅作场景元数据保留）。 */
  fallback?: PreviewView;
};

export type RightTab =
  | "props"
  | "vars"
  | "shared"
  | "code"
  | "history"
  | "check"
  | "assets"
  | "collab";

export type Candidate = {
  id: string;
  name: string;
  theme: ThemeV2;
  createdAt: number;
  sourceRevision?: number;

};

export type TxStatus = "pending" | "success" | "error" | "info" | "conflict";

export type TxEntry = {
  id: string;
  at: number;
  kind: "patch" | "save" | "restore" | "refresh" | "context" | "export" | "trial" | "session";
  status: TxStatus;
  title: string;
  detail?: string;
  revision?: number;
};

export type CollabMode = "analyze" | "optimize";

export type SessionState = {
  active: boolean;
  stopped: boolean;
  baselineRevision: number | null;
  baselineTheme: ThemeV2 | null;
  startedAt: number | null;
};

export const SCENES: SceneDef[] = [
  { id: "chat", label: "对话", width: 1280, height: 800, fallback: "chat" },
  { id: "settings", label: "设置", width: 1280, height: 800, fallback: "settings" },
  { id: "menu", label: "菜单", width: 1280, height: 800, fallback: "menu" },
  { id: "home", label: "首页", width: 1280, height: 800 },
  { id: "markdown", label: "Markdown", width: 1280, height: 800 },
  { id: "code", label: "代码块", width: 1280, height: 800 },
  { id: "sidebar", label: "左侧栏", width: 1280, height: 800 },
  { id: "tools", label: "工具调用", width: 1280, height: 800 },
  { id: "composer", label: "输入栏", width: 1280, height: 800 },
  { id: "workspace", label: "工作面板", width: 1280, height: 800 },
  { id: "dialog", label: "浮层与对话框", width: 1280, height: 800 },
];

export const SIZE_PRESETS: Array<{ id: string; label: string; width: number; height: number }> = [
  { id: "standard", label: "标准 1280×800", width: 1280, height: 800 },
  { id: "compact", label: "紧凑 1024×720", width: 1024, height: 720 },
  { id: "wide", label: "宽屏 1440×900", width: 1440, height: 900 },
  { id: "large", label: "全高清 1920×1080", width: 1920, height: 1080 },
  { id: "qhd", label: "大屏 2560×1440", width: 2560, height: 1440 },
];

/** 新文件的默认名（imported.css 永远排在最前，其余文件排在最后）。 */
export const DEFAULT_FILES: Record<string, string> = {
  "imported.css": "",
};

export const TAB_META: Array<{ id: RightTab; label: string; hint: string }> = [
  { id: "props", label: "属性", hint: "组件样式、状态、作用范围与实际生效样式" },
  { id: "vars", label: "变量", hint: "自定义变量、引用查询与旧版设计 Token" },
  { id: "shared", label: "共享", hint: "共享样式与组件关联" },
  { id: "code", label: "代码", hint: "多文件 CSS 源码、补全、诊断、差异与画布定位" },
  { id: "history", label: "历史", hint: "版本快照、对比、选择性恢复与整体回退" },
  { id: "check", label: "检查", hint: "引擎诊断、源码检查与对比度审计（不阻断保存）" },
  { id: "assets", label: "资源", hint: "图片素材、文件与模型统计" },
  { id: "collab", label: "协作", hint: "AI 上下文入口、事务反馈、候选对比与组合" },
];

/** 引擎 catalog 不可用时的兜底（与 lib/v2/compiler.mjs 的 catalog 同构）。 */
export const FALLBACK_CATALOG: CatalogEntry[] = [
  {
    id: "sidebar.session",
    label: "侧栏 · 会话",
    selector: ".thread-item",
    states: ["selected", "active", "archived", "pinned", "hover", "focus", "pressed", "disabled"],
  },
  {
    id: "sidebar.nav",
    label: "侧栏 · 导航",
    selector: ".sidebar-primary-item",
    states: ["selected", "active", "hover", "focus", "pressed", "disabled"],
  },
  {
    id: "chat.tool",
    label: "工具",
    selector: ".tool-row",
    states: [
      "expanded",
      "collapsed",
      "running",
      "success",
      "error",
      "denied",
      "skipped",
      "hover",
      "focus",
      "pressed",
      "disabled",
    ],
  },
  {
    id: "chat.tool.header",
    label: "工具 · 标题",
    selector: ".tool-row-header",
    states: [
      "expanded",
      "collapsed",
      "running",
      "success",
      "error",
      "denied",
      "skipped",
      "hover",
      "focus",
      "pressed",
      "disabled",
    ],
  },
  {
    id: "chat.tool.content",
    label: "工具 · 内容",
    selector: ".tool-row-body",
    states: [
      "expanded",
      "collapsed",
      "running",
      "success",
      "error",
      "denied",
      "skipped",
      "hover",
      "focus",
      "pressed",
      "disabled",
    ],
  },
  {
    id: "chat.tool.status",
    label: "工具 · 状态",
    selector: ":is(.tool-row-status, .tool-row-state, .activity-marker)",
    states: [
      "expanded",
      "collapsed",
      "running",
      "success",
      "error",
      "denied",
      "skipped",
      "hover",
      "focus",
      "pressed",
      "disabled",
    ],
  },
  {
    id: "chat.message.user",
    label: "用户消息",
    selector: ".message-row.user .message-bubble",
    states: ["hover", "focus", "pressed", "disabled"],
  },
  {
    id: "chat.message.assistant",
    label: "助手消息",
    selector: ".message-row.assistant .message-bubble",
    states: ["hover", "focus", "pressed", "disabled"],
  },
  { id: "composer", label: "输入栏", selector: ".composer-shell", states: ["hover", "focus", "pressed", "disabled"] },
];

export const STATE_LABELS: Record<string, string> = {
  hover: "悬停",
  focus: "聚焦",
  pressed: "按下",
  disabled: "禁用",
  active: "激活",
  selected: "选中",
  archived: "归档",
  pinned: "置顶",
  expanded: "展开",
  collapsed: "收起",
  running: "运行中",
  success: "成功",
  error: "失败",
  denied: "拒绝",
  skipped: "跳过",
};

export function stateLabel(state: string): string {
  return STATE_LABELS[state] ?? state;
}

/** 常见 CSS 属性（补全与属性分组用）。属性名一律 kebab-case。 */
export const COMMON_PROPERTIES: string[] = [
  "display",
  "position",
  "inset",
  "top",
  "right",
  "bottom",
  "left",
  "z-index",
  "width",
  "height",
  "min-width",
  "max-width",
  "min-height",
  "max-height",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "gap",
  "row-gap",
  "column-gap",
  "flex",
  "flex-direction",
  "flex-wrap",
  "align-items",
  "justify-content",
  "overflow",
  "overflow-x",
  "overflow-y",
  "background",
  "background-color",
  "background-image",
  "background-size",
  "background-position",
  "background-repeat",
  "color",
  "opacity",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-align",
  "text-decoration",
  "text-transform",
  "white-space",
  "text-overflow",
  "border",
  "border-width",
  "border-style",
  "border-color",
  "border-radius",
  "border-top",
  "border-bottom",
  "outline",
  "outline-offset",
  "box-shadow",
  "text-shadow",
  "filter",
  "backdrop-filter",
  "fill",
  "stroke",
  "stroke-width",
  "transition",
  "transition-duration",
  "transition-timing-function",
  "animation",
  "transform",
  "cursor",
  "content",
];

export const COLOR_PROPERTIES = new Set([
  "color",
  "background-color",
  "border-color",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "fill",
  "stroke",
  "text-decoration-color",
  "caret-color",
  "accent-color",
  "column-rule-color",
]);

export function isColorProperty(property: string): boolean {
  return COLOR_PROPERTIES.has(property) || /-color$/.test(property) || /^(--.*(color|bg|fg|ink|fill|stroke))/.test(property);
}

/** 旧版区域 id → 中文名（只用于左栏「旧版区域」组，取自 theme-core 的 REGIONS）。 */
export const LEGACY_REGION_FALLBACK = "shell";

export type AssetEntry = {
  id: string;
  name: string;
  ext?: string;
  mime?: string;
  bytes?: number;
  license?: string;
  versions?: unknown[];
  raw?: unknown;
};
