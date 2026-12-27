import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { conflict, record } from './revisions.mjs';

// Only panel-owned simulator/editor state belongs here. No model transcript,
// tool arguments, theme snapshots or session objects enter this sidecar.
const fields = new Set('simulation simulator mock page scroll input expanded viewport zoom pan tree selection inspector code cursor panels layout window mode focus states'.split(' '));
function stateOf(state) {
  if (!record(state) || Object.keys(state).some(k => !fields.has(k))) throw Error('无效画布工作状态');
  const text = JSON.stringify(state);
  if (Buffer.byteLength(text) > 1024 * 1024) throw Error('画布状态过大');
  return JSON.parse(text);
}
function make(id, name, state = {}) {
  if (typeof name !== 'string' || !name.trim() || name.length > 80) throw Error('无效画布名称');
  return { id, canvasId: randomUUID(), name: name.trim(), state: stateOf(state), hidden: false, stateRevision: 1 };
}
export function createCanvases(dataDir, db, transactions) {
  const path = join(dataDir, 'canvases-v1.json');
  let data;
  try { data = JSON.parse(readFileSync(path, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; data = { activeId: null, schemes: [] }; }
  function commit(next) {
    const temp = `${path}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temp, JSON.stringify(next), { flag: 'wx', flush: true });
      renameSync(temp, path);
      data = next;
    } finally { rmSync(temp, { force: true }); }
  }
  const events = [];
  let cursor = 0;
  const listeners = new Set();
  function emit(type, detail) {
    events.push({ ...detail, type, seq: ++cursor, at: Date.now() });
    if (events.length > 128) events.shift();
    for (const wake of listeners) wake();
  }
  function wait(after) {
    if (listeners.size >= 8) throw Error('画布订阅过多');
    return new Promise(resolve => {
      const wake = () => {
        clearTimeout(timer);
        listeners.delete(wake);
        resolve(request('events', { after }));
      };
      const timer = setTimeout(wake, 4000);
      listeners.add(wake);
    });
  }
  const active = row => [...transactions.values()].filter(t => t.canvasId === row.canvasId && t.status === 'active');
  function request(action, p) {
    if (action === 'events' && p.wait && p.after === cursor) return wait(cursor);
    if (action === 'events') return { cursor, events: events.filter(e => e.seq > (p.after ?? 0)),
      reset: p.after > cursor || p.after < cursor - events.length };
    const id = p.id ?? data.activeId;
    if (!id) throw Error('请指定方案 id');
    const { projectId, schemeId, revision } = db.read(id);
    let scheme = data.schemes.find(s => s.id === id);
    const fresh = !scheme;
    if (!scheme) {
      const row = make(id, '画布 1');
      scheme = { id, activeCanvasId: row.canvasId, rows: [row] };
    } else if (!['get','list'].includes(action)) scheme = structuredClone(scheme);
    let activeId = data.activeId ?? id;
    let row = scheme.rows.find(r => r.canvasId === (p.canvasId ?? scheme.activeCanvasId));
    if (action === 'create' || action === 'copy') {
      if (action === 'copy' && !row) throw Error('找不到来源画布');
      if (p.canvasId && !row) throw Error('无效来源画布');
      row = make(id, p.name ?? `画布 ${scheme.rows.length + 1}`, p.state ?? (action === 'copy' || p.canvasId ? row.state : {}));
      scheme.rows.push(row);
      scheme.activeCanvasId = row.canvasId;
      activeId = id;
    } else if (action !== 'list') {
      if (!row) throw Error('找不到画布，请指定 canvasId');
      if (p.stateRevision !== undefined && row.stateRevision !== p.stateRevision) conflict([['stateRevision']], row.stateRevision);
      switch (action) {
        case 'get': break;
        case 'save': case 'rename':
          if (p.name !== undefined) row.name = make(id, p.name).name;
          if (p.state !== undefined) row.state = stateOf(p.state);
          row.stateRevision++;
          break;
        case 'activate':
          row.hidden = false;
          scheme.activeCanvasId = row.canvasId;
          activeId = id;
          break;
        case 'close':
          row.hidden = true;
          if (scheme.activeCanvasId === row.canvasId) scheme.activeCanvasId = scheme.rows.find(r => !r.hidden)?.canvasId ?? null;
          break;
        default: throw Error('无效画布操作');
      }
    }
    if (fresh || !['list','get'].includes(action)) {
      commit({ activeId, schemes: [...data.schemes.filter(s => s.id !== id), scheme] });
      if (action === 'close' && p.stop === true) for (const tx of transactions.values()) {
        if (tx.canvasId !== row.canvasId || !['active', 'idle'].includes(tx.status)) continue;
        tx.status = 'stopped';
        emit('transaction.stopped', { id, canvasId: row.canvasId, transactionId: tx.transactionId });
      }
      emit('canvas.changed', { id, action, canvasId: row?.canvasId, activeCanvasId: scheme.activeCanvasId });
    }
    const meta = { id, projectId, schemeId, revision, activeId, activeCanvasId: scheme.activeCanvasId };
    function describe({ state, ...r }) {
      return { ...r, transactions: active(r).map(t => t.transactionId) };
    }
    return action === 'list' ? { ...meta, canvases: scheme.rows.map(describe) }
      : { ...meta, ...describe(row), state: structuredClone(row.state) };
  }
  function remove(id) {
    commit({ activeId: data.activeId === id ? null : data.activeId, schemes: data.schemes.filter(s => s.id !== id) });
  }
  return { request, remove, emit, current: () => data.activeId };
}
