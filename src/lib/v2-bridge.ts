/**
 * studio.v2 面板通道的薄封装与响应归一化。
 *
 * 主进程/插件进程负责真实实现；这里对返回形状保持宽容（不同版本可能用
 * png / dataUrl、snapshots / history、computed / styles 之类的别名），
 * 但最终都归一化成 src/lib/v2-types.ts 里的类型。
 */
import { invoke } from "@/lib/bridge";
import type {
  Bound,
  AssetEntry,
  CatalogEntry,
  DiagnosticItem,
  HistoryEntry,
  InspectData,
  InspectRule,
  PreviewData,
  Styles,
  ThemeV2,
  V2Snapshot,
} from "@/lib/v2-types";

export class V2UnsupportedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "V2UnsupportedError";
  }
}

// A failure mentioning the channel or an unsupported file is not a missing channel.
export function isUnsupportedError(error: unknown): boolean {
  return error instanceof V2UnsupportedError ||
    /(?:unknown|unsupported|unrecognized) (?:panel )?channel\b|(?:未知|不支持的)(?:面板)?通道|studio\.v2 (?:channel )?(?:is )?(?:unavailable|not supported)/i.test(errorMessage(error));
}

export function errorMessage(error: unknown): string {
  return String((error as { message?: unknown } | null)?.message ?? error ?? "未知错误");
}

type Raw = Record<string, unknown>;

function asRecord(value: unknown): Raw {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function asStringRecord(value: unknown): Styles {
  const out: Styles = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [key, item] of Object.entries(value as Raw)) {
    if (typeof item === "string") out[key] = item;
    else if (typeof item === "number" || typeof item === "boolean") out[key] = String(item);
  }
  return out;
}

function normalizeShared(value: unknown): Record<string, Styles> {
  const out: Record<string, Styles> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [name, styles] of Object.entries(value as Raw)) out[name] = asStringRecord(styles);
  return out;
}

function normalizeComponents(value: unknown): ThemeV2["components"] {
  if (!Array.isArray(value)) return [];
  const out: NonNullable<ThemeV2["components"]> = [];
  for (const item of value) {
    const raw = asRecord(item);
    const id = asString(raw.id);
    if (!id) continue;
    const states = Array.isArray(raw.states)
      ? raw.states.filter((state): state is string => typeof state === "string")
      : undefined;
    const important = Array.isArray(raw.important)
      ? raw.important.filter((name): name is string => typeof name === "string")
      : undefined;
    out.push({
      id,
      ...(states && states.length ? { states } : {}),
      ...(typeof raw.kind === "string" && raw.kind ? { kind: raw.kind } : {}),
      ...(typeof raw.shared === "string" && raw.shared ? { shared: raw.shared } : {}),
      styles: asStringRecord(raw.styles),
      ...(important && important.length ? { important } : {}),
    });
  }
  return out;
}

/** 归一化一份 v2 主题（保留未知顶层字段）。 */
export function normalizeThemeV2(input: unknown): ThemeV2 | null {
  const raw = asRecord(input);
  const nested = raw.theme && typeof raw.theme === "object" ? asRecord(raw.theme) : raw;
  const id = asString(nested.id);
  if (!id) return null;
  const regions =
    nested.regions && typeof nested.regions === "object" && !Array.isArray(nested.regions)
      ? (nested.regions as ThemeV2["regions"])
      : {};
  return {
    ...(nested as unknown as ThemeV2),
    id,
    label: asString(nested.label, id),
    base: nested.base === "light" ? "light" : "dark",
    tokens: asStringRecord(nested.tokens),
    regions,
    sidebarImage: nested.sidebarImage as ThemeV2["sidebarImage"],
    builtin: nested.builtin === true ? true : undefined,
    schemaVersion: 2,
    variables: asStringRecord(nested.variables),
    shared: normalizeShared(nested.shared),
    components: normalizeComponents(nested.components),
    files: asStringRecord(nested.files),
  };
}

export function normalizeSnapshot(raw: unknown, id: string): V2Snapshot {
  const obj = asRecord(raw);
  if (obj.ok === false) throw Object.assign(new Error(asString(obj.error, "studio.v2 请求失败")), { code: obj.code });
  const draft =
    normalizeThemeV2(obj.draft) ?? normalizeThemeV2(obj.theme) ?? normalizeThemeV2(raw) ?? null;
  if (!draft) throw new Error(`studio.v2 没有返回主题草稿（${id || "无 id"}）`);
  const saved = normalizeThemeV2(obj.saved) ?? draft;
  if (id && (draft.id !== id || saved.id !== id)) throw Error("返回的草稿与请求的主题不匹配");
  const revision = asNumber(obj.revision ?? obj.rev, NaN);
  return { draft, saved, revision: Number.isFinite(revision) ? revision : 0 };
}

function normalizeCatalog(value: unknown): CatalogEntry[] {
  if (!Array.isArray(value)) return [];
  const out: CatalogEntry[] = [];
  for (const item of value) {
    const raw = asRecord(item);
    const id = asString(raw.id);
    if (!id) continue;
    out.push({
      id,
      label: asString(raw.label, id),
      scene: asString(raw.scene),
      parent: asString(raw.parent),
      type: asString(raw.type),
      selector: asString(raw.selector),
      states: Array.isArray(raw.states)
        ? raw.states.filter((state): state is string => typeof state === "string")
        : [],
    });
  }
  return out;
}

function normalizeBound(value: unknown): Bound | null {
  if (Array.isArray(value) && value.length >= 5) {
    const [id, x, y, width, height] = value;
    if (typeof id !== "string") return null;
    return { id, x: asNumber(x), y: asNumber(y), width: asNumber(width), height: asNumber(height) };
  }
  const raw = asRecord(value);
  const id = asString(raw.id);
  if (!id) return null;
  const width = asNumber(raw.width ?? raw.w);
  const height = asNumber(raw.height ?? raw.h);
  if (!(width > 0) || !(height > 0)) return null;
  return {
    id,
    x: asNumber(raw.x ?? raw.left),
    y: asNumber(raw.y ?? raw.top),
    width,
    height,
  };
}

function normalizeDiagnostics(value: unknown): DiagnosticItem[] {
  if (!Array.isArray(value)) return [];
  const out: DiagnosticItem[] = [];
  for (const item of value) {
    const raw = asRecord(item);
    const message = asString(raw.message ?? raw.text);
    if (!message) continue;
    const severityRaw = asString(raw.severity ?? raw.level, "warning").toLowerCase();
    const severity =
      severityRaw === "error" || severityRaw === "danger"
        ? "error"
        : severityRaw === "info" || severityRaw === "hint"
          ? "info"
          : "warning";
    out.push({
      severity,
      code: asString(raw.code) || undefined,
      message,
      id: asString(raw.id ?? raw.component) || undefined,
      file: asString(raw.file) || undefined,
      line: Number.isFinite(Number(raw.line)) ? Number(raw.line) : undefined,
      column: Number.isFinite(Number(raw.column ?? raw.col)) ? Number(raw.column ?? raw.col) : undefined,
      source: "host",
    });
  }
  return out;
}

export function normalizeInspect(raw: unknown): InspectData {
  const root = asRecord(raw);
  const obj = asRecord(root.data ?? root.result ?? root) as Raw;
  let styles = asStringRecord(
    obj.styles ?? obj.computed ?? obj.computedStyles ?? obj.computedStyle ?? obj.style ?? obj.declarations ?? obj.properties,
  );
  if (!Object.keys(styles).length) {
    const reserved = new Set(["ok", "id", "revision", "projectId", "raw", "data", "result", "rules", "matched", "matchedRules", "cascade", "sources", "variables", "resolvedVariables", "customProperties", "cssVariables", "diagnostics", "issues"]);
    for (const [key, value] of Object.entries(obj)) {
      if (reserved.has(key)) continue;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        styles[key] = String(value);
      }
    }
  }
  const variables = asStringRecord(
    obj.variables ?? obj.resolvedVariables ?? obj.customProperties ?? obj.cssVariables,
  );
  const rulesRaw = obj.rules ?? obj.matched ?? obj.matchedRules ?? obj.cascade ?? obj.sources;
  const rules: InspectRule[] = [];
  if (Array.isArray(rulesRaw)) {
    for (const item of rulesRaw) {
      const rule = asRecord(item);
      const stylesRecord = asStringRecord(rule.styles ?? rule.declarations ?? rule.properties);
      const selector = asString(rule.selector ?? rule.rule);
      const source = asString(rule.source ?? rule.origin) || undefined;
      const file = asString(rule.file) || undefined;
      const line = Number.isFinite(Number(rule.line)) ? Number(rule.line) : undefined;
      if (selector || Object.keys(stylesRecord).length || file) {
        rules.push({
          selector: selector || undefined,
          styles: Object.keys(stylesRecord).length ? stylesRecord : undefined,
          source,
          file,
          line,
        });
      }
    }
  }
  const diagnostics = normalizeDiagnostics(obj.diagnostics ?? obj.issues);
  return { styles, rules, variables, diagnostics, raw };
}

export async function v2Read(id: string): Promise<V2Snapshot> {
  const raw = await invoke("studio.v2", { action: "read", id });
  return normalizeSnapshot(raw, id);
}

export async function v2Patch(
  id: string,
  baseRevision: number,
  changes: Record<string, unknown>,
): Promise<V2Snapshot> {
  const raw = await invoke("studio.v2", { action: "patch", id, baseRevision, changes });
  return normalizeSnapshot(raw, id);
}

export async function v2Save(id: string, baseRevision?: number): Promise<V2Snapshot> {
  const raw = await invoke("studio.v2", { action: "save", id, baseRevision });
  return normalizeSnapshot(raw, id);
}

export async function v2Restore(id: string, revision: number, baseRevision: number): Promise<V2Snapshot> {
  const raw = await invoke("studio.v2", { action: "restore", id, revision, baseRevision });
  return normalizeSnapshot(raw, id);
}

export function normalizeHistory(raw: unknown): HistoryEntry[] {
  const root = asRecord(raw);
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(root.history)
      ? root.history
      : Array.isArray(root.snapshots)
        ? root.snapshots
        : Array.isArray(root.revisions)
          ? root.revisions
          : [];
  const entries: HistoryEntry[] = [];
  list.forEach((item, index) => {
    const rawItem = asRecord(item);
    const revision = asNumber(rawItem.revision ?? rawItem.rev ?? rawItem.version, index);
    const themeCandidate =
      rawItem.theme ??
      rawItem.draft ??
      rawItem.saved ??
      rawItem.snapshot ??
      (rawItem.id ? rawItem : undefined);
    const theme = normalizeThemeV2(themeCandidate) ?? undefined;
    const savedAtRaw = rawItem.savedAt ?? rawItem.at ?? rawItem.time ?? rawItem.createdAt;
    const savedAt = Number.isFinite(Number(savedAtRaw)) ? Number(savedAtRaw) : undefined;
    const actionLabels: Record<string, string> = {
      seed: "初始",
      patch: "草稿修改",
      save: "保存",
      restore: "恢复",
      undo: "撤销",
      redo: "重做",
    };
    const action = asString(rawItem.action);
    const rawLabel = asString(rawItem.message ?? rawItem.note ?? rawItem.label);
    const label = action
      ? `${actionLabels[action] ?? action}${rawLabel ? ` · ${rawLabel}` : ""}`
      : rawLabel || undefined;
    const aiGroup = rawItem.actor === 'AI' ? asString(rawItem.group) : undefined;
    entries.push({ revision, savedAt, label: aiGroup ? `AI · ${label ?? action}` : label, theme, raw: item,
      aiGroup, canUndoGroup: rawItem.canUndoGroup === true });
  });
  entries.sort((a, b) => b.revision - a.revision);
  return entries;
}

export async function v2History(id: string, revision?: number): Promise<HistoryEntry[]> {
  const raw = await invoke("studio.v2", { action: "history", id, revision });
  return normalizeHistory(raw);
}

export type PreviewParams = {
  id?: string;
  scene: string;
  width: number;
  height: number;
  component?: string;
  states?: string[];
  theme?: ThemeV2;
};

export async function v2Preview(params: PreviewParams): Promise<PreviewData> {
  const raw = await invoke("studio.v2", { action: "preview", ...params });
  const obj = asRecord(raw);
  if (obj.ok === false) throw new Error(asString(obj.error, "预览失败"));
  let image = asString(obj.image ?? obj.png ?? obj.dataUrl ?? obj.screenshot ?? obj.data);
  if (image && !/^(data:|https?:|blob:)/.test(image)) image = `data:image/png;base64,${image}`;
  if (!image) throw new Error(asString(obj.error, "预览没有返回图像"));
  const boundsRaw = Array.isArray(obj.bounds) ? obj.bounds : [];
  const bounds: Bound[] = [];
  for (const item of boundsRaw) {
    const bound = normalizeBound(item);
    if (bound) bounds.push(bound);
  }
  const components = normalizeCatalog(obj.components ?? obj.catalog);
  return { image, bounds, components };
}

export async function v2Inspect(params: PreviewParams): Promise<InspectData> {
  const raw = await invoke("studio.v2", { action: "inspect", ...params });
  return normalizeInspect(raw);
}

export async function v2Trial(id: string, baseRevision: number): Promise<unknown> {
  return invoke("studio.v2", { action: "trial", id, baseRevision });
}

export async function v2Context(text: string, attachment?: object): Promise<unknown> {
  return invoke("studio.v2", { action: "context", text, attachment });
}

export type ExportFormat = "plugin" | "css" | "project";

export async function v2Export(id: string, format: ExportFormat, preview?: string, variant?: 'dark' | 'light' | 'pair'): Promise<unknown> {
  return invoke("studio.v2", { action: "export", id, format, variant, ...(preview ? { preview } : {}) });
}

/* -------------------------------------------------- 正式接口扩展（A03/A04/U04） */

export async function setPanelLayout(mode: "focus" | "split" | "exit" | "edit" | "trial"): Promise<unknown> {
  return invoke("view.setLayout", { mode });
}

export async function submitDesignContext(text: string): Promise<unknown> {
  return invoke("view.designContext", { text });
}

export async function v2Create(theme: ThemeV2): Promise<unknown> {
  return invoke("studio.v2", { action: "create", theme });
}

export async function v2Fork(id: string, newId: string): Promise<unknown> {
  return invoke("studio.v2", { action: "fork", id, newId });
}

export async function v2Import(name: string, bytes: Uint8Array): Promise<unknown> {
  return invoke("studio.v2", { action: "import", name, bytes });
}

export async function v2ImportAsset(name: string, bytes: Uint8Array): Promise<unknown> {
  return invoke("studio.v2", { action: "importAsset", name, bytes });
}

export function normalizeAssets(raw: unknown): AssetEntry[] {
  const root = asRecord(raw);
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(root.assets)
      ? root.assets
      : Array.isArray(root.items)
        ? root.items
        : [];
  const out: AssetEntry[] = [];
  for (const item of list) {
    const entry = asRecord(item);
    const id = asString(entry.id);
    if (!id) continue;
    out.push({
      id,
      name: asString(entry.name, id),
      ext: asString(entry.ext) || undefined,
      mime: asString(entry.mime) || undefined,
      bytes: Number.isFinite(Number(entry.bytes)) ? Number(entry.bytes) : undefined,
      license: asString(entry.license) || undefined,
      versions: Array.isArray(entry.versions) ? entry.versions : undefined,
      raw: item,
    });
  }
  return out;
}

export async function v2Assets(): Promise<AssetEntry[]> {
  const raw = await invoke("studio.v2", { action: "assets" });
  return normalizeAssets(raw);
}
