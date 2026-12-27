import { CheckCircle2, Copy, LoaderCircle, Plus, RefreshCw, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImagesPanel } from "@/features/panels/ImagesPanel";
import { EmptyHint, TinyBadge } from "@/features/v2/controls";
import { invoke } from "@/lib/bridge";
import { humanSize } from "@/lib/format";
import * as v2 from "@/lib/v2-utils";
import { useStudio } from "@/store/studio-store";
import { auditThemeOffline, CSS_LIMIT, PLUGIN_ASSET_LIMIT } from "../../../lib/v2/offline.mjs";
import { isImportedFileLocked, sourceInfo } from "../../../lib/v2/source.mjs";

function rawField(asset: { raw?: unknown }, key: string): string {
  const raw = asset.raw && typeof asset.raw === "object" ? (asset.raw as Record<string, unknown>) : {};
  const value = raw[key];
  return typeof value === "string" ? value : "";
}

function rawMissing(asset: { raw?: unknown }): boolean {
  const raw = asset.raw && typeof asset.raw === "object" ? (asset.raw as Record<string, unknown>) : {};
  return raw.missing === true;
}

function rawError(asset: { raw?: unknown }): string {
  const raw = asset.raw && typeof asset.raw === "object" ? (asset.raw as Record<string, unknown>) : {};
  return typeof raw.error === "string" ? raw.error : "";
}

function percent(value: number, limit: number): string {
  if (!limit) return "";
  return `${Math.min(999, Math.round((value / limit) * 100))}%`;
}

export function AssetsTab() {
  const s = useStudio();
  const theme = s.draft;
  const fileRef = useRef<HTMLInputElement>(null);
  const [licenseDraft, setLicenseDraft] = useState("");
  const usedIds = useMemo(
    () => [...new Set(s.themes.flatMap((item) => imageIds(item)))],
    [s.themes],
  );
  const compiled = useMemo(() => (theme ? v2.compileTheme(theme) : null), [theme]);
  const offline = useMemo(() => {
    if (!theme) return null;
    return auditThemeOffline(theme, {
      format: "plugin",
      ...(compiled?.css ? { css: compiled.css } : {}),
      assets: s.assets.map((asset) => ({
        id: asset.id,
        name: asset.name,
        ext: asset.ext,
        bytes: asset.bytes,
        license: asset.license,
        source: rawField(asset, "source") || undefined,
        missing: rawMissing(asset),
        error: rawError(asset) || undefined,
      })),
      checkAssets: !s.assetsLoading && !s.assetsError,
      includeVariants: true,
    });
  }, [theme, compiled?.css, s.assets, s.assetsLoading, s.assetsError]);
  if (!theme) return <div className="p-3 text-ui-sm text-faint">正在读取主题…</div>;
  const stats = v2.themeStats(theme);
  const files = Object.entries(theme.files ?? {});
  const imported = sourceInfo(theme);

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-4 gap-1.5 border-b border-line p-3">
        <Stat label="组件规则" value={stats.components} />
        <Stat label="变量" value={stats.variables} />
        <Stat label="共享样式" value={stats.shared} />
        <Stat label="源码文件" value={stats.files} />
      </div>

      {/* v2 素材库 */}
      <section className="flex flex-col gap-2 border-b border-line p-3">
        <div className="flex items-center gap-2">
          <span className="text-ui-xs font-semibold text-ink-2">素材库（v2）</span>
          <span className="text-ui-2xs text-faint tabular-nums">{s.assets.length}</span>
          <span className="flex-1" />
          <Button variant="ghost" size="icon-sm" aria-label="刷新素材" title="刷新素材" disabled={s.assetsLoading} onClick={() => void s.refreshAssets()}>
            {s.assetsLoading ? <LoaderCircle className="v2-spin size-3" /> : <RefreshCw className="size-3" />}
          </Button>
          <Button size="sm" onClick={() => fileRef.current?.click()}>
            <Plus className="size-3" /> 导入素材
          </Button>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept=".png,.jpg,.jpeg,.webp,.gif,.avif,.svg,.woff2"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              const license = licenseDraft.trim();
              if (!license) {
                void s.importAssetFile(file);
                return;
              }
              // The store's existing importAssetFile action has no license argument;
              // keep using the same studio.v2 channel and pass license explicitly.
              void (async () => {
                try {
                  const bytes = new Uint8Array(await file.arrayBuffer());
                  const raw = await invoke("studio.v2", {
                    action: "importAsset",
                    name: file.name,
                    bytes,
                    license,
                  });
                  const result = raw && typeof raw === "object" ? (raw as { ok?: boolean; error?: string }) : {};
                  if (result.ok === false) throw new Error(result.error || "素材导入失败");
                  await s.refreshAssets();
                  s.setStatus(`已导入素材「${file.name}」 · 授权 ${license}`);
                  s.pushToast(
                    { key: "v2.asset", kind: "success", title: `已导入素材「${file.name}」`, detail: `授权：${license}` },
                    { ttl: 3600 },
                  );
                } catch (error) {
                  s.setStatus(`素材导入失败：${String((error as Error)?.message ?? error)}`, true, { toast: true });
                }
              })();
            }}
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Input
            value={licenseDraft}
            spellCheck={false}
            aria-label="新素材授权说明"
            placeholder="导入素材授权说明（可选，如 CC0 / MIT / 作者许可）"
            className="h-6.5 min-w-0 flex-1 text-ui-2xs"
            onChange={(event) => setLicenseDraft(event.target.value)}
          />
        </div>
        <p className="text-ui-2xs leading-relaxed text-faint">
          支持 PNG / JPEG / WebP / GIF / AVIF / SVG / WOFF2，单张上限 4MB。素材按内容寻址保存在插件数据目录；SVG 会由宿主拒绝脚本与外部引用。CSS 里用{" "}
          <code className="rounded-3xs bg-tile-hover px-1 font-mono">theme-asset://&lt;id&gt;</code> 引用（导出时由宿主内联）。
        </p>
        {s.assetsError ? (
          <p className="rounded-sm border border-line bg-warning/10 px-2 py-1.5 text-ui-2xs text-warning">
            素材接口不可用：{s.assetsError}
          </p>
        ) : null}
        {s.assets.length === 0 ? (
          <EmptyHint>
            <span>{s.assetsLoading ? "正在读取素材…" : "还没有 v2 素材"}</span>
            <span className="text-ui-2xs">导入图片 / SVG / 字体后会在这里列出；图片仍可继续用旧版图片库（下方）。</span>
          </EmptyHint>
        ) : (
          <div className="flex flex-col gap-1">
            {s.assets.map((asset) => {
              const source = rawField(asset, "source");
              const missing = rawMissing(asset);
              return (
                <div key={asset.id} className="flex items-center gap-2 rounded-sm bg-tile px-2 py-1.5">
                  <span className="grid size-8 flex-none place-items-center rounded-2xs bg-tile-deep font-mono text-[9px] uppercase text-faint">
                    {asset.ext || "asset"}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <b className="flex items-center gap-1 truncate text-ui-sm font-medium text-ink">
                      {asset.name}
                      {missing ? <TinyBadge tone="warning" title={rawError(asset) || "素材缺失或校验失败"}>校验失败</TinyBadge> : null}
                    </b>
                    <small className="truncate font-mono text-[10px] text-faint" title={asset.id}>
                      {asset.id}
                      {asset.bytes !== undefined ? ` · ${humanSize(asset.bytes)}` : ""}
                      {asset.license ? ` · ${asset.license}` : " · 未填授权"}
                      {source ? ` · 来源 ${source}` : ""}
                    </small>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`复制素材 ID ${asset.id}`}
                    title="复制素材 ID（用于 theme-asset:// 引用）"
                    onClick={() => void s.copyPath(`theme-asset://${asset.id}`)}
                  >
                    <Copy className="size-3" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 离线打包与授权检查（L17 / L22） */}
      {offline ? (
        <section className="flex flex-col gap-2 border-b border-line p-3">
          <div className="flex items-center gap-2">
            {offline.ok ? (
              <ShieldCheck className={`size-3.5 ${offline.warnings ? "text-warning" : "text-success"}`} />
            ) : (
              <ShieldAlert className="size-3.5 text-danger" />
            )}
            <span className="text-ui-xs font-semibold text-ink-2">离线与授权检查</span>
            <span className="text-ui-2xs tabular-nums text-faint">
              {offline.errors} 错误 · {offline.warnings} 警告
            </span>
            <span className="flex-1" />
            <TinyBadge tone={offline.ok ? (offline.warnings ? "warning" : "accent") : "danger"}>
              {offline.ok ? (offline.warnings ? "可导出 · 有警告" : "可离线导出") : "不可导出"}
            </TinyBadge>
          </div>
          <p className="text-ui-2xs leading-relaxed text-faint">
            按独立静态主题包（.piplug）限制预检：CSS ≤ 256 KiB、素材合计 ≤ 4 MiB、拒绝外部引用 / @import / 非白名单 data:、GIF 与缺失或未授权素材；明暗配对会分别检查。
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            <MiniStat
              label="编译 CSS"
              value={`${humanSize(offline.totals.cssBytes)} · ${percent(offline.totals.cssBytes, CSS_LIMIT)}`}
              warn={offline.variants.some((variant) => variant.cssBytes > CSS_LIMIT)}
            />
            <MiniStat
              label="引用素材"
              value={`${offline.totals.assetCount} 个 · ${humanSize(offline.totals.assetBytes)}`}
              warn={offline.totals.assetBytes > PLUGIN_ASSET_LIMIT}
            />
            <MiniStat
              label="方案"
              value={offline.variants.map((item) => (item.base === "dark" ? "暗色" : "亮色")).join(" + ") || "—"}
              warn={false}
            />
          </div>
          {offline.variants.length > 1 ? (
            <div className="flex flex-col gap-0.5 rounded-sm bg-tile px-2 py-1.5 text-ui-2xs text-faint">
              {offline.variants.map((variant) => (
                <span key={variant.name} className="flex items-center gap-2">
                  <span className="font-mono text-ink-2">{variant.base === "dark" ? "暗色" : "亮色"}</span>
                  <span>{variant.label ?? ""}</span>
                  <span className="ml-auto tabular-nums">
                    CSS {humanSize(variant.cssBytes)} · 素材 {variant.assetCount}
                  </span>
                </span>
              ))}
            </div>
          ) : null}
          {offline.issues.length ? (
            <div className="flex max-h-48 flex-col overflow-auto rounded-sm border border-line">
              {offline.issues.map((issue, index) => (
                <div
                  key={`${issue.code}-${issue.file ?? ""}-${issue.index ?? index}`}
                  className="flex items-start gap-1.5 border-b border-line px-2 py-1 text-ui-2xs last:border-b-0"
                >
                  {issue.severity === "error" ? (
                    <TriangleAlert className="mt-0.5 size-3 flex-none text-danger" />
                  ) : (
                    <TriangleAlert className="mt-0.5 size-3 flex-none text-warning" />
                  )}
                  <span className="min-w-0 flex-1 leading-relaxed text-ink-2">
                    {issue.message}
                    {issue.file ? <span className="text-faint"> · {issue.file}</span> : null}
                    {issue.index !== undefined ? <span className="text-faint"> · 偏移 {issue.index}</span> : null}
                    {issue.variant && issue.variant !== "primary" ? (
                      <span className="text-faint"> · 配对 {issue.variant === "dark" ? "暗色" : "亮色"}</span>
                    ) : null}
                  </span>
                  <span className="flex-none font-mono text-[9px] text-faint">{issue.code}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-sm bg-tile px-2 py-1.5 text-ui-2xs text-success">
              <CheckCircle2 className="size-3" /> 未发现离线引用、缺失素材或体积问题
            </div>
          )}
          {s.assetsLoading ? (
            <span className="text-ui-2xs text-faint">素材列表读取中，暂不判定缺失素材…</span>
          ) : null}
          {s.assetsError ? (
            <span className="text-ui-2xs text-warning">素材接口不可用，已跳过缺失素材检查：{s.assetsError}</span>
          ) : null}
        </section>
      ) : null}

      {/* 源码文件概览 */}
      <section className="flex flex-col gap-1.5 border-b border-line p-3">
        <span className="text-ui-xs font-semibold text-ink-2">主题文件</span>
        {files.length === 0 ? (
          <p className="text-ui-2xs text-faint">没有源码文件。</p>
        ) : (
          files.map(([name, text]) => (
            <div key={name} className="flex items-center gap-2 rounded-sm bg-tile px-2 py-1 text-ui-2xs">
              <button type="button" className="min-w-0 flex-1 truncate text-left font-mono text-ink-2 hover:underline" onClick={() => {
                s.setActiveFile(name);
                s.setRightTab("code");
              }}>
                {name}
              </button>
              {isImportedFileLocked(theme, name) ? (
                <TinyBadge tone="muted" title="导入底稿默认只读，可在代码页显式解锁">
                  底稿锁定
                </TinyBadge>
              ) : null}
              {name === "imported.css" ? <TinyBadge tone="accent">最前</TinyBadge> : <TinyBadge>最后</TinyBadge>}
              <span className="font-mono text-[10px] text-faint">{String(text ?? "").split("\n").length} 行</span>
            </div>
          ))
        )}
        {imported.hasOriginal ? (
          <p className="text-ui-2xs leading-relaxed text-faint">
            已保留原始导入 CSS（{imported.format ?? "static"} · {imported.name ?? "未命名"}）；{" "}
            {imported.locked ? "底稿当前只读，修改声明会写入 overrides.css。" : "底稿已显式解锁，可编辑可识别声明。"}
          </p>
        ) : null}
      </section>

      {/* 旧版图片库 */}
      <section className="flex flex-col">
        <div className="flex items-center gap-2 px-3 pt-3">
          <span className="text-ui-xs font-semibold text-ink-2">图片库（旧版数据目录）</span>
          <span className="text-ui-2xs text-faint tabular-nums">{s.images.length}</span>
        </div>
        <ImagesPanel
          images={s.images}
          orphans={s.orphans}
          themes={s.themes}
          usedIds={usedIds}
          previewData={s.previewData}
          pluginId={s.pluginId}
          onRemove={(id) => void s.removeImage(id)}
          onPrune={() => void s.pruneImages()}
          onDropOrphan={(path) => void s.dropOrphan(path)}
        />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-sm bg-tile py-1.5">
      <b className="text-ui-lg font-semibold text-ink tabular-nums">{value}</b>
      <span className="text-[10px] text-faint">{label}</span>
    </div>
  );
}

function MiniStat({ label, value, warn }: { label: string; value: string; warn: boolean }) {
  return (
    <div className={`flex flex-col gap-0.5 rounded-sm px-2 py-1.5 ${warn ? "bg-warning/10" : "bg-tile"}`}>
      <span className="text-[10px] text-faint">{label}</span>
      <b className={`truncate text-ui-2xs font-medium tabular-nums ${warn ? "text-warning" : "text-ink-2"}`} title={value}>
        {value}
      </b>
    </div>
  );
}

function imageIds(theme: { sidebarImage?: { on: boolean; kind?: string; image?: string }; regions?: Record<string, { image?: { on?: boolean; image?: string } }> }): string[] {
  const ids: string[] = [];
  if (theme.sidebarImage && theme.sidebarImage.on && theme.sidebarImage.kind === "image" && theme.sidebarImage.image) {
    ids.push(theme.sidebarImage.image);
  }
  for (const region of Object.values(theme.regions ?? {})) {
    if (region.image && region.image.on && region.image.image) ids.push(region.image.image);
  }
  return ids;
}
