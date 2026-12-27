import { create } from 'zustand';
import type { CatalogEntry, Bound } from './v2-types';

export const canvasOrigin = 'pi-theme-canvas://studio';
export const canvasUrl = `${canvasOrigin}/index.html?themeCanvas=1`;
export type LiveNode = { key: number; parent?: number; id?: string; label: string; kind?: string };
export type Picked = CatalogEntry & { key: number; rect: Bound; kind?: string; fragile?: boolean; pick?: boolean; toggle?: boolean };
export const useLive = create<{
  rows: LiveNode[]; directory: CatalogEntry[]; picked: Picked | null; ready: boolean;
  scope?: { id: string; kind: string };
  pan: { x: number; y: number }; tree: { all: boolean; collapsed: string[] };
}>()(() => ({ rows: [], directory: [], picked: null, ready: false, pan: { x: 0, y: 0 }, tree: { all: false, collapsed: [] } }));
export function selectedKind(id: string, { scope, picked } = useLive.getState()) {
  if (scope?.id === id) return scope.kind || undefined;
  return picked?.id === id && id.startsWith('chat.tool') ? picked.kind : undefined;
}
let target: Window | null = null;
export function connectCanvas(frame: Window) {
  target = frame;
  return () => {
    if (target !== frame) return;
    target = null;
    useLive.setState({ ready: false, rows: [], directory: [], picked: null });
  };
}
export function canvasCommand(action: string, data?: unknown) {
  target?.postMessage({ channel: 'theme.canvas.v1', action, data }, canvasOrigin);
}
export const validCanvasMessage = (event: MessageEvent) => Boolean(target && event.source === target &&
  event.origin === canvasOrigin && event.data?.channel === 'theme.canvas.v1');

export function captureSimulation(): Promise<unknown> {
  const request = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    function finish() { clearTimeout(timer); window.removeEventListener('message', receive); }
    function receive(e: MessageEvent) {
      if (!validCanvasMessage(e) || e.data.event !== 'snapshotReply' || e.data.data?.request !== request) return;
      finish(); resolve(e.data.data.simulation);
    }
    const timer = window.setTimeout(() => { finish(); reject(Error('画布状态读取超时')); }, 2500);
    window.addEventListener('message', receive);
    canvasCommand('snapshot', request);
  });
}
