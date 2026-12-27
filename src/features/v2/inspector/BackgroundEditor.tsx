import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Eye, EyeOff, Image as ImageIcon, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { TinyBadge } from "@/features/v2/inspector/atoms";
import { ColorPanel, ColorSwatch } from "@/features/v2/inspector/ColorEditor";
import type { ColorCandidateRaw } from "@/features/v2/inspector/analysis";
import {
  makeGradientLayer,
  makeUrlLayer,
  moveBackgroundLayer,
  parseBackgroundLayer,
  parseBackgroundLayers,
  parseNumeric,
  removeBackgroundLayer,
  serializeBackgroundLayer,
  serializeBackgroundLayers,
  setBackgroundLayer,
  toggleBackgroundLayerVisibility,
  updateGradientLayer,
  type BackgroundLayer,
  type GradientKind,
} from "@/features/v2/inspector/css-values";
import { ScrubInput } from "@/features/v2/inspector/ScrubInput";
import { useStudio } from "@/store/studio-store";
import { cn } from "@/lib/utils";

export type BackgroundEditorProps = {
  value: string;
  variables?: Record<string, string>;
  candidates?: ColorCandidateRaw[];
  onChange: (next: string) => void;
  onPreviewStart?: () => void;
  onPreview?: (next: string) => void;
  onPreviewCancel?: () => void;
  onJumpVariable?: (key: string) => void;
  disabled?: boolean;
};

const KIND_LABEL: Record<string, string> = {
  linear: "线性渐变",
  radial: "径向渐变",
  conic: "锥形渐变",
  url: "图片",
  none: "已隐藏",
  raw: "原生表达式",
};

const HEAD_SUGGESTIONS: Record<GradientKind, string[]> = {
  linear: ["180deg", "135deg", "90deg", "0deg", "to bottom", "to right", "to bottom right", "to top"],
  radial: ["circle at center", "ellipse at center", "circle at top", "ellipse at top left", "closest-side", "farthest-corner"],
  conic: ["from 0deg at center", "from 90deg at center", "from 180deg at center", "from 0deg at top", "at center"],
};

function layerLabel(layer: BackgroundLayer): string {
  if (layer.type === "gradient") return KIND_LABEL[layer.kind] ?? "渐变";
  return KIND_LABEL[layer.type] ?? "图层";
}

/** 多层背景编辑器：排序 / 显示隐藏 / 图片 / 线性·径向·锥形渐变 / 色标；解析不了的层保留原文。 */
export function BackgroundEditor({
  value,
  variables,
  candidates = [],
  onChange,
  onPreviewStart,
  onPreview,
  onPreviewCancel,
  onJumpVariable,
  disabled,
}: BackgroundEditorProps) {
  const [layers, setLayers] = useState<BackgroundLayer[]>(() => parseBackgroundLayers(value));
  const lastSerialized = useRef(value);
  const scrubSnapshot = useRef<BackgroundLayer[] | null>(null);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const assets = useStudio((state) => state.assets);
  const assetsLoading = useStudio((state) => state.assetsLoading);
  const assetsError = useStudio((state) => state.assetsError);

  useEffect(() => {
    if (value === lastSerialized.current) return;
    lastSerialized.current = value;
    setLayers(parseBackgroundLayers(value));
  }, [value]);

  const emitPreview = (next: BackgroundLayer[]) => {
    const serialized = serializeBackgroundLayers(next);
    setLayers(next);
    lastSerialized.current = serialized;
    onPreview?.(serialized);
  };

  const emitCommit = (next: BackgroundLayer[]) => {
    scrubSnapshot.current = null;
    const serialized = serializeBackgroundLayers(next);
    setLayers(next);
    lastSerialized.current = serialized;
    onChange(serialized);
  };

  const beginScrub = () => {
    scrubSnapshot.current = layers;
    onPreviewStart?.();
  };
  const previewReplace = (index: number, layer: BackgroundLayer) => {
    emitPreview(setBackgroundLayer(layers, index, layer));
  };
  const cancelScrub = () => {
    const snapshot = scrubSnapshot.current;
    scrubSnapshot.current = null;
    if (snapshot) {
      setLayers(snapshot);
      lastSerialized.current = serializeBackgroundLayers(snapshot);
    }
    onPreviewCancel?.();
  };

  const addLayer = (layer: BackgroundLayer) => {
    const next = [layer, ...layers];
    emitCommit(next);
    setExpanded((prev) => ({ ...prev, 0: true }));
  };

  const replaceAll = (next: BackgroundLayer[]) => emitCommit(next);

  const empty = layers.length === 0;

  return (
    <div className="v2i-bg-editor">
      <div className="v2i-subhead">
        <span className="text-ui-2xs font-medium text-ink-2">多层背景</span>
        <TinyBadge tone={empty ? "muted" : "accent"}>{layers.length} 层</TinyBadge>
        <span className="ml-auto flex flex-wrap items-center gap-1">
          <AddButton label="线性" title="添加线性渐变图层（置顶）" disabled={disabled} onClick={() => addLayer(makeGradientLayer("linear"))} />
          <AddButton label="径向" title="添加径向渐变图层（置顶）" disabled={disabled} onClick={() => addLayer(makeGradientLayer("radial"))} />
          <AddButton label="锥形" title="添加锥形渐变图层（置顶）" disabled={disabled} onClick={() => addLayer(makeGradientLayer("conic"))} />
          <AddButton
            label="图片"
            title="添加图片图层（置顶）"
            disabled={disabled}
            onClick={() => addLayer(makeUrlLayer(""))}
            icon={<ImageIcon className="size-2.5" />}
          />
        </span>
      </div>

      {empty ? (
        <p className="px-0.5 text-[10px] leading-relaxed text-faint">
          还没有背景图层。CSS 中第一层在最上方；可叠渐变、图片并配合 background-blend-mode 混合。原生表达式（如 image-set / cross-fade）会原样保留。
        </p>
      ) : (
        <div className="v2i-bg-layers">
          {layers.map((layer, index) => (
            <LayerCard
              key={`${index}-${layer.type}-${layer.type === "gradient" ? layer.fn : ""}`}
              index={index}
              total={layers.length}
              layer={layer}
              variables={variables}
              candidates={candidates}
              assets={assets}
              assetsLoading={assetsLoading}
              assetsError={assetsError}
              disabled={disabled}
              open={expanded[index] ?? (layer.type === "raw" || layer.type === "url")}
              onToggleOpen={() => setExpanded((prev) => ({ ...prev, [index]: !(prev[index] ?? (layer.type === "raw" || layer.type === "url")) }))}
              onReplace={(next) => emitCommit(setBackgroundLayer(layers, index, next))}
              onPreviewStart={beginScrub}
              onPreviewReplace={(next) => previewReplace(index, next)}
              onScrubCancel={cancelScrub}
              onMove={(delta) => {
                const next = moveBackgroundLayer(layers, index, delta);
                emitCommit(next);
                setExpanded((prev) => {
                  const target = index + delta;
                  return { ...prev, [index]: prev[target], [target]: prev[index] };
                });
              }}
              onToggleVisible={() => emitCommit(toggleBackgroundLayerVisibility(layers, index))}
              onRemove={() => {
                emitCommit(removeBackgroundLayer(layers, index));
                setExpanded({});
              }}
              onJumpVariable={onJumpVariable}
            />
          ))}
          {layers.length > 1 ? (
            <button
              type="button"
              className="v2i-link self-start px-0.5"
              onClick={() => replaceAll([...layers].reverse())}
              title="把图层顺序完全反转"
            >
              反转全部图层顺序
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function AddButton({ label, title, onClick, disabled, icon }: { label: string; title: string; onClick: () => void; disabled?: boolean; icon?: React.ReactNode }) {
  return (
    <button type="button" title={title} disabled={disabled} onClick={onClick} className="v2i-pill-btn">
      {icon ?? <Plus className="size-2.5" />}
      {label}
    </button>
  );
}

type LayerCardProps = {
  index: number;
  total: number;
  layer: BackgroundLayer;
  variables?: Record<string, string>;
  candidates: ColorCandidateRaw[];
  assets: Array<{ id: string; name: string; ext?: string; mime?: string }>;
  assetsLoading: boolean;
  assetsError: string;
  disabled?: boolean;
  open: boolean;
  onToggleOpen: () => void;
  onReplace: (next: BackgroundLayer) => void;
  onPreviewStart: () => void;
  onPreviewReplace: (next: BackgroundLayer) => void;
  onScrubCancel: () => void;
  onMove: (delta: number) => void;
  onToggleVisible: () => void;
  onRemove: () => void;
  onJumpVariable?: (key: string) => void;
};

function LayerCard({
  index,
  total,
  layer,
  variables,
  candidates,
  assets,
  assetsLoading,
  assetsError,
  disabled,
  open,
  onToggleOpen,
  onReplace,
  onPreviewStart,
  onPreviewReplace,
  onScrubCancel,
  onMove,
  onToggleVisible,
  onRemove,
  onJumpVariable,
}: LayerCardProps) {
  const [rawMode, setRawMode] = useState(false);
  const [rawDraft, setRawDraft] = useState(layer.type === "none" && layer.hidden ? layer.hidden : serializeBackgroundLayer(layer));
  const [openStop, setOpenStop] = useState<number | null>(null);
  const hidden = layer.type === "none" && Boolean(layer.hidden);
  const css = layer.type === "none" ? "none" : serializeBackgroundLayer(layer);

  useEffect(() => {
    setRawDraft(layer.type === "none" && layer.hidden ? layer.hidden : serializeBackgroundLayer(layer));
  }, [layer]);

  const commitRaw = () => {
    const text = rawDraft.trim();
    if (!text) return;
    const parsed = parseBackgroundLayer(text);
    if (layer.type === "none" && layer.hidden && text === "none") return;
    onReplace(parsed);
    setRawMode(false);
  };

  const gradient = layer.type === "gradient" ? layer : null;
  const angleNumeric = gradient && gradient.kind === "linear" ? parseNumeric(gradient.head) : null;

  return (
    <div className={cn("v2i-bg-layer", layer.type === "none" && "is-hidden")}>
      <div className="v2i-bg-layer-head">
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? "收起" : "展开"}图层 ${index + 1}`}
          onClick={onToggleOpen}
          className="v2i-icon-btn"
        >
          {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
        </button>
        <span className="v2i-bg-preview" style={{ backgroundImage: layer.type === "none" ? undefined : css }} aria-hidden />
        <span className="min-w-0 flex-1 truncate text-ui-2xs text-ink-2" title={css}>
          <span className="font-mono text-faint">{index === 0 ? "顶层" : `第 ${index + 1} 层`}</span> · {layerLabel(layer)}
        </span>
        <span className="flex flex-none items-center gap-0.5">
          <button
            type="button"
            className="v2i-icon-btn"
            aria-label={`上移图层 ${index + 1}`}
            title="上移（更靠前）"
            disabled={disabled || index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUp className="size-2.5" />
          </button>
          <button
            type="button"
            className="v2i-icon-btn"
            aria-label={`下移图层 ${index + 1}`}
            title="下移（更靠后）"
            disabled={disabled || index === total - 1}
            onClick={() => onMove(1)}
          >
            <ArrowDown className="size-2.5" />
          </button>
          <button
            type="button"
            className="v2i-icon-btn"
            aria-label={layer.type === "none" ? `显示图层 ${index + 1}` : `隐藏图层 ${index + 1}`}
            title={layer.type === "none" ? "显示图层" : "隐藏图层（写成 none，本会话保留原文）"}
            aria-pressed={layer.type !== "none"}
            disabled={disabled}
            onClick={onToggleVisible}
          >
            {layer.type === "none" ? <EyeOff className="size-2.5" /> : <Eye className="size-2.5" />}
          </button>
          <button
            type="button"
            className="v2i-icon-btn hover:!text-danger"
            aria-label={`删除图层 ${index + 1}`}
            title="删除这个图层"
            disabled={disabled}
            onClick={onRemove}
          >
            <Trash2 className="size-2.5" />
          </button>
        </span>
      </div>

      {open ? (
        <div className="v2i-bg-layer-body">
          <div className="flex items-center gap-1.5">
            <code className="min-w-0 flex-1 truncate rounded-3xs bg-tile px-1.5 py-0.5 font-mono text-[10px] text-faint" title={css}>
              {css || "（空）"}
            </code>
            <button type="button" className={cn("v2i-link", rawMode && "is-active")} onClick={() => setRawMode((v) => !v)}>
              {rawMode ? "收起原文" : "编辑原文"}
            </button>
          </div>

          {layer.type === "none" ? (
            <div className="flex flex-col gap-1 rounded-sm bg-tile px-2 py-1.5">
              <span className="text-[10px] leading-relaxed text-faint">
                {hidden ? "这一层已隐藏（CSS 中写为 none）；显示可恢复原文。" : "这一层是占位的 none；可以显示或替换为渐变 / 图片。"}
              </span>
              <div className="flex flex-wrap gap-1">
                {hidden ? (
                  <button type="button" className="v2i-pill-btn" onClick={onToggleVisible} disabled={disabled}>
                    <Eye className="size-2.5" /> 恢复原文
                  </button>
                ) : null}
                <button
                  type="button"
                  className="v2i-pill-btn"
                  disabled={disabled}
                  onClick={() => onReplace(makeGradientLayer("linear"))}
                >
                  换成线性渐变
                </button>
                <button type="button" className="v2i-pill-btn" disabled={disabled} onClick={() => onReplace(makeUrlLayer(""))}>
                  换成图片
                </button>
              </div>
            </div>
          ) : null}

          {rawMode ? (
            <div className="flex items-center gap-1">
              <Input
                value={rawDraft}
                spellCheck={false}
                aria-label={`图层 ${index + 1} 原文`}
                disabled={disabled}
                className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
                onChange={(event) => setRawDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commitRaw();
                  if (event.key === "Escape") {
                    setRawDraft(serializeBackgroundLayer(layer));
                    setRawMode(false);
                  }
                }}
              />
              <button type="button" className="v2i-pill-btn" disabled={disabled} onClick={commitRaw}>
                应用原文
              </button>
            </div>
          ) : null}

          {layer.type === "gradient" ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label={`图层 ${index + 1} 渐变类型`}
                  className="v2i-mini-select"
                  value={layer.kind}
                  disabled={disabled}
                  onChange={(event) => {
                    const kind = event.target.value as GradientKind;
                    const template = makeGradientLayer(kind);
                    onReplace(updateGradientLayer({ ...template, stops: layer.stops }, { fn: template.fn, head: template.head }));
                  }}
                >
                  <option value="linear">线性 linear-gradient</option>
                  <option value="radial">径向 radial-gradient</option>
                  <option value="conic">锥形 conic-gradient</option>
                </select>
                <label className="flex items-center gap-1 text-[10px] text-faint">
                  <input
                    type="checkbox"
                    checked={layer.fn.startsWith("repeating-")}
                    disabled={disabled}
                    onChange={(event) =>
                      onReplace(
                        updateGradientLayer(layer, {
                          fn: `${event.target.checked ? "repeating-" : ""}${layer.kind}-gradient`,
                        }),
                      )
                    }
                  />
                  重复
                </label>
                <button
                  type="button"
                  className="v2i-link ml-auto"
                  disabled={disabled}
                  onClick={() => {
                    const count = layer.stops.length;
                    const stops = layer.stops.map((stop, i) => ({
                      ...stop,
                      position: `${Math.round((i / Math.max(1, count - 1)) * 100)}%`,
                    }));
                    onReplace(updateGradientLayer(layer, { stops }));
                  }}
                >
                  均分色标
                </button>
              </div>

              <div className="flex flex-wrap items-end gap-1.5">
                {layer.kind === "linear" ? (
                  <label className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[10px] text-faint">方向 / 角度（如 180deg、to bottom）</span>
                    <div className="flex items-center gap-1">
                      {angleNumeric ? (
                        <ScrubInput
                          value={layer.head}
                          ariaLabel="渐变角度"
                          spec={{ unit: "deg", step: 1, precision: 0 }}
                          disabled={disabled}
                          className="min-w-0 flex-1"
                          onStart={onPreviewStart}
                          onLive={(next) => onPreviewReplace(updateGradientLayer(layer, { head: next }))}
                          onCommit={(next) => onReplace(updateGradientLayer(layer, { head: next }))}
                          onCancel={onScrubCancel}
                        />
                      ) : null}
                      <HeadInput
                        value={layer.head}
                        suggestions={HEAD_SUGGESTIONS[layer.kind]}
                        ariaLabel="渐变方向或角度"
                        disabled={disabled}
                        onCommit={(next) => onReplace(updateGradientLayer(layer, { head: next }))}
                      />
                    </div>
                  </label>
                ) : (
                  <label className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[10px] text-faint">{layer.kind === "radial" ? "形状 / 位置（如 circle at center）" : "起始角度 / 位置（如 from 0deg at center）"}</span>
                    <HeadInput
                      value={layer.head}
                      suggestions={HEAD_SUGGESTIONS[layer.kind]}
                      ariaLabel="渐变形状或位置"
                      disabled={disabled}
                      onCommit={(next) => onReplace(updateGradientLayer(layer, { head: next }))}
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-faint">色标（{layer.stops.length}）</span>
                  <button
                    type="button"
                    className="v2i-link"
                    disabled={disabled}
                    onClick={() => {
                      const stops = [...layer.stops];
                      const insertAt = Math.max(1, Math.min(stops.length, 1));
                      const prev = stops[insertAt - 1] ?? stops[0];
                      const next = stops[insertAt] ?? stops[stops.length - 1];
                      const prevPos = prev?.position ? Number.parseFloat(prev.position) : 0;
                      const nextPos = next?.position ? Number.parseFloat(next.position) : 100;
                      const middle = Number.isFinite(prevPos) && Number.isFinite(nextPos) ? Math.round((prevPos + nextPos) / 2) : 50;
                      stops.splice(insertAt, 0, { color: prev?.color ?? "#ffffff", position: `${middle}%` });
                      onReplace(updateGradientLayer(layer, { stops }));
                    }}
                  >
                    <Plus className="mr-0.5 inline size-2.5" /> 添加色标
                  </button>
                </div>
                {layer.stops.map((stop, stopIndex) => {
                  const defaultPos = `${Math.round((stopIndex / Math.max(1, layer.stops.length - 1)) * 100)}%`;
                  const stopsWith = (patch: { color?: string; position?: string }) => {
                    const stops = layer.stops.map((item, i) =>
                      i === stopIndex
                        ? {
                            ...item,
                            ...(patch.color !== undefined ? { color: patch.color } : {}),
                            ...(patch.position !== undefined ? { position: patch.position || undefined } : {}),
                          }
                        : item,
                    );
                    return stops;
                  };
                  return (
                    <div key={stopIndex} className="v2i-stop-row">
                      <div className="flex items-center gap-1">
                        <ColorSwatch
                          value={stop.color}
                          variables={variables}
                          ariaLabel={`色标 ${stopIndex + 1} 颜色`}
                          active={openStop === stopIndex}
                          disabled={disabled}
                          onClick={() => setOpenStop((current) => (current === stopIndex ? null : stopIndex))}
                        />
                        <DraftField
                          value={stop.color}
                          ariaLabel={`色标 ${stopIndex + 1} 颜色值`}
                          disabled={disabled}
                          className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
                          onCommit={(next) => {
                            if (next) onReplace(updateGradientLayer(layer, { stops: stopsWith({ color: next }) }));
                          }}
                        />
                        <ScrubInput
                          value={stop.position ?? ""}
                          ariaLabel={`色标 ${stopIndex + 1} 位置`}
                          spec={{ unit: "%", min: -100, max: 200, step: 1, precision: 1 }}
                          fallbackValue={defaultPos}
                          placeholder={defaultPos}
                          disabled={disabled}
                          className="v2i-stop-pos"
                          onStart={onPreviewStart}
                          onLive={(next) => onPreviewReplace(updateGradientLayer(layer, { stops: stopsWith({ position: next }) }))}
                          onCommit={(next) => onReplace(updateGradientLayer(layer, { stops: stopsWith({ position: next }) }))}
                          onCancel={onScrubCancel}
                        />
                        <button
                          type="button"
                          className="v2i-icon-btn hover:!text-danger"
                          aria-label={`删除色标 ${stopIndex + 1}`}
                          title={layer.stops.length <= 2 ? "至少保留 2 个色标" : "删除这个色标"}
                          disabled={disabled || layer.stops.length <= 2}
                          onClick={() =>
                            onReplace(updateGradientLayer(layer, { stops: layer.stops.filter((_, i) => i !== stopIndex) }))
                          }
                        >
                          <Trash2 className="size-2.5" />
                        </button>
                      </div>
                      {openStop === stopIndex ? (
                        <ColorPanel
                          value={stop.color}
                          variables={variables}
                          candidates={candidates}
                          compact
                          title={`色标 ${stopIndex + 1}`}
                          onChange={(next) => onReplace(updateGradientLayer(layer, { stops: stopsWith({ color: next }) }))}
                          onClose={() => setOpenStop(null)}
                          onJumpVariable={onJumpVariable}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {layer.type === "url" ? (
            <div className="flex flex-col gap-1">
              <UrlEditor
                layer={layer}
                assets={assets}
                assetsLoading={assetsLoading}
                assetsError={assetsError}
                disabled={disabled}
                onReplace={onReplace}
              />
            </div>
          ) : null}

          {layer.type === "raw" ? (
            <p className="text-[10px] leading-relaxed text-faint">这一层是未识别的原生写法，只有手动编辑原文才会改动；排序/隐藏其它层不会重写它。</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function HeadInput({
  value,
  suggestions,
  ariaLabel,
  disabled,
  onCommit,
}: {
  value: string;
  suggestions: string[];
  ariaLabel: string;
  disabled?: boolean;
  onCommit: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const listId = `bg-head-${useId()}`;
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const next = draft.trim();
    if (next !== value) onCommit(next);
  };
  return (
    <>
      <Input
        value={draft}
        list={listId}
        spellCheck={false}
        aria-label={ariaLabel}
        disabled={disabled}
        className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setDraft(value);
            event.currentTarget.blur();
          }
        }}
      />
      <datalist id={listId}>
        {suggestions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
    </>
  );
}

function DraftField({
  value,
  ariaLabel,
  disabled,
  className,
  onCommit,
}: {
  value: string;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
  onCommit: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const next = draft.trim();
    if (next !== value) onCommit(next);
    else setDraft(value);
  };
  return (
    <Input
      value={draft}
      spellCheck={false}
      aria-label={ariaLabel}
      disabled={disabled}
      className={className}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function UrlEditor({
  layer,
  assets,
  assetsLoading,
  assetsError,
  disabled,
  onReplace,
}: {
  layer: Extract<BackgroundLayer, { type: "url" }>;
  assets: Array<{ id: string; name: string; ext?: string; mime?: string }>;
  assetsLoading: boolean;
  assetsError: string;
  disabled?: boolean;
  onReplace: (next: BackgroundLayer) => void;
}) {
  const [draft, setDraft] = useState(layer.url);
  useEffect(() => setDraft(layer.url), [layer.url]);
  const commit = () => {
    const next = draft.trim();
    if (!next) return;
    const parsed = next.startsWith("url(") ? parseBackgroundLayer(next) : makeUrlLayer(next);
    onReplace(parsed);
  };
  const imageAssets = assets.filter((asset) => /svg|png|jpe?g|webp|avif/i.test(`${asset.ext ?? ""} ${asset.mime ?? ""} ${asset.name}`));
  return (
    <>
      <div className="flex items-center gap-1">
        <span className="text-[10px] text-faint">图片地址</span>
        <button
          type="button"
          className="v2i-icon-btn ml-auto"
          title="刷新素材库（theme-asset://）"
          aria-label="刷新素材库"
          disabled={disabled || assetsLoading}
          onClick={() => void useStudio.getState().refreshAssets()}
        >
          <RefreshCw className={cn("size-2.5", assetsLoading && "v2-spin")} />
        </button>
      </div>
      <Input
        value={draft}
        spellCheck={false}
        aria-label="图片图层地址"
        placeholder="theme-asset://<id> 或 url(...)"
        disabled={disabled}
        className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setDraft(layer.url);
            event.currentTarget.blur();
          }
        }}
      />
      {imageAssets.length ? (
        <label className="flex items-center gap-1.5 text-[10px] text-faint">
          <span className="flex-none">从素材选择</span>
          <select
            className="v2i-mini-select min-w-0 flex-1"
            aria-label="从素材库选择图片"
            disabled={disabled}
            value={imageAssets.some((asset) => layer.url.includes(`theme-asset://${asset.id}`)) ? layer.url : ""}
            onChange={(event) => {
              if (event.target.value) onReplace(makeUrlLayer(event.target.value));
            }}
          >
            <option value="">选择 SVG / PNG 素材…</option>
            {imageAssets.map((asset) => (
              <option key={asset.id} value={`theme-asset://${asset.id}`}>
                {asset.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <span className="text-[10px] text-faint">
          {assetsError ? `素材接口不可用：${assetsError}` : '素材库为空；可在「资源」标签导入 SVG/PNG 后用 theme-asset://<id> 引用。'}
        </span>
      )}
    </>
  );
}
