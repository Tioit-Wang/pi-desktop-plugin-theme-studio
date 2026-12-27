import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { invoke } from '@/lib/bridge';
import { canvasCommand, captureSimulation, useLive, validCanvasMessage } from '@/lib/live-canvas';
import { useStudio } from '@/store/studio-store';
import type { RightTab } from '@/lib/v2-types';

type Row = { id: string; name: string; canvasId: string; hidden: boolean; transactions: string[]; stateRevision: number };
type State = { simulation?: unknown; selection?: string[]; states?: string[]; inspector?: RightTab; code?: string;
  pan?: { x: number; y: number }; tree?: { all: boolean; collapsed: string[] };
  cursor?: ReturnType<typeof useStudio.getState>['editorSelection'];
  viewport?: { width: number; height: number }; zoom?: number | 'fit'; mode?: 'design' | 'interact' };
type Canvas = Row & { state: State };
type Listing = { canvases: Row[]; activeCanvasId: string | null };
export const useCanvasSession = create<{ active: string; rows: Row[]; switchTo?: (id: string) => Promise<void> }>(() => ({ active: '', rows: [] }));
const call = <T,>(id: string, action: string, args: Record<string, unknown> = {}) =>
  invoke('studio.v2', { action: `canvas.${action}`, id, ...args }) as Promise<T>;
const fail = (error: unknown) => useStudio.getState().setStatus(`画布：${String(error)}`, true);

function environment(simulation: unknown): State {
  const s = useStudio.getState();
  return { simulation, selection: s.selection, states: s.selectedStates, inspector: s.rightTab,
    pan: useLive.getState().pan, tree: useLive.getState().tree, cursor: s.editorSelection,
    viewport: { width: s.sceneWidth, height: s.sceneHeight }, zoom: s.zoom, mode: s.mode, code: s.activeFile };
}
function restore(state: State) {
  useStudio.setState({ comparison: null });
  const s = useStudio.getState();
  canvasCommand(state.simulation ? 'restore' : 'reset', state.simulation);
  s.clearSelection();
  useLive.setState({ picked: null, pan: state.pan ?? { x: 0, y: 0 }, tree: state.tree ?? { all: false, collapsed: [] } });
  s.setEditorSelection(state.cursor ?? null);
  if (state.viewport) s.setSceneSize(state.viewport.width, state.viewport.height);
  s.setZoom(state.zoom ?? 'fit');
  s.setMode(state.mode ?? 'design');
  if (state.code && Object.hasOwn(s.draft?.files ?? {}, state.code)) s.setActiveFile(state.code);
  if (state.selection?.length) s.selectComponents(state.selection);
  if (state.states) s.setSelectedStates(state.states);
  if (state.inspector) useStudio.setState({ rightTab: state.inspector });
}

// Only the visible simulation owns a renderer. Inactive canvases are snapshots,
// never a second set of projects, model sessions or version histories.
export function CanvasTabs() {
  const id = useStudio(s => s.active);
  const ready = useLive(s => s.ready);
  const { rows, active } = useCanvasSession();
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<'rename' | 'fixtures' | null>(null);
  const [text, setText] = useState('');
  const perform = useRef<(action: string, args?: Record<string, unknown>) => Promise<void>>(async () => {});
  useEffect(() => {
    if (!ready || !id) return;
    let disposed = false, switching = false;
    let current: Canvas | undefined;
    let timer = 0;
    let tail = Promise.resolve();
    let simulation: unknown;
    const save = (row: Canvas, state: State) => {
      const job = tail.then(async () => {
        const result = await call<Canvas>(id, 'save', { canvasId: row.canvasId, stateRevision: row.stateRevision, state });
        row.stateRevision = result.stateRevision;
        row.state = result.state;
      });
      tail = job.catch(fail);
      return job;
    };
    const run = async (action: string, args: Record<string, unknown> = {}) => {
      if (disposed || switching) return;
      switching = true; setBusy(true); clearTimeout(timer); pending = undefined;
      try {
        if (current) {
          const snapshot = await captureSimulation();
          if (disposed) return;
          await save(current, environment(snapshot));
        }
        if (disposed) return;
        if (action !== 'init') await call(id, action, action === 'create' ? {} : { canvasId: current?.canvasId, ...args });
        const list = await call<Listing>(id, 'list');
        if (disposed) return;
        const row = list.activeCanvasId ? await call<Canvas>(id, 'activate', { canvasId: list.activeCanvasId }) : await call<Canvas>(id, 'create');
        if (disposed) return;
        const changed = current?.canvasId !== row.canvasId;
        current = row;
        simulation = row.state.simulation;
        useCanvasSession.setState({ rows: list.activeCanvasId ? list.canvases : [...list.canvases, row], active: row.canvasId,
          switchTo: canvasId => run('activate', { canvasId }) });
        if (changed) restore(row.state);
        canvasCommand('snapshot', 'initial');
      } catch (error) { if (!disposed) fail(error); }
      finally { switching = false; if (!disposed) setBusy(false); }
    };
    perform.current = run;
    function schedule() {
      if (!current || switching || disposed || !simulation || useStudio.getState().active !== id) return;
      clearTimeout(timer);
      const row = current;
      const state = environment(simulation);
      pending = () => { pending = undefined; void save(row, state).catch(() => {}); };
      timer = window.setTimeout(pending, 350);
    }
    function receive(e: MessageEvent) {
      if (!validCanvasMessage(e) || switching) return;
      if (e.data.event === 'snapshot') simulation = e.data.data;
      else if (e.data.event === 'snapshotReply' && e.data.data.request === 'initial') simulation = e.data.data.simulation;
      else return;
      schedule();
    }
    let pending: (() => void) | undefined;
    const offLive = useLive.subscribe((next, prev) => {
      if (next.pan !== prev.pan || next.tree !== prev.tree) schedule();
    });
    const off = useStudio.subscribe((next, prev) => {
      if (next.editorSelection !== prev.editorSelection) schedule();
      if (next.selection !== prev.selection || next.selectedStates !== prev.selectedStates || next.zoom !== prev.zoom ||
          next.sceneWidth !== prev.sceneWidth || next.sceneHeight !== prev.sceneHeight || next.mode !== prev.mode ||
          next.activeFile !== prev.activeFile || next.rightTab !== prev.rightTab) schedule();
    });
    window.addEventListener('message', receive);
    void run('init');
    return () => {
      disposed = true; clearTimeout(timer); off(); window.removeEventListener('message', receive);
      offLive(); pending?.();
      useCanvasSession.setState({ active: '', rows: [], switchTo: undefined });
    };
  }, [id, ready]);
  if (!ready) return null;
  const row = rows.find(r => r.canvasId === active);
  return <div className="live-bar flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-b border-line px-2 text-ui-xs">
    {rows.filter(r => !r.hidden).map(r => <button key={r.canvasId} disabled={busy} aria-pressed={active === r.canvasId}
      onClick={() => void perform.current('activate', { canvasId: r.canvasId })}>{r.name}{r.transactions.length ? ' · AI' : ''}</button>)}
    <button disabled={busy} title="新建画布" onClick={() => void perform.current('create')}>＋</button>
    <select value="" aria-label="画布管理" disabled={busy || !row} onChange={async e => {
      const action = e.target.value;
      if (action === 'rename') { setText(row?.name ?? ''); setEditor('rename'); }
      else if (action === 'fixtures') {
        try { const snapshot = await captureSimulation() as { fixtures: unknown }; setText(JSON.stringify(snapshot.fixtures, null, 2)); setEditor('fixtures'); }
        catch (error) { fail(error); }
      } else if (action.startsWith('open:')) await perform.current('activate', { canvasId: action.slice(5) });
      else if (action === 'stop') await perform.current('close', { stop: true });
      else await perform.current(action);
    }}><option value="" disabled>画布管理</option><option value="copy">复制画布</option><option value="rename">重命名</option>
      <option value="fixtures">编辑模拟数据</option><option value="close">隐藏并继续</option><option value="stop">停止并关闭</option>
      {rows.filter(r => r.hidden).map(r => <option key={r.canvasId} value={`open:${r.canvasId}`}>重新打开 · {r.name}</option>)}
    </select>
    {editor && <div className="live-prompt" role="dialog" style={{ zIndex: 5, flexDirection: 'column', alignItems: 'stretch' }}>
      <b>{editor === 'rename' ? '画布名称' : '模拟项目、会话与工具 · JSON'}</b>
      {editor === 'rename' ? <input style={{ width: 220 }} maxLength={80} value={text} onChange={e => setText(e.target.value)} /> :
        <textarea style={{ width: 'min(480px,60vw)', height: '45vh', fontFamily: 'monospace' }} value={text} onChange={e => setText(e.target.value)} />}
      <div><button onClick={() => setEditor(null)}>取消</button><button onClick={() => {
        try {
          if (editor === 'rename') { if (!text.trim()) return; void perform.current('rename', { name: text }); }
          else { const data = JSON.parse(text); if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('需要 JSON 对象'); canvasCommand('fixtures', data); }
          setEditor(null);
        } catch (error) { fail(error); }
      }}>确定</button></div>
    </div>}
  </div>;
}
