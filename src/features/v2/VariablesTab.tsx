import { ChevronDown, ChevronRight, Copy, Filter, Pencil, Plus, Search, Trash2, Variable as VariableIcon, Wand2 } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TokenPanel } from "@/features/panels/TokenPanel";
import { useEffectiveTokens } from "@/features/preview/use-effective-tokens";
import { EmptyHint, TinyBadge } from "@/features/v2/controls";
import { extractVariable, focusRightTab } from "@/features/v2/inspector/actions";
import {
  buildVariablesCss,
  collectVarNames,
  countVariableRefs,
  detectVariableCycles,
  groupVariables,
  resolveVariableValue,
  suggestVariableKey,
  VARIABLE_TYPE_LABEL,
  variableGroup,
  variableType,
  type Styles,
  type VariableType,
} from "@/features/v2/inspector/analysis";
import { useInspectorBridge } from "@/features/v2/inspector/bridge";
import { ColorPanel, ColorSwatch } from "@/features/v2/inspector/ColorEditor";
import { parseColor, resolveColor } from "@/features/v2/inspector/color";
import { parseNumeric } from "@/features/v2/inspector/css-values";
import { DraftInput } from "@/features/v2/inspector/DraftInput";
import { ScrubInput } from "@/features/v2/inspector/ScrubInput";
import { useEffectiveSelection } from "@/features/v2/inspector/useSelection";
import { usePropertyBinding } from "@/features/v2/inspector/usePropertyBinding";
import type { ThemeV2 } from "@/lib/v2-types";
import * as v2 from "@/lib/v2-utils";
import { themeBase, useStudio } from "@/store/studio-store";
import { cn } from "@/lib/utils";

const studio = () => useStudio.getState();
const PAGE = 40;

const TYPE_SHORT: Record<VariableType, string> = {
  color: "色",
  length: "长",
  duration: "时",
  number: "数",
  font: "字",
  shadow: "影",
  alias: "引",
  other: "变",
};

async function copyText(text: string, label: string): Promise<void> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      studio().setStatus(`已复制${label}（${text.length} 字符）`);
      return;
    }
  } catch {
    /* 降到插件桥剪贴板 */
  }
  await studio().copyPath(text);
}

export function VariablesTab() {
  const theme = useStudio((state) => state.draft);
  const [view, setView] = useState<"vars" | "tokens">("vars");
  const emptyRef = useRef<HTMLElement | null>(null);
  const effective = useEffectiveTokens(
    emptyRef,
    [theme?.tokens, theme?.regions, theme?.sidebarImage, theme?.variables, theme?.shared, theme?.components, theme?.files],
    theme ? themeBase(theme) : undefined,
  );

  if (!theme) return <div className="p-3 text-ui-sm text-faint">正在读取主题…</div>;

  return (
    <div className="v2i-root flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 border-b border-line px-3 py-1.5">
        <ToggleGroup type="single" value={view} onValueChange={(value) => value && setView(value as "vars" | "tokens")}>
          <ToggleGroupItem value="vars">自定义变量</ToggleGroupItem>
          <ToggleGroupItem value="tokens">设计 Token（旧版）</ToggleGroupItem>
        </ToggleGroup>
        <span className="ml-auto text-ui-2xs text-faint">
          {view === "vars" ? `${Object.keys(theme.variables ?? {}).length} 个` : `${Object.keys(theme.tokens ?? {}).length} 覆盖`}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {view === "vars" ? (
          <VariablesView theme={theme} />
        ) : (
          <TokenPanel
            theme={theme}
            defaults={studio().defaults[themeBase(theme)] ?? {}}
            effective={effective}
            onSetToken={studio().setToken}
            onInvalid={(message) => studio().setStatus(message, true, { toast: false })}
          />
        )}
      </div>
    </div>
  );
}

function VariablesView({ theme }: { theme: ThemeV2 }) {
  const themes = useStudio((state) => state.themes);
  const active = useStudio((state) => state.active);
  const readonly = Boolean(theme.builtin || themes.find((item) => item.id === active)?.builtin);
  const selection = useEffectiveSelection();
  const focusVar = useInspectorBridge((state) => state.variable);
  const focusNonce = useInspectorBridge((state) => state.nonce);
  const lastNonce = useRef<number | null>(null);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());

  const [filter, setFilter] = useState("");
  const deferredFilter = useDeferredValue(filter);
  const [groupFilter, setGroupFilter] = useState("all");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [extractOpen, setExtractOpen] = useState(false);
  const [cssOpen, setCssOpen] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");

  const variables: Styles = theme.variables ?? {};
  const allKeys = useMemo(() => Object.keys(variables).sort(), [variables]);
  const groups = useMemo(() => groupVariables(allKeys, variables), [allKeys, variables]);
  const refCounts = useMemo(() => countVariableRefs(theme), [theme]);
  const cycles = useMemo(() => detectVariableCycles(variables), [variables]);
  const cyclicKeys = useMemo(() => new Set(cycles.flat()), [cycles]);

  const filteredKeys = useMemo(() => {
    const needle = deferredFilter.trim().toLowerCase();
    const keys = allKeys.filter((key) => {
      if (groupFilter !== "all" && variableGroup(key) !== groupFilter) return false;
      if (!needle) return true;
      const value = variables[key] ?? "";
      const type = variableType(value, variables);
      return (
        key.toLowerCase().includes(needle) ||
        value.toLowerCase().includes(needle) ||
        VARIABLE_TYPE_LABEL[type].includes(needle) ||
        variableGroup(key).toLowerCase().includes(needle)
      );
    });
    return keys;
  }, [allKeys, deferredFilter, groupFilter, variables]);
  const filteredGroups = useMemo(() => groupVariables(filteredKeys, variables), [filteredKeys, variables]);

  useEffect(() => {
    if (!focusVar || lastNonce.current === focusNonce) return;
    lastNonce.current = focusNonce;
    if (!Object.hasOwn(variables, focusVar)) return;
    setFilter("");
    setGroupFilter("all");
    const group = variableGroup(focusVar);
    const groupKeys = allKeys.filter((key) => variableGroup(key) === group);
    const index = groupKeys.indexOf(focusVar);
    setCollapsed((prev) => ({ ...prev, [group]: false }));
    setLimits((prev) => ({ ...prev, [group]: Math.max(prev[group] ?? PAGE, index + 1) }));
    setOpenKey(focusVar);
    window.setTimeout(() => rowRefs.current.get(focusVar)?.scrollIntoView({ block: "nearest" }), 0);
  }, [focusVar, focusNonce, variables, allKeys]);

  const addVariable = () => {
    if (readonly) return;
    const key = newKey.trim().startsWith("--") ? newKey.trim() : `--${newKey.trim().replace(/^-+/, "")}`;
    if (!v2.isValidVariableKey(key)) {
      studio().setStatus(`变量名必须以 -- 开头且只含字母、数字、连字符：${newKey}`, true, { toast: true });
      return;
    }
    if (Object.hasOwn(variables, key)) {
      studio().setStatus(`变量已存在：${key}`, true, { toast: true });
      return;
    }
    const value = newValue.trim() || "#ffffff";
    studio().setVariable(key, value);
    studio().setStatus(`已添加变量 ${key}: ${value}（${VARIABLE_TYPE_LABEL[variableType(value, variables)]}）`);
    setNewKey("");
    setNewValue("");
    setOpenKey(key);
    const group = variableGroup(key);
    setCollapsed((prev) => ({ ...prev, [group]: false }));
  };

  const focusKey = (key: string) => {
    const group = variableGroup(key);
    setCollapsed((prev) => ({ ...prev, [group]: false }));
    setOpenKey(key);
    setLimits((prev) => {
      const groupKeys = allKeys.filter((item) => variableGroup(item) === group);
      const index = groupKeys.indexOf(key);
      return { ...prev, [group]: Math.max(prev[group] ?? PAGE, index + 1) };
    });
    window.setTimeout(() => rowRefs.current.get(key)?.scrollIntoView({ block: "nearest" }), 0);
  };

  const addType: VariableType = variableType(newValue.trim(), variables);
  const filteredVariables = useMemo(() => Object.fromEntries(filteredKeys.map((key) => [key, variables[key] ?? ""])), [filteredKeys, variables]);
  const cssAll = useMemo(() => buildVariablesCss(variables), [variables]);
  const cssFiltered = useMemo(() => buildVariablesCss(filteredVariables), [filteredVariables]);

  return (
    <div className="flex flex-col gap-2 p-3">
      <p className="text-ui-2xs leading-relaxed text-faint">
        变量写在 <code className="rounded-3xs bg-tile-hover px-1 font-mono">:root</code> 的自定义属性里；组件、共享样式与源码文件都可以用{" "}
        <code className="rounded-3xs bg-tile-hover px-1 font-mono">var(--名称)</code> 引用。类型由值推断，分组取 <code className="font-mono">--</code>{" "}
        后第一段命名空间；输出为标准 CSS 自定义属性。
      </p>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-faint" />
        <Input
          value={filter}
          spellCheck={false}
          placeholder="搜索变量名、值、类型或分组…"
          aria-label="搜索变量"
          className="h-6.5 pl-7 text-ui-sm"
          onChange={(event) => setFilter(event.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Filter className="size-3 text-faint" />
        <select
          className="v2i-mini-select min-w-0 flex-1"
          aria-label="按分组筛选变量"
          value={groupFilter}
          onChange={(event) => setGroupFilter(event.target.value)}
        >
          <option value="all">全部分组（{groups.length}）</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.label}（{group.keys.length}）
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="ghost"
          title="从当前组件的默认状态提取声明为变量"
          disabled={!selection.active}
          onClick={() => setExtractOpen((open) => !open)}
        >
          <Wand2 className="size-3" /> 提取
        </Button>
        <Button
          size="sm"
          variant="ghost"
          title="复制标准 CSS 自定义属性"
          disabled={!allKeys.length}
          onClick={() => void copyText(cssAll, " :root CSS 变量")}
        >
          <Copy className="size-3" /> 复制 CSS
        </Button>
      </div>

      {cycles.length ? (
        <div className="v2i-cycle-box" role="alert">
          <span className="flex items-center gap-1 text-[10.5px] font-medium text-danger">
            <VariableIcon className="size-3" /> 检测到 {cycles.length} 组循环引用
          </span>
          {cycles.map((cycle, index) => (
            <div key={index} className="flex flex-wrap items-center gap-1">
              {cycle.map((key, keyIndex) => (
                <span key={`${key}-${keyIndex}`} className="inline-flex items-center gap-1">
                  <button type="button" className="v2i-link font-mono" onClick={() => focusKey(key)} title="定位这个变量">
                    {key}
                  </button>
                  <span className="text-[10px] text-danger">→</span>
                </span>
              ))}
              <code className="font-mono text-[10px] text-danger">{cycle[0]}</code>
            </div>
          ))}
          <span className="text-[10px] leading-relaxed text-faint">循环中的变量在浏览器里会失效（保持未解析）；请改掉其中一个引用。</span>
        </div>
      ) : null}

      {extractOpen ? (
        <ExtractPanel
          theme={theme}
          activeId={selection.active}
          readonly={readonly}
          onExtracted={(key) => {
            setOpenKey(key);
            setCollapsed((prev) => ({ ...prev, [variableGroup(key)]: false }));
          }}
        />
      ) : null}

      {Object.keys(variables).length === 0 ? (
        <EmptyHint>
          <span>还没有自定义变量</span>
          <span className="text-ui-2xs">在下面添加一个，或从当前组件「提取」已有声明。值支持颜色、长度、时长、字体与任意原生表达式。</span>
        </EmptyHint>
      ) : filteredKeys.length === 0 ? (
        <EmptyHint>没有匹配当前搜索 / 分组的变量</EmptyHint>
      ) : (
        <div className="flex flex-col gap-1.5">
          {filteredGroups.map((group) => {
            const open = Boolean(deferredFilter.trim()) || !collapsed[group.id];
            const limit = limits[group.id] ?? PAGE;
            const visible = group.keys.slice(0, limit);
            return (
              <div key={group.id} className="v2i-var-group">
                <div className="flex items-center gap-1.5 px-0.5">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1 text-left"
                    aria-expanded={open}
                    onClick={() => setCollapsed((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
                  >
                    {open ? <ChevronDown className="size-3 shrink-0 text-faint" /> : <ChevronRight className="size-3 shrink-0 text-faint" />}
                    <span className="truncate font-mono text-ui-2xs font-semibold text-ink-2">{group.label}</span>
                    <TinyBadge tone={group.id === "other" ? "muted" : "accent"}>{group.keys.length}</TinyBadge>
                  </button>
                </div>
                {open ? (
                  <div className="mt-1 flex flex-col gap-1">
                    {visible.map((key) => (
                      <VariableRow
                        key={key}
                        name={key}
                        value={variables[key] ?? ""}
                        variables={variables}
                        theme={theme}
                        refCount={refCounts[key] ?? 0}
                        cyclic={cyclicKeys.has(key)}
                        open={openKey === key}
                        readonly={readonly}
                        onToggleOpen={() => setOpenKey((current) => (current === key ? null : key))}
                        onFocusKey={focusKey}
                        registerRef={(node) => {
                          if (node) rowRefs.current.set(key, node);
                          else rowRefs.current.delete(key);
                        }}
                      />
                    ))}
                    {group.keys.length > visible.length ? (
                      <button
                        type="button"
                        className="v2i-link self-start px-1"
                        onClick={() => setLimits((prev) => ({ ...prev, [group.id]: visible.length + PAGE }))}
                      >
                        显示该组其余 {group.keys.length - visible.length} 个变量
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-1.5 rounded-sm border border-line bg-tile p-2">
        <span className="text-ui-xs font-semibold text-ink-2">新增变量</span>
        <div className="flex items-center gap-1">
          <Input
            value={newKey}
            spellCheck={false}
            placeholder="--my-color"
            aria-label="新变量名"
            disabled={readonly}
            className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setNewKey(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") addVariable();
            }}
          />
          <Input
            value={newValue}
            spellCheck={false}
            placeholder="#7fb0ff / 12px / 200ms"
            aria-label="新变量值"
            disabled={readonly}
            className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setNewValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") addVariable();
            }}
          />
          <Button size="icon-sm" aria-label="添加变量" disabled={readonly || !newKey.trim()} onClick={addVariable}>
            <Plus className="size-3.5" />
          </Button>
        </div>
        <span className="text-[10px] text-faint">
          推断类型：{newValue.trim() ? VARIABLE_TYPE_LABEL[addType] : "—"} · 分组{" "}
          {newKey.trim() ? `--${newKey.trim().replace(/^-+/, "").split("-")[0] || "other"}` : "按变量名前缀"}
        </span>
      </div>

      <div className="flex flex-col gap-1 rounded-sm border border-line bg-tile p-2">
        <button
          type="button"
          className="flex items-center gap-1 text-left text-ui-xs font-semibold text-ink-2"
          aria-expanded={cssOpen}
          onClick={() => setCssOpen((open) => !open)}
        >
          {cssOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
          输出 CSS 自定义属性
          <TinyBadge>{filteredKeys.length}</TinyBadge>
        </button>
        {cssOpen ? (
          <>
            <pre className="v2i-css-preview" aria-label="CSS 输出预览">
              {deferredFilter.trim() || groupFilter !== "all" ? cssFiltered : cssAll}
            </pre>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className="v2i-pill-btn" onClick={() => void copyText(cssAll, "全部 :root CSS 变量")}>
                <Copy className="size-2.5" /> 复制全部
              </button>
              {deferredFilter.trim() || groupFilter !== "all" ? (
                <button type="button" className="v2i-pill-btn" onClick={() => void copyText(cssFiltered, "筛选后的 :root CSS 变量")}>
                  <Copy className="size-2.5" /> 复制筛选（{filteredKeys.length}）
                </button>
              ) : null}
            </div>
            <span className="text-[10px] leading-relaxed text-faint">标准 CSS 自定义属性输出（按名称排序），可直接贴进任意样式表；不会包含明暗配对（见后续明暗方案）。</span>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ExtractPanel({
  theme,
  activeId,
  readonly,
  onExtracted,
}: {
  theme: ThemeV2;
  activeId: string | null;
  readonly: boolean;
  onExtracted: (key: string) => void;
}) {
  const catalog = useStudio((state) => state.catalog);
  const activeStates = useEffectiveSelection().states;
  const styles = useMemo(() => (activeId ? v2.effectiveStyles(theme, activeId, []) : {}), [theme, activeId]);
  const props = useMemo(() => Object.keys(styles).sort(), [styles]);
  const entry = activeId ? catalog.find((item) => item.id === activeId) : undefined;
  if (!activeId) {
    return (
      <div className="rounded-sm border border-dashed border-line-strong px-2 py-2 text-[10px] text-faint">
        先在画布或组件树选择一个组件，再把它的声明提取为变量。
      </div>
    );
  }
  return (
    <div className="v2i-extract-panel">
      <div className="flex items-center gap-1.5">
        <Wand2 className="size-3 text-faint" />
        <span className="text-ui-2xs font-medium text-ink-2">从 {entry?.label ?? activeId} 提取变量</span>
        <TinyBadge>{props.length}</TinyBadge>
        <span className="ml-auto text-[10px] text-faint">{activeStates.length ? `当前状态 ${activeStates.join("+")}；这里只列出默认状态` : "默认状态"}</span>
      </div>
      {props.length === 0 ? (
        <span className="text-[10px] text-faint">默认状态没有可提取的声明（含共享样式继承）。</span>
      ) : (
        <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
          {props.slice(0, 24).map((prop) => (
            <ExtractRow key={`${activeId}-${prop}`} property={prop} value={styles[prop] ?? ""} theme={theme} componentId={activeId} readonly={readonly} onExtracted={onExtracted} />
          ))}
          {props.length > 24 ? <span className="text-[10px] text-faint">仅显示前 24 条声明；其它可在「属性」行的来源面板里单独提取。</span> : null}
        </div>
      )}
    </div>
  );
}

function ExtractRow({
  property,
  value,
  theme,
  componentId,
  readonly,
  onExtracted,
}: {
  property: string;
  value: string;
  theme: ThemeV2;
  componentId: string;
  readonly: boolean;
  onExtracted: (key: string) => void;
}) {
  const [key, setKey] = useState(() => suggestVariableKey(componentId, property, theme.variables ?? {}));
  const isVarRef = /^var\(/.test(value.trim());
  return (
    <div className="flex items-center gap-1 rounded-3xs bg-tile px-1.5 py-1">
      <code className="w-28 flex-none truncate font-mono text-[10px] text-ink-2" title={property}>
        {property}
      </code>
      <code className="min-w-0 flex-1 truncate font-mono text-[10px] text-faint" title={value}>
        {value}
      </code>
      <DraftInput
        value={key}
        ariaLabel={`${property} 的变量名`}
        mono
        disabled={readonly}
        className="h-5.5 w-[112px] flex-none px-1 text-ui-2xs"
        onCommit={(next) => setKey(next)}
      />
      <button
        type="button"
        className="v2i-pill-btn flex-none"
        disabled={readonly || isVarRef}
        title={isVarRef ? "已经是变量引用" : "新建变量并把该声明替换为 var(--名称)"}
        onClick={() => {
          const created = extractVariable({
            keyName: key,
            owner: { kind: "rule", id: componentId, states: [], property, fallbackValue: value },
          });
          if (created) onExtracted(created);
        }}
      >
        提取
      </button>
    </div>
  );
}

function VariableRow({
  name,
  value,
  variables,
  theme,
  refCount,
  cyclic,
  open,
  readonly,
  onToggleOpen,
  onFocusKey,
  registerRef,
}: {
  name: string;
  value: string;
  variables: Styles;
  theme: ThemeV2;
  refCount: number;
  cyclic: boolean;
  open: boolean;
  readonly: boolean;
  onToggleOpen: () => void;
  onFocusKey: (key: string) => void;
  registerRef: (node: HTMLDivElement | null) => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState(name);
  const [colorOpen, setColorOpen] = useState(false);
  const binding = usePropertyBinding({ kind: "variable", key: name }, name);
  useEffect(() => setRenameDraft(name), [name]);

  const type = variableType(value, variables);
  const resolved = resolveVariableValue(name, variables);
  const aliasNames = collectVarNames(value);
  const colorValue = resolveColor(value, variables);
  const looksColor = type === "color" || Boolean(colorValue && (type === "alias" || (parseColor(value) !== null)));
  const numeric = parseNumeric(value);
  const numericKind = type === "duration" || type === "length" || type === "number";
  const numericSpec = numericKind
    ? {
        unit: numeric?.unit ?? (type === "duration" ? "ms" : ""),
        step: type === "duration" ? (numeric?.unit === "s" ? 0.05 : 10) : type === "number" ? 0.1 : 1,
        precision: type === "duration" && numeric?.unit === "ms" ? 0 : 2,
      }
    : undefined;

  const usages = useMemo(() => (open ? v2.variableUsages(theme, name) : []), [open, theme, name]);

  const commitRename = () => {
    const raw = renameDraft.trim();
    const next = raw.startsWith("--") ? raw : `--${raw.replace(/^-+/, "")}`;
    if (next === name || !next) {
      setRenameDraft(name);
      setRenaming(false);
      return;
    }
    studio().renameVariableKey(name, next);
    const check = studio().draft?.variables;
    if (check && Object.hasOwn(check, next)) {
      onFocusKey(next);
    }
    setRenaming(false);
  };

  const remove = () => {
    if (refCount > 0 && typeof window.confirm === "function") {
      if (!window.confirm(`变量 ${name} 被引用 ${refCount} 处。删除后引用会留在原处并产生诊断，仍要删除？`)) return;
    }
    studio().deleteVariable(name);
  };

  const lineInFile = (file: string, needle: string) => {
    const text = theme.files?.[file] ?? "";
    const index = text.indexOf(needle);
    if (index < 0) return 1;
    return text.slice(0, index).split("\n").length;
  };

  return (
    <div
      ref={registerRef}
      id={`v2i-var-${name}`}
      className={cn("v2i-var-row", open && "is-open", cyclic && "is-cycle")}
      data-variable={name}
    >
      <div className="group flex items-center gap-1.5 px-2 py-1">
        {looksColor ? (
          <ColorSwatch
            value={value}
            variables={variables}
            ariaLabel={`${name} 颜色`}
            active={colorOpen}
            disabled={readonly}
            title={`${value}${resolved.value && resolved.value !== value ? ` → ${resolved.value}` : ""}`}
            onClick={() => setColorOpen((current) => !current)}
          />
        ) : (
          <span className="v2i-type-chip" title={VARIABLE_TYPE_LABEL[type]}>
            {TYPE_SHORT[type]}
          </span>
        )}
        {renaming ? (
          <Input
            autoFocus
            value={renameDraft}
            spellCheck={false}
            aria-label="重命名变量"
            className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setRenameDraft(event.target.value)}
            onBlur={commitRename}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
              if (event.key === "Escape") {
                setRenameDraft(name);
                setRenaming(false);
                event.currentTarget.blur();
              }
            }}
          />
        ) : (
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left font-mono text-ui-2xs text-ink-2 hover:text-ink"
            title={`${name} · ${VARIABLE_TYPE_LABEL[type]}${resolved.value && resolved.value !== value ? ` = ${resolved.value}` : ""}（点击查看引用）`}
            aria-expanded={open}
            onClick={onToggleOpen}
          >
            {name}
          </button>
        )}

        {cyclic ? (
          <TinyBadge tone="danger" title={resolved.cycle ? `循环：${resolved.chain.join(" → ")}` : "循环依赖"}>
            循环
          </TinyBadge>
        ) : null}

        {numericKind && numericSpec && !renaming ? (
          <ScrubInput
            value={value}
            ariaLabel={`${name} 的值`}
            spec={numericSpec}
            disabled={readonly}
            className="v2i-var-value"
            inputClassName="h-6 text-ui-2xs"
            onStart={binding.start}
            onLive={binding.live}
            onCommit={binding.commit}
            onCancel={binding.cancel}
          />
        ) : (
          <DraftInput
            value={value}
            ariaLabel={`${name} 的值`}
            disabled={readonly || renaming}
            className="h-6 w-28 flex-none font-mono text-ui-2xs"
            onCommit={(next) => binding.commit(next)}
          />
        )}

        <button
          type="button"
          onClick={onToggleOpen}
          title={
            cyclic
              ? "循环依赖，点击查看引用"
              : refCount
                ? `被引用 ${refCount} 处，点击查看`
                : "没有被引用（新增变量未引用）"
          }
          className={cn(
            "h-4.5 shrink-0 rounded-full px-1.5 font-mono text-[10px] transition-colors",
            cyclic
              ? "bg-danger/15 text-danger"
              : refCount
                ? "bg-tile-deep text-ink-2 hover:bg-tile-hover"
                : "bg-warning/15 text-warning",
          )}
        >
          {refCount} 引用
        </button>
        <button
          type="button"
          aria-label={`重命名变量 ${name}`}
          title="重命名并同步所有 var() 引用"
          disabled={readonly}
          onClick={() => {
            setRenameDraft(name);
            setRenaming(true);
          }}
          className="v2i-icon-btn"
        >
          <Pencil className="size-2.5" />
        </button>
        <button
          type="button"
          aria-label={`删除变量 ${name}`}
          title="删除变量（引用会留在原处并产生诊断）"
          disabled={readonly}
          onClick={remove}
          className="v2i-icon-btn hover:!text-danger"
        >
          <Trash2 className="size-2.5" />
        </button>
      </div>

      {colorOpen && looksColor ? (
        <div className="v2i-special-panel">
          <ColorPanel
            value={value}
            variables={variables}
            fallback={resolved.value}
            compact
            title={`${name} 变量值`}
            onChange={(next) => binding.commit(next)}
            onClose={() => setColorOpen(false)}
            onJumpVariable={(key) => focusRightTab("vars", { variable: key })}
          />
        </div>
      ) : null}

      {open ? (
        <div className="flex flex-col gap-1 border-t border-line px-2 py-1.5">
          <div className="flex flex-wrap items-center gap-1 text-[10px]">
            <TinyBadge tone="muted">{VARIABLE_TYPE_LABEL[type]}</TinyBadge>
            <TinyBadge tone="muted">组 {variableGroup(name)}</TinyBadge>
            {aliasNames.length ? (
              <span className="min-w-0 flex-1 truncate font-mono text-faint" title={resolved.chain.join(" → ")}>
                {resolved.cycle
                  ? `循环：${resolved.chain.join(" → ")}`
                  : resolved.missing
                    ? "引用的变量未定义"
                    : `= ${resolved.value}`}
              </span>
            ) : null}
            {aliasNames.map((dep) => (
              <button key={dep} type="button" className="v2i-link font-mono" onClick={() => onFocusKey(dep)} title={`定位 ${dep}`}>
                {dep}
              </button>
            ))}
          </div>
          {usages.length === 0 ? (
            <span className="text-ui-2xs text-warning">还没有任何地方引用 {name}。</span>
          ) : (
            usages.map((usage, index) => {
              const ruleIndex = usage.kind === "component" ? Number(usage.path[1]) : -1;
              const rule = ruleIndex >= 0 ? v2.rulesOf(theme)[ruleIndex] : undefined;
              return (
                <button
                  key={`${usage.path.join(".")}-${index}`}
                  type="button"
                  className="flex items-center gap-1.5 rounded-3xs px-1 py-0.5 text-left text-ui-2xs text-ink-2 transition-colors hover:bg-tile-hover hover:text-ink"
                  title={`${usage.path.join(".")} · 点击定位`}
                  onClick={() => {
                    if (usage.kind === "component" && usage.id) {
                      studio().selectComponent(usage.id);
                      studio().setSelectedStates(rule?.states ?? []);
                      studio().locateComponent(usage.id);
                    } else if (usage.kind === "file" && usage.file) {
                      const needle = `var(${name}`;
                      studio().requestEditorJump(usage.file, lineInFile(usage.file, needle));
                    } else if (usage.kind === "shared" && usage.id) {
                      focusRightTab("shared", { shared: usage.id });
                    } else if (usage.kind === "variable" && usage.id) {
                      onFocusKey(usage.id);
                    } else if (usage.kind === "region" && usage.id) {
                      studio().selectLegacyRegion(usage.id);
                    }
                  }}
                >
                  <TinyBadge tone="muted">
                    {usage.kind === "component"
                      ? "组件"
                      : usage.kind === "shared"
                        ? "共享"
                        : usage.kind === "file"
                          ? "文件"
                          : usage.kind === "variable"
                            ? "变量"
                            : usage.kind === "region"
                              ? "区域"
                              : "其它"}
                  </TinyBadge>
                  <span className="min-w-0 flex-1 truncate">{usage.label}</span>
                  <span className="text-[10px] text-faint">定位</span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
