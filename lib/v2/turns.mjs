import { randomUUID } from 'node:crypto';

const scoped = new Set(['simulate','read','patch','merge','optimize','begin','undo','redo','restore','save','stop','commit','rollback','status','trial','validate','analyze','preview','inspect','hitTest','redesign']);
const keyOf = ctx => ctx.sessionId && ctx.turnId ? JSON.stringify([ctx.sessionId, ctx.turnId]) : null;
export function createTurns(pi, db, canvases, transactions) {
  const starts = new Map();
  // Retain cheap lifecycle markers beyond the much smaller draft/transaction caches.
  const endings = new Map();
  let disposed = false;
  function remember(key, reason) {
    if (!key || endings.get(key) === 'stopped') return;
    if (!endings.has(key) && endings.size >= 1024) endings.delete(endings.keys().next().value);
    endings.set(key, reason);
    if (reason === 'stopped') starts.delete(key);
  }
  function capture(id, canvasId) {
    const project = db.read(id);
    const target = canvasId ?? canvases.request('list', { id }).activeCanvasId;
    const selection = target ? canvases.request('get', { id, canvasId: target }).state.selection : undefined;
    return { id, projectId: project.projectId, canvasId: target, selection, startRevision: project.revision, baseline: project.draft };
  }
  const find = key => [...transactions.values()].find(t => t.key === key);
  function started(ctx) {
    const key = keyOf(ctx), id = canvases.current();
    if (!key || !id || starts.has(key) || endings.has(key) || find(key)) return;
    if (starts.size >= 64) starts.delete(starts.keys().next().value);
    starts.set(key, capture(id));
  }
  function finish(tx, status) {
    if (!tx || !['active', 'idle'].includes(tx.status)) return;
    tx.status = status;
    if (status !== 'idle') remember(tx.key, 'stopped');
    canvases.emit(`transaction.${status}`, detail(tx));
  }
  function stopCanvas(canvasId) {
    for (const [key, start] of starts) if (start.canvasId === canvasId) remember(key, 'stopped');
    for (const tx of transactions.values()) if (tx.canvasId === canvasId) finish(tx, 'stopped');
  }
  function settle(tx) {
    if (tx?.ended === 'completed' && !tx.inFlight && tx.status === 'active') finish(tx, 'idle');
  }
  function release(tx) {
    if (!tx) return;
    tx.inFlight--;
    settle(tx);
  }
  function ended(ctx) {
    const key = keyOf(ctx);
    if (!key) return;
    remember(key, ctx.reason === 'completed' ? 'completed' : 'stopped');
    // Background Tasks retain their originating turn after the root settles.
    // Keep its bounded target snapshot even if the first tool runs in a child.
    const start = starts.get(key), tx = find(key);
    if (start) start.ended = ctx.reason;
    if (!tx || !['active', 'idle'].includes(tx.status)) return;
    if (ctx.reason !== 'completed') { finish(tx, 'stopped'); return; }
    tx.ended = ctx.reason;
    settle(tx);
  }
  function detail({ id, canvasId, transactionId, revision }) { return { id, canvasId, transactionId, revision }; }
  function begin(target, key, owner) {
    if (transactions.size >= 64) {
      const old = [...transactions.values()].find(t => t.status !== 'active');
      if (!old) throw Error('活动事务过多，请先停止');
      transactions.delete(old.transactionId);
    }
    const tx = { ...target, key, owner, transactionId: randomUUID(), revision: target.startRevision, steps: 0, inFlight: 0, status: 'active' };
    transactions.set(tx.transactionId, tx);
    canvases.emit('transaction.active', detail(tx));
    return tx;
  }
  function bind(p, ctx, owner) {
    const key = keyOf(ctx);
    const prior = key && find(key);
    const completed = prior?.ended ?? starts.get(key)?.ended ?? endings.get(key);
    if (disposed || (completed && (completed !== 'completed' || !ctx.agentId))) throw Error('本轮已结束');
    if (prior && !['active', 'idle'].includes(prior.status) && !['read', 'status'].includes(p.action)) throw Error('事务已停止或结束');
    if (!scoped.has(p.action)) return { p };
    let tx = p.transactionId !== undefined ? transactions.get(p.transactionId) : prior;
    if (p.transactionId !== undefined && (!tx || tx.owner !== owner || tx.key !== key ||
      !['status','patch','optimize','merge','stop','commit','rollback','undo'].includes(p.action))) throw Error('无效事务或操作');
    if (tx && ((p.id !== undefined && tx.id !== p.id) || (p.canvasId !== undefined && tx.canvasId !== p.canvasId))) throw Error('目标与轮次绑定不符');
    if (tx && p.action === 'redesign' && !p.inPlace && tx.steps) throw Error('本轮已开始修改，请在新轮次整体重设计');
    const initial = starts.get(key);
    let id = tx?.id ?? p.id ?? initial?.id ?? canvases.current();
    if (p.action === 'redesign' && !p.inPlace) {
      if (tx && !['active','idle'].includes(tx.status)) throw Error('事务已停止或结束');
      const origin = db.read(id);
      if (p.baseRevision !== origin.revision) throw Object.assign(Error('项目版本冲突'), { code: 'CONFLICT', revision: origin.revision });
      id = db.fork(id, p.newId ?? `design-${randomUUID()}`).id;
      const target = capture(id);
      if (tx) Object.assign(tx, target, { revision: target.startRevision });
    }
    if (!tx && (key || p.action === 'begin')) {
      const target = initial && id === initial.id && (!p.canvasId || p.canvasId === initial.canvasId) ? initial : capture(id, p.action === 'redesign' && !p.inPlace ? undefined : p.canvasId);
      if (p.action === 'begin' && target.startRevision !== p.baseRevision) throw Object.assign(Error('项目版本冲突'), { code: 'CONFLICT', revision: target.startRevision });
      tx = begin(target, key, owner);
      tx.ended = completed;
      starts.delete(key);
    }
    if (ctx.agentId && tx?.status === 'idle') {
      tx.status = 'active';
      canvases.emit('transaction.active', detail(tx));
    }
    if (tx) tx.inFlight++;
    return { p: { ...p, id }, tx };
  }
  pi.events?.on?.('session:turnStarted', started);
  pi.events?.on?.('session:turnEnded', ended);
  function dispose() {
    disposed = true;
    pi.events?.off?.('session:turnStarted', started);
    pi.events?.off?.('session:turnEnded', ended);
    for (const tx of transactions.values()) finish(tx, 'stopped');
    starts.clear();
    endings.clear();
  }
  return { bind, finish, release, dispose, detail, stopCanvas, abort: ctx => ended({ ...ctx, reason: 'aborted' }) };
}
