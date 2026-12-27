import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import plugin from '../main.js';

test('plugin entry: agent and panel share revisions; only confirmed drafts are activated', async t => {
  const dir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'studio-entry-'));
  const tools = new Map(), themes = new Map(), settings = {};
  let keep = false;
  globalThis.pi = {
    plugin: { getId: () => 'pi.theme.studio', getDataPath: () => dir,
      getSettings: () => structuredClone(settings), setSettings: data => Object.assign(settings, structuredClone(data)) },
    commands: { register() {}, unregister() {} }, fs: { requestDirectory: () => ({ path: dir }) },
    agent: { registerTool: tool => tools.set(tool.name, tool), unregisterTool: name => tools.delete(name) },
    themes: { list: () => [...themes.values()], remove: id => themes.delete(id), upsert: row => themes.set(row.id, row),
      preview: input => {
        if (input.css?.includes('https://')) throw Error('external URL');
        if (input.action === 'render') return { image: 'data:image/png;base64,YWJj', scene: input.scene, width: 800, height: 600 };
        if (input.action === 'inspect') return { styles: { color: input.css.includes('gold') ? 'gold' : 'gray' } };
        return { ok: true };
      },
      trial: id => { assert.ok(themes.has(id)); return { confirmed: keep }; } },
  };
  t.after(async () => { await plugin.onUnload(); delete globalThis.pi; rmSync(dir, { recursive: true, force: true }); });
  await plugin.onLoad();
  const call = (name, args) => tools.get(`theme_studio_${name}`).execute(args);
  const invoke = (action, data = {}) => plugin.onPanelInvoke('studio.v2', { id: 'demo', action, ...data });
  assert.equal(tools.size, 10);
  const libraryThemes = (await plugin.onPanelInvoke('studio.library')).themes;
  const ids = ['cream-puppy', 'creeper', 'ender-dragon', 'grassland', 'market', 'mossblock', 'qq-2008', 'tidal'];
  assert.deepEqual(libraryThemes.filter(t => t.builtin).map(t => t.id).sort(), ids);
  assert.deepEqual((await call('inspect', { action: 'list' })).map(t => t.id).sort(), ids);
  const camp = libraryThemes.find(item => item.id === 'mossblock');
  assert.equal(camp?.builtin, true);
  assert.equal(camp.base, 'dark');
  assert.ok(camp.components.some(item => item.id === 'chat.tool' && item.states?.includes('error')));
  await assert.rejects(invoke('patch', { id: camp.id, baseRevision: 1, changes: { label: 'no' } }), /只读/);
  const original = themes.size;
  const selection = 'sidebar.session '.repeat(100);
  const context = await invoke('context', { text: selection });
  assert.ok(context.text.length <= 200);
  assert.equal((await call('inspect', { action: 'context', id: context.id })).selection, selection);
  assert.equal((await call('inspect', { action: 'context', id: 'unknown' })).ok, false);
  const fresh = await call('edit', { action: 'create', theme: { id: 'demo', tokens: { 'text-primary': '#111111', 'bg-primary': '#111111' } } });
  assert.equal(fresh.revision, 1);
  assert.equal((await call('inspect', { action: 'patch', id: 'demo' })).ok, false);
  const changed = await invoke('patch', { baseRevision: 1, changes: { components: [{ id: 'sidebar.session', states: ['selected'], styles: { color: 'gold' } }] } });
  assert.equal(changed.revision, 2);
  const unsafe = await call('edit', { action: 'patch', id: 'demo', baseRevision: 2, changes: { files: { 'tools.css': '.tool-row{background:url(https://example.org/img)}' } } });
  assert.equal(unsafe.revision, 3);
  assert.equal((await invoke('save')).savedRevision, 3);
  const audit = await call('validate', { id: 'demo' });
  const conflict = await call('edit', { action: 'patch', id: 'demo', baseRevision: 2, changes: { files: { 'tools.css': '.tool-row{}' } } });
  assert.equal(conflict.code, 'CONFLICT');
  assert.ok(conflict.conflicts.length > 0);
  assert.ok(audit.contrast.length);
  assert.equal(audit.host.ok, false);
  await assert.rejects(invoke('trial'), /external URL/);
  assert.equal(themes.size, original);
  assert.equal((await invoke('history'))[0].theme, undefined);
  assert.deepEqual((await invoke('history', { revision: 2 }))[0].theme, changed.draft);
  await assert.rejects(invoke('restore', { revision: 2, baseRevision: 1 }), { code: 'CONFLICT' });
  await invoke('restore', { revision: 2, baseRevision: 3 });
  const shot = await call('preview', { action: 'preview', id: 'demo', scene: 'sidebar' });
  assert.deepEqual(shot.content[1], { type: 'image', mimeType: 'image/png', data: 'YWJj' });
  assert.match(shot.content[0].text, /sidebar/);
  assert.doesNotMatch(shot.content[0].text, /YWJj/);
  assert.equal((await invoke('preview')).image, 'data:image/png;base64,YWJj');
  assert.equal((await call('preview', { action: 'inspect', id: 'demo', component: 'sidebar.session' })).styles.color, 'gold');
  assert.equal((await call('manage', { action: 'trial', id: 'demo', baseRevision: 3 })).code, 'CONFLICT');
  assert.equal((await call('manage', { action: 'trial', id: 'demo', baseRevision: 4, confirmed: true })).confirmed, false);
  assert.equal((await call('delete', { id: 'demo', confirmed: true, pruneImages: true })).code, 'CONFIRMATION_REQUIRED');
  assert.equal((await invoke('trial')).confirmed, false);
  assert.equal(themes.size, original);
  keep = true;
  assert.equal((await invoke('trial')).confirmed, true);
  const applied = settings.studioState.studioApplied.local;
  assert.match(themes.get(applied).css, /gold/);
  await invoke('patch', { baseRevision: 4, changes: { files: { 'tools.css': '.tool-row{color:red}' } } });
  await invoke('save');
  assert.doesNotMatch(themes.get(applied).css, /color:red/);
  const exported = await invoke('export', { format: 'project' });
  const copy = await invoke('import', { name: 'demo.zip', bytes: readFileSync(exported.path) });
  assert.notEqual(copy.id, 'demo');
  assert.equal(copy.draft.files['tools.css'], '.tool-row{color:red}');
  const legacy = await call('write', { label: 'Compatibility', tokens: { accent: '#ffffff' } });
  assert.equal(legacy.revision, 1);
  assert.equal(themes.has(legacy.id), false);
  assert.equal((await call('write', { id: legacy.id, tokens: { accent: '' } })).code, 'CONFLICT');
  assert.equal((await call('write', { id: legacy.id, baseRevision: 1, tokens: { accent: '' } })).revision, 2);
  assert.equal((await invoke('read', { id: legacy.id })).draft.tokens.accent, undefined);
  const remove = (id, baseRevision) => plugin.onPanelInvoke('studio.theme.remove', { id, baseRevision });
  const library = () => plugin.onPanelInvoke('studio.library', {});
  const present = async id => (await library()).themes.some(row => row.id === id);
  await plugin.onPanelInvoke('studio.state.put', { state: { active: copy.id } });
  await remove(copy.id, copy.revision);
  assert.equal(await present(copy.id), false, 'deleted project must leave the library');
  assert.notEqual((await library()).active, copy.id);
  await assert.rejects(remove('tidal', 1), /内置/);
  await assert.rejects(remove('demo', 5), /应用/);
  await assert.rejects(remove(legacy.id, 1), { code: 'CONFLICT' });
  assert.equal(await present(legacy.id), true);
  await plugin.onUnload();
  assert.equal(tools.size, 0);
  themes.clear();
  await plugin.onLoad();
  assert.equal(await present(copy.id), false, 'deleted project must stay deleted after reload');
  assert.doesNotMatch(themes.get(applied).css, /color:red/);
  assert.equal((await invoke('read')).revision, 5);
});
