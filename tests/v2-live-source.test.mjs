import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createExchange } from '../lib/v2/exchange.mjs';
import { readZip, writeZip } from '../lib/v2/exchange-zip.mjs';
import {
  isImportedFileLocked, markImportedSource, parseCss, removeCssDeclaration,
  sourceInfo, updateCssDeclaration, upsertCssDeclaration, withSourceLock,
} from '../lib/v2/source.mjs';
import {
  attachPair, detachPair, mirrorAsCounterpart, pairInfo, themeVariants,
  updateVariant, variantTheme,
} from '../lib/v2/pairing.mjs';
import { auditThemeOffline, CSS_LIMIT, scanCssResources } from '../lib/v2/offline.mjs';
import { compile } from '../lib/v2/compiler.mjs';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
const assetId = 'a'.repeat(64);

function setup(t) {
  const root = fs.mkdtempSync(path.join(process.env.PI_SCRATCH_DIR || os.tmpdir(), 'live-source-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
function archive(entries) {
  return { name: 'theme.zip', bytes: writeZip(new Map(Object.entries(entries))) };
}
function baseTheme(overrides = {}) {
  return {
    id: 'ocean', label: '潮汐', base: 'dark', tokens: {}, regions: {},
    files: { 'imported.css': '.card { color: #fff; }\n' }, license: 'MIT', ...overrides,
  };
}

test('imported source is locked by default and explicit unlock keeps the original CSS', () => {
  const plain = baseTheme();
  assert.equal(sourceInfo(plain).locked, false);
  assert.equal(sourceInfo(plain).hasOriginal, false);
  const imported = markImportedSource(plain, {
    format: 'css', name: 'third-party.css', originalCss: '.card{color:#fff}\r\n',
  });
  assert.equal(imported.originalCss, '.card{color:#fff}\r\n');
  assert.equal(sourceInfo(imported).locked, true);
  assert.equal(isImportedFileLocked(imported, 'imported.css'), true);
  assert.equal(isImportedFileLocked(imported, 'overrides.css'), false);
  const unlocked = withSourceLock(imported, false);
  assert.equal(sourceInfo(unlocked).locked, false);
  assert.equal(isImportedFileLocked(unlocked, 'imported.css'), false);
  assert.equal(unlocked.originalCss, imported.originalCss);
  assert.equal(imported.source.locked, true, 'pure helper does not mutate input');
  // Legacy imports that only carry originalCss are readonly until explicitly changed.
  const legacy = { ...plain, originalCss: '.old{}' };
  assert.equal(sourceInfo(legacy).locked, true);
  assert.equal(sourceInfo(withSourceLock(legacy, false)).locked, false);
  const relocked = withSourceLock(unlocked, true);
  assert.equal(sourceInfo(relocked).locked, true);
  assert.equal(relocked.originalCss, imported.originalCss);
  assert.equal(sourceInfo(relocked).format, 'css');
});

test('safe declarations edit only their value; unknown, nested, at-rules and comments stay byte-identical', () => {
  const css = [
    '\ufeff/* 导入注释 */\r\n',
    '.card {\r\n',
    '  color: #fff !important;\r\n',
    '  background: url("theme-asset://' + assetId + '") no-repeat;\r\n',
    '  content: "a;b{}";\r\n',
    '}\r\n',
    '@media (max-width: 640px) { .card { color: red; } }\r\n',
    '@container panel (width > 10px) { .card { color: green; } }\r\n',
    '@keyframes pulse { to { opacity: .2; } }\r\n',
    '.nested {\r\n  color: blue;\r\n  & .child { color: pink; }\r\n}\r\n',
    '@unknown future-syntax { x: y; }\r\n',
  ].join('');
  const parsed = parseCss(css);
  assert.deepEqual(parsed.declarations.map(item => [item.selector, item.property, item.value, item.important]), [
    ['.card', 'color', '#fff', true],
    ['.card', 'background', `url("theme-asset://${assetId}") no-repeat`, false],
    ['.card', 'content', '"a;b{}"', false],
  ]);
  assert.deepEqual(parsed.opaque.map(item => item.kind), ['at-rule', 'at-rule', 'at-rule', 'nested', 'at-rule']);
  const color = parsed.declarations[0];
  const edited = updateCssDeclaration(css, color, 'var(--ink, #123456)');
  assert.ok(edited.includes('color: var(--ink, #123456) !important;'));
  assert.equal(edited.replace('var(--ink, #123456)', '#fff'), css);
  // Unknown blocks are still exact after the edit.
  for (const fragment of [
    '@media (max-width: 640px) { .card { color: red; } }',
    '@container panel (width > 10px) { .card { color: green; } }',
    '@keyframes pulse { to { opacity: .2; } }',
    '& .child { color: pink; }',
    '@unknown future-syntax { x: y; }',
  ]) assert.ok(edited.includes(fragment));
  assert.throws(() => updateCssDeclaration(css, color, 'red; }'), /声明值/);
  assert.throws(() => updateCssDeclaration(css, { ...color, value: 'changed' }, 'blue'), /位置已变化/);
  const removed = removeCssDeclaration(css, color);
  assert.ok(!removed.includes('color: #fff !important;'));
  assert.ok(removed.includes('@media (max-width: 640px) { .card { color: red; } }'));
});

test('safe declaration overlay writes updates to an override file without touching the base', () => {
  const base = '.card {\n  color: #fff;\n}\n';
  let overlay = '';
  overlay = upsertCssDeclaration(overlay, '.card', 'color', '#000');
  overlay = upsertCssDeclaration(overlay, '.card', 'padding', '4px');
  overlay = upsertCssDeclaration(overlay, '.card', 'color', 'var(--ink)');
  assert.equal(base, '.card {\n  color: #fff;\n}\n');
  const parsed = parseCss(overlay);
  assert.deepEqual(parsed.declarations.map(item => [item.property, item.value]), [['color', 'var(--ink)'], ['padding', '4px']]);
  assert.equal(parseCss(overlay).opaque.length, 0);
  assert.match(overlay, /^\.card \{/);
  assert.throws(() => upsertCssDeclaration(overlay, '.card{', 'color', 'red'), /选择器/);
  assert.throws(() => upsertCssDeclaration(overlay, '.card', 'color', 'red; color: blue'), /声明值/);
});

test('light/dark pairing stays optional, variant-local and independent from the primary compile', () => {
  const dark = baseTheme({ variables: { '--ink': '#fff' } });
  const light = mirrorAsCounterpart(dark);
  assert.equal(light.base, 'light');
  assert.notEqual(light.id, dark.id);
  assert.equal(pairInfo(dark).paired, false);
  assert.throws(() => attachPair(dark, { ...light, base: 'dark' }), /相反基底/);
  const paired = attachPair(dark, { ...light, files: { 'imported.css': '.card { color: #111; }' } });
  assert.equal(dark.schemePair, undefined);
  assert.equal(pairInfo(paired).paired, true);
  assert.equal(pairInfo(paired).counterpartBase, 'light');
  assert.equal(themeVariants(paired).length, 2);
  for (const variant of themeVariants(paired)) assert.equal(variant.schemePair, undefined);
  const edited = updateVariant(paired, 'light', (draft) => { draft.files['imported.css'] = '.card { color: #222; }'; });
  assert.equal(edited.files['imported.css'], dark.files['imported.css']);
  assert.equal(edited.schemePair.counterpart.files['imported.css'], '.card { color: #222; }');
  const editedPrimary = updateVariant(edited, 'dark', (draft) => { draft.variables['--ink'] = '#eee'; });
  assert.equal(editedPrimary.variables['--ink'], '#eee');
  assert.equal(editedPrimary.schemePair.counterpart.files['imported.css'], '.card { color: #222; }');
  assert.match(compile(variantTheme(editedPrimary, 'light')).css, /color: #222/);
  assert.match(compile(variantTheme(editedPrimary, 'dark')).css, /--ink: #eee/);
  assert.equal(detachPair(editedPrimary).schemePair, undefined);
});

test('offline scanner and audit detect external references, unsafe data, licensing and size limits', () => {
  const scan = scanCssResources([
    '/* url(https://ignored.example/x.png) */',
    `.a { background: url("theme-asset://${assetId}"); }`,
    '.b { background: url(https://remote.example/x.png); }',
    '.c { background: url(theme-asset://not-a-hash); }',
    '@import "extra.css";',
    '.d { background: url(data:image/png;base64,AAAA); }',
    '.e { background: url(data:image/svg+xml,<svg><script/></svg>); }',
  ].join('\n'));
  const codes = scan.issues.map(item => item.code);
  assert.ok(codes.includes('external-reference'));
  assert.ok(codes.includes('css-import'));
  assert.ok(codes.includes('invalid-asset-reference'));
  assert.ok(codes.includes('unsafe-svg-data'));
  assert.ok(scan.references.some(ref => ref.kind === 'asset' && ref.id === assetId));
  assert.ok(scan.references.some(ref => ref.kind === 'data'));

  const assets = [
    { id: assetId, name: 'tile.png', ext: 'png', bytes: 128, license: 'CC0' },
    { id: 'b'.repeat(64), name: 'anim.gif', ext: 'gif', bytes: 64, license: '' },
  ];
  const theme = baseTheme({
    files: {
      'imported.css': `.x{background:url(theme-asset://${assetId})}`,
      'anim.css': `.y{background:url(theme-asset://${'b'.repeat(64)})}`,
    },
  });
  const ok = auditThemeOffline(theme, { format: 'plugin', assets });
  assert.equal(ok.ok, false);
  assert.ok(ok.issues.some(item => item.code === 'gif-not-supported' && item.severity === 'error'));
  assert.ok(ok.issues.some(item => item.code === 'missing-license' && item.severity === 'warning'));
  const withMissing = auditThemeOffline(baseTheme({
    files: { 'imported.css': `.x{background:url(theme-asset://${'c'.repeat(64)})}` },
  }), { format: 'plugin', assets });
  assert.ok(withMissing.issues.some(item => item.code === 'missing-asset'));
  const tooLarge = auditThemeOffline(baseTheme({ files: { 'imported.css': 'a{color:red}' } }), {
    format: 'plugin', assets, css: 'a'.repeat(CSS_LIMIT + 1),
  });
  assert.ok(tooLarge.issues.some(item => item.code === 'css-too-large'));
  const paired = attachPair(baseTheme(), { ...mirrorAsCounterpart(baseTheme()), files: { 'imported.css': '.x{background:url(https://remote.example/x.png)}' } });
  const pairedReport = auditThemeOffline(paired, { format: 'plugin', assets, includeVariants: true });
  assert.ok(pairedReport.issues.some(item => item.code === 'external-reference' && item.variant === 'light'));
  assert.equal(pairedReport.variants.length, 2);
});

test('static import locks source and paired packages preserve both schemes independently', t => {
  const root = setup(t), dest = setup(t), other = setup(t);
  const api = createExchange(root);
  const asset = api.importAsset({ name: 'tile.png', bytes: png, license: 'CC0', source: 'ai:session-7' });
  const darkCss = `.card{background:url(theme-asset://${asset.id})}`;
  const lightCss = `.card{color:#111;background:url(theme-asset://${asset.id})}`;
  const dark = baseTheme({ id: 'ocean', files: { 'imported.css': darkCss } });
  const paired = attachPair(dark, {
    id: 'ocean-light', label: '潮汐 亮', base: 'light', tokens: {}, regions: {},
    files: { 'imported.css': lightCss }, license: 'MIT',
  });

  // Plain CSS import keeps exact source, stores the original text and locks it.
  const rawCss = '\ufeff/* 中文注释 */\r\n@layer base { .card { color: #fff; } }\r\n';
  const plain = api.importPackage({ name: 'third.css', bytes: Buffer.from(rawCss) });
  assert.equal(plain.css, rawCss);
  assert.equal(plain.theme.files['imported.css'], rawCss);
  assert.equal(plain.theme.originalCss, rawCss);
  assert.equal(plain.theme.source.locked, true);
  assert.equal(plain.theme.source.format, 'css');
  assert.equal(isImportedFileLocked(plain.theme, 'imported.css'), true);

  // Project round-trip keeps source metadata, pairing and asset provenance.
  const project = api.exportPackage({ theme: paired, css: compile(paired).css, format: 'project' });
  const projectCopy = createExchange(dest).importPackage(project);
  assert.deepEqual(projectCopy.theme, paired);
  assert.equal(projectCopy.theme.schemePair.counterpart.base, 'light');
  assert.equal(projectCopy.assets[0].license, 'CC0');
  assert.equal(projectCopy.assets[0].source, 'ai:session-7');

  // A paired static theme package exposes both schemes; import creates a pair.
  const pairPackage = api.exportPackage({ theme: paired, css: compile(paired).css, format: 'plugin', variant: 'pair' });
  const files = readZip(pairPackage.bytes);
  const manifest = JSON.parse(files.get('manifest.json'));
  assert.deepEqual(manifest.contributes.themes.map(item => [item.id, item.base, item.path]), [
    ['ocean', 'dark', 'theme.css'], ['ocean-light', 'light', 'theme-light.css'],
  ]);
  const lightOutput = files.get('theme-light.css').toString();
  assert.ok(lightOutput.includes('color:#111'));
  assert.ok(lightOutput.includes(`assets/${asset.id}.png`));
  assert.ok(!lightOutput.includes('theme-asset://'));
  const pairCopy = createExchange(other).importPackage(pairPackage);
  assert.equal(pairCopy.theme.base, 'dark');
  assert.equal(pairCopy.theme.schemePair.counterpart.base, 'light');
  assert.ok(pairCopy.theme.schemePair.counterpart.files['imported.css'].startsWith(lightCss));
  assert.equal(pairCopy.theme.source.locked, true);
  assert.equal(pairCopy.theme.schemePair.counterpart.source.locked, true);
  assert.match(pairCopy.theme.originalCss, /theme-light|theme\.css|assets\//);
  assert.ok(pairCopy.theme.files['imported.css'].startsWith(darkCss));
  assert.equal(pairCopy.assets.length, 1);

  // Exporting each variant independently yields single-theme plugin packages.
  const variants = api.exportVariants({ theme: paired, css: compile(paired).css, format: 'plugin' });
  assert.deepEqual(variants.map(item => item.base), ['dark', 'light']);
  for (const variant of variants) {
    const zipped = readZip(variant.bytes);
    const entry = JSON.parse(zipped.get('manifest.json'));
    assert.equal(entry.contributes.themes.length, 1);
    assert.equal(entry.contributes.themes[0].base, variant.base);
    assert.ok(!zipped.has('theme-light.css'));
  }
  const single = api.exportPackage({ theme: paired, css: compile(paired).css, format: 'plugin', variant: 'light' });
  const singleZip = readZip(single.bytes);
  assert.equal(JSON.parse(singleZip.get('manifest.json')).contributes.themes[0].base, 'light');
  const singleCss = singleZip.get('theme.css').toString();
  assert.ok(singleCss.includes('color:#111'));
  assert.ok(singleCss.includes(`assets/${asset.id}.png`));

  // Offline check uses the real asset store and catches missing assets.
  assert.equal(api.checkOffline({ theme: paired, format: 'plugin' }).ok, true);
  fs.unlinkSync(api.resolveAsset(asset.id));
  const broken = api.checkOffline({ theme: paired, format: 'plugin' });
  assert.equal(broken.ok, false);
  assert.ok(broken.issues.some(item => item.code === 'missing-asset'));
});

test('asset provenance persists, license conflicts stay explicit, and exports carry licenses/sources', t => {
  const api = createExchange(setup(t));
  const first = api.importAsset({ name: 'a.png', bytes: png, license: 'CC0', source: 'ai:session-1' });
  assert.equal(first.source, 'ai:session-1');
  const same = api.importAsset({ name: 'b.png', bytes: png, license: 'CC0' });
  assert.equal(same.source, 'ai:session-1');
  assert.equal(same.name, 'a.png');
  assert.throws(() => api.importAsset({ name: 'a.png', bytes: png, license: 'MIT' }), /授权冲突/);
  // A missing source can be backfilled for the same content and license.
  const noSource = createExchange(setup(t));
  const plain = noSource.importAsset({ name: 'p.png', bytes: png, license: 'CC0' });
  assert.equal(plain.source, undefined);
  const backfilled = noSource.importAsset({ name: 'q.png', bytes: png, license: 'CC0', source: 'upload:user' });
  assert.equal(backfilled.source, 'upload:user');
  assert.equal(noSource.listAssets()[0].source, 'upload:user');
  assert.throws(() => noSource.importAsset({ name: 'a.png', bytes: png, license: 'CC0', source: 'x'.repeat(4097) }), /来源/);

  const theme = baseTheme({ files: { 'imported.css': `.a{background:url(theme-asset://${first.id})}` } });
  const pluginPkg = api.exportPackage({ theme, css: compile(theme).css, format: 'plugin' });
  const pluginFiles = readZip(pluginPkg.bytes);
  assert.ok(pluginFiles.has('asset-licenses.json'));
  assert.ok(pluginFiles.has('asset-sources.json'));
  assert.equal(JSON.parse(pluginFiles.get('asset-sources.json'))[`assets/${first.id}.png`], 'ai:session-1');
  assert.equal(pluginFiles.get('LICENSE').toString(), 'MIT');
  const projectPkg = api.exportPackage({ theme, css: compile(theme).css, format: 'project' });
  const projectFiles = readZip(projectPkg.bytes);
  const projectManifest = JSON.parse(projectFiles.get('manifest.json'));
  assert.equal(projectManifest.assets[0].source, 'ai:session-1');
  assert.equal(projectManifest.assets[0].license, 'CC0');
  const copy = createExchange(setup(t)).importPackage(
    api.exportPackage({ theme, css: compile(theme).css, format: 'plugin' }),
  );
  assert.equal(copy.assets[0].license, 'CC0');
  assert.equal(copy.assets[0].source, 'ai:session-1');
  // The override file can be carried by normal theme.files and still compiles/checks offline.
  const overridden = { ...theme, files: { ...theme.files, 'overrides.css': '.a{color:red}' } };
  assert.equal(api.checkOffline({ theme: overridden, format: 'plugin' }).ok, true);
});

test('unsupported static package shapes, external CSS, and tampered pairing are rejected', t => {
  const api = createExchange(setup(t));
  const badPair = archive({
    'manifest.json': JSON.stringify({
      schemaVersion: 1, id: 'local.theme.bad', name: 'bad', version: '1.0.0', main: 'main.js', permissions: ['ui.theme'],
      contributes: { themes: [
        { id: 'one', label: 'One', base: 'dark', path: 'a.css' },
        { id: 'two', label: 'Two', base: 'dark', path: 'b.css' },
      ] },
    }),
    'a.css': 'a{}', 'b.css': 'b{}',
  });
  assert.throws(() => api.importPackage(badPair), /静态主题数量冲突/);
  const three = archive({
    'manifest.json': JSON.stringify({
      schemaVersion: 1, id: 'local.theme.three', name: 'three', version: '1.0.0', main: 'main.js', permissions: ['ui.theme'],
      contributes: { themes: ['dark', 'light', 'dark'].map((base, index) => ({ id: `t${index}`, label: base, base, path: `t${index}.css` })) },
    }),
    't0.css': 'a{}', 't1.css': 'b{}', 't2.css': 'c{}',
  });
  assert.throws(() => api.importPackage(three), /静态主题数量冲突/);
  assert.throws(() => api.importPackage({ name: 'x.css', bytes: Buffer.from('@import "x";') }));
  const external = archive({
    'manifest.json': JSON.stringify({
      schemaVersion: 1, id: 'local.theme.ext', name: 'ext', version: '1.0.0', main: 'main.js', permissions: ['ui.theme'],
      contributes: { themes: [{ id: 'ext', label: 'Ext', base: 'dark', path: 'theme.css' }] },
    }),
    'theme.css': 'a{background:url(https://example.org/x.png)}',
  });
  assert.throws(() => api.importPackage(external), /外部|离线|引用/);
  const theme = baseTheme();
  assert.throws(() => api.exportPackage({ theme: { ...theme, schemePair: { counterpart: { base: 'dark', files: {} } } }, css: 'a{}', format: 'project' }), /明暗配对/);
  assert.throws(() => api.exportPackage({ theme, css: 'a{}', format: 'plugin', variant: 'pair' }), /没有明暗配对/);
  const externalTheme = baseTheme({ files: { 'imported.css': 'a{background:url(https://example.org/x.png)}' } });
  assert.throws(() => api.exportPackage({ theme: externalTheme, css: 'a{}', format: 'project' }), /离线检查/);
});
