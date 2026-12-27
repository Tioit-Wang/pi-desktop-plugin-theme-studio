import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { EmptyHint, TinyBadge } from "@/features/v2/inspector/atoms";
import { stateLabel } from "@/lib/v2-types";
import { cn } from "@/lib/utils";

export { PropertyRow } from "@/features/v2/inspector/PropertyRow";
export type { PropertyRowProps } from "@/features/v2/inspector/PropertyRow";
export { EmptyHint, TinyBadge };

/** 折叠分组：属性面板里每一组控件的标题。 */
export function InspectorSection({
  title,
  count,
  defaultOpen = true,
  hint,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-line last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        title={hint}
        onClick={() => setOpen((value) => !value)}
        className="group flex h-8 w-full items-center gap-1.5 px-3 text-left text-ui-xs font-semibold text-ink-2 transition-colors hover:bg-tile hover:text-ink"
      >
        <ChevronRight
          className={cn("size-3 shrink-0 text-faint transition-transform duration-150", open && "rotate-90")}
        />
        <span className="min-w-0 truncate">{title}</span>
        {typeof count === "number" && count > 0 ? (
          <span className="ml-auto rounded-full bg-tile px-1.5 text-ui-2xs font-normal text-faint tabular-nums">
            {count}
          </span>
        ) : null}
      </button>
      {open ? <div className="pb-1.5">{children}</div> : null}
    </section>
  );
}

/** 状态组合选择：默认（空）+ 引擎 catalog 支持的每个状态；可多选形成组合状态。 */
export function StateChips({
  states,
  selected,
  onToggle,
  onClear,
  disabled,
}: {
  states: string[];
  selected: string[];
  onToggle: (state: string) => void;
  onClear: () => void;
  disabled?: boolean;
}) {
  const base = selected.length === 0;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        aria-pressed={base}
        disabled={disabled}
        onClick={onClear}
        className={cn(
          "h-5.5 rounded-full border px-2 text-ui-2xs transition-colors",
          base
            ? "border-transparent bg-accent text-accent-ink"
            : "border-line text-muted hover:border-line-strong hover:text-ink",
        )}
      >
        默认
      </button>
      {states.map((state) => {
        const active = selected.includes(state);
        return (
          <button
            key={state}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            title={active ? `取消 ${state}` : `叠加状态 ${state}`}
            onClick={() => onToggle(state)}
            className={cn(
              "h-5.5 rounded-full border px-2 text-ui-2xs transition-colors",
              active
                ? "border-transparent bg-accent text-accent-ink"
                : "border-line text-muted hover:border-line-strong hover:text-ink",
            )}
          >
            {stateLabel(state)}
          </button>
        );
      })}
    </div>
  );
}

/** 侧栏拖拽调宽把手：支持指针拖拽、双击复位、键盘左右键。 */
export function Resizer({
  side,
  width,
  min,
  max,
  onWidth,
  onReset,
}: {
  side: "left" | "right";
  width: number;
  min: number;
  max: number;
  onWidth: (width: number) => void;
  onReset: () => void;
}) {
  const dragging = useRef(false);
  const start = useRef({ x: 0, width });
  const latest = useRef({ onWidth, width });
  latest.current = { onWidth, width };

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragging.current = true;
    start.current = { x: event.clientX, width: latest.current.width };
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, []);
  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging.current) return;
      const delta = event.clientX - start.current.x;
      latest.current.onWidth(start.current.width + (side === "left" ? delta : -delta));
    },
    [side],
  );
  const stop = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* 已释放 */
    }
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  };
  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, []);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={side === "left" ? "调整左栏宽度" : "调整右栏宽度"}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      tabIndex={0}
      title="拖动调整宽度 · 双击复位"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          onWidth(width + (side === "left" ? -16 : 16));
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          onWidth(width + (side === "left" ? 16 : -16));
        } else if (event.key === "Home") {
          event.preventDefault();
          onWidth(min);
        } else if (event.key === "End") {
          event.preventDefault();
          onWidth(max);
        }
      }}
      className="v2-resizer group relative z-30 w-1.5 flex-none cursor-col-resize touch-none"
    >
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-colors duration-150 group-hover:bg-accent/60 group-focus-visible:bg-accent group-active:bg-accent" />
    </div>
  );
}
