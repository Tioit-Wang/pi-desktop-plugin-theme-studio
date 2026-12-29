import { Braces, Check, Crosshair, FileCode2, GitCompareArrows, Layers, Lock, Pencil, Plus, Search, ShieldCheck, Trash2, Unlock, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { openSearchPanel } from "@codemirror/search";
import type { EditorView } from "@codemirror/view";
import type { Diagnostic as CmDiagnostic } from "@codemirror/lint";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CodeDiff, CodeEditor } from "@/features/v2/CodeEditor";
import { EmptyHint, TinyBadge } from "@/features/v2/controls";
import {
  declarationList,
  isImportedFileLocked,
  parseCss,
  sourceInfo,
  updateCssDeclaration,
  upsertCssDeclaration,
  withSourceLock,
  type DeclarationSummary,
} from "../../../lib/v2/source.mjs";
import {
  attachPair,
  detachPair,
  mirrorAsCounterpart,
  pairBaseOf,
  pairInfo,
  updateVariant,
  variantTheme,
} from "../../../lib/v2/pairing.mjs";
import * as v2 from "@/lib/v2-utils";
import type { ThemeV2 } from "@/lib/v2-types";
import type { ThemeBase } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useStudio } from "@/store/studio-store";

function orderFiles(files: Record<string, string>, first: string): string[] {
  return Object.keys(files).sort((a, b) => {
    if (a === first) return -1;
    if (b === first) return 1;
    return 0;
  });
}

function SafeDeclarationEditor({
  item,
  locked,
  onCommit,
}: {
  item: DeclarationSummary;
  locked: boolean;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(item.value);
  useEffect(() => {
    setDraft(item.value);
  }, [item.id, item.value]);
  const commit = () => {
    const next = draft.trim();
    if (!next || next === item.value) {
      setDraft(item.value);
      return;
    }
    onCommit(next);
  };
  return (
    <div className="flex flex-col gap-0.5 border-b border-line px-2 py-1 last:border-b-0">
      <div className="flex items-center gap-1 text-[10px] text-faint">
        <span className="min-w-0 flex-1 truncate font-mono" title={item.selector}>
          {item.selector}
        </span>
        <span className="flex-none tabular-nums">行 {item.line}</span>
      </div>
      <div className="flex items-center gap-1">
        <span
          className="w-[84px] flex-none truncate font-mono text-[10px] text-ink-2"
          title={`${item.property}${item.important ? " !important" : ""}`}
        >
          {item.property}
          {item.important ? " !" : ""}
        </span>
        <Input
          value={draft}
          spellCheck={false}
          aria-label={`编辑 ${item.selector} 的 ${item.property}`}
          title={locked ? "底稿已锁定：修改会写入 overrides.css 覆盖层" : "修改这条声明的值，其他源码保持原样"}
          className="h-5.5 min-w-0 flex-1 px-1.5 font-mono text-ui-2xs"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              commit();
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              setDraft(item.value);
              event.currentTarget.blur();
            }
          }}
        />
        {locked ? (
          <Lock className="size-3 flex-none text-faint" aria-label="写入覆盖层" />
        ) : null}
      </div>
    </div>
  );
}

export function CodeTab() {
  const s = useStudio();
  const theme = s.draft;
  const viewRef = useRef<EditorView | null>(null);
  const [diffOpen, setDiffOpen] = useState(false);
  const [sourceDiffOpen, setSourceDiffOpen] = useState(false);
  const [safeOpen, setSafeOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addName, setAddName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [viewBase, setViewBase] = useState<ThemeBase | null>(null);

  const pair = theme ? pairInfo<ThemeV2>(theme) : null;
  const bases: ThemeBase[] = theme
    ? [theme.base, ...(pair?.paired && pair.counterpartBase ? [pair.counterpartBase] : [])]
    : [];
  const targetBase: ThemeBase = theme
    ? viewBase && bases.includes(viewBase)
      ? viewBase
      : theme.base
    : "dark";
  const displayTheme: ThemeV2 | null = theme
    ? targetBase === theme.base
      ? theme
      : variantTheme<ThemeV2>(theme, targetBase)
    : null;
  const savedTheme = s.saved;
  const savedDisplay: ThemeV2 | null = savedTheme
    ? targetBase === savedTheme.base
      ? savedTheme
      : variantTheme<ThemeV2>(savedTheme, targetBase)
    : null;

  const files = displayTheme?.files ?? {};
  const source = displayTheme ? sourceInfo(displayTheme) : null;
  const first = source?.file ?? "imported.css";
  const names = useMemo(() => orderFiles(files, first), [files, first]);
  const activeFile = s.activeFile && names.includes(s.activeFile) ? s.activeFile : (names[0] ?? "");
  const value = activeFile ? (files[activeFile] ?? "") : "";
  const savedValue = savedDisplay?.files?.[activeFile] ?? "";
  const dirty = value !== savedValue;

  const fixedFile = Boolean(source?.missing || (activeFile === first && (source?.hasOriginal || source?.explicit)));
  const locked = Boolean(displayTheme && activeFile && isImportedFileLocked(displayTheme, activeFile));
  const viewingSourceDiff = sourceDiffOpen && Boolean(source?.originalCss != null) && activeFile === source?.file;
  const anyDiff = diffOpen || viewingSourceDiff;

  const parsedCss = useMemo(() => {
    try {
      return parseCss(value);
    } catch {
      return { rules: [], declarations: [], opaque: [], length: value.length };
    }
  }, [value]);
  const safeItems = useMemo(() => declarationList(value), [value]);
  const lockedSafeItems = useMemo(() => {
    if (!locked) return safeItems;
    const overrideName = "overrides.css";
    const overrides = declarationList(files[overrideName] ?? "");
    if (!overrides.length) return safeItems;
    return safeItems.map((item) => {
      const match = [...overrides].reverse().find((entry) => entry.selector === item.selector && entry.property === item.property);
      return match ? { ...item, value: match.value } : item;
    });
  }, [safeItems, locked, files]);
  const opaqueCount = parsedCss.opaque.length;

  const variables = useMemo(() => Object.keys(displayTheme?.variables ?? {}), [displayTheme?.variables]);
  const selectors = useMemo(
    () => [...new Set(s.catalog.map((entry) => entry.selector).filter(Boolean))],
    [s.catalog],
  );
  const diagnostics = useMemo(() => {
    if (!displayTheme || !activeFile) return [];
    const probe: ThemeV2 = { ...displayTheme, files: { [activeFile]: value } };
    return v2.localFileDiagnostics(probe);
  }, [displayTheme, activeFile, value]);
  const lintText = (text: string): CmDiagnostic[] => {
    if (!displayTheme || !activeFile) return [];
    const probe: ThemeV2 = { ...displayTheme, files: { [activeFile]: text } };
    return v2.localFileDiagnostics(probe).map((item) => ({
      from: Math.max(0, Math.min(text.length, item.from ?? 0)),
      to: Math.max((item.from ?? 0) + 1, Math.min(text.length, item.to ?? (item.from ?? 0) + 1)),
      severity: item.severity === "error" ? "error" : "warning",
      message: item.message,
      source: item.code,
    }));
  };

  if (!theme || !displayTheme) return <div className="p-3 text-ui-sm text-faint">正在读取主题…</div>;

  const isBuiltin = Boolean(theme.builtin || s.themes.find((item) => item.id === theme.id)?.builtin);
  const guardEditable = (): boolean => {
    if (isBuiltin) {
      s.setStatus("内置预设只读，请先复制主题后再修改", true, { toast: false });
      return false;
    }
    return true;
  };
  const updateDisplayTheme = (mutator: (draft: ThemeV2) => void): boolean => {
    if (!guardEditable()) return false;
    try {
      if (targetBase === theme.base) {
        const next = v2.clone(theme);
        mutator(next);
        s.applyDraft(next);
      } else {
        const next = updateVariant(theme, targetBase, mutator);
        s.applyDraft(next);
      }
      return true;
    } catch (error) {
      s.setStatus(String((error as Error)?.message ?? error), true, { toast: false });
      return false;
    }
  };

  const commitRename = () => {
    const next = renameDraft.trim();
    setRenaming(false);
    if (!next || next === activeFile) return;
    if (fixedFile) {
      s.setStatus("导入底稿不能重命名", true, { toast: false });
      return;
    }
    if (!v2.isValidFileName(next)) {
      s.setStatus("文件名需为 xxx.css，且不能包含路径分隔符", true, { toast: false });
      return;
    }
    if (Object.hasOwn(files, next)) {
      s.setStatus(`文件已存在：${next}`, true, { toast: false });
      return;
    }
    if (!updateDisplayTheme((draft) => {
      const nextFiles = { ...(draft.files ?? {}) };
      const text = nextFiles[activeFile] ?? "";
      delete nextFiles[activeFile];
      nextFiles[next] = text;
      draft.files = nextFiles;
    })) return;
    if (s.activeFile === activeFile) s.setActiveFile(next);
    if (s.editorSelection?.file === activeFile) s.setEditorSelection({ ...s.editorSelection, file: next });
  };
  const commitAdd = () => {
    const next = addName.trim();
    setAdding(false);
    setAddName("");
    if (!next || source?.missing) return;
    if (!v2.isValidFileName(next)) {
      s.setStatus("文件名需为 xxx.css，且不能包含路径分隔符", true, { toast: false });
      return;
    }
    if (Object.hasOwn(files, next)) {
      s.setStatus(`文件已存在：${next}`, true, { toast: false });
      return;
    }
    if (!updateDisplayTheme((draft) => {
      draft.files = { ...(draft.files ?? {}), [next]: "" };
    })) return;
    s.setActiveFile(next);
  };
  const format = () => {
    if (!activeFile) return;
    if (locked) {
      s.setStatus("导入底稿已锁定，请先显式解锁再格式化", true, { toast: false });
      return;
    }
    const formatted = v2.formatCss(value);
    if (formatted === value) {
      s.setStatus("当前文件已经是格式化状态");
      return;
    }
    if (updateDisplayTheme((draft) => {
      draft.files = { ...(draft.files ?? {}), [activeFile]: formatted };
    })) {
      s.setStatus(`已格式化 ${activeFile}（只调整空白与换行，不改写规则内容）`);
    }
  };
  const setFileValue = (text: string) => {
    if (!activeFile || locked) return;
    updateDisplayTheme((draft) => {
      draft.files = { ...(draft.files ?? {}), [activeFile]: text };
    });
  };
  const removeActiveFile = () => {
    if (!activeFile) return;
    if (fixedFile) {
      s.setStatus("导入底稿不能删除", true, { toast: false });
      return;
    }
    if (typeof window.confirm === "function" && !window.confirm(`删除文件「${activeFile}」？`)) return;
    if (!updateDisplayTheme((draft) => {
      const nextFiles = { ...(draft.files ?? {}) };
      delete nextFiles[activeFile];
      draft.files = nextFiles;
    })) return;
    setDiffOpen(false);
    setSourceDiffOpen(false);
    if (s.activeFile === activeFile) {
      const remaining = names.filter((name) => name !== activeFile);
      s.setActiveFile(remaining[0] ?? "");
    }
  };
  const recoverSource = (fromFile: boolean) => {
    if (!source?.missing) return;
    const text = fromFile ? files[activeFile] : source.originalCss;
    if (typeof text !== "string") return;
    const operation = fromFile ? `将「${activeFile}」原样移回` : "用原始导入文本新建";
    if (!window.confirm(`${operation}「${first}」并锁定？底稿将排在组件规则之前，其余文件不变。`)) return;
    if (!updateDisplayTheme((draft) => {
      draft.files = { ...draft.files, [first]: text };
      if (fromFile) delete draft.files[activeFile];
      draft.source = withSourceLock(draft, true).source;
    })) return;
    s.setActiveFile(first);
  };
  const toggleSourceLock = () => {
    if (!displayTheme || !source) return;
    const nextLocked = !source.locked;
    if (!nextLocked && typeof window.confirm === "function" &&
      !window.confirm(`解锁底稿「${source.file}」？解锁后可直接修改导入源码；原始导入文本仍会保留。`)) return;
    if (!updateDisplayTheme((draft) => {
      const changed = withSourceLock(draft, nextLocked);
      draft.source = changed.source;
      if (typeof changed.originalCss === "string") draft.originalCss = changed.originalCss;
    })) return;
    if (nextLocked) setSourceDiffOpen(false);
    s.setStatus(nextLocked ? "已重新锁定导入底稿" : "已显式解锁导入底稿，可安全编辑可识别声明");
  };
  const commitDeclaration = (item: DeclarationSummary, nextValue: string) => {
    if (!activeFile || source?.missing) return;
    try {
      if (locked) {
        const overrideName = "overrides.css";
        const nextOverride = upsertCssDeclaration(files[overrideName] ?? "", item.selector, item.property, nextValue);
        if (!updateDisplayTheme((draft) => {
          draft.files = { ...(draft.files ?? {}), [overrideName]: nextOverride };
        })) return;
        s.setStatus(`底稿已锁定，已写入 ${overrideName} 覆盖 ${item.property}`);
        return;
      }
      const declaration = parsedCss.declarations.find((entry) => entry.id === item.id);
      if (!declaration) throw new Error("声明位置已变化，请重新读取源码");
      const nextCss = updateCssDeclaration(value, declaration, nextValue);
      if (!updateDisplayTheme((draft) => {
        draft.files = { ...(draft.files ?? {}), [activeFile]: nextCss };
      })) return;
      s.setStatus(`已更新 ${activeFile} 中的 ${item.property}（其余源码保持原样）`);
    } catch (error) {
      s.setStatus(String((error as Error)?.message ?? error), true, { toast: false });
    }
  };
  const createPair = () => {
    if (pair?.paired) return;
    if (!guardEditable()) return;
    const otherBase = pairBaseOf(theme.base);
    if (typeof window.confirm === "function" &&
      !window.confirm(`创建明暗配对：将当前设计复制为${otherBase === "light" ? "亮色" : "暗色"}方案，之后可分别修改与导出。`)) return;
    try {
      const counterpart = mirrorAsCounterpart(theme) as ThemeV2;
      const next = attachPair(theme, counterpart) as ThemeV2;
      s.applyDraft(next);
      setViewBase(otherBase);
      s.setStatus(`已创建${otherBase === "light" ? "亮色" : "暗色"}配对方案，可在源码页顶部切换`);
    } catch (error) {
      s.setStatus(String((error as Error)?.message ?? error), true, { toast: true });
    }
  };
  const removePair = () => {
    if (!pair?.paired) return;
    if (!guardEditable()) return;
    if (typeof window.confirm === "function" &&
      !window.confirm("解除明暗配对？当前主方案会保留，配对方案将从项目中移除。")) return;
    s.applyDraft(detachPair(theme) as ThemeV2);
    setViewBase(theme.base);
    s.setStatus("已解除明暗配对，仅保留当前方案");
  };
  const locateCanvas = () => {
    const view = viewRef.current;
    if (!view) return;
    const main = view.state.selection.main;
    const selected = view.state.sliceDoc(main.from, main.to).trim();
    const selector = selected || v2.selectorAtOffset(value, main.head);
    const match = v2.catalogForSelector(selector, s.catalog);
    if (match) {
      s.locateComponent(match.id);
      s.setStatus(`已定位到画布组件「${match.label}」`);
    } else {
      s.setStatus(
        selector ? `选择器「${selector}」没有匹配到 catalog 组件` : "把光标放在规则选择器或选区上再定位",
        false,
        { toast: true },
      );
    }
  };
  const locateSource = () => {
    if (!s.primary) return;
    const hit = v2.locateComponentSource(displayTheme, s.primary, s.catalog);
    if (!hit) {
      s.setStatus(`源码文件里没有找到组件 ${s.primary} 的选择器`, false, { toast: true });
      return;
    }
    if (hit.file && !names.includes(hit.file) && targetBase !== theme.base) {
      s.setStatus(`组件 ${s.primary} 的选择器不在当前源码方案里`, false, { toast: true });
      return;
    }
    s.requestEditorJump(hit.file, hit.line);
    s.setStatus(`已跳到 ${hit.file}:${hit.line}`);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 文件标签 */}
      <div className="flex flex-none items-center gap-1 border-b border-line px-2 py-1">
        <div className="v2-tab-strip flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {names.map((name) => {
            const active = name === activeFile;
            const fileDirty = (files[name] ?? "") !== (savedDisplay?.files?.[name] ?? "");
            const fileLocked = isImportedFileLocked(displayTheme, name);
            return (
              <button
                key={name}
                type="button"
                onClick={() => s.setActiveFile(name)}
                title={
                  name === first
                    ? `${name} · 编译时排在最前${fileLocked ? " · 底稿只读" : ""}`
                    : `${name} · 编译时排在组件规则之后`
                }
                className={cn(
                  "flex h-6 flex-none items-center gap-1 rounded-2xs border px-2 font-mono text-[10.5px] transition-colors",
                  active
                    ? "border-line-strong bg-tile-deep text-ink"
                    : "border-transparent text-muted hover:bg-tile hover:text-ink",
                )}
              >
                {name === first ? <span className="text-[9px] text-faint">最前</span> : null}
                {fileLocked ? <Lock className="size-2.5 text-faint" aria-label="底稿只读" /> : null}
                <span>{name}</span>
                {fileDirty ? <i className="size-1.5 rounded-full bg-warning" title="与已保存版本不同" /> : null}
              </button>
            );
          })}
          {names.length === 0 ? <span className="px-1 text-ui-2xs text-faint">还没有文件</span> : null}
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="新建 CSS 文件"
              disabled={source?.missing}
              onClick={() => {
                setAdding(true);
                setAddName("");
              }}
            >
              <Plus className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>新建 CSS 文件（{first} 最前，其余最后）</TooltipContent>
        </Tooltip>
      </div>

      {adding ? (
        <div className="flex flex-none items-center gap-1 border-b border-line bg-tile px-2 py-1.5">
          <Input
            autoFocus
            value={addName}
            spellCheck={false}
            placeholder="文件名，如 overrides.css"
            aria-label="新文件名"
            className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setAddName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitAdd();
              if (event.key === "Escape") setAdding(false);
            }}
          />
          <Button size="icon-sm" aria-label="确认新建" onClick={commitAdd}>
            <Check className="size-3.5" />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="取消" onClick={() => setAdding(false)}>
            <X className="size-3.5" />
          </Button>
        </div>
      ) : null}

      {renaming ? (
        <div className="flex flex-none items-center gap-1 border-b border-line bg-tile px-2 py-1.5">
          <Input
            autoFocus
            value={renameDraft}
            spellCheck={false}
            aria-label="重命名文件"
            className="h-6.5 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setRenameDraft(event.target.value)}
            onBlur={commitRename}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitRename();
              if (event.key === "Escape") setRenaming(false);
            }}
          />
          <Button variant="ghost" size="icon-sm" aria-label="取消重命名" onClick={() => setRenaming(false)}>
            <X className="size-3.5" />
          </Button>
        </div>
      ) : null}

      {/* 工具栏 */}
      <div className="flex flex-none items-center gap-0.5 border-b border-line px-2 py-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="重命名文件"
              disabled={!activeFile || fixedFile}
              onClick={() => {
                setRenameDraft(activeFile);
                setRenaming(true);
              }}
            >
              <Pencil className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{fixedFile ? "导入底稿不能重命名" : "重命名当前文件"}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="删除文件"
              disabled={!activeFile || fixedFile}
              onClick={removeActiveFile}
            >
              <Trash2 className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{fixedFile ? "导入底稿不能删除" : "删除当前文件（原样从主题 files 移除）"}</TooltipContent>
        </Tooltip>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="格式化" disabled={!activeFile || locked} onClick={format}>
              <Braces className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{locked ? "底稿已锁定，解锁后才能格式化" : "格式化（只调整空白与换行，保留未知规则）"}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="搜索"
              disabled={!activeFile || anyDiff}
              onClick={() => {
                if (viewRef.current) openSearchPanel(viewRef.current);
                else s.setStatus("切回编辑视图后再搜索");
              }}
            >
              <Search className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>在文件里搜索（Ctrl/⌘+F）</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={diffOpen || viewingSourceDiff ? "primary" : "ghost"}
              size="icon-sm"
              aria-label="差异对比"
              aria-pressed={diffOpen || viewingSourceDiff}
              disabled={!activeFile}
              onClick={() => {
                setSourceDiffOpen(false);
                setDiffOpen((open) => !open);
              }}
            >
              <GitCompareArrows className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{diffOpen ? "关闭差异对比" : "对比已保存版本与当前草稿"}</TooltipContent>
        </Tooltip>
        {source?.hasOriginal && activeFile === source.file ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={viewingSourceDiff ? "primary" : "ghost"}
                size="icon-sm"
                aria-label="对照原始导入"
                aria-pressed={viewingSourceDiff}
                onClick={() => {
                  setDiffOpen(false);
                  setSourceDiffOpen((open) => !open);
                }}
              >
                <ShieldCheck className="size-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{viewingSourceDiff ? "关闭原稿对照" : "对照原始导入底稿与当前源码"}</TooltipContent>
          </Tooltip>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={safeOpen ? "primary" : "ghost"}
              size="icon-sm"
              aria-label="安全声明"
              aria-pressed={safeOpen}
              disabled={!activeFile || source?.missing || anyDiff || !safeItems.length}
              onClick={() => setSafeOpen((open) => !open)}
            >
              <ShieldCheck className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {locked ? "编辑可识别声明（锁定底稿时写入 overrides.css 覆盖层）" : "安全声明：只改写单条声明，其余源码逐字节保留"}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="定位到画布" disabled={!activeFile || anyDiff} onClick={locateCanvas}>
              <Crosshair className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>把光标所在规则 / 选区定位到画布组件</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="查看选中组件的源码" disabled={!s.primary} onClick={locateSource}>
              <FileCode2 className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {s.primary ? `跳到组件 ${s.primary} 的选择器所在位置` : "先选中一个组件"}
          </TooltipContent>
        </Tooltip>
        {!pair?.paired ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="创建明暗配对" onClick={createPair}>
                <Layers className="size-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>创建明暗配对（复制当前设计为相反基底，可在顶部切换）</TooltipContent>
          </Tooltip>
        ) : null}
        <span className="flex-1" />
        {activeFile ? (
          <TinyBadge tone={dirty ? "warning" : "muted"} title={dirty ? "与已保存版本不同" : "与已保存版本一致"}>
            {dirty ? "草稿有改动" : "已保存"}
          </TinyBadge>
        ) : null}
      </div>

      {/* 导入底稿保护条 */}
      {source?.missing ? (
        <div className="flex flex-none flex-wrap items-center gap-1 border-b border-line p-2 text-ui-2xs">
          <span>底稿 {first} 缺失，文件暂时只读。请选择改名后的文件或恢复原稿。</span>
          {activeFile && <Button size="sm" onClick={() => recoverSource(true)}>当前文件移回底稿</Button>}
          {source.hasOriginal && <Button size="sm" variant="ghost" onClick={() => recoverSource(false)}>从原稿恢复</Button>}
        </div>
      ) : source && (source.format || source.hasOriginal || source.explicit) ? (
        <div className="flex flex-none items-center gap-1.5 border-b border-line bg-tile px-2 py-1 text-ui-2xs">
          {source.locked ? <Lock className="size-3 flex-none text-faint" /> : <Unlock className="size-3 flex-none text-warning" />}
          <span className="min-w-0 truncate text-ink-2">
            导入底稿 <code className="font-mono">{source.file}</code>
            {source.locked ? " 默认只读" : " 已显式解锁"}
            {source.format ? ` · ${source.format}` : ""}
            {source.name ? ` · ${source.name}` : ""}
          </span>
          {source.hasOriginal ? <TinyBadge title="原始导入 CSS 原样保留，不因可视化操作重写">原稿保留</TinyBadge> : null}
          <span className="flex-1" />
          <Button size="sm" variant={source.locked ? "primary" : "ghost"} onClick={toggleSourceLock}>
            {source.locked ? "解锁底稿" : "重新锁定"}
          </Button>
        </div>
      ) : null}

      {/* 明暗配对条 */}
      {pair?.paired ? (
        <div className="flex flex-none items-center gap-1.5 border-b border-line px-2 py-1 text-ui-2xs">
          <Layers className="size-3 flex-none text-faint" />
          <span className="text-ink-2">明暗配对</span>
          <div className="flex items-center gap-1">
            {bases.map((base) => (
              <button
                key={base}
                type="button"
                aria-pressed={targetBase === base}
                onClick={() => setViewBase(base)}
                className={cn(
                  "h-5 rounded-full border px-2 font-mono text-[10px] transition-colors",
                  targetBase === base
                    ? "border-transparent bg-accent text-accent-ink"
                    : "border-line text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                {base === "dark" ? "暗色" : "亮色"}
                {base === theme.base ? " · 主" : ""}
              </button>
            ))}
          </div>
          <span className="min-w-0 truncate text-faint">源码页仅编辑当前所选方案</span>
          <span className="flex-1" />
          <Button variant="ghost" size="sm" onClick={removePair}>
            解除配对
          </Button>
        </div>
      ) : null}

      {/* 编辑器 / 差异 / 安全声明 */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-hidden">
          {names.length === 0 ? (
            <div className="p-3">
              <EmptyHint>
                <span>主题还没有源码文件</span>
                {!source?.missing && <>
                  <span className="text-ui-2xs">新建 {first}（编译时排在最前）或其它 CSS 文件（排在最后），内容原样保存。</span>
                  <Button size="sm" className="mt-1.5" onClick={() => s.addFile(first)}>
                    <Plus className="size-3" /> 新建 {first}
                  </Button>
                </>}
              </EmptyHint>
            </div>
          ) : viewingSourceDiff && source?.originalCss != null ? (
            <CodeDiff original={source.originalCss} modified={value} label={`${activeFile} · 原始导入`} />
          ) : diffOpen ? (
            <CodeDiff original={savedValue} modified={value} label={activeFile} />
          ) : (
            <CodeEditor
              key={targetBase}
              file={activeFile}
              value={value}
              readOnly={locked}
              jump={s.editorJump && s.editorJump.file === activeFile ? s.editorJump : null}
              onChange={setFileValue}
              onSelection={(info) =>
                s.setEditorSelection({ file: info.file, text: info.selected || info.text, line: info.line })
              }
              lint={lintText}
              getVariables={() => variables}
              getSelectors={() => selectors}
              onView={(view) => {
                viewRef.current = view;
              }}
            />
          )}
        </div>
        {safeOpen && !anyDiff && activeFile ? (
          <aside className="flex w-60 flex-none flex-col overflow-hidden border-l border-line bg-tile">
            <div className="flex flex-none items-center gap-1 border-b border-line px-2 py-1 text-ui-2xs">
              <ShieldCheck className="size-3 text-faint" />
              <span className="font-semibold text-ink-2">安全声明</span>
              <span className="ml-auto text-faint tabular-nums">{lockedSafeItems.length} 条 · 原文保留 {opaqueCount}</span>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              {lockedSafeItems.length === 0 ? (
                <div className="p-2 text-ui-2xs leading-relaxed text-faint">
                  这个文件只有未知语法、嵌套或 at-rule，没有可安全逐条编辑的声明；源码不会被重写。
                </div>
              ) : (
                <>
                  {locked ? (
                    <div className="flex items-start gap-1 border-b border-line bg-warning/10 px-2 py-1 text-[10px] leading-relaxed text-warning">
                      <Lock className="mt-0.5 size-2.5 flex-none" />
                      <span>底稿已锁定：修改声明会写入 overrides.css，不触碰导入源码。</span>
                    </div>
                  ) : null}
                  {lockedSafeItems.map((item) => (
                    <SafeDeclarationEditor
                      key={`${item.id}:${item.value}`}
                      item={item}
                      locked={locked}
                      onCommit={(next) => commitDeclaration(item, next)}
                    />
                  ))}
                </>
              )}
            </div>
          </aside>
        ) : null}
      </div>

      <div className="flex h-6 flex-none items-center gap-2 overflow-hidden border-t border-line px-2.5 text-[10px] whitespace-nowrap text-faint">
        <span className="truncate" title={`${first} 最先，其余文件按创建顺序最后；源码原样保存，不重排未知规则`}>
          {locked ? "导入底稿只读 · " : ""}
          {first} 最先 · 其余文件最后 · 原样保存
        </span>
        <span className="ml-auto flex items-center gap-1">
          {s.editorSelection && s.editorSelection.file === activeFile ? (
            <span>行 {s.editorSelection.line}</span>
          ) : null}
          <span className={diagnostics.length ? "text-warning" : ""}>{diagnostics.length} 条检查</span>
        </span>
      </div>
    </div>
  );
}
