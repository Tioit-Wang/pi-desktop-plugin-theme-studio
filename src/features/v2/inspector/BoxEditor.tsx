import { Link, Unlink, X } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui/input";
import { TinyBadge } from "@/features/v2/inspector/atoms";
import {
  emptyBox,
  parseBoxShorthand,
  serializeBoxShorthand,
  type BoxSide,
  type BoxValues,
} from "@/features/v2/inspector/css-values";
import { ScrubInput } from "@/features/v2/inspector/ScrubInput";
import type { NumericSpec } from "@/features/v2/inspector/analysis";
import { usePropertyBinding, type PropertyBinding, type StyleTarget } from "@/features/v2/inspector/usePropertyBinding";
import { cn } from "@/lib/utils";

const SIDES: Array<{ id: BoxSide; label: string; full: string }> = [
  { id: "top", label: "上", full: "top" },
  { id: "right", label: "右", full: "right" },
  { id: "bottom", label: "下", full: "bottom" },
  { id: "left", label: "左", full: "left" },
];

export type BoxEditorProps = {
  property: string;
  value: string;
  computed?: string;
  inherited?: string;
  binding: PropertyBinding;
  spec?: NumericSpec;
  important?: boolean;
  onToggleImportant?: () => void;
  onShowShared?: () => void;
  sharedName?: string;
  disabled?: boolean;
};

/** 四边简写编辑：拖动任一边；联动模式一次改四边，独立模式只改该边。 */
export function BoxEditor({
  property,
  value,
  computed,
  inherited,
  binding,
  spec,
  important,
  onToggleImportant,
  onShowShared,
  sharedName,
  disabled,
}: BoxEditorProps) {
  const parsed = parseBoxShorthand(value);
  const fallbackSource = inherited ?? computed ?? "";
  const fallbackBox = parseBoxShorthand(fallbackSource) ?? (fallbackSource.trim() ? allSides(fallbackSource.trim()) : null);
  const [linked, setLinked] = useState(() => {
    if (!parsed) return true;
    return parsed.top === parsed.right && parsed.right === parsed.bottom && parsed.bottom === parsed.left;
  });
  const [rawMode, setRawMode] = useState(false);
  const [rawDraft, setRawDraft] = useState(value);
  const box = parsed ?? emptyBox();
  const overridden = Boolean(value.trim() && inherited && value.trim() !== inherited.trim());

  const specFor = (): NumericSpec => {
    if (spec) return spec;
    if (property === "margin") return { unit: "px", min: -400, max: 400, step: 1, precision: 1, reset: 0 };
    if (property === "border-radius") return { unit: "px", min: 0, max: 500, step: 1, precision: 1, reset: 0 };
    return { unit: "px", min: 0, max: 400, step: 1, precision: 1, reset: 0 };
  };

  const setSide = (side: BoxSide, next: string, preview: boolean) => {
    if (!next.trim()) {
      // 清空数值时保持其它边；四边都空时删除声明。
      const nextBox = { ...box, [side]: "" };
      const text = serializeBoxShorthand(nextBox);
      if (preview) binding.live(text);
      else binding.commit(text);
      return;
    }
    const nextBox = linked ? allSides(next) : { ...box, [side]: next };
    const text = serializeBoxShorthand(nextBox);
    if (preview) binding.live(text);
    else binding.commit(text);
  };

  const commitRaw = () => {
    const next = rawDraft.trim();
    if (next === value) return;
    binding.commit(next);
  };

  const display = (side: BoxSide) => {
    if (linked) return box.top || box.right || box.bottom || box.left || "";
    return box[side];
  };
  const placeholder = (side: BoxSide) => {
    if (!fallbackBox) return "";
    const token = linked ? fallbackBox.top : fallbackBox[side];
    return token ? `继承 ${token}` : "";
  };

  return (
    <div className="v2i-box-editor" data-property={property}>
      <div className="v2i-row v2i-row-compact">
        <span className={cn("v2i-label", important && "font-semibold text-ink")} title={`${property}${important ? " !important" : ""}`}>
          {property}
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {inherited && !value ? <TinyBadge tone="accent" title={`来自共享样式 ${sharedName ?? ""}`}>共享</TinyBadge> : null}
          {overridden ? (
            <button type="button" className="v2i-badge-btn" onClick={onShowShared} title={`本地覆盖了共享样式 ${sharedName ?? ""}`}>
              <TinyBadge tone="warning">覆盖共享</TinyBadge>
            </button>
          ) : null}
          {computed && !value && !inherited ? (
            <span className="truncate font-mono text-[10px] text-faint" title={`计算值 ${computed}`}>
              {computed}
            </span>
          ) : null}
          <span className="ml-auto flex items-center gap-0.5">
            <button
              type="button"
              className={cn("v2i-icon-btn", linked && "is-on")}
              aria-pressed={linked}
              aria-label={linked ? "取消四边联动" : "四边联动"}
              title={linked ? "四边联动中：改一边会同步四边（点击解除）" : "四边独立（点击联动）"}
              onClick={() => setLinked((current) => !current)}
            >
              {linked ? <Link className="size-2.5" /> : <Unlink className="size-2.5" />}
            </button>
            <button
              type="button"
              className={cn("v2i-icon-btn", rawMode && "is-on")}
              aria-label="编辑原始简写"
              title="直接编辑原始值（如 calc / 斜杠圆角）"
              onClick={() => {
                setRawDraft(value);
                setRawMode((current) => !current);
              }}
            >
              <span className="font-mono text-[9px] leading-none">{"</>"}</span>
            </button>
            {onToggleImportant ? (
              <button
                type="button"
                aria-label={`${property} 切换 !important`}
                aria-pressed={Boolean(important)}
                title={important ? "取消 !important" : "标记为 !important"}
                onClick={onToggleImportant}
                className={cn("v2i-icon-btn font-mono text-[11px]", important && "is-on")}
              >
                !
              </button>
            ) : null}
            {value ? (
              <button
                type="button"
                className="v2i-icon-btn hover:!text-danger"
                aria-label={`清除 ${property}`}
                title="清除这条声明"
                onClick={() => binding.commit("")}
              >
                <X className="size-2.5" />
              </button>
            ) : null}
          </span>
        </div>
      </div>

      {rawMode ? (
        <div className="flex items-center gap-1 px-3 pb-1">
          <Input
            value={rawDraft}
            spellCheck={false}
            aria-label={`${property} 原始值`}
            disabled={disabled}
            className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setRawDraft(event.target.value)}
            onBlur={commitRaw}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                commitRaw();
                event.currentTarget.blur();
              } else if (event.key === "Escape") {
                setRawDraft(value);
                setRawMode(false);
              }
            }}
          />
        </div>
      ) : parsed || !value.trim() ? (
        <div className={cn("v2i-box-grid", linked && "is-linked")}>
          {SIDES.map((side) => (
            <ScrubInput
              key={side.id}
              value={display(side.id)}
              label={side.label}
              ariaLabel={`${property} ${side.full}`}
              spec={specFor()}
              fallbackValue={fallbackBox ? (linked ? fallbackBox.top : fallbackBox[side.id]) : undefined}
              placeholder={placeholder(side.id) || "—"}
              disabled={disabled}
              labelClassName="v2i-box-side-label"
              inputClassName="h-5.5"
              onStart={binding.start}
              onLive={(next) => setSide(side.id, next, true)}
              onCommit={(next) => setSide(side.id, next, false)}
              onCancel={binding.cancel}
            />
          ))}
        </div>
      ) : (
        <p className="px-3 pb-1 text-[10px] leading-relaxed text-faint">
          当前值含斜杠/复杂表达式，未拆分；点右上角 <code className="font-mono">{"</>"}</code> 直接编辑原文。
        </p>
      )}
    </div>
  );
}

function allSides(value: string): BoxValues {
  return { top: value, right: value, bottom: value, left: value };
}

export type BoundBoxEditorProps = Omit<BoxEditorProps, "binding"> & {
  target: StyleTarget;
  statesFor?: (id: string) => string[];
};

export function BoundBoxEditor({ target, statesFor, ...rest }: BoundBoxEditorProps) {
  const binding = usePropertyBinding(target, rest.property, { statesFor });
  return <BoxEditor {...rest} binding={binding} />;
}
