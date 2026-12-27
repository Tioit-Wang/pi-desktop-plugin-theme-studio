import { LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Workbench } from "@/features/v2/Workbench";
import { initAppearance, useStudio } from "@/store/studio-store";

/**
 * 根组件：启动时读取主题库并探测 studio.v2。
 *  - v2 可用：三栏工作台（真实预览 / 属性 / 变量 / 共享 / 代码 / 历史 / 协作）。
 *  - v2 不可用（老宿主 / 旧插件进程）：显示明确的降级说明，不再回退到 ReplicaShell 或经典界面。
 */
export function StudioApp() {
  const v2Available = useStudio((state) => state.v2Available);
  const loading = useStudio((state) => state.loading);
  const loaded = useStudio((state) => state.loaded);
  const status = useStudio((state) => state.status);
  const statusError = useStudio((state) => state.statusError);
  const v2Error = useStudio((state) => state.v2Error);

  useEffect(() => {
    void useStudio.getState().load();
    return initAppearance();
  }, []);

  if (v2Available === null) {
    if (!loading && !loaded) {
      return (
        <TooltipProvider>
          <div className="flex h-screen flex-col items-center justify-center gap-2 bg-background px-6 text-center text-ink">
            <TriangleAlert className="size-5 text-warning" />
            <p className="text-ui-md font-semibold">读取主题库失败</p>
            <p className="max-w-md text-ui-sm leading-relaxed text-faint">
              {statusError ? status : "插件桥不可用或宿主没有响应"}
            </p>
            <Button className="mt-1" onClick={() => window.location.reload()}>
              重新加载面板
            </Button>
          </div>
        </TooltipProvider>
      );
    }
    return (
      <TooltipProvider>
        <div className="flex h-screen flex-col items-center justify-center gap-2 bg-background text-ui-sm text-muted">
          <LoaderCircle className="v2-spin size-5" />
          正在读取主题库与 v2 草稿…
          {v2Error ? <span className="max-w-md text-center text-ui-2xs text-faint">{v2Error}</span> : null}
        </div>
      </TooltipProvider>
    );
  }

  if (v2Available === false) {
    return (
      <TooltipProvider>
        <div className="flex h-screen items-center justify-center bg-background px-6 text-ink">
          <section
            role="alert"
            className="flex w-full max-w-lg flex-col gap-2.5 rounded-md border border-line bg-panel p-5 shadow-[var(--ui-shadow-orb)]"
          >
            <div className="flex items-center gap-2">
              <TriangleAlert className="size-4 flex-none text-warning" />
              <h1 className="text-ui-lg font-semibold">当前宿主不支持主题工坊 2.0 接口</h1>
            </div>
            <p className="text-ui-sm leading-relaxed text-ink-2">
              工坊工作台需要插件进程提供 <code className="rounded-3xs bg-tile-hover px-1 font-mono text-ui-2xs">studio.v2</code>{" "}
              通道（read / patch / save / restore / history / preview / inspect / trial / context / export / create / fork /
              import / importAsset / assets）以及宿主隔离预览。旧版 ReplicaShell 复刻与经典界面已移除，因此这里不再渲染旧编辑器。
            </p>
            <p className="text-ui-2xs leading-relaxed text-faint">
              请更新 PI-Desktop 与主题工坊插件后重新打开面板；原有主题数据与图片仍保存在插件设置与数据目录里，不会被改动。
            </p>
            {v2Error ? (
              <pre className="max-h-28 overflow-auto rounded-sm border border-line bg-tile p-2 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-warning">
                {v2Error}
              </pre>
            ) : null}
            <div className="flex items-center gap-1.5">
              <Button size="sm" onClick={() => window.location.reload()}>
                重新检测
              </Button>
              <span className="text-ui-2xs text-faint">如果宿主已更新，重新加载面板即可恢复工作台。</span>
            </div>
          </section>
        </div>
      </TooltipProvider>
    );
  }

  return <Workbench />;
}
