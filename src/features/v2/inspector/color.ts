/**
 * 检查器 / 变量面板共用的颜色工具（纯函数，无 React / 别名依赖，可在 Node 里直接测）。
 * 只做解析、格式化、空间换算与对比度；不改写任何未编辑的原生表达式。
 */
export type RGBA = { r: number; g: number; b: number; a: number };
export type ColorFormat = "hex" | "rgb" | "hsl" | "oklch";
export type ColorCandidate = { value: string; label: string; source?: string };
export type ContrastReport = {
  ratio: number;
  fg: RGBA;
  bg: RGBA;
  rendered: RGBA;
  normal: { aa: boolean; aaa: boolean };
  large: { aa: boolean; aaa: boolean };
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const isNum = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** 常见 CSS 具名色。未收录的名字会按「不可解析的原生表达式」原样保留，不会被改写。 */
const NAMED: Record<string, [number, number, number, number]> = {
  transparent: [0, 0, 0, 0],
  black: [0, 0, 0, 1],
  white: [255, 255, 255, 1],
  red: [255, 0, 0, 1],
  green: [0, 128, 0, 1],
  lime: [0, 255, 0, 1],
  blue: [0, 0, 255, 1],
  yellow: [255, 255, 0, 1],
  cyan: [0, 255, 255, 1],
  aqua: [0, 255, 255, 1],
  magenta: [255, 0, 255, 1],
  fuchsia: [255, 0, 255, 1],
  orange: [255, 165, 0, 1],
  purple: [128, 0, 128, 1],
  pink: [255, 192, 203, 1],
  gray: [128, 128, 128, 1],
  grey: [128, 128, 128, 1],
  silver: [192, 192, 192, 1],
  maroon: [128, 0, 0, 1],
  olive: [128, 128, 0, 1],
  teal: [0, 128, 128, 1],
  navy: [0, 0, 128, 1],
  brown: [165, 42, 42, 1],
  gold: [255, 215, 0, 1],
  coral: [255, 127, 80, 1],
  crimson: [220, 20, 60, 1],
  indigo: [75, 0, 130, 1],
  violet: [238, 130, 238, 1],
  tan: [210, 180, 140, 1],
  beige: [245, 245, 220, 1],
  ivory: [255, 255, 240, 1],
  lavender: [230, 230, 250, 1],
  rebeccapurple: [102, 51, 153, 1],
};

function splitAlpha(body: string): { main: string; alpha?: string } {
  let depth = 0;
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    if (char === "(") depth += 1;
    else if (char === ")") depth = Math.max(0, depth - 1);
    else if (char === "/" && depth === 0) {
      return { main: body.slice(0, index).trim(), alpha: body.slice(index + 1).trim() };
    }
  }
  return { main: body };
}

function parseAlpha(raw: string | undefined): number {
  if (raw === undefined || raw === "") return 1;
  const text = raw.trim();
  if (text.endsWith("%")) {
    const value = Number.parseFloat(text);
    return isNum(value) ? clamp(value / 100, 0, 1) : 1;
  }
  const value = Number.parseFloat(text);
  return isNum(value) ? clamp(value, 0, 1) : 1;
}

function parseChannel(raw: string, max: number): number | null {
  const text = raw.trim();
  if (!text) return null;
  if (text.endsWith("%")) {
    const value = Number.parseFloat(text);
    return isNum(value) ? clamp((value / 100) * max, 0, max) : null;
  }
  const value = Number.parseFloat(text);
  return isNum(value) ? clamp(value, 0, max) : null;
}

function parsePercent(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  const value = Number.parseFloat(text);
  if (!isNum(value)) return null;
  return text.endsWith("%") ? clamp(value, 0, 100) : clamp(value, 0, 100);
}

function parseHue(raw: string): number | null {
  const text = raw.trim().toLowerCase();
  const match = /^(-?[\d.]+)(deg|turn|rad|grad)?$/.exec(text);
  if (!match) return null;
  const value = Number.parseFloat(match[1]);
  if (!isNum(value)) return null;
  const unit = match[2] ?? "deg";
  const deg =
    unit === "turn" ? value * 360 :
    unit === "rad" ? (value * 180) / Math.PI :
    unit === "grad" ? value * 0.9 :
    value;
  return ((deg % 360) + 360) % 360;
}

/** 解析 CSS 颜色字面量；var() / color-mix() 等原生表达式返回 null（原样保留）。 */
export function parseColor(input: string | null | undefined): RGBA | null {
  if (typeof input !== "string") return null;
  const text = input.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  if (Object.hasOwn(NAMED, lower)) {
    const [r, g, b, a] = NAMED[lower];
    return { r, g, b, a };
  }
  if (lower.startsWith("#")) {
    const hex = lower.slice(1);
    if (!/^[0-9a-f]+$/.test(hex) || ![3, 4, 6, 8].includes(hex.length)) return null;
    const expand = (part: string) => parseInt(part.length === 1 ? part + part : part, 16);
    if (hex.length === 3 || hex.length === 4) {
      return {
        r: expand(hex.slice(0, 1)),
        g: expand(hex.slice(1, 2)),
        b: expand(hex.slice(2, 3)),
        a: hex.length === 4 ? expand(hex.slice(3, 4)) / 255 : 1,
      };
    }
    return {
      r: expand(hex.slice(0, 2)),
      g: expand(hex.slice(2, 4)),
      b: expand(hex.slice(4, 6)),
      a: hex.length === 8 ? expand(hex.slice(6, 8)) / 255 : 1,
    };
  }
  const fn = /^(rgba?|hsla?|oklch)\(([\s\S]*)\)$/i.exec(lower);
  if (!fn) return null;
  const name = fn[1].startsWith("oklch") ? "oklch" : fn[1].startsWith("hsl") ? "hsl" : "rgb";
  const { main, alpha } = splitAlpha(fn[2]);
  const parts = main.includes(",")
    ? main.split(",").map((part) => part.trim()).filter(Boolean)
    : main.split(/\s+/).filter(Boolean);
  let alphaRaw = alpha;
  if (alphaRaw === undefined && parts.length === 4 && name !== "oklch") alphaRaw = parts.pop();
  if (name === "rgb") {
    if (parts.length !== 3) return null;
    const r = parseChannel(parts[0], 255);
    const g = parseChannel(parts[1], 255);
    const b = parseChannel(parts[2], 255);
    if (r === null || g === null || b === null) return null;
    return { r, g, b, a: parseAlpha(alphaRaw) };
  }
  if (name === "hsl") {
    if (parts.length !== 3) return null;
    const h = parseHue(parts[0]);
    const s = parsePercent(parts[1]);
    const l = parsePercent(parts[2]);
    if (h === null || s === null || l === null) return null;
    return hslToRgb(h, s, l, parseAlpha(alphaRaw));
  }
  // oklch(L C H [/ A])：L 支持 0..1 或百分比；C 支持数值或百分比（100% = 0.4）。
  if (parts.length !== 3) return null;
  const lText = parts[0];
  const lValue = Number.parseFloat(lText);
  if (!isNum(lValue)) return null;
  const l = lText.endsWith("%") ? clamp(lValue / 100, 0, 1) : clamp(lValue, 0, 1);
  const cText = parts[1];
  const cValue = Number.parseFloat(cText);
  if (!isNum(cValue)) return null;
  const c = cText.endsWith("%") ? clamp(cValue * 0.004, 0, 0.5) : clamp(cValue, 0, 0.5);
  const h = parseHue(parts[2]);
  if (h === null) return null;
  return oklchToRgb(l, c, h, parseAlpha(alphaRaw));
}

export function rgbToHsl(rgba: RGBA): { h: number; s: number; l: number } {
  const r = rgba.r / 255;
  const g = rgba.g / 255;
  const b = rgba.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const delta = max - min;
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h: number;
  if (max === r) h = (g - b) / delta + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  return { h: (h * 60 + 360) % 360, s: s * 100, l: l * 100 };
}

export function hslToRgb(h: number, s: number, l: number, a = 1): RGBA {
  const hue = ((h % 360) + 360) % 360 / 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  if (sat === 0) {
    const value = Math.round(light * 255);
    return { r: value, g: value, b: value, a };
  }
  const q = light < 0.5 ? light * (1 + sat) : light + sat - light * sat;
  const p = 2 * light - q;
  const channel = (t: number) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return {
    r: channel(hue + 1 / 3) * 255,
    g: channel(hue) * 255,
    b: channel(hue - 1 / 3) * 255,
    a,
  };
}

const toLinear = (channel: number) => {
  const c = clamp(channel / 255, 0, 1);
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const toGamma = (linear: number) => {
  const c = clamp(linear, 0, 1);
  return (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255;
};

/** sRGB → OKLCH（Björn Ottosson 的 OKLab 矩阵）。 */
export function rgbToOklch(rgba: RGBA): { l: number; c: number; h: number } {
  const r = toLinear(rgba.r);
  const g = toLinear(rgba.g);
  const b = toLinear(rgba.b);
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const C = Math.sqrt(A * A + B * B);
  const H = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return { l: clamp(L, 0, 1), c: C, h: C < 1e-6 ? 0 : H };
}

export function oklchToRgb(l: number, c: number, h: number, a = 1): RGBA {
  const L = clamp(l, 0, 1);
  const C = Math.max(0, c);
  const rad = (h * Math.PI) / 180;
  const A = C * Math.cos(rad);
  const B = C * Math.sin(rad);
  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.291485548 * B;
  const ll = l_ ** 3;
  const mm = m_ ** 3;
  const ss = s_ ** 3;
  const r = 4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss;
  const g = -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss;
  const b = -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * ss;
  return { r: toGamma(r), g: toGamma(g), b: toGamma(b), a };
}

export function withAlpha(rgba: RGBA, a: number): RGBA {
  return { ...rgba, a: clamp(a, 0, 1) };
}

export function colorEquals(a: RGBA, b: RGBA, tolerance = 0.01): boolean {
  return (
    Math.abs(a.r - b.r) <= 0.75 &&
    Math.abs(a.g - b.g) <= 0.75 &&
    Math.abs(a.b - b.b) <= 0.75 &&
    Math.abs(a.a - b.a) <= tolerance
  );
}

export function formatNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Number(value.toFixed(digits));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export function rgbaToHex(rgba: RGBA, forceAlpha = false): string {
  const part = (value: number) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, "0");
  const base = `#${part(rgba.r)}${part(rgba.g)}${part(rgba.b)}`;
  if (forceAlpha || rgba.a < 0.999) return `${base}${part(rgba.a * 255)}`;
  return base;
}

export function formatColor(rgba: RGBA, format: ColorFormat): string {
  const alpha = clamp(rgba.a, 0, 1);
  const hasAlpha = alpha < 0.999;
  if (format === "hex") return rgbaToHex(rgba, hasAlpha);
  if (format === "rgb") {
    const r = Math.round(clamp(rgba.r, 0, 255));
    const g = Math.round(clamp(rgba.g, 0, 255));
    const b = Math.round(clamp(rgba.b, 0, 255));
    return hasAlpha
      ? `rgba(${r}, ${g}, ${b}, ${formatNumber(alpha, 3)})`
      : `rgb(${r}, ${g}, ${b})`;
  }
  if (format === "hsl") {
    const hsl = rgbToHsl(rgba);
    const h = Math.round(hsl.h);
    const s = Math.round(hsl.s);
    const l = Math.round(hsl.l);
    return hasAlpha
      ? `hsla(${h}, ${s}%, ${l}%, ${formatNumber(alpha, 3)})`
      : `hsl(${h}, ${s}%, ${l}%)`;
  }
  const oklch = rgbToOklch(rgba);
  const l = formatNumber(oklch.l, 3);
  const c = formatNumber(oklch.c, 3);
  const h = formatNumber(oklch.h, 1);
  return hasAlpha
    ? `oklch(${l} ${c} ${h} / ${formatNumber(alpha, 3)})`
    : `oklch(${l} ${c} ${h})`;
}

export function detectColorFormat(value: string): ColorFormat | null {
  const text = value.trim().toLowerCase();
  if (text.startsWith("#")) return "hex";
  if (/^rgba?\(/.test(text)) return "rgb";
  if (/^hsla?\(/.test(text)) return "hsl";
  if (/^oklch\(/.test(text)) return "oklch";
  return null;
}

/** 迭代解析 var(--x[, fallback])，用于对比 / 预览；不修改原声明。 */
export function resolveCssVariables(
  value: string,
  variables: Record<string, string> | undefined,
  maxDepth = 8,
): string {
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

export function resolveColor(value: string, variables?: Record<string, string>): RGBA | null {
  const direct = parseColor(value);
  if (direct) return direct;
  const resolved = resolveCssVariables(value, variables);
  if (resolved === value) return null;
  return parseColor(resolved);
}

export function relativeLuminance(rgba: RGBA): number {
  const r = toLinear(rgba.r);
  const g = toLinear(rgba.g);
  const b = toLinear(rgba.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function compositeOver(fg: RGBA, bg: RGBA): RGBA {
  const alpha = fg.a + bg.a * (1 - fg.a);
  if (alpha <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  const blend = (front: number, back: number) =>
    (front * fg.a + back * bg.a * (1 - fg.a)) / alpha;
  return {
    r: blend(fg.r, bg.r),
    g: blend(fg.g, bg.g),
    b: blend(fg.b, bg.b),
    a: alpha,
  };
}

export function contrastReport(
  fg: RGBA,
  bg: RGBA,
  backdrop: RGBA = { r: 255, g: 255, b: 255, a: 1 },
): ContrastReport | null {
  if (bg.a < 0.999) bg = compositeOver(bg, backdrop);
  const rendered = fg.a < 0.999 ? compositeOver(fg, bg) : fg;
  const l1 = relativeLuminance(rendered);
  const l2 = relativeLuminance(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return {
    ratio,
    fg,
    bg,
    rendered,
    normal: { aa: ratio >= 4.5, aaa: ratio >= 7 },
    large: { aa: ratio >= 3, aaa: ratio >= 4.5 },
  };
}

export function formatRatio(ratio: number): string {
  return `${ratio.toFixed(2)}:1`;
}

/** 从任意字符串里榨出可解析颜色（用于「界面实际色」候选）。 */
export function extractColors(text: string): string[] {
  const out: string[] = [];
  const push = (raw: string) => {
    const value = raw.trim();
    if (value && parseColor(value)) out.push(value);
  };
  const pattern = /(#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?|oklch)\([^)]*\))/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) push(match[0]);
  return out;
}

/* ---- 最近使用颜色（模块级 + localStorage，取不到存储时只保留会话内） ---- */

const RECENT_KEY = "theme-studio.recent-colors";
const RECENT_MAX = 12;

function readRecent(): string[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && Boolean(parseColor(item)))
      .slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

let recentCache: string[] = readRecent();

export function getRecentColors(): string[] {
  return [...recentCache];
}

export function rememberColor(value: string): void {
  const rgba = parseColor(value);
  if (!rgba) return;
  const hex = rgbaToHex(rgba, rgba.a < 0.999);
  const next = [hex, ...recentCache.filter((item) => item !== hex)].slice(0, RECENT_MAX);
  recentCache = next;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* 存储不可用时仅在本次会话保留 */
  }
}
