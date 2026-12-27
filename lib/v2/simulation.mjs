import { randomUUID } from 'node:crypto';

export const commands = ['home', 'chat', 'settings', 'workspace', 'menu', 'dialog', 'notification'];

// Events notify the renderer; only a live, matching canvas can claim a command.
export function createSimulation(canvases) {
  const pending = new Map();
  function run(tx, command, signal) {
    if (!commands.includes(command) || !tx?.canvasId || tx.status !== 'active') throw Error('需要绑定的活动画布和有效模拟操作');
    if (pending.size >= 8 || [...pending.values()].some(item => item.tx.canvasId === tx.canvasId)) throw Error('模拟画布忙，请稍后重试');
    const token = randomUUID();
    return new Promise(resolve => {
      const finish = result => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        pending.delete(token);
        resolve(result);
      };
      const abort = () => finish({ ok: false, code: 'TOOL_ABORTED' });
      const timer = setTimeout(() => finish({ ok: false, code: 'CANVAS_UNAVAILABLE', error: '未收到目标画布回执，请使用无界面预览或验证' }), 3000);
      pending.set(token, { tx, command, finish, abort });
      signal?.addEventListener('abort', abort, { once: true });
      canvases.emit('simulation.request', { token, id: tx.id, canvasId: tx.canvasId });
    });
  }
  function reply(p) {
    const item = pending.get(p.token);
    if (!item || item.tx.status !== 'active' || item.tx.id !== p.id || item.tx.canvasId !== p.canvasId) return null;
    if (p.action === 'simulation.claim' && !item.claimed) {
      item.claimed = true;
      return item.command;
    }
    if (p.action === 'simulation.done' && item.claimed && item.command === p.command) {
      item.finish({ ok: true, id: p.id, canvasId: p.canvasId, command: p.command });
    }
    return null;
  }
  return { run, reply, dispose() { for (const item of pending.values()) item.abort(); } };
}
