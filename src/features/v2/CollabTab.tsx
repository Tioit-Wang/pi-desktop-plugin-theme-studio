import {
  CircleCheckBig,
  CircleStop,
  GitCompareArrows,
  History,
  Info,
  LoaderCircle,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useEffectiveTokens } from "@/features/preview/use-effective-tokens";
import { EmptyHint, TinyBadge } from "@/features/v2/controls";
import { captureSimulation, selectedKind, useLive } from '@/lib/live-canvas';
import { useCanvasSession } from './CanvasTabs';
import { v2Preview } from '@/lib/v2-bridge';
import { composeComponents } from "../../../lib/v2/compose.mjs";
import * as core from "@/lib/theme-model";
import * as v2 from "@/lib/v2-utils";
import type { Candidate, ThemeV2, TxEntry } from "@/lib/v2-types";
import { cn } from "@/lib/utils";
import { themeBase, useStudio } from "@/store/studio-store";

const SECTION_CHOICES: Array<{ key: string; label: string }> = [
  { key: "variables", label: "变量" },
  { key: "shared", label: "共享样式" },
  { key: "files", label: "源码文件" },
  { key: "tokens", label: "旧版 Token" },
  { key: "regions", label: "旧版区域" },
  { key: "sidebarImage", label: "左栏底图" },
];

// Never capture the work panel or the real conversation. This is a separate fixture render.
async function selectionImage(theme: ThemeV2, component: string, scene: string, states: string[]) {
  const shot = await v2Preview({ id: theme.id, theme, component, scene, states, width: 1280, height: 800 });
  const box = shot.bounds.find(row => row.id === component && row.width > 0 && row.height > 0);
  if (!box || !/^data:image\/png;base64,/.test(shot.image)) throw Error('该组件无独立参考图，请取消勾选局部截图');
  const image = new Image();
  image.src = shot.image;
  await image.decode();
  const x = Math.max(0, box.x), y = Math.max(0, box.y);
  const w = Math.min(1280, box.x + box.width) - x, h = Math.min(800, box.y + box.height) - y;
  if (w <= 0 || h <= 0) throw Error('参考组件不在可见区域');
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 640 / w, 400 / h);
  canvas.width = Math.ceil(w * scale); canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('无法裁剪参考图');
  const sx = image.naturalWidth / 1280, sy = image.naturalHeight / 800;
  ctx.drawImage(image, x * sx, y * sy, w * sx, h * sy, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/webp', .8).split(',')[1];
}

export function CollabTab() {
  const s = useStudio();
  const theme = s.draft;
  const emptyRef = useRef<HTMLElement | null>(null);
  const effective = useEffectiveTokens(
    emptyRef,
    [s.draft?.tokens, s.draft?.regions, s.draft?.sidebarImage, s.draft?.variables, s.draft?.shared, s.draft?.components, s.draft?.files],
    theme ? themeBase(theme) : undefined,
  );
  const [includeSelection, setIncludeSelection] = useState(true);
  const [includeImage, setIncludeImage] = useState(false);
  const [includeSource, setIncludeSource] = useState(false);
  const [includeAudit, setIncludeAudit] = useState(false);
  const [includeCandidates, setIncludeCandidates] = useState(false);
  const [showText, setShowText] = useState(false);
  const [attaching, setAttaching] = useState(false);

  const diagnostics = useMemo(() => {
    if (!theme) return [];
    const compiled = v2.compileTheme(theme, {}).diagnostics;
    const local = v2.localFileDiagnostics(theme);
    const host = s.inspect.data?.diagnostics ?? [];
    return [...compiled, ...local, ...host];
  }, [theme, s.inspect.data?.diagnostics]);

  const auditRows = useMemo(
    () => (Object.keys(effective).length ? core.audit(effective) : []),
    [effective],
  );
  const worst = auditRows.length ? core.worstRatio(auditRows) : 0;
  const lowBody = auditRows.filter((row) => row.tier === "body" && !row.bodyOk).length;

  const contextText = useMemo(() => {
    if (!theme) return "";
    const candidateSummary = s.candidates
      .map((candidate) => `${candidate.name}（r${candidate.sourceRevision ?? "?"}）：与当前相比 ${v2.summarizeDiff(candidate.theme, theme).count} 处差异`)
      .join("\n");
    return v2.buildContextText({
      theme,
      mode: s.collabMode,
      instruction: s.collabInstruction,
      selection: s.selection,
      primary: s.primary,
      states: s.selectedStates,
      catalog: s.catalog,
      includeSelection,
      includeSource,
      includeAudit,
      includeCandidates,
      activeFile: s.activeFile,
      editorSelection: s.editorSelection,
      diagnostics,
      auditSummary: `最低正文对比度 ${worst ? core.formatRatio(worst) : "—"}；${lowBody} 组正文对比度偏低（不阻止保存）。共 ${diagnostics.length} 条诊断。`,
      candidateSummary,
    });
  }, [
    theme,
    s.collabMode,
    s.collabInstruction,
    s.selection,
    s.primary,
    s.selectedStates,
    s.catalog,
    includeSelection,
    includeSource,
    includeAudit,
    includeCandidates,
    s.activeFile,
    s.editorSelection,
    diagnostics,
    worst,
    lowBody,
    s.candidates,
  ]);

  if (!theme) return <div className="p-3 text-ui-sm text-faint">正在读取主题…</div>;

  const attach = async () => {
    if (!contextText.trim() || attaching) return;
    setAttaching(true);
    try {
      if (s.comparison) throw Error('请先返回草稿或采用候选，再发送选区');
      const canvasId = useCanvasSession.getState().active;
      const live = useLive.getState();
      const selection = includeSelection ? s.selection.slice(0, 32).map(id => {
        const states = id === s.primary ? s.selectedStates : [];
        const kind = selectedKind(id, live);
        const rule = v2.findRule(theme, id, states, kind);
        return { id, states, kind, selector: s.catalog.find(item => item.id === id)?.selector,
          styles: rule?.styles, shared: rule?.shared, sharedStyles: rule?.shared ? theme.shared?.[rule.shared] : undefined };
      }) : [];
      await s.flushPatch();
      const revision = useStudio.getState().revision;
      let attachment;
      if (selection.length) {
        const sim = live.ready ? await captureSimulation() as Record<string, unknown> : {};
        const data = s.inspect.data;
        const computed = Object.fromEntries(Object.entries(data?.styles ?? {}).filter(([, v]) => v.length < 512 && !/url\(/i.test(v)));
        const references = new Set(JSON.stringify(selection).match(/--[\w-]+/g) ?? []);
        const variables = Object.fromEntries(Object.entries({ ...data?.variables, ...theme.variables }).filter(([key]) => references.has(key)));
        attachment = { type: 'theme-selection/v1', id: theme.id, canvasId, revision, selection, primary: s.primary,
          referenceWebp: includeImage && s.primary ? await selectionImage(theme, s.primary, s.catalog.find(row => row.id === s.primary)?.scene ?? 'chat', s.selectedStates) : undefined,
          computed, variables, rules: data?.rules.slice(0, 16).map(({ selector, line, file }) => ({ selector, line, file })),
          viewport: { width: s.sceneWidth, height: s.sceneHeight }, rect: live.picked?.rect,
          simulation: { home: sim.home, settings: sim.settings, workspace: sim.workspace, sidebar: sim.sidebar, overlay: sim.overlay } };
      }
      const now = useStudio.getState();
      if (now.active !== s.active || now.revision !== revision || now.syncing !== 'idle' || now.conflict || now.remoteUpdate ||
          now.primary !== s.primary || now.selectedStates !== s.selectedStates || useLive.getState().picked?.key !== live.picked?.key ||
          !v2.deepEqual(now.draft, theme) || now.selection !== s.selection ||
          canvasId !== useCanvasSession.getState().active) throw Error('画布或选区已变化，请重新确认后附加');
      await s.attachContext(contextText, { title: "附加设计上下文到宿主 AI", attachment });
    } catch (error) {
      s.setStatus(String(error), true);
    } finally {
      setAttaching(false);
    }
  };

  return (
    <div className="flex flex-col">
      {/* A03：AI 上下文入口 */}
      <section className="flex flex-col gap-2 border-b border-line p-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-3.5 text-ink-2" />
          <span className="text-ui-xs font-semibold text-ink-2">AI 协作 · 上下文</span>
        </div>
        <p className="text-ui-2xs leading-relaxed text-faint">
          选择要分享的内容。工坊将切换到并排布局，发出输入建议，由你确认后发送。参考图分析与素材生成交给 AI。若建议不可用，将复制完整上下文。
        </p>

        <ToggleGroup
          type="single"
          value={s.collabMode}
          aria-label="AI 协作模式"
          onValueChange={(value) => value && s.setCollabMode(value as "analyze" | "optimize")}
        >
          <ToggleGroupItem value="analyze" title="只分析问题，不直接改主题">
            仅分析
          </ToggleGroupItem>
          <ToggleGroupItem value="optimize" title="分析并给出 / 实施优化，可整体回退">
            分析并优化
          </ToggleGroupItem>
        </ToggleGroup>

        <Input
          value={s.collabInstruction}
          spellCheck={false}
          placeholder="可选：想优化的目标，如「提高工具区对比度，保持紧凑」"
          aria-label="协作指令"
          className="h-7 text-ui-sm"
          onChange={(event) => s.setCollabInstruction(event.target.value)}
        />

        <div className="flex flex-col gap-1">
          <CheckLine checked={includeSelection} onChange={setIncludeSelection} label={`选中组件（${s.selection.length} 个${s.selectedStates.length ? ` · ${s.selectedStates.join("+")}` : ""}）`} />
          {includeSelection && s.primary && <CheckLine checked={includeImage} onChange={setIncludeImage} label="局部截图（独立样例重渲染，不含当前会话）" />}
          <CheckLine
            checked={includeSource}
            onChange={setIncludeSource}
            label={`源码（${s.editorSelection?.file === s.activeFile && s.editorSelection.text ? `${s.activeFile} 选区/第 ${s.editorSelection.line} 行` : s.activeFile || "无文件"}）`}
          />
          <CheckLine checked={includeAudit} onChange={setIncludeAudit} label={`诊断与审计（${diagnostics.length} 条诊断 · 最低对比度 ${worst ? core.formatRatio(worst) : "—"}）`} />
          <CheckLine checked={includeCandidates} onChange={setIncludeCandidates} label={`候选对比（${s.candidates.length} 个候选）`} />
        </div>

        <div className="flex items-center gap-1.5">
          <Button variant="primary" size="sm" disabled={attaching || !contextText.trim()} onClick={() => void attach()}>
            {attaching ? <LoaderCircle className="v2-spin size-3.5" /> : <Sparkles className="size-3.5" />}
            附加到 AI 输入框并并排协作
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowText((value) => !value)}>
            {showText ? "收起上下文" : `预览上下文（${contextText.length} 字）`}
          </Button>
        </div>
        {showText ? (
          <pre className="max-h-44 overflow-auto rounded-sm border border-line bg-tile p-2 font-mono text-[10px] leading-relaxed whitespace-pre-wrap text-ink-2">
            {contextText}
          </pre>
        ) : null}
      </section>

      {/* A04：事务反馈 + 停止 + 整体回退 */}
      <section className="flex flex-col gap-2 border-b border-line p-3">
        <div className="flex items-center gap-2">
          <History className="size-3.5 text-ink-2" />
          <span className="text-ui-xs font-semibold text-ink-2">事务与回退</span>
          <span className="ml-auto font-mono text-[10px] text-faint">
            基线 {s.session.baselineRevision !== null ? `r${s.session.baselineRevision}` : "—"} · 当前 r{s.revision}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!s.session.active ? (
            <Button size="sm" onClick={() => s.startSession()}>
              <Play className="size-3" /> 开始会话（记录基线）
            </Button>
          ) : s.session.stopped ? (
            <Button size="sm" onClick={() => s.resumeSession()}>
              <Play className="size-3" /> 恢复同步
            </Button>
          ) : (
            <Button size="sm" variant="danger" onClick={() => s.stopSession()}>
              <CircleStop className="size-3" /> 停止同步
            </Button>
          )}
          <Button
            size="sm"
            variant="danger"
            disabled={s.session.baselineRevision === null && !s.session.baselineTheme}
            title="整体回退到会话基线（或最近一次协作附加时的版本）"
            onClick={() => {
              const target = s.session.baselineRevision;
              if (typeof window.confirm === "function" && !window.confirm(`整体回退到基线${target !== null ? ` r${target}` : ""}？当前草稿会被替换（宿主生成新版本）。`)) return;
              void s.rollbackSession();
            }}
          >
            <RotateCcw className="size-3" /> 整体回退
          </Button>
          <Button size="sm" variant="ghost" disabled={s.syncing === "patching"} onClick={() => void s.refreshV2("手动刷新")}>
            <RefreshCw className="size-3" /> 同步
          </Button>
          <span className="ml-auto flex items-center gap-1 text-[10px] text-faint">
            {s.syncing === "patching" ? (
              <>
                <LoaderCircle className="v2-spin size-2.5" /> 草稿同步中
              </>
            ) : s.conflict ? (
              <>
                <TriangleAlert className="size-2.5 text-danger" /> 版本冲突
              </>
            ) : s.dirty ? (
              "草稿有未保存改动"
            ) : (
              "已同步"
            )}
          </span>
        </div>
        <TxList items={s.transactions} />
      </section>

      {/* A04：多候选对比与组合 */}
      <CandidatesSection theme={theme} />
    </div>
  );
}

function CheckLine({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 text-ui-2xs text-ink-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-3 accent-[var(--ui-accent)]"
      />
      <span className="truncate">{label}</span>
    </label>
  );
}

const TX_ICON: Record<TxEntry["status"], typeof Info> = {
  pending: LoaderCircle,
  success: CircleCheckBig,
  error: TriangleAlert,
  conflict: TriangleAlert,
  info: Info,
};

function TxList({ items }: { items: TxEntry[] }) {
  const s = useStudio();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-faint">实时事务反馈</span>
        <span className="text-[10px] text-faint tabular-nums">{items.length}</span>
        <span className="flex-1" />
        {items.length ? (
          <button type="button" className="text-[10px] text-ink-2 hover:underline" onClick={() => s.clearTransactions()}>
            清空
          </button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="text-[10px] text-faint">还没有事务。编辑草稿、保存、恢复、附加上下文都会在这里留下记录。</p>
      ) : (
        <div className="flex max-h-40 flex-col gap-0.5 overflow-y-auto rounded-sm border border-line bg-tile p-1.5">
          {items.map((item) => {
            const Icon = TX_ICON[item.status];
            return (
              <div key={item.id} className="flex items-start gap-1.5 rounded-3xs px-1 py-0.5">
                <Icon
                  className={cn(
                    "mt-px size-2.5 flex-none",
                    item.status === "pending" && "v2-spin text-muted",
                    item.status === "success" && "text-success",
                    item.status === "error" && "text-danger",
                    item.status === "conflict" && "text-danger",
                    item.status === "info" && "text-muted",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-ui-2xs text-ink-2">{item.title}</span>
                    {item.revision !== undefined ? (
                      <span className="flex-none font-mono text-[9px] text-faint">r{item.revision}</span>
                    ) : null}
                    <span className="ml-auto flex-none font-mono text-[9px] text-faint">{v2.formatTime(item.at)}</span>
                  </div>
                  {item.detail ? <p className="truncate text-[10px] text-faint" title={item.detail}>{item.detail}</p> : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const SECTION_LABEL: Record<string, string> = {
  variables: "变量",
  shared: "共享",
  components: "组件",
  files: "文件",
  tokens: "Token",
  regions: "区域",
  sidebarImage: "底图",
  label: "名称",
  base: "基底",
};

function CandidatesSection({ theme }: { theme: ThemeV2 }) {
  const s = useStudio();

  return (
    <section className="flex flex-col gap-2 p-3">
      <div className="flex items-center gap-2">
        <GitCompareArrows className="size-3.5 text-ink-2" />
        <span className="text-ui-xs font-semibold text-ink-2">候选对比与组合</span>
        <span className="text-ui-2xs text-faint tabular-nums">{s.candidates.length}/4</span>
        <span className="flex-1" />
        <Button size="sm" disabled={!s.draft || s.candidates.length >= 4} onClick={() => s.addCandidate()}>
          存为候选
        </Button>
      </div>
      <p className="text-ui-2xs leading-relaxed text-faint">
        在同一画布切换候选，保留页面、输入和展开状态。采用后才会修改草稿。
      </p>
      {s.candidates.length === 0 ? (
        <EmptyHint>
          <span>还没有候选</span>
          <span className="text-ui-2xs">先「存为候选」保存当前方案，再继续修改草稿，就有了可对比的 A/B。</span>
        </EmptyHint>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {s.candidates.map((candidate) => (
            <CandidateCard key={candidate.id} candidate={candidate} theme={theme} />
          ))}
        </div>
      )}
      {s.candidates.length ? <CombineBuilder theme={theme} /> : null}
    </section>
  );
}

function CandidateCard({ candidate, theme }: { candidate: Candidate; theme: ThemeV2 }) {
  const s = useStudio();
  const diff = useMemo(() => v2.summarizeDiff(candidate.theme, theme), [candidate.theme, theme]);
  const [name, setName] = useState(candidate.name);
  useEffect(() => setName(candidate.name), [candidate.name]);
  const comparing = s.comparison?.id === candidate.id;
  const apply = () => {
    if (typeof window.confirm === "function" && !window.confirm(`采用候选「${candidate.name}」替换当前草稿？可用 Ctrl/⌘+Z 撤销。`)) return;
    s.applyCandidate(candidate.id);
  };
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-sm border border-line bg-tile">
      <Button variant="ghost" size="sm" aria-label={`对比 ${candidate.name}`} aria-pressed={comparing}
        onClick={() => useStudio.setState({ comparison: comparing ? null : candidate })}>
        {comparing ? "返回草稿" : "在画布对比"} · r{candidate.sourceRevision ?? "?"}
      </Button>
      <div className="flex min-w-0 flex-col gap-1 p-1.5">
        <Input
          value={name}
          spellCheck={false}
          aria-label="候选名称"
          className="h-5.5 px-1 text-ui-2xs"
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            if (name.trim() && name.trim() !== candidate.name) s.renameCandidate(candidate.id, name);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        <span className="truncate text-[10px] text-faint" title={Object.entries(diff.sections).map(([key, count]) => `${SECTION_LABEL[key] ?? key} ${count}`).join(" · ")}>
          {diff.count
            ? `${diff.count} 处不同 · ${Object.entries(diff.sections).map(([key, count]) => `${SECTION_LABEL[key] ?? key} ${count}`).join(" ")}`
            : "与当前相同"}
        </span>
        <div className="flex items-center gap-1">
          <Button size="sm" className="h-5.5 min-w-0 flex-1 px-1.5 text-ui-2xs" onClick={apply}>
            采用
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-5.5"
            aria-label={`删除候选 ${candidate.name}`}
            title="删除候选"
            onClick={() => s.removeCandidate(candidate.id)}
          >
            <Trash2 className="size-2.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function combineThemes(theme: ThemeV2, candidates: Candidate[], choices: Record<string, string>): ThemeV2 {
  let combined = v2.clone(theme);
  const sourceOf = (choice: string): ThemeV2 =>
    choice === "__current" ? theme : (candidates.find((item) => item.id === choice)?.theme ?? theme);
  for (const section of SECTION_CHOICES) {
    const choice = choices[`section:${section.key}`] ?? "__current";
    const source = sourceOf(choice);
    const value = (source as unknown as Record<string, unknown>)[section.key];
    if (value === undefined) delete (combined as unknown as Record<string, unknown>)[section.key];
    else (combined as unknown as Record<string, unknown>)[section.key] = v2.clone(value);
  }
  for (const candidate of candidates) {
    const ids = Object.entries(choices).filter(([key, value]) => key.startsWith("component:") && value === candidate.id)
      .map(([key]) => key.slice("component:".length));
    if (ids.length) combined = composeComponents(combined, candidate.theme, ids);
  }
  return combined;
}

function CombineBuilder({ theme }: { theme: ThemeV2 }) {
  const s = useStudio();
  const candidates = s.candidates;
  const [choices, setChoices] = useState<Record<string, string>>({});
  const { combined, error } = useMemo(() => {
    try { return { combined: combineThemes(theme, candidates, choices), error: "" }; }
    catch (cause) { return { combined: theme, error: String((cause as Error).message ?? cause) }; }
  }, [theme, candidates, choices]);
  const diff = useMemo(() => v2.summarizeDiff(theme, combined), [theme, combined]);
  const componentIds = useMemo(
    () => [...new Set([theme, ...candidates.map((item) => item.theme)].flatMap((item) => v2.rulesOf(item).map((rule) => rule.id)))],
    [theme, candidates],
  );


  const options = [{ id: "__current", name: "当前" }, ...candidates.map((item) => ({ id: item.id, name: item.name }))];
  const setChoice = (key: string, value: string) => {
    useStudio.setState({ comparison: null });
    setChoices((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="flex flex-col gap-2 rounded-sm border border-line-strong bg-tile p-2">
      <div className="flex items-center gap-2">
        <span className="text-ui-xs font-semibold text-ink-2">组合候选</span>
        <TinyBadge tone={diff.count ? "warning" : "muted"}>{diff.count ? `${diff.count} 处不同` : "与当前相同"}</TinyBadge>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" disabled={!Object.keys(choices).length} onClick={() => { useStudio.setState({ comparison: null }); setChoices({}); }}>
          重置选择
        </Button>
      </div>
      {error ? <p role="alert" className="text-ui-xs text-warning">无法组合：{error}</p> :
        <Button variant="ghost" size="sm" disabled={!diff.count} onClick={() => useStudio.setState({
          comparison: s.comparison?.theme === combined ? null : { id: "combined", name: "组合候选", theme: combined },
        })}>{s.comparison?.theme === combined ? "返回草稿" : "在画布对比组合"}</Button>}
      <div className="flex max-h-52 flex-col gap-1 overflow-y-auto pr-0.5">
        {SECTION_CHOICES.map((section) => (
          <ChoiceRow
            key={section.key}
            label={section.label}
            value={choices[`section:${section.key}`] ?? "__current"}
            options={options}
            onChange={(value) => setChoice(`section:${section.key}`, value)}
          />
        ))}
        <div className="mt-1 text-[10px] text-faint">按组件选择（逐组件取来源）</div>
        {componentIds.map((id) => (
          <ChoiceRow
            key={id}
            label={s.catalog.find((entry) => entry.id === id)?.label ?? id}
            mono
            value={choices[`component:${id}`] ?? "__current"}
            options={options}
            onChange={(value) => setChoice(`component:${id}`, value)}
          />
        ))}
      </div>
      {diff.count ? (
        <div className="flex flex-wrap gap-1">
          {Object.entries(diff.sections).map(([key, count]) => (
            <TinyBadge key={key}>
              {SECTION_LABEL[key] ?? key} {count}
            </TinyBadge>
          ))}
        </div>
      ) : null}
      <div className="flex items-center gap-1.5">
        <Button
          variant="primary"
          size="sm"
          disabled={!diff.count}
          onClick={() => {
            if (typeof window.confirm === "function" && !window.confirm("把组合结果应用到当前草稿？可用 Ctrl/⌘+Z 撤销。")) return;
            s.applyThemeToDraft(combined, "组合候选");
          }}
        >
          应用到草稿
        </Button>
        <span className="text-[10px] leading-snug text-faint">组合只改草稿，不直接覆盖已保存版本。</span>
      </div>
    </div>
  );
}

function ChoiceRow({
  label,
  value,
  options,
  onChange,
  mono,
}: {
  label: string;
  value: string;
  options: Array<{ id: string; name: string }>;
  onChange: (value: string) => void;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={cn("min-w-0 flex-1 truncate text-ui-2xs text-ink-2", mono && "font-mono text-[10px]")} title={label}>
        {label}
      </span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-5.5 w-27 flex-none px-1.5 text-ui-2xs">{options.find((item) => item.id === value)?.name ?? "当前"}</SelectTrigger>
        <SelectContent>
          {options.map((item) => (
            <SelectItem key={item.id} value={item.id}>
              {item.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
