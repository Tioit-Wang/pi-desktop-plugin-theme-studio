const { BrowserWindow, app } = require('electron');
const assert = require('node:assert/strict');
module.exports = async function checkCanvas(url) {
  const win = new BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: {
    partition: 'persist:pi-plugin-pi.theme.studio', backgroundThrottling: false, sandbox: true,
  } });
  const wc = win.webContents;
  const bounded = (promise, label) => Promise.race([promise, new Promise((_,reject)=>setTimeout(()=>reject(Error('Timeout: '+label)),15000))]);
  const js = code => bounded(wc.executeJavaScript(code, true), code.slice(0,90));
  wc.on('console-message', detail => { if (detail.level === 'error') console.error(detail.message.slice(0, 350)); });
  try {
    const parentFile = require('node:path').join(require('node:path').dirname(process.argv.at(-1)), 'frame-parent.html');
    require('node:fs').writeFileSync(parentFile, '<!doctype html><body style="margin:0;overflow:hidden"></body>');
    await win.loadFile(parentFile);
    await js(`new Promise((resolve,reject)=>{
      const frame=document.createElement('iframe'); frame.width=1280; frame.height=800; frame.style='border:0;transform:scale(.8);transform-origin:0 0';
      frame.sandbox='allow-scripts allow-same-origin';frame.src=${JSON.stringify(url)};
      window.metrics=[];window.send=(action,data)=>frame.contentWindow.postMessage({channel:'theme.canvas.v1',action,data},'pi-theme-canvas://studio');
      const timer=setTimeout(()=>reject(Error('Canvas not ready')),12000);
      addEventListener('message',e=>{if(e.source!==frame.contentWindow||e.origin!=='pi-theme-canvas://studio')return;
        if(e.data.event==='metric')metrics.push(e.data.data);
        if(e.data.event==='tree' && e.data.data.some(x=>x.id==='chat.tool.header')) { clearTimeout(timer);resolve(true); }
      });document.body.append(frame);
    })`);
    const child = wc.mainFrame.frames[0];
    const inside = code => Promise.race([child.executeJavaScript(code, true),new Promise((_,reject)=>setTimeout(()=>reject(Error('Frame timeout: '+code.slice(0,80))),6000))]);
    assert.equal(await js(`document.querySelector('iframe').contentDocument===null`), true);
    assert.equal(await inside('!!(window.pluginBridge||window.require||window.process)'), false);
    assert.equal(await inside('innerWidth'), 1280);
    const test = async (action, check) => {
      console.log('Canvas check',check.slice(0,110));
      await js(action);
      await inside(`new Promise((resolve,reject)=>{
        const deadline=performance.now()+4000;
        function verify(){
          try {
            if(${check}) return resolve(true);
            if(performance.now()>=deadline) return reject(Error('Condition not met: '+${JSON.stringify(check)}+'; fixture text: '+JSON.stringify(document.body.innerText.split('\\n').filter(line=>line.includes('E06')))+'; dialog: '+!!document.querySelector('[role=dialog],.dialog')));
            requestAnimationFrame(verify);
          } catch(error){reject(error)}
        }
        verify();
      })`);
    };
    if (process.env.STUDIO_CHECK_PRESETS === '1') {
      await require('./presets-electron.cjs')({ wc, js, inside, test });
      return;
    }
    if (process.env.STUDIO_CHECK_MOSSBLOCK === '1') {
      const { mossblock } = await import('../lib/v2/mossblock.mjs');
      const { compile } = await import('../lib/v2/compiler.mjs');
      const { css } = compile(mossblock);
      await js(`document.querySelector('iframe').style.transform='none'`);
      await test(`send('mode','interact');send('style',${JSON.stringify({css,base:'dark'})})`,
        `getComputedStyle(document.querySelector('.sidebar-primary-nav'),'::before').backgroundImage.includes('image/svg+xml')`);
      const pluginSurface = () => inside(`(() => {
        const scroll = getComputedStyle(document.querySelector('.thread-scroll'));
        const dock = getComputedStyle(document.querySelector('.composer-dock-docked'), '::before');
        return { transparent: scroll.backgroundColor === 'rgba(0, 0, 0, 0)', fade: scroll.maskImage !== 'none', scrim: dock.display };
      })()`);
      const pluginLayers = { transparent: true, fade: true, scrim: 'none' };
      assert.deepEqual(await pluginSurface(), pluginLayers, 'Canvas must match the host plugin theme scroll and dock layers');
      const scene = { project:'松林营地', sessions: ['整理营地的建造清单', '规划林间小径', '搭建湖边小屋', '整理矿石仓库'].map((title, i) => ({id:`camp-${i}`, title})), messages:[
        {role:'user',content:'帮我检查营地的资源清单，还有哪些材料需要补齐？'},
        {content:'我先核对仓库记录，再检查木屋和照明的材料用量。'},
        {role:'tool', toolName:'read',path:'camp/inventory.json',content:'Wood: 48 • Coal: 12'},
        {role:'tool', toolName:'bash',command:'node check-supplies.mjs',content:'Oak planks    48 / 48   OK\nLanterns       8 /  8   OK\nGlass panes    6 / 10   Missing 4',toolStatus:'error'},
        {role:'tool', toolName:'edit',path:'camp/supplies.md',content:'Updated the supply list.'},
        {content:'### 营地检查完成\n\n木板和灯笼已经备齐，窗户还缺 **4 块玻璃板**。我把缺口记在了 `supplies.md`，下次出发前可以直接核对。'},
      ] };
      await test(`send('fixtures',${JSON.stringify(scene)})`, `document.querySelector('.prose-chat h3')?.textContent==='营地检查完成'`);
      await inside(`const bashHeader=document.querySelector('.tool-row.status-error .tool-row-header');if(bashHeader.getAttribute('aria-expanded')!=='true')bashHeader.click()`);
      await test('true', `document.querySelector('.tool-row.status-error.open .tool-row-body')?.innerText.includes('Missing 4') && getComputedStyle(document.querySelector('.tool-row.status-error')).borderLeftColor==='rgb(255, 150, 133)'`);
      assert.equal(await inside(`Array.from(document.querySelectorAll('.sidebar-primary-item > svg')).filter(icon=>getComputedStyle(icon).backgroundImage.includes('image/svg+xml')).length`), 3);
      assert.equal(await inside(`getComputedStyle(document.querySelector('.composer-shell')).borderRadius`), '0px');
      assert.equal(await inside(`Array.from(document.querySelectorAll('.tool-row-icon > svg')).filter(icon=>getComputedStyle(icon).backgroundImage.includes('image/svg+xml')).length`), 3);
      await inside(`document.querySelector('.composer-input').focus();document.execCommand('insertText',false,'把缺少的玻璃板加入明天的采集清单。')`);
      await test('true', `document.querySelector('.send-btn:enabled') && getComputedStyle(document.querySelector('.composer-shell')).borderColor==='rgb(177, 230, 114)'`);
      await inside(`(async()=>{
        await document.fonts.ready;
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        await frame();
        // A hidden Electron window can suspend the compositor at time zero.
        // Capture the final state of finite transitions; leave loops alone.
        for (const a of document.getAnimations()) {
          if (Number.isFinite(a.effect?.getComputedTiming().endTime) && a.playbackRate > 0) a.finish();
        }
        await frame(); await frame(); return true;
      })()`);
      assert.equal(await inside(`(()=>{const rect=document.querySelector('.tool-row.status-error.open .tool-row-body').getBoundingClientRect();return rect.height>40&&rect.top>0&&rect.bottom<document.querySelector('.composer-shell').getBoundingClientRect().top})()`), true);
      const shot = await wc.capturePage({x:0,y:0,width:1280,height:800});
      assert.ok(!shot.isEmpty());
      require('node:fs').writeFileSync(require('node:path').join(process.env.PI_SCRATCH_DIR, 'mossblock.png'), shot.toPNG());
      // Check actual paint, not just a rule that could be covered by a session pane.
      const margins = await inside(`(() => {
        const {left,right,top,bottom}=document.querySelector('.chat-surface').getBoundingClientRect();
        return {xs:[left+36,right-36].map(Math.round),start:Math.ceil(top+48),end:Math.floor(bottom-184)};
      })()`);
      const bg = shot.toBitmap(), stride = shot.getSize().width;
      assert.ok(await inside(`getComputedStyle(document.querySelector('.chat-surface')).backgroundImage.includes('image/svg+xml')`));
      for (const x of margins.xs) {
        const colors = new Set();
        for (let y=margins.start; y<margins.end; y++) colors.add(bg.readUInt32LE((y*stride+x)*4));
        assert.ok(colors.size >= 7, `Mossblock: no visible scenery at chat margin ${x} (${colors.size} distinct colors)`);
      }
      console.log('Mossblock live sidebar, expanded Bash and composer passed', shot.getSize());
      await require('./mossblock-electron.cjs')({ wc, inside, test, shotSize: shot.getSize() });
      await test(`document.querySelector('iframe').height=560`, `innerHeight===560 && getComputedStyle(document.querySelector('.sidebar-primary-nav'),'::before').content==='none'`);
      await test(`document.querySelector('iframe').width=780`, `innerWidth===780 && document.querySelector('.chat-surface').clientWidth<600`);
      await inside(`document.querySelector('.thread-scroll').scrollTop=0`);
      await test('true', `document.querySelector('.thread-scroll').scrollTop===0 && getComputedStyle(document.querySelector('.chat-surface')).backgroundImage.includes('image/svg+xml')`);
      await test(`send('home')`, `document.querySelector('.home-main-content') && getComputedStyle(document.querySelector('.chat-surface')).backgroundImage.includes('image/svg+xml')`);
      await test(`document.querySelector('iframe').height=800;document.querySelector('iframe').width=1280;send('reset')`,
        `innerWidth===1280 && innerHeight===800 && !!document.querySelector('.tool-row[data-tool-kind="bash"]')`);
      assert.deepEqual(await pluginSurface(), pluginLayers, 'Reset must keep the background visible');
      await test(`send('style',{css:'',base:'dark'})`, `!document.documentElement.hasAttribute('data-plugin-theme') && getComputedStyle(document.querySelector('.chat-surface')).backgroundImage==='none'`);
      await js(`document.querySelector('iframe').style.transform='scale(.8)'`);
    }
    await test(`send('mode','interact');send('style',{css:'.sidebar{--probe:ready}',base:'dark'})`, `getComputedStyle(document.querySelector('.sidebar')).getPropertyValue('--probe')==='ready'`);
    const input = `.composer-input`;
    await inside(`document.querySelector('${input}').focus()`);
    assert.equal(await inside(`document.execCommand('insertText',false,'live draft')`),true);
    const tool = '.tool-row[data-tool-kind="bash"]';
    await test('true', `document.querySelector('${tool} .tool-row-header')`);
    await inside(`window.original=document.querySelector('${input}');const row=document.querySelector('${tool}');if(!row.querySelector('.tool-row-body'))row.querySelector('.tool-row-header').click()`);
    await test(`send('mode','design');send('style',{css:'.tool-row{--probe:styled}',base:'dark'});send('locate',{id:'sidebar.session'});send('ai',{id:'chat.tool'})`, `document.querySelector('${tool} .tool-row-body') && getComputedStyle(document.querySelector('${tool}')).getPropertyValue('--probe')==='styled'`);
    assert.equal(await inside(`original===document.querySelector('${input}') && (original.value||original.textContent).includes('live draft')`),true);
    assert.equal(await inside(`!!document.querySelector('.thread-item')`),true);
    // E06: observe the real Composer and the frame's public snapshot protocol.
    await js(`window.snapshot=()=>new Promise(resolve=>{
      const request=String(performance.now());
      function reply(e){
        if(e.source!==document.querySelector('iframe').contentWindow || e.origin!=='pi-theme-canvas://studio' ||
          e.data.event!=='snapshotReply' || e.data.data.request!==request)return;
        removeEventListener('message',reply);resolve(e.data.data.simulation);
      }
      addEventListener('message',reply);send('snapshot',request);
    });true`);
    const baseline = await js('snapshot()');
    const patch = { project:'E06 project', session:'E06 session', notification:'E06 notification', dialog:'E06 dialog',
      messages:[{role:'user',content:'E06 message'}, {role:'tool',id:'probe',toolName:'read',content:'E06 output'}],
      tool:{id:'probe',status:'error'} };
    await test(`send('mode','interact');send('fixtures',${JSON.stringify(patch)})`,
      `document.querySelector('.sidebar').innerText.includes('E06 session') && document.body.innerText.includes('E06 message') && document.querySelector('.tool-row[data-tool-kind="read"]')`);
    const edited = await js('snapshot()');
    assert.equal(edited.fixtures.project,patch.project);
    assert.equal(edited.fixtures.sessions[0].messages[1].toolStatus,'error');
    assert.deepEqual(edited.fixtures.sessions.slice(1),baseline.fixtures.sessions.slice(1));
    await inside(`document.querySelector('${input}').focus();document.execCommand('selectAll')`);
    assert.equal(await inside(`document.execCommand('insertText',false,'E06 prompt')`),true);
    await test('true', `document.querySelector('.send-btn:enabled')`);
    await inside(`document.querySelector('.send-btn:enabled').click()`);
    const phase = async (name, matches) => {
      const deadline = Date.now()+5000;
      let rows;
      do {
        rows = await js('snapshot().then(s=>s.fixtures.sessions[0].messages.slice(2))');
        if (matches(rows)) return rows;
        await new Promise(resolve=>setTimeout(resolve,50));
      } while (Date.now()<deadline);
      assert.fail(`Missing ${name}: ${JSON.stringify(rows)}`);
    };
    const [prompt] = await phase('thinking', ([,plan])=>plan?.status==='streaming' && plan.thinking);
    assert.equal(prompt.role,'user');
    assert.equal(prompt.content,'E06 prompt');
    await test('true', `document.body.innerText.includes('E06 prompt') && document.querySelector('.tool-row.thinking:not([hidden])')`);
    await phase('running Bash', ([,,row])=>row?.toolName==='bash' && row.toolStatus==='running');
    await test('true', `document.querySelector('${tool} .tool-row-header')`);
    const [,,result,partial] = await phase('answer stream', ([,,,row])=>row?.status==='streaming' && row.content);
    assert.equal(result.toolStatus,'success');
    assert.equal(result.content,'24 passed, 0 failed');
    const [,,,answer] = await phase('completion', ([,,,row])=>row?.status==='complete');
    assert.ok(answer.content.startsWith(partial.content) && answer.content.length>partial.content.length);
    await test('true', `document.body.innerText.includes('keyboard focus styles are ready for review.')`);
    await test(`send('notification')`, `document.body.innerText.includes('E06 notification')`);
    await test(`send('dialog')`, `document.querySelector('[role=dialog] input,.dialog input')?.value==='E06 dialog'`);
    const sidebarBeforeReset = await inside(`document.querySelector('.sidebar').innerText`);
    await test(`send('reset');send('mode','design')`, `!document.body.innerText.includes('E06') && !document.querySelector('.overlay .dialog input') && document.querySelector('${tool}')`);
    const reset = await js('snapshot()');
    assert.equal(reset.overlay, null);
    const stable = fixtures => JSON.parse(JSON.stringify(fixtures,(key,value)=>key==='createdAt'?undefined:value));
    assert.deepEqual(stable(reset.fixtures),stable(baseline.fixtures));
    assert.equal(reset.activeSessionId,baseline.activeSessionId);
    assert.equal(await inside(`getComputedStyle(document.querySelector('${tool}')).getPropertyValue('--probe')`),'styled');
    assert.match(sidebarBeforeReset,/E06 project/);
    console.log('E06 passed: fixture edits, send, thinking, Bash, streamed answer, notification, dialog, reset, CSS retained');
    await test(`send('dialog')`, `document.querySelector('.overlay .dialog input')?.value===${JSON.stringify(baseline.fixtures.dialog)}`);
    await test(`send('menu')`, `document.querySelector('.context-menu,[role=menu]')?.getClientRects().length && !document.querySelector('.overlay .dialog input')`);
    assert.equal(await js(`document.elementFromPoint(1023,639)===document.querySelector('iframe') && document.elementFromPoint(1025,641)!==document.querySelector('iframe')`), true);
    assert.equal(await inside(`!!document.querySelector('.context-menu,[role=menu]').getClientRects().length`), true);
    assert.equal(await inside(`(async()=>{const bridge=window.piDesktop;const channels=bridge.channels.invoke;
      const results=await Promise.all([channels.agentPrompt,channels.pluginViewOpen,'unknown'].map(channel=>bridge.invoke(channel)));
      return !window.opener && results.every(r=>!r.ok && r.error.code==='PREVIEW_ONLY')})()`), true);
    assert.equal(await inside(`new Promise(resolve=>{addEventListener('securitypolicyviolation',e=>resolve(e.effectiveDirective==='connect-src'),{once:true});fetch(location.href).then(()=>resolve(false),()=>{});})`), true);
    await js(`window.received=[];addEventListener('message',e=>{if(e.origin==='pi-theme-canvas://studio')received.push(e.data)});send('follow',true);send('snapshot','barrier')`);
    const until = (condition) => js(`new Promise(resolve=>{function check(){if(${condition}){removeEventListener('message',check);resolve(true)}}addEventListener('message',check);check()})`);
    await until(`received.some(m=>m.event==='snapshotReply' && m.data.request==='barrier')`);
    await inside(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));window.dispatchEvent(new KeyboardEvent('keydown',{key:'0',ctrlKey:true}));window.dispatchEvent(new WheelEvent('wheel',{ctrlKey:true,clientX:160,clientY:90,deltaY:-1,cancelable:true}));`);
    await until(`received.some(m=>m.event==='zoom')`);
    assert.deepEqual(await js(`received.filter(m=>['interrupt','scale','zoom'].includes(m.event)).map(m=>m.event)`),['interrupt','scale','zoom']);
    assert.deepEqual(await js(`received.find(m=>m.event==='zoom').data`), { x:160, y:90, delta:-1 });
    for (const [width,height] of [[1440,900],[1920,1080],[2560,1440],[1133,777],[1280,800]]) {
      await js(`Object.assign(document.querySelector('iframe'),{width:${width},height:${height}})`);
      await inside(`new Promise(resolve=>{function check(){if(innerWidth===${width}&&innerHeight===${height}){removeEventListener('resize',check);resolve(true)}}addEventListener('resize',check);check()})`);
    }
    const memory = app.getAppMetrics().find(m=>m.pid===child.osProcessId)?.memory;
    await js(`document.querySelector('iframe').remove();new Promise(resolve=>requestAnimationFrame(()=>resolve(true)))`);
    assert.equal(wc.mainFrame.frames.length,0);
    console.log('Live frame passed: isolation, CSP, clipping, zoom, resize, keys, follow interrupt, Composer identity/input, Bash disclosure, CSS, sidebar, dialog, menu, disposal', await js('metrics.slice(-6)'), memory);
  } catch (error) {
    const child=wc.mainFrame.frames[0];
    if (child) console.log('Frame diagnostic:',await bounded(child.executeJavaScript(`({text:document.body.innerText.slice(-280),tools:[...document.querySelectorAll('.tool-row')].map(n=>n.dataset.toolKind),focus:document.activeElement.className})`),'diagnostic'));
    throw error;
  } finally { win.destroy(); }
};
