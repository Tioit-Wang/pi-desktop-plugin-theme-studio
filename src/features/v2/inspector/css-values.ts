/**
 * 检查器用的 CSS 值解析 / 生成工具（纯函数，无别名依赖）。
 * 原则：只重写用户实际编辑过的部分；解析不了的复杂写法原样保留。
 */

const NUMBER = /^(-?(?:\d+\.?\d*|\.\d+))(px|rem|em|%|vh|vw|vmin|vmax|ch|ex|pt|cm|mm|in|ms|s|deg|turn|rad|grad|fr|dvh|svh|lvh)?$/i;

export type NumericValue = { number: number; unit: string };
export type BoxSide = "top" | "right" | "bottom" | "left";
export type BoxValues = Record<BoxSide, string>;

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Number(value.toFixed(digits));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

/** 按顶层分隔符切分（忽略括号与引号内部）。 */
export function splitTopLevel(text: string, separator = ","): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let buffer = "";
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      buffer += char;
      if (char === "\\" && index + 1 < text.length) {
        buffer += text[index + 1];
        index += 1;
      } else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      buffer += char;
      continue;
    }
    if (char === "(") depth += 1;
    else if (char === ")") depth = Math.max(0, depth - 1);
    if (char === separator && depth === 0) {
      out.push(buffer.trim());
      buffer = "";
      continue;
    }
    buffer += char;
  }
  out.push(buffer.trim());
  return out;
}

/** 按顶层空白切分（忽略括号与引号内部）。 */
export function splitTopLevelWhitespace(text: string): string[] {
  const tokens: string[] = [];
  let depth = 0;
  let quote = "";
  let buffer = "";
  const push = () => {
    const value = buffer.trim();
    if (value) tokens.push(value);
    buffer = "";
  };
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      buffer += char;
      if (char === "\\" && index + 1 < text.length) {
        buffer += text[index + 1];
        index += 1;
      } else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      buffer += char;
      continue;
    }
    if (char === "(") depth += 1;
    else if (char === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && /\s/.test(char)) {
      push();
      continue;
    }
    buffer += char;
  }
  push();
  return tokens;
}

/** 字符偏移 → 一基行号。 */
export function lineAt(text: string, offset: number): number {
  let line = 1;
  const end = Math.max(0, Math.min(offset, text.length));
  for (let index = 0; index < end; index += 1) {
    if (text.charCodeAt(index) === 10) line += 1;
  }
  return line;
}

/* ------------------------------------------------------------ 数值 */

export function parseNumeric(raw: string): NumericValue | null {
  const text = raw.trim();
  if (!text) return null;
  const match = NUMBER.exec(text);
  if (!match) return null;
  const number = Number.parseFloat(match[1]);
  if (!Number.isFinite(number)) return null;
  return { number, unit: (match[2] ?? "").toLowerCase() };
}

export function formatNumeric(number: number, unit: string, digits = 2): string {
  return `${fmt(number, digits)}${unit}`;
}

/** 把简单数值（可带单位）替换成新值；复杂表达式（shorthand / calc 等）返回 null。 */
export function replaceNumeric(raw: string, number: number, unit?: string): string | null {
  const parsed = parseNumeric(raw);
  if (!parsed && raw.trim() !== "") return null;
  const nextUnit = unit ?? parsed?.unit ?? "";
  return formatNumeric(number, nextUnit);
}

/** 判断 json 值是否可拖动的简单数值（长度 / 时间 / 无单位数字）。 */
export function isSimpleNumeric(raw: string): boolean {
  return parseNumeric(raw) !== null;
}

/* ------------------------------------------------------------ 盒模型简写 */

export function parseBoxShorthand(value: string): BoxValues | null {
  const text = value.trim();
  if (!text) return null;
  if (splitTopLevel(text, "/").length > 1) return null;
  const tokens = splitTopLevelWhitespace(text);
  if (tokens.length < 1 || tokens.length > 4) return null;
  if (tokens.some((token) => token === "," || token.includes(","))) return null;
  const [a, b, c, d] = tokens;
  if (tokens.length === 1) return { top: a, right: a, bottom: a, left: a };
  if (tokens.length === 2) return { top: a, right: b, bottom: a, left: b };
  if (tokens.length === 3) return { top: a, right: b, bottom: c, left: b };
  return { top: a, right: b, bottom: c, left: d };
}

export function serializeBoxShorthand(box: BoxValues): string {
  const { top, right, bottom, left } = box;
  const values = [top, right, bottom, left];
  if (values.every((value) => value === top)) return top.trim() ? top : "";
  if (top === bottom && right === left) return `${top} ${right}`.trim();
  if (right === left) return `${top} ${right} ${bottom}`.trim();
  return `${top} ${right} ${bottom} ${left}`.trim();
}

export function emptyBox(): BoxValues {
  return { top: "", right: "", bottom: "", left: "" };
}

export function getBoxSide(value: string, side: BoxSide): string {
  return parseBoxShorthand(value)?.[side] ?? "";
}

/** 修改盒模型简写的某一边；非法/空值按全边同值处理。 */
export function setBoxSide(value: string, side: BoxSide, next: string): string {
  const box = parseBoxShorthand(value) ?? emptyBox();
  if (!value.trim()) {
    return serializeBoxShorthand({ top: next, right: next, bottom: next, left: next });
  }
  return serializeBoxShorthand({ ...box, [side]: next });
}

/** 四边统一设置。 */
export function setBoxAll(next: string): string {
  return next.trim() ? next.trim() : "";
}

/* ------------------------------------------------------------ 阴影 */

export type ShadowLayer = {
  inset: boolean;
  x: string;
  y: string;
  blur?: string;
  spread?: string;
  color: string;
  raw?: string;
};

function looksLikeLength(token: string): boolean {
  return isSimpleNumeric(token) || /^(?:calc|min|max|clamp)\(/i.test(token);
}

/** 解析 box-shadow / text-shadow（单层或多层）。无法可靠识别时返回 null。 */
export function parseShadowList(value: string): ShadowLayer[] | null {
  const text = value.trim();
  if (!text || text.toLowerCase() === "none") return null;
  const parts = splitTopLevel(text, ",");
  const out: ShadowLayer[] = [];
  for (const part of parts) {
    if (!part) return null;
    const tokens = splitTopLevelWhitespace(part);
    if (tokens.length < 2) return null;
    let inset = false;
    const lengths: string[] = [];
    const colorParts: string[] = [];
    for (const token of tokens) {
      const lower = token.toLowerCase();
      if (lower === "inset" && !inset) {
        inset = true;
        continue;
      }
      if (lengths.length < 4 && looksLikeLength(token)) {
        lengths.push(token);
      } else {
        colorParts.push(token);
      }
    }
    if (lengths.length < 2) return null;
    const [x, y, blur, spread] = lengths;
    const color = colorParts.join(" ").trim();
    if (!color) return null;
    out.push({
      inset,
      x,
      y,
      ...(blur !== undefined ? { blur } : {}),
      ...(spread !== undefined ? { spread } : {}),
      color,
      raw: part,
    });
  }
  return out.length ? out : null;
}

export function serializeShadowLayer(shadow: ShadowLayer): string {
  return [
    shadow.inset ? "inset" : "",
    shadow.x,
    shadow.y,
    shadow.blur ?? "",
    shadow.spread ?? "",
    shadow.color,
  ]
    .filter((part) => part.trim() !== "")
    .join(" ");
}

/** 用户编辑后的阴影列表重新生成文本（去掉 raw 缓存）。 */
export function serializeShadowLayers(layers: ShadowLayer[]): string {
  return layers.map(serializeShadowLayer).join(", ");
}

export function shadowWithNumber(shadow: ShadowLayer, field: "x" | "y" | "blur" | "spread", next: string): ShadowLayer {
  return { ...shadow, [field]: next, raw: undefined };
}

/* ------------------------------------------------------------ 多层背景与渐变 */

export type ColorStop = { color: string; position?: string };

export type GradientKind = "linear" | "radial" | "conic";

export type GradientLayer = {
  type: "gradient";
  fn: string;
  kind: GradientKind;
  head: string;
  stops: ColorStop[];
  raw?: string;
};

export type BackgroundLayer =
  | GradientLayer
  | { type: "url"; url: string; raw: string }
  | { type: "none"; raw: string; hidden?: string }
  | { type: "raw"; raw: string };

const GRADIENT_RE = /^((?:repeating-)?(linear|radial|conic)-gradient)\(([\s\S]*)\)$/i;

export function parseColorStop(part: string): ColorStop | null {
  const tokens = splitTopLevelWhitespace(part);
  if (!tokens.length) return null;
  const color = tokens[0];
  if (!color) return null;
  // 裸插值提示（如 `50%`）→ 不当作色标处理，整层保留原文。
  if (tokens.length === 1 && /^-?[\d.]+(%|deg|turn)?$/i.test(color) && /%/.test(color)) return null;
  const position = tokens.slice(1).join(" ").trim();
  return position ? { color, position } : { color };
}

export function serializeGradient(layer: GradientLayer): string {
  if (layer.raw !== undefined) return layer.raw;
  const args = [layer.head.trim(), ...layer.stops.map((stop) => [stop.color, stop.position ?? ""].filter(Boolean).join(" "))]
    .filter((part) => part !== "");
  return `${layer.fn}(${args.join(", ")})`;
}

export function serializeBackgroundLayer(layer: BackgroundLayer): string {
  if (layer.type === "gradient") return serializeGradient(layer);
  if (layer.type === "none") return "none";
  return layer.raw;
}

export function parseBackgroundLayer(rawInput: string): BackgroundLayer {
  const raw = rawInput.trim();
  const lower = raw.toLowerCase();
  if (!raw) return { type: "raw", raw: "" };
  if (lower === "none") return { type: "none", raw: "none" };
  if (lower.startsWith("url(")) {
    const inner = raw.slice(raw.indexOf("(") + 1, raw.lastIndexOf(")")).trim();
    const url = inner.replace(/^['"]|['"]$/g, "");
    return { type: "url", url, raw };
  }
  const match = GRADIENT_RE.exec(raw);
  if (!match) return { type: "raw", raw };
  const fn = match[1];
  const kind = match[2].toLowerCase() as GradientKind;
  const parts = splitTopLevel(match[3], ",");
  if (parts.length < 2) return { type: "raw", raw };
  let head = "";
  let stopParts = parts;
  const first = parts[0].trim();
  const firstIsHead =
    (kind === "linear" && /^(?:to\s+|[-+]?(?:\d+\.?\d*|\.\d+)(?:deg|grad|rad|turn)|(?:calc|var)\(|in\s+)/i.test(first)) ||
    (kind === "radial" &&
      /^(?:circle|ellipse|closest-|farthest-|at\b|\[|(?:calc|var)\()/i.test(first)) ||
    (kind === "conic" && /^(?:from\s|at\b|[-+]?(?:\d+\.?\d*|\.\d+)(?:deg|grad|rad|turn))/i.test(first));
  if (firstIsHead) {
    head = first;
    stopParts = parts.slice(1);
  }
  if (stopParts.length < 2) return { type: "raw", raw };
  const stops: ColorStop[] = [];
  for (const part of stopParts) {
    const stop = parseColorStop(part);
    if (!stop) return { type: "raw", raw };
    stops.push(stop);
  }
  if (stops.length < 2) return { type: "raw", raw };
  return { type: "gradient", fn, kind, head, stops, raw };
}

export function parseBackgroundLayers(value: string): BackgroundLayer[] {
  const text = value.trim();
  if (!text) return [];
  return splitTopLevel(text, ",")
    .filter((part) => part !== "")
    .map(parseBackgroundLayer);
}

export function serializeBackgroundLayers(layers: BackgroundLayer[]): string {
  return layers
    .map(serializeBackgroundLayer)
    .filter((part) => part !== "")
    .join(", ");
}

export function makeGradientLayer(kind: GradientKind): GradientLayer {
  if (kind === "radial") {
    return {
      type: "gradient",
      fn: "radial-gradient",
      kind,
      head: "circle at center",
      stops: [
        { color: "rgba(127, 176, 255, 0.55)", position: "0%" },
        { color: "rgba(127, 176, 255, 0)", position: "100%" },
      ],
    };
  }
  if (kind === "conic") {
    return {
      type: "gradient",
      fn: "conic-gradient",
      kind,
      head: "from 0deg at center",
      stops: [
        { color: "#7fb0ff", position: "0%" },
        { color: "#b98cff", position: "50%" },
        { color: "#7fb0ff", position: "100%" },
      ],
    };
  }
  return {
    type: "gradient",
    fn: "linear-gradient",
    kind,
    head: "180deg",
    stops: [
      { color: "#7fb0ff", position: "0%" },
      { color: "#101214", position: "100%" },
    ],
  };
}

/** 更新渐变层：返回去掉 raw 缓存的新层。 */
export function updateGradientLayer(
  layer: GradientLayer,
  patch: Partial<Pick<GradientLayer, "fn" | "head" | "stops">>,
): GradientLayer {
  return { ...layer, ...patch, raw: undefined };
}

export function moveBackgroundLayer(layers: BackgroundLayer[], index: number, delta: number): BackgroundLayer[] {
  const target = index + delta;
  if (index < 0 || index >= layers.length || target < 0 || target >= layers.length) return layers;
  const next = [...layers];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

export function setBackgroundLayer(layers: BackgroundLayer[], index: number, layer: BackgroundLayer): BackgroundLayer[] {
  if (index < 0 || index >= layers.length) return layers;
  const next = [...layers];
  next[index] = layer;
  return next;
}

export function removeBackgroundLayer(layers: BackgroundLayer[], index: number): BackgroundLayer[] {
  return layers.filter((_, item) => item !== index);
}

/** 隐藏图层：写为 none，并把原文暂存在 hidden 里（本会话可恢复；重载后需要重新填写）。 */
export function toggleBackgroundLayerVisibility(layers: BackgroundLayer[], index: number): BackgroundLayer[] {
  if (index < 0 || index >= layers.length) return layers;
  const layer = layers[index];
  const next = [...layers];
  if (layer.type === "none") {
    if (layer.hidden) next[index] = parseBackgroundLayer(layer.hidden);
    return next;
  }
  next[index] = { type: "none", raw: "none", hidden: serializeBackgroundLayer(layer) };
  return next;
}

export function makeUrlLayer(url = "url(theme-asset://id)"): BackgroundLayer {
  return { type: "url", url, raw: `url("${url.replace(/^url\(|\)$/g, "").replace(/^['"]|['"]$/g, "")}")` };
}

/* ------------------------------------------------------------ 动画与缓动 */

export type AnimationSpec = {
  name: string;
  duration: string;
  timing: string;
  delay: string;
  iteration: string;
  direction: string;
  fill: string;
  play: string;
};

export const EASING_PRESETS: Array<{ id: string; label: string; value: string }> = [
  { id: "ease", label: "ease（默认）", value: "ease" },
  { id: "linear", label: "linear", value: "linear" },
  { id: "out", label: "ease-out", value: "ease-out" },
  { id: "in", label: "ease-in", value: "ease-in" },
  { id: "inout", label: "ease-in-out", value: "ease-in-out" },
  { id: "spring", label: "回弹 cubic-bezier(0.22, 1, 0.36, 1)", value: "cubic-bezier(0.22, 1, 0.36, 1)" },
  { id: "steps", label: "steps(4, end)", value: "steps(4, end)" },
];

export const ANIMATION_DEFAULTS: AnimationSpec = {
  name: "",
  duration: "",
  timing: "",
  delay: "",
  iteration: "",
  direction: "",
  fill: "",
  play: "",
};

const TIMING_KEYWORDS = new Set(["ease", "linear", "ease-in", "ease-out", "ease-in-out", "step-start", "step-end"]);
const DIRECTIONS = new Set(["normal", "reverse", "alternate", "alternate-reverse"]);
const FILLS = new Set(["none", "forwards", "backwards", "both"]);
const PLAYS = new Set(["running", "paused"]);
const TIME_RE = /^-?(?:\d+\.?\d*|\.\d+)(?:ms|s)$/i;

/** 解析单层 animation 简写；多层或无法识别返回 null（保留原文编辑）。 */
export function parseAnimationShorthand(value: string): AnimationSpec | null {
  const text = value.trim();
  if (!text) return null;
  if (splitTopLevel(text, ",").length > 1) return null;
  const tokens = splitTopLevelWhitespace(text);
  const spec: AnimationSpec = { ...ANIMATION_DEFAULTS };
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (TIMING_KEYWORDS.has(lower) || /^(?:cubic-bezier|steps|linear)\(/i.test(token)) {
      spec.timing = token;
    } else if (TIME_RE.test(token)) {
      if (!spec.duration) spec.duration = token;
      else if (!spec.delay) spec.delay = token;
      else return null;
    } else if (lower === "infinite" || /^\d+\.?\d*$/.test(token)) {
      spec.iteration = token;
    } else if (DIRECTIONS.has(lower)) {
      spec.direction = token;
    } else if (FILLS.has(lower)) {
      spec.fill = token;
    } else if (PLAYS.has(lower)) {
      spec.play = token;
    } else if (!spec.name) {
      spec.name = token;
    } else if (/^var\(/.test(token)) {
      if (!spec.duration) spec.duration = token;
      else if (!spec.delay) spec.delay = token;
      else return null;
    } else {
      return null;
    }
  }
  if (!spec.name) return null;
  return spec;
}

export function serializeAnimationShorthand(spec: AnimationSpec): string {
  return [
    spec.name,
    spec.duration,
    spec.timing,
    spec.delay,
    spec.iteration,
    spec.direction,
    spec.fill,
    spec.play,
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

/* ------------------------------------------------------------ 过渡简写 */

export type TransitionSpec = { property: string; duration: string; timing: string; delay: string };

export function parseTransitionShorthand(value: string): TransitionSpec | null {
  const text = value.trim();
  if (!text) return null;
  if (splitTopLevel(text, ",").length > 1) return null;
  const tokens = splitTopLevelWhitespace(text);
  const spec: TransitionSpec = { property: "", duration: "", timing: "", delay: "" };
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (TIMING_KEYWORDS.has(lower) || /^(?:cubic-bezier|steps|linear)\(/i.test(token)) {
      if (spec.timing) return null;
      spec.timing = token;
    } else if (TIME_RE.test(token)) {
      if (!spec.duration) spec.duration = token;
      else if (!spec.delay) spec.delay = token;
      else return null;
    } else if (!spec.property) {
      spec.property = token;
    } else {
      return null;
    }
  }
  if (!spec.property && !spec.duration && !spec.timing) return null;
  if (!spec.property) spec.property = "all";
  return spec;
}

export function serializeTransitionShorthand(spec: TransitionSpec): string {
  return [spec.property || "all", spec.duration, spec.timing, spec.delay].map((part) => part.trim()).filter(Boolean).join(" ");
}

export function parseCubicBezier(value: string): [number, number, number, number] | null {
  const match = /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/i.exec(value.trim());
  if (!match) return null;
  const values = match.slice(1, 5).map(Number);
  if (values.some((item) => !Number.isFinite(item))) return null;
  return [values[0], values[1], values[2], values[3]];
}

export function formatCubicBezier(values: [number, number, number, number]): string {
  return `cubic-bezier(${values.map((value) => fmt(value, 2)).join(", ")})`;
}

/** 采样式贝塞尔曲线点，用于缓动预览（x 轴是时间进度，y 轴是输出进度）。 */
export function sampleBezier(x1: number, y1: number, x2: number, y2: number, samples = 24): Array<{ x: number; y: number }> {
  const curve = (t: number, a: number, b: number) =>
    3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  const solve = (x: number) => {
    let low = 0;
    let high = 1;
    for (let index = 0; index < 24; index += 1) {
      const mid = (low + high) / 2;
      const value = curve(mid, x1, x2);
      if (value < x) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  };
  const points: Array<{ x: number; y: number }> = [];
  for (let step = 0; step <= samples; step += 1) {
    const x = step / samples;
    const t = solve(x);
    points.push({ x, y: curve(t, y1, y2) });
  }
  return points;
}

/* ------------------------------------------------------------ 关键帧与减少动态效果 */

export type KeyframesRef = { name: string; file: string; line: number };

export function findKeyframes(files: Record<string, string>): KeyframesRef[] {
  const out: KeyframesRef[] = [];
  for (const [file, raw] of Object.entries(files)) {
    if (typeof raw !== "string" || !raw) continue;
    const pattern = /@(?:-webkit-)?keyframes\s+([A-Za-z_][\w-]*)/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(raw))) {
      out.push({ name: match[1], file, line: lineAt(raw, match.index) });
    }
  }
  return out;
}

export function markerIdFor(id: string, states: string[] = [], kind = ""): string {
  return `${id}|${[...states].sort().join("+")}|${kind}`.replace(/[^\w.:|+-]/g, "_");
}

export function reducedMotionMarkers(markerId: string): { start: string; end: string } {
  return {
    start: `/* v2i:reduced-motion:${markerId}:start */`,
    end: `/* v2i:reduced-motion:${markerId}:end */`,
  };
}

export function buildReducedMotionBlock(markerId: string, selector: string): string {
  const { start, end } = reducedMotionMarkers(markerId);
  const target = selector.trim();
  return [
    start,
    "@media (prefers-reduced-motion: reduce) {",
    `  ${target}, ${target} * {`,
    "    animation-duration: 0.001ms !important;",
    "    animation-iteration-count: 1 !important;",
    "    transition-duration: 0.001ms !important;",
    "    scroll-behavior: auto !important;",
    "  }",
    "}",
    end,
  ].join("\n");
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 只修改我们自己的标记块；其它未知规则 / 注释原样保留。 */
export function upsertManagedBlock(source: string, markerId: string, block: string | null): string {
  const { start, end } = reducedMotionMarkers(markerId);
  const pattern = new RegExp(`${escapeRegExp(start)}[\\s\\S]*?${escapeRegExp(end)}`);
  const exists = pattern.test(source);
  if (block === null) {
    const next = source.replace(pattern, "").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
    return next ? `${next}\n` : "";
  }
  if (exists) {
    return source.replace(pattern, block);
  }
  const base = source.replace(/\s+$/, "");
  return `${base ? `${base}\n\n` : ""}${block}\n`;
}

export function hasReducedMotion(source: string): boolean {
  return /@media\s*\(prefers-reduced-motion\s*:\s*reduce\)/i.test(source);
}
