import { LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Workbench } from "@/features/v2/Workbench";
import { initAppearance, useStudio } from "@/store/studio-store";

export function StudioApp() {
  const available = useStudio(state => state.v2Available);
  const issue = useStudio(state => state.startupIssue);
  const themes = useStudio(state => state.themes);
  const active = useStudio(state => state.active);

  useEffect(() => {
    void useStudio.getState().load();
    return initAppearance();
  }, []);

  if (available) return <Workbench />;
  return (
    <TooltipProvider>
      <div className="flex h-screen items-center justify-center bg-background px-6 text-ink">
        {issue ? (
          <section role="alert" className="flex max-h-full w-full max-w-lg flex-col gap-2.5 overflow-auto rounded-md border border-line bg-panel p-5 shadow-[var(--ui-shadow-orb)]">
            <div className="flex items-center gap-2">
              <TriangleAlert className="size-4 flex-none text-warning" />
              <h1 className="text-ui-lg font-semibold">{issue.title}</h1>
            </div>
            <p className="text-ui-sm leading-relaxed text-ink-2">{issue.hint}</p>
            {issue.detail && (
              <pre className="max-h-28 overflow-auto rounded-sm border border-line bg-tile p-2 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-warning">
                {issue.detail}
              </pre>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" onClick={() => void useStudio.getState().load()}>{issue.retry}</Button>
              {issue.kind === 'read' && themes.length > 1 && (
                <select
                  aria-label="打开其他方案"
                  className="max-w-full rounded-sm border border-line bg-panel p-1 text-ui-sm"
                  value=""
                  onChange={event => void useStudio.getState().selectTheme(event.target.value)}
                >
                  <option value="" disabled>打开其他方案…</option>
                  {themes.filter(theme => theme.id !== active).map(theme => (
                    <option key={theme.id} value={theme.id}>{theme.label}</option>
                  ))}
                </select>
              )}
            </div>
          </section>
        ) : (
          <div role="status" className="flex items-center gap-2 text-ui-sm text-muted">
            <LoaderCircle className="v2-spin size-5" />正在读取主题库与草稿…
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
