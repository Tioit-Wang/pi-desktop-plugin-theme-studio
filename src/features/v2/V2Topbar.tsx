import {
  ClipboardCopy,
  Code2,
  Columns2,
  FileCode2,
  FolderInput,
  Hand,
  History,
  Image as ImageIcon,
  LoaderCircle,
  Maximize2,
  Minimize2,
  MousePointer2,
  Package,
  PanelLeft,
  PanelRight,
  PanelTopOpen,
  PictureInPicture2,
  Redo2,
  Save,
  Sparkles,
  Timer,
  Undo2,
  Ellipsis,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  layoutErrorMessage,
  placementErrorMessage,
  placementToggleForSurface,
  requestLiveLayout,
  usePanelSurface,
  type LayoutBucket,
  type LiveLayoutMode,
  type PanelPlacement,
} from "@/features/v2/live-layout";
import { errorMessage } from "@/lib/v2-bridge";
import * as core from "@/lib/theme-model";
import type { RightTab } from "@/lib/v2-types";
import * as v2 from "@/lib/v2-utils";
import { cn } from "@/lib/utils";
import { activeTheme, previewColors, themeBase, useStudio } from "@/store/studio-store";

function TopChip({
  children,
  tone,
  title,
  onClick,
  className,
}: {
  children: React.ReactNode;
  tone?: "success" | "warning" | "danger" | "muted";
  title?: string;
  onClick?: () => void;
  className?: string;
}) {
  const Comp = onClick ? "button" : "span";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      title={title}
      onClick={onClick}
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-tile px-2.5 text-ui-sm whitespace-nowrap text-ink-2",
        onClick && "transition-colors hover:bg-tile-hover hover:text-ink",
        "[&_b]:font-semibold [&_b]:text-ink [&_b]:tabular-nums",
        className,
      )}
    >
      {tone ? (
        <i
          aria-hidden="true"
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            tone === "success" && "bg-success",
            tone === "warning" && "bg-warning",
            tone === "danger" && "bg-danger",
            tone === "muted" && "bg-faint",
          )}
        />
      ) : null}
      {children}
    </Comp>
  );
}

export type V2TopbarProps = {
  worst: number;
  bucket: LayoutBucket;
  trialPending: boolean;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onOpenInspector: (tab: RightTab) => void;
  /** 移出 / 停靠前把跨窗口编辑器状态立即落盘。 */
  onBeforeSurfaceChange: () => void;
};

export function V2Topbar({
  worst,
  bucket,
  trialPending,
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
  onOpenInspector,
  onBeforeSurfaceChange,
}: V2TopbarProps) {
  const s = useStudio();
  const theme = s.draft ?? activeTheme(s);
  const [draft, setDraft] = useState(theme?.label ?? "");
  const fileRef = useRef<HTMLInputElement>(null);
  const surface = usePanelSurface();
  const [switching, setSwitching] = useState<PanelPlacement | null>(null);

  useEffect(() => setDraft(theme?.label ?? ""), [theme?.label]);

  const compact = bucket === "compact";
  const showLabels = bucket === "wide" || bucket === "left-float";
  const showStats = bucket === "wide";
  const showBaseBadge = bucket === "wide" || bucket === "left-float";
  const showStrip = showBaseBadge;
  const showSyncChip = !compact;
  const showContrast = bucket === "wide";
  const showApplied = bucket === "wide" || bucket === "left-float";
  const showAi = bucket === "wide" || bucket === "left-float";
  const frozen = trialPending;
  const isDetached = surface === "detached";

  const base = themeBase(theme);
  const strip = theme ? previewColors(theme, s.defaults) : [];
  const stats = theme ? v2.themeStats(theme) : null;
  const builtin = theme?.builtin === true;
  const gated = s.runtimeApi.available === false;
  const applied = Boolean(s.applied) && s.applied === theme?.id;
  const contrastTone: "success" | "warning" | "danger" | undefined =
    worst >= 4.5 ? "success" : worst >= 3 ? "warning" : worst > 0 ? "danger" : undefined;

  const syncState = s.conflict
    ? { label: "版本冲突", tone: "danger" as const, icon: true }
    : s.syncing === "patching"
      ? { label: `同步草稿 r${s.revision}`, tone: "muted" as const, spin: true }
      : s.syncing === "saving"
        ? { label: "保存中…", tone: "muted" as const, spin: true }
        : s.syncing === "error"
          ? { label: "同步失败", tone: "danger" as const, icon: true }
          : s.dirty
            ? { label: `未保存 · r${s.revision}`, tone: "warning" as const, icon: true }
            : { label: `已保存 · r${s.revision}`, tone: "success" as const, icon: true };

  const changeSurface = () => {
    if (frozen || switching) return;
    const placement = placementToggleForSurface(surface);
    setSwitching(placement);
    onBeforeSurfaceChange();
    if (!window.pluginBridge || typeof window.pluginBridge.invoke !== "function") {
      setSwitching(null);
      s.setStatus(placementErrorMessage(placement, "插件桥不可用"), true, { toast: true });
      return;
    }
    let pending: Promise<unknown>;
    try {
      // 可信点击：必须在 click 事件处理栈内同步调用，不能先 await 其他工作。
      pending = window.pluginBridge.invoke("view.setPlacement", { placement });
    } catch (error) {
      setSwitching(null);
      s.setStatus(placementErrorMessage(placement, errorMessage(error)), true, { toast: true });
      return;
    }
    void Promise.resolve(pending).then(
      () => {
        setSwitching(null);
        s.setStatus(
          placement === "detached" ? "正在移出到独立窗口…" : "正在停靠回工作面板…",
        );
      },
      (error: unknown) => {
        setSwitching(null);
        s.setStatus(placementErrorMessage(placement, errorMessage(error)), true, { toast: true });
      },
    );
  };

  const runLayout = async (mode: LiveLayoutMode, done: string) => {
    const result = await requestLiveLayout(mode);
    if (!result.ok) {
      s.setStatus(layoutErrorMessage(mode, result.error), true, { toast: true });
      return;
    }
    s.setStatus(done);
  };

  const switchMode = () => {
    if (frozen) return;
    s.setMode(s.mode === "design" ? "interact" : "design");
  };

  const modeTitle =
    s.mode === "design"
      ? "设计模式：点击选取，Alt 选父级，Ctrl/⌘/Shift 多选"
      : "交互模式：点击展开或折叠工具行，或切换悬浮效果";

  return (
    <header
      className={cn(
        "panel-topbar v2-topbar flex flex-none items-center gap-2 border-b border-line px-2.5",
        compact && "gap-1 px-2",
      )}
      aria-busy={frozen || undefined}
    >
      <span
        className={cn(
          "v2-topbar-identity flex min-w-0 flex-1 items-center gap-1.5",
          compact && "gap-1",
        )}
      >
        {showStrip ? (
          <span
            className="flex shrink-0 overflow-hidden rounded-3xs shadow-[0_0_0_1px_var(--ui-border-strong)]"
            aria-hidden="true"
          >
            {strip.map((color, index) => (
              <i key={index} className="block h-4.5 w-2.5" style={{ background: color }} />
            ))}
          </span>
        ) : null}

        <Input
          aria-label="主题名称"
          data-theme-name=""
          title={
            builtin
              ? "内置预设不能改名 —— 请在主题库右键「复制」一份后再改"
              : "主题名（Ctrl/⌘+R 聚焦改名）"
          }
          value={draft}
          spellCheck={false}
          disabled={frozen || builtin || !theme}
          className={cn(
            "h-7 min-w-0 border-transparent bg-transparent px-1.5 font-semibold hover:bg-tile",
            bucket === "wide" ? "w-38 flex-none" : bucket === "left-float" ? "w-30 flex-none" : "w-full max-w-38",
          )}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (draft.trim() && draft.trim() !== theme?.label) s.rename(draft);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              setDraft(theme?.label ?? "");
              event.currentTarget.blur();
            }
          }}
        />
        {showBaseBadge ? (
          <Badge variant="strong" className="flex-none">
            {base === "light" ? "Light" : "Dark"}
          </Badge>
        ) : null}
        {s.demo && showLabels ? (
          <TopChip tone="warning" title="未连接宿主，当前是浏览器里的演示数据" className="flex-none">
            演示数据
          </TopChip>
        ) : null}
        {showStats ? (
          <span className="flex shrink-0 items-center gap-1.5 text-ui-xs whitespace-nowrap text-faint">
            <span>
              覆盖{" "}
              <b className="font-semibold text-ink-2 tabular-nums">
                {theme ? core.overriddenKeys({ tokens: theme.tokens ?? {} }).length : 0}
              </b>{" "}
              token
            </span>
            {stats ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  <b className="font-semibold text-ink-2 tabular-nums">{stats.components}</b> 条组件规则
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <b className="font-semibold text-ink-2 tabular-nums">{stats.variables}</b> 变量
                </span>
              </>
            ) : null}
          </span>
        ) : null}
      </span>

      {showContrast ? (
        <TopChip
          tone={worst ? contrastTone : "muted"}
          title="WCAG 2.1：正文层最弱的一对前景/背景（不阻断保存）"
        >
          最低对比度 <b>{worst ? core.formatRatio(worst) : "—"}</b>
        </TopChip>
      ) : null}

      {showApplied && applied ? (
        <TopChip tone="success" className="max-w-32">
          使用中 <span className="truncate">{theme?.label}</span>
        </TopChip>
      ) : null}

      {showSyncChip ? (
        <TopChip
          tone={syncState.tone}
          title="点击打开版本历史"
          onClick={() => onOpenInspector("history")}
          className={cn("max-w-36", !showLabels && "max-w-24")}
        >
          {"spin" in syncState && syncState.spin ? (
            <LoaderCircle className="size-3 animate-spin" />
          ) : null}
          <span className="truncate">{syncState.label}</span>
        </TopChip>
      ) : null}

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="撤销"
            disabled={frozen || !s.undoStack.length}
            onClick={() => s.undo()}
          >
            <Undo2 className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>撤销（Ctrl/⌘+Z）</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="重做"
            disabled={frozen || !s.redoStack.length}
            onClick={() => s.redo()}
          >
            <Redo2 className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>重做（Ctrl/⌘+Shift+Z）</TooltipContent>
      </Tooltip>

      {showLabels ? (
        <ToggleGroup
          type="single"
          value={s.mode}
          aria-label="画布模式"
          disabled={frozen}
          onValueChange={(value) => value && s.setMode(value as "design" | "interact")}
        >
          <ToggleGroupItem value="design" title={modeTitle}>
            <MousePointer2 className="mr-1 size-3" /> 设计
          </ToggleGroupItem>
          <ToggleGroupItem value="interact" title="交互模式：点击展开或折叠工具行，或切换悬浮效果">
            <Hand className="mr-1 size-3" /> 交互
          </ToggleGroupItem>
        </ToggleGroup>
      ) : compact ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={frozen}
              aria-label={s.mode === "design" ? "当前设计模式，切换到交互模式" : "当前交互模式，切换到设计模式"}
              aria-pressed={s.mode === "interact"}
              onClick={switchMode}
            >
              {s.mode === "design" ? <MousePointer2 className="size-3.5" /> : <Hand className="size-3.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{modeTitle}（点击切换）</TooltipContent>
        </Tooltip>
      ) : (
        <ToggleGroup
          type="single"
          value={s.mode}
          aria-label="画布模式"
          disabled={frozen}
          onValueChange={(value) => value && s.setMode(value as "design" | "interact")}
        >
          <ToggleGroupItem value="design" aria-label="设计模式" title={modeTitle} className="w-6 px-0">
            <MousePointer2 className="size-3" />
          </ToggleGroupItem>
          <ToggleGroupItem value="interact" aria-label="交互模式" title="交互模式：点击展开或折叠工具行，或切换悬浮效果" className="w-6 px-0">
            <Hand className="size-3" />
          </ToggleGroupItem>
        </ToggleGroup>
      )}

      {showAi ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={s.rightOpen && s.rightTab === "collab" ? "primary" : "default"}
              size={showLabels ? "sm" : "icon-sm"}
              disabled={frozen}
              aria-label="AI 协作"
              onClick={() => onOpenInspector("collab")}
            >
              <Sparkles className="size-3.5" />
              {bucket === "wide" ? "AI 协作" : null}
            </Button>
          </TooltipTrigger>
          <TooltipContent>选择组件、源码或诊断，附加到 AI 输入框并切换到并排布局</TooltipContent>
        </Tooltip>
      ) : null}

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size={showLabels ? "icon" : "icon-sm"}
            className={showLabels ? "border border-line" : undefined}
            aria-pressed={leftOpen}
            aria-label={leftOpen ? "折叠左栏" : "展开左栏"}
            disabled={frozen}
            onClick={onToggleLeft}
          >
            <PanelLeft className={cn("size-3.5", leftOpen && "text-ink")} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{leftOpen ? "折叠左栏" : "展开左栏"}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size={showLabels ? "icon" : "icon-sm"}
            className={showLabels ? "border border-line" : undefined}
            aria-pressed={rightOpen}
            aria-label={rightOpen ? "折叠右栏" : "展开右栏"}
            disabled={frozen}
            onClick={onToggleRight}
          >
            <PanelRight className={cn("size-3.5", rightOpen && "text-ink")} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{rightOpen ? "折叠右栏" : "展开右栏"}</TooltipContent>
      </Tooltip>

      <Button
        variant="primary"
        size={showLabels ? "sm" : "icon-sm"}
        disabled={frozen || !theme}
        aria-label="保存主题"
        title="保存草稿到项目（不应用到宿主）"
        onClick={() => void s.saveV2()}
      >
        <Save className="size-3.5" />
        {showLabels ? "保存" : null}
      </Button>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size={showLabels ? "sm" : "icon-sm"}
            disabled={!theme || gated || frozen}
            aria-label={frozen ? "正在试用" : "试用 15 秒"}
            aria-busy={frozen || undefined}
            title={
              frozen
                ? "正在试用：请在宿主确认窗口保留或取消，取消或超时自动恢复"
                : "试用当前草稿 15 秒（确认后保存并启用被试版本，取消或超时自动恢复）"
            }
            onClick={() => void s.trialTheme()}
          >
            {frozen ? <LoaderCircle className="v2-spin size-3.5" /> : <Timer className="size-3.5" />}
            {showLabels ? (frozen ? "试用中…" : "试用") : null}
          </Button>
        </TooltipTrigger>
        <TooltipContent>试用当前草稿 15 秒（宿主确认后保留；取消或超时自动恢复）</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className={cn("border border-line", compact && "px-1.5 text-ui-2xs")}
            disabled={frozen || switching !== null}
            aria-busy={switching !== null || undefined}
            aria-label={isDetached ? "停靠回工作面板" : "移出为独立窗口"}
            title={
              isDetached
                ? "停靠回工作面板（保留草稿、选区与源码位置）"
                : "移出为独立窗口（保留草稿、选区与源码位置）"
            }
            onClick={changeSurface}
          >
            {switching ? (
              <LoaderCircle className="v2-spin size-3.5" />
            ) : isDetached ? (
              <PanelTopOpen className="size-3.5" />
            ) : (
              <PictureInPicture2 className="size-3.5" />
            )}
            {isDetached ? "停靠" : "移出"}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {isDetached ? "停靠回工作面板" : "移出为独立窗口（同一时刻只有一个工坊）"}
        </TooltipContent>
      </Tooltip>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="更多操作" title="更多操作与高级选项">
            <Ellipsis className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-[min(70vh,540px)] w-64 overflow-y-auto">
          {compact ? (
            <DropdownMenuLabel className="truncate">
              {syncState.label}
              {applied ? ` · 使用中 ${theme?.label ?? ""}` : ""}
            </DropdownMenuLabel>
          ) : null}
          <DropdownMenuLabel>高级选项</DropdownMenuLabel>
          <DropdownMenuItem disabled={frozen || !theme} onSelect={() => onOpenInspector("code")}>
            <Code2 className="size-3.5" /> 编辑原生 CSS
          </DropdownMenuItem>
          {!showAi ? (
            <DropdownMenuItem disabled={frozen} onSelect={() => onOpenInspector("collab")}>
              <Sparkles className="size-3.5" /> AI 协作
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => onOpenInspector("history")}>
            <History className="size-3.5" /> 版本历史 · r{s.revision}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>工作面板布局</DropdownMenuLabel>
          <DropdownMenuItem disabled={frozen} onSelect={() => void runLayout("edit", "已恢复编辑布局")}>
            <Columns2 className="size-3.5" /> 恢复编辑布局（edit）
          </DropdownMenuItem>
          <DropdownMenuItem disabled={frozen} onSelect={() => void s.setLayout("focus")}>
            <Maximize2 className="size-3.5" /> 专注面板（focus）
          </DropdownMenuItem>
          <DropdownMenuItem disabled={frozen} onSelect={() => void s.setLayout("split")}>
            <Columns2 className="size-3.5" /> 并排协作（split）
          </DropdownMenuItem>
          <DropdownMenuItem disabled={frozen} onSelect={() => void s.setLayout("exit")}>
            <Minimize2 className="size-3.5" /> 退出布局切换（exit）
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>导出「{theme?.label ?? "—"}」</DropdownMenuLabel>
          <DropdownMenuItem disabled={gated || frozen} onSelect={() => void s.exportV2("plugin")}>
            <Package className="size-3.5" /> 静态主题插件…
          </DropdownMenuItem>
          {theme?.schemePair?.counterpart && (['pair', 'dark', 'light'] as const).map(variant => (
            <DropdownMenuItem key={variant} disabled={gated || frozen} onSelect={() => void s.exportV2('plugin', variant)}>
              <Package className="size-3.5" /> {variant === 'pair' ? '明暗配对' : variant === 'dark' ? '仅深色' : '仅浅色'}主题插件…
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem disabled={gated || frozen} onSelect={() => void s.exportV2("css")}>
            <FileCode2 className="size-3.5" /> 导出 CSS…
          </DropdownMenuItem>
          <DropdownMenuItem disabled={gated || frozen} onSelect={() => void s.exportV2("project")}>
            <Package className="size-3.5" /> 项目包…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={frozen} onSelect={() => void s.exportTheme(null)}>
            <Package className="size-3.5" /> 旧版 ZIP 包…
          </DropdownMenuItem>
          <DropdownMenuItem disabled={frozen} onSelect={() => void s.exportPreview(null)}>
            <ImageIcon className="size-3.5" /> 预览图 PNG…
          </DropdownMenuItem>
          <DropdownMenuItem disabled={frozen || !theme} onSelect={() => void s.copyCss()}>
            <ClipboardCopy className="size-3.5" /> 复制 CSS
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={frozen} onSelect={() => void s.importTheme()}>
            <FolderInput className="size-3.5" /> 导入主题包（旧版对话框）…
          </DropdownMenuItem>
          <DropdownMenuItem disabled={frozen} onSelect={() => fileRef.current?.click()}>
            <FolderInput className="size-3.5" /> 导入文件（项目包 / 静态插件 / CSS）…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        accept=".zip,.piplug,.css"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void s.importProjectFile(file);
          event.target.value = "";
        }}
      />
    </header>
  );
}
