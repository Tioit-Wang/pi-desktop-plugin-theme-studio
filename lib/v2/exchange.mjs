import { posix } from 'node:path';
import { createAssets, digest, inspectAsset, MAX_ASSET } from './assets.mjs';
import { readZip, safePath, writeZip } from './exchange-zip.mjs';
import { compile } from './compiler.mjs';
import { markImportedSource } from './source.mjs';
import { attachPair, pairInfo, themeVariants } from './pairing.mjs';
import { auditThemeOffline } from './offline.mjs';

const PROJECT = 'pi.theme.studio/project';
const LEGACY = 'pi.theme.studio/theme-export';
const LIMIT = 16 * 1024 * 1024;
const ref = /theme-asset:\/\/([a-f0-9]{64})(?![\w.-])/g;
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const json = value => Buffer.from(JSON.stringify(value, null, 2));
function text(bytes) {
  if (!bytes || bytes.length > LIMIT) throw new Error('文件缺失或超过 16 MiB');
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
}
function parse(bytes) {
  return JSON.parse(text(bytes).replace(/^\ufeff/, ''), (key, value) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error('非法 JSON 字段');
    return value;
  });
}
function validate(theme) {
  if (!record(theme) || typeof theme.id !== 'string' || !/^[a-zA-Z][\w-]{0,63}$/.test(theme.id) ||
    typeof theme.label !== 'string' || !theme.label.trim() || !['light', 'dark'].includes(theme.base) ||
    !record(theme.files)) throw new Error('主题格式不正确');
  const seen = new Set();
  for (const [key, css] of Object.entries(theme.files)) {
    const normalized = safePath(key).normalize('NFC').toLowerCase();
    if (seen.has(normalized) || typeof css !== 'string') throw new Error(`源码冲突或无效: ${key}`);
    seen.add(normalized);
  }
  if (theme.source !== undefined) {
    if (!record(theme.source) || (theme.source.locked !== undefined && typeof theme.source.locked !== 'boolean') ||
      (theme.source.file !== undefined && typeof theme.source.file !== 'string')) throw new Error('导入源元数据格式不正确');
  }
  if (theme.schemePair !== undefined) {
    const pair = theme.schemePair;
    if (!record(pair) || !record(pair.counterpart) || !['light', 'dark'].includes(pair.counterpart.base) ||
      pair.counterpart.base === theme.base || !record(pair.counterpart.files) ||
      Object.values(pair.counterpart.files).some(css => typeof css !== 'string') ||
      (pair.counterpart.id !== undefined &&
        (typeof pair.counterpart.id !== 'string' || !/^[a-zA-Z][\w-]{0,63}$/.test(pair.counterpart.id)))) throw new Error('明暗配对格式不正确');
    const pairSeen = new Set();
    for (const key of Object.keys(pair.counterpart.files)) {
      const normalized = safePath(key).normalize('NFC').toLowerCase();
      if (pairSeen.has(normalized)) throw new Error(`配对源码冲突: ${key}`);
      pairSeen.add(normalized);
    }
  }
  return theme;
}
function references(value) {
  const ids = new Set();
  const rest = value.replace(ref, (_, id) => { ids.add(id); return ''; });
  if (/theme-asset:\/\//i.test(rest)) throw new Error('无效素材引用');
  return ids;
}

// Transform only url() tokens, not literal content strings or comments. Imports
// never fetch URLs. The application/host still audits CSS before activation.
function urls(css, resolve) {
  const tokens = /\/\*[\s\S]*?(?:\*\/|$)|\"(?:\\[\s\S]|[^\"\\])*\"|'(?:\\[\s\S]|[^'\\])*'|\burl\(\s*(?:\"([^\"]*)\"|'([^']*)'|([^'\"()\s]+))\s*\)|\burl\(|@import\b|(?:-webkit-)?image-set\s*\(|\\/gi;
  return css.replace(tokens, (token, a, b, c) => {
    if (/^[\"'/]/.test(token)) return token;
    const target = a ?? b ?? c;
    if (!target || target.includes('\\')) throw new Error('不支持外部或转义的 CSS 引用');
    if (target.startsWith('#')) return token;
    const next = resolve(target);
    return next === target ? token : token.replace(target, () => next);
  });
}
function inline(target, stage) {
  const svg = /^data:image\/svg\+xml(?:;charset=utf-8)?,(.*)$/is.exec(target);
  if (svg) {
    const input = { name: 'inline.svg', bytes: Buffer.from(decodeURIComponent(svg[1])) };
    inspectAsset(input);
    return stage ? stage(input) : target;
  }
  const match = /^data:(image\/(?:png|jpeg|webp|gif|avif|svg\+xml)|font\/woff2);base64,([a-z0-9+/]+=*)$/i.exec(target);
  if (!match) throw new Error(`素材缺失或不是离线引用: ${target.slice(0, 100)}`);
  const ext = match[1].split('/')[1].split('+')[0].toLowerCase();
  const input = { name: `inline.${ext}`, bytes: Buffer.from(match[2], 'base64') };
  inspectAsset(input);
  return stage ? stage(input) : target;
}
function previewBytes(preview) {
  const bytes = typeof preview === 'string' ? Buffer.from(preview.replace(/^data:image\/png;base64,/, ''), 'base64') : preview;
  inspectAsset({ name: 'preview.png', bytes });
  return Buffer.from(bytes);
}

function cssForVariant(theme, variant, providedCss) {
  // The caller's compiled CSS belongs to the primary/current base. A paired
  // counterpart is compiled with the same engine; its native files remain opaque.
  if (variant.base === theme.base && typeof providedCss === 'string') return providedCss;
  return compile(variant).css;
}

function licenseFor(theme) {
  return typeof theme.license === 'string' ? theme.license : '';
}

export function createExchange(dataDir) {
  const { load, ...assets } = createAssets(dataDir);

  function assetBundle(ids, format) {
    const files = new Map(), metadata = [], replacements = new Map();
    let total = 0;
    for (const id of ids) {
      const { meta, data } = load(id);
      total += data.length;
      if (total > LIMIT || (format === 'plugin' && total > MAX_ASSET)) throw new Error('素材总体积超限');
      if (format === 'plugin' && meta.ext === 'gif') throw new Error('宿主静态主题不支持 GIF，请使用动画 WebP');
      const file = `assets/${id}.${meta.ext}`;
      metadata.push({
        id, file, name: meta.name, license: meta.license, bytes: meta.bytes,
        ...(meta.source ? { source: meta.source } : {}),
      });
      files.set(file, data);
      replacements.set(`theme-asset://${id}`, format === 'css' ? `data:${meta.mime};base64,${data.toString('base64')}` : file);
    }
    return { files, metadata, replacements, total };
  }

  function transformCss(css, replacements) {
    let size = Buffer.byteLength(css);
    return urls(css, target => {
      const next = replacements.get(target) ?? inline(target);
      size += next.length - target.length;
      if (size > LIMIT) throw new Error('内联 CSS 体积超限');
      return next;
    });
  }

  function exportPackage({ theme, css, format, preview, variant }) {
    if (!['plugin', 'project', 'css'].includes(format) || typeof css !== 'string' || Buffer.byteLength(css) > LIMIT) throw new Error('导出格式或 CSS 体积无效');
    const source = json(theme);
    validate(parse(source));
    const mode = variant ?? 'current';
    if (!['current', 'dark', 'light', 'pair'].includes(mode)) throw new Error('导出方案无效');
    const pair = pairInfo(theme);
    if (mode === 'pair' && (format === 'css' || format === 'project')) throw new Error('只有静态主题插件支持成对导出');
    if (mode === 'pair' && !pair.paired) throw new Error('当前主题没有明暗配对');
    if ((mode === 'dark' || mode === 'light') && !themeVariants(theme).some(item => item.base === mode)) throw new Error(`当前主题没有 ${mode} 方案`);

    const auditTarget = mode === 'current' || mode === 'pair'
      ? theme
      : themeVariants(theme).find(item => item.base === mode);
    const auditReport = auditThemeOffline(auditTarget, {
      format,
      css: mode === 'current' || (mode !== 'pair' && auditTarget?.base === theme.base)
        ? css
        : mode === 'pair' ? css : compile(auditTarget).css,
      getAsset: id => load(id).meta,
    });
    const offlineError = auditReport.issues.find(issue => issue.severity === 'error');
    if (offlineError) throw new Error(`离线检查失败：${offlineError.message}`);

    // Project packages are source-complete. By default they carry the whole
    // theme (including its optional pair) and keep existing compatibility.
    if (format === 'project') {
      const target = mode === 'current' ? theme : themeVariants(theme).find(item => item.base === mode);
      const targetSource = mode === 'current' ? source : json(target);
      validate(parse(targetSource));
      const targetCss = mode === 'current' ? css : cssForVariant(theme, target, css);
      const ids = references(mode === 'current' ? `${targetSource}\n${css}` : `${targetSource}\n${targetCss}`);
      const { files, metadata } = assetBundle(ids, format);
      if (preview != null) files.set('preview.png', previewBytes(preview));
      files.set('theme.json', targetSource);
      files.set('theme.css', Buffer.from(targetCss));
      files.set('manifest.json', json({
        format: PROJECT, schemaVersion: 2, assets: metadata,
        hashes: Object.fromEntries([...files].map(([file, bytes]) => [file, digest(bytes)])),
      }));
      return { name: `${target.id}.zip`, bytes: writeZip(files) };
    }

    // Select output themes / CSS.
    const outputs = [];
    if (mode === 'pair') {
      for (const item of themeVariants(theme)) {
        outputs.push({ theme: item, css: cssForVariant(theme, item, css), path: item.base === theme.base ? 'theme.css' : `theme-${item.base}.css` });
      }
      if (outputs.length !== 2) throw new Error('当前主题没有明暗配对');
    } else {
      const target = mode === 'current' ? theme : themeVariants(theme).find(item => item.base === mode);
      outputs.push({ theme: target, css: cssForVariant(theme, target, css), path: 'theme.css' });
    }

    const ids = new Set();
    for (const output of outputs) {
      for (const id of references(output.css)) ids.add(id);
      if (format === 'plugin') references(`${source}\n${JSON.stringify(output.theme)}\n${output.css}`);
    }
    const { files, metadata, replacements } = assetBundle(ids, format);
    const transformed = outputs.map(output => ({ ...output, output: transformCss(output.css, replacements) }));
    if (format === 'css') {
      const { theme: target, output } = transformed[0];
      const license = licenseFor(target) || licenseFor(theme);
      if (license || metadata.some(item => item.license)) {
        const notes = [license, ...metadata.map(m => m.license && `${m.name}: ${m.license}`)].filter(Boolean);
        const bytes = Buffer.from(output + notes.map(note => `\n/*! ${note.replaceAll('*/', '* /')} */`).join(''));
        if (bytes.length > LIMIT) throw new Error('CSS 体积超限');
        return { name: `${target.id}.css`, bytes };
      }
      const bytes = Buffer.from(output);
      if (bytes.length > LIMIT) throw new Error('CSS 体积超限');
      return { name: `${target.id}.css`, bytes };
    }

    for (const item of transformed) {
      if (!item.output.trim() || Buffer.byteLength(item.output) > 256 * 1024) throw new Error('静态主题 CSS 为空或超过 256 KiB');
    }
    const primary = transformed[0].theme;
    const usedThemeIds = new Set();
    const manifestThemes = transformed.map((item) => {
      let id = item.theme.id || theme.id;
      if (usedThemeIds.has(id)) id = `${id}-${item.theme.base}`;
      usedThemeIds.add(id);
      return {
        id, label: item.theme.label || theme.label, base: item.theme.base,
        path: item.path, assets: metadata.map(entry => entry.file),
      };
    });
    const manifest = {
      schemaVersion: 1, id: `local.theme.${primary.id || theme.id}`, name: primary.label || theme.label,
      version: '1.0.0', main: 'main.js', permissions: ['ui.theme'],
      contributes: { themes: manifestThemes },
    };
    files.set('manifest.json', json(manifest));
    files.set('main.js', 'module.exports = { onLoad() {}, onUnload() {} };\n');
    for (const item of transformed) files.set(item.path, item.output);
    const license = licenseFor(primary) || licenseFor(theme);
    if (license) files.set('LICENSE', license);
    files.set('asset-licenses.json', json(Object.fromEntries(metadata.map(item => [item.file, item.license]))));
    if (metadata.some(item => item.source)) {
      files.set('asset-sources.json', json(Object.fromEntries(metadata.map(item => [item.file, item.source ?? '']))));
    }
    if (preview != null) files.set('preview.png', previewBytes(preview));
    return { name: `${manifest.id}-${manifest.version}.piplug`, bytes: writeZip(files) };
  }

  /**
   * Export each variant of a paired theme as its own independent package. This
   * is the building block for "明暗配对 + 独立包"; studio.mjs currently exposes
   * the single current package through its existing export action.
   */
  function exportVariants({ theme, css, preview, format = 'plugin' } = {}) {
    if (!record(theme)) throw new Error('主题格式不正确');
    validate(parse(json(theme)));
    return themeVariants(theme).map((variant) => {
      const variantCss = variant.base === theme.base && typeof css === 'string' ? css : compile(variant).css;
      const result = exportPackage({ theme: variant, css: variantCss, format, preview });
      return { id: variant.id, base: variant.base, label: variant.label, name: result.name, bytes: result.bytes };
    });
  }

  function importPackage({ name, bytes }) {
    if (!(bytes instanceof Uint8Array) || bytes.length > 32 * 1024 * 1024 || safePath(name).includes('/')) throw new Error('包名称或体积无效');
    const plain = /\.css$/i.test(name);
    if (!plain && !/\.(zip|piplug)$/i.test(name)) throw new Error('未知包格式');
    const files = plain ? new Map() : readZip(Buffer.from(bytes));
    const manifest = files.has('manifest.json') ? parse(files.get('manifest.json')) : {};
    const pending = new Map();
    let total = 0;
    function stage(input) {
      const meta = inspectAsset(input);
      const existing = pending.get(meta.id);
      if (!existing) total += meta.bytes;
      if (total > LIMIT || pending.size > 508) throw new Error('素材数量或总体积超限');
      if (existing?.license && input.license && existing.license !== input.license) throw new Error('素材授权冲突');
      if (!existing || input.license) pending.set(meta.id, input);
      return `theme-asset://${meta.id}`;
    }
    let theme, css, originalCss, format;
    if (plain || manifest.contributes?.themes) {
      const themes = manifest.contributes?.themes;
      if (!plain && (!Array.isArray(themes) || themes.length < 1 || themes.length > 2 || themes.some(entry => !record(entry)))) {
        throw new Error('静态主题数量冲突');
      }
      // A two-theme static plugin is accepted only as a dark/light pair; a
      // single-theme package remains byte-compatible with previous imports.
      if (themes?.length === 2) {
        const bases = themes.map(entry => entry.base);
        if (new Set(bases).size !== 2 || !bases.includes('dark') || !bases.includes('light')) {
          throw new Error('静态主题数量冲突');
        }
      }
      format = plain ? 'css' : 'plugin';
      const entry = plain ? {} : themes[0];
      const label = entry.label || manifest.name || name.slice(0, -4) || 'Imported';
      const licenseFile = [...files.keys()].find(file => /^licen[cs]e(?:\.txt|\.md)?$/i.test(file));
      const license = licenseFile ? text(files.get(licenseFile)) : manifest.license || '';
      if (files.has('asset-licenses.json') && !record(parse(files.get('asset-licenses.json')))) throw new Error('素材授权清单无效');
      const licenses = files.has('asset-licenses.json') ? parse(files.get('asset-licenses.json')) : {};
      const sources = files.has('asset-sources.json') ? parse(files.get('asset-sources.json')) : {};
      if (files.has('asset-sources.json') && !record(sources)) throw new Error('素材来源清单无效');
      const sourceLabel = String(name).slice(0, 4090);
      function buildStaticTheme(entryValue, fallbackBase, entryIndex = 0) {
        if (themes && themes.length && (typeof entryValue.path !== 'string' || !/\.css$/i.test(entryValue.path))) {
          throw new Error('静态主题路径必须是 CSS');
        }
        if (!Array.isArray(entryValue.assets ?? [])) throw new Error('静态素材清单无效');
        const paths = new Map();
        for (const file of entryValue.assets ?? []) {
          const key = safePath(file.replace(/^\.\//, ''));
          if (paths.has(key)) throw new Error('静态素材路径冲突');
          paths.set(key, stage({
            name: posix.basename(key), bytes: files.get(key),
            license: licenses[key] ?? entryValue.license ?? license,
            source: typeof sources[key] === 'string' ? sources[key] : sourceLabel,
          }));
        }
        const entryOriginalCss = text(plain ? bytes : files.get(safePath(entryValue.path.replace(/^\.\//, ''))));
        const entryCss = urls(entryOriginalCss, target => paths.get(target.replace(/^\.\//, '')) ?? inline(target, input => stage({
          ...input, license: entryValue.license ?? license, source: sourceLabel,
        })));
        const base = entryValue.base === 'light' ? 'light' : (entryValue.base === 'dark' ? 'dark' : (fallbackBase || 'dark'));
        const fallbackId = `imported-${digest(bytes).slice(0, 12)}${entryIndex ? `-${base}` : ''}`;
        const id = entryValue.id || fallbackId;
        const themeValue = {
          id, label: entryValue.label || label, base, tokens: {}, regions: {},
          files: { 'imported.css': entryCss }, license: entryValue.license ?? license,
        };
        return {
          theme: markImportedSource(themeValue, {
            format, name: plain ? name : `${sourceLabel}#${entryValue.path}`, file: 'imported.css',
            originalCss: entryOriginalCss, locked: true,
          }),
          css: entryCss, originalCss: entryOriginalCss,
        };
      }
      if (plain) {
        const built = buildStaticTheme({}, 'dark');
        theme = built.theme; css = built.css; originalCss = built.originalCss;
      } else {
        const primary = buildStaticTheme(themes[0], 'dark');
        theme = primary.theme; css = primary.css; originalCss = primary.originalCss;
        if (themes.length === 2) {
          const other = buildStaticTheme(themes[1], 'light', 1);
          // Keep the first entry as the primary theme; the second is stored as
          // the paired counterpart so both remain independently usable.
          theme.schemaVersion = 2;
          theme.variables = {};
          theme.shared = {};
          theme.components = [];
          theme = attachPair(theme, { schemaVersion: 2, variables: {}, shared: {}, components: [], ...other.theme });
          // originalCss at top-level always describes the imported primary CSS.
          originalCss = primary.originalCss;
        }
      }
    } else {
      theme = parse(files.get('theme.json'));
      css = files.has('theme.css') ? text(files.get('theme.css')) : '';
      if (manifest.format === PROJECT) {
        format = 'project';
        if (manifest.schemaVersion !== 2 || !Array.isArray(manifest.assets) || !record(manifest.hashes) || !files.has('theme.css')) throw new Error('项目清单无效');
        if (Object.keys(manifest.hashes).length !== files.size - 1) throw new Error('项目文件缺失或清单不一致');
        for (const [file, data] of files) {
          if (file !== 'manifest.json' && digest(data) !== manifest.hashes[file]) throw new Error(`项目完整性校验失败: ${file}`);
        }
        for (const item of manifest.assets) {
          if (pending.has(item.id)) throw new Error('素材 ID 冲突');
          const input = {
            name: item.name, license: item.license,
            source: typeof item.source === 'string' ? item.source : '',
            bytes: files.get(safePath(item.file)),
          };
          if (stage(input) !== `theme-asset://${item.id}` || item.bytes !== input.bytes.length) throw new Error('素材 ID 或大小不匹配');
        }
      } else {
        if (manifest.format && manifest.format !== LEGACY) throw new Error('未知项目版本');
        format = 'legacy';
        theme.files ??= {};
        const images = [theme.sidebarImage, ...Object.values(theme.regions ?? {}).map(region => region?.image)];
        for (const image of images) {
          if (!image?.image || image.image.startsWith('theme-asset://')) continue;
          const key = safePath(`images/${image.image}.png`);
          if (!files.has(key) && image.on !== true) continue;
          image.image = stage({ name: posix.basename(key), bytes: files.get(key) });
        }
      }
    }
    validate(theme);
    const ids = references(`${JSON.stringify(theme)}\n${css}`);
    for (const id of ids) if (!pending.has(id)) throw new Error(`包内素材缺失: ${id}`);
    const preview = files.has('preview.png') ? previewBytes(files.get('preview.png')) : undefined;
    return { theme, format, css, originalCss, preview, assets: [...pending.values()].map(assets.importAsset) };
  }

  /** Shared offline/license audit using the same checks as export/import. */
  function checkOffline({ theme, css, format = 'plugin' } = {}) {
    if (!record(theme)) throw new Error('主题格式不正确');
    validate(parse(json(theme)));
    return auditThemeOffline(theme, {
      format, ...(typeof css === 'string' ? { css } : {}),
      getAsset: id => load(id).meta,
    });
  }

  return { ...assets, exportPackage, exportVariants, importPackage, checkOffline };
}
