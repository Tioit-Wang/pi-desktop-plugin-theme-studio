// STUDIO_CHECK_LIVE=1 STUDIO_CHECK_PRESETS=1 node scripts/check-headless.mjs ../host-theme-studio
const assert = require('node:assert/strict');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');

module.exports = async function checkPresets({ wc, js, inside, test }) {
  const { builtins } = await import('../lib/v2/builtins.mjs');
  const { compile } = await import('../lib/v2/compiler.mjs');
  await js(`document.querySelector('iframe').style.transform='none'; send('mode','interact')`);
  let marker = 30;
  const capture = async name => {
    await inside(`(async () => {
      await document.fonts.ready;
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      await frame();
      for (const animation of document.getAnimations()) {
        if (animation.playbackRate && Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
      }
      await frame(); await frame();
    })()`);
    // A hidden iframe may be one presentation behind its computed styles. Mark
    // the parent outside the capture rectangle and wait for the actual frame.
    marker += 15;
    let timer, image;
    try {
      image = await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(Error('Missing compositor frame: '+name)), 5000);
        wc.beginFrameSubscription(image => {
          const pixel = image.toBitmap().subarray(-4);
          if (pixel[2] === marker && pixel[1] === 255 && pixel[0] === 0) resolve(image.crop({ x:0, y:0, width:1280, height:800 }));
        });
        js(`document.body.style.background='rgb(${marker},255,0)'`).catch(reject);
      });
    } finally { clearTimeout(timer); wc.endFrameSubscription(); }
    assert.ok(!image.isEmpty());
    if (process.env.PI_SCRATCH_DIR) writeFileSync(join(process.env.PI_SCRATCH_DIR, name+'.png'), image.toPNG());
  };
  const controls = {};
  const inspect = () => inside(`(() => {
    const result = {};
    for (const selector of ['.sidebar-primary-item','.thread-item','.composer-shell','.mode-chip','.composer-model-thinking-chip','.composer-plus > .icon-btn','.send-btn','.btn','.tool-row']) {
      const el = document.querySelector(selector);
      if (!el) continue;
      const s = getComputedStyle(el), rect = el.getBoundingClientRect();
      result[selector] = { radius:s.borderRadius, clip:s.clipPath, shadow:s.boxShadow, border:s.border,
        image:s.backgroundImage.replace(/url\\([^)]*\\)/g,'url(art)'), bg:s.backgroundColor, color:s.color,
        width:rect.width, height:rect.height, x:rect.x, y:rect.y, disabled:el.matches(':disabled') };
    }
    return result;
  })()`);
  for (const theme of builtins) {
    const { css } = compile(theme);
    const style = JSON.stringify({ css, base:theme.base });
    const pictures = [...css.matchAll(/url\("(data:image\/[^\"]+)"\)/g)].map(m => m[1]);
    await inside(`Promise.all(${JSON.stringify(pictures)}.map(async src => {
      const image = new Image(); image.src = src; await image.decode(); return image.naturalWidth;
    }))`);
    await test(`send('style',${style})`, `getComputedStyle(document.documentElement).getPropertyValue('--ds-bg-primary').trim()==='${theme.tokens['bg-primary']}'`);
    const info = await inside(`(() => {
      const nav = getComputedStyle(document.querySelector('.sidebar-primary-nav'),'::before');
      const composer = document.querySelector('.composer-shell').getBoundingClientRect();
      return { title:nav.content, art:nav.backgroundImage.includes('data:image/'), height:parseFloat(nav.height),
        input:composer.width > 200 && composer.bottom <= innerHeight + 1,
        font:getComputedStyle(document.querySelector('.composer-input')).fontFamily,
        text:getComputedStyle(document.querySelector('.sidebar-list-label')).fontFamily };
    })()`);
    console.log(theme.id, info);
    assert.ok(info.input && info.font, theme.id);
    if (theme.id === 'market') assert.match(info.title, /股市无情/);
    if (theme.id === 'grassland' || theme.id === 'market') assert.ok(info.art && info.height >= 45, theme.id);
    const before = await inspect();
    assert.ok(before['.send-btn'].disabled, theme.id);
    await inside(`document.querySelector('.composer-input').focus();document.execCommand('insertText',false,'检查改动，列出需要复核的地方。')`);
    await test('true', `!!document.querySelector('.send-btn:enabled')`);
    await capture(theme.id);
    const actual = controls[theme.id] = await inspect();
    const send = actual['.send-btn'];
    assert.notDeepEqual([send.image,send.bg,send.color], [before['.send-btn'].image,before['.send-btn'].bg,before['.send-btn'].color],theme.id);
    for (const key of ['.mode-chip','.composer-model-thinking-chip','.composer-plus > .icon-btn','.send-btn']) {
      assert.ok(actual[key]?.width >= 20 && actual[key].height >= 20, theme.id+' '+key);
      if (theme.id === 'creeper' && key !== '.send-btn') assert.equal(actual[key].radius,'0px',key);
      if (theme.id === 'ender-dragon') assert.match(actual[key].clip,/^polygon/,key);
    }
    if (theme.id === 'market') {
      assert.equal(actual['.mode-chip'].radius,'0px');
      assert.match(send.image,/gradient/);
      assert.equal(await inside(`getComputedStyle(document.querySelector('.chat-surface')).backgroundImage`),'none');
    }
    await inside(`document.execCommand('selectAll');document.execCommand('delete');document.querySelector('.composer-input').blur()`);
    await test('true', `!!document.querySelector('.send-btn:disabled')`);
    if (theme.id === 'tidal') {
      assert.equal(theme.base, 'light');
      await test(`send('home')`, `!!document.querySelector('.empty-hero-icon')`);
      assert.ok(await inside(`getComputedStyle(document.querySelector('.empty-hero-icon')).backgroundImage.includes('image/svg+xml')`));
      await capture('tidal-home');
      await test(`send('reset')`, `!!document.querySelector('.tool-row')`);
    }
    if (theme.id === 'grassland' || theme.id === 'cream-puppy') {
      await test(`send('home')`, `!!document.querySelector('.empty-hero-icon')`);
      for (const pseudo of ['before', 'after']) {
        assert.ok(await inside(`getComputedStyle(document.querySelector('.empty-hero-icon'),'::${pseudo}').backgroundImage.includes('data:image/webp')`));
      }
      if (theme.id === 'cream-puppy') {
        assert.ok(info.art && info.height >= 45);
        assert.ok(await inside(`document.querySelector('.home-mascot-logo').getBoundingClientRect().width > 0`));
        assert.ok(await inside(`getComputedStyle(document.querySelector('.composer-shell'),'::before').clipPath.startsWith('polygon')`));
      }
      await capture(theme.id + '-home');
      await test(`send('reset')`, `!!document.querySelector('.tool-row')`);
    }
    await test(`document.querySelector('iframe').height=540;document.querySelector('iframe').width=780`,
      `innerWidth===780 && innerHeight===540 && document.querySelector('.composer-shell').getBoundingClientRect().bottom<=541 && document.querySelector('.send-btn').getBoundingClientRect().right<=781`);
    await test(`document.querySelector('iframe').height=800;document.querySelector('iframe').width=1280`, `innerHeight===800 && innerWidth===1280`);
  }
  if (process.env.PI_SCRATCH_DIR) writeFileSync(join(process.env.PI_SCRATCH_DIR,'controls.json'),JSON.stringify(controls,null,2));
  for (const key of ['.composer-shell','.mode-chip','.composer-model-thinking-chip','.send-btn']) {
    const shape = control => [control.radius,control.clip];
    assert.notDeepEqual(shape(controls.creeper[key]),shape(controls['ender-dragon'][key]),'Identical control silhouette: '+key);
  }
};
