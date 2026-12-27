import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { RegionPanel } from "@/features/panels/RegionPanel";
import { EmptyHint, TinyBadge } from "@/features/v2/controls";
import { ComponentInspector } from "@/features/v2/inspector/ComponentInspector";
import { MultiSelection } from "@/features/v2/inspector/MultiSelection";
import { useEffectiveSelection } from "@/features/v2/inspector/useSelection";
import type { ThemeV2 } from "@/lib/v2-types";
import * as v2 from "@/lib/v2-utils";
import { useStudio } from "@/store/studio-store";

export function PropertiesTab() {
  const theme = useStudio((state) => state.draft);
  const propsMode = useStudio((state) => state.propsMode);
  const region = useStudio((state) => state.region);
  const images = useStudio((state) => state.images);
  const previewData = useStudio((state) => state.previewData);
  const pluginId = useStudio((state) => state.pluginId);
  const selection = useEffectiveSelection();
  if (!theme) return <div className="p-3 text-ui-sm text-faint">正在读取主题…</div>;

  return (
    <div className="v2i-root flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 border-b border-line px-3 py-1.5">
        <ToggleGroup
          type="single"
          value={propsMode}
          aria-label="属性面板模式"
          onValueChange={(value) => value && useStudio.getState().setPropsMode(value as "component" | "region")}
        >
          <ToggleGroupItem value="component">组件属性</ToggleGroupItem>
          <ToggleGroupItem value="region">旧版区域</ToggleGroupItem>
        </ToggleGroup>
        <span className="ml-auto flex items-center gap-1 text-ui-2xs text-faint">
          {propsMode === "component" ? (
            <>
              {selection.ids.length > 1 ? <TinyBadge tone="accent">多选</TinyBadge> : null}
              <span>{selection.ids.length} 个选中</span>
            </>
          ) : (
            "v1 表面"
          )}
        </span>
      </div>
      <div className="v2i-scroll min-h-0 flex-1 overflow-y-auto">
        {propsMode === "region" ? (
          <RegionPanel
            region={region}
            theme={theme}
            images={images}
            previewData={previewData}
            pluginId={pluginId}
            onPick={useStudio.getState().pickRegion}
            onCommit={useStudio.getState().commit}
            onUpload={useStudio.getState().putImage}
            onSidebarImage={useStudio.getState().setSidebarImage}
            onReveal={useStudio.getState().revealUpper}
          />
        ) : selection.ids.length > 1 ? (
          <MultiSelection theme={theme} ids={selection.ids} primary={selection.active} />
        ) : selection.active ? (
          <ComponentInspector
            key={selection.active}
            theme={theme}
            id={selection.active}
            picked={selection.picked}
            synced={selection.synced}
            ready={selection.ready}
          />
        ) : (
          <NoSelection theme={theme} ready={selection.ready} />
        )}
      </div>
    </div>
  );
}

function NoSelection({ theme, ready }: { theme: ThemeV2; ready: boolean }) {
  const catalog = useStudio((state) => state.catalog);
  const quick = catalog.slice(0, 12);
  return (
    <div className="flex flex-col gap-3 p-3">
      <EmptyHint>
        <span>在画布或左侧组件树中选择一个组件</span>
        <span className="text-ui-2xs">点击画布上的区块即可编辑；Alt + 点击可选父级，Ctrl/⌘/Shift 多选，双击深入。{ready ? "" : " 画布尚未就绪时可先用左侧组件目录。"}</span>
      </EmptyHint>
      <div className="flex flex-col gap-1">
        <span className="text-ui-2xs text-faint">快速选择</span>
        <div className="flex flex-wrap gap-1">
          {quick.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                useStudio.getState().selectComponent(entry.id);
                useStudio.getState().locateComponent(entry.id);
              }}
              title={`${entry.id}${entry.selector ? ` · ${entry.selector}` : ""}`}
              className="h-6 rounded-full border border-line px-2 text-ui-2xs text-ink-2 transition-colors hover:border-line-strong hover:bg-tile hover:text-ink"
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-ui-2xs leading-relaxed text-faint">
        当前主题「{theme.label}」有 {v2.rulesOf(theme).length} 条组件规则、{Object.keys(theme.variables ?? {}).length} 个变量、
        {Object.keys(theme.shared ?? {}).length} 个共享样式、{Object.keys(theme.files ?? {}).length} 个源码文件。也可以切到「旧版区域」继续编辑 v1 的整窗 / 左栏 / 中栏表面。
      </p>
    </div>
  );
}
