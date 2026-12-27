import { memo, useMemo } from 'react';
import { canvasCommand, useLive } from '@/lib/live-canvas';

export const LiveTree = memo(function LiveTree({ filter }: { filter: string }) {
  const rows = useLive(s => s.rows);
  const pickedKey = useLive(s => s.picked?.key);
  const tree = useLive(s => s.tree);
  const { all, collapsed } = tree;
  const visible = useMemo(() => {
    const hidden = new Set<number>();
    const depth = new Map<number, number>();
    const paths = new Map<number, string>();
    const counts = new Map<string, number>();
    const branches = new Set(rows.map(row => row.parent));
    const folded = new Set(collapsed);
    return rows.flatMap(row => {
      const level = row.parent ? (depth.get(row.parent) ?? 0) + 1 : 0;
      depth.set(row.key, level);
      const parent = paths.get(row.parent ?? 0) ?? '';
      const base = `${parent}/${row.id ?? row.label}:${row.kind ?? ''}`;
      const index = counts.get(base) ?? 0;
      counts.set(base, index + 1);
      const path = `${base}:${index}`;
      paths.set(row.key, path);
      if (row.parent && (hidden.has(row.parent) || folded.has(parent))) hidden.add(row.key);
      if (filter ? !`${row.id ?? ''} ${row.label} ${row.kind ?? ''}`.toLowerCase().includes(filter) : hidden.has(row.key)) return [];
      if (!all && !row.id && !row.kind && !filter) return [];
      return [{ ...row, level, path, branch: branches.has(row.key), folded: folded.has(path) }];
    });
  }, [rows, collapsed, filter, all]);
  return <div className="px-1 text-ui-sm">
    <label className="flex gap-2 px-2 py-1 text-faint"><input type="checkbox" checked={all} onChange={e => useLive.setState({ tree: { ...tree, all: e.target.checked } })} />显示全部 DOM</label>
    {!visible.length && <p className="p-3 text-faint">{rows.length ? '未找到匹配的节点' : '等待模拟界面就绪…'}</p>}
    {visible.map(row => <div key={row.key} style={{ paddingLeft: Math.min(80, row.level * (all ? 9 : 4)) }}
      className={`flex items-center rounded hover:bg-tile ${pickedKey === row.key ? 'bg-tile text-accent' : ''}`}>
      {row.branch && <button className="w-4 shrink-0" aria-label="折叠或展开子节点" aria-expanded={!row.folded} onClick={() => {
        useLive.setState({ tree: { all, collapsed: row.folded ? collapsed.filter(p => p !== row.path) : [...collapsed, row.path] } });
      }}>{row.folded ? '›' : '⌄'}</button>}
      <button className="h-7 min-w-0 flex-1 truncate px-1 text-left" title={row.id ?? row.label}
        onClick={() => canvasCommand('locate', { id: row.id ?? '', key: row.key })}>{row.label} {row.kind}</button>
    </div>)}
  </div>;
});
