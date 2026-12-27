import { useEffect, useState } from 'react';
import { MousePointer2 } from 'lucide-react';
import { invoke } from '@/lib/bridge';
import { canvasCommand, useLive, validCanvasMessage, type Picked } from '@/lib/live-canvas';
import { useStudio } from '@/store/studio-store';
import { useCanvasSession } from './CanvasTabs';

type Activity = { type: string; at: number; token?: string; id: string; canvasId: string; transactionId: string; agentId: string;
  action: string; component?: string; callId: string; revision?: number; conflicts?: string[][]; target?: Picked };
type Batch = { events: Activity[]; cursor: number; reset: boolean };
type Origin = { id: string; canvasId: string; agent: string };
const identity = (item: Activity) => `${item.transactionId}:${item.agentId}`;
const current = (item: Activity) => item.id === useStudio.getState().active && item.canvasId === useCanvasSession.getState().active;
const locate = (item: Activity) => { if (item.component && current(item)) canvasCommand('ai', { id: item.component }); };

// Keep only the newest visual step per actor. The tool never waits on animation.
function useActivity() {
  const [items, setItems] = useState<Activity[]>([]);
  const active = useCanvasSession(s => s.active);
  useEffect(() => {
    let closed = false, after: number | undefined, refresh = 0, retry = 0;
    const started = Date.now();
    const actors = new Map<string, Activity>();
    const expiry = new Map<string, number>();
    const publish = () => setItems([...actors.values()]);
    const drop = (key: string) => { actors.delete(key); clearTimeout(expiry.get(key)); expiry.delete(key); };
    const expire = (key: string, ms: number) => {
      clearTimeout(expiry.get(key));
      expiry.set(key, window.setTimeout(() => { drop(key); publish(); }, ms));
    };
    function sync() {
      if (refresh) return;
      refresh = window.setTimeout(() => {
        refresh = 0;
        if (!closed) void useStudio.getState().refreshV2('AI 协同');
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 60 : 230);
    }
    function process(item: Activity) {
      if (item.type === 'simulation.request') {
        if (!current(item) || !item.token || document.hidden || !useLive.getState().ready) return;
        const { id, canvasId, token } = item;
        void invoke('studio.v2', { action: 'simulation.claim', id, canvasId, token }).then(command => {
          if (closed || document.hidden || !useLive.getState().ready || !current(item) || typeof command !== 'string' || Date.now() - item.at > 2500) return;
          const done = (event: MessageEvent) => {
            if (!validCanvasMessage(event) || event.data.event !== 'changed' || event.data.data !== command) return;
            cleanup();
            if (!closed && current(item)) void invoke('studio.v2', { action: 'simulation.done', id, canvasId, token, command }).catch(() => {});
          };
          const cleanup = () => { clearTimeout(timer); window.removeEventListener('message', done); };
          const timer = window.setTimeout(cleanup, 3000);
          window.addEventListener('message', done);
          canvasCommand(command);
        }).catch(error => useStudio.getState().setStatus(String(error), true));
        return;
      }
      // Keep transaction and error events in order, but only locate the last
      // target of each actor in the batch before the next paint.
      const key = identity(item);
      if (item.type === 'design.changed' && item.callId && item.id === useStudio.getState().active) sync();
      if (item.type.startsWith('transaction.')) {
        const running = item.type === 'transaction.active';
        useCanvasSession.setState(s => ({ rows: s.rows.map(r => r.canvasId !== item.canvasId ? r : { ...r,
          transactions: [...r.transactions.filter(id => id !== item.transactionId), ...(running ? [item.transactionId] : [])] }) }));
        if (['transaction.stopped', 'transaction.undone', 'transaction.rolledBack'].includes(item.type)) {
          for (const [id, actor] of actors) if (actor.transactionId === item.transactionId) drop(id);
        }
      }
      if (!item.agentId || !item.canvasId || item.at < started) return;
      if (item.type === 'tool.start') {
        if (!actors.has(key) && actors.size === 12) drop(actors.keys().next().value!);
        actors.set(key, item); expire(key, 60000);
      } else if (item.type === 'tool.end' && actors.get(key)?.callId === item.callId) {
        expire(key, 1800);
        if (item.conflicts?.length) useStudio.getState().setStatus(`AI 修改冲突：${item.conflicts.map(p => p.join('.')).join('、')}`, true);
      }
    }
    async function listen() {
      try {
        const batch = await invoke('studio.v2', { action: 'canvas.events', after, wait: after !== undefined }) as Batch;
        if (closed) return;
        if (!Array.isArray(batch?.events)) throw Error('宿主未返回画布事件');
        if (batch.reset) { for (const key of actors.keys()) drop(key); sync(); }
        after = batch.cursor;
        for (const item of batch.events) if (item.at >= started) process(item);
        const targets = new Set<string>();
        for (const item of batch.events) {
          if (item.type !== 'tool.start' || actors.get(identity(item)) !== item || !item.component || !current(item)) continue;
          if (!targets.has(item.component)) locate(item);
          targets.add(item.component);
        }
        if (batch.reset || batch.events.length) publish();
        retry = window.setTimeout(listen, batch.events.length ? 16 : 120);
      } catch (error) {
        if (closed) return;
        useStudio.getState().setStatus(`协同事件连接失败：${String(error)}`, true);
        retry = window.setTimeout(listen, 3000);
      }
    }
    function receive(e: MessageEvent) {
      if (!validCanvasMessage(e) || e.data.event !== 'aiTarget') return;
      const target = e.data.data as Picked;
      for (const actor of actors.values()) if (current(actor) && actor.component === target.id) actor.target = target;
      publish();
    }
    window.addEventListener('message', receive);
    void listen();
    return () => {
      closed = true; clearTimeout(refresh); clearTimeout(retry);
      window.removeEventListener('message', receive);
      for (const key of actors.keys()) drop(key);
    };
  }, []);
  useEffect(() => {
    const onChange = (e: MessageEvent) => { if (validCanvasMessage(e) && e.data.event === 'changed') items.forEach(locate); };
    window.addEventListener('message', onChange);
    return () => window.removeEventListener('message', onChange);
  }, [items, active]);
  return items;
}

async function visit({ id, canvasId }: Pick<Origin, 'id' | 'canvasId'>) {
  if (useStudio.getState().active !== id) {
    await useStudio.getState().selectTheme(id);
    if (useStudio.getState().active !== id) return;
    if (!useCanvasSession.getState().active || useCanvasSession.getState().rows[0]?.id !== id) {
      await new Promise<void>(resolve => {
        const done = () => { off(); clearTimeout(timer); resolve(); };
        const off = useCanvasSession.subscribe(s => { if (s.rows[0]?.id === id) done(); });
        const timer = window.setTimeout(done, 3000);
      });
    }
  }
  const s = useCanvasSession.getState();
  if (s.active !== canvasId && s.rows.some(r => r.canvasId === canvasId)) await s.switchTo?.(canvasId);
}

export function LiveCollaboration({ factor, width, height, move }: {
  factor: number; width: number; height: number; move: (offset: { x: number; y: number }) => void;
}) {
  const items = useActivity();
  const [origin, setOrigin] = useState<Origin>();
  const { active, rows } = useCanvasSession();
  const pan = useLive(s => s.pan);
  const sceneWidth = useStudio(s => s.sceneWidth), sceneHeight = useStudio(s => s.sceneHeight);
  const followed = items.find(item => identity(item) === origin?.agent);
  const center = followed && current(followed) ? followed.target?.rect : null;
  const x = center ? (sceneWidth / 2 - center.x - center.width / 2) * factor - pan.x : 0;
  const y = center ? (sceneHeight / 2 - center.y - center.height / 2) * factor - pan.y : 0;
  useEffect(() => { move({ x, y }); }, [move, x, y]);
  useEffect(() => {
    if (!origin) return;
    const exit = () => { setOrigin(undefined); void visit(origin); };
    if (!followed) { exit(); return; }
    const input = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('[data-collaborator]') &&
          (e.type === 'pointerdown' || (e instanceof KeyboardEvent && ['Enter', ' '].includes(e.key)))) return;
      if (e instanceof KeyboardEvent && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); }
      exit();
    };
    const message = (e: MessageEvent) => { if (validCanvasMessage(e) && e.data.event === 'interrupt') exit(); };
    canvasCommand('follow', true);
    window.addEventListener('pointerdown', input, true); window.addEventListener('keydown', input, true);
    window.addEventListener('message', message);
    return () => {
      canvasCommand('follow', false);
      window.removeEventListener('pointerdown', input, true); window.removeEventListener('keydown', input, true);
      window.removeEventListener('message', message);
    };
  }, [origin, Boolean(followed)]);
  return <>{items.map((item, index) => {
    const key = identity(item), here = current(item), rect = here ? item.target?.rect : undefined;
    const left = width / 2 + pan.x + x + ((rect?.x ?? 0) - sceneWidth / 2) * factor;
    const top = height / 2 + pan.y + y + ((rect?.y ?? 0) - sceneHeight / 2) * factor;
    const color = ['#8864ed', '#078577', '#bb5215'][index % 3];
    const name = rows.find(r => r.canvasId === item.canvasId)?.name ?? item.id;
    return <div key={key} data-collaborator="" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {rect && <div className="absolute rounded" style={{ left, top, width: rect.width * factor, height: rect.height * factor, outline: `2px solid ${color}` }} />}
      <button className="pointer-events-auto absolute flex items-center gap-1 rounded-md px-1.5 py-1 text-ui-xs text-white shadow motion-safe:transition-all" style={{ background: color,
        left: rect ? Math.max(4, Math.min(width - 140, left + 8)) : 6,
        top: rect ? Math.max(4, Math.min(height - 36, top + 8 + index * 28)) : 6 + index * 30 }}
        title="点击跟随 · Esc 退出" onClick={() => {
          if (origin?.agent === key) { setOrigin(undefined); void visit(origin); return; }
          setOrigin({ id: origin?.id ?? useStudio.getState().active, canvasId: origin?.canvasId ?? active, agent: key });
          void visit(item).then(() => locate(item));
        }}><MousePointer2 size={15} fill="white" />AI {index + 1} · {origin?.agent === key ? '退出跟随' : here ? item.action : name}</button>
    </div>;
  })}{origin && !followed && <button data-collaborator="" className="absolute left-2 top-2 z-10 rounded bg-tile p-2 text-ui-xs" onClick={() => { setOrigin(undefined); void visit(origin); }}>跟随中 · 退出 Esc</button>}</>;
}
