import {
  Code2,
  Contrast,
  History,
  Image as ImageIcon,
  PanelRightClose,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Variable,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import "@/features/v2/inspector/inspector.css";

import { AssetsTab } from "@/features/v2/AssetsTab";
import { CheckTab } from "@/features/v2/CheckTab";
import { CodeTab } from "@/features/v2/CodeTab";
import { CollabTab } from "@/features/v2/CollabTab";
import { HistoryTab } from "@/features/v2/HistoryTab";
import { PropertiesTab } from "@/features/v2/PropertiesTab";
import { SharedTab } from "@/features/v2/SharedTab";
import { VariablesTab } from "@/features/v2/VariablesTab";
import { TAB_META } from "@/lib/v2-types";
import type { RightTab } from "@/lib/v2-types";
import { cn } from "@/lib/utils";
import { useStudio } from "@/store/studio-store";

const TAB_ICON: Record<RightTab, typeof SlidersHorizontal> = {
  props: SlidersHorizontal,
  vars: Variable,
  shared: Share2,
  code: Code2,
  history: History,
  check: Contrast,
  assets: ImageIcon,
  collab: Sparkles,
};

const TAB_TITLE: Record<RightTab, string> = {
  props: "属性",
  vars: "变量",
  shared: "共享",
  code: "代码",
  history: "历史",
  check: "检查",
  assets: "资源",
  collab: "协作",
};

export function Inspector() {
  const s = useStudio();
  const tab = s.rightTab;
  const meta = TAB_META.find((item) => item.id === tab);
  const selfScroll = tab === "shared" || tab === "history" || tab === "check" || tab === "assets" || tab === "collab";

  return (
    <aside
      aria-hidden={!s.rightOpen}
      aria-label="检查器"
      data-v2-inspector
      style={{ width: s.rightOpen ? s.rightWidth : 0 }}
      className={cn(
        "flex min-h-0 flex-none flex-col overflow-hidden border-l border-line bg-panel transition-[width] duration-150 motion-reduce:transition-none",
        !s.rightOpen && "border-l-0",
        s.rightOpen && "max-[1040px]:absolute max-[1040px]:inset-y-0 max-[1040px]:right-0 max-[1040px]:z-50 max-[1040px]:shadow-[var(--ui-shadow-panel)]",
      )}
    >
      <div className="flex h-9 flex-none items-center gap-1 border-b border-line pr-1.5 pl-1">
        <div role="tablist" aria-label="检查器标签" className="v2-tab-strip flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
          {TAB_META.map((item) => {
            const Icon = TAB_ICON[item.id];
            const active = item.id === tab;
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={item.label}
                    title={item.hint}
                    onClick={() => s.setRightTab(item.id)}
                    className={cn(
                      "relative flex h-7 flex-none items-center gap-1 rounded-2xs px-1.5 text-ui-2xs transition-colors",
                      active
                        ? "bg-tile-deep text-ink"
                        : "text-muted hover:bg-tile hover:text-ink",
                    )}
                  >
                    <Icon className="size-3" />
                    <span>{TAB_TITLE[item.id]}</span>
                    {item.id === "collab" && s.transactions.some((tx) => tx.status === "pending") ? (
                      <i className="absolute top-1 right-0.5 size-1.5 rounded-full bg-warning" />
                    ) : null}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{item.hint}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="折叠右栏"
              onClick={() => s.setRightOpen(false)}
            >
              <PanelRightClose className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>折叠右栏</TooltipContent>
        </Tooltip>
      </div>

      {meta ? (
        <div className="sr-only" aria-live="polite">
          {meta.hint}
        </div>
      ) : null}

      <div className={cn("min-h-0 flex-1", selfScroll ? "v2-inspector-scroll overflow-y-auto" : "overflow-hidden")}>
        {tab === "props" ? <PropertiesTab /> : null}
        {tab === "vars" ? <VariablesTab /> : null}
        {tab === "shared" ? <SharedTab /> : null}
        {tab === "code" ? <CodeTab /> : null}
        {tab === "history" ? <HistoryTab /> : null}
        {tab === "check" ? <CheckTab /> : null}
        {tab === "assets" ? <AssetsTab /> : null}
        {tab === "collab" ? <CollabTab /> : null}
      </div>
    </aside>
  );
}
