import { ChevronRight, FileCode2, Play, Plus } from "lucide-react";
import { useId, useMemo, useState } from "react";

import { TinyBadge } from "@/features/v2/inspector/atoms";
import {
  addKeyframesBlock,
  applyReducedMotion,
  MOTION_FILE,
  ruleHasReducedMotion,
} from "@/features/v2/inspector/actions";
import {
  ANIMATION_DEFAULTS,
  EASING_PRESETS,
  findKeyframes,
  formatCubicBezier,
  hasReducedMotion,
  parseAnimationShorthand,
  parseCubicBezier,
  parseTransitionShorthand,
  sampleBezier,
  serializeAnimationShorthand,
  serializeTransitionShorthand,
  type AnimationSpec,
  type TransitionSpec,
} from "@/features/v2/inspector/css-values";
import { DraftInput } from "@/features/v2/inspector/DraftInput";
import { ScrubInput } from "@/features/v2/inspector/ScrubInput";
import type { ThemeV2 } from "@/lib/v2-types";
import { useStudio } from "@/store/studio-store";

const PRESET_BEZIERS: Record<string, [number, number, number, number]> = {
  ease: [0.25, 0.1, 0.25, 1],
  linear: [0, 0, 1, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
};

function easingPoints(value: string): Array<{ x: number; y: number }> | null {
  const trimmed = value.trim().toLowerCase();
  if (PRESET_BEZIERS[trimmed]) {
    const [x1, y1, x2, y2] = PRESET_BEZIERS[trimmed];
    return sampleBezier(x1, y1, x2, y2, 20);
  }
  const cubic = parseCubicBezier(value);
  if (cubic) {
    const [x1, y1, x2, y2] = cubic;
    return sampleBezier(
      Math.min(1, Math.max(0, x1)),
      y1,
      Math.min(1, Math.max(0, x2)),
      y2,
      20,
    );
  }
  const steps = /^steps\(\s*(\d+)\s*(?:,\s*(jump-start|jump-end|start|end|jump-none|jump-both))?\s*\)$/i.exec(trimmed);
  if (steps) {
    const count = Math.max(1, Number.parseInt(steps[1], 10));
    const points: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
    for (let i = 0; i < count; i += 1) {
      points.push({ x: i / count, y: (i + 1) / count });
      if (i < count - 1) points.push({ x: (i + 1) / count, y: (i + 1) / count });
    }
    points.push({ x: 1, y: 1 });
    return points;
  }
  return null;
}

/** 缓动曲线预览（SVG，无动画依赖）。 */
export function EasingCurve({ value, className }: { value: string; className?: string }) {
  const points = easingPoints(value);
  if (!points) return null;
  const polyline = points
    .map((point) => `${(Math.min(1, Math.max(0, point.x)) * 100).toFixed(1)},${(100 - point.y * 100).toFixed(1)}`)
    .join(" ");
  return (
    <svg
      viewBox="0 0 100 100"
      className={className ?? "v2i-curve"}
      role="img"
      aria-label={`缓动曲线 ${value}`}
    >
      <line x1="0" y1="100" x2="100" y2="0" className="v2i-curve-ref" />
      <polyline points={polyline} className="v2i-curve-line" fill="none" />
    </svg>
  );
}

/** 缓动编辑：预设 + cubic-bezier 四个参数 + 曲线预览。 */
export function EasingField({
  value,
  onChange,
  disabled,
  ariaLabel = "缓动曲线",
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const preset = EASING_PRESETS.some((item) => item.value === value);
  const cubic = parseCubicBezier(value);
  const selectValue = preset ? value : cubic ? "__cubic__" : value.trim() ? "__raw__" : "__none__";
  const listId = useId();
  return (
    <div className="v2i-easing">
      <div className="flex items-center gap-1.5">
        <select
          aria-label={ariaLabel}
          className="v2i-mini-select min-w-0 flex-1"
          value={selectValue}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "__cubic__") {
              onChange(formatCubicBezier(cubic ?? [0.22, 1, 0.36, 1]));
            } else if (next === "__raw__") {
              if (!value.trim()) onChange(formatCubicBezier([0.22, 1, 0.36, 1]));
            } else if (next !== "__none__") {
              onChange(next);
            }
          }}
        >
          <option value="__none__" disabled>
            未设置（默认 ease）
          </option>
          {EASING_PRESETS.map((item) => (
            <option key={item.id} value={item.value}>
              {item.label}
            </option>
          ))}
          <option value="__cubic__">自定义 cubic-bezier…</option>
          {selectValue === "__raw__" ? <option value="__raw__">原始表达式</option> : null}
        </select>
        <EasingCurve value={value} className="v2i-curve v2i-curve-sm" />
      </div>
      {cubic ? (
        <div className="v2i-bezier-row">
          {(["x1", "y1", "x2", "y2"] as const).map((label, index) => (
            <label key={label} className="flex items-center gap-0.5 text-[9px] text-faint">
              {label}
              <DraftInput
                value={String(cubic[index])}
                ariaLabel={`${ariaLabel} ${label}`}
                mono
                disabled={disabled}
                className="h-5 w-11 px-1 text-center text-ui-2xs"
                onCommit={(next) => {
                  const parsed = Number.parseFloat(next);
                  if (!Number.isFinite(parsed)) return;
                  const nextValues = [...cubic] as [number, number, number, number];
                  nextValues[index] = index === 0 || index === 2 ? Math.min(1, Math.max(0, parsed)) : parsed;
                  onChange(formatCubicBezier(nextValues));
                }}
              />
            </label>
          ))}
        </div>
      ) : null}
      {selectValue === "__raw__" ? (
        <DraftInput
          value={value}
          ariaLabel={ariaLabel}
          listId={listId}
          mono
          disabled={disabled}
          className="h-6 text-ui-2xs"
          onCommit={(next) => onChange(next)}
        />
      ) : null}
      {selectValue === "__raw__" ? (
        <datalist id={listId}>
          {EASING_PRESETS.map((item) => (
            <option key={item.id} value={item.value} />
          ))}
        </datalist>
      ) : null}
    </div>
  );
}

export type MotionEditorProps = {
  property: "animation" | "transition";
  value: string;
  theme: ThemeV2;
  variables?: Record<string, string>;
  onChange: (next: string) => void;
  onPreviewStart?: () => void;
  onPreview?: (next: string) => void;
  onPreviewCancel?: () => void;
  motionContext?: { id: string; states: string[]; kind?: string };
  disabled?: boolean;
};

/** 动画 / 过渡编辑：时长、延迟、缓动、方向、填充；动画另有名称、关键帧与减少动态效果。 */
export function MotionEditor({
  property,
  value,
  theme,
  onChange,
  onPreviewStart,
  onPreview,
  onPreviewCancel,
  motionContext,
  disabled,
}: MotionEditorProps) {
  const animationSpec = property === "animation" ? parseAnimationShorthand(value) : null;
  const transitionSpec = property === "transition" ? parseTransitionShorthand(value) : null;
  const parsed = animationSpec ?? transitionSpec;
  const invalid = Boolean(value.trim()) && !parsed;
  const keyframes = useMemo(() => findKeyframes(theme.files ?? {}), [theme.files]);
  const reducedGlobal = useMemo(() => Object.values(theme.files ?? {}).some((text) => typeof text === "string" && hasReducedMotion(text)), [theme.files]);
  const [newKeyframe, setNewKeyframe] = useState("");
  const keyframeListId = useId();
  const reducedEnabled = motionContext ? ruleHasReducedMotion(theme, motionContext.id, motionContext.states, motionContext.kind) : false;

  const editAnimation = (patch: Partial<AnimationSpec>, preview = false) => {
    const current: AnimationSpec = { ...ANIMATION_DEFAULTS, ...(animationSpec ?? {}) };
    const next = { ...current, ...patch };
    if (!next.name && (next.duration || next.timing || next.delay || next.iteration || next.fill || next.play)) {
      next.name = keyframes[0]?.name ?? "fade";
    }
    const text = serializeAnimationShorthand(next);
    if (preview) onPreview?.(text);
    else onChange(text);
  };
  const editTransition = (patch: Partial<TransitionSpec>, preview = false) => {
    const current: TransitionSpec = transitionSpec ?? { property: "all", duration: "", timing: "", delay: "" };
    const next = { ...current, ...patch };
    const text = serializeTransitionShorthand(next);
    if (preview) onPreview?.(text);
    else onChange(text);
  };

  if (invalid) {
    return (
      <div className="v2i-motion-editor">
        <p className="text-[10px] leading-relaxed text-faint">
          当前 {property} 是多层或复杂简写，已保留原文；可直接在上方输入框或源码里编辑。清空后可用下方结构化控件重新组合。
        </p>
        <MotionExtras theme={theme} motionContext={motionContext} keyframes={keyframes} reducedGlobal={reducedGlobal} reducedEnabled={reducedEnabled} showKeyframes={property === "animation"} />
      </div>
    );
  }

  return (
    <div className="v2i-motion-editor">
      {property === "animation" ? (
        <div className="v2i-motion-grid">
          <label className="v2i-field">
            <span>名称</span>
            <DraftInput
              value={animationSpec?.name ?? ""}
              ariaLabel="动画名称"
              placeholder="fade"
              listId={keyframeListId}
              disabled={disabled}
              className="h-6 text-ui-2xs"
              onCommit={(next) => editAnimation({ name: next })}
            />
          </label>
          <label className="v2i-field">
            <span>时长</span>
            <ScrubInput
              value={animationSpec?.duration ?? ""}
              ariaLabel="动画时长"
              spec={{ unit: "ms", min: 0, max: 10000, step: 10, precision: 0 }}
              placeholder="0ms"
              disabled={disabled}
              labelClassName="v2i-box-side-label"
              inputClassName="h-6"
              onStart={onPreviewStart}
              onLive={(next) => editAnimation({ duration: next }, true)}
              onCommit={(next) => editAnimation({ duration: next })}
              onCancel={onPreviewCancel}
            />
          </label>
          <label className="v2i-field">
            <span>延迟</span>
            <ScrubInput
              value={animationSpec?.delay ?? ""}
              ariaLabel="动画延迟"
              spec={{ unit: "ms", min: 0, max: 10000, step: 10, precision: 0 }}
              placeholder="0ms"
              disabled={disabled}
              labelClassName="v2i-box-side-label"
              inputClassName="h-6"
              onStart={onPreviewStart}
              onLive={(next) => editAnimation({ delay: next }, true)}
              onCommit={(next) => editAnimation({ delay: next })}
              onCancel={onPreviewCancel}
            />
          </label>
          <label className="v2i-field">
            <span>次数</span>
            <DraftInput
              value={animationSpec?.iteration ?? ""}
              ariaLabel="动画次数"
              placeholder="1 / infinite"
              disabled={disabled}
              className="h-6 text-ui-2xs"
              onCommit={(next) => editAnimation({ iteration: next })}
            />
          </label>
          <label className="v2i-field">
            <span>方向</span>
            <select
              className="v2i-mini-select h-6"
              aria-label="动画方向"
              value={animationSpec?.direction ?? ""}
              disabled={disabled}
              onChange={(event) => editAnimation({ direction: event.target.value })}
            >
              <option value="">默认（normal）</option>
              <option value="normal">normal</option>
              <option value="reverse">reverse</option>
              <option value="alternate">alternate</option>
              <option value="alternate-reverse">alternate-reverse</option>
            </select>
          </label>
          <label className="v2i-field">
            <span>填充</span>
            <select
              className="v2i-mini-select h-6"
              aria-label="动画填充模式"
              value={animationSpec?.fill ?? ""}
              disabled={disabled}
              onChange={(event) => editAnimation({ fill: event.target.value })}
            >
              <option value="">默认（none）</option>
              <option value="none">none</option>
              <option value="forwards">forwards</option>
              <option value="backwards">backwards</option>
              <option value="both">both</option>
            </select>
          </label>
          <label className="v2i-field">
            <span>播放状态</span>
            <select
              className="v2i-mini-select h-6"
              aria-label="动画播放状态"
              value={animationSpec?.play ?? ""}
              disabled={disabled}
              onChange={(event) => editAnimation({ play: event.target.value })}
            >
              <option value="">默认（running）</option>
              <option value="running">running</option>
              <option value="paused">paused</option>
            </select>
          </label>
          <div className="v2i-field v2i-field-wide">
            <span>缓动 timing-function</span>
            <EasingField value={animationSpec?.timing ?? ""} ariaLabel="动画缓动" disabled={disabled} onChange={(next) => editAnimation({ timing: next })} />
          </div>
          <datalist id={keyframeListId}>
            {keyframes.map((item) => (
              <option key={`${item.file}:${item.name}`} value={item.name} />
            ))}
          </datalist>
        </div>
      ) : (
        <div className="v2i-motion-grid">
          <label className="v2i-field">
            <span>过渡属性</span>
            <DraftInput
              value={transitionSpec?.property ?? "all"}
              ariaLabel="过渡属性"
              placeholder="all"
              disabled={disabled}
              className="h-6 text-ui-2xs"
              onCommit={(next) => editTransition({ property: next || "all" })}
            />
          </label>
          <label className="v2i-field">
            <span>时长</span>
            <ScrubInput
              value={transitionSpec?.duration ?? ""}
              ariaLabel="过渡时长"
              spec={{ unit: "ms", min: 0, max: 10000, step: 10, precision: 0 }}
              placeholder="0ms"
              disabled={disabled}
              labelClassName="v2i-box-side-label"
              inputClassName="h-6"
              onStart={onPreviewStart}
              onLive={(next) => editTransition({ duration: next }, true)}
              onCommit={(next) => editTransition({ duration: next })}
              onCancel={onPreviewCancel}
            />
          </label>
          <label className="v2i-field">
            <span>延迟</span>
            <ScrubInput
              value={transitionSpec?.delay ?? ""}
              ariaLabel="过渡延迟"
              spec={{ unit: "ms", min: 0, max: 10000, step: 10, precision: 0 }}
              placeholder="0ms"
              disabled={disabled}
              labelClassName="v2i-box-side-label"
              inputClassName="h-6"
              onStart={onPreviewStart}
              onLive={(next) => editTransition({ delay: next }, true)}
              onCommit={(next) => editTransition({ delay: next })}
              onCancel={onPreviewCancel}
            />
          </label>
          <div className="v2i-field v2i-field-wide">
            <span>缓动 timing-function</span>
            <EasingField value={transitionSpec?.timing ?? ""} ariaLabel="过渡缓动" disabled={disabled} onChange={(next) => editTransition({ timing: next })} />
          </div>
        </div>
      )}

      {value.trim() === "" ? (
        <p className="text-[10px] leading-relaxed text-faint">
          修改任意字段会生成 {property} 简写；不确定时可从上方「{property === "animation" ? "关键帧" : "常见属性"}」快速开始。
        </p>
      ) : null}

      <MotionExtras
        theme={theme}
        motionContext={motionContext}
        keyframes={keyframes}
        reducedGlobal={reducedGlobal}
        reducedEnabled={reducedEnabled}
        showKeyframes={property === "animation"}
        disabled={disabled}
        newKeyframe={newKeyframe}
        onNewKeyframe={setNewKeyframe}
        onUseKeyframe={
          property === "animation"
            ? (name) =>
                editAnimation({
                  name,
                  duration: animationSpec?.duration || "240ms",
                  timing: animationSpec?.timing || "cubic-bezier(0.22, 1, 0.36, 1)",
                  fill: animationSpec?.fill || "both",
                })
            : undefined
        }
      />
    </div>
  );
}

function MotionExtras({
  theme,
  motionContext,
  keyframes,
  reducedGlobal,
  reducedEnabled,
  showKeyframes,
  disabled,
  newKeyframe = "",
  onNewKeyframe,
  onUseKeyframe,
}: {
  theme: ThemeV2;
  motionContext?: { id: string; states: string[]; kind?: string };
  keyframes: Array<{ name: string; file: string; line: number }>;
  reducedGlobal: boolean;
  reducedEnabled: boolean;
  showKeyframes: boolean;
  disabled?: boolean;
  newKeyframe?: string;
  onNewKeyframe?: (value: string) => void;
  onUseKeyframe?: (name: string) => void;
}) {
  const [expandedKeyframes, setExpandedKeyframes] = useState(false);
  const jump = (file: string, line: number) => useStudio.getState().requestEditorJump(file, line);
  return (
    <div className="v2i-motion-extras">
      {showKeyframes ? (
        <div className="v2i-subsection">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="v2i-subhead-btn"
              aria-expanded={expandedKeyframes}
              onClick={() => setExpandedKeyframes((v) => !v)}
            >
              <ChevronRight className={`size-3 transition-transform duration-150 ${expandedKeyframes ? "rotate-90" : ""}`} />
              关键帧
              <TinyBadge tone={keyframes.length ? "accent" : "muted"}>{keyframes.length}</TinyBadge>
            </button>
          </div>
          {expandedKeyframes ? (
            <div className="flex flex-col gap-1">
              {keyframes.length === 0 ? (
                <span className="text-[10px] text-faint">还没有 @keyframes；可在下方创建（写入 {MOTION_FILE}）或到「代码」标签手写。</span>
              ) : (
                keyframes.map((item) => (
                  <div key={`${item.file}:${item.line}:${item.name}`} className="flex items-center gap-1.5 rounded-3xs bg-tile px-1.5 py-0.5">
                    <code className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-ink-2">@keyframes {item.name}</code>
                    {onUseKeyframe ? (
                      <button type="button" className="v2i-link" onClick={() => onUseKeyframe(item.name)} title={`把动画名称设为 ${item.name}`}>
                        <Play className="inline size-2.5" /> 使用
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="v2i-link"
                      onClick={() => jump(item.file, item.line)}
                      title={`在源码中定位 ${item.file}:${item.line}`}
                    >
                      <FileCode2 className="inline size-2.5" /> {item.file}:{item.line}
                    </button>
                  </div>
                ))
              )}
              {onNewKeyframe ? (
                <div className="flex items-center gap-1 pt-0.5">
                  <DraftInput
                    value={newKeyframe}
                    ariaLabel="新建关键帧名称"
                    placeholder="fade-in"
                    disabled={disabled}
                    className="h-6 min-w-0 flex-1 text-ui-2xs"
                    onCommit={(next) => onNewKeyframe(next)}
                  />
                  <button
                    type="button"
                    className="v2i-pill-btn"
                    disabled={disabled || !newKeyframe.trim()}
                    title={`在 ${MOTION_FILE} 中新建带标记的 @keyframes`}
                    onClick={() => {
                      if (addKeyframesBlock(newKeyframe)) onNewKeyframe("");
                    }}
                  >
                    <Plus className="size-2.5" /> 创建 @keyframes
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {motionContext ? (
        <div className="v2i-subsection">
          <label className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-ink-2">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={reducedEnabled}
              disabled={disabled}
              onChange={(event) => applyReducedMotion(motionContext.id, motionContext.states, motionContext.kind, event.target.checked)}
            />
            <span>
              为当前目标添加 <code className="font-mono">prefers-reduced-motion: reduce</code> 覆盖
              <span className="block text-[10px] text-faint">
                只写入/移除 {MOTION_FILE} 中带标记的区块，不改其它源码；关闭动效时保留 0.001ms 过渡。
                {reducedGlobal && !reducedEnabled ? " 主题里其它文件已有减少动态效果规则。" : ""}
              </span>
            </span>
          </label>
          {Object.keys(theme.files ?? {}).includes(MOTION_FILE) ? (
            <button type="button" className="v2i-link" onClick={() => jump(MOTION_FILE, 1)}>
              <FileCode2 className="inline size-2.5" /> 打开 {MOTION_FILE}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
