// UI-only edits; observe the persisted draft and the live host independently.
module.exports = async ({ check, js, inside, clickTop, press, fillCommit, label, waitDraft, read, resetApp, selectBashTool, ensureSection, paint, pause, until, keyTop, assert }) => {
  const rule = (draft, id) => draft.components?.find(row => row.id === id && !row.states?.length && !row.kind);
  const value = (draft, id, prop) => rule(draft, id)?.styles?.[prop];
  const field = (name, text) => fillCommit(label(name), text);
  const query = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const visible = selector => until(selector, () => js(`!!${query(selector)}?.getClientRects().length`), 4500);
  const catalog = id => `aside button[title*=" · ${id} · "]`;
  const fill = '填充、背景与圆角';
  const input = 'composer.input';
  const session = 'sidebar.session';
  async function select(id, section) {
    await resetApp();
    await clickTop('=设计');
    await press('属性');
    await clickTop('=全部组件');
    await visible(catalog(id));
    await clickTop(catalog(id));
    await visible(`[aria-label="检查器"] code[title="${id}"]`);
    if (section) await ensureSection(section);
  }
  const computed = (selector, prop) => inside(`getComputedStyle(${query(selector)}).getPropertyValue(${JSON.stringify(prop)})`);
  async function setStyle(id, prop, text) {
    await field(prop, text);
    await waitDraft(`${id} ${prop}: ${text}`, draft => value(draft, id, prop) === text);
  }

  await check('E12 color formats, alpha, palette, WCAG and native expression', async () => {
    await select(input, fill);
    const prop = 'background-color';
    await setStyle(input, prop, '#204060');
    await press(`${prop} 颜色面板`);
    await clickTop('=RGB');
    assert.equal(await js(`${query(label('红'))}.value`), '32');
    await field('透明度百分比', '62');
    const rgba = 'rgba(32, 64, 96, 0.62)';
    await waitDraft('RGB alpha declaration', draft => value(draft, input, prop) === rgba);
    await until('alpha reaches composer input', async () => await computed('.composer-input', prop) === rgba);
    await clickTop('=HSL');
    await visible(label('色相'));
    await clickTop('=OKLCH');
    await visible(label('OKLCH 色度'));
    await clickTop('=HEX');
    await clickTop('.v2i-palette-row button[aria-label^="使用颜色 #70e3cf" i]');
    await waitDraft('Tidal swatch applied', draft => value(draft, input, prop)?.toLowerCase() === '#70e3cf');
    const contrast = label('对比度基准色');
    const other = await js(`[...${query(contrast)}.options].find(o => !o.selected).value`);
    await field('对比度基准色', other);
    assert.equal(await js(`${query(contrast)}.value`), other);
    const report = await js(`document.querySelector('.v2i-contrast-result').textContent`);
    assert.match(report, /\d.*正文 AA.*大字 AAA/);
    const native = 'color-mix(in srgb, var(--tide) 35%, transparent)';
    await setStyle(input, prop, native);
    await clickTop('=HSL');
    assert.equal(await js(`${query(label('原生颜色表达式'))}.value`), native);
    await press('关闭颜色面板');
    await press(`${prop} 颜色面板`);
    assert.equal(await js(`${query(label('原生颜色表达式'))}.value`), native);
    assert.equal(value(read().draft, input, prop), native);
    console.log('EVIDENCE E12 color', { rgba, report, native });
  });

  await check('E12 edit three gradient heads, reorder, hide and restore layers', async () => {
    await select(input, fill);
    await press('编辑 background-image 图层');
    const image = draft => value(draft, input, 'background-image') || '';
    async function gradient(name, kind, head) {
      await clickTop(`.v2i-bg-editor button[title="添加${name}渐变图层（置顶）"]`);
      await field(kind === 'linear' ? '渐变方向或角度' : '渐变形状或位置', head);
      await waitDraft(`${kind} gradient head`, draft => image(draft).startsWith(`${kind}-gradient(${head},`));
    }
    await gradient('线性', 'linear', '37deg');
    await gradient('径向', 'radial', 'circle at top');
    await gradient('锥形', 'conic', 'from 71deg at center');
    await press('下移图层 1');
    const ordered = image(await waitDraft('radial above conic above linear', draft =>
      /^radial-gradient\(circle at top,.*conic-gradient\(from 71deg at center,.*linear-gradient\(37deg,/.test(image(draft))));
    await press('隐藏图层 2');
    await waitDraft('hidden middle layer becomes none', draft => /^radial-gradient.*\), none, linear-gradient/.test(image(draft)) && !image(draft).includes('conic-gradient'));
    await press('显示图层 2');
    await waitDraft('restore original gradient verbatim', draft => image(draft) === ordered);
    await until('host displays sorted gradients', async () => /^radial-gradient.*conic-gradient.*linear-gradient/.test(await computed('.composer-input', 'background-image')));
    console.log('EVIDENCE E12 layers', ordered);
  });

  await check('E12 animation controls and reduced motion media override', async () => {
    await select(input, '动画与过渡');
    await press('编辑 animation');
    await field('动画名称', 'tidal-pulse');
    await field('动画时长', '420ms');
    await field('动画缓动', 'ease-out');
    const animation = draft => value(draft, input, 'animation') || '';
    await waitDraft('animation shorthand', draft => ['tidal-pulse', '420ms', 'ease-out'].every(part => animation(draft).includes(part)));
    const reduce = '[data-property="animation"] .v2i-motion-extras input[type="checkbox"]';
    await clickTop(reduce);
    const motion = draft => draft.files?.['motion.css'] || '';
    await waitDraft('scoped reduced motion', draft => /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.composer-input[\s\S]*animation-duration:\s*0\.001ms !important/.test(motion(draft)));
    await clickTop(reduce);
    await waitDraft('remove only reduced motion block', draft => !motion(draft).includes('.composer-input') && animation(draft).includes('420ms'));
    await press('清除 animation');
    await waitDraft('stop test animation', draft => !animation(draft));
  });

  await check('E12 replace send icon with bundled offline SVG', async () => {
    await select('composer.send', '图标');
    const svg = read().draft.files['tide.css'].match(/url\("(data:image\/svg\+xml,[^"]+)"\)/)?.[1];
    assert.ok(svg, 'expected Tidal SVG fixture');
    await clickTop('=替换图标（SVG / PNG）');
    await field('图标素材地址', svg);
    await waitDraft('send mask declarations', draft => ['mask-image', '-webkit-mask-image'].every(prop => value(draft, 'composer.send', prop) === `url("${svg}")`));
    await until('send button uses SVG mask', async () => (await computed('.send-btn', 'mask-image')).includes('data:image/svg+xml'));
    await press('撤销');
    await waitDraft('restore send button', draft => !value(draft, 'composer.send', 'mask-image'));
  });

  await check('E13 extract, rename, inspect and follow variable reference; parse CSS output', async () => {
    await select(session, fill);
    const prop = 'background-color';
    const oldKey = '--e13-session';
    const key = '--e13-surface';
    const color = '#23517a';
    await setStyle(session, prop, color);
    await press(`${prop} 声明来源与优先级`);
    await field('新变量名', oldKey);
    await clickTop(`[data-property="${prop}"] button[title^="新建变量并把这条声明"]`);
    const linked = (draft, name) => draft.variables?.[name] === color && value(draft, session, prop) === `var(${name})`;
    await waitDraft('extracted variable and reference', draft => linked(draft, oldKey));
    await press('变量');
    await press(`重命名变量 ${oldKey}`);
    await field('重命名变量', key);
    await waitDraft('rename declaration and usage together', draft => !Object.hasOwn(draft.variables, oldKey) && linked(draft, key));
    const usage = 'button[title^="components."][title$=".styles.background-color · 点击定位"]';
    await visible(usage);
    assert.match(await js(`${query(usage)}.textContent`), /sidebar\.session/);
    await ensureSection('输出 CSS 自定义属性');
    const parsed = await js(`(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(${query(label('CSS 输出预览'))}.textContent);
      const root = [...sheet.cssRules].find(rule => rule.selectorText === ':root');
      return [root.style.getPropertyValue('${key}').trim(), root.style.getPropertyValue('${oldKey}')];
    })()`);
    assert.deepEqual(parsed, [color, '']);
    await clickTop(usage);
    await visible(`[aria-label="检查器"] code[title="${session}"]`);
    await ensureSection(fill);
    assert.equal(await js(`${query(label(prop))}.value`), `var(${key})`);
  });

  await check('E13 diagnose a variable cycle and recover', async () => {
    await press('变量');
    const key = '--e13-loop';
    // Both add fields submit on Enter, so type the value before submitting the name.
    await js(`(() => {
      const el = ${query(label('新变量值'))};
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'var(${key})');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await paint();
    await field('新变量名', key);
    await until('self-reference reported', () => js(`document.querySelector('.v2i-cycle-box[role=alert]')?.textContent.includes('${key}')`));
    await press('撤销');
    await until('cycle warning cleared', () => js(`!document.querySelector('.v2i-cycle-box') && !${query(label(`重命名变量 ${key}`))}`));
    await waitDraft('cycle removed', draft => !Object.hasOwn(draft.variables, key));
    await press('属性');
  });

  await check('E13 shared declaration, local override and mixed batch edit with single undo', async () => {
    await select('sidebar.session.title', fill);
    const title = 'sidebar.session.title';
    const prop = 'background-color';
    const base = '#205266';
    const local = '#375787';
    await setStyle(title, prop, base);
    await clickTop('=把当前声明提取为共享样式');
    const shared = draft => rule(draft, title)?.shared;
    const extracted = await waitDraft('move local declaration to shared', draft => shared(draft) && draft.shared?.[shared(draft)]?.[prop] === base && !value(draft, title, prop));
    const name = shared(extracted);
    await press('属性');
    await ensureSection(fill);
    await setStyle(title, prop, local);
    await visible(`[data-property="${prop}"] button[title="本地覆盖了共享样式 ${name}"]`);
    assert.equal(read().draft.shared[name][prop], base);
    await until('local override in host', async () => await computed('.thread-item-title', prop) === 'rgb(55, 87, 135)');
    const before = read().draft;
    await clickTop('=全部组件');
    await clickTop(catalog(input), { ctrlKey: true });
    const mixed = `[data-property="${prop}"] button[title="查看各组件当前值"]`;
    await visible(mixed);
    await clickTop(mixed);
    assert.match(await js(`${query(`[data-property="${prop}"]`)}.textContent`), /#375787/);
    const batch = '#376b59';
    await field(`${prop} 批量值`, batch);
    await waitDraft('one batch updates both default rules', draft => value(draft, title, prop) === batch && value(draft, input, prop) === batch);
    assert.equal(read().draft.shared[name][prop], base);
    await press('撤销');
    const restored = await waitDraft('one undo restores distinct local values', draft => value(draft, title, prop) === local && value(draft, input, prop) === value(before, input, prop));
    assert.deepEqual(restored.components, before.components);
    assert.deepEqual(restored.shared, before.shared);
    await visible(mixed);
    await clickTop(catalog(title));
    await visible(`[aria-label="检查器"] code[title="${title}"]`);
    console.log('EVIDENCE E13 shared and mixed', { name, base, local, batch, restored: value(restored, input, prop) });
  });
};
