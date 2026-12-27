import { GripVertical } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import type { NumericSpec } from "@/features/v2/inspector/analysis";
import { formatNumeric, parseNumeric } from "@/features/v2/inspector/css-values";
import { cn } from "@/lib/utils";

export type ScrubInputProps = {
  value: string;
  label?: string;
  ariaLabel?: string;
  spec?: NumericSpec;
  fallbackValue?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  /** 指针开始拖动（首次移动时触发），用于抓取拖动前快照。 */
  onStart?: () => void;
  /** 拖动过程中的实时预览值（已按 rAF 合并）。 */
  onLive?: (next: string) => void;
  /** 松手 / 键盘 / 输入框提交（一步撤销）。 */
  onCommit: (next: string) => void;
  /** 拖动取消或卸载时回滚预览。 */
  onCancel?: () => void;
  /** 双击标签复位；不传则用 spec.reset 或聚焦输入框。 */
  onReset?: () => void;
};

function clamp(value: number, min: number | undefined, max: number | undefined): number {
  let next = value;
  if (typeof min === "number" && next < min) next = min;
  if (typeof max === "number" && next > max) next = max;
  return next;
}

/**
 * 可拖动数值控件：按住属性名左右拖动调整（Shift ×10，Alt ×0.1），
 * 也支持直接键入；方向键 / Home / End 调整，双击复位。
 * 值不是简单数值（如 var(--x)、calc(...)）时自动退化为普通文本输入，不破坏原生表达式。
 */
export function ScrubInput({
  value,
  label,
  ariaLabel,
  spec,
  fallbackValue,
  placeholder,
  disabled,
  className,
  labelClassName,
  inputClassName,
  onStart,
  onLive,
  onCommit,
  onCancel,
  onReset,
}: ScrubInputProps) {
  const [draft, setDraft] = useState(value);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const drag = useRef({
    active: false,
    started: false,
    cancelled: false,
    pointerId: -1,
    startX: 0,
    startNumber: 0,
    unit: "",
    latest: value,
  });
  const frame = useRef(0);
  const callbacks = useRef({ onStart, onLive, onCommit, onCancel });
  callbacks.current = { onStart, onLive, onCommit, onCancel };
  const draggingRef = useRef(false);
  draggingRef.current = dragging;

  useEffect(() => {
    if (!draggingRef.current) setDraft(value);
  }, [value]);

  useEffect(() => {
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      if (drag.current.active) {
        drag.current.active = false;
        callbacks.current.onCancel?.();
      }
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, []);

  const ownNumeric = parseNumeric(value);
  const fallbackNumeric = parseNumeric(fallbackValue ?? "");
  const numericBase = ownNumeric ?? (value.trim() ? null : fallbackNumeric);
  const unit = numericBase?.unit || spec?.unit || "";
  const precision = spec?.precision ?? (spec?.step && Number.isInteger(spec.step) ? 0 : 2);
  const step = spec?.step ?? 1;
  const canScrub = !disabled && Boolean(numericBase || (spec && !value.trim()));

  const buildNext = useCallback(
    (number: number) => {
      const clamped = clamp(number, spec?.min, spec?.max);
      return formatNumeric(clamped, unit, precision);
    },
    [precision, spec?.max, spec?.min, unit],
  );

  const commitDirect = useCallback(
    (next: string) => {
      setDraft(next);
      if (next !== value) callbacks.current.onCommit(next);
    },
    [value],
  );

  const stopDrag = useCallback((commit: boolean) => {
    const state = drag.current;
    const wasStarted = state.started;
    const cancelled = state.cancelled;
    const latest = state.latest;
    const pointerId = state.pointerId;
    state.active = false;
    state.started = false;
    state.cancelled = false;
    state.pointerId = -1;
    if (frame.current) {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    }
    draggingRef.current = false;
    setDragging(false);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    if (pointerId >= 0 && handleRef.current?.hasPointerCapture?.(pointerId)) {
      try {
        handleRef.current.releasePointerCapture(pointerId);
      } catch {
        /* 已释放 */
      }
    }
    if (!commit || cancelled) {
      if (wasStarted) callbacks.current.onCancel?.();
      setDraft(value);
      return;
    }
    if (wasStarted) {
      setDraft(latest);
      callbacks.current.onCommit(latest);
    }
  }, [value]);

  useEffect(() => {
    if (!dragging) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        drag.current.cancelled = true;
        stopDrag(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [dragging, stopDrag]);

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;
    if (!canScrub) {
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }
    const base = numericBase ?? { number: spec?.reset ?? 0, unit: spec?.unit ?? unit };
    event.preventDefault();
    drag.current = {
      active: true,
      started: false,
      cancelled: false,
      pointerId: event.pointerId,
      startX: event.clientX,
      startNumber: base.number,
      unit: base.unit || spec?.unit || "",
      latest: value || buildNext(base.number),
    };
    handleRef.current?.setPointerCapture?.(event.pointerId);
    setDragging(true);
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    if (!state.active || state.cancelled) return;
    const dx = event.clientX - state.startX;
    if (!state.started) {
      if (Math.abs(dx) < 2) return;
      state.started = true;
      callbacks.current.onStart?.();
    }
    const multiplier = event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
    const nextNumber = state.startNumber + dx * step * multiplier;
    const next = buildNext(nextNumber);
    state.latest = next;
    if (!frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        const latest = drag.current.latest;
        setDraft(latest);
        if (drag.current.started && !drag.current.cancelled) callbacks.current.onLive?.(latest);
      });
    }
  };

  const onPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag.current.active) return;
    event.preventDefault();
    const wasStarted = drag.current.started;
    stopDrag(true);
    if (!wasStarted) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  };

  const onPointerCancel = () => {
    if (drag.current.active) stopDrag(false);
  };

  const reset = () => {
    if (disabled) return;
    if (onReset) {
      onReset();
      return;
    }
    const base = parseNumeric(value) ?? parseNumeric(fallbackValue ?? "");
    if (spec && spec.reset !== undefined) {
      commitDirect(formatNumeric(spec.reset, base?.unit || spec.unit, precision));
      return;
    }
    inputRef.current?.focus();
    inputRef.current?.select();
  };

  const onHandleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }
    const base = numericBase ?? (spec && !value.trim() ? { number: spec.reset ?? 0, unit: spec.unit } : null);
    if (!base) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        inputRef.current?.focus();
      }
      return;
    }
    const multiplier = event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      commitDirect(buildNext(base.number + step * multiplier));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      commitDirect(buildNext(base.number - step * multiplier));
    } else if (event.key === "Home" && spec?.min !== undefined) {
      event.preventDefault();
      commitDirect(buildNext(spec.min));
    } else if (event.key === "End" && spec?.max !== undefined) {
      event.preventDefault();
      commitDirect(buildNext(spec.max));
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      commitDirect("");
    }
  };

  const dragTitle = canScrub
    ? "左右拖动调整（Shift ×10，Alt ×0.1，双击复位）· 方向键微调"
    : "当前值不是简单数值，直接输入或用源码编辑";

  return (
    <div className={cn("v2i-scrub", className)}>
      <button
        ref={handleRef}
        type="button"
        role="slider"
        aria-label={ariaLabel ? `${ariaLabel} 拖动调整` : undefined}
        aria-valuemin={spec?.min}
        aria-valuemax={spec?.max}
        aria-valuenow={numericBase?.number}
        aria-valuetext={value || placeholder || "未设置"}
        aria-disabled={disabled || undefined}
        disabled={disabled}
        title={dragTitle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onDoubleClick={reset}
        onKeyDown={onHandleKeyDown}
        className={cn(
          "v2i-scrub-label",
          label ? "v2i-label" : "v2i-grip",
          canScrub ? "cursor-ew-resize touch-none" : "cursor-text",
          dragging && "is-dragging",
          labelClassName,
        )}
      >
        {label ?? <GripVertical className="size-3" aria-hidden />}
      </button>
      <Input
        ref={inputRef}
        value={draft}
        spellCheck={false}
        inputMode={spec ? "decimal" : undefined}
        placeholder={placeholder ?? (numericBase ? value : "未设置")}
        aria-label={ariaLabel ?? label ?? "数值"}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          const next = draft.trim();
          if (next !== value) onCommit(next);
          else setDraft(value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            const next = draft.trim();
            if (next !== value) onCommit(next);
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setDraft(value);
            event.currentTarget.blur();
          }
        }}
        className={cn(
          "h-6 min-w-0 border-transparent bg-transparent px-1.5 font-mono text-ui-2xs hover:bg-tile-hover focus-visible:bg-tile",
          !value && "text-muted",
          !onLive && "select-text",
          inputClassName,
        )}
      />
    </div>
  );
}
