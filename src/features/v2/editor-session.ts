/**
 * 跨窗口编辑器状态快照（停靠视图 ↔ 独立窗口、重开面板时恢复）。
 *
 * 只保存界面自身的轻量状态：面板开关、检查器标签、选区、源码文件与行号、
 * 视口/缩放、内部列宽等。**不保存**草稿/主题内容、文件正文、历史事务、
 * 模拟画布内部状态或任何真实业务数据；实时画布自己的状态由画布模块负责。
 *
 * 该模块不依赖 React 或 store，方便独立验证与容错。
 */
import type { Zoom } from "@/lib/types";
import type { RightTab } from "@/lib/v2-types";

export const EDITOR_SESSION_KEY = "pi.theme.studio.editor-session.v1";
export const EDITOR_SESSION_VERSION = 1;

/** 超过这个时间的旧快照不再恢复，避免很久以后打开工坊被陈旧 UI 偏好覆盖。 */
const MAX_SNAPSHOT_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 60 * 1000;
const MAX_SELECTION = 24;
const MAX_STATES = 12;
const MAX_LINE = 100_000;

const RIGHT_TABS: readonly RightTab[] = [
  "props",
  "vars",
  "shared",
  "code",
  "history",
  "check",
  "assets",
  "collab",
];
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,119}$/;
const SCENE_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const STATE_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
const FILE_PATTERN = /^[^\u0000-\u001f\u007f]{1,120}$/;

export type EditorSessionSnapshot = {
  v: 1;
  at: number;
  /** 主题 id：用于只在同一主题上恢复选区 / 文件 / 视口等主题相关状态。 */
  themeId?: string;
  rightTab?: RightTab;
  propsMode?: "component" | "region";
  rightOpen?: boolean;
  libraryOpen?: boolean;
  mode?: "design" | "interact";
  zoom?: Zoom;
  scene?: string;
  sceneWidth?: number;
  sceneHeight?: number;
  leftWidth?: number;
  rightWidth?: number;
  activeFile?: string;
  editorLine?: number;
  selection?: string[];
  primary?: string | null;
  selectedStates?: string[];
};

export type EditorSessionSource = {
  themeId: string;
  rightTab: string;
  propsMode: string;
  rightOpen: boolean;
  libraryOpen: boolean;
  mode: string;
  zoom: Zoom;
  scene: string;
  sceneWidth: number;
  sceneHeight: number;
  leftWidth: number;
  rightWidth: number;
  activeFile: string;
  editorSelection: { file: string; text: string; line: number } | null;
  selection: string[];
  primary: string | null;
  selectedStates: string[];
};

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function clampRound(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function asBool(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function cleanIds(value: unknown, max: number): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !ID_PATTERN.test(item)) continue;
    if (!out.includes(item)) out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

function cleanStates(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !STATE_PATTERN.test(item)) continue;
    if (!out.includes(item)) out.push(item);
    if (out.length >= MAX_STATES) break;
  }
  return out;
}

function cleanZoom(value: unknown): Zoom | undefined {
  if (value === "fit") return "fit";
  const zoom = asFiniteNumber(value);
  if (zoom === undefined) return undefined;
  return Math.min(2, Math.max(0.15, Math.round(zoom * 100) / 100));
}

/** 把 store 中与编辑器界面相关的字段收敛成可持久化快照（白名单）。 */
export function captureEditorSession(source: EditorSessionSource): EditorSessionSnapshot {
  const snapshot: EditorSessionSnapshot = {
    v: EDITOR_SESSION_VERSION,
    at: Date.now(),
  };
  if (ID_PATTERN.test(source.themeId)) snapshot.themeId = source.themeId;
  if (RIGHT_TABS.includes(source.rightTab as RightTab)) {
    snapshot.rightTab = source.rightTab as RightTab;
  }
  if (source.propsMode === "component" || source.propsMode === "region") {
    snapshot.propsMode = source.propsMode;
  }
  snapshot.rightOpen = source.rightOpen;
  snapshot.libraryOpen = source.libraryOpen;
  if (source.mode === "design" || source.mode === "interact") snapshot.mode = source.mode;
  const zoom = cleanZoom(source.zoom);
  if (zoom !== undefined) snapshot.zoom = zoom;
  if (SCENE_PATTERN.test(source.scene)) snapshot.scene = source.scene;
  if (asFiniteNumber(source.sceneWidth) !== undefined) {
    snapshot.sceneWidth = clampRound(source.sceneWidth, 320, 2560);
  }
  if (asFiniteNumber(source.sceneHeight) !== undefined) {
    snapshot.sceneHeight = clampRound(source.sceneHeight, 240, 1600);
  }
  if (asFiniteNumber(source.leftWidth) !== undefined) {
    snapshot.leftWidth = clampRound(source.leftWidth, 196, 380);
  }
  if (asFiniteNumber(source.rightWidth) !== undefined) {
    snapshot.rightWidth = clampRound(source.rightWidth, 300, 600);
  }
  if (typeof source.activeFile === "string" && FILE_PATTERN.test(source.activeFile)) {
    snapshot.activeFile = source.activeFile;
  }
  const line = source.editorSelection?.line;
  if (
    source.editorSelection &&
    source.editorSelection.file === source.activeFile &&
    typeof line === "number" &&
    Number.isFinite(line) &&
    Number.isInteger(line) &&
    line >= 1 &&
    line <= MAX_LINE
  ) {
    snapshot.editorLine = line;
  }
  const selection = cleanIds(source.selection, MAX_SELECTION);
  if (selection?.length) snapshot.selection = selection;
  if (source.primary === null) snapshot.primary = null;
  else if (typeof source.primary === "string" && ID_PATTERN.test(source.primary)) {
    snapshot.primary = source.primary;
  }
  const states = cleanStates(source.selectedStates);
  if (states?.length) snapshot.selectedStates = states;
  return snapshot;
}

/** 把未知来源的数据归一化成快照；任何不合法的字段直接丢弃，不抛错。 */
export function normalizeEditorSession(raw: unknown): EditorSessionSnapshot | null {
  const record = asRecord(raw);
  if (!record) return null;
  if (record.v !== EDITOR_SESSION_VERSION) return null;
  const at = asFiniteNumber(record.at);
  if (at === undefined || at <= 0) return null;
  const snapshot: EditorSessionSnapshot = { v: EDITOR_SESSION_VERSION, at };
  if (typeof record.themeId === "string" && ID_PATTERN.test(record.themeId)) {
    snapshot.themeId = record.themeId;
  }
  if (typeof record.rightTab === "string" && RIGHT_TABS.includes(record.rightTab as RightTab)) {
    snapshot.rightTab = record.rightTab as RightTab;
  }
  if (record.propsMode === "component" || record.propsMode === "region") {
    snapshot.propsMode = record.propsMode;
  }
  const rightOpen = asBool(record.rightOpen);
  if (rightOpen !== undefined) snapshot.rightOpen = rightOpen;
  const libraryOpen = asBool(record.libraryOpen);
  if (libraryOpen !== undefined) snapshot.libraryOpen = libraryOpen;
  if (record.mode === "design" || record.mode === "interact") snapshot.mode = record.mode;
  const zoom = cleanZoom(record.zoom);
  if (zoom !== undefined) snapshot.zoom = zoom;
  if (typeof record.scene === "string" && SCENE_PATTERN.test(record.scene)) {
    snapshot.scene = record.scene;
  }
  const sceneWidth = asFiniteNumber(record.sceneWidth);
  if (sceneWidth !== undefined) snapshot.sceneWidth = clampRound(sceneWidth, 320, 2560);
  const sceneHeight = asFiniteNumber(record.sceneHeight);
  if (sceneHeight !== undefined) snapshot.sceneHeight = clampRound(sceneHeight, 240, 1600);
  const leftWidth = asFiniteNumber(record.leftWidth);
  if (leftWidth !== undefined) snapshot.leftWidth = clampRound(leftWidth, 196, 380);
  const rightWidth = asFiniteNumber(record.rightWidth);
  if (rightWidth !== undefined) snapshot.rightWidth = clampRound(rightWidth, 300, 600);
  if (typeof record.activeFile === "string" && FILE_PATTERN.test(record.activeFile)) {
    snapshot.activeFile = record.activeFile;
  }
  const editorLine = asFiniteNumber(record.editorLine);
  if (
    editorLine !== undefined &&
    Number.isInteger(editorLine) &&
    editorLine >= 1 &&
    editorLine <= MAX_LINE
  ) {
    snapshot.editorLine = editorLine;
  }
  const selection = cleanIds(record.selection, MAX_SELECTION);
  if (selection?.length) snapshot.selection = selection;
  if (record.primary === null) snapshot.primary = null;
  else if (typeof record.primary === "string" && ID_PATTERN.test(record.primary)) {
    snapshot.primary = record.primary;
  }
  const states = cleanStates(record.selectedStates);
  if (states?.length) snapshot.selectedStates = states;
  return snapshot;
}

function defaultStorage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function memoryStorage(): Storage | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

/**
 * 读取快照。同一分区下停靠视图与独立窗口共享 localStorage，因此移出 / 停靠
 * 后的新文档可以恢复；localStorage 不可用时退回 sessionStorage。
 */
export function readEditorSession(
  storage: Storage | null = defaultStorage(),
): EditorSessionSnapshot | null {
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(EDITOR_SESSION_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const snapshot = normalizeEditorSession(parsed);
  if (!snapshot) return null;
  const age = Date.now() - snapshot.at;
  if (age > MAX_SNAPSHOT_AGE_MS || age < -MAX_FUTURE_SKEW_MS) return null;
  return snapshot;
}

export function writeEditorSession(
  snapshot: EditorSessionSnapshot,
  storage: Storage | null = defaultStorage() ?? memoryStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(EDITOR_SESSION_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function clearEditorSession(storage: Storage | null = defaultStorage()): void {
  try {
    storage?.removeItem(EDITOR_SESSION_KEY);
  } catch {
    /* 忽略不可用存储 */
  }
}

/** 用于订阅比较：只比较编辑器相关字段，忽略预览/草稿/事务等更新。 */
export function sameEditorSessionSource(a: EditorSessionSource, b: EditorSessionSource): boolean {
  if (
    a.themeId !== b.themeId ||
    a.rightTab !== b.rightTab ||
    a.propsMode !== b.propsMode ||
    a.rightOpen !== b.rightOpen ||
    a.libraryOpen !== b.libraryOpen ||
    a.mode !== b.mode ||
    a.zoom !== b.zoom ||
    a.scene !== b.scene ||
    a.sceneWidth !== b.sceneWidth ||
    a.sceneHeight !== b.sceneHeight ||
    a.leftWidth !== b.leftWidth ||
    a.rightWidth !== b.rightWidth ||
    a.activeFile !== b.activeFile ||
    a.primary !== b.primary
  ) {
    return false;
  }
  const selA = a.editorSelection;
  const selB = b.editorSelection;
  if (Boolean(selA) !== Boolean(selB)) return false;
  if (selA && selB && (selA.file !== selB.file || selA.line !== selB.line)) return false;
  if (a.selection.length !== b.selection.length) return false;
  for (let index = 0; index < a.selection.length; index += 1) {
    if (a.selection[index] !== b.selection[index]) return false;
  }
  if (a.selectedStates.length !== b.selectedStates.length) return false;
  for (let index = 0; index < a.selectedStates.length; index += 1) {
    if (a.selectedStates[index] !== b.selectedStates[index]) return false;
  }
  return true;
}
