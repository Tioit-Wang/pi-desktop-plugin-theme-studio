// Offline/package auditing shared by the Node exchange layer and the UI.
// This module must stay environment-neutral (no node: imports) so the panel can
// import the exact same checks used by export.

import { themeVariants } from './pairing.mjs';

export const CSS_LIMIT = 256 * 1024;
export const PLUGIN_ASSET_LIMIT = 4 * 1024 * 1024;
export const PROJECT_LIMIT = 16 * 1024 * 1024;
const MAX_ASSET_COUNT = 508;
const utf8 = new TextEncoder();

function record(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function byteLength(text) {
  return typeof text === 'string' ? utf8.encode(text).length : 0;
}

function short(value, max = 96) {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

const assetIdPattern = /^[a-f0-9]{64}$/;
const tokenPattern = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^'"()\s]+))\s*\)|\burl\(|@import\b|(?:-webkit-)?image-set\s*\(|\\/gi;
const dataImage = /^data:(image\/(?:png|jpeg|webp|gif|avif|svg\+xml)|font\/woff2);base64,([a-z0-9+/]+=*)$/i;
const dataSvg = /^data:image\/svg\+xml(?:;charset=utf-8)?,(.*)$/is;

/**
 * Scan CSS for resource references and offline violations. Ignores comments
 * and quoted strings that are not url() targets.
 */
export function scanCssResources(css, source = '') {
  const issues = [];
  const references = [];
  const add = (severity, code, message, index, detail) => issues.push({
    severity,
    code,
    message,
    ...(source ? { file: source } : {}),
    ...(Number.isInteger(index) ? { index } : {}),
    ...(detail ? { detail } : {}),
  });
  if (typeof css !== 'string') return { references, issues };
  tokenPattern.lastIndex = 0;
  let match;
  while ((match = tokenPattern.exec(css))) {
    const token = match[0];
    const first = token[0];
    if (first === '/' && token.startsWith('/*')) continue;
    if ((first === '"' || first === "'") && !match.slice(1).some(Boolean)) continue;
    if (/^@import\b/i.test(token)) {
      add('error', 'css-import', '静态主题不允许 @import（不能拉取外部或额外样式）', match.index, short(token));
      continue;
    }
    if (/^(?:-webkit-)?image-set\s*\($/i.test(token)) {
      add('error', 'css-image-set', 'image-set() 无法安全离线解析，请改用 url() 或显式多背景', match.index);
      continue;
    }
    if (token === '\\') {
      add('error', 'css-escape', 'CSS 中存在无法安全离线检查的转义引用', match.index);
      continue;
    }
    if (token.startsWith('url(') || token.startsWith('URL(')) {
      const target = match[1] ?? match[2] ?? match[3];
      if (target === undefined) {
        add('error', 'css-url', 'url() 缺少可离线校验的地址', match.index);
        continue;
      }
      if (target.includes('\\') || /[\x00-\x1f]/.test(target)) {
        add('error', 'css-url-escape', 'url() 不支持转义或控制字符', match.index, short(target));
        continue;
      }
      if (target.startsWith('#')) {
        references.push({ kind: 'fragment', target, offset: match.index });
        continue;
      }
      if (target.startsWith('theme-asset://')) {
        const id = target.slice('theme-asset://'.length);
        if (!assetIdPattern.test(id)) {
          add('error', 'invalid-asset-reference', '无效的 theme-asset:// 素材引用', match.index, short(target));
        } else {
          references.push({ kind: 'asset', id, target, offset: match.index });
        }
        continue;
      }
      if (/^data:/i.test(target)) {
        const svg = dataSvg.exec(target);
        if (svg) {
          let decoded = '';
          try { decoded = decodeURIComponent(svg[1]); } catch { decoded = svg[1]; }
          if (/<!|<\?(?!xml\s)|<(?:[\w.-]+:)?(?:script|style|foreignObject|iframe|object|embed|set|animate\w*)\b|\bon[\w-]+\s*=|(?:href|src)\s*=\s*(?!["']#)|url\s*\(\s*(?!["']?#)|@import|&/i.test(decoded)) {
            add('error', 'unsafe-svg-data', '内联 SVG 数据包含主动内容或外部引用', match.index, short(target, 64));
          } else {
            references.push({ kind: 'data', mime: 'image/svg+xml', bytes: byteLength(decoded), offset: match.index });
          }
          continue;
        }
        const data = dataImage.exec(target);
        if (!data) {
          add('error', 'invalid-data-url', '内联 data: 只支持位图、SVG 与 WOFF2 字体且必须为 base64', match.index, short(target, 96));
          continue;
        }
        references.push({ kind: 'data', mime: data[1], bytes: Math.floor((data[2].length * 3) / 4), offset: match.index });
        continue;
      }
      add('error', 'external-reference', `不允许外部或本地绝对引用：${short(target, 80)}`, match.index, short(target));
      continue;
    }
  }
  const stray = /theme-asset:\/\/(?![a-f0-9]{64}(?![\w.-]))/i;
  const bad = stray.exec(css);
  if (bad) add('error', 'invalid-asset-reference', '无效或截断的 theme-asset:// 素材引用', bad.index);
  return { references, issues };
}

function collectAssetRefs(value, out) {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  const pattern = /theme-asset:\/\/([a-f0-9]{64})(?![\w.-])/g;
  let match;
  while ((match = pattern.exec(text))) out.add(match[1]);
  return out;
}

function dedupe(issues) {
  const seen = new Set();
  return issues.filter(item => {
    const key = `${item.variant ?? ''}|${item.severity}|${item.code}|${item.file ?? ''}|${item.index ?? ''}|${item.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function checkVariant(variant, options, variantName, index, shared) {
  const issues = [];
  const refs = new Set();
  let cssBytes = 0;
  const add = (severity, code, message, extra = {}) => issues.push({ severity, code, message, variant: variantName, ...extra });
  const files = record(variant.files) ? variant.files : {};
  for (const [file, raw] of Object.entries(files)) {
    if (typeof raw !== 'string') {
      add('error', 'invalid-file', `源码文件不是文本：${file}`, { file });
      continue;
    }
    const bytes = byteLength(raw);
    cssBytes += bytes;
    collectAssetRefs(raw, refs);
    const scan = scanCssResources(raw, file);
    for (const item of scan.issues) issues.push({ ...item, variant: variantName });
    for (const ref of scan.references) if (ref.kind === 'asset') refs.add(ref.id);
  }
  for (const [name, value] of Object.entries(record(variant.variables) ? variant.variables : {})) {
    if (typeof value !== 'string') continue;
    collectAssetRefs(value, refs);
    for (const item of scanCssResources(value).issues) issues.push({ ...item, variant: variantName, message: `变量 ${name}: ${item.message}` });
  }
  for (const [name, styles] of Object.entries(record(variant.shared) ? variant.shared : {})) {
    if (!record(styles)) continue;
    for (const [prop, value] of Object.entries(styles)) {
      if (typeof value !== 'string') continue;
      collectAssetRefs(value, refs);
      for (const item of scanCssResources(value).issues) issues.push({ ...item, variant: variantName, message: `共享样式 ${name}.${prop}: ${item.message}` });
    }
  }
  if (Array.isArray(variant.components)) {
    for (const rule of variant.components) {
      if (!record(rule) || !record(rule.styles)) continue;
      for (const [prop, value] of Object.entries(rule.styles)) {
        if (typeof value !== 'string') continue;
        collectAssetRefs(value, refs);
        for (const item of scanCssResources(value).issues) issues.push({ ...item, variant: variantName, message: `组件 ${rule.id ?? '?'} ${prop}: ${item.message}` });
      }
    }
  }
  // Legacy v1 image fields are not CSS URLs until compiled; still collect v2 asset refs.
  collectAssetRefs({ sidebarImage: variant.sidebarImage, regions: variant.regions }, refs);
  if (options.css && index === 0) {
    cssBytes = byteLength(options.css);
    collectAssetRefs(options.css, refs);
    for (const item of scanCssResources(options.css).issues) issues.push({ ...item, variant: variantName });
  }
  const variantAssets = [];
  let assetBytes = 0;
  for (const id of [...refs].sort()) {
    const entry = shared.lookupAsset(id);
    if (!entry.ok) {
      add('error', 'missing-asset', `缺少素材 ${id}：${entry.error ?? '未找到'}`, { assetId: id });
      variantAssets.push({ id, missing: true, error: entry.error });
      continue;
    }
    const meta = entry.meta;
    if (!meta.license) {
      add('warning', 'missing-license', `素材缺少授权说明：${meta.name || id}`, { assetId: id });
    }
    if (options.format === 'plugin' && String(meta.ext || '').toLowerCase() === 'gif') {
      add('error', 'gif-not-supported', `静态主题不支持 GIF：${meta.name || id}（请改用动画 WebP）`, { assetId: id });
    }
    const bytes = Number(meta.bytes) || 0;
    assetBytes += bytes;
    variantAssets.push({ id, name: meta.name, ext: meta.ext, bytes, license: meta.license || '' });
  }
  const format = options.format ?? 'theme';
  if (format === 'plugin' && cssBytes > CSS_LIMIT) {
    add('error', 'css-too-large', `静态主题 CSS 超过 256 KiB（${cssBytes} 字节）`);
  }
  if (format === 'plugin' && assetBytes > PLUGIN_ASSET_LIMIT) {
    add('error', 'asset-budget-exceeded', `静态主题素材合计超过 4 MiB（${assetBytes} 字节）`);
  }
  if (format === 'project' && assetBytes > PROJECT_LIMIT) {
    add('error', 'asset-budget-exceeded', `项目包素材合计超过 16 MiB（${assetBytes} 字节）`);
  }
  if (variantAssets.length > MAX_ASSET_COUNT) {
    add('error', 'asset-count-exceeded', `素材数量超过 ${MAX_ASSET_COUNT} 个`);
  }
  shared.assets.set(idKey(index, variantAssets), variantAssets);
  return { issues, cssBytes, assetBytes, assetCount: variantAssets.length, refs: [...refs], assets: variantAssets };
}

function idKey(index, assets) {
  return `${index}:${assets.map(item => item.id).join(',')}`;
}

/**
 * Audit a theme (and optional paired scheme) for offline packaging and asset
 * licensing. `assets` can be a list from listAssets(); `getAsset(id)` can load
 * and verify an asset through the content-addressed store.
 */
export function auditThemeOffline(theme, options = {}) {
  const issues = [];
  if (!record(theme)) {
    return { ok: false, issues: [{ severity: 'error', code: 'invalid-theme', message: '主题数据无效' }],
      errors: 1, warnings: 0, assets: [], totals: { cssBytes: 0, assetBytes: 0 }, variants: [] };
  }
  const assetsList = Array.isArray(options.assets) ? options.assets : null;
  const byId = new Map();
  if (assetsList) for (const item of assetsList) if (record(item) && typeof item.id === 'string') byId.set(item.id, item);
  const shared = {
    assets: new Map(),
    lookupAsset(id) {
      if (typeof options.getAsset === 'function') {
        try {
          const meta = options.getAsset(id);
          if (meta && record(meta)) return { ok: true, meta };
          return { ok: false, error: '无法读取素材元数据' };
        } catch (error) {
          return { ok: false, error: error?.message || String(error) };
        }
      }
      if (options.checkAssets === false) return { ok: true, meta: { id, bytes: 0, license: '', ext: '' } };
      if (!assetsList) return { ok: true, meta: { id, bytes: 0, license: '', ext: '' } };
      const item = byId.get(id);
      if (!item) return { ok: false, error: '素材库中没有该 ID' };
      if (item.missing) return { ok: false, error: item.error || '素材缺失或校验失败' };
      if (item.error) return { ok: false, error: item.error };
      return { ok: true, meta: item };
    },
  };
  const includeVariants = options.includeVariants !== false;
  const variants = includeVariants
    ? themeVariants(theme)
    : [(() => { const copy = structuredCloneSafe(theme); delete copy.schemePair; return copy; })()];
  const summaries = [];
  variants.forEach((variant, index) => {
    const name = index === 0 ? 'primary' : variant.base;
    const result = checkVariant(variant, options, name, index, shared);
    issues.push(...result.issues);
    summaries.push({ base: variant.base, label: variant.label, name, cssBytes: result.cssBytes, assetBytes: result.assetBytes,
      assetCount: result.assetCount, refs: result.refs });
  });
  const allAssets = new Map();
  for (const list of shared.assets.values()) for (const item of list) {
    if (!allAssets.has(item.id)) allAssets.set(item.id, item);
  }
  const unique = [...allAssets.values()].sort((a, b) => a.id.localeCompare(b.id));
  const uniqueBytes = unique.reduce((sum, item) => sum + (Number(item.bytes) || 0), 0);
  const format = options.format ?? 'theme';
  if (format === 'plugin' && uniqueBytes > PLUGIN_ASSET_LIMIT) {
    issues.push({ severity: 'error', code: 'asset-budget-exceeded', message: `包内素材合计超过 4 MiB（${uniqueBytes} 字节）` });
  }
  if (format === 'project' && uniqueBytes > PROJECT_LIMIT) {
    issues.push({ severity: 'error', code: 'asset-budget-exceeded', message: `项目包素材合计超过 16 MiB（${uniqueBytes} 字节）` });
  }
  if (unique.length > MAX_ASSET_COUNT) {
    issues.push({ severity: 'error', code: 'asset-count-exceeded', message: `包内素材数量超过 ${MAX_ASSET_COUNT} 个` });
  }
  const deduped = dedupe(issues);
  const errors = deduped.filter(item => item.severity === 'error').length;
  const warnings = deduped.filter(item => item.severity === 'warning').length;
  return {
    ok: errors === 0,
    issues: deduped,
    errors,
    warnings,
    assets: unique,
    variants: summaries,
    totals: {
      cssBytes: summaries.reduce((sum, item) => sum + item.cssBytes, 0),
      assetBytes: uniqueBytes,
      assetCount: unique.length,
      dataUrls: 0,
    },
    limits: { css: CSS_LIMIT, assets: format === 'project' ? PROJECT_LIMIT : PLUGIN_ASSET_LIMIT },
  };
}

function structuredCloneSafe(value) {
  try { return structuredClone(value); } catch { return JSON.parse(JSON.stringify(value)); }
}
