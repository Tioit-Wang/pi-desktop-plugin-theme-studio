const { app, BrowserWindow, nativeImage } = require('electron');
const assert = require('node:assert/strict');
const { dirname } = require('node:path');
const { runtimeThemes, previewTheme, CANVAS_SCHEME } = require(process.argv.at(-1));
require('electron').protocol.registerSchemesAsPrivileged([CANVAS_SCHEME]);
const manifest = require('../manifest.json');
app.on('window-all-closed', () => {});
async function run() {
  const { createStudio } = await import('../lib/v2/studio.mjs');
  const { tidal } = await import('../lib/v2/tidal.mjs');
  const registry = new Map();
  const themes = runtimeThemes({ pluginId: manifest.id, themes: registry, services: () => ({ previewTheme }),
    authorize() { assert.ok(manifest.permissions.includes('ui.theme')); }, localId: /^[a-z]+$/,
    error: (code, message) => Object.assign(Error(message), { code }), asset: () => null, previewAsset: () => null });
  const studio = createStudio({ pi: { themes }, dataDir: dirname(process.argv.at(-1)), readState: () => ({}), imagePath: () => null });
  const tools = studio.toolDescriptors(manifest);
  const id = 'ocean';
  async function call(name, action, args = {}) {
    const out = await tools.find(t => t.name === `theme_studio_${name}`).execute({ id, action, ...args }, { mode: 'agent', sessionId: 'synthetic' });
    assert.notEqual(out.ok, false, out.error);
    return out;
  }
  const project = await call('edit', 'create', { theme: { ...tidal, id } });
  const caps = await call('inspect', 'capabilities');
  assert.equal(caps.scenes.length, 11);
  const { components } = await themes.preview({ action: 'components' });
  const directory = await call('inspect','components');
  for (const item of components) assert.ok(directory.some(c => c.id === item.id), item.id);
  assert.ok(directory.length > components.length);
  if (process.env.STUDIO_CHECK_LIVE === '1') await require('./live-electron.cjs')(caps.liveCanvas.url);
  const times = [];
  for (const [i, scene] of caps.scenes.entries()) {
    const start = Date.now(), width = i % 2 ? 960 : 640, height = i % 2 ? 640 : 480;
    const shot = await call('preview','preview',{ scene, width, height });
    const image = nativeImage.createFromBuffer(Buffer.from(shot.content[1].data, 'base64'));
    assert.ok(!image.isEmpty() && shot.bounds.length && shot.width === width && shot.height === height, scene);
    const size = image.getSize();
    const bitmap = image.toBitmap();
    assert.ok(size.width >= width && size.height >= height, `${scene}: ${size.width}x${size.height}`);
    assert.ok(bitmap.some((v, i) => v !== bitmap[i % 4]), `Blank frame: ${scene}`);
    times.push(Date.now() - start);
  }
  const [win] = BrowserWindow.getAllWindows();
  assert.ok(!win.isVisible());
  assert.equal(await win.webContents.executeJavaScript('Boolean(window.piDesktop || window.pluginBridge || window.require)'), false);
  const args = { scene: 'tools', component: 'chat.tool', states: ['expanded','success','hover'], width: 920, height: 620 };
  const before = await call('preview','inspect',args);
  const rule = { id: 'chat.tool', kind: 'bash', states: args.states, styles: { color: '#102030' }, important: ['color'] };
  const patch = await call('edit','patch',{ baseRevision: project.revision, changes: { components: [...project.draft.components, rule] } });
  const info = await call('preview','inspect',args);
  assert.notEqual(info.computed.color, before.computed.color);
  assert.equal(info.computed.color, 'rgb(16, 32, 48)');
  assert.ok(info.rules.some(r => r.source === 'preview' && r.selector.includes('data-tool-kind')));
  const hit = await call('preview','hitTest',{ ...args, x: info.bounds.x + 10, y: info.bounds.y + 10 });
  assert.ok(hit.id.startsWith('chat.tool'));
  assert.equal((await call('manage','save',{ baseRevision: patch.revision })).savedRevision, patch.revision);
  assert.equal(registry.size, 0);
  for (const url of ['https://example.invalid/test','file:///unowned.png','plugin-asset://other/a.svg']) {
    await assert.rejects(themes.preview({ action: 'render', css: `.x{background:url(${url})}` }), { code: 'INVALID_ARGUMENT' });
  }
  await themes.preview({ action: 'dispose' });
  assert.ok(win.isDestroyed());
  console.log('Headless create/render/inspect/patch/hit/save/dispose passed:', components.length, 'components; scene ms:', times.join(','));
  if (process.env.STUDIO_CHECK_EDITOR === '1') {
    await require('./editor-electron.cjs')({ studio, id });
    assert.equal(registry.size, 0, 'editing must not register a theme');
    await themes.preview({ action: 'dispose' });
  }
}
app.whenReady().then(run).then(() => app.exit(0), e => { console.error(e); app.exit(1); });
