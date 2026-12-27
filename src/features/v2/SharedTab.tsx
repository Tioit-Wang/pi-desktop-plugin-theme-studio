import { ChevronRight, Link2, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyHint, InspectorSection, TinyBadge } from "@/features/v2/controls";
import {
  createSharedFromRule,
  extractVariable,
  focusRightTab,
  promoteOverrideToShared,
  removeLocalOverride,
} from "@/features/v2/inspector/actions";
import { buildVariablesMap, collectColorCandidates, type Styles } from "@/features/v2/inspector/analysis";
import { useInspectorBridge } from "@/features/v2/inspector/bridge";
import { BoundPropertyRow } from "@/features/v2/inspector/PropertyRow";
import { useEffectiveSelection } from "@/features/v2/inspector/useSelection";
import { COMMON_PROPERTIES, type ThemeV2 } from "@/lib/v2-types";
import * as v2 from "@/lib/v2-utils";
import { useStudio } from "@/store/studio-store";
import { cn } from "@/lib/utils";

const studio = () => useStudio.getState();

export function SharedTab() {
  const theme = useStudio((state) => state.draft);
  const inspectData = useStudio((state) => state.inspect.data);
  const catalog = useStudio((state) => state.catalog);
  const sharedFocus = useInspectorBridge((state) => state.shared);
  const focusNonce = useInspectorBridge((state) => state.nonce);
  const selection = useEffectiveSelection();
  const [query, setQuery] = useState("");
  const [newSharedName, setNewSharedName] = useState("");
  const cardRefs = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    if (!sharedFocus) return;
    const node = cardRefs.current.get(sharedFocus);
    if (node) node.scrollIntoView({ block: "nearest" });
  }, [sharedFocus, focusNonce]);
  const variablesMap = useMemo(() => (theme ? buildVariablesMap(theme, inspectData) : {}), [theme, inspectData]);
  const candidates = useMemo(() => (theme ? collectColorCandidates(theme, inspectData) : []), [theme, inspectData]);

  if (!theme) return <div className="p-3 text-ui-sm text-faint">正在读取主题…</div>;
  const shared = theme.shared ?? {};
  const names = Object.keys(shared).sort();
  const needle = query.trim().toLowerCase();
  const filtered = names.filter((name) => {
    if (!needle) return true;
    if (name.toLowerCase().includes(needle)) return true;
    if (Object.entries(shared[name] ?? {}).some(([prop, value]) => `${prop} ${value}`.toLowerCase().includes(needle))) return true;
    return v2.sharedUsage(theme, name).some((rule) => rule.id.toLowerCase().includes(needle));
  });
  const activeId = selection.active;
  const activeStates = selection.states;
  const activeRule = activeId ? v2.findRule(theme, activeId, activeStates) : undefined;
  const extractable = Boolean(activeRule && Object.keys(activeRule.styles ?? {}).length > 0);

  const extractFromActive = () => {
    if (!activeId) return;
    const name = createSharedFromRule(activeId, activeStates, newSharedName);
    if (name) {
      setNewSharedName("");
      useInspectorBridge.getState().focusShared(name);
    }
  };

  return (
    <div className="v2i-root v2i-stagger flex flex-col gap-2 p-3">
      <p className="text-ui-2xs leading-relaxed text-faint">
        共享样式是一组可复用的声明；组件在「属性」里关联后自动继承，本地声明可覆盖它。解除关联或删除共享样式时，当前样式会并入组件自身，外观不变。修改共享声明会同步所有引用组件。
      </p>

      <div className="v2i-shared-toolbar">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-faint" />
          <Input
            value={query}
            spellCheck={false}
            placeholder="搜索共享样式、声明或组件…"
            aria-label="搜索共享样式"
            className="h-6.5 pl-7 text-ui-sm"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button size="sm" onClick={() => studio().createShared()}>
          <Plus className="size-3" /> 新建
        </Button>
      </div>

      <div className="v2i-extract-box">
        <div className="flex items-center gap-1.5">
          <span className="text-ui-2xs font-medium text-ink-2">从当前组件提取共享样式</span>
          {activeId ? (
            <code className="min-w-0 flex-1 truncate text-right font-mono text-[10px] text-faint" title={activeId}>
              {activeId}
              {activeStates.length ? ` · ${activeStates.join("+")}` : ""}
            </code>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <Input
            value={newSharedName}
            spellCheck={false}
            placeholder="新共享样式名称（留空自动 shared-N）"
            aria-label="新共享样式名称"
            className="h-6.5 min-w-0 flex-1 text-ui-2xs"
            onChange={(event) => setNewSharedName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && extractable) extractFromActive();
            }}
          />
          <Button size="sm" disabled={!extractable} title={extractable ? "把当前状态的全部本地声明移入新共享样式并关联" : "先选择一个有本地声明的组件"} onClick={extractFromActive}>
            提取
          </Button>
        </div>
        <span className="text-[10px] leading-relaxed text-faint">
          {activeId
            ? extractable
              ? "把当前状态的本地声明整体提取为一个共享样式并自动关联（一步可撤销）。"
              : "当前选中组件 / 状态还没有本地声明可提取；先在「属性」里设置属性。"
            : "先在画布、组件树或「属性」中选择一个组件。"}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-ui-xs font-semibold text-ink-2">共享样式</span>
        <span className="text-ui-2xs text-faint tabular-nums">
          {filtered.length}
          {needle ? ` / ${names.length}` : ""}
        </span>
      </div>

      {names.length === 0 ? (
        <EmptyHint>
          <span>还没有共享样式</span>
          <span className="text-ui-2xs">新建后可在组件属性里关联，或从当前组件提取；例如卡片底色 / 圆角。</span>
        </EmptyHint>
      ) : filtered.length === 0 ? (
        <EmptyHint>
          <span>没有匹配「{query}」的共享样式</span>
          <span className="text-ui-2xs">可搜索名称、声明属性值或关联组件 id。</span>
        </EmptyHint>
      ) : (
        filtered.map((name) => (
          <SharedCard
            key={name}
            theme={theme}
            name={name}
            variables={variablesMap}
            candidates={candidates}
            catalog={catalog}
            focused={sharedFocus === name}
            focusNonce={focusNonce}
            registerRef={(node) => {
              if (node) cardRefs.current.set(name, node);
              else cardRefs.current.delete(name);
            }}
          />
        ))
      )}
    </div>
  );
}

type SharedCardProps = {
  theme: ThemeV2;
  name: string;
  variables: Record<string, string>;
  candidates: ReturnType<typeof collectColorCandidates>;
  catalog: Array<{ id: string; label: string }>;
  focused: boolean;
  focusNonce: number;
  registerRef: (node: HTMLDivElement | null) => void;
};

function SharedCard({ theme, name, variables, candidates, catalog, focused, focusNonce, registerRef }: SharedCardProps) {
  const [open, setOpen] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState(name);
  const [newProp, setNewProp] = useState("");
  const [newValue, setNewValue] = useState("");
  const [openOverrides, setOpenOverrides] = useState<string | null>(null);
  const lastNonce = useRef(focusNonce);
  useEffect(() => setRenameDraft(name), [name]);
  useEffect(() => {
    if (focused && lastNonce.current !== focusNonce) {
      lastNonce.current = focusNonce;
      setOpen(true);
    }
  }, [focused, focusNonce]);

  const styles: Styles = theme.shared?.[name] ?? {};
  const users = v2.sharedUsage(theme, name);
  const props = Object.keys(styles).sort();
  const readonly = Boolean(theme.builtin);
  const target = { kind: "shared" as const, name };

  const labelOf = (id: string) => catalog.find((item) => item.id === id)?.label ?? id;

  const add = () => {
    const prop = v2.normalizePropertyName(newProp);
    if (!prop || !v2.isValidPropertyName(prop)) {
      studio().setStatus(`属性名不合法：${newProp}`, true, { toast: true });
      return;
    }
    studio().setSharedStyle(name, prop, newValue);
    setNewProp("");
    setNewValue("");
  };

  return (
    <div ref={registerRef} className={cn("v2i-shared-card", focused && "is-focused")} data-shared={name}>
      <div className="group flex items-center gap-1.5 px-2 py-1.5">
        <button
          type="button"
          aria-expanded={open}
          aria-label={`展开或折叠共享样式 ${name}`}
          onClick={() => setOpen((value) => !value)}
          className="v2i-icon-btn"
        >
          <ChevronRight className={cn("size-3 transition-transform duration-150", open && "rotate-90")} />
        </button>
        {renaming ? (
          <Input
            autoFocus
            value={renameDraft}
            spellCheck={false}
            aria-label="重命名共享样式"
            className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setRenameDraft(event.target.value)}
            onBlur={() => {
              const next = renameDraft.trim();
              if (next && next !== name) studio().renameShared(name, next);
              setRenaming(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") {
                setRenameDraft(name);
                setRenaming(false);
              }
            }}
          />
        ) : (
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left font-mono text-ui-sm text-ink hover:underline"
            title={`${name} · 点击重命名`}
            disabled={readonly}
            onClick={() => {
              setRenameDraft(name);
              setRenaming(true);
            }}
          >
            {name}
          </button>
        )}
        <TinyBadge tone={users.length ? "accent" : "muted"} title="关联这个共享样式的组件规则数">
          <Link2 className="mr-0.5 size-2.5" /> {users.length}
        </TinyBadge>
        <TinyBadge title={`${props.length} 条声明`}>{props.length} 声明</TinyBadge>
        <button
          type="button"
          aria-label={`删除共享样式 ${name}`}
          title="删除共享样式（引用它的组件会先解除关联并保留外观）"
          disabled={readonly}
          onClick={() => {
            if (users.length && typeof window.confirm === "function" && !window.confirm(`删除共享样式「${name}」？${users.length} 个组件的引用会先解除关联并保留当前外观。`)) return;
            studio().deleteShared(name);
          }}
          className="v2i-icon-btn hover:!text-danger"
        >
          <Trash2 className="size-2.5" />
        </button>
      </div>

      {open ? (
        <div className="flex flex-col gap-1 border-t border-line pt-1.5">
          {users.length ? (
            <div className="flex flex-col gap-1 px-3">
              <span className="text-[10px] text-faint">使用它的组件（点击定位；本地声明会覆盖共享值）</span>
              {users.map((rule, index) => {
                const key = `${rule.id}|${v2.statesKey(rule.states)}|${index}`;
                const localEntries = Object.entries(rule.styles ?? {}).filter(([prop, val]) => sharedValueDiffers(styles, prop, val));
                const expanded = openOverrides === key;
                return (
                  <div key={key} className="flex flex-col gap-1 rounded-3xs bg-tile px-1.5 py-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="min-w-0 flex-1 truncate text-left text-ui-2xs text-ink-2 hover:underline"
                        title={`定位到 ${rule.id}${rule.states?.length ? ` · ${rule.states.join("+")}` : ""}`}
                        onClick={() => {
                          studio().selectComponent(rule.id);
                          studio().setSelectedStates(rule.states ?? []);
                          studio().locateComponent(rule.id);
                        }}
                      >
                        {labelOf(rule.id)}
                        {rule.states?.length ? ` · ${rule.states.join("+")}` : " · 默认"}
                      </button>
                      {rule.kind ? <TinyBadge>kind {rule.kind}</TinyBadge> : null}
                      {localEntries.length ? (
                        <button
                          type="button"
                          className="v2i-badge-btn"
                          aria-expanded={expanded}
                          title="查看并处理本地覆盖"
                          onClick={() => setOpenOverrides(expanded ? null : key)}
                        >
                          <TinyBadge tone="warning">覆盖 {localEntries.length}</TinyBadge>
                        </button>
                      ) : (
                        <span className="text-[10px] text-faint">完全继承</span>
                      )}
                    </div>
                    {expanded ? (
                      <div className="flex flex-col gap-1 border-t border-line pt-1">
                        {localEntries.map(([prop, value]) => (
                          <div key={prop} className="flex flex-col gap-0.5 text-[10px]">
                            <div className="flex items-center gap-1">
                              <code className="min-w-0 flex-1 truncate font-mono text-ink-2" title={prop}>
                                {prop}
                              </code>
                              <button
                                type="button"
                                className="v2i-link flex-none"
                                title="把本地值写回共享样式，并移除这个本地覆盖"
                                disabled={readonly}
                                onClick={() => promoteOverrideToShared(name, prop, value, { id: rule.id, states: rule.states ?? [] })}
                              >
                                提升到共享
                              </button>
                              <button
                                type="button"
                                className="v2i-link flex-none"
                                title="删除本地声明，恢复继承共享值"
                                disabled={readonly}
                                onClick={() => removeLocalOverride(rule.id, rule.states ?? [], prop)}
                              >
                                移除覆盖
                              </button>
                            </div>
                            <div className="flex items-center gap-1 font-mono text-faint">
                              <span className="min-w-0 flex-1 truncate" title={styles[prop] ?? ""}>
                                共享 {styles[prop] ?? "（无）"}
                              </span>
                              <span>→</span>
                              <span className="min-w-0 flex-1 truncate text-right text-ink-2" title={value}>
                                本地 {value}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="px-3 text-[10px] text-faint">还没有组件关联这个共享样式。可在组件「属性」的共享样式下拉里选择，或在多选中批量关联。</p>
          )}

          <InspectorSection title="声明" count={props.length} defaultOpen>
            {props.length === 0 ? (
              <p className="px-3 pb-1 text-ui-2xs text-faint">还没有声明，在下面添加。</p>
            ) : (
              props.map((prop) => (
                <BoundPropertyRow
                  key={prop}
                  target={target}
                  property={prop}
                  value={styles[prop] ?? ""}
                  variables={variables}
                  candidates={candidates}
                  theme={theme}
                  disabled={readonly}
                  defaultOpenEditor={false}
                  onJumpVariable={(key) => focusRightTab("vars", { variable: key })}
                  onExtract={(keyName) =>
                    extractVariable({
                      keyName,
                      owner: { kind: "shared", name, property: prop },
                    })
                  }
                />
              ))
            )}
            <div className="flex items-center gap-1 px-3 pt-1.5">
              <Input
                value={newProp}
                list={`shared-props-${name}`}
                spellCheck={false}
                placeholder="属性"
                aria-label={`${name} 新增属性名`}
                disabled={readonly}
                className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
                onChange={(event) => setNewProp(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") add();
                }}
              />
              <Input
                value={newValue}
                spellCheck={false}
                placeholder="值"
                aria-label={`${name} 新增属性值`}
                disabled={readonly}
                className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
                onChange={(event) => setNewValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") add();
                }}
              />
              <Button size="icon-sm" aria-label="添加声明" disabled={readonly || !newProp.trim()} onClick={add}>
                <Plus className="size-3.5" />
              </Button>
            </div>
            <datalist id={`shared-props-${name}`}>
              {COMMON_PROPERTIES.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </InspectorSection>
        </div>
      ) : null}
    </div>
  );
}

function sharedValueDiffers(shared: Styles, property: string, localValue: string): boolean {
  const sharedValue = shared[property];
  if (sharedValue === undefined) return true;
  return sharedValue.trim() !== localValue.trim();
}
