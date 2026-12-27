'use strict';

// Run after E19, in its reloaded editor, with the same project database and tools.
module.exports = async ({ check, js, inside, clickTop, press, fillCommit, label, waitDraft, read,
  resetApp, selectBashTool, ensureSection, paint, pause, until, keyTop, assert, ...helpers }) => {
  const { studio, OTHER, ai, aiContext, activeCanvasId, iframeGeo, inspectorCode,
    clickRealTop, cdpInput, waitChatReady } = helpers;
  const active = () => activeCanvasId(OTHER);
  const revision = () => studio.db.read(OTHER).revision;
  const actors = () => js(`Array.from(document.querySelectorAll('div[data-collaborator]'), el => {
    const button = el.querySelector('button'), box = el.querySelector(':scope > div');
    const stage = el.getBoundingClientRect(), b = button.getBoundingClientRect(), r = box?.getBoundingClientRect();
    return { text: button.textContent.trim(), arrow: !!button.querySelector('svg'),
      following: button.textContent.includes('退出跟随'),
      moving: button.getAnimations().some(animation => animation.playState === 'running'),
      visible: b.width > 0 && b.height > 0 && button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),
      outline: r && r.width > 0 && r.height > 0 && getComputedStyle(box).outlineStyle !== 'none',
      outside: r && (r.bottom < stage.top || r.top > stage.bottom || r.right < stage.left || r.left > stage.right),
      centered: r && Math.abs(r.x+r.width/2-stage.x-stage.width/2)<2 && Math.abs(r.y+r.height/2-stage.y-stage.height/2)<2 };
  })`);
  const following = () => js(`Array.from(document.querySelectorAll('[data-collaborator]')).some(el => /退出跟随|跟随中/.test(el.textContent))`);
  const key = async (key, code, windowsVirtualKeyCode, text) => {
    const event = { key, code, windowsVirtualKeyCode };
    await cdpInput('Input.dispatchKeyEvent', { ...event, type: text ? 'keyDown' : 'rawKeyDown', text });
    await cdpInput('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
  };
  const escape = () => key('Escape', 'Escape', 27);
  const view = async () => {
    const { left, top, width, height, scale } = await iframeGeo();
    return { left, top, width, height, scale, selection: await inspectorCode(), canvas: (await active()).canvasId };
  };
  async function restored(origin) {
    await until('follow exited and original canvas, transform and selection restored', async () => {
      if (await following()) return false;
      assert.deepEqual(await view(), origin);
      return true;
    }, 5000);
  }
  async function follow(index, center = true) {
    const button = await until('hittable AI arrow ' + index, async () => {
      const a = (await actors())[index];
      return a?.visible && a.arrow && !a.moving && (!center || a.outline) && a.text;
    }, 1500, 20);
    await clickRealTop('=' + button);
    await until('only requested actor followed', async () => {
      const rows = await actors();
      return rows.filter(a => a.following).length === 1 && rows[index]?.following && (!center || rows[index].centered);
    }, 1400, 20);
  }
  // All pointer updates originate in theme_studio_edit. Use distinct real edits so
  // the returned transaction and revision also prove which canvas received them.
  async function run(name, turn, test) {
    await check(name, async () => {
      await waitChatReady();
      const origin = await active();
      const ctx = aiContext(turn);
      let transactionId, step = 0;
      const patch = async (agentId, component = 'composer.input') => {
        const result = await ai('patch', { baseRevision: revision(), components: [component],
          changes: { variables: { [`--${turn}-${++step}`]: '#456789' } } }, { ...ctx, agentId });
        const tx = result.transaction;
        assert.ok(tx?.transactionId, JSON.stringify(result));
        transactionId ??= tx.transactionId;
        assert.equal(tx.transactionId, transactionId, 'subtasks must share one root transaction');
        assert.equal(tx.id, OTHER);
        assert.equal(tx.canvasId, origin.canvasId);
        return tx;
      };
      const stop = async () => {
        const result = await ai('stop', { baseRevision: revision(), transactionId }, ctx);
        assert.equal(result.status, 'stopped', JSON.stringify(result));
        transactionId = undefined;
        // Shorter than tool.end expiry: a passing check requires transaction.stopped.
        await until('stop removes every collaborator and pending follow', async () =>
          !(await js(`document.querySelectorAll('[data-collaborator]').length`)), 1100, 25);
      };
      try { await test({ patch, stop, origin }); }
      finally {
        if (await following()) await clickRealTop('button[data-collaborator], div[data-collaborator] button').catch(() => {});
        if (transactionId) await stop();
      }
    });
  }

  await run('E16/E21 offscreen pointer preserves human selection and focus; Esc restores view', 'e21-edge', async ({ patch }) => {
    await clickTop('=设计');
    await clickTop('button[title="原始尺寸 Ctrl+1"]');
    await until('E19 wide canvas at actual size', async () => (await iframeGeo()).scale === 1);
    const origin = await view();
    assert.equal(origin.selection, 'sidebar.session');
    await js(`document.querySelector('[aria-label="主题名称"]').focus()`);
    await patch('edge');
    await until('offscreen composer outlined with visible edge arrow', async () => {
      const [a] = await actors();
      return a?.outline && a.outside && a.visible && a.arrow;
    }, 1500, 25);
    const applied = () => inside(`getComputedStyle(document.querySelector('.composer-input')).getPropertyValue('--e21-edge-1').trim()`);
    assert.equal(await applied(), '', 'target outline must be visible before the AI style reaches the canvas');
    await until('AI style reaches canvas after highlight', async () => (await applied()) === '#456789', 1300, 20);
    assert.equal(await js(`document.activeElement === document.querySelector('[aria-label="主题名称"]')`), true);
    assert.deepEqual(await view(), origin);
    const rev = revision();
    await follow(0);
    assert.equal(await inspectorCode(), origin.selection);
    await escape();
    await restored(origin);
    assert.equal(revision(), rev, 'watching must not edit the draft');
  });

  await run('E21 first pointerdown exits follow and applies a single mode click', 'e21-click', async ({ patch }) => {
    await clickTop('=设计');
    await patch('click');
    await follow(0);
    const target = '[aria-label="画布模式"] button';
    await js(`(() => {
      const button = [...document.querySelectorAll('${target}')].find(b => b.textContent.trim()==='交互');
      if (!button || button.dataset.state === 'on') throw Error('expected design mode');
      window.__e21Clicks = 0;
      button.addEventListener('click', () => window.__e21Clicks++);
    })()`);
    await clickRealTop('=交互');
    await until('interaction mode active after first click', async () => !(await following()) &&
      await js(`[...document.querySelectorAll('${target}')].some(b => b.textContent.trim()==='交互' && b.dataset.state==='on')`), 1200);
    assert.equal(await js('window.__e21Clicks'), 1);
  });

  await run('E21 first trusted iframe keystroke exits follow and inserts exactly once', 'e21-type', async ({ patch }) => {
    await clickTop('=交互');
    await patch('type');
    await follow(0);
    // Focus without a pointerdown, otherwise the click would exit before typing.
    const before = await inside(`(() => {
      const input = document.querySelector('.composer-input'); input.focus();
      const range = document.createRange(); range.selectNodeContents(input); range.collapse(false);
      const s = getSelection(); s.removeAllRanges(); s.addRange(range);
      return input.textContent;
    })()`);
    await key('q', 'KeyQ', 81, 'q');
    await until('first key interrupts follow', async () => !(await following()), 1200);
    await paint();
    assert.equal(await inside(`document.querySelector('.composer-input').textContent`), before + 'q');
  });

  await run('E16/E21 concurrent agents, one followed at a time, burst coalescing and stop', 'e21-pair', async ({ patch, stop }) => {
    await cdpInput('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    try {
      assert.equal(await js(`matchMedia('(prefers-reduced-motion: reduce)').matches`), true);
      const origin = await view();
      await patch('left', 'sidebar.session');
      await Promise.all([patch('left', 'sidebar.session'), patch('right')]);
      await until('two separate live highlights', async () => {
        const rows = await actors();
        return rows.length === 2 && rows.every(a => a.outline && a.arrow);
      }, 1500, 25);
      await follow(0);
      const first = await iframeGeo();
      await follow(1);
      const second = await iframeGeo();
      assert.ok(Math.hypot(second.left-first.left, second.top-first.top) > 10, 'switch must move to the other node');
      await patch('right', 'sidebar.session');
      await patch('right');
      const last = await patch('right');
      assert.equal(last.steps, 6);
      await until('latest target wins without duplicate pointers', async () => {
        const rows = await actors();
        return rows.length === 2 && rows[1].following && rows[1].centered && !rows[0].centered;
      }, 1200);
      await stop();
      await restored(origin);
    } finally { await cdpInput('Emulation.setEmulatedMedia', { features: [] }); }
  });

  await run('E21 another canvas badge follows bound task and Esc returns to original tab', 'e21-tab', async ({ patch, origin }) => {
    const list = await studio.request({ action: 'canvas.list', id: OTHER });
    const other = list.canvases.find(row => !row.hidden && row.canvasId !== origin.canvasId);
    assert.ok(other, 'requires two E19 canvases');
    await patch('remote');
    const title = await js(`[...document.querySelectorAll('.live-bar button')].find(b => b.textContent.trim().startsWith(${JSON.stringify(other.name)}))?.textContent.trim()`);
    assert.ok(title);
    await clickRealTop('=' + title);
    await until('user switched away from AI canvas', async () => (await active()).canvasId === other.canvasId);
    await waitChatReady();
    await clickTop('button[title="原始尺寸 Ctrl+1"]');
    const away = await view();
    await patch('remote');
    await until('badge names the inactive canvas', async () => (await actors()).some(a => a.text.includes(origin.name) && !a.outline), 1500);
    await follow(0, false);
    await until('follow visits bound tab', async () => (await active()).canvasId === origin.canvasId);
    await waitChatReady();
    await escape();
    await restored(away);
  });
};
