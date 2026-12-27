/**
 * v2 纯函数工具：组件规则定位/更新、JSON merge patch、差异摘要、
 * 本地 CSS 检查、格式化、变量引用与上下文文本构造。
 * 不依赖 React 与 store，方便在面板与测试里复用。
 */
import { catalog as engineCatalog, compile, references as engineReferences } from "@/lib/v2-model";
import type { ThemeV2 } from "@/lib/v2-types";
import type {
  CatalogEntry,
  ComponentRule,
  DiagnosticItem,
  Styles,
} from "@/lib/v2-types";

export const ENGINE_CATALOG: CatalogEntry[] = Array.isArray(engineCatalog) ? engineCatalog : [];

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function normalizeStates(states: string[] | undefined): string[] {
  if (!Array.isArray(states)) return [];
  const unique = [...new Set(states.filter((state) => typeof state === "string" && state && state !== "default"))];
  return unique.sort();
}

export function sameStates(a: string[] | undefined, b: string[] | undefined): boolean {
  const left = normalizeStates(a);
  const right = normalizeStates(b);
  return left.length === right.length && left.every((state, index) => state === right[index]);
}

export function statesKey(states: string[] | undefined): string {
  return normalizeStates(states).join("+");
}

export function ruleKey(rule: Pick<ComponentRule, "id" | "states" | "kind">): string {
  return `${rule.id}|${rule.kind ?? ""}|${statesKey(rule.states)}`;
}

export function rulesOf(theme: ThemeV2): ComponentRule[] {
  return Array.isArray(theme.components) ? theme.components : [];
}

/** 类型和状态都是规则标识的一部分；不指定类型仅匹配通用规则。 */
export function findRule(
  theme: ThemeV2,
  id: string,
  states?: string[],
  kind?: string,
): ComponentRule | undefined {
  const wanted = normalizeStates(states);
  return rulesOf(theme).find(rule => rule.id === id && (rule.kind || undefined) === kind && sameStates(rule.states, wanted));
}

/** 组件的全部规则（按 states 分组展示用）。 */
export function rulesForComponent(theme: ThemeV2, id: string): ComponentRule[] {
  return rulesOf(theme).filter((rule) => rule.id === id);
}

/** 某组件在指定状态下「实际生效」的声明（共享样式 + 组件自身覆盖）。 */
export function effectiveStyles(theme: ThemeV2, id: string, states?: string[]): Styles {
  const rule = findRule(theme, id, states);
  if (!rule) return {};
  const shared = rule.shared && theme.shared ? theme.shared[rule.shared] : undefined;
  return { ...(shared ?? {}), ...rule.styles };
}

export function sharedStylesOf(theme: ThemeV2, name: string): Styles {
  return theme.shared?.[name] ?? {};
}

export function sharedUsage(theme: ThemeV2, name: string): ComponentRule[] {
  return rulesOf(theme).filter((rule) => rule.shared === name);
}

export function pruneRule(theme: ThemeV2, rule: ComponentRule): void {
  const empty = Object.keys(rule.styles).length === 0;
  const hasMeta = Boolean(rule.shared || rule.important?.length);
  if (empty && !hasMeta) {
    theme.components = rulesOf(theme).filter((item) => item !== rule);
    if (theme.components.length === 0) theme.components = [];
  }
}

/** 确保存在规则并交给 updater 修改；空规则在无元数据时自动清掉。 */
export function updateRule(
  theme: ThemeV2,
  id: string,
  states: string[] | undefined,
  updater: (rule: ComponentRule) => void,
  kind?: string,
): void {
  const wanted = normalizeStates(states);
  if (!Array.isArray(theme.components)) theme.components = [];
  let rule = findRule(theme, id, wanted, kind);
  if (!rule) {
    rule = { id, styles: {}, ...(kind ? { kind } : {}), ...(wanted.length ? { states: wanted } : {}) };
    theme.components.push(rule);
  }
  updater(rule);
  if (!Array.isArray(rule.important)) delete rule.important;
  else if (rule.important.length === 0) delete rule.important;
  if (!rule.kind) delete rule.kind;
  if (!rule.shared) delete rule.shared;
  pruneRule(theme, rule);
}

export function setRuleStyle(
  theme: ThemeV2,
  id: string,
  states: string[] | undefined,
  property: string,
  value: string,
  kind?: string,
): void {
  const prop = property.trim();
  if (!prop) return;
  const next = value.trim();
  updateRule(theme, id, states, (rule) => {
    if (!next) {
      delete rule.styles[prop];
      if (rule.important) rule.important = rule.important.filter((name) => name !== prop);
    } else {
      rule.styles[prop] = next;
    }
  }, kind);
}

export function setRuleImportant(
  theme: ThemeV2,
  id: string,
  states: string[] | undefined,
  property: string,
  important: boolean,
  kind?: string,
): void {
  updateRule(theme, id, states, (rule) => {
    const set = new Set(rule.important ?? []);
    if (important) set.add(property);
    else set.delete(property);
    rule.important = [...set];
  }, kind);
}

export function setRuleMeta(
  theme: ThemeV2,
  id: string,
  states: string[] | undefined,
  patch: { kind?: string; shared?: string },
  kind?: string,
): void {
  const wanted = normalizeStates(states);
  if (!Array.isArray(theme.components)) theme.components = [];
  let rule = findRule(theme, id, wanted, kind);
  if (!rule) {
    if (!patch.kind && !patch.shared) return;
    rule = { id, styles: {}, ...(kind ? { kind } : {}), ...(wanted.length ? { states: wanted } : {}) };
    theme.components.push(rule);
  }
  if (patch.kind !== undefined) {
    if (patch.kind.trim()) rule.kind = patch.kind.trim();
    else delete rule.kind;
  }
  if (patch.shared !== undefined) {
    if (patch.shared) rule.shared = patch.shared;
    else delete rule.shared;
  }
  pruneRule(theme, rule);
}

/** 解除共享关联：把共享样式合并进组件自身，再删掉 shared（与引擎 detachShared 一致）。 */
export function detachRuleShared(theme: ThemeV2, id: string, states?: string[], kind?: string): void {
  const rule = findRule(theme, id, states, kind);
  if (!rule?.shared) return;
  const shared = theme.shared?.[rule.shared];
  if (shared) rule.styles = { ...shared, ...rule.styles };
  delete rule.shared;
}

/** 重置组件：删掉这个组件的全部规则。 */
export function resetComponentRules(theme: ThemeV2, id: string): void {
  theme.components = rulesOf(theme).filter((rule) => rule.id !== id);
}

/** 复制组件样式（全部状态规则）到剪贴板对象。 */
export function exportComponentRules(theme: ThemeV2, id: string): ComponentRule[] {
  return clone(rulesForComponent(theme, id));
}

/** 粘贴样式：把复制来的规则合并到目标组件（同状态覆盖/合并属性）。 */
export function pasteComponentRules(theme: ThemeV2, id: string, rules: ComponentRule[]): void {
  for (const source of rules) {
    updateRule(theme, id, source.states, (rule) => {
      rule.styles = { ...rule.styles, ...source.styles };
      if (source.shared) rule.shared = source.shared;
      if (source.kind) rule.kind = source.kind;
      if (source.important?.length) {
        rule.important = [...new Set([...(rule.important ?? []), ...source.important])];
      }
    }, source.kind);
  }
}

/** 共享样式改名，并同步所有引用它的组件。 */
export function renameSharedStyle(theme: ThemeV2, oldName: string, newName: string): void {
  if (!theme.shared || oldName === newName) return;
  const name = newName.trim();
  if (!name || Object.hasOwn(theme.shared, name)) return;
  theme.shared[name] = theme.shared[oldName];
  delete theme.shared[oldName];
  for (const rule of rulesOf(theme)) if (rule.shared === oldName) rule.shared = name;
}

/** 删除共享样式：引用它的组件先解除关联（保留当前外观），避免留下悬空引用。 */
export function deleteSharedStyle(theme: ThemeV2, name: string): void {
  if (!theme.shared) return;
  for (const rule of rulesOf(theme)) {
    if (rule.shared === name) {
      rule.styles = { ...(theme.shared[name] ?? {}), ...rule.styles };
      delete rule.shared;
    }
  }
  delete theme.shared[name];
}

/* ------------------------------------------------------------ 合并与差异 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => deepEqual(item, b[index]));
  }
  if (isRecord(a) && isRecord(b)) {
    const keysA = Object.keys(a).filter((key) => a[key] !== undefined);
    const keysB = Object.keys(b).filter((key) => b[key] !== undefined);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((key) => deepEqual(a[key], b[key]));
  }
  return false;
}

/** JSON merge patch：对象递归合并，null 删除字段，数组与标量整体替换。 */
export function computeMergePatch(base: unknown, next: unknown): Record<string, unknown> | null {
  if (!isRecord(base) || !isRecord(next)) {
    return deepEqual(base, next) ? null : (isRecord(next) ? next : {});
  }
  const patch: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(base), ...Object.keys(next)]);
  for (const key of keys) {
    if (key === "builtin" || key === "schemaVersion") continue;
    const before = base[key];
    const after = next[key];
    if (after === undefined) {
      if (before !== undefined) patch[key] = null;
      continue;
    }
    if (deepEqual(before, after)) continue;
    if (isRecord(before) && isRecord(after)) {
      const nested = computeMergePatch(before, after);
      if (nested && Object.keys(nested).length) patch[key] = nested;
      else if (nested && Object.keys(before).length > 0) patch[key] = nested;
    } else {
      patch[key] = after;
    }
  }
  return Object.keys(patch).length ? patch : null;
}

/** 本地应用 merge patch（用于在并发响应上重放本地未提交修改）。 */
export function applyMergePatch<T>(base: T, patch: unknown): T {
  if (patch === null) return undefined as T;
  if (!isRecord(patch)) return patch as T;
  const next: Record<string, unknown> = isRecord(base) ? { ...base } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete next[key];
    else if (isRecord(value)) next[key] = applyMergePatch(next[key], value);
    else next[key] = value;
  }
  return next as T;
}

export type DiffEntry = { path: string[]; before: unknown; after: unknown };

function diffRecords(prefix: string[], a: unknown, b: unknown, out: DiffEntry[]): void {
  if (deepEqual(a, b)) return;
  if (isRecord(a) && isRecord(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) diffRecords([...prefix, key], a[key], b[key], out);
    return;
  }
  out.push({ path: prefix, before: a, after: b });
}

export function diffThemes(before: ThemeV2, after: ThemeV2): DiffEntry[] {
  const out: DiffEntry[] = [];
  for (const key of ["label", "base", "tokens", "regions", "sidebarImage", "variables", "shared", "files"] as const) {
    diffRecords([key], before[key], after[key], out);
  }
  const mapRules = (theme: ThemeV2) => {
    const map = new Map<string, ComponentRule>();
    for (const rule of rulesOf(theme)) map.set(ruleKey(rule), rule);
    return map;
  };
  const a = mapRules(before);
  const b = mapRules(after);
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const left = a.get(key);
    const right = b.get(key);
    const [id, kind, states] = key.split("|");
    const prefix = ["components", id + (kind ? `[${kind}]` : "") + (states ? `:${states}` : "")];
    if (!left || !right) {
      out.push({ path: prefix, before: left, after: right });
      continue;
    }
    diffRecords([...prefix, "styles"], left.styles, right.styles, out);
    if (!deepEqual(left.important, right.important)) {
      out.push({ path: [...prefix, "important"], before: left.important, after: right.important });
    }
    if (left.shared !== right.shared) out.push({ path: [...prefix, "shared"], before: left.shared, after: right.shared });
    if (left.kind !== right.kind) out.push({ path: [...prefix, "kind"], before: left.kind, after: right.kind });
  }
  return out;
}

export type DiffSummary = {
  count: number;
  sections: Record<string, number>;
  items: DiffEntry[];
};

export function summarizeDiff(before: ThemeV2, after: ThemeV2): DiffSummary {
  const items = diffThemes(before, after);
  const sections: Record<string, number> = {};
  for (const item of items) {
    const section = item.path[0] ?? "other";
    sections[section] = (sections[section] ?? 0) + 1;
  }
  return { count: items.length, sections, items };
}

export function formatDiffValue(value: unknown, max = 72): string {
  if (value === undefined || value === null) return "—";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  const single = text.replace(/\s+/g, " ").trim();
  return single.length > max ? `${single.slice(0, max - 1)}…` : single;
}

export const RESTORE_SECTIONS: Array<{ key: keyof ThemeV2 & string; label: string }> = [
  { key: "variables", label: "变量" },
  { key: "shared", label: "共享样式" },
  { key: "components", label: "组件规则" },
  { key: "files", label: "源码文件" },
  { key: "tokens", label: "旧版 Token" },
  { key: "regions", label: "旧版区域" },
  { key: "sidebarImage", label: "左栏底图" },
];

/** 选择性恢复：只把 snapshot 里选中的顶层区块写回当前主题。 */
export function restoreSections(
  current: ThemeV2,
  snapshot: ThemeV2,
  sections: string[],
): ThemeV2 {
  const next = clone(current);
  for (const section of sections) {
    if (!RESTORE_SECTIONS.some((item) => item.key === section)) continue;
    const value = (snapshot as Record<string, unknown>)[section];
    if (value === undefined) delete (next as Record<string, unknown>)[section];
    else (next as Record<string, unknown>)[section] = clone(value);
  }
  return next;
}

/* ------------------------------------------------------------ 变量引用 */

function replaceVarRefs(value: unknown, oldKey: string, newKey: string): unknown {
  if (typeof value === "string") {
    let out = "";
    let index = 0;
    while (index < value.length) {
      const found = value.indexOf("var(", index);
      if (found < 0) {
        out += value.slice(index);
        break;
      }
      out += value.slice(index, found + 4);
      let cursor = found + 4;
      while (cursor < value.length && /\s/.test(value[cursor])) {
        out += value[cursor];
        cursor += 1;
      }
      if (value.startsWith(oldKey, cursor)) {
        const after = value[cursor + oldKey.length] ?? "";
        if (after === "" || after === ")" || after === "," || /\s/.test(after)) {
          out += newKey;
          cursor += oldKey.length;
        }
      }
      index = cursor;
    }
    return out;
  }
  if (Array.isArray(value)) return value.map((item) => replaceVarRefs(item, oldKey, newKey));
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = replaceVarRefs(item, oldKey, newKey);
    return out;
  }
  return value;
}

/** 变量改名：更新 variables 键名，并把所有 var(--old) 引用改成 var(--new)。 */
export function renameVariable(theme: ThemeV2, oldKey: string, newKey: string): ThemeV2 {
  const next = clone(theme);
  if (!next.variables || !Object.hasOwn(next.variables, oldKey)) return next;
  if (newKey === oldKey || !/^--[\w-]+$/.test(newKey) || Object.hasOwn(next.variables, newKey)) return next;
  const value = next.variables[oldKey];
  delete next.variables[oldKey];
  next.variables[newKey] = value;
  for (const key of ["variables", "shared", "components", "files", "regions", "tokens"] as const) {
    (next as Record<string, unknown>)[key] = replaceVarRefs((next as Record<string, unknown>)[key], oldKey, newKey);
  }
  return next;
}

export type VariableUsage = {
  path: string[];
  label: string;
  kind: "component" | "shared" | "file" | "variable" | "region" | "other";
  id?: string;
  file?: string;
  property?: string;
};

export function variableUsages(theme: ThemeV2, key: string): VariableUsage[] {
  let refs: Array<{ path: string[] }> = [];
  try {
    refs = engineReferences(theme, key) as Array<{ path: string[] }>;
  } catch {
    refs = [];
  }
  const out: VariableUsage[] = [];
  for (const ref of refs) {
    const [section, a, , c] = ref.path;
    if (section === "components" && a !== undefined) {
      const rule = rulesOf(theme)[Number(a)];
      out.push({
        path: ref.path,
        kind: "component",
        id: rule?.id,
        property: c,
        label: `组件 ${rule?.id ?? a}${rule?.states?.length ? ` · ${rule.states.join("+")}` : ""} · ${c ?? "值"}`,
      });
    } else if (section === "shared" && a !== undefined) {
      out.push({ path: ref.path, kind: "shared", id: a, property: c, label: `共享样式 ${a} · ${c ?? "值"}` });
    } else if (section === "files" && a !== undefined) {
      out.push({ path: ref.path, kind: "file", file: a, label: `源码文件 ${a}` });
    } else if (section === "variables" && a !== undefined) {
      out.push({ path: ref.path, kind: "variable", id: a, label: `变量 ${a}` });
    } else if (section === "regions" && a !== undefined) {
      out.push({ path: ref.path, kind: "region", id: a, label: `旧版区域 ${a}` });
    } else {
      out.push({ path: ref.path, kind: "other", label: ref.path.join(".") });
    }
  }
  return out;
}

export function allVariableKeys(theme: ThemeV2): string[] {
  return Object.keys(theme.variables ?? {}).sort();
}

/* ------------------------------------------------------------ 编译与检查 */

export type CompileOutput = {
  css: string;
  diagnostics: DiagnosticItem[];
  sources: Array<{ type: string; file?: string; id?: string; selector?: string; start: number; end: number; startLine: number; endLine: number }>;
};

export function compileTheme(
  theme: ThemeV2,
  options: { rootSelector?: string; resolveImage?: (image: { on?: boolean; image?: string }) => string } = {},
): CompileOutput {
  try {
    const result = compile(theme, {
      ...(options.rootSelector ? { rootSelector: options.rootSelector } : {}),
      note: theme.label,
      ...(options.resolveImage ? { resolveImage: options.resolveImage } : {}),
    }) as CompileOutput;
    return {
      css: result.css ?? "",
      diagnostics: (result.diagnostics ?? []).map((item) => ({
        severity: "warning" as const,
        code: item.code,
        message: item.message,
        id: item.id,
        file: item.file,
        index: item.index,
        source: "engine" as const,
      })),
      sources: result.sources ?? [],
    };
  } catch (error) {
    return {
      css: "",
      diagnostics: [
        {
          severity: "error",
          code: "compile-failed",
          message: `编译失败：${String((error as Error)?.message ?? error)}`,
          source: "engine",
        },
      ],
      sources: [],
    };
  }
}

export function lineOfOffset(text: string, offset: number): number {
  let line = 1;
  for (let index = 0; index < offset && index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) line += 1;
  }
  return line;
}

export function offsetOfLine(text: string, line: number): number {
  if (line <= 1) return 0;
  let current = 1;
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) {
      current += 1;
      if (current === line) return index + 1;
    }
  }
  return text.length;
}

function stripCommentsAndStrings(css: string): string {
  return css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, (match) => match.replace(/[^\n]/g, " "));
}

/** 本地 CSS 检查：括号配对 + 未定义变量引用。引擎不解析原生文件，这里补上。 */
export function localFileDiagnostics(theme: ThemeV2): DiagnosticItem[] {
  const out: DiagnosticItem[] = [];
  const files = theme.files ?? {};
  const declared = new Set(Object.keys(theme.variables ?? {}));
  for (const [file, raw] of Object.entries(files)) {
    const css = typeof raw === "string" ? raw : "";
    const masked = stripCommentsAndStrings(css);
    const stack: number[] = [];
    for (let index = 0; index < masked.length; index += 1) {
      const char = masked[index];
      if (char === "{") stack.push(index);
      else if (char === "}") {
        if (!stack.length) {
          const line = lineOfOffset(css, index);
          out.push({
            severity: "error",
            code: "unbalanced-brace",
            message: "多余的右花括号 }",
            file,
            line,
            from: index,
            to: index + 1,
            source: "local",
          });
        } else stack.pop();
      }
    }
    for (const open of stack) {
      out.push({
        severity: "error",
        code: "unclosed-brace",
        message: "花括号没有闭合 {",
        file,
        line: lineOfOffset(css, open),
        from: open,
        to: Math.min(css.length, open + 1),
        source: "local",
      });
    }
    const varPattern = /var\(\s*(--[\w-]+)/g;
    let match: RegExpExecArray | null;
    while ((match = varPattern.exec(masked))) {
      const name = match[1];
      if (declared.has(name) || name.startsWith("--ds-")) continue;
      const line = lineOfOffset(css, match.index);
      out.push({
        severity: "warning",
        code: "unknown-variable",
        message: `引用了未定义的变量 ${name}`,
        file,
        line,
        from: match.index,
        to: match.index + match[0].length,
        source: "local",
      });
    }
  }
  return out;
}

export function fileDiagnostics(theme: ThemeV2, file: string): DiagnosticItem[] {
  return localFileDiagnostics(theme).filter((item) => item.file === file);
}

/* ------------------------------------------------------------ 格式化与定位 */

/** 轻量 CSS 格式化：只调整空白与换行，不改写任何 token / 大小写 / 未知规则。 */
export function formatCss(source: string): string {
  const text = source.replace(/\r\n?/g, "\n");
  let out = "";
  let buffer = "";
  let quote = "";
  let inComment = false;
  const stack: Array<"decl" | "group"> = [];
  const groupAt = /^@(media|supports|layer|container|keyframes|-webkit-keyframes|scope|document)\b/i;
  const flush = () => {
    const trimmed = buffer.trim();
    buffer = "";
    return trimmed;
  };
  const newline = (indent: number) => {
    out = out.replace(/[ \t]+$/g, "");
    if (out && !out.endsWith("\n")) out += "\n";
    out += "  ".repeat(Math.max(0, indent));
  };
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (inComment) {
      out += char;
      if (char === "*" && next === "/") {
        out += "/";
        index += 1;
        inComment = false;
        newline(stack.length);
      }
      continue;
    }
    if (quote) {
      out += char;
      if (char === "\\" && next) {
        out += next;
        index += 1;
      } else if (char === quote) {
        quote = "";
      }
      continue;
    }
    if (char === "/" && next === "*") {
      const pending = flush();
      if (pending) {
        newline(stack.length);
        out += pending;
        newline(stack.length);
      }
      out += "/*";
      index += 1;
      inComment = true;
      continue;
    }
    if (char === '"' || char === "'") {
      buffer += char;
      quote = char;
      continue;
    }
    if (char === "{") {
      const head = flush();
      const isGroup = groupAt.test(head);
      if (head) out += head;
      out += " {\n";
      stack.push(isGroup ? "group" : "decl");
      out += "  ".repeat(stack.length);
      continue;
    }
    if (char === "}") {
      const tail = flush();
      if (tail) {
        newline(stack.length);
        out += tail;
      }
      stack.pop();
      const indent = stack.length;
      newline(indent);
      out += "}";
      if (indent === 0) out += "\n\n";
      continue;
    }
    if (char === ";") {
      const decl = flush();
      if (decl) out += decl;
      out += ";\n";
      out += "  ".repeat(stack.length);
      continue;
    }
    if (char === ":" && stack.length > 0 && stack[stack.length - 1] === "decl" && !buffer.includes("(")) {
      const left = flush();
      out += `${left}: `;
      continue;
    }
    buffer += char;
  }
  const rest = flush();
  if (rest) {
    if (out && !out.endsWith("\n")) out += "\n";
    out += rest;
  }
  return out.replace(/\n{3,}/g, "\n\n").replace(/[ \t]+\n/g, "\n").trim() + (out.trim() ? "\n" : "");
}


function selectorClasses(selector: string): string[] {
  return [...selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((match) => match[1]);
}

/** 从光标位置所在规则块里取出选择器文本（找不到返回空串）。 */
export function selectorAtOffset(css: string, offset: number): string {
  const masked = stripCommentsAndStrings(css);
  let start = 0;
  const stack: Array<{ selector: string; selectorStart: number }> = [];
  let best: { selector: string; size: number } | null = null;
  for (let index = 0; index < masked.length; index += 1) {
    const char = masked[index];
    if (char === "{") {
      const selector = css
        .slice(start, index)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .trim();
      stack.push({ selector, selectorStart: start });
      start = index + 1;
    } else if (char === "}") {
      const block = stack.pop();
      if (
        block &&
        block.selector &&
        !block.selector.startsWith("@") &&
        offset >= block.selectorStart &&
        offset <= index
      ) {
        const size = index - block.selectorStart;
        if (!best || size < best.size) best = { selector: block.selector, size };
      }
      start = index + 1;
    } else if (char === ";" && stack.length === 0) {
      start = index + 1;
    }
  }
  return best?.selector ?? "";
}
/** 用一段 CSS 选择器反查 catalog 里的组件（最长匹配优先）。 */
export function catalogForSelector(selector: string, catalog: CatalogEntry[]): CatalogEntry | null {
  if (!selector) return null;
  let best: CatalogEntry | null = null;
  let bestScore = 0;
  for (const entry of catalog) {
    let score = 0;
    if (selector.includes(entry.selector)) score = entry.selector.length * 4;
    const classes = selectorClasses(entry.selector);
    for (const name of classes) {
      if (new RegExp(`\.${name}(?![\w-])`).test(selector)) score = Math.max(score, name.length * 3 + 10);
    }
    if (entry.id === "button" && /\bbutton\b/.test(selector)) score = Math.max(score, 18);
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  return best;
}

/** 在源码文件里找某个组件选择器的位置。 */
export function locateComponentSource(
  theme: ThemeV2,
  id: string,
  catalog: CatalogEntry[],
): { file: string; line: number } | null {
  const entry = catalog.find((item) => item.id === id);
  if (!entry) return null;
  const classes = selectorClasses(entry.selector);
  const needles = [entry.selector, ...classes.map((name) => `.${name}`)].filter(Boolean);
  // Prefer an exact selector across files before falling back to one of its classes.
  for (const needle of needles) {
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`${escaped}(?![\\w-])`);
    for (const [file, raw] of Object.entries(theme.files ?? {})) {
      const css = typeof raw === "string" ? raw : "";
      const index = stripCommentsAndStrings(css).search(pattern);
      if (index >= 0) return { file, line: lineOfOffset(css, index) };
    }
  }
  return null;
}

export function formatTime(timestamp: number | undefined): string {
  if (!timestamp) return "—";
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function normalizePropertyName(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("--")) return trimmed;
  return trimmed.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`).toLowerCase();
}

export function isValidPropertyName(name: string): boolean {
  return /^--[\w-]+$/.test(name) || /^-?[a-z][a-z\d-]*$/.test(name);
}

export function isValidVariableKey(key: string): boolean {
  return /^--[\w-]+$/.test(key);
}

export function isValidFileName(name: string): boolean {
  return /^[\w.-]+\.css$/.test(name) && !name.includes("..");
}

export function scopeOfComponent(id: string): "sidebar" | "chat" | "composer" | "other" {
  if (id.startsWith("sidebar.")) return "sidebar";
  if (id.startsWith("chat.")) return "chat";
  if (id.startsWith("composer")) return "composer";
  return "other";
}

/* ------------------------------------------------------------ 统计与上下文 */

export type ThemeStats = {
  components: number;
  componentIds: number;
  variables: number;
  shared: number;
  files: number;
  tokens: number;
  regions: number;
};

export function themeStats(theme: ThemeV2): ThemeStats {
  const rules = rulesOf(theme);
  return {
    components: rules.length,
    componentIds: new Set(rules.map((rule) => rule.id)).size,
    variables: Object.keys(theme.variables ?? {}).length,
    shared: Object.keys(theme.shared ?? {}).length,
    files: Object.keys(theme.files ?? {}).length,
    tokens: Object.keys(theme.tokens ?? {}).length,
    regions: Object.keys(theme.regions ?? {}).length,
  };
}

export type ContextInput = {
  theme: ThemeV2;
  mode: "analyze" | "optimize";
  instruction: string;
  selection: string[];
  primary: string | null;
  states: string[];
  catalog: CatalogEntry[];
  includeSelection: boolean;
  includeSource: boolean;
  includeAudit: boolean;
  includeCandidates: boolean;
  activeFile: string;
  editorSelection: { file: string; text: string; line: number } | null;
  diagnostics: DiagnosticItem[];
  auditSummary: string;
  candidateSummary: string;
};

/** 生成附加到宿主 AI 输入框的上下文文本（A03/A04）。 */
export function buildContextText(input: ContextInput): string {
  const parts: string[] = [];
  const modeLabel = input.mode === "analyze" ? "仅分析（不要直接修改）" : "分析并优化（可提出并实施修改）";
  parts.push(`【主题工坊 · ${modeLabel}】主题「${input.theme.label}」(${input.theme.id}) · 基底 ${input.theme.base}`);
  if (input.instruction.trim()) parts.push(`任务：${input.instruction.trim()}`);
  else if (input.mode === "analyze") parts.push("任务：分析下面的主题设计与问题，只给出结论与建议，不要修改主题。");
  else parts.push("任务：分析下面的主题设计与问题，给出并实施优化；修改需可回退。");

  if (input.includeSelection) {
    if (!input.selection.length) parts.push("【选中组件】当前没有选中组件。");
    else {
      const lines: string[] = [];
      for (const id of input.selection) {
        const entry = input.catalog.find((item) => item.id === id);
        const states = id === input.primary ? input.states : [];
        const styles = effectiveStyles(input.theme, id, states);
        lines.push(
          `- ${id}${entry ? `（${entry.label}，选择器 ${entry.selector}）` : ""}` +
            `${states.length ? ` · 状态 ${states.join("+")}` : ""}\n  ${JSON.stringify(styles)}`,
        );
      }
      parts.push(`【选中组件 ${input.selection.length} 个】\n${lines.join("\n")}`);
    }
  }
  if (input.includeSource) {
    const file = input.activeFile || Object.keys(input.theme.files ?? {})[0] || "";
    const text = input.theme.files?.[file] ?? "";
    if (input.editorSelection?.text) {
      parts.push(`【源码选区】${input.editorSelection.file} 第 ${input.editorSelection.line} 行\n\`\`\`css\n${input.editorSelection.text.slice(0, 4000)}\n\`\`\``);
    } else if (file) {
      parts.push(`【源码】${file}\n\`\`\`css\n${text.slice(0, 4000)}\n\`\`\``);
    }
  }
  if (input.includeAudit) {
    const lines = input.diagnostics.slice(0, 12).map((item) => `- [${item.severity}] ${item.message}${item.id ? ` @${item.id}` : ""}${item.file ? ` (${item.file})` : ""}`);
    parts.push(`【诊断与审计】\n${input.auditSummary}${lines.length ? `\n${lines.join("\n")}` : ""}`);
  }
  if (input.includeCandidates && input.candidateSummary) {
    parts.push(`【候选对比】\n${input.candidateSummary}`);
  }
  return parts.join("\n\n");
}
