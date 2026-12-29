import { asImages, asOrphans, asThemes, invoke } from '@/lib/bridge';
import { errorMessage, isUnsupportedError, v2Read } from '@/lib/v2-bridge';
import { canvasUrl } from '@/lib/live-canvas';
import type { ThemeV2, V2Snapshot } from '@/lib/v2-types';
import type { ImageEntry, OrphanImage, Theme } from '@/lib/types';

const issues = {
  library: { title: '读取主题库失败', retry: '重新读取主题库', hint: '请检查插件连接后重试。' },
  runtime: { title: '宿主主题服务不可用', retry: '重新检测主题服务', hint: '请检查主题权限；若宿主缺少主题接口，请升级 PI-Desktop 后重新打开工坊。' },
  empty: { title: '主题库为空', retry: '重新读取主题库', hint: '没有可打开的方案。请在主题库有内容后重新读取。' },
  channel: { title: '插件草稿通道不可用', retry: '重新检测通道', hint: '请检查主题工坊插件是否正常加载并提供 studio.v2 通道。' },
  read: { title: '读取主题草稿失败', retry: '重试读取草稿', hint: '可重试当前方案或打开其他方案。' },
};
export function startupIssue(kind: keyof typeof issues, error?: unknown) {
  if (kind === 'read' && isUnsupportedError(error)) kind = 'channel';
  return { kind, ...issues[kind], detail: error ? errorMessage(error) : '' };
}

export async function previewError() {
  try {
    const result = await invoke('studio.v2', { action: 'capabilities' }) as { liveCanvas?: { version: number; url: string } };
    const cap = result?.liveCanvas;
    return cap?.version === 1 && cap.url === canvasUrl ? '' : '当前宿主不支持实时画布，请升级 PadDesk 后重新检测。';
  } catch (error) {
    return `无法连接实时画布，请检查预览服务后重试。${errorMessage(error)}`;
  }
}

type Library = { themes: Theme[]; images: ImageEntry[]; orphans: OrphanImage[] };
type Source = {
  active: string; draft: ThemeV2 | null; syncing: string; remoteUpdate: V2Snapshot | null;
  conflict: unknown; flushPatch: () => Promise<void>; themes: Theme[];
  setStatus: (message: string, error: boolean) => void;
};

// Reserve the switch before any async work, including file dialogs and forks.
// Never publish the target id until its draft is ready to commit with it.
export function projectNavigation(get: () => Source, commit: (snapshot: V2Snapshot, library?: Partial<Library>) => void,
  hasPending: () => boolean) {
  let generation = 0;
  let preferences = Promise.resolve();
  const ready = () => !get().conflict && !get().remoteUpdate && get().syncing === 'idle' && !hasPending();
  async function begin() {
    const token = ++generation;
    const source = get().active;
    // A failed explicit save can have a fully patched draft. A no-op patch
    // must not be treated as a successful retry of that save.
    const failedSave = get().syncing === 'error' && !hasPending();
    if (!get().remoteUpdate && !failedSave) await get().flushPatch();
    if (token !== generation || get().active !== source) return;
    const draft = get().draft;
    function valid(allowRefresh = false) {
      if (token !== generation || get().active !== source) return false;
      if ((allowRefresh || get().draft === draft) && ready()) return true;
      get().setStatus('未切换方案，本地草稿已保留。请先同步草稿并处理外部更新或冲突。', true);
      return false;
    }
    if (!valid()) return;
    async function open(id: string, refresh = false, remember = true) {
      // An AI update already synchronized to the source replaces its draft
      // object, but must not veto a plain switch. Local edits, undo and redo
      // cancel the generation. Source-dependent operations keep the identity check.
      const canOpen = () => valid(!refresh && id !== source);
      if (!canOpen()) return false;
      let library: Partial<Library> | undefined;
      try {
        const snapshot = await v2Read(id);
        if (!canOpen()) return false;
        if (refresh) {
          try {
            const result = await invoke('studio.library');
            library = { themes: asThemes(result.themes), images: asImages(result.images), orphans: asOrphans(result.orphans) };
          } catch {
            library = { themes: get().themes };
          }
          if (!library.themes?.some(theme => theme.id === id)) library.themes = [...(library.themes ?? []), snapshot.draft];
        }
        if (!canOpen()) return false;
        commit(snapshot, library);
        if (remember) {
          preferences = preferences.then(async () => {
            if (get().active === id) await invoke('studio.state.put', { state: { active: id } });
          }).catch(error => {
            if (get().active === id) get().setStatus(`未记住上次编辑的方案：${errorMessage(error)}`, true);
          });
        }
        return true;
      } catch (error) {
        if (!canOpen()) return false;
        throw error;
      }
    }
    return { valid, open };
  }
  return { begin, cancel: () => { generation++; } };
}
