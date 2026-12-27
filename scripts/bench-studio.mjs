// Same real plugin entry points, fixture, history and durable writes before and after.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import plugin from '../main.js';
import { mossblock } from '../lib/v2/mossblock.mjs';

const dir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'studio-perf-'));
const settings = {}, tools = new Map(), registered = new Map();
globalThis.pi = {
  plugin: { getId: () => 'pi.theme.studio', getDataPath: () => dir,
    getSettings: () => structuredClone(settings), setSettings: data => Object.assign(settings, structuredClone(data)) },
  commands: { register() {}, unregister() {} },
  agent: { registerTool: t => tools.set(t.name, t), unregisterTool: name => tools.delete(name) },
  themes: { list: () => [...registered.values()], remove: id => registered.delete(id), upsert: t => registered.set(t.id, t) },
};
const invoke = (action, args = {}) => plugin.onPanelInvoke('studio.v2', { id:'work0', action, ...args });
const library = () => plugin.onPanelInvoke('studio.library');
const rows = {};
async function measure(name, n, op) {
  const times = [];
  for (let i=0; i<n; i++) {
    const start = performance.now(); await op(i);
    times.push(performance.now() - start);
  }
  times.sort((a,b) => a-b);
  const pct = p => +times[Math.ceil(n*p)-1].toFixed(3);
  rows[name] = { n, p50:pct(.5), p95:pct(.95), total:+times.reduce((a,b)=>a+b,0).toFixed(2) };
}
try {
  await plugin.onLoad();
  for (let k=0; k<8; k++) {
    const id = `work${k}`;
    await invoke('create', { theme:{ ...mossblock, builtin:false, id, label:`Bench ${k}` } });
    for (let r=1; r<=24; r++) await invoke('patch', { id, baseRevision:r, changes:{ variables:{ '--counter':String(r) } } });
  }
  await invoke('canvas.list');
  const size = (await library()).themes.length;
  assert.equal((await invoke('read')).revision, 25);
  await measure('library',24,async()=>assert.equal((await library()).themes.length,size));
  await measure('switch',48,async i=>{
    const id = `work${i%8}`;
    const project = await invoke('read',{id});
    const state = await invoke('canvas.list',{id});
    assert.equal(state.revision, project.revision);
    assert.equal((await invoke('history',{id})).length,project.revision);
  });
  await measure('canvasList',64,async()=>assert.ok((await invoke('canvas.list')).activeCanvasId));
  await measure('edit',32,async i=>{
    const result = await invoke('patch',{baseRevision:25+i,changes:{variables:{'--counter':String(25+i)}}});
    assert.equal(result.revision,26+i);
    assert.equal((await invoke('read')).draft.variables['--counter'],String(25+i));
    assert.equal((await invoke('history')).length,result.revision);
  });
  assert.equal((await invoke('read')).savedRevision,1);
  console.log(JSON.stringify({node:process.version,platform:process.platform,projects:size,fixtureBytes:Buffer.byteLength(JSON.stringify(mossblock)),ms:rows,totalMs:+Object.values(rows).reduce((sum,r)=>sum+r.total,0).toFixed(2)},null,2));
} finally { await plugin.onUnload(); delete globalThis.pi; rmSync(dir,{recursive:true,force:true}); }
