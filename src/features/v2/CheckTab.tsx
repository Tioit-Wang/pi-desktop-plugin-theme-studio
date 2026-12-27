import { CircleCheckBig, Info, TriangleAlert } from "lucide-react";
import { useMemo, useRef } from "react";

import { AuditPanel } from "@/features/panels/AuditPanel";
import { useEffectiveTokens } from "@/features/preview/use-effective-tokens";
import { TinyBadge } from "@/features/v2/controls";
import { imageUrl } from "@/lib/bridge";
import * as core from "@/lib/theme-model";
import * as v2 from "@/lib/v2-utils";
import type { DiagnosticItem } from "@/lib/v2-types";
import { cn } from "@/lib/utils";
import { themeBase, useStudio } from "@/store/studio-store";

export function CheckTab() {
  const s = useStudio();
  const theme = s.draft;
  const emptyRef = useRef<HTMLElement | null>(null);
  const effective = useEffectiveTokens(
    emptyRef,
    [s.draft?.tokens, s.draft?.regions, s.draft?.sidebarImage, s.draft?.variables, s.draft?.shared, s.draft?.components, s.draft?.files],
    theme ? themeBase(theme) : undefined,
  );

  const engine = useMemo(() => {
    if (!theme) return { css: "", diagnostics: [], sources: [] } as v2.CompileOutput;
    return v2.compileTheme(theme, {
      resolveImage: (image) => imageUrl(image.image ?? "", s.images, s.previewData, s.pluginId),
    });
  }, [theme, s.images, s.previewData, s.pluginId]);

  const local = useMemo(() => (theme ? v2.localFileDiagnostics(theme) : []), [theme]);
  const host = s.inspect.data?.diagnostics ?? [];
  const all = [...engine.diagnostics, ...local, ...host];
  const errors = all.filter((item) => item.severity === "error").length;
  const warnings = all.filter((item) => item.severity === "warning").length;
  const rows = useMemo(() => (Object.keys(effective).length ? core.audit(effective) : []), [effective]);
  const worst = rows.length ? core.worstRatio(rows) : 0;

  if (!theme) return <div className="p-3 text-ui-sm text-faint">正在读取主题…</div>;

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-2 border-b border-line px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-ui-xs font-semibold text-ink-2">诊断</span>
          {errors ? (
            <TinyBadge tone="danger">{errors} 错误</TinyBadge>
          ) : (
            <TinyBadge tone="success">
              <CircleCheckBig className="mr-0.5 size-2.5" /> 0 错误
            </TinyBadge>
          )}
          {warnings ? <TinyBadge tone="warning">{warnings} 警告</TinyBadge> : null}
          <span className="ml-auto text-ui-2xs text-faint">不阻断保存</span>
        </div>
        <p className="text-ui-2xs leading-relaxed text-faint">
          审计只在宿主应用主题时按级别拦截危险内容；这里的引擎 / 源码 / inspect 诊断与对比度结果都不阻止保存，由你决定是否继续修改。
        </p>
      </div>

      <DiagnosticGroup title="引擎编译诊断" items={engine.diagnostics} />
      <DiagnosticGroup title="源码文件检查" items={local} />
      <DiagnosticGroup title="宿主 inspect 诊断" items={host} />

      <div className="flex flex-col gap-2 border-t border-line px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-ui-xs font-semibold text-ink-2">对比度审计</span>
          <span className="text-ui-2xs text-faint">WCAG 2.1 · 不阻断保存</span>
          <span className="ml-auto text-ui-2xs text-ink-2">
            最低正文{" "}
            <b
              className={cn(
                "tabular-nums",
                !worst ? "text-muted" : worst >= 4.5 ? "text-success" : worst >= 3 ? "text-warning" : "text-danger",
              )}
            >
              {worst ? core.formatRatio(worst) : "—"}
            </b>
          </span>
        </div>
        <div className="rounded-sm border border-line bg-tile p-1.5">
          <AuditPanel effective={effective} />
        </div>
      </div>
    </div>
  );
}

function DiagnosticGroup({ title, items }: { title: string; items: DiagnosticItem[] }) {
  const s = useStudio();
  return (
    <section className="border-b border-line px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span className="text-ui-xs font-semibold text-ink-2">{title}</span>
        <span className="text-ui-2xs text-faint tabular-nums">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="mt-1 text-ui-2xs text-faint">没有发现问题。</p>
      ) : (
        <div className="mt-1.5 flex flex-col gap-1">
          {items.map((item, index) => {
            const Icon = item.severity === "error" ? TriangleAlert : item.severity === "warning" ? TriangleAlert : Info;
            return (
              <div
                key={`${item.code ?? "diag"}-${index}`}
                className="flex items-start gap-1.5 rounded-sm bg-tile px-2 py-1.5"
              >
                <Icon
                  className={cn(
                    "mt-px size-3 flex-none",
                    item.severity === "error" ? "text-danger" : item.severity === "warning" ? "text-warning" : "text-muted",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-ui-2xs leading-relaxed break-words text-ink-2">{item.message}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-faint">
                    {item.code ? <code className="font-mono">{item.code}</code> : null}
                    {item.id ? (
                      <button
                        type="button"
                        className="text-ink-2 hover:underline"
                        onClick={() => s.locateComponent(item.id!)}
                      >
                        组件 {item.id}
                      </button>
                    ) : null}
                    {item.file ? (
                      <button
                        type="button"
                        className="font-mono text-ink-2 hover:underline"
                        onClick={() => s.requestEditorJump(item.file!, item.line ?? 1)}
                      >
                        {item.file}
                        {item.line ? `:${item.line}` : ""}
                      </button>
                    ) : null}
                    {item.source ? <span>{item.source === "engine" ? "引擎" : item.source === "local" ? "本地" : "宿主"}</span> : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
