import { Image as ImageIcon, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui/input";
import { TinyBadge } from "@/features/v2/inspector/atoms";
import { iconStyleMode, type Styles } from "@/features/v2/inspector/analysis";
import type { AssetEntry } from "@/lib/v2-types";
import { cn } from "@/lib/utils";

export type IconEditorProps = {
  id: string;
  label?: string;
  kind?: string;
  pickedKind?: string;
  styles: Styles;
  assets: AssetEntry[];
  assetsLoading: boolean;
  assetsError: string;
  disabled?: boolean;
  onRefreshAssets: () => void;
  onApplyAsset: (asset: AssetEntry) => void;
  onApplyUrl: (url: string) => void;
  onClearMask: () => void;
  onOpenCode?: () => void;
};

function assetUrl(asset: AssetEntry | string): string {
  const id = typeof asset === "string" ? asset : asset.id;
  return `theme-asset://${id}`;
}

function isSafeIconAsset(asset: AssetEntry): boolean {
  const text = `${asset.ext ?? ""} ${asset.mime ?? ""} ${asset.name ?? ""}`.toLowerCase();
  return /svg|png/.test(text) && !/\.(js|html?|css)/.test(text);
}

/** 图标替换：仅用 SVG/PNG 素材或 theme-asset:// 地址写入 mask/background，不加载脚本。 */
export function IconEditor({
  id,
  label,
  kind,
  pickedKind,
  styles,
  assets,
  assetsLoading,
  assetsError,
  disabled,
  onRefreshAssets,
  onApplyAsset,
  onApplyUrl,
  onClearMask,
}: IconEditorProps) {
  const [customUrl, setCustomUrl] = useState("");
  const mode = iconStyleMode(styles);
  const iconAssets = assets.filter(isSafeIconAsset);
  const stableId = pickedKind || kind || "";
  const maskValue = styles["mask-image"] ?? styles["-webkit-mask-image"] ?? "";
  const backgroundValue = styles["background-image"] ?? "";
  const hasMask = Boolean(maskValue);

  const applyCustom = () => {
    const next = customUrl.trim();
    if (!next) return;
    onApplyUrl(next);
    setCustomUrl("");
  };

  return (
    <div className="v2i-icon-editor">
      <div className="v2i-subhead">
        <ImageIcon className="size-3 text-faint" />
        <span className="text-ui-2xs font-medium text-ink-2">图标替换</span>
        <TinyBadge tone={mode ? "accent" : "muted"}>{mode === "mask" ? "mask-image" : mode === "background" ? "background-image" : mode === "svg" ? "SVG fill/stroke" : "通用"}</TinyBadge>
        <button
          type="button"
          className="v2i-icon-btn ml-auto"
          title="刷新素材库"
          aria-label="刷新素材库"
          disabled={disabled || assetsLoading}
          onClick={onRefreshAssets}
        >
          <RefreshCw className={cn("size-2.5", assetsLoading && "v2-spin")} />
        </button>
      </div>

      <dl className="v2i-icon-meta">
        <div>
          <dt>稳定图标标识</dt>
          <dd>
            <code>{stableId || "（由宿主 DOM 决定）"}</code>
            {stableId ? <span className="text-faint"> · kind/图标名，不绑定模拟消息</span> : null}
          </dd>
        </div>
        <div>
          <dt>目标</dt>
          <dd>
            <code>{id}</code>
            {label ? <span className="text-faint"> · {label}</span> : null}
          </dd>
        </div>
      </dl>

      <div className="v2i-icon-preview-row">
        <span className={cn("v2i-icon-preview", mode === "mask" && "is-mask")} aria-hidden>
          {hasMask ? <span className="text-[10px] font-mono text-faint">mask</span> : <span className="text-[10px] font-mono text-faint">{mode ?? "icon"}</span>}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 font-mono text-[10px] text-faint">
          {maskValue ? <span className="truncate" title={maskValue}>mask-image: {maskValue}</span> : null}
          {backgroundValue && mode === "background" ? <span className="truncate" title={backgroundValue}>background-image: {backgroundValue}</span> : null}
          {styles.fill ? <span className="truncate">fill: {styles.fill}</span> : null}
          {styles.stroke ? <span className="truncate">stroke: {styles.stroke}</span> : null}
          {!maskValue && !backgroundValue && !styles.fill && !styles.stroke ? <span>当前没有图标相关声明</span> : null}
        </div>
        {hasMask ? (
          <button
            type="button"
            className="v2i-pill-btn"
            disabled={disabled}
            title="清除 mask-image / -webkit-mask-image"
            onClick={onClearMask}
          >
            <Trash2 className="size-2.5" /> 清除遮罩
          </button>
        ) : null}
      </div>

      <div className="v2i-subsection">
        <span className="text-[10px] text-faint">从素材库选择 SVG / PNG（写入 theme-asset://，导出时由宿主内联）</span>
        {assetsError ? (
          <p className="rounded-sm bg-warning/10 px-1.5 py-1 text-[10px] text-warning">素材接口不可用：{assetsError}</p>
        ) : iconAssets.length === 0 ? (
          <p className="text-[10px] leading-relaxed text-faint">
            {assetsLoading ? "正在读取素材…" : "素材库中还没有 SVG / PNG。可到「资源」标签导入，或直接填入 theme-asset:// 地址。"}
          </p>
        ) : (
          <div className="v2i-icon-assets">
            {iconAssets.map((asset) => {
              const active = maskValue.includes(assetUrl(asset)) || backgroundValue.includes(assetUrl(asset));
              return (
                <button
                  key={asset.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  title={`${asset.name} · ${asset.id} · 点击替换图标`}
                  className={cn("v2i-icon-asset", active && "is-active")}
                  onClick={() => onApplyAsset(asset)}
                >
                  <span className="v2i-icon-asset-badge">{asset.ext || "img"}</span>
                  <span className="min-w-0 flex-1 truncate text-left text-ui-2xs text-ink-2">{asset.name}</span>
                  {active ? <TinyBadge tone="success">当前</TinyBadge> : null}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="v2i-subsection">
        <span className="text-[10px] text-faint">或手动填写安全地址（theme-asset://&lt;id&gt;）</span>
        <div className="flex items-center gap-1">
          <Input
            value={customUrl}
            spellCheck={false}
            aria-label="图标素材地址"
            placeholder="theme-asset://<id>"
            disabled={disabled}
            className="h-6 min-w-0 flex-1 font-mono text-ui-2xs"
            onChange={(event) => setCustomUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyCustom();
              }
            }}
          />
          <button type="button" className="v2i-pill-btn" disabled={disabled || !customUrl.trim()} onClick={applyCustom}>
            替换
          </button>
        </div>
        <p className="flex items-start gap-1 text-[10px] leading-relaxed text-faint">
          <ShieldCheck className="mt-0.5 size-2.5 shrink-0" />
          仅写入 CSS 的 mask/background 引用；不执行 SVG 脚本或外部网络资源。SVG 安全过滤由宿主导入与导出时完成；未提供宿主稳定图标 API 时以 mask-image 覆盖当前图标外观。
        </p>
      </div>
    </div>
  );
}
