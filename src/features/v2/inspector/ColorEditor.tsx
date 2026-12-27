import { Eye, Link2, Pipette, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { TinyBadge } from "@/features/v2/inspector/atoms";
import type { ColorCandidateRaw } from "@/features/v2/inspector/analysis";
import {
  colorEquals,
  contrastReport,
  detectColorFormat,
  formatColor,
  formatNumber,
  formatRatio,
  getRecentColors,
  hslToRgb,
  parseColor,
  rememberColor,
  resolveColor,
  rgbToHsl,
  rgbToOklch,
  oklchToRgb,
  rgbaToHex,
  type ColorFormat,
  type RGBA,
} from "@/features/v2/inspector/color";
import { cn } from "@/lib/utils";

export type ColorSwatchProps = {
  value: string;
  variables?: Record<string, string>;
  ariaLabel: string;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  onClick?: () => void;
};

/** 颜色小方块：显示实际解析出的颜色（含透明棋盘格）；原生表达式显示链接标记。 */
export function ColorSwatch({ value, variables, ariaLabel, active, disabled, title, onClick }: ColorSwatchProps) {
  const resolved = resolveColor(value, variables);
  const isNative = Boolean(value.trim()) && !parseColor(value);
  const background = resolved ? `rgba(${Math.round(resolved.r)}, ${Math.round(resolved.g)}, ${Math.round(resolved.b)}, ${resolved.a})` : undefined;
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={title ?? (resolved ? value : value || "未设置")}
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "v2i-swatch relative grid size-4 flex-none place-items-center overflow-hidden rounded-3xs",
        active && "is-active",
        !onClick && "pointer-events-none",
      )}
    >
      {background ? <span className="absolute inset-0" style={{ background }} /> : null}
      {!resolved ? <span className="v2i-swatch-empty absolute inset-0" /> : null}
      {isNative ? (
        <Link2 className="relative size-2.5 text-ink-2 drop-shadow-[0_0_1px_var(--ui-panel)]" aria-hidden />
      ) : null}
    </button>
  );
}

export type ColorPanelProps = {
  value: string;
  variables?: Record<string, string>;
  /** 未设置时用于预览/通道初值的计算值。 */
  fallback?: string;
  /** 对比度基准（例如 color 的背景色、background-color 的文字色）。 */
  contrastAgainst?: string;
  contrastRole?: "fg" | "bg";
  candidates?: ColorCandidateRaw[];
  onChange: (next: string) => void;
  onClose?: () => void;
  onJumpVariable?: (key: string) => void;
  title?: string;
  compact?: boolean;
};

type ChannelProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  digits?: number;
  ariaLabel: string;
  onCommit: (value: number) => void;
};

function ChannelInput({ label, value, min, max, step = 1, digits = 0, ariaLabel, onCommit }: ChannelProps) {
  const [text, setText] = useState(formatNumber(value, digits));
  useEffect(() => setText(formatNumber(value, digits)), [value, digits]);
  const commit = () => {
    const parsed = Number.parseFloat(text);
    if (!Number.isFinite(parsed)) {
      setText(formatNumber(value, digits));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    if (Math.abs(clamped - value) > 10 ** -(digits + 1)) onCommit(clamped);
    else setText(formatNumber(value, digits));
  };
  return (
    <label className="v2i-channel">
      <span>{label}</span>
      <Input
        value={text}
        inputMode="decimal"
        aria-label={ariaLabel}
        step={step}
        spellCheck={false}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setText(formatNumber(value, digits));
            event.currentTarget.blur();
          }
        }}
        className="h-5.5 px-1 text-center font-mono text-ui-2xs"
      />
    </label>
  );
}

const FORMAT_TABS: Array<{ id: ColorFormat; label: string }> = [
  { id: "hex", label: "HEX" },
  { id: "rgb", label: "RGB" },
  { id: "hsl", label: "HSL" },
  { id: "oklch", label: "OKLCH" },
];

function eyeDropperAvailable(): boolean {
  return typeof window !== "undefined" && "EyeDropper" in window;
}

/** 完整颜色面板：格式切换、通道、透明度、取色器、色板、对比度；原生表达式默认原样保留。 */
export function ColorPanel({
  value,
  variables,
  fallback,
  contrastAgainst,
  contrastRole,
  candidates = [],
  onChange,
  onClose,
  onJumpVariable,
  title,
  compact,
}: ColorPanelProps) {
  const literal = parseColor(value);
  const previewColor = resolveColor(value, variables) ?? (!value.trim() ? resolveColor(fallback ?? "", variables) : null);
  const nativeExpr = Boolean(value.trim()) && !literal;
  const varKey = /^var\(\s*(--[\w-]+)/.exec(value.trim())?.[1] ?? "";
  const [format, setFormat] = useState<ColorFormat>(() => detectColorFormat(value) ?? "hex");
  const [rawDraft, setRawDraft] = useState(value);
  const [alphaDraft, setAlphaDraft] = useState<number | null>(null);
  const [nativeDraft, setNativeDraft] = useState<RGBA | null>(null);
  const [bgChoice, setBgChoice] = useState<string>("");
  const [recentTick, setRecentTick] = useState(0);
  const debounce = useRef(0);
  const [canPick, setCanPick] = useState(false);

  useEffect(() => {
    setCanPick(eyeDropperAvailable());
  }, []);

  useEffect(() => {
    setRawDraft(value);
    const detected = detectColorFormat(value);
    if (detected) setFormat(detected);
    setAlphaDraft(null);
    setNativeDraft(null);
  }, [value]);

  useEffect(() => {
    return () => {
      if (debounce.current) window.clearTimeout(debounce.current);
    };
  }, []);

  const base = previewColor;
  const preview: RGBA | null = nativeDraft
    ? { ...nativeDraft, a: alphaDraft !== null ? alphaDraft / 100 : nativeDraft.a }
    : base
      ? { ...base, a: alphaDraft !== null ? alphaDraft / 100 : base.a }
      : null;

  const emit = (next: RGBA) => {
    const output = formatColor(next, format);
    rememberColor(output);
    setRecentTick((tick) => tick + 1);
    onChange(output);
  };

  const commitRaw = (next: string) => {
    const trimmed = next.trim();
    if (!trimmed || trimmed === value) return;
    rememberColor(trimmed);
    setRecentTick((tick) => tick + 1);
    onChange(trimmed);
  };

  const commitAlpha = () => {
    if (alphaDraft === null || !preview) return;
    const next = { ...preview, a: alphaDraft / 100 };
    setAlphaDraft(null);
    if (base && colorEquals(next, base, 0.004)) return;
    emit(next);
  };

  const pickLiteral = (raw: string) => {
    const resolved = resolveColor(raw, variables);
    if (!resolved) return;
    emit(resolved);
  };

  const useEyedropper = async () => {
    const Ctor = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!Ctor) return;
    try {
      const result = await new Ctor().open();
      const picked = parseColor(result.sRGBHex);
      if (picked) emit(preview ? { ...picked, a: preview.a } : picked);
    } catch {
      /* 用户取消取色 */
    }
  };

  const hsl = preview ? rgbToHsl(preview) : null;
  const oklch = preview ? rgbToOklch(preview) : null;
  const hexNoAlpha = preview ? rgbaToHex(preview, false) : "#000000";

  const paletteAll = useMemo(() => {
    const out: Array<{ value: string; label: string; source: ColorCandidateRaw["source"] }> = [];
    const seen = new Set<string>();
    const push = (raw: string, label: string, source: ColorCandidateRaw["source"]) => {
      const resolved = resolveColor(raw, variables);
      if (!resolved) return;
      const key = rgbaToHex(resolved, resolved.a < 0.999);
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ value: key, label: `${label} · ${raw}`, source });
    };
    for (const item of candidates) {
      if (item.value.startsWith("var(")) {
        // 变量引用不直接作为色板值写死；显示解析后的字面量。
        const resolved = resolveColor(item.value, variables);
        if (resolved) push(rgbaToHex(resolved, resolved.a < 0.999), item.label, item.source);
      } else {
        push(item.value, item.label, item.source);
      }
    }
    for (const item of getRecentColors()) push(item, "最近", "recent");
    return out;
  }, [candidates, variables, recentTick]);

  const themeColors = paletteAll.filter((item) => item.source !== "ui" && item.source !== "recent").slice(0, 20);
  const uiColors = paletteAll.filter((item) => item.source === "ui").slice(0, 16);
  const recent = paletteAll.filter((item) => item.source === "recent").slice(0, 12);

  // 对比度：优先用外部提供的基准色，否则从界面实际色 / 主题色里挑一个可解析的。
  const contrastOptions = useMemo(() => {
    const out: Array<{ value: string; label: string; rgba: RGBA }> = [];
    const seen = new Set<string>();
    const add = (raw: string | undefined, label: string) => {
      if (!raw) return;
      const resolved = resolveColor(raw, variables);
      if (!resolved) return;
      const key = rgbaToHex(resolved, resolved.a < 0.999);
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ value: raw, label: `${label}（${key}）`, rgba: resolved });
    };
    add(contrastAgainst, "基准");
    if (fallback) add(fallback, "计算值");
    for (const item of candidates) {
      if (item.source === "ui") add(item.value, item.label);
      if (out.length >= 10) break;
    }
    for (const item of candidates) {
      if (out.length >= 16) break;
      add(item.value, item.label);
    }
    return out;
  }, [contrastAgainst, fallback, candidates, variables]);

  const activeContrast = useMemo(() => {
    if (!preview || !contrastOptions.length) return null;
    const chosen = contrastOptions.find((item) => item.value === bgChoice) ?? contrastOptions[0];
    const role = contrastRole ?? (title?.startsWith("background") ? "bg" : "fg");
    const report = role === "bg" ? contrastReport(chosen.rgba, preview) : contrastReport(preview, chosen.rgba);
    return report ? { report, option: chosen, role } : null;
  }, [preview, contrastOptions, bgChoice, contrastRole, title]);

  const commitRgba = (next: RGBA) => {
    emit(next);
  };

  return (
    <div className={cn("v2i-color-panel", compact && "is-compact")} role="group" aria-label={title ? `${title} 颜色编辑` : "颜色编辑"}>
      <div className="v2i-color-head">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {preview ? (
            <span className="v2i-swatch is-preview" aria-hidden>
              <span className="absolute inset-0" style={{ background: `rgba(${Math.round(preview.r)}, ${Math.round(preview.g)}, ${Math.round(preview.b)}, ${preview.a})` }} />
            </span>
          ) : null}
          <code className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-ink-2" title={value || fallback || "未设置"}>
            {value || "（未设置）"}
          </code>
          {nativeExpr ? <TinyBadge tone="warning">原生表达式</TinyBadge> : null}
        </div>
        {varKey && onJumpVariable ? (
          <button type="button" className="v2i-link" onClick={() => onJumpVariable?.(varKey)} title={`查看变量 ${varKey}`}>
            <Link2 className="size-2.5" /> {varKey}
          </button>
        ) : null}
        {canPick ? (
          <button type="button" className="v2i-icon-btn" aria-label="屏幕取色" title="屏幕取色（EyeDropper）" onClick={() => void useEyedropper()}>
            <Pipette className="size-3" />
          </button>
        ) : null}
        {onClose ? (
          <button type="button" className="v2i-icon-btn" aria-label="关闭颜色面板" onClick={onClose}>
            <X className="size-3" />
          </button>
        ) : null}
      </div>

      {nativeExpr ? (
        <div className="v2i-color-native">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-faint">原生表达式（不自动改写）</span>
            {preview ? (
              <button
                type="button"
                className="v2i-link ml-auto"
                onClick={() => {
                  setFormat(detectColorFormat(value) ?? "hex");
                  emit(preview);
                }}
                title="把当前原生表达式转换成所选格式的字面量（变量引用会被替换）"
              >
                转为字面量
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            <Input
              value={rawDraft}
              spellCheck={false}
              aria-label="原生颜色表达式"
              className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
              onChange={(event) => setRawDraft(event.target.value)}
              onBlur={() => {
                if (rawDraft.trim() !== value) commitRaw(rawDraft);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitRaw(rawDraft);
                  event.currentTarget.blur();
                } else if (event.key === "Escape") {
                  setRawDraft(value);
                  event.currentTarget.blur();
                }
              }}
            />
          </div>
          {!preview ? <span className="text-[10px] text-faint">当前表达式无法在本地解析（如 color-mix / 未定义变量）；仍会原样写入主题。</span> : null}
        </div>
      ) : null}

      <div className="v2i-format-tabs" role="tablist" aria-label="颜色格式">
        {FORMAT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={format === tab.id}
            onClick={() => setFormat(tab.id)}
            className={cn("v2i-seg", format === tab.id && "is-active")}
            title={nativeExpr ? `以 ${tab.label} 编辑通道会写成字面量（替换原生表达式）` : `改为 ${tab.label} 输出`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {preview ? (
        <div className="v2i-color-body">
          <div className="v2i-color-controls">
            {format === "hex" ? (
              <div className="flex flex-wrap items-end gap-1.5">
                <label className="v2i-channel v2i-channel-wide">
                  <span>HEX</span>
                  <HexInput value={preview} onCommit={commitRgba} />
                </label>
                <label className="v2i-channel v2i-native-picker" title="使用系统取色器">
                  <span>取色</span>
                  <input
                    type="color"
                    value={hexNoAlpha}
                    aria-label="系统取色器"
                    onChange={(event) => {
                      const parsed = parseColor(event.target.value);
                      if (!parsed) return;
                      const next = { ...parsed, a: preview.a };
                      setNativeDraft(next);
                      if (debounce.current) window.clearTimeout(debounce.current);
                      debounce.current = window.setTimeout(() => {
                        setNativeDraft(null);
                        emit(next);
                      }, 140);
                    }}
                    onBlur={() => {
                      if (nativeDraft) {
                        if (debounce.current) window.clearTimeout(debounce.current);
                        setNativeDraft(null);
                        emit(nativeDraft);
                      }
                    }}
                  />
                </label>
              </div>
            ) : null}
            {format === "rgb" ? (
              <div className="v2i-channel-row">
                <ChannelInput label="R" ariaLabel="红" value={Math.round(preview.r)} min={0} max={255} onCommit={(v) => commitRgba({ ...preview, r: v })} />
                <ChannelInput label="G" ariaLabel="绿" value={Math.round(preview.g)} min={0} max={255} onCommit={(v) => commitRgba({ ...preview, g: v })} />
                <ChannelInput label="B" ariaLabel="蓝" value={Math.round(preview.b)} min={0} max={255} onCommit={(v) => commitRgba({ ...preview, b: v })} />
              </div>
            ) : null}
            {format === "hsl" && hsl ? (
              <div className="v2i-channel-row">
                <ChannelInput label="H" ariaLabel="色相" value={hsl.h} min={0} max={360} onCommit={(v) => commitRgba(hslToRgb(v, hsl.s, hsl.l, preview.a))} />
                <ChannelInput label="S" ariaLabel="饱和度" value={hsl.s} min={0} max={100} onCommit={(v) => commitRgba(hslToRgb(hsl.h, v, hsl.l, preview.a))} />
                <ChannelInput label="L" ariaLabel="亮度" value={hsl.l} min={0} max={100} onCommit={(v) => commitRgba(hslToRgb(hsl.h, hsl.s, v, preview.a))} />
              </div>
            ) : null}
            {format === "oklch" && oklch ? (
              <div className="v2i-channel-row">
                <ChannelInput label="L" ariaLabel="OKLCH 亮度" value={oklch.l} min={0} max={1} step={0.01} digits={3} onCommit={(v) => commitRgba(oklchToRgb(v, oklch.c, oklch.h, preview.a))} />
                <ChannelInput label="C" ariaLabel="OKLCH 色度" value={oklch.c} min={0} max={0.5} step={0.005} digits={3} onCommit={(v) => commitRgba(oklchToRgb(oklch.l, v, oklch.h, preview.a))} />
                <ChannelInput label="H" ariaLabel="OKLCH 色相" value={oklch.h} min={0} max={360} onCommit={(v) => commitRgba(oklchToRgb(oklch.l, oklch.c, v, preview.a))} />
              </div>
            ) : null}

            <div className="v2i-alpha-row">
              <span className="v2i-channel-label">透明度</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={alphaDraft !== null ? alphaDraft : Math.round(preview.a * 100)}
                aria-label="透明度"
                className="v2i-range min-w-0 flex-1"
                onChange={(event) => setAlphaDraft(Number(event.target.value))}
                onPointerUp={commitAlpha}
                onKeyUp={commitAlpha}
                onBlur={commitAlpha}
              />
              <ChannelInput
                label=""
                ariaLabel="透明度百分比"
                value={alphaDraft !== null ? alphaDraft : Math.round(preview.a * 100)}
                min={0}
                max={100}
                onCommit={(v) => commitRgba({ ...preview, a: v / 100 })}
              />
              <span className="text-[10px] text-faint">%</span>
            </div>
          </div>

          {paletteAll.length ? (
            <div className="v2i-palette-groups">
              {themeColors.length ? (
                <PaletteGroup title="主题色 / 变量" colors={themeColors} onPick={(raw) => pickLiteral(raw)} />
              ) : null}
              {uiColors.length ? <PaletteGroup title="界面实际色" colors={uiColors} onPick={(raw) => pickLiteral(raw)} /> : null}
              {recent.length ? <PaletteGroup title="最近使用" colors={recent} onPick={(raw) => pickLiteral(raw)} /> : null}
            </div>
          ) : null}

          {contrastOptions.length ? (
            <div className="v2i-contrast">
              <div className="flex items-center gap-1.5">
                <Eye className="size-3 shrink-0 text-faint" />
                <span className="text-[10px] text-faint">对比度（WCAG）</span>
                <select
                  aria-label="对比度基准色"
                  className="v2i-mini-select min-w-0 flex-1"
                  value={bgChoice || contrastOptions[0].value}
                  onChange={(event) => setBgChoice(event.target.value)}
                >
                  {contrastOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              {activeContrast ? (
                <div className="v2i-contrast-result">
                  <b className="font-mono text-ui-2xs tabular-nums">{formatRatio(activeContrast.report.ratio)}</b>
                  <TinyBadge tone={activeContrast.report.normal.aa ? "success" : "danger"}>正文 AA {activeContrast.report.normal.aa ? "✓" : "✗"}</TinyBadge>
                  <TinyBadge tone={activeContrast.report.normal.aaa ? "success" : "muted"}>AAA {activeContrast.report.normal.aaa ? "✓" : "✗"}</TinyBadge>
                  <TinyBadge tone={activeContrast.report.large.aa ? "success" : "danger"}>大字 AA {activeContrast.report.large.aa ? "✓" : "✗"}</TinyBadge>
                  <TinyBadge tone={activeContrast.report.large.aaa ? "success" : "muted"}>大字 AAA {activeContrast.report.large.aaa ? "✓" : "✗"}</TinyBadge>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="px-0.5 text-[10px] leading-relaxed text-faint">
          当前表达式无法本地解析为颜色；上方输入框可直接编辑并保留原生写法。
        </p>
      )}
    </div>
  );
}

function HexInput({ value, onCommit }: { value: RGBA; onCommit: (next: RGBA) => void }) {
  const [text, setText] = useState(rgbaToHex(value, value.a < 0.999));
  useEffect(() => setText(rgbaToHex(value, value.a < 0.999)), [value.r, value.g, value.b, value.a]);
  const commit = () => {
    const parsed = parseColor(text);
    if (!parsed) {
      setText(rgbaToHex(value, value.a < 0.999));
      return;
    }
    const next = parsed.a < 0.999 || text.trim().length === 8 ? parsed : { ...parsed, a: value.a };
    if (!colorEquals(next, value, 0.004)) onCommit(next);
  };
  return (
    <Input
      value={text}
      spellCheck={false}
      aria-label="HEX 颜色值"
      className="h-5.5 w-[92px] px-1.5 font-mono text-ui-2xs"
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          setText(rgbaToHex(value, value.a < 0.999));
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function PaletteGroup({
  title,
  colors,
  onPick,
}: {
  title: string;
  colors: Array<{ value: string; label: string }>;
  onPick: (value: string) => void;
}) {
  return (
    <div className="v2i-palette-group">
      <span className="v2i-palette-title">{title}</span>
      <div className="v2i-palette-row">
        {colors.map((item) => (
          <button
            key={`${title}-${item.value}`}
            type="button"
            title={item.label}
            aria-label={`使用颜色 ${item.value}（${item.label}）`}
            className="v2i-swatch size-4"
            onClick={() => onPick(item.value)}
          >
            <span className="absolute inset-0" style={{ background: item.value }} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** 颜色面板重置按钮的图标（小工具，供外部复用同一风格）。 */
export { X as ColorCloseIcon };
