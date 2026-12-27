import { AlertTriangle, ChevronDown, FileCode2, Info, Layers, Link2, ListTree, Sparkles, X } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";

import { TinyBadge } from "@/features/v2/inspector/atoms";
import { BackgroundEditor } from "@/features/v2/inspector/BackgroundEditor";
import { ColorPanel, ColorSwatch } from "@/features/v2/inspector/ColorEditor";
import {
  analyzeProperty,
  collectVarNames,
  computedDiffers,
  looseValueEqual,
  numericSpecFor,
  propertyKind,
  resolveVariableValue,
  suggestVariableKey,
  type ColorCandidateRaw,
  type DeclarationSource,
  type InspectLike,
  type ThemeLike,
} from "@/features/v2/inspector/analysis";
import { parseBackgroundLayers, parseShadowList } from "@/features/v2/inspector/css-values";
import { DraftInput } from "@/features/v2/inspector/DraftInput";
import { EasingField, MotionEditor } from "@/features/v2/inspector/MotionEditor";
import { ScrubInput } from "@/features/v2/inspector/ScrubInput";
import { ShadowEditor } from "@/features/v2/inspector/ShadowEditor";
import {
  usePropertyBinding,
  type PropertyBinding,
  type StyleTarget,
} from "@/features/v2/inspector/usePropertyBinding";
import type { ThemeV2 } from "@/lib/v2-types";
import { cn } from "@/lib/utils";

export type AnalysisContext = {
  theme: ThemeLike;
  id: string;
  states: string[];
  inspect?: InspectLike | null;
  onJumpSource?: (source: DeclarationSource) => void;
  onOpenCode?: () => void;
  onSwitchStates?: (states: string[]) => void;
  onOverrideComputed?: (value: string, important: boolean) => void;
};

export type PropertyRowProps = {
  property: string;
  /** 当前编辑目标上的值（规则 = 本地声明；共享 = 共享声明；多选 = 统一值）。 */
  value: string;
  binding: PropertyBinding;
  inherited?: string;
  sharedName?: string;
  computed?: string;
  important?: boolean;
  onToggleImportant?: () => void;
  onShowShared?: () => void;
  variables?: Record<string, string>;
  candidates?: ColorCandidateRaw[];
  contrastAgainst?: string;
  contrastRole?: "fg" | "bg";
  onJumpVariable?: (key: string) => void;
  analysisContext?: AnalysisContext;
  onExtract?: (keyName?: string) => string | null;
  motionContext?: { theme: ThemeV2; id: string; states: string[]; kind?: string };
  theme?: ThemeV2;
  disabled?: boolean;
  suggestions?: string[];
  placeholder?: string;
  defaultOpenEditor?: boolean;
};

/**
 * 一行属性编辑：属性名 + 值编辑器 + 操作（important / 来源 / 移除）。
 * 颜色、背景图层、阴影、动画、缓动与数值拖动各有专用编辑面板；
 * 不提供分析上下文时（共享样式 / 多选）仍可正常编辑，只是不显示来源诊断。
 */
export function PropertyRow({
  property,
  value,
  binding,
  inherited,
  sharedName,
  computed,
  important,
  onToggleImportant,
  onShowShared,
  variables,
  candidates = [],
  contrastAgainst,
  contrastRole,
  onJumpVariable,
  analysisContext,
  onExtract,
  motionContext,
  theme: themeProp,
  disabled,
  suggestions,
  placeholder,
  defaultOpenEditor,
}: PropertyRowProps) {
  const kind = propertyKind(property);
  const effectiveDeclared = value || inherited || "";
  const computedMismatch = computedDiffers(effectiveDeclared, computed, variables);
  const overrideShared = Boolean(value && inherited && !looseValueEqual(value, inherited, variables));
  const [colorOpen, setColorOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [specialOpen, setSpecialOpen] = useState(
    defaultOpenEditor ?? Boolean(value.trim() && (kind === "background" || kind === "shadow" || kind === "animation")),
  );
  const listId = useId();
  const [suggestionListId] = useState(() => `v2i-list-${listId.replace(/[^\w-]/g, "")}`);

  const swatchValue = value || inherited || computed || "";
  const placeholderText =
    placeholder ??
    (inherited && !value
      ? `共享 ${inherited}${computed ? ` · 计算值 ${computed}` : ""}`
      : computed
        ? `计算值 ${computed}`
        : "未设置");
  const bgLayers = kind === "background" ? parseBackgroundLayers(value) : [];
  const shadowParsed = kind === "shadow" ? parseShadowList(value) : null;

  const colorPanel = colorOpen ? (
    <ColorPanel
      value={value}
      variables={variables}
      fallback={inherited || computed}
      contrastAgainst={contrastAgainst}
      contrastRole={contrastRole}
      candidates={candidates}
      title={property}
      onChange={(next) => binding.commit(next)}
      onClose={() => setColorOpen(false)}
      onJumpVariable={onJumpVariable}
    />
  ) : null;

  const motionTheme = motionContext?.theme ?? themeProp;
  const hasSpecial = kind === "background" || kind === "shadow" || (kind === "animation" && Boolean(motionTheme));
  const specialContent =
    kind === "background" ? (
      <BackgroundEditor
        value={value}
        variables={variables}
        candidates={candidates}
        disabled={disabled}
        onChange={binding.commit}
        onPreviewStart={binding.start}
        onPreview={binding.live}
        onPreviewCancel={binding.cancel}
        onJumpVariable={onJumpVariable}
      />
    ) : kind === "shadow" ? (
      <ShadowEditor
        value={value}
        computed={computed}
        variables={variables}
        candidates={candidates}
        disabled={disabled}
        onChange={binding.commit}
        onPreviewStart={binding.start}
        onPreview={binding.live}
        onPreviewCancel={binding.cancel}
        onJumpVariable={onJumpVariable}
      />
    ) : kind === "animation" && motionTheme ? (
      <MotionEditor
        property={property === "transition" ? "transition" : "animation"}
        value={value}
        theme={motionTheme}
        disabled={disabled}
        onChange={binding.commit}
        onPreviewStart={binding.start}
        onPreview={binding.live}
        onPreviewCancel={binding.cancel}
        motionContext={motionContext ? { id: motionContext.id, states: motionContext.states, kind: motionContext.kind } : undefined}
      />
    ) : null;
  const specialPanel =
    hasSpecial && specialContent ? (
      <div className="v2i-special-panel" style={specialOpen ? undefined : { display: "none" }}>
        {specialContent}
      </div>
    ) : null;

  const actions = (
    <span className="v2i-prop-actions">
      {inherited && !value ? (
        <button
          type="button"
          className="v2i-badge-btn"
          title={`继承自共享样式 ${sharedName ?? ""}${onShowShared ? " · 点击编辑共享" : ""}`}
          onClick={onShowShared}
          disabled={!onShowShared}
        >
          <TinyBadge tone="accent">共享</TinyBadge>
        </button>
      ) : null}
      {overrideShared ? (
        <button type="button" className="v2i-badge-btn" title={`本地覆盖了共享样式 ${sharedName ?? ""}`} onClick={onShowShared}>
          <TinyBadge tone="warning">覆盖</TinyBadge>
        </button>
      ) : null}
      {computedMismatch ? (
        <button
          type="button"
          className="v2i-badge-btn"
          title={`声明值 ${effectiveDeclared} 与计算值 ${computed} 不一致，点击查看来源`}
          onClick={() => setDetailsOpen((open) => !open)}
        >
          <TinyBadge tone="danger">≠</TinyBadge>
        </button>
      ) : null}
      {onToggleImportant && (value || inherited || important) ? (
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
      {analysisContext ? (
        <button
          type="button"
          className={cn("v2i-icon-btn", detailsOpen && "is-on", computedMismatch && "has-alert")}
          aria-label={`${property} 声明来源与优先级`}
          aria-expanded={detailsOpen}
          title="声明来源、优先级与计算值"
          onClick={() => setDetailsOpen((open) => !open)}
        >
          <ListTree className="size-2.5" />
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
  );

  const numericSpec = numericSpecFor(property);

  return (
    <div className={cn("v2i-prop", (colorOpen || detailsOpen || (hasSpecial && specialOpen)) && "is-open")} data-property={property}>
      {kind === "numeric" ? (
        <div className="v2i-row v2i-row-numeric">
          <ScrubInput
            value={value}
            label={property}
            ariaLabel={property}
            spec={numericSpec}
            fallbackValue={inherited || computed}
            placeholder={placeholderText}
            disabled={disabled}
            labelClassName={cn(important && "font-semibold text-ink")}
            inputClassName={cn("h-6", important && "text-ink")}
            onStart={binding.start}
            onLive={binding.live}
            onCommit={binding.commit}
            onCancel={binding.cancel}
          />
          {actions}
        </div>
      ) : (
        <div className="v2i-row">
          <span
            className={cn("v2i-label", value ? "text-ink-2" : "text-faint", important && "font-semibold text-ink")}
            title={`${property}${important ? " !important" : ""}${computed ? ` · 计算值 ${computed}` : ""}`}
          >
            {property}
          </span>
          <span className="flex min-w-0 items-center gap-1">
            {kind === "color" ? (
              <ColorSwatch
                value={swatchValue}
                variables={variables}
                ariaLabel={`${property} 颜色面板`}
                active={colorOpen}
                title={value ? value : inherited ? `继承 ${inherited}` : computed ? `计算值 ${computed}` : "选择颜色"}
                onClick={() => setColorOpen((open) => !open)}
              />
            ) : null}
            {kind === "background" ? (
              <>
                <span
                  className="v2i-bg-strip flex-none"
                  style={{ backgroundImage: value.trim() && value.trim() !== "none" ? value : undefined }}
                  title={value || "没有背景图层"}
                  aria-hidden
                />
                <button
                  type="button"
                  className={cn("v2i-icon-btn flex-none", specialOpen && "is-on")}
                  aria-label={`编辑 ${property} 图层`}
                  aria-expanded={specialOpen}
                  title={`编辑多层背景（${bgLayers.length} 层）`}
                  onClick={() => setSpecialOpen((open) => !open)}
                >
                  <Layers className="size-3" />
                </button>
              </>
            ) : null}
            {kind === "shadow" ? (
              <button
                type="button"
                className={cn("v2i-icon-btn flex-none", specialOpen && "is-on")}
                aria-label={`编辑 ${property} 参数`}
                aria-expanded={specialOpen}
                title={`编辑阴影参数（${shadowParsed?.length ?? 0} 层）`}
                onClick={() => setSpecialOpen((open) => !open)}
              >
                <Sparkles className="size-3" />
              </button>
            ) : null}
            {kind === "animation" ? (
              <button
                type="button"
                className={cn("v2i-icon-btn flex-none", specialOpen && "is-on")}
                aria-label={`编辑 ${property}`}
                aria-expanded={specialOpen}
                title={property === "animation" ? "动画参数、关键帧与减少动态效果" : "过渡参数与缓动"}
                onClick={() => setSpecialOpen((open) => !open)}
              >
                <ChevronDown className={cn("size-3 transition-transform duration-150", !specialOpen && "-rotate-90")} />
              </button>
            ) : null}
            {property === "transition-timing-function" || property === "animation-timing-function" ? (
              <EasingField
                value={value}
                disabled={disabled}
                ariaLabel={property}
                onChange={(next) => binding.commit(next)}
              />
            ) : (
              <DraftInput
                value={value}
                ariaLabel={property}
                placeholder={placeholderText}
                disabled={disabled}
                listId={suggestions?.length ? suggestionListId : undefined}
                className={cn(
                  "h-6 min-w-0 flex-1 border-transparent bg-transparent px-1.5 text-ui-2xs hover:bg-tile-hover",
                  !value && "text-muted",
                  important && "text-ink",
                )}
                title={computed ? `计算值：${computed}` : undefined}
                onCommit={(next) => binding.commit(next)}
              />
            )}
            {suggestions?.length ? (
              <datalist id={suggestionListId}>
                {suggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            ) : null}
          </span>
          {actions}
        </div>
      )}

      {computedMismatch ? (
        <div className="v2i-prop-warning" role="note">
          <AlertTriangle className="size-3 flex-none text-warning" />
          <span className="min-w-0 flex-1 leading-snug">
            声明 <code className="font-mono">{effectiveDeclared}</code> 与计算值 <code className="font-mono">{computed}</code> 不一致
            （可能被更高优先级规则覆盖）。
          </span>
          {analysisContext?.onOverrideComputed && computed ? (
            <button
              type="button"
              className="v2i-link flex-none"
              title="在本地写入计算值并标记 !important，覆盖冲突规则"
              onClick={() => analysisContext.onOverrideComputed?.(computed, true)}
            >
              新建覆盖
            </button>
          ) : null}
          {analysisContext ? (
            <button type="button" className="v2i-link flex-none" onClick={() => setDetailsOpen(true)}>
              来源
            </button>
          ) : null}
        </div>
      ) : null}

      {colorPanel ? <div className="v2i-special-panel">{colorPanel}</div> : null}
      {specialPanel}

      {detailsOpen && analysisContext ? (
        <RowDetails
          property={property}
          value={value}
          inherited={inherited}
          sharedName={sharedName}
          computed={computed}
          variables={variables}
          binding={binding}
          context={analysisContext}
          onShowShared={onShowShared}
          onJumpVariable={onJumpVariable}
          onExtract={onExtract}
          disabled={disabled}
        />
      ) : null}
    </div>
  );
}

function RowDetails({
  property,
  value,
  inherited,
  sharedName,
  computed,
  variables,
  binding,
  context,
  onShowShared,
  onJumpVariable,
  onExtract,
  disabled,
}: {
  property: string;
  value: string;
  inherited?: string;
  sharedName?: string;
  computed?: string;
  variables?: Record<string, string>;
  binding: PropertyBinding;
  context: AnalysisContext;
  onShowShared?: () => void;
  onJumpVariable?: (key: string) => void;
  onExtract?: (keyName?: string) => string | null;
  disabled?: boolean;
}) {
  const { theme, id, states, inspect, onJumpSource, onOpenCode, onSwitchStates, onOverrideComputed } = context;
  const analysis = useMemo(
    () => analyzeProperty(theme, id, states, property, inspect ?? null, variables),
    [theme, id, states, property, inspect, variables],
  );
  const suggestedKey = useMemo(
    () => suggestVariableKey(id, property, theme.variables ?? {}),
    [id, property, theme.variables],
  );
  const [extractKey, setExtractKey] = useState(suggestedKey);
  const [extractResult, setExtractResult] = useState<string | null>(null);
  useEffect(() => setExtractKey(suggestedKey), [suggestedKey]);

  const referenced = useMemo(() => {
    const names = new Set<string>();
    for (const text of [value, inherited ?? "", computed ?? "", analysis.local ?? "", analysis.shared ?? ""]) {
      for (const name of collectVarNames(text)) names.add(name);
    }
    return [...names];
  }, [value, inherited, computed, analysis.local, analysis.shared]);

  const jump = (source: DeclarationSource) => {
    if (source.file) onJumpSource?.(source);
  };

  return (
    <div className="v2i-details" aria-label={`${property} 声明来源`}>
      {analysis.override ? (
        <div className="v2i-details-note is-warn">
          <span>
            本地值 <code>{analysis.local}</code> 覆盖共享样式{analysis.sharedName ? `「${analysis.sharedName}」` : ""}的 <code>{analysis.shared}</code>
          </span>
          <button type="button" className="v2i-link" onClick={() => binding.commit("")}>
            回退到共享
          </button>
        </div>
      ) : null}
      {analysis.computedMismatch && analysis.computed ? (
        <div className="v2i-details-note is-danger">
          <AlertTriangle className="size-3 flex-none" />
          <span className="min-w-0 flex-1">
            声明值 <code>{analysis.declared ?? inherited}</code> 与实际计算值 <code>{analysis.computed}</code> 不一致
          </span>
          {onOverrideComputed ? (
            <span className="flex flex-none items-center gap-1.5">
              <button type="button" className="v2i-link" title="写入计算值为本地声明" onClick={() => onOverrideComputed(analysis.computed!, false)}>
                写入计算值
              </button>
              <button
                type="button"
                className="v2i-link"
                title="写入计算值并加上 !important，覆盖更高优先级规则"
                onClick={() => onOverrideComputed(analysis.computed!, true)}
              >
                + !important
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
      {analysis.inspectDecls.length > 1 && analysis.conflict ? (
        <p className="text-[10px] leading-relaxed text-warning">命中规则中有多个不同取值，最终生效值取决于源码顺序 / 优先级，见下表。</p>
      ) : null}

      <div className="v2i-details-section">
        <span className="v2i-details-title">声明来源</span>
        {analysis.sources.length === 0 ? (
          <span className="text-[10px] text-faint">
            这条属性还没有本地 / 共享声明{computed ? `；当前计算值来自宿主或其它样式：${computed}` : "。"}
          </span>
        ) : (
          <div className="v2i-source-list">
            {analysis.sources.map((source, index) => (
              <div key={`${source.kind}-${index}-${source.label}`} className="v2i-source-row">
                <TinyBadge
                  tone={
                    source.kind === "local"
                      ? "accent"
                      : source.kind === "shared"
                        ? "muted"
                        : source.kind === "other-state"
                          ? "muted"
                          : "muted"
                  }
                >
                  {source.kind === "local" ? "本地" : source.kind === "shared" ? "共享" : source.kind === "other-state" ? "其它状态" : "命中"}
                </TinyBadge>
                {source.kind === "other-state" && onSwitchStates && source.states ? (
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left font-mono text-[10px] text-ink-2 hover:underline"
                    title={`编辑状态 ${source.states.join("+") || "默认"}`}
                    onClick={() => onSwitchStates(source.states ?? [])}
                  >
                    {source.label}
                  </button>
                ) : (
                  <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-ink-2" title={source.label}>
                    {source.label}
                  </span>
                )}
                <code className="max-w-[42%] flex-none truncate font-mono text-[10px] text-ink" title={source.value}>
                  {source.value}
                </code>
                {source.important ? <TinyBadge tone="warning">!</TinyBadge> : null}
                {source.file && source.line ? (
                  <button
                    type="button"
                    className="v2i-link flex-none"
                    title={`${source.file}:${source.line}`}
                    onClick={() => jump(source)}
                  >
                    <FileCode2 className="inline size-2.5" /> {source.file}:{source.line}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {computed !== undefined ? (
            <span className="text-[10px] text-faint">
              计算值 <code className="font-mono text-ink-2">{computed}</code>
            </span>
          ) : null}
          {onOpenCode ? (
            <button type="button" className="v2i-link" title="在「代码」标签定位组件选择器" onClick={onOpenCode}>
              <FileCode2 className="inline size-2.5" /> 在源码中打开
            </button>
          ) : null}
          {sharedName && onShowShared ? (
            <button type="button" className="v2i-link" title="跳到共享样式" onClick={onShowShared}>
              <Link2 className="inline size-2.5" /> 编辑共享样式 {sharedName}
            </button>
          ) : null}
        </div>
      </div>

      {referenced.length ? (
        <div className="v2i-details-section">
          <span className="v2i-details-title">变量追踪</span>
          <div className="flex flex-col gap-0.5">
            {referenced.map((name) => {
              const resolved = resolveVariableValue(name, variables ?? {});
              return (
                <div key={name} className="flex items-center gap-1.5 text-[10px]">
                  <code className="font-mono text-ink-2">{name}</code>
                  {resolved.cycle ? (
                    <TinyBadge tone="danger">循环 {resolved.chain.join(" → ")}</TinyBadge>
                  ) : resolved.missing ? (
                    <TinyBadge tone="warning">未定义</TinyBadge>
                  ) : (
                    <span className="min-w-0 flex-1 truncate font-mono text-faint" title={resolved.value}>
                      = {resolved.value}
                    </span>
                  )}
                  {onJumpVariable ? (
                    <button type="button" className="v2i-link flex-none" onClick={() => onJumpVariable(name)}>
                      查看变量
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {onExtract && (value || inherited || computed) ? (
        <div className="v2i-details-section">
          <span className="v2i-details-title">提取为变量</span>
          <div className="flex items-center gap-1">
            <DraftInput
              value={extractKey}
              ariaLabel="新变量名"
              mono
              disabled={disabled}
              className="h-6 min-w-0 flex-1 text-ui-2xs"
              onCommit={(next) => setExtractKey(next)}
            />
            <button
              type="button"
              className="v2i-pill-btn"
              disabled={disabled || !extractKey.trim()}
              title="新建变量并把这条声明替换为 var(--名称)"
              onClick={() => {
                const key = onExtract(extractKey);
                if (key) setExtractResult(key);
              }}
            >
              <Info className="size-2.5" /> 提取
            </button>
          </div>
          {extractResult ? (
            <span className="text-[10px] text-success">
              已提取为 <code className="font-mono">{extractResult}</code> 并替换为 var()
            </span>
          ) : (
            <span className="text-[10px] leading-relaxed text-faint">
              会在 variables 中新建条目，并把声明值原地替换为 <code className="font-mono">var(--名称)</code>（一步可撤销）。
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}

export type BoundPropertyRowProps = Omit<PropertyRowProps, "binding"> & {
  target: StyleTarget;
  statesFor?: (id: string) => string[];
};

/** 自带 PropertyBinding 的 PropertyRow（可在列表里直接渲染，遵守 Hooks 规则）。 */
export function BoundPropertyRow({ target, statesFor, ...rest }: BoundPropertyRowProps) {
  const binding = usePropertyBinding(target, rest.property, { statesFor });
  return <PropertyRow {...rest} binding={binding} />;
}
