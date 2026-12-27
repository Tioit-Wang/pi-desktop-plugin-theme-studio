export const CSS_LIMIT: number;
export const PLUGIN_ASSET_LIMIT: number;
export const PROJECT_LIMIT: number;

export type OfflineIssue = {
  severity: "error" | "warning";
  code: string;
  message: string;
  variant?: string;
  file?: string;
  index?: number;
  assetId?: string;
  detail?: string;
};

export type OfflineAsset = {
  id: string;
  name?: string;
  ext?: string;
  bytes?: number;
  license?: string;
  source?: string;
  missing?: boolean;
  error?: string;
};

export type OfflineOptions = {
  format?: "theme" | "plugin" | "css" | "project";
  css?: string;
  assets?: OfflineAsset[];
  getAsset?: (id: string) => OfflineAsset | undefined | null;
  checkAssets?: boolean;
  includeVariants?: boolean;
};

export type OfflineReport = {
  ok: boolean;
  issues: OfflineIssue[];
  errors: number;
  warnings: number;
  assets: OfflineAsset[];
  variants: Array<{
    base: string;
    label?: string;
    name: string;
    cssBytes: number;
    assetBytes: number;
    assetCount: number;
    refs: string[];
  }>;
  totals: { cssBytes: number; assetBytes: number; assetCount: number; dataUrls: number };
  limits: { css: number; assets: number };
};

export function scanCssResources(css: string, source?: string): {
  references: Array<Record<string, unknown>>;
  issues: OfflineIssue[];
};
export function auditThemeOffline(theme: unknown, options?: OfflineOptions): OfflineReport;
