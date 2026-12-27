module.exports = async ({ wc, js, inside, resetApp, clickTop, selectBashTool, ensureSection,
  dragScrub, metrics, clearMetrics, summarize, read, ai, aiContext, until, pause, selectTop, activeCanvasId, assert }) => {
  const { app } = require('electron');
  const memory = () => {
    const frames = wc.mainFrame.frames.filter(f => f.url.startsWith('pi-theme-canvas:'));
    assert.equal(frames.length, 1);
    const pids = new Set([wc.getOSProcessId(), frames[0].osProcessId]);
    return app.getAppMetrics().filter(m => pids.has(m.pid)).reduce((n,m) => n + m.memory.workingSetSize, 0);
  };
  const samples = async name => summarize((await metrics()).filter(m => m.name === name).map(m => m.ms));
  await resetApp(); await clickTop('=设计'); await selectBashTool();
  await ensureSection('填充、背景与圆角');
  await clearMetrics();
  const revision = read().revision;
  await dragScrub('border-radius 拖动调整', 48, 48);
  await until('drag saved', () => read().revision > revision);
  const drag = await samples('css'), writes = read().revision - revision;
  assert.ok(writes === 1 && drag.count > 5, JSON.stringify({drag,writes}));
  const ctx = aiContext('perf-burst');
  const start = Date.now();
  let transactionId;
  for (let i = 1; i <= 24; i++) {
    const result = await ai('patch', { baseRevision: read().revision, components: ['chat.tool'],
      changes: { variables: { '--perf-step': `${i}px` } } }, ctx);
    assert.equal(result.transaction?.steps, i, result.error);
    transactionId = result.transaction.transactionId;
  }
  const toolMs = Date.now() - start;
  await until('burst final style', () => inside(`getComputedStyle(document.documentElement).getPropertyValue('--perf-step').trim()==='24px'`));
  const visibleMs = Date.now() - start, aiFrames = await samples('ai');
  assert.equal((await ai('stop', { transactionId, baseRevision: read().revision }, ctx)).status, 'stopped');
  const before = memory();
  await clearMetrics();
  const longStart = Date.now();
  await js(`document.querySelector('iframe').contentWindow.postMessage({channel:'theme.canvas.v1',action:'fixtures',data:{messages:Array.from({length:100},(_,i)=>({role:i%2?'user':'assistant',content:'PERF-'+i+' '+ 'sample '.repeat(50)}))}},'*')`);
  await until('long list mounted', () => inside(`document.body.innerText.includes('PERF-99')`));
  const mountMs = Date.now() - longStart;
  const scroll = await inside(`(async()=>{const el=[...document.querySelectorAll('.thread-scroll,.thread-content')].find(e=>e.scrollHeight>e.clientHeight+100);const frames=[];let t=performance.now();for(let i=0;i<40;i++){el.scrollTop=el.scrollHeight*i/40;await new Promise(requestAnimationFrame);const next=performance.now();frames.push(next-t);t=next}return frames})()`);
  const original = await activeCanvasId();
  const manage = 'select[aria-label="画布管理"]';
  const count = () => js(`document.querySelectorAll('.live-bar button[aria-pressed]').length`);
  const initial = await count();
  for (const action of ['copy','close']) {
    for (let i = 1; i <= 5; i++) {
      if (action === 'close') {
        await js(`document.querySelectorAll('.live-bar button[aria-pressed]')[${initial + 5 - i}].click()`);
        await until('last copy active', () => js(`document.querySelectorAll('.live-bar button[aria-pressed]')[${initial + 5 - i}].ariaPressed === 'true' && !document.querySelector('${manage}').disabled`));
      }
      await selectTop(manage, action);
      await until('canvas '+action, async () => await count() === initial + (action === 'copy' ? i : 5-i) && await js(`!document.querySelector('${manage}').disabled`));
    }
    if (action === 'copy') console.log('EVIDENCE E20 six canvases KiB', memory());
  }
  await until('original snapshot restored', async () => (await activeCanvasId()).canvasId === original.canvasId && await inside(`document.body.innerText.includes('PERF-99')`));
  await resetApp();
  await wc.debugger.sendCommand('HeapProfiler.collectGarbage');
  await pause(500);
  console.log('EVIDENCE E20', JSON.stringify({drag,writes,toolMs,visibleMs,aiFrames,mountMs,scroll:summarize(scroll),beforeKiB:before,releasedKiB:memory()}));
};
