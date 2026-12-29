import { useLive } from '@/lib/live-canvas';
import { LiveTree } from './LiveTree';
import {
  Copy,
  MessageSquare,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Send,
  SquareDashed,
  TextCursorInput,
  Timer,
  Trash2,
  Boxes,
} from "lucide-react";
import { useMemo, useState } from "react";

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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import * as core from "@/lib/theme-model";
import { FALLBACK_CATALOG } from "@/lib/v2-types";
import type { CatalogEntry } from "@/lib/v2-types";
import { cn } from "@/lib/utils";
import { previewColors, useStudio } from "@/store/studio-store";
import { TinyBadge } from "@/features/v2/controls";

type MenuState = { id: string; x: number; y: number } | null;

const SCOPE_META: Array<{ id: string; label: string; icon: typeof Boxes; test: (id: string) => boolean }> = [
  { id: "sidebar", label: "侧栏", icon: SquareDashed, test: (id) => id.startsWith("sidebar.") },
  { id: "chat", label: "对话", icon: MessageSquare, test: (id) => id.startsWith("chat.") },
  { id: "composer", label: "输入栏", icon: TextCursorInput, test: (id) => id.startsWith("composer") },
  { id: "other", label: "其他组件", icon: Boxes, test: () => true },
];

function LibraryRow({
  id,
  label,
  builtin,
  base,
  colors,
  active,
  applied,
  onSelect,
  onContextMenu,
}: {
  id: string;
  label: string;
  builtin: boolean;
  base: "dark" | "light";
  colors: string[];
  active: boolean;
  applied: boolean;
  onSelect: () => void;
  onContextMenu: (event: React.MouseEvent) => void;
}) {
  return (
    <div
      className={cn(
        "group relative flex h-8 w-full items-center gap-2 px-3",
        active ? "bg-tile-deep" : "hover:bg-tile",
      )}
      onContextMenu={onContextMenu}
    >
      {active ? <i className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-accent" aria-hidden /> : null}
      <span
        className="flex size-5 shrink-0 overflow-hidden rounded-2xs shadow-[0_0_0_1px_var(--ui-border-strong)]"
        aria-hidden="true"
      >
        {colors.map((color, index) => (
          <i key={index} className="flex-1" style={{ background: color }} />
        ))}
      </span>
      <button
        type="button"
        className={cn(
          "min-w-0 flex-1 truncate text-left text-ui-sm",
          active ? "font-semibold text-ink" : "text-ink-2 hover:underline",
        )}
        title={`${id} · 右键打开菜单`}
        onClick={onSelect}
        onContextMenu={onContextMenu}
      >
        {label}
      </button>
      <Badge variant={active ? "strong" : "outline"}>{builtin ? "预设" : base === "light" ? "L" : "D"}</Badge>
      {applied ? (
        <span className="size-1.5 shrink-0 rounded-full bg-success" title="使用中" aria-label="使用中" />
      ) : null}
    </div>
  );
}

export function LeftColumn() {
  const s = useStudio();
  const [menu, setMenu] = useState<MenuState>(null);
  const [treeFilter, setTreeFilter] = useState("");
  const [current, setCurrent] = useState(true);
  const directory = useLive(state => state.directory);
  const [regionsOpen, setRegionsOpen] = useState(false);

  const needle = s.filter.trim().toLowerCase();
  const match = (id: string, label: string) =>
    !needle || label.toLowerCase().includes(needle) || id.toLowerCase().includes(needle);
  const menuTheme = menu ? s.themes.find((item) => item.id === menu.id) : null;
  const menuLocked = Boolean(menuTheme?.builtin);

  const baseCatalog = s.catalog.length ? s.catalog : FALLBACK_CATALOG;
  const catalog = [...baseCatalog, ...directory.filter(item => !baseCatalog.some(entry => entry.id === item.id))];
  const ruleInfo = useMemo(() => {
    const map = new Map<string, { rules: number; shared: boolean }>();
    for (const rule of s.draft?.components ?? []) {
      const current = map.get(rule.id) ?? { rules: 0, shared: false };
      current.rules += 1;
      if (rule.shared) current.shared = true;
      map.set(rule.id, current);
    }
    return map;
  }, [s.draft]);

  const treeNeedle = treeFilter.trim().toLowerCase();
  const matchesTree = (entry: CatalogEntry) =>
    !treeNeedle ||
    entry.label.toLowerCase().includes(treeNeedle) ||
    entry.id.toLowerCase().includes(treeNeedle) ||
    entry.selector.toLowerCase().includes(treeNeedle);

  const assigned = new Set<string>();
  const groups = SCOPE_META.map((scope) => {
    const all = catalog.filter((entry) => !assigned.has(entry.id) && scope.test(entry.id));
    for (const entry of all) assigned.add(entry.id);
    return { ...scope, entries: all.filter(matchesTree) };
  }).filter((group) => group.entries.length > 0);
  const catalogCount = catalog.length;

  const openMenu = (id: string, event: React.MouseEvent) => {
    event.preventDefault();
    setMenu({ id, x: event.clientX, y: event.clientY });
  };

  const libraryGroups: Array<{ label: string; rows: typeof s.themes }> = [
    { label: "我的主题", rows: s.themes.filter((theme) => !theme.builtin).filter((theme) => match(theme.id, theme.label)) },
    { label: "内置预设", rows: s.themes.filter((theme) => theme.builtin).filter((theme) => match(theme.id, theme.label)) },
  ];
  const shown = libraryGroups.reduce((total, group) => total + group.rows.length, 0);
  const total = s.themes.length;

  return (
    <aside
      aria-hidden={!s.libraryOpen}
      style={{ width: s.libraryOpen ? s.leftWidth : 0 }}
      className={cn(
        "flex min-h-0 flex-none flex-col overflow-hidden border-r border-line bg-panel transition-[width] duration-150 motion-reduce:transition-none",
        !s.libraryOpen && "border-r-0",
        s.libraryOpen && "max-[1040px]:absolute max-[1040px]:inset-y-0 max-[1040px]:left-0 max-[1040px]:z-50 max-[1040px]:shadow-[var(--ui-shadow-panel)]",
      )}
    >
      {/* 主题库 */}
      <section className="flex min-h-[150px] max-h-[46%] flex-[0_1_46%] flex-col">
        <div className="flex h-9 flex-none items-center gap-1.5 px-2.5">
          <span className="text-ui-md font-semibold">主题库</span>
          <span className="text-ui-2xs text-faint tabular-nums">{needle ? `${shown} / ${total}` : total}</span>
          <span className="flex-1" />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="新建主题" title="新建主题" onClick={() => s.newTheme()}>
                <Plus className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>新建主题</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="收起左栏" onClick={() => s.setLibraryOpen(false)}>
                <PanelLeftClose className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>收起左栏</TooltipContent>
          </Tooltip>
        </div>
        <div className="px-2.5 pb-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-faint" />
            <Input
              value={s.filter}
              spellCheck={false}
              placeholder="搜索主题…"
              aria-label="搜索主题"
              className="h-6.5 pl-7 text-ui-sm"
              onChange={(event) => s.setFilter(event.target.value)}
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-1">
          {libraryGroups.map((group) =>
            group.rows.length ? (
              <div key={group.label}>
                <div className="px-3 pt-1.5 pb-0.5 text-ui-2xs text-faint">{group.label}</div>
                {group.rows.map((theme) => (
                  <LibraryRow
                    key={theme.id}
                    id={theme.id}
                    label={theme.label}
                    builtin={theme.builtin === true}
                    base={theme.base === "light" ? "light" : "dark"}
                    colors={previewColors(theme, s.defaults)}
                    active={theme.id === s.active}
                    applied={s.applied === theme.id}
                    onSelect={() => void s.selectTheme(theme.id)}
                    onContextMenu={(event) => openMenu(theme.id, event)}
                  />
                ))}
              </div>
            ) : null,
          )}
          {shown === 0 ? <div className="px-3 py-3 text-ui-sm text-faint">没有匹配的主题</div> : null}
        </div>
        <div className="flex flex-none gap-1.5 border-t border-line px-2 py-1.5">
          <Button size="sm" className="flex-1" onClick={() => s.newTheme()}>
            <Plus className="size-3.5" /> 新建
          </Button>
          <Button size="sm" className="flex-1" disabled={!s.active} onClick={() => s.active && s.duplicateTheme(s.active)}>
            <Copy className="size-3.5" /> 复制
          </Button>
        </div>
      </section>

      {/* 组件树 */}
      <section className="flex min-h-0 flex-1 flex-col border-t border-line">
        <div className="flex h-9 flex-none items-center gap-1.5 px-2.5">
          <span className="text-ui-md font-semibold">组件树</span>
          <span className="text-ui-2xs text-faint tabular-nums">{catalogCount}</span>
          <span className="flex-1" />
          {s.selection.length > 1 ? (
            <TinyBadge tone="accent" title="多选：Ctrl/⌘/Shift + 点击画布或列表切换">
              已选 {s.selection.length}
            </TinyBadge>
          ) : null}
          {s.selection.length ? (
            <Button variant="ghost" size="sm" className="h-5.5 px-1.5 text-ui-2xs" onClick={() => s.clearSelection()}>
              清除
            </Button>
          ) : null}
        </div>
        <div className="flex gap-1 px-2 pb-2 text-ui-sm">
          {['当前界面', '全部组件'].map((label, index) => <button key={label} aria-pressed={current === !index}
            className={`flex-1 rounded py-1 ${current === !index ? 'bg-tile text-ink' : 'text-faint'}`}
            onClick={() => setCurrent(!index)}>{label}</button>)}
        </div>
        <div className="px-2.5 pb-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-faint" />
            <Input
              value={treeFilter}
              spellCheck={false}
              placeholder="搜索组件、ID 或选择器…"
              aria-label="搜索组件"
              className="h-6.5 pl-7 text-ui-sm"
              onChange={(event) => setTreeFilter(event.target.value)}
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-1">
          {current ? <LiveTree filter={treeNeedle} /> : groups.map((group) => {
            const Icon = group.icon;
            return (
              <div key={group.id}>
                <div className="flex items-center gap-1.5 px-3 pt-1.5 pb-0.5 text-ui-2xs text-faint">
                  <Icon className="size-2.5" />
                  {group.label}
                  <span className="ml-auto tabular-nums">{group.entries.length}</span>
                </div>
                {group.entries.map((entry) => {
                  const selected = s.selection.includes(entry.id);
                  const primary = s.primary === entry.id;
                  const info = ruleInfo.get(entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      aria-pressed={selected}
                      title={`${entry.label} · ${entry.id}${entry.selector ? ` · ${entry.selector}` : ""}`}
                      onClick={(event) => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey) {
                          s.selectComponent(entry.id, { toggle: true });
                        } else {
                          s.locateComponent(entry.id);
                        }
                      }}
                      className={cn(
                        "group relative flex h-7 w-full items-center gap-1.5 pr-2 pl-3 text-left transition-colors",
                        selected ? "bg-tile-deep text-ink" : "text-ink-2 hover:bg-tile hover:text-ink",
                      )}
                    >
                      {primary ? <i className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-accent" aria-hidden /> : null}
                      <span className="min-w-0 flex-1 truncate text-ui-sm">{entry.label}</span>
                      <span className="hidden min-w-0 max-w-[42%] shrink truncate font-mono text-[10px] text-faint group-hover:inline">
                        {entry.id}
                      </span>
                      {info?.shared ? <TinyBadge tone="accent" title="关联了共享样式">共享</TinyBadge> : null}
                      {info?.rules ? (
                        <span className="rounded-full bg-tile px-1.5 text-[10px] text-faint tabular-nums" title={`${info.rules} 条规则`}>
                          {info.rules}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            );
          })}
          {!current && groups.length === 0 ? (
            <div className="px-3 py-3 text-ui-sm text-faint">没有匹配的组件</div>
          ) : null}

          {/* 旧版区域：保留 v1 的区域表面编辑入口 */}
          <div className="mt-1 border-t border-line">
            <button
              type="button"
              aria-expanded={regionsOpen}
              onClick={() => setRegionsOpen((value) => !value)}
              className="flex h-7 w-full items-center gap-1.5 px-3 text-left text-ui-2xs text-faint transition-colors hover:bg-tile hover:text-ink"
            >
              <span className={cn("transition-transform duration-150", regionsOpen && "rotate-90")}>›</span>
              旧版区域（v1 表面）
              <span className="ml-auto tabular-nums">{core.REGIONS.length}</span>
            </button>
            {regionsOpen
              ? core.REGIONS.map((region) => {
                  const edited = Boolean(s.draft?.regions?.[region.id]);
                  const active = s.propsMode === "region" && s.region === region.id;
                  return (
                    <button
                      key={region.id}
                      type="button"
                      onClick={() => {
                        s.pickRegion(region.id);
                        s.selectLegacyRegion(region.id);
                      }}
                      className={cn(
                        "flex h-6.5 w-full items-center gap-1.5 pr-2 pl-6 text-left text-ui-sm transition-colors",
                        active ? "bg-tile-deep text-ink" : "text-ink-2 hover:bg-tile",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{region.label}</span>
                      {edited ? <span className="size-1.5 rounded-full bg-success" title="已设置表面" /> : null}
                    </button>
                  );
                })
              : null}
          </div>
        </div>
        <div className="flex h-6 flex-none items-center gap-1.5 border-t border-line px-2.5 text-[10px] text-faint">
          <span>点击定位</span>
          <span aria-hidden>·</span>
          <span>Ctrl/⌘/Shift 多选</span>
          <span aria-hidden>·</span>
          <span className="ml-auto">Esc 清除</span>
        </div>
      </section>

      <DropdownMenu
        open={Boolean(menu)}
        modal={false}
        onOpenChange={(open) => {
          if (!open) setMenu(null);
        }}
      >
        <DropdownMenuTrigger asChild>
          {menu ? (
            <span aria-hidden style={{ position: "fixed", left: menu.x, top: menu.y, width: 0, height: 0 }} />
          ) : (
            <span aria-hidden />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={4} className="min-w-44">
          <DropdownMenuLabel>{menuTheme?.label ?? ""}</DropdownMenuLabel>
          <DropdownMenuItem
            onSelect={() => {
              if (!menu) return;
              const id = menu.id;
              void (async () => {
                if (await s.selectTheme(id) && useStudio.getState().active === id) await s.applyCurrent();
              })();
            }}
          >
            <Send className="size-3.5" /> 应用这个主题
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!s.v2Available}
            onSelect={() => {
              if (menu) void s.trialTheme(menu.id);
            }}
          >
            <Timer className="size-3.5" /> 试用 15 秒（自动恢复）
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => menu && s.duplicateTheme(menu.id)}>
            <Copy className="size-3.5" /> 复制
          </DropdownMenuItem>
          <DropdownMenuItem disabled={menuLocked} onSelect={() => menu && s.selectTheme(menu.id).then(selected => {
            if (!selected || useStudio.getState().active !== menu.id) return;
            const input = document.querySelector<HTMLInputElement>("[data-theme-name]");
            input?.focus();
            input?.select();
          })}>
            <Pencil className="size-3.5" /> 重命名
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={menuLocked}
            className="data-[highlighted]:text-danger"
            onSelect={() => menu && s.deleteTheme(menu.id)}
          >
            <Trash2 className="size-3.5" /> 删除
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </aside>
  );
}
