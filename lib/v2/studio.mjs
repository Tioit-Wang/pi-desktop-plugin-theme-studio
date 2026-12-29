import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { createProjects } from './projects.mjs';
import { builtins, isRetired } from './builtins.mjs';
import { composeComponents } from './compose.mjs';
import { createCanvases } from './canvases.mjs';
import { createTurns } from './turns.mjs';
import { commands, createSimulation } from './simulation.mjs';
import { createExchange } from './exchange.mjs';
import { catalog, compile, references } from './compiler.mjs';
import { auditDesign } from '../theme-core.mjs';
import { conflict, differences, mergePatch, record } from './revisions.mjs';

function checkSignal(signal) {
  if (signal?.aborted) throw Object.assign(Error('操作已停止'), { code: 'TOOL_ABORTED' });
}
function checkHead(project, revision) {
  if (revision !== project.revision) conflict([['revision']], project.revision);
}
function visualError(error) {
  return { ok: false, visual: false, code: 'PREVIEW_UNAVAILABLE', error: error.message,
    fallback: '未取得真实视觉结果；改用 inspect/read、validate 做静态分析，不要声称看过截图。' };
}
function screenshot(result, project) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(result?.image);
  if (!match) return visualError(Error('宿主未返回有效截图'));
  const { scene, states, width, height, bounds } = result;
  const meta = { id: project.id, revision: project.revision, scene, states, width, height, bounds };
  return { ...meta, visual: true, content: [
    { type: 'text', text: `${JSON.stringify(meta)}\n若模型未收到图像块，请用 inspect 获取计算值并用 validate 分析，勿推断画面。` },
    { type: 'image', mimeType: match[1], data: match[2] },
  ] };
}

// Runtime registration supplies the actual model schema. Keep manifest defaults immutable.
function extendTool(tool) {
  const { name, risk, schema } = structuredClone(tool);
  let { description } = tool;
  const fields = schema.properties;
  const add = (...actions) => fields.action.enum.push(...actions);
  const revision = { type: 'integer', minimum: 1 };
  if (fields.id) fields.canvasId = { type: 'string' };
  if (name === 'theme_studio_inspect') {
    add('compare', 'status', 'analyze');
    fields.ids = { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 8 };
    fields.transactionId = { type: 'string' };
    description += ' analyze 只分析；compare 传基准 id 和候选 ids；status 传 id、transactionId。';
  } else if (name === 'theme_studio_assets') {
    fields.source = { type: 'string', minLength: 1, maxLength: 512 };
    description += ' importAsset 必须传 source，注明实际生成工具或素材出处，不要包含私人路径或会话内容；仅填写已知授权。';
  } else if (name === 'theme_studio_edit') {
    add('begin', 'commit', 'stop', 'rollback', 'optimize', 'redesign');
    fields.inPlace = { type: 'boolean' };
    add('simulate');
    fields.command = { type: 'string', enum: commands };
    description += ' simulate + command 只操作本轮绑定的可见模拟界面，不操作真实宿主；未收到回执时使用无界面 preview/validate。';
    description += ' 局部设计直接 patch；明确整体重设计用 redesign + baseRevision 默认复制方案，明确原位传 inPlace:true。undo 仅撤销本轮事务。';
    fields.transactionId = { type: 'string' };
    fields.sourceRevision = revision;
    description += ' 修改传 id、baseRevision。merge 传来源 newId、sourceRevision、components。optimize 分析并验证所给 changes 后修改。begin 后用 transactionId 分步 patch，再 commit 或 stop；rollback 可整体回退。';
  } else if (name === 'theme_studio_manage') {
    fields.baseRevision = revision;
    description += ' save 和 trial 必传 id、baseRevision。';
  } else if (name === 'theme_studio_preview') {
    description += ' 若无图像块请明确降级至计算值与静态检查。';
  }
  return { name, risk, schema, description,
    ...(risk === 'low' && fields.action ? { planSafeActions: [...fields.action.enum] } : {}) };
}

const binary = p => p.base64 ? Buffer.from(p.base64, 'base64') : Buffer.from(p.bytes);
const assetPattern = /theme-asset:\/\/([a-f0-9]{64})/g;
const slash = path => path.replaceAll('\\', '/');
const versionId = (id, revision) => 'studio_' + createHash('sha256').update(`${id}:${revision}`).digest('hex').slice(0, 24);

export function createStudio({ pi, dataDir, readState, persist, pickDirectory, imagePath, deriveThemeId }) {
  const db = createProjects(dataDir), exchange = createExchange(dataDir);
  const retained = new Set();
  const visible = theme => !isRetired(theme) || retained.has(theme.id);
  const list = () => db.list().filter(visible);
  const contexts = new Map();
  const transactions = new Map();
  const canvases = createCanvases(dataDir, db, transactions, canvasId => turns.stopCanvas(canvasId));
  const turns = createTurns(pi, db, canvases, transactions);
  const simulation = createSimulation(canvases);
  let trying = false;
  let removing = false;
  const exists = id => db.list().some(row => row.id === id);
  function create(theme) {
    const taken = new Set(db.list().map(row => row.id));
    const label = String(theme.label || theme.id || '新主题').slice(0, 64);
    const id = theme.id && !taken.has(theme.id) ? theme.id : deriveThemeId(label, taken);
    return db.seed({ tokens: {}, regions: {}, sidebarImage: { on: false }, ...theme,
      base: theme.base === 'light' ? 'light' : 'dark', id, label, builtin: false });
  }
  function build(theme, images, portable = false) {
    const source = structuredClone(theme);
    const imageRefs = [source, source.schemePair?.counterpart].filter(Boolean).flatMap(variant =>
      [variant.sidebarImage, ...Object.values(variant.regions || {}).map(r => r?.image)]);
    if (portable) for (const ref of imageRefs) {
      if (!ref?.on || !ref.image || ref.image.startsWith('theme-asset://')) continue;
      const path = imagePath(ref, images);
      if (!path) throw Error(`图片丢失：${ref.image}`);
      const item = exchange.importAsset({ name: basename(path), bytes: readFileSync(path) });
      ref.image = `theme-asset://${item.id}`;
    }
    const result = compile(source, { resolveImage: image => image?.image?.startsWith('theme-asset://')
      ? image.image : imagePath(image, images) });
    if (!portable) result.css = result.css.replace(assetPattern, (_, id) => slash(exchange.resolveAsset(id)));
    return { ...result, theme: source };
  }
  function toolDescriptors(manifest) {
    return manifest.contributes.agentTools.filter(t => /^theme_studio_(inspect|edit|assets|preview|validate|manage)$/.test(t.name))
      .map(extendTool).map(tool => ({ ...tool,
        async execute(args = {}, ctx = {}) {
          try {
            const action = tool.name === 'theme_studio_validate' ? 'validate' : args.action;
            if (tool.name !== 'theme_studio_validate' && !tool.schema.properties.action.enum.includes(action)) throw Error('工具不允许此操作');
            if (['plan', 'goal'].includes(ctx.mode) && tool.risk !== 'low') throw Error('只读模式不允许修改');
            return await request({ ...args, action }, 'AI', ctx);
          } catch (error) { return { ok: false, code: error.code, error: error.message, conflicts: error.paths, revision: error.revision }; }
        } }));
  }
  async function preview(input) {
    if (!pi.themes?.preview) throw Error('当前宿主无真实预览能力，请更新宿主');
    return pi.themes.preview(input);
  }
  async function trial(project, images, signal) {
    if (typeof pi.themes?.trial !== 'function') throw Error('当前宿主不支持保护试用，请升级 PI-Desktop 后重试');
    const { id, draft, revision } = project;
    const { css } = build(draft, images);
    const validated = await preview({ action: 'validate', css });
    if (validated?.ok !== true) throw Error(validated?.error || '宿主未通过校验');
    checkSignal(signal);
    checkHead(db.read(id), revision);
    const local = versionId(id, revision);
    await pi.themes.upsert({ id: local, label: draft.label, base: draft.base, css });
    let confirmed = false;
    try {
      checkSignal(signal);
      checkHead(db.read(id), revision);
      const result = await pi.themes.trial(local);
      confirmed = result?.confirmed === true;
      if (confirmed) {
        db.markApplied(id, revision);
        const state = await readState();
        await persist({ ...state, applied: id, studioApplied: { id, revision, local } });
        if (state.studioApplied?.local && state.studioApplied.local !== local) await pi.themes.remove(state.studioApplied.local);
      }
      return { ...result, confirmed, revision, applied: confirmed ? id : null };
    } finally {
      if (!confirmed && (await readState()).studioApplied?.local !== local) await pi.themes.remove(local);
    }
  }
  async function analyze(theme, images, signal) {
    const { css, diagnostics, sources } = build(theme, images);
    let host;
    try { host = await preview({ action: 'validate', css }); }
    catch (error) { host = { ok: false, error: error.message }; }
    checkSignal(signal);
    return { host, diagnostics, contrast: auditDesign(theme, theme.base), bytes: Buffer.byteLength(css), sources };
  }
  async function request(p, actor = 'user', ctx = {}) {
    if (actor === 'AI' && ctx.signal?.aborted) turns.abort(ctx);
    checkSignal(ctx.signal);
    if (actor === 'user' && p.action?.startsWith('canvas.')) return canvases.request(p.action.slice(7), p);
    if (actor === 'user' && p.action?.startsWith('simulation.')) return simulation.reply(p);
    const owner = actor === 'AI' ? `AI:${ctx.sessionId || ''}` : 'user';
    const bound = actor === 'AI' || p.action === 'begin' || p.transactionId !== undefined
      ? turns.bind(p, ctx, owner) : { p };
    const { tx } = bound;
    const abort = () => {
      if (actor === 'AI') turns.abort(ctx);
      turns.finish(tx, 'stopped');
    };
    const rules = Array.isArray(p.changes?.components) ? p.changes.components : [];
    const changed = rules.find(rule => rule?.id && JSON.stringify(rule) !== JSON.stringify(tx?.baseline?.components?.find(c => c.id === rule.id)));
    const detail = { ...(tx ? turns.detail(tx) : { id: bound.p.id }), action: p.action,
      component: p.component ?? changed?.id ?? p.components?.[0] ?? tx?.selection?.[0],
      ...(actor === 'AI' ? { agentId: ctx.agentId || tx?.transactionId || ctx.sessionId, callId: ctx.toolCallId || randomUUID() } : {}) };
    if (actor === 'AI') canvases.emit('tool.start', detail);
    ctx.signal?.addEventListener('abort', abort, { once: true });
    try {
      if (tx && tx.status !== 'active' && !['status','read'].includes(p.action) && !(p.action === 'rollback' && !tx.key)) throw Error('事务已停止或结束');
      const result = await execute(bound.p, actor, ctx, tx);
      if (['patch','merge','optimize','undo','redo','restore','rollback','create','fork','redesign','import'].includes(p.action) && result?.revision)
        canvases.emit('design.changed', { ...detail, id: result.id, revision: result.revision });
      if (actor === 'AI') canvases.emit('tool.end', { ...detail, ok: result?.ok !== false, revision: result?.revision });
      return result;
    } catch (error) {
      if (actor === 'AI') canvases.emit('tool.end', { ...detail, ok: false, code: error.code, conflicts: error.paths });
      throw error;
    } finally { ctx.signal?.removeEventListener('abort', abort); turns.release(tx); }
  }
  async function execute(p, actor, ctx, tx) {
    const { action, id } = p;
    switch (action) {
      case 'list': return list();
      case 'context': {
        for (const [key, item] of contexts) if (item.until <= Date.now()) contexts.delete(key);
        if (actor === 'AI') {
          const item = contexts.get(id);
          if (!item) throw Error('设计选区已过期，请重新选取');
          const context = { selection: item.text, ...(item.attachment ? { attachment: structuredClone(item.attachment) } : {}) };
          if (!context.attachment?.referenceWebp) return context;
          const { referenceWebp } = context.attachment;
          delete context.attachment.referenceWebp;
          return { ...context, content: [
            { type: 'text', text: `${JSON.stringify(context)}\n局部参考图由隔离样例独立重渲染，不是当前交互状态截图。` },
            { type: 'image', mimeType: 'image/webp', data: referenceWebp },
          ] };
        }
        if (typeof p.text !== 'string' || !p.text.trim() || p.text.length > 65536) throw Error('选区内容为空或过大');
        if (contexts.size >= 16) contexts.delete(contexts.keys().next().value);
        const key = randomUUID();
        const attachment = p.attachment;
        if (attachment && (!record(attachment) || attachment.type !== 'theme-selection/v1' ||
            Buffer.byteLength(JSON.stringify(attachment)) > 65536)) throw Error('选区附件无效或过大');
        contexts.set(key, { text: p.text, attachment: structuredClone(attachment), until: Date.now() + 600000 });
        return { id: key, text: `请用 plugin_pi_theme_studio_theme_studio_inspect(action="context",id="${key}") 读取我在主题工坊选择的设计内容，按我的要求调整：` };
      }
      case 'components': {
        const query = String(p.query || '').toLowerCase();
        return catalog.filter(c => `${c.id} ${c.label} ${c.selector}`.toLowerCase().includes(query));
      }
      case 'capabilities':
        try { return await preview({ action }); }
        catch (error) { if (actor === 'AI') return visualError(error); throw error; }
      case 'assets': return exchange.listAssets();
      case 'importAsset': {
        if (actor === 'AI' && (typeof p.source !== 'string' || !p.source.trim() || p.source.length > 512))
          throw Error('请提供有效的素材来源（最多 512 字符）');
        const item = exchange.importAsset({ name: p.name, bytes: binary(p), license: p.license, source: p.source });
        return { ...item, url: `theme-asset://${item.id}` };
      }
      case 'import': return create(exchange.importPackage({ name: p.name, bytes: binary(p) }).theme);
      case 'create': return create(p.theme || { id, label: p.label });
      case 'fork': return db.fork(id, p.newId);
      case 'history': return db.history(id, p.revision);
      case 'diff': return db.diff(id, p.from, p.to);
    }
    const project = db.read(id);
    if (project.draft.builtin && ['patch','optimize','merge','undo','redo','restore','begin','rollback'].includes(action)) throw Error('内置预设只读，请先复制');
    if (['save','trial','undo','redo','restore','merge','begin','optimize'].includes(action) &&
        (actor === 'AI' || p.baseRevision !== undefined)) checkHead(project, p.baseRevision);
    function feedback(item) {
      const { transactionId, startRevision, revision, status, steps } = item;
      return { id, canvasId: item.canvasId, transactionId, startRevision, revision, status, steps, head: db.read(id).revision };
    }
    function writable() {
      checkSignal(ctx.signal);
      if (!tx) return;
      if (tx.status !== 'active') throw Error('事务已停止或结束');
      if (action === 'commit') checkHead(db.read(id), p.baseRevision);
    }
    function apply(changes) {
      writable();
      const writer = { name: actor, group: tx?.transactionId ?? (actor === 'user' ? p.group : undefined), baseline: tx?.baseline };
      const result = db.patch(id, p.baseRevision, changes, writer);
      if (!tx) return result;
      tx.baseline = writer.baseline;
      tx.revision = result.revision;
      tx.steps++;
      return { ...result, transaction: feedback(tx) };
    }
    switch (action) {
      case 'begin': return feedback(tx);
      case 'redesign': return { ...project, canvasId: tx?.canvasId ?? canvases.request('list', { id }).activeCanvasId };
      case 'simulate': return simulation.run(tx, p.command, ctx.signal);
      case 'status': case 'stop': case 'commit': case 'rollback': {
        if (!tx) throw Error('需要 transactionId');
        if (action === 'status') return feedback(tx);
        if (action === 'rollback') {
          if (tx.status === 'rolledBack') return feedback(tx);
          checkHead(project, tx.revision);
          checkHead(project, p.baseRevision);
          if (tx.steps) tx.revision = db.undo(id, tx.transactionId).revision;
          if (tx.key) turns.finish(tx, 'rolledBack');
          else tx.status = 'rolledBack';
        } else {
          if (tx.status !== 'active') throw Error('事务已结束');
          if (action === 'commit') writable();
          turns.finish(tx, action === 'commit' ? 'committed' : 'stopped');
        }
        return feedback(tx);
      }
      case 'compare': {
        if (!Array.isArray(p.ids) || !p.ids.length || p.ids.length > 8) throw Error('请选择 1–8 个候选');
        return { id, revision: project.revision, candidates: p.ids.map(candidate => {
          const { draft, revision } = db.read(candidate);
          return { id: candidate, revision, differences: differences(project.draft, draft), contrast: auditDesign(draft, draft.base) };
        }) };
      }
      case 'read': return project;
      case 'references': return references(project.draft, p.query);
      case 'patch': case 'optimize': {
        if (!record(p.changes)) throw Error('请提供 changes');
        if (p.changes.builtin !== undefined && p.changes.builtin !== project.draft.builtin) throw Error('不可修改预设标记');
        if (action === 'patch') return apply(p.changes);
        writable();
        const images = (await readState()).images || {};
        writable();
        const before = await analyze(project.draft, images, ctx.signal);
        writable();
        const after = await analyze(mergePatch(project.draft, p.changes), images, ctx.signal);
        writable();
        checkHead(db.read(id), project.revision);
        if (after.host?.ok !== true) return { ok: false, error: '优化结果未通过宿主验证，未写入', before, after };
        return { ...apply(p.changes), before, after };
      }
      case 'merge': {
        const candidate = db.read(p.newId);
        if (actor === 'AI' || p.sourceRevision !== undefined) checkHead(candidate, p.sourceRevision);
        const source = candidate.draft;
        if (!Array.isArray(p.components) || !p.components.length) throw Error('没有选中可合并的组件');
        const combined = composeComponents(project.draft, source, p.components);
        return apply(Object.fromEntries(Object.entries(combined).filter(([key, value]) =>
          JSON.stringify(value) !== JSON.stringify(project.draft[key]))));
      }
      case 'save': return db.save(id);
      case 'restore': case 'redo':
        if (actor === 'AI') throw Error('请由用户在面板操作历史版本');
        return action === 'restore' ? db.restore(id, p.revision, p.paths) : db.redo(id);
      case 'undo': {
        if (actor === 'AI' && (!tx?.key || !tx.steps || tx.status !== 'active')) throw Error('只能撤销本轮设计事务');
        const result = db.undo(id, actor === 'AI' ? tx.transactionId : p.group);
        if (actor === 'user' && p.group) turns.finish(transactions.get(p.group), 'undone');
        if (tx) turns.finish(tx, 'undone');
        return result;
      }
    }
    const state = await readState();
    const images = state.images || {};
    checkSignal(ctx.signal);
    if (action === 'trial') {
      if (actor === 'AI') return { confirmed: false, code: 'CONFIRMATION_REQUIRED', error: '请由用户在面板授权试用' };
      if (trying || removing) throw Error('试用或删除正在进行，请稍后重试');
      trying = true;
      try { return await trial(project, images, ctx.signal); }
      finally { trying = false; }
    }
    const theme = actor === 'user' && p.theme ? p.theme : project.draft;
    if (actor === 'user' && action === 'canvasStyle') {
      return await preview({ action: 'validate', css: build(theme, images).css });
    }
    if (action === 'export') {
      const dir = await pickDirectory();
      checkSignal(ctx.signal);
      if (!dir) return { canceled: true };
      const source = build(theme, images, true);
      const result = exchange.exportPackage({ ...source, format: p.format, preview: p.preview, variant: p.variant });
      const path = join(dir, basename(result.name));
      writeFileSync(path, result.bytes, { flag: 'wx' });
      return { ok: true, path, bytes: result.bytes.length };
    }
    if (action === 'validate' || action === 'analyze') return { id, revision: project.revision, ...await analyze(theme, images, ctx.signal) };
    if (['preview','inspect','interact','hitTest'].includes(action)) {
      const { scene, width, height, states, component, x, y } = p;
      try {
        const { css } = build(theme, images);
        const result = await preview({ action: action === 'preview' ? 'render' : action, scene, width, height, states, component, x, y, css, base: theme.base });
        checkSignal(ctx.signal);
        if (actor !== 'AI') return result;
        return action === 'preview' ? screenshot(result, project) : { ...result, projectId: id, revision: project.revision };
      } catch (error) {
        checkSignal(ctx.signal);
        if (actor === 'AI') return visualError(error);
        throw error;
      }
    }
    throw Error(`未知设计操作：${action}`);
  }
  async function load(state) {
    retained.clear();
    for (const id of [state.active, state.applied, state.studioApplied?.id]) if (id) retained.add(id);
    // Seed legacy user projects first so a new preset can never claim their IDs.
    for (const theme of state.themes || []) {
      if (!theme.builtin || !builtins.some(preset => preset.id === theme.id)) db.seed(theme);
    }
    for (const theme of builtins) db.syncBuiltin(theme);
    const active = state.studioApplied;
    if (active && exists(active.id)) {
      const project = db.read(active.id);
      if (project.applied && active.local === versionId(active.id, project.appliedRevision)) {
        const { css } = build(project.applied, state.images || {});
        await pi.themes.upsert({ id: active.local, label: project.applied.label, base: project.applied.base, css });
      }
    }
  }
  // Panel-only operation. Do not expose deletion through request() or AI tools.
  async function remove(id, baseRevision) {
    if (trying || removing) throw Error('试用或删除正在进行，请稍后重试');
    removing = true;
    try {
      const state = await readState();
      const project = db.read(id);
      if (project.draft.builtin) throw Error('内置预设不可删除');
      if (state.applied === id || state.studioApplied?.id === id) throw Error('请先应用其他主题再删除');
      checkHead(project, baseRevision);
      const themes = (state.themes || []).filter(row => row.id !== id);
      const legacy = themes.length !== (state.themes || []).length;
      if (legacy || state.active === id) {
        await persist({ ...state, themes, active: state.active === id ? '' : state.active });
      }
      // Recheck after the settings write; never discard a newer concurrent edit.
      db.remove(id, baseRevision);
      canvases.remove(id);
      for (const [key, tx] of transactions) if (tx.id === id) transactions.delete(key);
      if (legacy) {
        try { await pi.themes.remove(id); }
        catch (error) { console.warn('[theme-studio] 旧主题注册清理失败', error.message); }
      }
      return { ok: true, remaining: list().length };
    } finally { removing = false; }
  }
  return { request, load, list, visible, toolDescriptors, build, db, exists, remove, dispose() { simulation.dispose(); turns.dispose(); contexts.clear(); } };
}
