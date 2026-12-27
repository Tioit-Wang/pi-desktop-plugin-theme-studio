import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { deflateRawSync } from 'node:zlib';
import { createExchange } from '../lib/v2/exchange.mjs';
import { readZip, writeZip } from '../lib/v2/exchange-zip.mjs';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
const theme = { id: 'ocean', label: '潮汐', base: 'dark', tokens: {}, files: {}, license: 'MIT' };
function setup(t) {
  const root = fs.mkdtempSync(path.join(process.env.PI_SCRATCH_DIR || os.tmpdir(), 'exchange-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return createExchange(root);
}
const archive = entries => ({ name: 'theme.zip', bytes: writeZip(new Map(Object.entries(entries))) });

test('deduplicated immutable versions, license, path, missing and tamper diagnostics', t => {
  const api = setup(t);
  const first = api.importAsset({ name: 'a.png', bytes: png, license: 'CC0' });
  assert.equal(api.importAsset({ name: 'b.png', bytes: png }).id, first.id);
  assert.throws(() => api.importAsset({ name: 'b.png', bytes: png, license: 'MIT' }), /授权冲突/);
  const next = api.importAsset({ name: 'a.png', bytes: Buffer.concat([png, png]) });
  assert.notEqual(first.id, next.id);
  assert.equal(api.listAssets().length, 2);
  assert.ok(path.isAbsolute(api.resolveAsset(first.id)));
  fs.writeFileSync(first.path, Buffer.concat([png, png]));
  assert.throws(() => api.resolveAsset(first.id), /完整性/);
  fs.unlinkSync(next.path);
  assert.ok(api.listAssets().every(item => item.missing));
  assert.throws(() => api.exportPackage({ theme, css: `url(theme-asset://${next.id})`, format: 'project' }), /缺失/);
  assert.throws(() => api.resolveAsset('../x'));
});

test('textures, SVG, WOFF2, animation and asset boundaries', t => {
  const api = setup(t);
  for (const [name, payload] of [['texture.svg', '<svg><path d="M1 1"/></svg>'], ['font.woff2', 'wOF2test'], ['anim.webp', 'RIFF0000WEBPANIM']]) {
    assert.equal(api.importAsset({ name, bytes: Buffer.from(payload) }).name, name);
  }
  for (const svg of ['<svg onload="x"/>', '<svg><script/></svg>', '<svg><image href="https://example.org"/></svg>']) {
    assert.throws(() => api.importAsset({ name: 'x.svg', bytes: Buffer.from(svg) }), /SVG/);
  }
  assert.throws(() => api.importAsset({ name: 'x.png', bytes: Buffer.alloc(4194305) }), /4 MiB/);
  for (const name of ['../x.png', 'C:\\x.png', 'a/b.png', 'nul.png', 'bad.js']) assert.throws(() => api.importAsset({ name, bytes: png }));
});

test('project carries source-only versions, preview and hashes offline', t => {
  const api = setup(t), dest = setup(t);
  const { id } = api.importAsset({ name: 'a.png', bytes: png, license: 'CC0' });
  const source = { ...theme, files: { 'imported.css': '/* x */', 'draft.css': `a{background:url(theme-asset://${id})}` } };
  const pkg = api.exportPackage({ format: 'project', theme: source, css: 'a{}', preview: png });
  const result = dest.importPackage(pkg);
  assert.deepEqual(result.theme, source);
  assert.deepEqual(result.preview, png);
  assert.equal(dest.listAssets()[0].license, 'CC0');
  assert.deepEqual(fs.readFileSync(dest.resolveAsset(id)), png);
  const files = readZip(pkg.bytes);
  files.set('theme.css', 'b{}');
  assert.throws(() => dest.importPackage({ ...pkg, bytes: writeZip(files) }), /完整性/);
  files.set('theme.css', 'a{}');
  files.delete(`assets/${id}.png`);
  assert.throws(() => dest.importPackage({ ...pkg, bytes: writeZip(files) }));
});

test('independent STORE plugin and CSS round-trip; third-party entry is never run', t => {
  const api = setup(t);
  const { id } = api.importAsset({ name: 'tile.png', bytes: png, license: 'CC0' });
  const css = `/* url(fake.png) */\na{background:url("theme-asset://${id}")}b{content:'url(x)'}`;
  const plugin = api.exportPackage({ format: 'plugin', theme, css, preview: png });
  assert.match(plugin.name, /\.piplug$/);
  assert.equal(plugin.bytes.readUInt16LE(8), 0);
  const files = readZip(plugin.bytes);
  const manifest = JSON.parse(files.get('manifest.json'));
  assert.deepEqual(manifest.permissions, ['ui.theme']);
  assert.deepEqual(manifest.contributes.themes[0].assets, [`assets/${id}.png`]);
  assert.equal(files.get('theme.css').toString(), css.replace(`theme-asset://${id}`, `assets/${id}.png`));
  files.set('main.js', 'throw new Error("must not run")');
  const copy = setup(t).importPackage({ ...plugin, bytes: writeZip(files) });
  assert.equal(copy.theme.files['imported.css'], css);
  assert.equal(copy.theme.license, 'MIT');
  assert.equal(copy.assets[0].license, 'CC0');
  assert.equal(copy.theme.originalCss, files.get('theme.css').toString());
  const flat = api.exportPackage({ format: 'css', theme, css });
  assert.match(flat.bytes.toString(), /data:image\/png;base64,/);
  assert.match(flat.bytes.toString(), /CC0/);
  assert.ok(setup(t).importPackage(flat).css.startsWith(css));
});

test('legacy ZIP remaps both v1 image fields; DEFLATE supported', t => {
  const api = setup(t);
  const image = { on: true, kind: 'image', image: 'old' };
  const legacy = { ...theme, files: undefined, sidebarImage: image, regions: { chat: { image } } };
  const result = api.importPackage(archive({ 'theme.json': JSON.stringify(legacy), 'images/old.png': png,
    'manifest.json': JSON.stringify({ format: 'pi.theme.studio/theme-export' }) }));
  assert.equal(result.theme.sidebarImage.image, `theme-asset://${result.assets[0].id}`);
  assert.equal(result.theme.regions.chat.image.image, result.theme.sidebarImage.image);
  const raw = Buffer.from(JSON.stringify(theme)), packed = deflateRawSync(raw);
  const stored = archive({ 'theme.json': raw }).bytes;
  const local = stored.subarray(0, 40), directory = stored.subarray(40 + raw.length);
  local.writeUInt16LE(8, 8); local.writeUInt32LE(packed.length, 18);
  directory.writeUInt16LE(8, 10); directory.writeUInt32LE(packed.length, 20);
  directory.writeUInt32LE(40 + packed.length, directory.length - 6);
  assert.deepEqual(api.importPackage({ name: 'v1.zip', bytes: Buffer.concat([local, packed, directory]) }).theme, theme);
});

test('reject unsafe paths, conflicts, broken CRC, missing and non-offline resources', t => {
  const api = setup(t);
  const unsafe = archive({ 'aa/file.css': 'x' });
  unsafe.bytes.write('../', 30);
  unsafe.bytes.write('../', unsafe.bytes.lastIndexOf('aa/file.css'));
  assert.throws(() => api.importPackage(unsafe), /路径/);
  assert.throws(() => api.importPackage(archive({ 'a.css': '', 'A.css': '' })), /冲突/);
  const broken = archive({ 'theme.json': JSON.stringify(theme) });
  broken.bytes[42] ^= 1;
  assert.throws(() => api.importPackage(broken), /完整性/);
  for (const css of ['@import "x";', 'a{background:url(file:///x)}', 'url(https://example.org)', 'url(../x.png)']) {
    assert.throws(() => api.importPackage({ name: 'x.css', bytes: Buffer.from(css) }));
  }
  const source = '\ufeff/* 注释 */\r\n@keyframes a{to{opacity:1}}';
  assert.equal(api.importPackage({ name: 'x.css', bytes: Buffer.from(source) }).theme.files['imported.css'], source);
  assert.throws(() => api.exportPackage({ theme, format: 'plugin', css: 'a'.repeat(262145) }), /256 KiB/);
  assert.deepEqual(api.listAssets(), []);
});
