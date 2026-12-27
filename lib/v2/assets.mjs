import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { safePath } from './exchange-zip.mjs';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const MAX_ASSET = 4 * 1024 * 1024;
export const MAX_LICENSE = 65536;
export const MAX_SOURCE = 4096;
const idPattern = /^[a-f0-9]{64}$/;
const types = {
  png: ['image/png', '89504e470d0a1a0a'], jpg: ['image/jpeg', 'ffd8ff'],
  webp: ['image/webp', '52494646'], avif: ['image/avif', '0000'],
  woff2: ['font/woff2', '774f4632'], svg: ['image/svg+xml', ''],
  gif: ['image/gif', '47494638'],
};

export function inspectAsset({ name, bytes, license = '', source = '' }) {
  if (safePath(name).includes('/') || typeof license !== 'string' || license.length > MAX_LICENSE ||
    typeof source !== 'string' || source.length > MAX_SOURCE) throw new Error('素材名称、授权说明或来源无效');
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MAX_ASSET) throw new Error(`素材为空或超过 4 MiB: ${name}`);
  const ext = path.extname(name).slice(1).toLowerCase().replace(/^jpeg$/, 'jpg');
  const data = Buffer.from(bytes);
  if (!Object.hasOwn(types, ext) || !data.subarray(0, 8).toString('hex').startsWith(types[ext][1]) ||
    (ext === 'webp' && data.toString('latin1', 8, 12) !== 'WEBP') ||
    (ext === 'avif' && !/^ftypavi[fs]$/.test(data.toString('latin1', 4, 12)))) throw new Error(`素材类型或文件头不支持: ${name}`);
  if (ext === 'svg') {
    const svg = new TextDecoder('utf-8', { fatal: true }).decode(data);
    if (!/^\s*(?:<\?xml\s[^>]*>\s*)?<svg[\s/>]/i.test(svg) ||
      /<!|<\?(?!xml\s)|<(?:[\w.-]+:)?(?:script|style|foreignObject|iframe|object|embed|set|animate\w*)\b|\bon[\w-]+\s*=|(?:href|src)\s*=\s*(?!["']#)|url\(\s*(?!["']?#)|@import|&|\\|\0/i.test(svg)) {
      throw new Error('SVG 包含主动内容或外部引用');
    }
  }
  return { id: digest(data), name, ext, mime: types[ext][0], bytes: data.length, license, ...(source ? { source } : {}) };
}

// Content-addressed immutable versions. Only derived filenames ever reach fs.
export function createAssets(dataDir) {
  const root = path.resolve(dataDir, 'assets-v2');
  fs.mkdirSync(root, { recursive: true });
  function checkRoot() {
    if (!fs.lstatSync(root).isDirectory()) throw new Error('不安全的素材目录');
  }
  function read(file, limit) {
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.size > limit) throw new Error(`素材缺失或体积异常: ${path.basename(file)}`);
    return fs.readFileSync(file);
  }
  function load(id) {
    checkRoot();
    if (typeof id !== 'string' || !idPattern.test(id)) throw new Error(`无效素材 ID: ${id}`);
    const meta = JSON.parse(read(path.join(root, `${id}.json`), 512 * 1024));
    if (!Object.hasOwn(types, meta.ext)) throw new Error('素材元数据无效');
    const file = path.join(root, `${id}.${meta.ext}`);
    const data = read(file, MAX_ASSET);
    const checked = inspectAsset({ name: meta.name, license: meta.license, source: meta.source, bytes: data });
    if (checked.id !== id || checked.ext !== meta.ext) throw new Error(`素材完整性校验失败: ${id}`);
    return { meta: { ...checked, ...(meta.source ? { source: meta.source } : {}), path: file }, data };
  }
  function writeMeta(json, meta) {
    const tmp = path.join(root, `${randomUUID()}.tmp`);
    fs.writeFileSync(tmp, JSON.stringify(meta), { flag: 'wx' });
    try { fs.renameSync(tmp, json); } finally { fs.rmSync(tmp, { force: true }); }
  }
  function importAsset(input) {
    checkRoot();
    const meta = inspectAsset(input);
    const json = path.join(root, `${meta.id}.json`);
    const file = path.join(root, `${meta.id}.${meta.ext}`);
    if (fs.lstatSync(json, { throwIfNoEntry: false })) {
      const old = load(meta.id).meta;
      if (!meta.license || old.license === meta.license) {
        // Same immutable content and compatible license: keep first-known
        // provenance, but backfill a missing source without rewriting bytes.
        if (meta.source && !old.source) {
          meta.name = old.name;
          meta.license = old.license;
        } else return old;
      } else if (old.license) throw new Error(`素材授权冲突: ${meta.id}`);
      else meta.name = old.name;
    } else if (fs.lstatSync(file, { throwIfNoEntry: false })) {
      if (digest(read(file, MAX_ASSET)) !== meta.id) throw new Error('素材文件冲突');
    } else {
      fs.writeFileSync(file, input.bytes, { flag: 'wx' });
    }
    writeMeta(json, meta);
    return { ...meta, path: file };
  }
  function listAssets() {
    checkRoot();
    return fs.readdirSync(root).filter(file => /^[a-f0-9]{64}\.json$/.test(file)).map(file => {
      const id = file.slice(0, -5);
      try { return load(id).meta; } catch (error) { return { id, missing: true, error: error.message }; }
    });
  }
  function verifyAsset(id) {
    try { return { ok: true, ...load(id).meta }; } catch (error) { return { ok: false, id, error: error.message }; }
  }
  return { importAsset, listAssets, resolveAsset: id => load(id).meta.path, load, verifyAsset };
}
