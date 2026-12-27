import {
  AlertTriangle,
  Crosshair,
  FileCode2,
  Image as ImageIcon,
  LoaderCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { EmptyHint, InspectorSection, StateChips, TinyBadge } from "@/features/v2/controls";
import {
  applyStyleToDraft,
  createSharedFromRule,
  extractVariable,
  focusRightTab,
  jumpToRuleSource,
  overrideRuleProperty,
  useThemeWriter,
} from "@/features/v2/inspector/actions";
import {
  buildVariablesMap,
  collectColorCandidates,
  INSPECTOR_GROUPS,
  isCuratedProperty,
  isIconTarget,
  PROPERTY_SUGGESTIONS,
  type DeclarationSource,
  type Styles,
} from "@/features/v2/inspector/analysis";
import { BoundBoxEditor } from "@/features/v2/inspector/BoxEditor";
import { DraftInput } from "@/features/v2/inspector/DraftInput";
import { IconEditor } from "@/features/v2/inspector/IconEditor";
import { BoundPropertyRow, type AnalysisContext } from "@/features/v2/inspector/PropertyRow";
import { COMMON_PROPERTIES, type AssetEntry, type CatalogEntry, type ThemeV2 } from "@/lib/v2-types";
import { selectedKind, useLive, type Picked } from "@/lib/live-canvas";
import * as v2 from "@/lib/v2-utils";
import { useStudio } from "@/store/studio-store";
import { cn } from "@/lib/utils";

const studio = () => useStudio.getState();

function computedBox(computed: Styles, property: "padding" | "margin"): string | undefined {
  if (computed[property]) return computed[property];
  const sides = (["top", "right", "bottom", "left"] as const).map((side) => computed[`${property}-${side}`]);
  if (sides.every((side) => side === undefined)) return undefined;
  const [top, right, bottom, left] = sides.map((side) => side ?? "0px");
  return `${top} ${right} ${bottom} ${left}`;
}

export type ComponentInspectorProps = {
  theme: ThemeV2;
  id: string;
  picked: Picked | null;
  synced: boolean;
  ready: boolean;
};

/** 单选组件检查器：上下文标题、作用域 / 状态、常用与高级属性、声明来源与 inspect。 */
export function ComponentInspector({ theme, id, picked, synced, ready }: ComponentInspectorProps) {
  const inspect = useStudio((state) => state.inspect);
  const catalog = useStudio((state) => state.catalog);
  const storeStates = useStudio((state) => state.selectedStates);
  const themes = useStudio((state) => state.themes);
  const active = useStudio((state) => state.active);
  const assets = useStudio((state) => state.assets);
  const assetsLoading = useStudio((state) => state.assetsLoading);
  const assetsError = useStudio((state) => state.assetsError);
  const writer = useThemeWriter();
  const readonly = Boolean(theme.builtin || themes.find((item) => item.id === active)?.builtin);
  const entry: CatalogEntry | null = catalog.find((item) => item.id === id) ?? null;
  const [fallbackStates, setFallbackStates] = useState<string[]>([]);
  useEffect(() => {
    if (synced) setFallbackStates([]);
  }, [synced]);
  const states = synced ? storeStates : fallbackStates;
  const stateKey = v2.statesKey(states) || "base";
  const kind = useLive(state => selectedKind(id, state));
  const setKind = (value: string) => {
    if (value && !/^[\w.:-]+$/.test(value)) return studio().setStatus("无效的类型名称", true);
    useLive.setState({ scope: { id, kind: value } });
  };
  const baseId = id.replace(/::(?:before|after)$/, "");
  const selectPart = (suffix: string) => {
    const next = baseId + suffix;
    const base = catalog.find(item => item.id === baseId);
    if (!base) return;
    if (!catalog.some(item => item.id === next)) useStudio.setState({ catalog: [...catalog, {
      ...base, id: next, selector: base.selector + suffix, label: base.label + suffix,
    }] });
    useLive.setState({ scope: { id: next, kind: kind ?? "" } });
    studio().selectComponent(next);
    studio().setSelectedStates(states);
  };
  const rule = v2.findRule(theme, id, states, kind);
  const sharedName = rule?.shared ?? "";
  const sharedStyles: Styles = sharedName ? (theme.shared?.[sharedName] ?? {}) : {};
  const localStyles: Styles = rule?.styles ?? {};
  const combined: Styles = { ...sharedStyles, ...localStyles };
  const important = useMemo(() => new Set(rule?.important ?? []), [rule]);
  const computed: Styles = inspect.data?.styles ?? {};
  const catalogStates = entry?.states ?? [];
  const existingRules = v2.rulesForComponent(theme, id);
  const label = entry?.label ?? picked?.label ?? id;
  const variablesMap = useMemo(() => buildVariablesMap(theme, inspect.data), [theme, inspect.data]);
  const candidates = useMemo(() => collectColorCandidates(theme, inspect.data), [theme, inspect.data]);
  const sharedKeys = Object.keys(theme.shared ?? {}).sort();
  const iconDetected = isIconTarget({
    id,
    kind: rule?.kind ?? picked?.kind ?? null,
    selector: entry?.selector ?? null,
    styles: combined,
  });

  const [newProp, setNewProp] = useState("");
  const [newValue, setNewValue] = useState("");
  const [inspectOpen, setInspectOpen] = useState(false);
  const [inspectAll, setInspectAll] = useState(false);
  const [inspectFilter, setInspectFilter] = useState("");
  const [iconOpen, setIconOpen] = useState(iconDetected);
  useEffect(() => {
    if (iconDetected) setIconOpen(true);
  }, [iconDetected]);

  const setStates = (next: string[]) => {
    if (!synced) studio().selectComponent(id);
    studio().setSelectedStates(next);
    if (!synced) setFallbackStates(next);
  };

  const toggleImportant = (property: string) => {
    studio().setComponentImportant(id, states, property, !important.has(property));
  };

  const jumpSource = (source: DeclarationSource) => {
    if (source.file && Object.hasOwn(theme.files ?? {}, source.file)) {
      studio().requestEditorJump(source.file, source.line ?? 1);
      return;
    }
    if (!jumpToRuleSource(theme, id, catalog)) studio().setRightTab("code");
  };

  const openCode = () => {
    if (!jumpToRuleSource(theme, id, catalog)) studio().setRightTab("code");
  };

  const onJumpVariable = (key: string) => focusRightTab("vars", { variable: key });
  const onShowShared = sharedName ? () => focusRightTab("shared", { shared: sharedName }) : undefined;

  const addProperty = () => {
    const prop = v2.normalizePropertyName(newProp);
    if (!prop || !v2.isValidPropertyName(prop)) {
      studio().setStatus(`属性名不合法（需 kebab-case 或 --custom）：${newProp}`, true, { toast: true });
      return;
    }
    studio().setComponentStyle(id, states, prop, newValue);
    setNewProp("");
    setNewValue("");
  };

  const target = { kind: "rule" as const, id, states };
  const scopedTheme = useMemo(() => ({ ...theme,
    components: v2.rulesOf(theme).filter(item => item.id !== id || item.kind === kind),
  }), [theme, id, kind]);
  const analysisContext: AnalysisContext = {
    theme: scopedTheme,
    id,
    states,
    inspect: inspect.data,
    onJumpSource: jumpSource,
    onOpenCode: openCode,
    onSwitchStates: (next) => setStates(next),
  };
  // onOverrideComputed 需要属性名；通过闭包工厂生成每行各自的上下文。
  const contextFor = (property: string): AnalysisContext => ({
    ...analysisContext,
    onOverrideComputed: (value, force) => overrideRuleProperty(id, states, property, value, force),
  });
  const extractFor = (property: string) => (keyName?: string) =>
    extractVariable({
      keyName,
      owner: { kind: "rule", id, states, property, fallbackValue: computed[property] },
    });

  const contrastFor = (property: string): { contrastAgainst?: string; contrastRole?: "fg" | "bg" } => {
    if (property === "background-color") return { contrastAgainst: computed.color, contrastRole: "bg" };
    if (property === "color" || /-color$/.test(property) || property === "fill" || property === "stroke") {
      return { contrastAgainst: computed["background-color"], contrastRole: "fg" };
    }
    return {};
  };

  const renderRow = (prop: string, options: { defaultOpenEditor?: boolean } = {}) => {
    const local = localStyles[prop] ?? "";
    const inherited = sharedStyles[prop];
    const contrast = contrastFor(prop);
    return (
      <BoundPropertyRow
        key={prop}
        target={target}
        property={prop}
        value={local}
        inherited={inherited}
        sharedName={sharedName || undefined}
        computed={computed[prop]}
        important={important.has(prop)}
        onToggleImportant={() => toggleImportant(prop)}
        onShowShared={onShowShared}
        variables={variablesMap}
        candidates={candidates}
        contrastAgainst={contrast.contrastAgainst}
        contrastRole={contrast.contrastRole}
        onJumpVariable={onJumpVariable}
        analysisContext={contextFor(prop)}
        onExtract={extractFor(prop)}
        motionContext={{ theme, id, states, kind }}
        theme={theme}
        disabled={readonly}
        suggestions={PROPERTY_SUGGESTIONS[prop]}
        defaultOpenEditor={options.defaultOpenEditor}
      />
    );
  };

  const renderBox = (property: "padding" | "margin") => {
    const inherited = sharedStyles[property];
    return (
      <BoundBoxEditor
        key={property}
        target={target}
        property={property}
        value={localStyles[property] ?? ""}
        inherited={inherited}
        sharedName={sharedName || undefined}
        computed={computedBox(computed, property)}
        important={important.has(property)}
        onToggleImportant={() => toggleImportant(property)}
        onShowShared={onShowShared}
        disabled={readonly}
      />
    );
  };

  const applyIconUrl = (rawUrl: string) => {
    const clean = rawUrl.replace(/^url\(\s*['"]?|['"]?\s*\)$/g, "").trim();
    if (!clean) return;
    const reference = `url("${clean.replace(/"/g, '\\"')}")`;
    const useBackground = combined["background-image"]?.includes("url(") && !combined["mask-image"] && !combined["-webkit-mask-image"];
    writer.write(
      (draft) => {
        if (useBackground) {
          applyStyleToDraft(draft, id, states, "background-image", reference);
          applyStyleToDraft(draft, id, states, "background-size", "contain");
          applyStyleToDraft(draft, id, states, "background-position", "center");
          applyStyleToDraft(draft, id, states, "background-repeat", "no-repeat");
          return;
        }
        applyStyleToDraft(draft, id, states, "mask-image", reference);
        applyStyleToDraft(draft, id, states, "-webkit-mask-image", reference);
        applyStyleToDraft(draft, id, states, "mask-size", "contain");
        applyStyleToDraft(draft, id, states, "mask-position", "center");
        applyStyleToDraft(draft, id, states, "mask-repeat", "no-repeat");
        if (combined["background-color"] === undefined && computed["background-color"] === undefined) {
          applyStyleToDraft(draft, id, states, "background-color", "currentColor");
        }
      },
      `已替换图标：${clean}`,
    );
  };

  const clearMask = () => {
    writer.write(
      (draft) => {
        applyStyleToDraft(draft, id, states, "mask-image", "");
        applyStyleToDraft(draft, id, states, "-webkit-mask-image", "");
      },
      "已清除 mask-image / -webkit-mask-image",
    );
  };

  const extraProps = [...new Set([...Object.keys(combined), ...Object.keys(localStyles)])]
    .filter((prop) => !isCuratedProperty(prop))
    .sort();
  const inspectEntries = Object.entries(computed);
  const needle = inspectFilter.trim().toLowerCase();
  const filteredInspect = needle
    ? inspectEntries.filter(([key, value]) => key.toLowerCase().includes(needle) || String(value).toLowerCase().includes(needle))
    : inspectEntries;
  const visibleInspect = inspectAll ? filteredInspect : filteredInspect.slice(0, 30);

  return (
    <div className="flex flex-col">
      {/* 组件标题与上下文 */}
      <div className="flex flex-col gap-1.5 border-b border-line px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate text-ui-md font-semibold text-ink" title={id}>
            {label}
          </span>
          {picked?.fragile ? (
            <TinyBadge tone="warning" title="选择器可能依赖模拟 DOM 结构，已提示脆弱性">
              <AlertTriangle className="size-2.5" /> 脆弱
            </TinyBadge>
          ) : null}
          {picked && !synced ? <TinyBadge tone="accent" title="来自画布实时选区（useLive.picked）；首次编辑状态时会同步到列表选区">画布选区</TinyBadge> : null}
          {readonly ? <TinyBadge tone="warning">内置只读</TinyBadge> : null}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="在画布定位" onClick={() => studio().locateComponent(id)}>
                <Crosshair className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>在画布定位（闪烁边框）</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="重置组件"
                title="重置这个组件的全部样式"
                disabled={readonly}
                onClick={() => {
                  if (typeof window.confirm === "function" && !window.confirm(`重置组件「${label}」的全部状态样式？`)) return;
                  studio().resetComponent(id);
                }}
              >
                <RotateCcw className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>重置组件（全部状态）</TooltipContent>
          </Tooltip>
        </div>
        <code className="block truncate font-mono text-[10.5px] text-faint" title={id}>
          {id}
        </code>
        <div className="flex items-center gap-1.5">
          <code className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-faint" title={entry?.selector ?? picked?.label ?? ""}>
            {entry?.selector ? `选择器 ${entry.selector}` : "自定义 / 画布目标（无 catalog 选择器）"}
          </code>
          <button type="button" className="v2i-link flex-none" title="在「代码」标签定位组件选择器" onClick={openCode}>
            <FileCode2 className="inline size-2.5" /> 源码
          </button>
        </div>
        {picked ? (
          <div className="flex flex-wrap items-center gap-1 text-[10px] text-faint">
            <span>画布 #{picked.key}</span>
            {picked.kind ? <TinyBadge tone="muted">kind {picked.kind}</TinyBadge> : null}
            {picked.rect ? (
              <span>
                {Math.round(picked.rect.width)}×{Math.round(picked.rect.height)}
              </span>
            ) : null}
            {ready ? <span className="text-success">· 实时连接</span> : <span className="text-warning">· 画布未就绪</span>}
          </div>
        ) : !ready ? (
          <span className="text-[10px] text-faint">画布未连接：仍可编辑草稿；计算值来自现有 inspect 缓存。</span>
        ) : null}
      </div>

      {/* 作用域：kind / 共享样式 */}
      <div className="flex flex-wrap items-center gap-1 border-b border-line px-3 py-1 text-ui-2xs">
        {['', '::before', '::after'].map(part => <button key={part} aria-pressed={id === baseId + part}
          className="rounded px-1.5 py-1 aria-pressed:bg-tile-deep" onClick={() => selectPart(part)}>{part || '元素'}</button>)}
        {baseId.startsWith('chat.tool') && <button className="v2i-link" onClick={() => setKind('')}>全部类型</button>}
        {picked?.kind && baseId.startsWith('chat.tool') && <button className="v2i-link" onClick={() => setKind(picked.kind!)}>仅 {picked.kind}</button>}
      </div>
      <div className="grid grid-cols-2 gap-1.5 border-b border-line px-3 py-2">
        <label className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[10px] text-faint">作用范围 kind（可选）</span>
          <DraftInput
            key={`${id}-${stateKey}-kind`}
            value={kind ?? ""}
            ariaLabel="作用范围 kind"
            placeholder="不限，如 bash / primary"
            disabled={readonly}
            className="h-6.5 text-ui-2xs"
            title={picked?.kind ? `画布节点类型：${picked.kind}（首次写样式时默认沿用）` : "作用范围 kind"}
            onCommit={(next) => {
              setKind(next.trim());
            }}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[10px] text-faint">共享样式</span>
          <Select
            value={sharedName || "__none__"}
            onValueChange={(value) => {
              if (value === "__none__") studio().detachShared(id, states);
              else studio().linkShared(id, states, value);
            }}
          >
            <SelectTrigger className="h-6.5 font-mono text-ui-2xs" disabled={readonly}>
              {sharedName || "未关联"}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">未关联</SelectItem>
              {sharedKeys.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        {sharedName ? (
          <div className="col-span-2 flex flex-wrap items-center gap-1.5 text-ui-2xs text-faint">
            <TinyBadge tone="accent">共享 {sharedName}</TinyBadge>
            <span>继承 {Object.keys(sharedStyles).length} 条声明</span>
            {Object.keys(localStyles).length ? <TinyBadge tone="warning">本地覆盖 {Object.keys(localStyles).length}</TinyBadge> : null}
            <span className="flex-1" />
            <button type="button" className="v2i-link" onClick={() => focusRightTab("shared", { shared: sharedName })}>
              编辑共享
            </button>
            <button
              type="button"
              className="v2i-link"
              title="把共享样式并入组件自身并解除关联"
              disabled={readonly}
              onClick={() => studio().detachShared(id, states)}
            >
              解除关联
            </button>
          </div>
        ) : Object.keys(localStyles).length > 0 ? (
          <div className="col-span-2 flex items-center gap-1.5">
            <button
              type="button"
              className="v2i-link"
              disabled={readonly}
              title="把当前状态的全部本地声明提取为新的共享样式并关联"
              onClick={() => {
                const name = createSharedFromRule(id, states);
                if (name) focusRightTab("shared", { shared: name });
              }}
            >
              <Plus className="inline size-2.5" /> 把当前声明提取为共享样式
            </button>
          </div>
        ) : null}
      </div>

      {/* 状态与规则 */}
      <div className="flex flex-col gap-1.5 border-b border-line px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-ui-xs font-semibold text-ink-2">状态</span>
          <span className="font-mono text-[10px] text-faint">{states.length ? `组合 ${states.join(" + ")}` : "默认"}</span>
          <span className="flex-1" />
          {rule ? <TinyBadge tone="success">已有规则</TinyBadge> : <TinyBadge tone="warning">修改属性会创建规则</TinyBadge>}
        </div>
        <StateChips
          states={catalogStates}
          selected={states}
          onToggle={(state) =>
            setStates(states.includes(state) ? states.filter((item) => item !== state) : [...states, state])
          }
          onClear={() => setStates([])}
          disabled={readonly}
        />
        {existingRules.length ? (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            <span className="text-[10px] text-faint">该组件规则：</span>
            {existingRules.map((item, index) => {
              const key = v2.statesKey(item.states);
              const activeRule = item.kind === kind && key === (v2.statesKey(states) || "");
              return (
                <button
                  key={`${key}-${index}`}
                  type="button"
                  onClick={() => { setKind(item.kind ?? ""); setStates(item.states ?? []); }}
                  className={cn(
                    "h-4.5 rounded-full border px-1.5 font-mono text-[10px] transition-colors",
                    activeRule
                      ? "border-transparent bg-accent text-accent-ink"
                      : "border-line text-muted hover:border-line-strong hover:text-ink",
                  )}
                  title={`编辑这条规则（${Object.keys(item.styles).length} 条声明${item.kind ? ` · kind ${item.kind}` : ""}${item.shared ? ` · 共享 ${item.shared}` : ""}）`}
                >
                  {item.states?.length ? item.states.join("+") : "默认"}
                  {item.kind ? `:${item.kind}` : ""}
                </button>
              );
            })}
          </div>
        ) : null}
        <p className="text-ui-2xs leading-relaxed text-faint">
          属性写入当前状态组合；可叠加状态形成组合规则。共享样式里的同名属性会被这里的本地声明覆盖。
        </p>
      </div>

      {/* 常用属性分组 */}
      {INSPECTOR_GROUPS.map((group) => {
        const count = group.props.filter((prop) => combined[prop] !== undefined).length;
        const declaredAny = Object.keys(combined).length > 0;
        const defaultOpen = count > 0 || (!declaredAny && (group.id === "layout" || group.id === "spacing" || group.id === "fill"));
        return (
          <InspectorSection
            key={`${id}-${stateKey}-${group.id}`}
            title={group.title}
            count={count}
            defaultOpen={defaultOpen}
          >
            {group.id === "spacing" ? (
              <>
                {renderBox("padding")}
                {renderBox("margin")}
                {["gap", "row-gap", "column-gap"].map((prop) => renderRow(prop))}
                {group.props
                  .filter((prop) => /^(padding|margin)-(top|right|bottom|left)$/.test(prop) && (localStyles[prop] !== undefined || sharedStyles[prop] !== undefined))
                  .map((prop) => renderRow(prop))}
              </>
            ) : (
              <>
                {group.id === "icon" ? (
                  <div className="flex flex-col gap-1 px-3 pb-1.5">
                    {group.hint ? <p className="text-[10px] leading-relaxed text-faint">{group.hint}</p> : null}
                    <button
                      type="button"
                      className={cn("v2i-pill-btn self-start", iconOpen && "is-on")}
                      aria-expanded={iconOpen}
                      onClick={() => setIconOpen((open) => !open)}
                    >
                      <ImageIcon className="size-2.5" /> {iconOpen ? "收起图标替换" : "替换图标（SVG / PNG）"}
                    </button>
                  </div>
                ) : null}
                {group.props.map((prop) => renderRow(prop))}
                {group.id === "icon" && iconOpen ? (
                  <div className="v2i-special-panel">
                    <IconEditor
                      id={id}
                      label={label}
                      kind={rule?.kind}
                      pickedKind={picked?.kind}
                      styles={combined}
                      assets={assets as AssetEntry[]}
                      assetsLoading={assetsLoading}
                      assetsError={assetsError}
                      disabled={readonly}
                      onRefreshAssets={() => void studio().refreshAssets()}
                      onApplyAsset={(asset) => applyIconUrl(`theme-asset://${asset.id}`)}
                      onApplyUrl={applyIconUrl}
                      onClearMask={clearMask}
                    />
                  </div>
                ) : null}
              </>
            )}
          </InspectorSection>
        );
      })}

      {/* 高级属性 */}
      <InspectorSection
        key={`${id}-${stateKey}-advanced`}
        title="高级属性（任意属性 / 未分组）"
        count={extraProps.length}
        defaultOpen={extraProps.length > 0}
      >
        {extraProps.map((prop) => renderRow(prop))}
        <div className="flex items-center gap-1 px-3 pt-1.5">
          <Input
            value={newProp}
            list="v2-all-properties"
            spellCheck={false}
            placeholder="自定义属性"
            aria-label="新增属性名"
            disabled={readonly}
            className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setNewProp(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") addProperty();
            }}
          />
          <Input
            value={newValue}
            spellCheck={false}
            placeholder="值，如 12px 或 var(--x)"
            aria-label="新增属性值"
            disabled={readonly}
            className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setNewValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") addProperty();
            }}
          />
          <Button size="icon-sm" aria-label="添加属性" title="添加属性到当前状态" disabled={readonly || !newProp.trim()} onClick={addProperty}>
            <Plus className="size-3.5" />
          </Button>
        </div>
        <datalist id="v2-all-properties">
          {COMMON_PROPERTIES.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
        <p className="px-3 pt-1 text-[10px] leading-relaxed text-faint">
          属性名统一 kebab-case；以 -- 开头的自定义属性也会写进这条组件规则。复杂属性可直接用 <code className="font-mono">{"</>"}</code> 或源码编辑，任何可写的 CSS 都能通过。
        </p>
      </InspectorSection>

      {/* 实际生效样式（inspect） */}
      <section className="border-t border-line">
        <button
          type="button"
          aria-expanded={inspectOpen}
          onClick={() => setInspectOpen((value) => !value)}
          className="flex h-8 w-full items-center gap-1.5 px-3 text-left text-ui-xs font-semibold text-ink-2 transition-colors hover:bg-tile hover:text-ink"
        >
          <span className={cn("text-faint transition-transform duration-150", inspectOpen && "rotate-90")}>›</span>
          实际生效样式（inspect）
          <span className="ml-auto flex items-center gap-1 text-[10px] font-normal text-faint">
            {inspect.status === "loading" ? <LoaderCircle className="v2-spin size-2.5" /> : null}
            {inspect.status === "ready" ? `${inspectEntries.length} 项` : inspect.status === "error" ? "不可用" : ""}
          </span>
        </button>
        {inspectOpen ? (
          <div className="flex flex-col gap-1.5 px-3 pb-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-faint">计算值来自现有 inspect（只读）；声明值见上方各行。</span>
              <button
                type="button"
                className="v2i-icon-btn ml-auto"
                aria-label="刷新计算样式"
                title="重新调用 inspect"
                disabled={inspect.status === "loading"}
                onClick={() => void studio().renderInspect()}
              >
                <RefreshCw className={cn("size-2.5", inspect.status === "loading" && "v2-spin")} />
              </button>
            </div>
            {inspect.status === "loading" ? (
              <p className="text-ui-2xs text-faint">正在读取样式数据…</p>
            ) : inspect.status === "error" ? (
              <p className="text-ui-2xs leading-relaxed text-warning">样式数据不可用：{inspect.error}</p>
            ) : inspect.data ? (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-faint" />
                  <Input
                    value={inspectFilter}
                    spellCheck={false}
                    placeholder="过滤计算值…"
                    aria-label="过滤计算值"
                    className="h-6 pl-7 text-ui-2xs"
                    onChange={(event) => setInspectFilter(event.target.value)}
                  />
                </div>
                {visibleInspect.length ? (
                  <div className="v2i-inspect-grid">
                    {visibleInspect.map(([key, value]) => (
                      <div key={key} className="contents">
                        <span className="truncate text-faint" title={key}>
                          {key}
                        </span>
                        <span className="break-all text-ink-2" title={String(value)}>
                          {String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-ui-2xs text-faint">没有匹配的计算值。</p>
                )}
                {filteredInspect.length > 30 ? (
                  <button type="button" className="v2i-link self-start" onClick={() => setInspectAll((value) => !value)}>
                    {inspectAll ? "收起" : `显示全部 ${filteredInspect.length} 项`}
                  </button>
                ) : null}
                {inspect.data.rules.length ? (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] text-faint">匹配规则（{inspect.data.rules.length}）</span>
                    {inspect.data.rules.slice(0, 16).map((item, index) => {
                      const jumpable = Boolean(item.file && Object.hasOwn(theme.files ?? {}, item.file));
                      return (
                        <div key={index} className="flex items-center gap-1.5 rounded-sm bg-tile px-1.5 py-1 text-[10.5px]">
                          <code className="min-w-0 flex-1 truncate font-mono text-ink-2" title={item.selector ?? ""}>
                            {item.selector || "（无选择器）"}
                          </code>
                          {item.source ? <TinyBadge>{item.source}</TinyBadge> : null}
                          {jumpable ? (
                            <button
                              type="button"
                              className="v2i-link flex-none"
                              onClick={() => studio().requestEditorJump(item.file!, item.line ?? 1)}
                              title="跳转到源码"
                            >
                              {item.file}:{item.line ?? 1}
                            </button>
                          ) : item.file ? (
                            <span className="flex-none font-mono text-[10px] text-faint" title="来源由宿主 / 引擎注入，不在主题源码文件中">
                              {item.file}
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                    {inspect.data.rules.length > 16 ? (
                      <span className="text-[10px] text-faint">还有 {inspect.data.rules.length - 16} 条匹配规则…</span>
                    ) : null}
                  </div>
                ) : null}
                {inspect.data.diagnostics.length ? (
                  <div className="flex flex-col gap-0.5 rounded-sm bg-warning/10 px-1.5 py-1">
                    <span className="text-[10px] text-warning">
                      <AlertTriangle className="mr-0.5 inline size-2.5" />
                      诊断 {inspect.data.diagnostics.length} 条
                    </span>
                    {inspect.data.diagnostics.slice(0, 5).map((item, index) => (
                      <span key={index} className="truncate text-[10px] text-warning" title={item.message}>
                        {item.severity === "error" ? "错误" : item.severity === "warning" ? "警告" : "提示"}：{item.message}
                      </span>
                    ))}
                  </div>
                ) : null}
                {Object.keys(inspect.data.variables).length ? (
                  <p className="text-[10px] text-faint">解析到 {Object.keys(inspect.data.variables).length} 个变量。</p>
                ) : null}
              </>
            ) : (
              <p className="text-ui-2xs text-faint">选中组件后自动调用 inspect 获取样式数据。</p>
            )}
          </div>
        ) : null}
      </section>

      {!rule && Object.keys(combined).length === 0 && noRuleHint()}
    </div>
  );
}

function noRuleHint() {
  return (
    <div className="p-3">
      <EmptyHint>
        <span>这个目标还没有任何样式规则</span>
        <span className="text-ui-2xs">在任意属性里输入或拖动数值即可创建；默认只显示常用选项，高级选项与 inspect 在下方。</span>
      </EmptyHint>
    </div>
  );
}
