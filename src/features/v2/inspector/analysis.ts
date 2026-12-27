/**
 * 检查器分析层（纯函数，可由 Node 直接测试）：
 * 属性元数据、声明来源 / 覆盖冲突、变量类型与分组、循环检测、混合值聚合。
 * 不导入 React、store 或引擎；主题形状用最小结构描述，界面层负责喂入 store / inspect 数据。
 */
export type Styles = Record<string, string>;

export type RuleLike = {
  id: string;
  states?: string[];
  styles: Styles;
  important?: string[];
  kind?: string;
  shared?: string;
};

export type ThemeLike = {
  variables?: Styles;
  tokens?: Styles;
  shared?: Record<string, Styles>;
  components?: RuleLike[];
  files?: Record<string, string>;
  regions?: Record<string, unknown>;
};

export type InspectRuleLike = {
  selector?: string;
  styles?: Styles;
  source?: string;
  file?: string;
  line?: number;
};

export type InspectLike = {
  styles?: Styles;
  rules?: InspectRuleLike[];
  variables?: Styles;
  diagnostics?: Array<{ severity?: string; message: string; code?: string; id?: string; file?: string; line?: number }>;
};

/* ------------------------------------------------------------ 属性元数据 */

export type PropertyKind = "color" | "background" | "shadow" | "animation" | "transition" | "numeric" | "text";

export type NumericSpec = {
  unit: string;
  min?: number;
  max?: number;
  step: number;
  precision?: number;
  reset?: number;
};

export type PropertyGroup = { id: string; title: string; props: string[]; hint?: string };

export const INSPECTOR_GROUPS: PropertyGroup[] = [
  {
    id: "layout",
    title: "布局与尺寸",
    props: [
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
      "flex",
      "flex-direction",
      "flex-wrap",
      "align-items",
      "justify-content",
      "overflow",
      "overflow-x",
      "overflow-y",
    ],
  },
  {
    id: "spacing",
    title: "间距",
    props: [
      "padding",
      "margin",
      "gap",
      "row-gap",
      "column-gap",
      "padding-top",
      "padding-right",
      "padding-bottom",
      "padding-left",
      "margin-top",
      "margin-right",
      "margin-bottom",
      "margin-left",
    ],
  },
  {
    id: "typography",
    title: "字体与颜色",
    props: [
      "color",
      "font-family",
      "font-size",
      "font-weight",
      "line-height",
      "letter-spacing",
      "text-align",
      "text-decoration",
      "white-space",
      "text-transform",
      "text-overflow",
    ],
  },
  {
    id: "fill",
    title: "填充、背景与圆角",
    props: [
      "background-color",
      "background-image",
      "background-size",
      "background-position",
      "background-repeat",
      "background-blend-mode",
      "background-attachment",
      "opacity",
      "border",
      "border-width",
      "border-style",
      "border-color",
      "border-radius",
      "outline",
      "outline-width",
      "outline-color",
      "mix-blend-mode",
    ],
  },
  {
    id: "effects",
    title: "阴影与效果",
    props: ["box-shadow", "text-shadow", "filter", "backdrop-filter"],
  },
  {
    id: "icon",
    title: "图标",
    props: ["fill", "stroke", "stroke-width", "mask-image", "mask-size", "mask-position", "mask-repeat", "-webkit-mask-image"],
    hint: "SVG 图标可用 fill / stroke / stroke-width，尺寸走布局组；mask-image 可替换图标素材。",
  },
  {
    id: "motion",
    title: "动画与过渡",
    props: [
      "transition",
      "transition-duration",
      "transition-timing-function",
      "transition-delay",
      "animation",
      "animation-name",
      "animation-duration",
      "animation-timing-function",
      "animation-delay",
      "animation-iteration-count",
      "animation-direction",
      "animation-fill-mode",
      "animation-play-state",
      "transform",
      "transform-origin",
    ],
  },
];

const CURATED = new Set(INSPECTOR_GROUPS.flatMap((group) => group.props));
const CURATED_ORDER = new Map<string, number>();
INSPECTOR_GROUPS.forEach((group, groupIndex) => {
  group.props.forEach((prop, propIndex) => {
    if (!CURATED_ORDER.has(prop)) CURATED_ORDER.set(prop, groupIndex * 100 + propIndex);
  });
});

export function isCuratedProperty(property: string): boolean {
  return CURATED.has(property);
}

export function propertyOrder(property: string): number {
  return CURATED_ORDER.get(property) ?? 9000;
}

export const PROPERTY_SUGGESTIONS: Record<string, string[]> = {
  display: ["block", "inline-block", "inline-flex", "flex", "grid", "none"],
  position: ["relative", "absolute", "fixed", "sticky"],
  "flex-direction": ["row", "column", "row-reverse", "column-reverse"],
  "flex-wrap": ["nowrap", "wrap"],
  "align-items": ["stretch", "flex-start", "center", "flex-end", "baseline"],
  "justify-content": ["flex-start", "center", "flex-end", "space-between", "space-around"],
  overflow: ["visible", "hidden", "auto", "scroll"],
  "overflow-x": ["visible", "hidden", "auto", "scroll"],
  "overflow-y": ["visible", "hidden", "auto", "scroll"],
  "border-style": ["solid", "dashed", "dotted", "double", "none"],
  "border-width": ["1px", "2px", "0"],
  "border-radius": ["4px", "6px", "8px", "10px", "12px", "16px", "999px"],
  "font-weight": ["400", "500", "600", "700"],
  "text-align": ["left", "center", "right", "justify"],
  "white-space": ["normal", "nowrap", "pre", "pre-wrap"],
  "text-transform": ["none", "uppercase", "lowercase", "capitalize"],
  "text-decoration": ["none", "underline", "line-through"],
  "background-repeat": ["no-repeat", "repeat", "repeat-x", "repeat-y"],
  "background-size": ["cover", "contain", "auto", "100% 100%"],
  "background-position": ["center", "top", "bottom", "left", "right"],
  "background-attachment": ["scroll", "fixed", "local"],
  "background-blend-mode": ["normal", "multiply", "screen", "overlay", "soft-light", "color-dodge", "luminosity"],
  "mix-blend-mode": ["normal", "multiply", "screen", "overlay", "soft-light", "plus-lighter"],
  "outline-width": ["1px", "2px", "0"],
  "stroke-width": ["1", "1.5", "2"],
  fill: ["currentColor", "none", "var(--ds-text-primary)"],
  stroke: ["currentColor", "none", "var(--ds-text-primary)"],
  filter: ["none", "blur(4px)", "saturate(1.2)", "brightness(0.9)", "drop-shadow(0 2px 6px rgba(0, 0, 0, 0.35))"],
  "backdrop-filter": ["none", "blur(12px) saturate(1.2)", "blur(20px)"],
  "transition-timing-function": ["cubic-bezier(0.22, 1, 0.36, 1)", "ease", "ease-out", "ease-in-out", "linear", "steps(4, end)"],
  "animation-timing-function": ["cubic-bezier(0.22, 1, 0.36, 1)", "ease", "ease-out", "ease-in-out", "linear", "steps(4, end)"],
  "animation-direction": ["normal", "reverse", "alternate", "alternate-reverse"],
  "animation-fill-mode": ["none", "forwards", "backwards", "both"],
  "animation-iteration-count": ["1", "infinite"],
  "animation-play-state": ["running", "paused"],
  transform: ["none", "translateY(-2px)", "scale(1.02)", "rotate(2deg)"],
  "transform-origin": ["center", "top left", "bottom right"],
  "mask-size": ["contain", "cover", "100% 100%"],
  "mask-position": ["center", "50% 50%"],
  "mask-repeat": ["no-repeat", "repeat"],
  cursor: ["pointer", "default", "text", "not-allowed", "grab"],
};

export const NUMERIC_SPECS: Record<string, NumericSpec> = {
  width: { unit: "px", min: 0, max: 4000, step: 1 },
  height: { unit: "px", min: 0, max: 4000, step: 1 },
  "min-width": { unit: "px", min: 0, max: 4000, step: 1 },
  "min-height": { unit: "px", min: 0, max: 4000, step: 1 },
  "max-width": { unit: "px", min: 0, max: 4000, step: 1 },
  "max-height": { unit: "px", min: 0, max: 4000, step: 1 },
  top: { unit: "px", min: -2000, max: 4000, step: 1 },
  right: { unit: "px", min: -2000, max: 4000, step: 1 },
  bottom: { unit: "px", min: -2000, max: 4000, step: 1 },
  left: { unit: "px", min: -2000, max: 4000, step: 1 },
  inset: { unit: "px", min: -2000, max: 4000, step: 1 },
  "z-index": { unit: "", min: -50, max: 9999, step: 1 },
  padding: { unit: "px", min: 0, max: 400, step: 1, reset: 0 },
  margin: { unit: "px", min: -400, max: 400, step: 1, reset: 0 },
  gap: { unit: "px", min: 0, max: 400, step: 1 },
  "row-gap": { unit: "px", min: 0, max: 400, step: 1 },
  "column-gap": { unit: "px", min: 0, max: 400, step: 1 },
  "border-radius": { unit: "px", min: 0, max: 500, step: 1, reset: 0 },
  "border-width": { unit: "px", min: 0, max: 40, step: 1, reset: 0 },
  "outline-width": { unit: "px", min: 0, max: 40, step: 1, reset: 0 },
  "font-size": { unit: "px", min: 6, max: 300, step: 1 },
  "font-weight": { unit: "", min: 100, max: 900, step: 100 },
  "line-height": { unit: "", min: 0.5, max: 4, step: 0.05, precision: 2 },
  "letter-spacing": { unit: "px", min: -10, max: 50, step: 0.1, precision: 2 },
  opacity: { unit: "", min: 0, max: 1, step: 0.02, precision: 2, reset: 1 },
  "stroke-width": { unit: "", min: 0, max: 20, step: 0.25, precision: 2 },
  "transition-duration": { unit: "ms", min: 0, max: 10000, step: 10 },
  "transition-delay": { unit: "ms", min: -2000, max: 10000, step: 10 },
  "animation-duration": { unit: "ms", min: 0, max: 10000, step: 10 },
  "animation-delay": { unit: "ms", min: -2000, max: 10000, step: 10 },
};
for (const side of ["padding-top", "padding-right", "padding-bottom", "padding-left"]) {
  NUMERIC_SPECS[side] = { unit: "px", min: 0, max: 400, step: 1, reset: 0 };
}
for (const side of ["margin-top", "margin-right", "margin-bottom", "margin-left"]) {
  NUMERIC_SPECS[side] = { unit: "px", min: -400, max: 400, step: 1, reset: 0 };
}
for (const corner of ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"]) {
  NUMERIC_SPECS[corner] = { unit: "px", min: 0, max: 500, step: 1 };
}

export function numericSpecFor(property: string): NumericSpec | undefined {
  if (NUMERIC_SPECS[property]) return NUMERIC_SPECS[property];
  if (/(-width|-height|-gap)$/.test(property)) return { unit: "px", min: 0, step: 1 };
  if (/-duration$|-delay$/.test(property)) return { unit: "ms", min: 0, step: 10 };
  return undefined;
}

const COLOR_PROPERTIES = new Set([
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

export function isColorPropertyName(property: string): boolean {
  return COLOR_PROPERTIES.has(property) || /-color$/.test(property) || /^(--.*(color|bg|fg|ink|fill|stroke))/.test(property);
}

export function propertyKind(property: string): PropertyKind {
  if (property === "background-image") return "background";
  if (property === "box-shadow" || property === "text-shadow") return "shadow";
  if (property === "animation" || property === "transition") return "animation";
  if (property === "transition-timing-function" || property === "animation-timing-function") return "transition";
  if (isColorPropertyName(property)) return "color";
  if (numericSpecFor(property)) return "numeric";
  return "text";
}

/* ------------------------------------------------------------ 通用小工具 */

export function normalizeStates(states: string[] | undefined): string[] {
  if (!Array.isArray(states)) return [];
  return [...new Set(states.filter((state) => typeof state === "string" && state && state !== "default"))].sort();
}

export function sameStates(a: string[] | undefined, b: string[] | undefined): boolean {
  const left = normalizeStates(a);
  const right = normalizeStates(b);
  return left.length === right.length && left.every((state, index) => state === right[index]);
}

export function rulesOf(theme: ThemeLike): RuleLike[] {
  return Array.isArray(theme.components) ? theme.components : [];
}

export function findRule(theme: ThemeLike, id: string, states?: string[]): RuleLike | undefined {
  return rulesOf(theme).find((rule) => rule.id === id && sameStates(rule.states, states));
}

export function rulesForComponent(theme: ThemeLike, id: string): RuleLike[] {
  return rulesOf(theme).filter((rule) => rule.id === id);
}

export function effectiveStyles(theme: ThemeLike, id: string, states?: string[]): Styles {
  const rule = findRule(theme, id, states);
  if (!rule) return {};
  const shared = rule.shared ? theme.shared?.[rule.shared] : undefined;
  return { ...(shared ?? {}), ...rule.styles };
}

export function buildVariablesMap(theme: ThemeLike, inspect?: InspectLike | null): Styles {
  const map: Styles = {};
  if (inspect?.variables) Object.assign(map, inspect.variables);
  for (const [key, value] of Object.entries(theme.tokens ?? {})) {
    if (typeof value === "string") map[key.startsWith("--") ? key : `--ds-${key}`] = value;
  }
  Object.assign(map, theme.variables ?? {});
  return map;
}

/* ------------------------------------------------------------ 变量类型 / 分组 / 循环 */

export type VariableType = "color" | "length" | "duration" | "number" | "font" | "shadow" | "alias" | "other";

const NAMED_COLOR_WORDS = new Set([
  "transparent",
  "currentcolor",
  "inherit",
  "white",
  "black",
  "red",
  "green",
  "blue",
  "yellow",
  "orange",
  "purple",
  "gray",
  "grey",
  "silver",
]);

export function variableGroup(key: string): string {
  const body = key.replace(/^--/, "");
  const first = body.split("-")[0];
  return first || "other";
}

export function variableType(value: string, variables?: Styles, depth = 0): VariableType {
  const text = (value ?? "").trim();
  if (!text) return "other";
  if (/^var\(/i.test(text)) {
    const name = /^var\(\s*(--[\w-]+)/.exec(text)?.[1];
    if (variables && name && Object.hasOwn(variables, name) && depth < 8) {
      const resolved = variableType(variables[name], variables, depth + 1);
      if (resolved !== "alias") return resolved;
    }
    return "alias";
  }
  const lower = text.toLowerCase();
  if (NAMED_COLOR_WORDS.has(lower)) return "color";
  if (/^#(?:[0-9a-f]{3,8})$/i.test(lower)) return "color";
  if (/^(?:rgb|rgba|hsl|hsla|oklch|oklab|lch|lab|color|color-mix|light-dark)\(/i.test(lower)) return "color";
  if (/^-?(?:\d+\.?\d*|\.\d+)(?:ms|s)$/i.test(lower)) return "duration";
  if (/^-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|%|vh|vw|vmin|vmax|ch|ex|pt|cm|mm|in|fr|deg|turn|rad)$/i.test(lower)) {
    return "length";
  }
  if (/^(?:calc|min|max|clamp)\(/i.test(lower)) return "length";
  if (/^-?(?:\d+\.?\d*|\.\d+)$/i.test(lower)) return "number";
  if (/^(?:inset\s+)?-?\d/.test(lower) && (lower.match(/px|rem|em/g) ?? []).length >= 2) return "shadow";
  if (
    /(?:^|,)\s*(?:['"][^'"]+['"]|[a-z][\w-]*)\s*(?:,|$)/i.test(text) &&
    /(?:sans-serif|serif|monospace|system-ui|ui-sans|ui-monospace|Segoe|Inter|PingFang|Menlo)/i.test(text)
  ) {
    return "font";
  }
  return "other";
}

export const VARIABLE_TYPE_LABEL: Record<VariableType, string> = {
  color: "颜色",
  length: "长度",
  duration: "时长",
  number: "数字",
  font: "字体",
  shadow: "阴影",
  alias: "引用",
  other: "其它",
};

export function groupVariables(keys: string[], variables: Styles): Array<{ id: string; label: string; keys: string[] }> {
  const map = new Map<string, string[]>();
  for (const key of keys) {
    if (!Object.hasOwn(variables, key)) continue;
    const group = variableGroup(key);
    const list = map.get(group);
    if (list) list.push(key);
    else map.set(group, [key]);
  }
  return [...map.entries()]
    .map(([id, list]) => ({ id, label: id === "other" ? "其他" : id, keys: [...list].sort() }))
    .sort((a, b) => (a.id === "other" ? 1 : b.id === "other" ? -1 : a.id.localeCompare(b.id)));
}

export function collectVarNames(text: string): string[] {
  const out: string[] = [];
  const pattern = /var\(\s*(--[\w-]+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) out.push(match[1]);
  return out;
}

/** 解析变量引用的最终值（带循环保护）。 */
export function resolveVariableValue(
  key: string,
  variables: Styles,
): { value: string; chain: string[]; cycle: boolean; missing: boolean } {
  const chain: string[] = [key];
  let current = key;
  for (let depth = 0; depth < 16; depth += 1) {
    if (!Object.hasOwn(variables, current)) return { value: "", chain, cycle: false, missing: true };
    const raw = variables[current] ?? "";
    const trimmed = raw.trim();
    const match = /^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]+))?\)$/.exec(trimmed);
    if (!match) return { value: raw, chain, cycle: false, missing: false };
    const target = match[1];
    if (chain.includes(target)) return { value: raw, chain: [...chain, target], cycle: true, missing: false };
    if (!Object.hasOwn(variables, target)) {
      if (match[2] !== undefined) return { value: match[2].trim(), chain: [...chain, target], cycle: false, missing: false };
      return { value: raw, chain: [...chain, target], cycle: false, missing: true };
    }
    chain.push(target);
    current = target;
  }
  return { value: variables[current] ?? "", chain, cycle: true, missing: false };
}

/** 检测变量之间的循环引用（含自引用）；返回去重后的循环路径。 */
export function detectVariableCycles(variables: Styles): string[][] {
  const graph = new Map<string, string[]>();
  for (const [key, value] of Object.entries(variables)) {
    graph.set(key, [...new Set(collectVarNames(value ?? "").filter((name) => Object.hasOwn(variables, name)))]);
  }
  const cycles: string[][] = [];
  const seen = new Set<string>();
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const visit = (node: string) => {
    state.set(node, 1);
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      const mark = state.get(next) ?? 0;
      if (mark === 0) {
        visit(next);
      } else if (mark === 1) {
        const start = stack.indexOf(next);
        const loop = stack.slice(start);
        if (loop.length) {
          const canonical = [...loop];
          const rotations = canonical.map((_, index) => [...canonical.slice(index), ...canonical.slice(0, index)].join("→"));
          const key = rotations.sort()[0];
          if (!seen.has(key)) {
            seen.add(key);
            cycles.push(loop);
          }
        }
      }
    }
    stack.pop();
    state.set(node, 2);
  };
  for (const key of [...graph.keys()].sort()) {
    if ((state.get(key) ?? 0) === 0) visit(key);
  }
  return cycles;
}

/** 统计每个变量被引用的次数（一次遍历 theme，供长列表显示引用数）。 */
export function countVariableRefs(theme: ThemeLike): Record<string, number> {
  const counts: Record<string, number> = {};
  const visit = (value: unknown) => {
    if (typeof value === "string") {
      if (!value.includes("var(")) return;
      for (const name of collectVarNames(value)) counts[name] = (counts[name] ?? 0) + 1;
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (value && typeof value === "object") {
      for (const item of Object.values(value)) visit(item);
    }
  };
  visit(theme.variables);
  visit(theme.shared);
  visit(theme.components);
  visit(theme.files);
  visit(theme.regions);
  visit(theme.tokens);
  return counts;
}

/** 生成标准 CSS 自定义属性文本（:root { --x: ...; }）。 */
export function buildVariablesCss(variables: Styles, selector = ":root"): string {
  const keys = Object.keys(variables).sort();
  if (!keys.length) return `${selector} {}`;
  const lines = keys.map((key) => `  ${key}: ${(variables[key] ?? "").trim()};`);
  return `${selector} {\n${lines.join("\n")}\n}`;
}

export function suggestVariableKey(componentId: string, property: string, variables: Styles): string {
  const tail = componentId.split(/[.:]/).filter(Boolean).pop() ?? "var";
  const cleanProp = property.replace(/^--/, "").replace(/[^\w-]/g, "-");
  const body = `${tail}-${cleanProp}`
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  const base = `--${body || "var"}`;
  let key = base;
  let index = 2;
  while (Object.hasOwn(variables, key)) {
    key = `${base}-${index}`;
    index += 1;
  }
  return key;
}

/* ------------------------------------------------------------ 声明来源与冲突 */

export function resolveVarsLoose(value: string, variables: Styles | undefined, maxDepth = 8): string {
  if (!variables || !value.includes("var(")) return value;
  let current = value;
  for (let round = 0; round < maxDepth; round += 1) {
    let out = "";
    let index = 0;
    let changed = false;
    while (index < current.length) {
      const found = current.indexOf("var(", index);
      if (found < 0) {
        out += current.slice(index);
        break;
      }
      out += current.slice(index, found);
      let cursor = found + 4;
      let depth = 1;
      while (cursor < current.length && depth > 0) {
        if (current[cursor] === "(") depth += 1;
        else if (current[cursor] === ")") depth -= 1;
        cursor += 1;
      }
      if (depth !== 0) {
        out += current.slice(found);
        break;
      }
      const inner = current.slice(found + 4, cursor - 1);
      const comma = inner.indexOf(",");
      const name = (comma < 0 ? inner : inner.slice(0, comma)).trim();
      const fallback = comma < 0 ? undefined : inner.slice(comma + 1).trim();
      if (Object.hasOwn(variables, name)) {
        out += variables[name];
        changed = true;
      } else if (fallback !== undefined) {
        out += fallback;
        changed = true;
      } else {
        out += current.slice(found, cursor);
      }
      index = cursor;
    }
    current = out;
    if (!changed || !current.includes("var(")) break;
  }
  return current;
}

function hexColorToRgb(hex: string): string | null {
  const body = hex.slice(1);
  if (!/^[0-9a-f]+$/i.test(body) || ![3, 4, 6, 8].includes(body.length)) return null;
  const part = (text: string) => parseInt(text.length === 1 ? text + text : text, 16);
  if (body.length === 3 || body.length === 4) {
    const r = part(body[0]);
    const g = part(body[1]);
    const b = part(body[2]);
    const a = body.length === 4 ? part(body[3]) / 255 : 1;
    return a < 0.999 ? `rgba(${r},${g},${b},${a.toFixed(2)})` : `rgb(${r},${g},${b})`;
  }
  const r = part(body.slice(0, 2));
  const g = part(body.slice(2, 4));
  const b = part(body.slice(4, 6));
  const a = body.length === 8 ? part(body.slice(6, 8)) / 255 : 1;
  return a < 0.999 ? `rgba(${r},${g},${b},${a.toFixed(2)})` : `rgb(${r},${g},${b})`;
}

function canonicalValue(value: string): string {
  let text = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (text.startsWith("#")) {
    const converted = hexColorToRgb(text);
    if (converted) text = converted;
  }
  text = text.replace(/,\s*/g, ",").replace(/\s*,\s*/g, ",");
  const rgb = /^rgba?\(([^)]+)\)$/.exec(text);
  if (rgb) {
    const parts = rgb[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length >= 3) {
      const channels = parts.slice(0, 3).map((part) => {
        const numeric = Number.parseFloat(part);
        return Number.isFinite(numeric) ? Math.round(part.endsWith("%") ? (numeric / 100) * 255 : numeric) : part;
      });
      const alphaRaw = parts[3];
      const alpha = alphaRaw === undefined ? 1 : Number.parseFloat(alphaRaw) / (alphaRaw.endsWith("%") ? 100 : 1);
      if (Number.isFinite(alpha) && alpha < 0.999) {
        return `rgba(${channels.join(",")},${Math.max(0, alpha).toFixed(2)})`;
      }
      return `rgb(${channels.join(",")})`;
    }
  }
  text = text.replace(/(^|[\s(,])0(?:px|em|rem|%|s|ms|deg)(?=$|[\s),])/g, "$10");
  return text;
}

/** 宽松比较声明值与计算值（解析 var、统一 hex/rgb、空白与 0 单位）。 */
export function looseValueEqual(a: string | undefined, b: string | undefined, variables?: Styles): boolean {
  if (a === undefined || b === undefined) return a === b;
  const left = canonicalValue(resolveVarsLoose(a, variables));
  const right = canonicalValue(resolveVarsLoose(b, variables));
  if (left === right) return true;
  if (/^#[0-9a-f]{3,8}$/i.test(left.trim()) || /^#[0-9a-f]{3,8}$/i.test(right.trim())) {
    const lc = canonicalValue(left.trim());
    const rc = canonicalValue(right.trim());
    if (lc === rc) return true;
  }
  return false;
}

/**
 * 声明值 vs 计算值：只在能可靠比较时判定「不一致」（颜色 / 同单位数值 / 归一化后相同），
 * 避免 px 与 %、关键字与计算值、阴影重排等造成误报。
 */
export function computedDiffers(declared: string | undefined, computed: string | undefined, variables?: Styles): boolean {
  if (!declared || computed === undefined) return false;
  const leftRaw = resolveVarsLoose(declared, variables).trim();
  const rightRaw = computed.trim();
  if (!leftRaw || !rightRaw) return false;
  if (looseValueEqual(leftRaw, rightRaw, variables)) return false;
  const left = canonicalValue(leftRaw);
  const right = canonicalValue(rightRaw);
  if (left === right) return false;
  const anyColor = /^(?:#[0-9a-f]{3,8}|rgba?\(|hsla?\(|oklch\()/i;
  const knownColor = /^(?:#[0-9a-f]{3,8}|rgba?\()/i;
  if (anyColor.test(left) || anyColor.test(right)) {
    if (knownColor.test(left) && knownColor.test(right)) return left !== right;
    return false;
  }
  const leftNum = /^(-?\d*\.?\d+)([a-z%]*)$/i.exec(left);
  const rightNum = /^(-?\d*\.?\d+)([a-z%]*)$/i.exec(right);
  if (leftNum && rightNum) {
    const lu = leftNum[2].toLowerCase();
    const ru = rightNum[2].toLowerCase();
    if (lu === ru) return Number(leftNum[1]) !== Number(rightNum[1]);
    return false;
  }
  const normalizeColors = (text: string) =>
    text
      .replace(/#[0-9a-f]{3,8}/gi, (match) => hexColorToRgb(match) ?? match)
      .replace(/,\s*/g, ",")
      .replace(/\s+/g, " ")
      .trim();
  if (normalizeColors(left) === normalizeColors(right)) return false;
  return false;
}

export type DeclarationSource = {
  kind: "local" | "shared" | "other-state" | "inspect";
  label: string;
  value: string;
  selector?: string;
  file?: string;
  line?: number;
  important?: boolean;
  ruleId?: string;
  states?: string[];
  sharedName?: string;
  source?: string;
};

export type PropertyAnalysis = {
  property: string;
  local?: string;
  shared?: string;
  sharedName?: string;
  inherited?: string;
  declared?: string;
  computed?: string;
  important: boolean;
  override: boolean;
  computedMismatch: boolean;
  conflict: boolean;
  sources: DeclarationSource[];
  otherStates: DeclarationSource[];
  inspectDecls: DeclarationSource[];
};

export function analyzeProperty(
  theme: ThemeLike,
  id: string,
  states: string[],
  property: string,
  inspect?: InspectLike | null,
  variables?: Styles,
): PropertyAnalysis {
  const rule = findRule(theme, id, states);
  const local = rule?.styles?.[property];
  const sharedName = rule?.shared;
  const shared = sharedName ? theme.shared?.[sharedName]?.[property] : undefined;
  const important = Boolean(rule?.important?.includes(property));
  const declared = local ?? shared;
  const sources: DeclarationSource[] = [];
  if (local !== undefined) {
    sources.push({ kind: "local", label: "组件自身", value: local, important, ruleId: id, states: normalizeStates(states) });
  }
  if (shared !== undefined && sharedName) {
    sources.push({
      kind: "shared",
      label: `共享样式 ${sharedName}`,
      value: shared,
      sharedName,
      important: false,
      ruleId: id,
      states: normalizeStates(states),
    });
  }
  const otherStates: DeclarationSource[] = [];
  for (const item of rulesForComponent(theme, id)) {
    if (sameStates(item.states, states)) continue;
    const value = item.styles?.[property];
    if (value === undefined) continue;
    const stateLabel = item.states?.length ? item.states.join("+") : "默认";
    otherStates.push({
      kind: "other-state",
      label: `其它状态 · ${stateLabel}`,
      value,
      important: Boolean(item.important?.includes(property)),
      ruleId: id,
      states: normalizeStates(item.states),
    });
  }
  sources.push(...otherStates);
  const inspectDecls: DeclarationSource[] = [];
  for (const item of inspect?.rules ?? []) {
    if (!item.styles || !Object.hasOwn(item.styles, property)) continue;
    const value = item.styles[property];
    const label = `${item.selector ? item.selector : "命中规则"}${item.source ? ` · ${item.source}` : ""}`;
    inspectDecls.push({
      kind: "inspect",
      label,
      value,
      selector: item.selector,
      source: item.source,
      file: item.file,
      line: item.line,
    });
  }
  sources.push(...inspectDecls);
  const computed = inspect?.styles?.[property];
  const computedMismatch = computedDiffers(declared, computed, variables);
  const distinctInspect = new Set(inspectDecls.map((item) => canonicalValue(resolveVarsLoose(item.value, variables))));
  const inspectConflict = distinctInspect.size > 1;
  return {
    property,
    local,
    shared,
    sharedName,
    inherited: local === undefined ? shared : undefined,
    declared,
    computed,
    important,
    override: local !== undefined && shared !== undefined && !looseValueEqual(local, shared, variables),
    computedMismatch,
    conflict: computedMismatch || inspectConflict,
    sources,
    otherStates,
    inspectDecls,
  };
}

/* ------------------------------------------------------------ 多选混合值 */

export type MixedProperty = {
  property: string;
  values: Array<{ id: string; value?: string }>;
  mixed: boolean;
  common?: string;
  present: number;
  color: boolean;
};

export function aggregateProperties(
  items: Array<{ id: string; styles: Styles }>,
  options: { onlyPresent?: boolean } = {},
): MixedProperty[] {
  const ids = items.map((item) => item.id);
  const keys = new Set<string>();
  for (const item of items) for (const key of Object.keys(item.styles)) keys.add(key);
  const out: MixedProperty[] = [];
  for (const property of keys) {
    const values = items.map((item) => ({ id: item.id, value: item.styles[property] }));
    const present = values.filter((entry) => entry.value !== undefined).length;
    if (options.onlyPresent && present === 0) continue;
    const defined = values.filter((entry): entry is { id: string; value: string } => entry.value !== undefined);
    const common = defined.length === ids.length && defined.every((entry) => looseValueEqual(entry.value, defined[0]?.value)) ? defined[0].value : undefined;
    out.push({
      property,
      values,
      mixed: common === undefined,
      ...(common !== undefined ? { common } : {}),
      present,
      color: isColorPropertyName(property),
    });
  }
  return out.sort((a, b) => propertyOrder(a.property) - propertyOrder(b.property) || a.property.localeCompare(b.property));
}

/** 把有效样式拆成「本地声明」与「共享继承」两层，供检查器 / 多选使用。 */
export function splitEffectiveStyles(
  theme: ThemeLike,
  id: string,
  states?: string[],
): { local: Styles; shared: Styles; combined: Styles; sharedName?: string; important: string[]; kind?: string } {
  const rule = findRule(theme, id, states);
  const sharedName = rule?.shared;
  const shared = sharedName ? (theme.shared?.[sharedName] ?? {}) : {};
  const local = rule?.styles ?? {};
  return {
    local,
    shared,
    combined: { ...shared, ...local },
    ...(sharedName ? { sharedName } : {}),
    important: rule?.important ?? [],
    ...(rule?.kind ? { kind: rule.kind } : {}),
  };
}

/* ------------------------------------------------------------ 颜色候选与图标识别 */

export type ColorCandidateRaw = { value: string; label: string; source: "variable" | "theme" | "ui" | "recent" };

export function collectColorCandidates(theme: ThemeLike, inspect?: InspectLike | null): ColorCandidateRaw[] {
  const out: ColorCandidateRaw[] = [];
  const seen = new Set<string>();
  const push = (value: string | undefined, label: string, source: ColorCandidateRaw["source"]) => {
    const clean = (value ?? "").trim();
    if (!clean || seen.has(`${source}:${clean}`)) return;
    seen.add(`${source}:${clean}`);
    out.push({ value: clean, label, source });
  };
  for (const [key, value] of Object.entries(inspect?.variables ?? {})) {
    if (typeof value === "string") push(value, key, sourceOf(key));
  }
  for (const [key, value] of Object.entries(theme.variables ?? {})) push(value, key, "theme");
  for (const [key, value] of Object.entries(theme.tokens ?? {})) {
    if (typeof value === "string") push(value, `--ds-${key}`, "theme");
  }
  for (const [key, value] of Object.entries(inspect?.styles ?? {})) {
    if (/color|background|fill|stroke|border/i.test(key)) push(value, `当前界面 · ${key}`, "ui");
  }
  return out;
}

function sourceOf(key: string): "variable" | "theme" | "ui" {
  if (key.startsWith("--ds-") || key.startsWith("--")) return "variable";
  return "theme";
}

export type IconTargetInput = {
  id?: string | null;
  kind?: string | null;
  selector?: string | null;
  styles?: Styles | null;
};

export function isIconTarget(input: IconTargetInput): boolean {
  const id = (input.id ?? "").toLowerCase();
  const kind = (input.kind ?? "").toLowerCase();
  const selector = (input.selector ?? "").toLowerCase();
  if (kind === "icon" || kind.includes("icon")) return true;
  if (/(^|[.:\-_])icon(s)?($|[.:\-_])/.test(id) || /(^|[.:\-_])icon(s)?($|[.:\-_])/.test(selector)) return true;
  if (/svg/.test(id) || /svg/.test(selector)) return true;
  const styles = input.styles ?? {};
  return Object.keys(styles).some((key) => key === "mask-image" || key === "-webkit-mask-image" || key === "mask");
}

export function iconStyleMode(styles: Styles): "mask" | "background" | "svg" | null {
  if (styles["mask-image"] !== undefined || styles["-webkit-mask-image"] !== undefined || styles.mask !== undefined) return "mask";
  if (styles["background-image"] !== undefined && /url\(/i.test(styles["background-image"])) return "background";
  if (styles.fill !== undefined || styles.stroke !== undefined) return "svg";
  return null;
}
