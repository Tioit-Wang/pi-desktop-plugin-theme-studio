import { ClipboardPaste, Copy, RotateCcw, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyHint, InspectorSection, TinyBadge } from "@/features/v2/controls";
import { setDefaultStyleForMany, linkSharedForMany, resetComponents } from "@/features/v2/inspector/actions";
import { aggregateProperties, numericSpecFor, type MixedProperty } from "@/features/v2/inspector/analysis";
import { ColorPanel, ColorSwatch } from "@/features/v2/inspector/ColorEditor";
import { DraftInput } from "@/features/v2/inspector/DraftInput";
import { ScrubInput } from "@/features/v2/inspector/ScrubInput";
import { usePropertyBinding, type StyleTarget } from "@/features/v2/inspector/usePropertyBinding";
import { COMMON_PROPERTIES, type ThemeV2 } from "@/lib/v2-types";
import * as v2 from "@/lib/v2-utils";
import { useStudio } from "@/store/studio-store";
import { cn } from "@/lib/utils";

const studio = () => useStudio.getState();

export type MultiSelectionProps = {
  theme: ThemeV2;
  ids: string[];
  primary: string | null;
};

/** 多选：显示混合值，批量修改走一次 mutate = 一步撤销。 */
export function MultiSelection({ theme, ids, primary }: MultiSelectionProps) {
  const styleClipboard = useStudio((state) => state.styleClipboard);
  const catalog = useStudio((state) => state.catalog);
  const sharedNames = Object.keys(theme.shared ?? {}).sort();
  const readonly = Boolean(theme.builtin);
  const [property, setProperty] = useState("");
  const [value, setValue] = useState("");
  const [bulkShared, setBulkShared] = useState("");

  const items = useMemo(
    () => ids.map((id) => ({ id, styles: v2.effectiveStyles(theme, id, []) })),
    [theme, ids],
  );
  const mixed = useMemo(() => aggregateProperties(items), [items]);

  const applyBulk = () => {
    const prop = v2.normalizePropertyName(property);
    if (!prop || !v2.isValidPropertyName(prop)) {
      studio().setStatus(`属性名不合法：${property}`, true, { toast: true });
      return;
    }
    if (setDefaultStyleForMany(ids, prop, value)) setValue("");
  };

  const labelOf = (id: string) => catalog.find((item) => item.id === id)?.label ?? id;

  return (
    <div className="flex flex-col gap-2.5 p-3">
      <div className="flex items-center gap-2">
        <b className="text-ui-md font-semibold">已选 {ids.length} 个组件</b>
        <TinyBadge tone="accent">多选</TinyBadge>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" onClick={() => studio().clearSelection()}>
          清除
        </Button>
      </div>

      <div className="v2i-multi-list">
        {ids.map((id) => {
          const count = v2.rulesForComponent(theme, id).length;
          return (
            <div
              key={id}
              className={cn(
                "flex h-7 items-center gap-2 rounded-xs border px-2",
                primary === id ? "border-line-strong bg-tile-deep" : "border-transparent bg-tile",
              )}
            >
              <button
                type="button"
                className="min-w-0 flex-1 truncate text-left text-ui-sm"
                onClick={() => studio().setPrimary(id)}
                title={`设为主动组件 · ${id}`}
              >
                {labelOf(id)}
              </button>
              <span className="font-mono text-[10px] text-faint">{count} 规则</span>
              <button
                type="button"
                aria-label={`从多选中移除 ${id}`}
                onClick={() => studio().selectComponent(id, { toggle: true })}
                className="v2i-icon-btn"
              >
                <X className="size-2.5" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" onClick={() => studio().copyStyles()}>
          <Copy className="size-3" /> 复制样式
        </Button>
        <Button size="sm" disabled={!styleClipboard} onClick={() => studio().pasteStyles()}>
          <ClipboardPaste className="size-3" /> 粘贴样式
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={readonly}
          onClick={() => {
            if (typeof window.confirm === "function" && !window.confirm(`重置这 ${ids.length} 个组件的全部样式？（一步可撤销）`)) return;
            resetComponents(ids);
          }}
        >
          <RotateCcw className="size-3" /> 重置所选
        </Button>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="flex-none text-[10px] text-faint">共享样式</span>
        <select
          aria-label="批量关联共享样式（默认状态）"
          className="v2i-mini-select min-w-0 flex-1"
          value={bulkShared}
          disabled={readonly}
          onChange={(event) => {
            const name = event.target.value;
            setBulkShared("");
            linkSharedForMany(ids, name || null);
          }}
        >
          <option value="">未关联 / 解除关联</option>
          {sharedNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <InspectorSection title="混合值（默认状态）" count={mixed.length} defaultOpen>
        {mixed.length === 0 ? (
          <div className="px-3 pb-1">
            <EmptyHint>
              <span>选中的组件在默认状态还没有任何样式声明</span>
              <span className="text-ui-2xs">在下方批量设置属性即可一次写入并一步撤销。</span>
            </EmptyHint>
          </div>
        ) : (
          <div className="v2i-mixed-list">
            {mixed.map((item) => (
              <MixedValueRow key={item.property} item={item} ids={ids} labels={Object.fromEntries(ids.map((id) => [id, labelOf(id)]))} disabled={readonly} />
            ))}
          </div>
        )}
        <p className="px-3 pt-1 text-ui-2xs leading-relaxed text-faint">
          显示各组件默认状态的实际生效值；相同值可直接编辑，不同值显示为「混合」，输入或拖动后统一写入所有选中组件的本地声明（一次撤销）。清除只移除本地声明，不删除共享样式。
        </p>
      </InspectorSection>

      <InspectorSection title="批量添加 / 设置属性（默认状态）" defaultOpen={false}>
        <div className="flex items-center gap-1 px-3 pt-1">
          <Input
            value={property}
            list="v2-common-properties"
            spellCheck={false}
            placeholder="属性，如 background-color"
            aria-label="批量属性名"
            disabled={readonly}
            className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setProperty(event.target.value)}
          />
          <Input
            value={value}
            spellCheck={false}
            placeholder="值（留空清除）"
            aria-label="批量属性值"
            disabled={readonly}
            className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") applyBulk();
            }}
          />
          <Button size="sm" disabled={readonly || !property.trim()} onClick={applyBulk}>
            应用
          </Button>
        </div>
        <datalist id="v2-common-properties">
          {COMMON_PROPERTIES.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
        <p className="px-3 pt-1 text-ui-2xs leading-relaxed text-faint">
          批量写入每个组件的默认状态；各自已有的状态规则不受影响。逐项编辑请在只选一个组件时进行。
        </p>
      </InspectorSection>
    </div>
  );
}

function MixedValueRow({
  item,
  ids,
  labels,
  disabled,
}: {
  item: MixedProperty;
  ids: string[];
  labels: Record<string, string>;
  disabled?: boolean;
}) {
  const target: StyleTarget = { kind: "multi", ids };
  const binding = usePropertyBinding(target, item.property);
  const [colorOpen, setColorOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const defined = item.values.filter((entry): entry is { id: string; value: string } => entry.value !== undefined);
  const distinct = [...new Set(defined.map((entry) => entry.value))];
  const firstValue = defined[0]?.value ?? "";
  const spec = numericSpecFor(item.property);
  const isNumeric = Boolean(spec);

  return (
    <div className="v2i-prop" data-property={item.property}>
      <div className={cn("v2i-row", isNumeric && "v2i-row-numeric")}>
        <span className={cn("v2i-label", item.mixed ? "text-muted" : "text-ink-2")} title={item.property}>
          {item.property}
        </span>
        <span className="flex min-w-0 items-center gap-1">
          {item.color ? (
            <ColorSwatch
              value={item.mixed ? firstValue : item.common ?? ""}
              ariaLabel={`${item.property} 批量颜色`}
              active={colorOpen}
              disabled={disabled}
              onClick={() => setColorOpen((open) => !open)}
            />
          ) : null}
          {item.mixed ? (
            <button
              type="button"
              className="v2i-link flex-none"
              aria-expanded={expanded}
              title="查看各组件当前值"
              onClick={() => setExpanded((value) => !value)}
            >
              混合
            </button>
          ) : null}
          {isNumeric && spec ? (
            <ScrubInput
              value={item.mixed ? "" : item.common ?? ""}
              ariaLabel={item.property}
              spec={spec}
              fallbackValue={firstValue}
              placeholder={item.mixed ? `混合（${distinct.length} 个值）` : "未设置"}
              disabled={disabled}
              labelClassName="v2i-box-side-label"
              className="min-w-0 flex-1"
              onStart={binding.start}
              onLive={binding.live}
              onCommit={binding.commit}
              onCancel={binding.cancel}
            />
          ) : (
            <DraftInput
              value={item.mixed ? "" : item.common ?? ""}
              ariaLabel={`${item.property} 批量值`}
              placeholder={item.mixed ? `混合（${distinct.length} 个值）` : "未设置"}
              disabled={disabled}
              className="h-6 min-w-0 flex-1 border-transparent bg-transparent px-1.5 text-ui-2xs hover:bg-tile-hover"
              onCommit={(next) => binding.commit(next)}
            />
          )}
          {item.mixed ? (
            <span className="max-w-[42%] flex-none truncate font-mono text-[10px] text-faint" title={distinct.join(" · ")}>
              {distinct.slice(0, 2).join(" / ")}
              {distinct.length > 2 ? ` +${distinct.length - 2}` : ""}
            </span>
          ) : null}
          {defined.length ? (
            <button
              type="button"
              className="v2i-icon-btn hover:!text-danger"
              aria-label={`清除所有组件的 ${item.property} 本地声明`}
              title="清除所有组件的本地声明（保留共享）"
              disabled={disabled}
              onClick={() => binding.commit("")}
            >
              <X className="size-2.5" />
            </button>
          ) : null}
        </span>
      </div>

      {item.mixed && expanded ? (
        <div className="v2i-mixed-detail">
          {item.values.map((entry) => (
            <div key={entry.id} className="flex items-center gap-1.5 text-[10px]">
              <span className="min-w-0 flex-1 truncate text-faint" title={entry.id}>
                {labels[entry.id] ?? entry.id}
              </span>
              <code className="max-w-[60%] flex-none truncate font-mono text-ink-2" title={entry.value ?? "未设置"}>
                {entry.value ?? "—"}
              </code>
            </div>
          ))}
        </div>
      ) : null}

      {colorOpen ? (
        <div className="v2i-special-panel">
          <ColorPanel
            value={item.mixed ? firstValue : item.common ?? ""}
            fallback={firstValue}
            compact
            title={item.property}
            onChange={(next) => binding.commit(next)}
            onClose={() => setColorOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
