const assert = require('node:assert/strict');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');

// Operate the AppShell inside the isolated live frame. Do not add fake menu DOM.
module.exports = async function checkControls({ wc, inside, test, shotSize }) {
  const wait = condition => test('true', condition);
  const click = selector => inside(`document.querySelector('${selector}').click()`);
  const input = '.composer-input';
  const key = (selector, name) => inside(`document.querySelector('${selector}').dispatchEvent(new KeyboardEvent('keydown',{key:'${name}',bubbles:true,cancelable:true}))`);
  const insert = (selector, text, replace = false) => inside(`(() => {
    const el=document.querySelector('${selector}');el.focus();
    if(${replace}) document.execCommand('selectAll');
    return document.execCommand('insertText',false,${JSON.stringify(text)});
  })()`);
  const snap = async (name, selector) => {
    const rect = await inside(`(async()=>{
      await document.fonts.ready;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      await frame();
      // Hidden-window compositor animations may never resolve .finished.
      for (const a of document.getAnimations()) {
        if (Number.isFinite(a.effect?.getComputedTiming().endTime) && a.playbackRate > 0) a.finish();
      }
      await frame(); await frame();
      const el=document.querySelector('${selector}');
      return {...el.getBoundingClientRect().toJSON(),radius:getComputedStyle(el).borderRadius,shadow:getComputedStyle(el).boxShadow};
    })()`);
    assert.ok(rect.width>10 && rect.height>10 && rect.top>=0 && rect.left>=0 && rect.right<=1281 && rect.bottom<=801, `${name}: ${JSON.stringify(rect)}`);
    assert.equal(rect.radius,'0px',name);
    assert.match(rect.shadow,/inset/,name);
    const image = await wc.capturePage({x:0,y:0,...shotSize});
    assert.ok(!image.isEmpty());
    writeFileSync(join(process.env.PI_SCRATCH_DIR, `moss-${name}.png`), image.toPNG());
    console.log(name, [rect.x,rect.y,rect.width,rect.height].map(Math.round));
  };
  const toggle = async (trigger, menu, name) => {
    await click(trigger);
    await wait(`document.querySelector('${menu}.is-open .composer-plus-item')`);
    await snap(name,menu);
    await click(trigger);
    await wait(`!document.querySelector('${menu}.is-open')`);
  };
  try {
    const model = '.composer-model-thinking-chip', search = '.composer-model-search input';
    await click(model);
    await wait(`document.querySelector('.composer-model-thinking-menu.is-open .composer-model-option.active') && document.querySelector('.composer-thinking-thumb')`);
    await snap('model','.composer-model-thinking-menu');
    assert.equal(await inside(`getComputedStyle(document.querySelector('.composer-thinking-thumb')).backgroundColor`),'rgb(75, 103, 63)');
    // The picker may already highlight the current model. Its checked marker
    // must survive the independent hover/keyboard highlight.
    assert.match(await inside(`getComputedStyle(document.querySelector('.composer-model-option[aria-checked="true"]')).boxShadow`),/177, 230, 114/);
    await click('.composer-model-rail-item:not(.active)');
    await wait(`document.querySelector('.composer-model-option[title="atlas-mini"]')`);
    await insert(search,'fast');
    await wait(`document.querySelector('.composer-model-option[title="studio-fast"]') && document.querySelectorAll('.composer-model-option').length===1`);
    await key(search,'ArrowDown');
    await wait(`document.querySelector('.composer-model-option.kb-active') && getComputedStyle(document.querySelector('.composer-model-option.kb-active')).outlineColor==='rgb(255, 211, 121)'`);
    await key(search,'Enter');
    await wait(`document.querySelector('.composer-model-thinking-model').textContent.includes('Fast')`);
    if (await inside(`!!document.querySelector('.composer-model-thinking-menu.is-open')`)) await click(model);
    await toggle('.composer-permission .mode-chip','.composer-permission-menu','permission');
    await toggle('.composer-plus > .icon-btn','.composer-plus-menu','plus');
    // A hidden window sets activeElement but does not deliver focusin to
    // the embedded editor. React mounts the real completion list on focusin.
    await inside(`(() => {const el=document.querySelector('.composer-input');el.focus();
      if(!document.hasFocus()) el.dispatchEvent(new FocusEvent('focusin',{bubbles:true}));})()`);
    for (const [text, label, kind] of [['/palette','palette','skill'],[' @reviewer','reviewer','agent'],[' @palette.ts','palette.ts','code']]) {
      assert.ok(await insert(input, text, kind === 'skill'));
      await wait(`Array.from(document.querySelectorAll('.composer-autocomplete.is-open .composer-ac-item')).some(el=>el.innerText.toLowerCase().includes('${label}'))`);
      if (kind==='agent') await snap('autocomplete','.composer-autocomplete');
      await inside(`Array.from(document.querySelectorAll('.composer-ac-item')).find(el=>el.innerText.toLowerCase().includes('${label}')).dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}))`);
      const chip = `.composer-input .composer-chip[data-kind="${kind}"]`;
      await wait(`document.querySelector('${chip}') && !document.querySelector('.composer-autocomplete.is-open')`);
      assert.equal(await inside(`getComputedStyle(document.querySelector('${chip}')).borderRadius`),'0px');
    }
    await insert(input, ' 核对一下采集清单。');
    assert.equal(await inside(`new Set([...document.querySelectorAll('.composer-input .composer-chip')].map(el=>getComputedStyle(el).backgroundColor)).size`),3);
    await toggle('.composer-mode-chip','.composer-mode-menu','agent');
    await click('.composer-input .composer-chip[data-kind="skill"] .composer-chip-remove');
    await wait(`document.querySelectorAll('.composer-input .composer-chip').length===2 && document.querySelector('.composer-input').innerText.includes('采集清单')`);
    await click('.session-context-toggle');
    await wait(`document.querySelector('.session-context-card .session-context-row')?.innerText.includes('supplies.md') && document.querySelector('.session-context-branch') && !document.querySelector('.session-context-read-error')`);
    await snap('session','.session-context-surface');
    await click('.session-context-disclose');
    await wait(`document.querySelector('.session-context-preview[hidden]')`);
    await click('.session-context-disclose');
    await wait(`document.querySelector('.session-context-preview:not([hidden])')`);
    await click('.session-context-heading .session-context-open');
    await wait(`document.querySelector('.session-context-toggle[aria-expanded="false"]')`);
    await click('.context-inspector-trigger');
    await wait(`document.querySelector('.context-inspector-popover.is-open .context-capacity-track > span')`);
    await snap('usage','.context-inspector-popover');
    assert.match(await inside(`getComputedStyle(document.querySelector('.context-capacity-track > span')).backgroundImage`),/repeating-linear-gradient/);
    await click('.context-inspector-trigger');
    await test(`send('settings','appearance')`, `document.querySelector('.settings-shell-full .settings-theme-trigger')`);
    await snap('settings','.settings-dialog');
    assert.match(await inside(`getComputedStyle(document.querySelector('.settings-nav')).backgroundImage`),/image\/svg/);
    assert.equal(await inside(`getComputedStyle(document.querySelector('.settings-row')).borderRadius`),'0px');
    await click('.settings-theme-trigger');
    await wait(`document.querySelector('.settings-theme-menu.is-open .settings-theme-option')`);
    await snap('themes','.settings-theme-menu');
    await click('.settings-theme-trigger');
    await click('.settings-nav-item:not(.active)');
    await wait(`!document.querySelector('.settings-theme-trigger') && document.querySelector('.settings-toggle-thumb')`);
    assert.equal(await inside(`getComputedStyle(document.querySelector('.settings-toggle-thumb')).borderRadius`),'0px');
    await test(`send('chat')`, `!document.querySelector('.settings-dialog') && document.querySelector('.composer-input')`);
    console.log('Mossblock controls passed: model rail, search, keys, Agent, permissions, plus, references, context, usage, settings');
  } catch (error) {
    console.error('Editor state', await inside(`(() => { const e=document.querySelector('.composer-input'); const s=getSelection();return {active:document.hasFocus(),focus:e===document.activeElement,caret:s?.anchorOffset,html:e?.innerHTML?.slice(-152),ac:document.querySelector('.composer-autocomplete')?.outerHTML?.slice(0,200),sel:s?.anchorNode?.nodeName};})()`));
    console.error('Control diagnostic',await inside(`({text:document.body.innerText.slice(-600),chips:[...document.querySelectorAll('.composer-chip')].map(e=>e.dataset.kind),menus:[...document.querySelectorAll('.is-open')].map(e=>e.className)})`));
    throw error;
  }
};
