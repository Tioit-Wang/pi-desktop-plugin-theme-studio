import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { TinyBadge } from "@/features/v2/inspector/atoms";
import { ColorPanel, ColorSwatch } from "@/features/v2/inspector/ColorEditor";
import type { ColorCandidateRaw } from "@/features/v2/inspector/analysis";
import {
  parseShadowList,
  serializeShadowLayers,
  shadowWithNumber,
  type ShadowLayer,
} from "@/features/v2/inspector/css-values";
import { DraftInput } from "@/features/v2/inspector/DraftInput";
import { ScrubInput } from "@/features/v2/inspector/ScrubInput";

export type ShadowEditorProps = {
  value: string;
  computed?: string;
  variables?: Record<string, string>;
  candidates?: ColorCandidateRaw[];
  onChange: (next: string) => void;
  onPreviewStart?: () => void;
  onPreview?: (next: string) => void;
  onPreviewCancel?: () => void;
  onJumpVariable?: (key: string) => void;
  disabled?: boolean;
};

const LENGTH_SPEC = { unit: "px", min: -400, max: 400, step: 1, precision: 1, reset: 0 };
const BLUR_SPEC = { unit: "px", min: 0, max: 400, step: 1, precision: 1, reset: 0 };

const NEW_SHADOW = "0 2px 8px rgba(0, 0, 0, 0.3)";

/** box-shadow / text-shadow 参数编辑：位移、模糊、扩散、内阴影与颜色均可拖动调整。 */
export function ShadowEditor({
  value,
  computed,
  variables,
  candidates = [],
  onChange,
  onPreviewStart,
  onPreview,
  onPreviewCancel,
  onJumpVariable,
  disabled,
}: ShadowEditorProps) {
  const [openColor, setOpenColor] = useState<number | null>(null);
  const parsed = parseShadowList(value);
  const layers: ShadowLayer[] = parsed ?? [];
  const invalid = Boolean(value.trim()) && !parsed;

  const emit = (next: ShadowLayer[], preview = false) => {
    const text = serializeShadowLayers(next);
    if (preview) onPreview?.(text);
    else onChange(text);
  };

  const patch = (index: number, next: ShadowLayer, preview = false) => {
    emit(
      layers.map((item, i) => (i === index ? next : item)),
      preview,
    );
  };

  if (invalid) {
    return (
      <div className="flex flex-col gap-1 px-1">
        <p className="text-[10px] leading-relaxed text-faint">
          当前阴影写法较复杂，无法拆成参数（如多层混合 var）；可直接在原值输入框里编辑，或切换到上方原文模式。
        </p>
        {computed ? <span className="font-mono text-[10px] text-faint">计算值 {computed}</span> : null}
      </div>
    );
  }

  return (
    <div className="v2i-effects-editor">
      <div className="v2i-subhead">
        <span className="text-ui-2xs font-medium text-ink-2">阴影参数</span>
        <TinyBadge tone={layers.length ? "accent" : "muted"}>{layers.length} 层</TinyBadge>
        <button
          type="button"
          className="v2i-pill-btn ml-auto"
          disabled={disabled}
          onClick={() => emit([...layers, ...(parseShadowList(NEW_SHADOW) ?? [])])}
        >
          <Plus className="size-2.5" /> 添加阴影
        </button>
      </div>
      {layers.length === 0 ? <p className="px-0.5 text-[10px] text-faint">没有阴影；添加后在画布实时预览。</p> : null}
      {layers.map((shadow, index) => (
        <div key={index} className="v2i-shadow-layer">
          <div className="flex items-center gap-1.5">
            <ColorSwatch
              value={shadow.color}
              variables={variables}
              ariaLabel={`阴影 ${index + 1} 颜色`}
              active={openColor === index}
              disabled={disabled}
              onClick={() => setOpenColor((current) => (current === index ? null : index))}
            />
            <DraftInput
              value={shadow.color}
              ariaLabel={`阴影 ${index + 1} 颜色值`}
              disabled={disabled}
              className="h-5.5 min-w-0 flex-1 text-ui-2xs"
              onCommit={(next) => {
                if (next) patch(index, { ...shadow, color: next, raw: undefined });
              }}
            />
            <label className="flex flex-none items-center gap-1 text-[10px] text-faint">
              <input
                type="checkbox"
                checked={shadow.inset}
                disabled={disabled}
                onChange={(event) => patch(index, { ...shadow, inset: event.target.checked, raw: undefined })}
              />
              内阴影
            </label>
            <button
              type="button"
              className="v2i-icon-btn hover:!text-danger"
              aria-label={`删除阴影 ${index + 1}`}
              title="删除这层阴影"
              disabled={disabled}
              onClick={() => emit(layers.filter((_, i) => i !== index))}
            >
              <Trash2 className="size-2.5" />
            </button>
          </div>
          <div className="v2i-shadow-grid">
            {(
              [
                ["x", "X", LENGTH_SPEC],
                ["y", "Y", LENGTH_SPEC],
                ["blur", "模糊", BLUR_SPEC],
                ["spread", "扩散", LENGTH_SPEC],
              ] as const
            ).map(([field, label, spec]) => {
              const fieldValue = shadow[field] ?? "";
              const fallback = field === "x" || field === "y" ? "0px" : field === "blur" ? "0px" : "";
              return (
                <ScrubInput
                  key={field}
                  value={fieldValue}
                  label={label}
                  ariaLabel={`阴影 ${index + 1} ${label}`}
                  spec={spec}
                  fallbackValue={fallback}
                  placeholder={fallback || "0"}
                  disabled={disabled}
                  labelClassName="v2i-box-side-label"
                  inputClassName="h-5.5"
                  onStart={onPreviewStart}
                  onLive={(next) => patch(index, shadowWithNumber(shadow, field, next), true)}
                  onCommit={(next) => patch(index, shadowWithNumber(shadow, field, next))}
                  onCancel={onPreviewCancel}
                />
              );
            })}
          </div>
          {openColor === index ? (
            <ColorPanel
              value={shadow.color}
              variables={variables}
              candidates={candidates}
              compact
              title={`阴影 ${index + 1} 颜色`}
              onChange={(next) => patch(index, { ...shadow, color: next, raw: undefined })}
              onClose={() => setOpenColor(null)}
              onJumpVariable={onJumpVariable}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}
