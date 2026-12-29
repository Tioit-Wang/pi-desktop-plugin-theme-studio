import { LiveCollaboration } from './LiveCollaboration';
import { CanvasTabs, useCanvasSession } from './CanvasTabs';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { invoke } from '@/lib/bridge';
import { canvasCommand, canvasUrl, connectCanvas, useLive, validCanvasMessage, type Picked } from '@/lib/live-canvas';
import { normalizeInspect } from '@/lib/v2-bridge';
import { SIZE_PRESETS } from '@/lib/v2-types';
import { compileTheme } from '@/lib/v2-utils';
import { canvasStyleQueue } from './canvas-style';
import type { ThemeV2 } from '@/lib/v2-types';
import { useStudio } from '@/store/studio-store';
import './live-canvas.css';

const commands = { chat: '开发会话', home: '首页', settings: '设置', workspace: '工作面板', dialog: '对话框', menu: '菜单', notification: '通知', reset: '重置模拟数据' };
const clamp = (n: number) => Math.max(.1, Math.min(4, n));
const zero = { x: 0, y: 0 };

export function CanvasStage() {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const ready = useLive(s => s.ready);
  const picked = useLive(s => s.picked);
  const comparison = useStudio(s => s.comparison);
  const draft = useStudio(s => s.comparison?.theme ?? s.draft);
  const mode = useStudio(s => s.mode);
  const zoom = useStudio(s => s.zoom);
  const width = useStudio(s => s.sceneWidth);
  const height = useStudio(s => s.sceneHeight);
  const primary = useStudio(s => s.primary);
  const { setZoom, setSceneSize } = useStudio.getState();
  const [available, setAvailable] = useState({ width: 800, height: 600 });
  const [insets, setInsets] = useState({ marginLeft: 0, marginRight: 0 });
  const pan = useLive(s => s.pan);
  const [observation, setObservation] = useState(zero);
  function setPan(next: typeof zero | ((prev: typeof zero) => typeof zero)) {
    useLive.setState(s => ({ pan: typeof next === 'function' ? next(s.pan) : next }));
  }
  const [enabled, setEnabled] = useState(false);
  const [failure, setFailure] = useState('');
  const [hover, setHover] = useState<Picked | null>(null);
  const [missing, setMissing] = useState<{id: string; scene: string} | null>(null);
  const reveal = useRef('');
  const canvasId = useCanvasSession(s => s.active);
  const styles = useRef<ReturnType<typeof canvasStyleQueue<ThemeV2, unknown>> | null>(null);
  useLayoutEffect(() => () => {
    styles.current?.close();
    styles.current = null;
  }, [ready, canvasId, draft?.id, comparison?.id]);
  const factor = zoom === 'fit' ? Math.min(Math.max(1, available.width - 40) / width, Math.max(1, available.height - 48) / height) : zoom;
  const scale = useRef(factor);
  scale.current = factor;
  function fit() { setZoom('fit'); setPan(zero); }
  function zoomAt(delta: number, x: number, y: number) {
    const next = clamp(scale.current * (delta < 0 ? 1.15 : 1 / 1.15));
    const diff = scale.current - next;
    const s = useStudio.getState();
    setPan(p => ({ x: p.x + (x - s.sceneWidth / 2) * diff, y: p.y + (y - s.sceneHeight / 2) * diff }));
    setZoom(next);
  }
  useLayoutEffect(() => {
    const grid = stage.current!;
    const workspace = grid.closest('.v2-workspace');
    const sides = workspace?.querySelectorAll<HTMLElement>(':scope > aside');
    const measure = () => {
      // Reserve actual floating widths (including CSS caps), not stored
      // preferences. Modal drawers obscure the whole editor until closed.
      const modal = workspace?.closest('[data-v2-layout="compact"]');
      const overlay = (side?: HTMLElement) => !modal && side && getComputedStyle(side).position === 'absolute'
        ? side.getBoundingClientRect().width : 0;
      const marginLeft = overlay(sides?.[0]), marginRight = overlay(sides?.[1]);
      setInsets(prev => prev.marginLeft === marginLeft && prev.marginRight === marginRight ? prev : { marginLeft, marginRight });
      setAvailable({ width: grid.clientWidth, height: grid.clientHeight });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    if (workspace) observer.observe(workspace);
    sides?.forEach(side => observer.observe(side));
    measure();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || !(event.ctrlKey || event.metaKey) || event.key !== '0' ||
          event.altKey || event.shiftKey || stage.current?.closest('[inert]') ||
          (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable=true], .cm-editor, [role=dialog]'))) return;
      event.preventDefault();
      fit();
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, []);
  useEffect(() => {
    let disposed = false;
    void invoke('studio.v2', { action: 'capabilities' }).then(result => {
      if (disposed) return;
      const cap = (result as { liveCanvas?: { version: number; url: string } })?.liveCanvas;
      if (cap?.version === 1 && cap.url === canvasUrl) setEnabled(true);
      else setFailure('当前宿主不支持实时画布，请升级 PadDesk 后重新打开工坊。');
    }).catch(error => { if (!disposed) setFailure(`无法连接实时画布，请检查宿主版本。${String(error)}`); });
    return () => { disposed = true; };
  }, []);
  useLayoutEffect(() => {
    if (!enabled || !frame.current?.contentWindow) return;
    const disconnect = connectCanvas(frame.current.contentWindow);
    const timeout = window.setTimeout(() => setFailure('模拟应用启动超时，请检查宿主构建并重新打开工坊。'), 15000);
    const receive = (event: MessageEvent) => {
      if (!validCanvasMessage(event)) return;
      const { event: name, data } = event.data;
      const s = useStudio.getState();
      switch (name) {
        case 'ready':
          clearTimeout(timeout); setFailure(''); useLive.setState({ ready: true });
          useStudio.setState({ preview: { status: 'ready', image: '', bounds: [], at: Date.now(), error: '' } });
          break;
        case 'catalog': useLive.setState({ directory: data }); break;
        case 'tree': useLive.setState({ rows: data }); break;
        case 'hover': setHover(data); break;
        case 'targetDetached':
          useLive.setState({ picked: null });
          if (s.primary) canvasCommand('restoreSelection', s.primary);
          break;
        case 'selection':
          useLive.setState({ picked: data, ...(!data || data.pick ? { scope: undefined } : {}) });
          if (!data) { if (s.primary) s.clearSelection(); break; }
          if (data.pick) {
            if (!s.catalog.some(row => row.id === data.id)) useStudio.setState({ catalog: [...s.catalog, { ...data, states: ['hover', 'active', 'focus'] }] });
            s.selectComponent(data.id, { toggle: data.toggle });
          }
          break;
        case 'inspect': useStudio.setState({ inspect: { status: 'ready', data: normalizeInspect(data), error: '' } }); break;
        case 'missing':
          if (!data.ai) {
            if (reveal.current || !data.scene) s.setStatus('当前模拟数据中没有该节点，请调整模拟数据。', true);
            else setMissing(data);
            reveal.current = '';
          }
          break;
        case 'changed':
          if (reveal.current) canvasCommand('locate', { id: reveal.current });
          else if (data === 'restore' || data === 'reset') {
            canvasCommand('restoreSelection', s.primary ?? '');
            canvasCommand('states', s.selectedStates);
          }
          break;
        case 'zoom': zoomAt(data.delta, data.x, data.y); break;
        case 'scale': if (data === '0') fit(); else { setZoom(1); setPan(zero); } break;
        case 'pan': setPan(p => ({ x: p.x + data.x, y: p.y + data.y })); break;
        case 'error': s.setStatus(String(data), true); break;
      }
      if (data?.pick) reveal.current = '';
    };
    window.addEventListener('message', receive);
    return () => { clearTimeout(timeout); window.removeEventListener('message', receive); disconnect(); };
  }, [enabled]);
  useEffect(() => { if (ready) canvasCommand('mode', mode); }, [ready, mode]);
  useEffect(() => { if (ready && !primary) canvasCommand('clear'); }, [primary, ready]);
  useEffect(() => {
    if (!ready || !draft) return;
    // Asset URLs must always be validated by the host. Keep showing validated
    // progress even when that round trip takes longer than one input frame.
    const { css } = compileTheme(draft, { resolveImage: image => image.image ?? '' });
    if (!/url\s*\(/i.test(css)) {
      styles.current?.close();
      styles.current = null;
      canvasCommand('style', { css, base: draft.base });
      return;
    }
    styles.current ??= canvasStyleQueue<ThemeV2, unknown>(
      theme => invoke('studio.v2', { action: 'canvasStyle', id: theme.id, theme }),
      (result, theme) => canvasCommand('style', { ...result as object, base: theme.base }),
      error => useStudio.getState().setStatus(String(error), true),
    );
    styles.current.push(draft);
  }, [ready, draft, canvasId, comparison?.id]);
  const preset = SIZE_PRESETS.find(p => p.width === width && p.height === height);
  return <section style={insets} className="live-stage relative flex min-h-0 min-w-0 flex-1 flex-col">
    <CanvasTabs />
    <div className="live-bar flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-line px-2 text-ui-sm">
      <button className="live-fit" aria-label="适配可见画布" aria-keyshortcuts="Control+0 Meta+0" title="适配 Ctrl+0" onClick={fit}><Maximize2 size={14} /><span>适配</span></button>
      {comparison && <button className="shrink-0" aria-label="返回草稿" onClick={() => useStudio.setState({ comparison: null })}>
        {comparison.name} · 返回草稿
      </button>}
      <select aria-label="虚拟视口" value={preset?.id ?? ''} onChange={e => {
        const p = SIZE_PRESETS.find(p => p.id === e.target.value); if (p) { setSceneSize(p.width, p.height); fit(); }
      }}><option value="">自定义</option>{SIZE_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
      {[width, height].map((n, index) => <input type="number" key={`${index}:${n}`} defaultValue={n} aria-label={index ? '视口高' : '视口宽'}
        onBlur={e => { const value = +e.target.value; if (value > 0) setSceneSize(index ? width : value, index ? value : height); else e.target.value = String(n); }}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />)}
      <select aria-label="模拟应用操作" value="" onChange={e => canvasCommand(e.target.value)}><option value="" disabled>模拟数据</option>
        {Object.entries(commands).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      <span className="flex-1" />
      <button aria-label="缩小" onClick={() => setZoom(clamp(factor / 1.15))}><Minus size={14} /></button>
      <button title="原始尺寸 Ctrl+1" onClick={() => { setPan(zero); setZoom(1); }}>{Math.round(factor * 100)}%</button>
      <button aria-label="放大" onClick={() => setZoom(clamp(factor * 1.15))}><Plus size={14} /></button>
    </div>
    <div ref={stage} className="v2-dot-grid relative min-h-0 flex-1 overflow-hidden" onDoubleClick={fit}
      onClick={e => { if (e.target === e.currentTarget) canvasCommand('clear'); }}>
      {ready && <LiveCollaboration factor={factor} width={available.width} height={available.height} move={setObservation} />}
      {enabled && <div className="live-viewport" style={{ left: (available.width - width * factor) / 2 + pan.x + observation.x, top: (available.height - height * factor) / 2 + pan.y + observation.y, width: width * factor, height: height * factor }}>
        <iframe ref={frame} title="PadDesk 模拟应用" sandbox="allow-scripts allow-same-origin" src={canvasUrl} width={width} height={height}
          style={{ transform: `scale(${factor})`, width, height, maxWidth: 'none', transformOrigin: 'top left' }} onMouseLeave={() => setHover(null)} />
        {mode === 'design' && [picked, hover].map((p, i) => p && <div key={i} className={`live-target ${i ? 'hover' : ''}`}
          style={{ left: p.rect.x * factor, top: p.rect.y * factor, width: p.rect.width * factor, height: p.rect.height * factor }} />)}
        <div className="live-resize" title="拖动调整视口" onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const x = e.clientX, y = e.clientY;
          e.currentTarget.onpointermove = move => setSceneSize(width + 2 * (move.clientX - x) / factor, height + 2 * (move.clientY - y) / factor);
          e.currentTarget.onlostpointercapture = function () { (this as HTMLElement).onpointermove = null; };
        }} />
      </div>}
      {!ready && <p className="absolute inset-0 grid place-items-center p-6 text-center text-ui-sm text-faint">{failure || '正在载入 PadDesk 模拟应用…'}</p>}
      {missing && <div className="live-prompt" role="dialog">当前页面没有该组件。切换模拟页面以定位？
        <button onClick={() => setMissing(null)}>留在这里</button><button onClick={() => {
          reveal.current = missing.id; canvasCommand(missing.scene in commands ? missing.scene : 'chat'); setMissing(null);
        }}>切换</button></div>}
    </div>
    <div className="truncate border-t border-line px-3 py-1.5 text-ui-2xs text-faint">{picked ? `${picked.kind ?? ''} ${picked.selector}${picked.fragile ? ' · DOM 选择器可能随宿主更新变化' : ''}` : 'Shift 临时切换模式 · Ctrl + 滚轮缩放 · 空格拖动画布'}</div>
  </section>;
}
