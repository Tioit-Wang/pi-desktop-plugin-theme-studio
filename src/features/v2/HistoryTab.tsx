import { ChevronRight, History, LoaderCircle, RefreshCw, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyHint, TinyBadge } from "@/features/v2/controls";
import * as v2 from "@/lib/v2-utils";
import { invoke } from '@/lib/bridge';
import { v2History } from "@/lib/v2-bridge";
import { RESTORE_SECTIONS } from "@/lib/v2-utils";
import type { HistoryEntry, ThemeV2 } from "@/lib/v2-types";
import { cn } from "@/lib/utils";
import { useStudio } from "@/store/studio-store";

export function HistoryTab() {
  const s = useStudio();
  const theme = s.draft;
  const [selected, setSelected] = useState<number | null>(null);
  const [sections, setSections] = useState<string[]>([]);
  useEffect(() => { setSelected(null); }, [s.active]);
  const selectedTheme = s.history.find(item => item.revision === selected)?.theme;
  useEffect(() => {
    if (selected === null || selectedTheme || !s.active) return;
    let stale = false;
    const id = s.active;
    void v2History(id, selected).then(([entry]) => {
      if (stale || useStudio.getState().active !== id) return;
      if (!entry?.theme || entry.revision !== selected) throw Error("快照内容缺失");
      useStudio.setState(state => ({ history: state.history.map(item =>
        item.revision === selected ? { ...item, theme: entry.theme } : item), historyError: "" }));
    }).catch(error => {
      if (!stale && useStudio.getState().active === id) useStudio.setState({ historyError: String(error) });
    });
    return () => { stale = true; };
  }, [s.active, selected, selectedTheme]);

  useEffect(() => {
    if (selected === null) return;
    const entry = s.history.find((item) => item.revision === selected);
    if (!entry) {
      setSelected(null);
      return;
    }
    if (entry.theme && theme) {
      const summary = v2.summarizeDiff(entry.theme, theme);
      setSections(
        RESTORE_SECTIONS.map((item) => item.key).filter((key) => (summary.sections[key] ?? 0) > 0),
      );
    } else {
      setSections([]);
    }
    // 只在选中快照变化时重置勾选，避免拖动时勾选被覆盖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, selectedTheme]);

  if (!theme) return <div className="p-3 text-ui-sm text-faint">正在读取主题…</div>;

  const selectedEntry = selected !== null ? s.history.find((item) => item.revision === selected) ?? null : null;

  return (
    <div className="flex flex-col gap-2 p-3">
      <div className="flex items-center gap-2">
        <span className="text-ui-xs font-semibold text-ink-2">版本历史</span>
        <span className="text-ui-2xs text-faint tabular-nums">{s.history.length} 个快照</span>
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          disabled={s.historyLoading}
          onClick={() => void s.refreshHistory()}
        >
          {s.historyLoading ? <LoaderCircle className="v2-spin size-3" /> : <RefreshCw className="size-3" />} 刷新
        </Button>
      </div>
      <p className="text-ui-2xs leading-relaxed text-faint">
        当前草稿 r{s.revision}
        {s.dirty ? "（有未保存改动）" : "（与已保存一致）"}。同步草稿会生成版本，保存会标记当前版本。可整体恢复或只恢复所选区块。
      </p>

      {s.historyError ? (
        <p className="rounded-sm border border-line bg-warning/10 px-2 py-1.5 text-ui-2xs text-warning">
          读取历史失败：{s.historyError}
        </p>
      ) : null}

      {s.history.length === 0 ? (
        <EmptyHint>
          <span>{s.historyLoading ? "正在读取版本快照…" : "还没有历史快照"}</span>
          <span className="text-ui-2xs">修改草稿后可在这里对比与恢复。</span>
        </EmptyHint>
      ) : (
        <div className="flex flex-col gap-1.5">
          {s.history.map((entry) => (
            <HistoryCard
              key={entry.revision}
              entry={entry}
              current={entry.revision === s.revision}
              theme={theme}
              selected={selected === entry.revision}
              sections={sections}
              onSections={setSections}
              onSelect={() => setSelected((value) => (value === entry.revision ? null : entry.revision))}
            />
          ))}
        </div>
      )}

      {selectedEntry?.aiGroup && <div className="rounded border border-line p-2 text-ui-xs">
        <div>同轮 AI 操作 · {s.history.filter(e => e.aiGroup === selectedEntry.aiGroup).reverse().map(e =>
          <button className="px-1 text-accent" key={e.revision} onClick={() => setSelected(e.revision)}>r{e.revision}</button>)}</div>
        <Button size="sm" disabled={!selectedEntry.canUndoGroup || s.syncing !== 'idle' || !!s.remoteUpdate} onClick={async () => {
          const id = s.active;
          try {
            await s.flushPatch();
            const live = useStudio.getState();
            if (live.active !== id || live.syncing !== 'idle' || live.remoteUpdate || live.revision !== s.revision) {
              s.setStatus('草稿版本已变化，请核对后再撤销', true); return;
            }
            await invoke('studio.v2', { action: 'undo', id, baseRevision: live.revision, group: selectedEntry.aiGroup });
            if (useStudio.getState().active === id) {
              await s.refreshV2('撤销整轮 AI 设计'); await s.refreshHistory();
            }
          } catch (error) { s.setStatus(`无法撤销此轮设计：${String(error)}`, true); }
        }}>撤销整轮 AI 设计</Button>
      </div>}
      {selectedEntry && selectedEntry.theme ? (
        <SelectiveRestore
          entry={selectedEntry}
          theme={theme}
          sections={sections}
          onToggle={(key) =>
            setSections((current) =>
              current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
            )
          }
        />
      ) : null}
    </div>
  );
}

function describeItem(item: v2.DiffEntry): string {
  const [section, a, b] = item.path;
  if (section === "files" && a && item.path.length === 2) {
    const before = typeof item.before === "string" ? item.before : "";
    const after = typeof item.after === "string" ? item.after : "";
    const beforeLines = before ? before.split("\n").length : 0;
    const afterLines = after ? after.split("\n").length : 0;
    return `文件 ${a} · 快照 ${beforeLines} 行 → 当前 ${afterLines} 行`;
  }
  if (section === "components" && a) {
    return `${a}${b ? `.${b}` : ""}`;
  }
  return `${item.path.join(".")}`;
}

function HistoryCard({
  entry,
  current,
  theme,
  selected,
  onSelect,
}: {
  entry: HistoryEntry;
  current: boolean;
  theme: ThemeV2;
  selected: boolean;
  sections: string[];
  onSections: (sections: string[]) => void;
  onSelect: () => void;
}) {
  const s = useStudio();
  const summary = useMemo(
    () => (entry.theme ? v2.summarizeDiff(entry.theme, theme) : null),
    [entry.theme, theme],
  );
  const restore = () => {
    if (typeof window.confirm === "function" && !window.confirm(`整体恢复到 r${entry.revision}？当前草稿会被替换（宿主会生成一个新版本）。`)) return;
    void s.restoreV2(entry.revision);
  };
  return (
    <div className={cn("rounded-sm border bg-tile", selected ? "border-line-strong" : "border-line")}>
      <div className="group flex items-center gap-1.5 px-2 py-1.5">
        <button
          type="button"
          aria-expanded={selected}
          aria-label={`查看 r${entry.revision} 快照`}
          onClick={onSelect}
          className="grid size-5 flex-none place-items-center rounded-3xs text-faint hover:bg-tile-hover hover:text-ink"
        >
          <ChevronRight className={cn("size-3 transition-transform duration-150", selected && "rotate-90")} />
        </button>
        <span className="flex-none rounded-2xs bg-tile-deep px-1.5 py-0.5 font-mono text-[10px] text-ink-2">
          r{entry.revision}
        </span>
        <button type="button" onClick={onSelect} className="min-w-0 flex-1 truncate text-left text-ui-sm text-ink-2 hover:text-ink">
          {entry.label || "快照"}
        </button>
        {current ? <TinyBadge tone="accent">当前</TinyBadge> : null}
        {summary ? (
          <TinyBadge tone={summary.count ? "warning" : "muted"} title="与当前草稿的差异数量">
            {summary.count ? `${summary.count} 处差异` : "相同"}
          </TinyBadge>
        ) : null}
        <span className="flex-none font-mono text-[10px] text-faint">{v2.formatTime(entry.savedAt)}</span>
        <button
          type="button"
          aria-label={`整体恢复到 r${entry.revision}`}
          title="整体恢复到这个快照"
          onClick={restore}
          className="grid size-5 flex-none place-items-center rounded-3xs text-faint transition-colors hover:bg-tile-hover hover:text-ink"
        >
          <RotateCcw className="size-3" />
        </button>
      </div>
      {selected ? (
        <div className="flex flex-col gap-1.5 border-t border-line px-2.5 py-2">
          {!entry.theme ? (
            <p className="text-ui-2xs leading-relaxed text-faint">
              {s.historyError || "正在读取快照…"}
            </p>
          ) : !summary || summary.count === 0 ? (
            <p className="text-ui-2xs text-faint">与当前草稿完全一致。</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1">
                {Object.entries(summary.sections).map(([section, count]) => (
                  <TinyBadge key={section}>
                    {RESTORE_SECTIONS.find((item) => item.key === section)?.label ?? section} {count}
                  </TinyBadge>
                ))}
              </div>
              <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto rounded-sm bg-tile-deep/50 p-1.5">
                {summary.items.slice(0, 40).map((item, index) => (
                  <div key={`${item.path.join(".")}-${index}`} className="flex flex-col gap-0.5 border-b border-line/60 pb-1 last:border-b-0 last:pb-0">
                    <span className="truncate font-mono text-[10px] text-ink-2" title={item.path.join(".")}>
                      {describeItem(item)}
                    </span>
                    <span className="truncate font-mono text-[10px] text-faint" title={v2.formatDiffValue(item.before, 200)}>
                      <span className="text-danger/80">−</span> {v2.formatDiffValue(item.before, 90)}
                    </span>
                    <span className="truncate font-mono text-[10px] text-faint" title={v2.formatDiffValue(item.after, 200)}>
                      <span className="text-success/90">+</span> {v2.formatDiffValue(item.after, 90)}
                    </span>
                  </div>
                ))}
              </div>
              {summary.items.length > 40 ? (
                <span className="text-[10px] text-faint">还有 {summary.items.length - 40} 处差异未列出</span>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function SelectiveRestore({
  entry,
  theme,
  sections,
  onToggle,
}: {
  entry: HistoryEntry;
  theme: ThemeV2;
  sections: string[];
  onToggle: (key: string) => void;
}) {
  const s = useStudio();
  if (!entry.theme) return null;
  const summary = v2.summarizeDiff(entry.theme, theme);
  const chosen = sections.filter((key) => (summary.sections[key] ?? 0) > 0);
  return (
    <div className="flex flex-col gap-1.5 rounded-sm border border-line-strong bg-tile p-2">
      <span className="text-ui-xs font-semibold text-ink-2">
        选择性恢复 · r{entry.revision} → 当前草稿
      </span>
      <div className="flex flex-col gap-1">
        {RESTORE_SECTIONS.map((item) => {
          const count = summary.sections[item.key] ?? 0;
          const checked = sections.includes(item.key) && count > 0;
          return (
            <label
              key={item.key}
              className={cn(
                "flex items-center gap-2 rounded-3xs px-1 py-0.5 text-ui-2xs",
                count ? "text-ink-2" : "text-faint",
              )}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!count}
                onChange={() => onToggle(item.key)}
                className="size-3 accent-[var(--ui-accent)]"
              />
              <span className="flex-1">{item.label}</span>
              <span className="font-mono text-[10px] text-faint">{count ? `${count} 处差异` : "无差异"}</span>
            </label>
          );
        })}
      </div>
      <Button
        size="sm"
        disabled={!chosen.length}
        onClick={() => {
          if (typeof window.confirm === "function" && !window.confirm(`从 r${entry.revision} 恢复所选区块：${chosen.map((key) => RESTORE_SECTIONS.find((item) => item.key === key)?.label ?? key).join("、")}？`)) return;
          void s.applySectionsFromHistory(entry, chosen);
        }}
      >
        <History className="size-3" /> 恢复所选区块（{chosen.length}）
      </Button>
      <p className="text-[10px] leading-relaxed text-faint">
        只覆盖选中的区块，其余保持当前草稿；恢复会作为一次草稿修改并自动同步，不会直接覆盖已保存版本。
      </p>
    </div>
  );
}
