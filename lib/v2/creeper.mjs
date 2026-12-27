import { controls } from './creeper-controls.mjs';

// The stencil, signal lamps, fuse emblem and stepped ravine are static,
// original pixel artwork. Nothing here animates or loads outside the CSS.
function plate(w, h, paths, stretch = false) {
  const ink = paths.map(([fill, d]) => `<path fill="#${fill}" d="${d}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"${stretch ? ' preserveAspectRatio="none"' : ''} shape-rendering="crispEdges">${ink}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// A static pixel emblem: a moss-covered blast block with a lit fuse and spark.
function mosaic(palette, rows) {
  const rects = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end += 1;
      const fill = palette[row[x]];
      if (fill) rects.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${fill}"/>`);
      x = end;
    }
  });
  const w = Math.max(...rows.map(r => r.length));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${rows.length}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Two print runs of the same eight-cell camouflage stencil: a dim field
// projection and a bright enamel identification plate for the chat surface.
function stencil(palette) {
  return plate(24, 24, [
    [palette[0], 'M4 4h16v16H4z'],
    [palette[1], 'M4 4h4v2H4zM10 4h2v4h-2zM16 4h4v4h-2V6h-2zM4 8h4v6H4zM12 8h4v2h-4zM18 10h2v6h-2zM6 16h4v4H6zM14 16h4v2h-4z'],
    [palette[2], 'M6 6h4v2H6zM14 4h2v2h-2zM12 6h2v2h-2zM4 12h2v4H4zM8 12h4v2H8zM16 12h2v2h-2zM4 18h2v2H4zM10 16h2v4h-2zM16 18h4v2h-4z'],
    ['04100b', 'M6 8h4v4H6zM14 8h4v4h-4zM10 12h4v2h2v5h-2v-2h-4v2H8v-5h2z'],
    [palette[3], 'M2 2h5v1H3v4H2zM17 2h5v5h-1V3h-4zM2 17h1v4h4v1H2zM21 17h1v5h-5v-1h4zM0 11h3v1H0zM21 11h3v1h-3z'],
  ]);
}
const warning = plate(16, 16, [
  ['ffca54', 'M7 1h2v2h1v2h1v2h1v2h1v2h1v2h1v2H1v-2h1v-2h1V9h1V7h1V5h1V3h1z'],
  ['152010', 'M7 6h2v5H7zM7 12h2v2H7z'],
]);
const ravine = plate(160, 100, [
  ['112c20', 'M0 0h38v3H26v7h-6v18h-4v8h6v16h6v8h6v12h12v7h12v6h38v-8h14v-5h10v-9h9V48h12V18h-4v-8h-8V0h31v100H0z'],
  ['183c28', 'M0 0h18v5h-5v9H9v31h4v9h7v8h6v14h10v5h9v7h15v6h38v-7h12v-5h14V71h8v-9h6V51h11V9h-5V0h16v100H0z'],
  ['0a1e16', 'M0 0h7v6H4v34h6v12h5v13h9v10h8v9h10v5h13v6h56v-6h10v-4h8v-9h6v-9h8V56h11V0h6v100H0z'],
  ['25613b', 'M0 15h4v4H0zM4 23h3v3H4zM0 36h4v4H0zM7 52h8v1H7zM15 65h9v1h-9zM24 75h8v1h-8zM32 84h10v1H32zM129 76h6v1h-6zM135 67h8v1h-8zM143 56h11v1h-11zM156 43h4v4h-4zM154 3h3v3h-3z'],
  ['174930', 'M13 5h2v12h-2zM18 4h2v19h-2zM22 8h1v7h-1zM26 3h3v4h-3zM134 0h2v6h-2zM139 4h2v9h-2zM143 9h2v10h-2zM4 68h5v5H4zM9 73h5v5H9zM0 78h9v5H0zM151 62h5v5h-5zM146 67h5v5h-5zM156 67h4v5h-4zM141 72h5v5h-5zM146 77h10v5h-10z'],
  ['44844b', 'M2 7h1v6H2zM2 14h1v1H2zM13 18h2v1h-2zM9 32h1v1H9zM5 46h2v2H5zM17 60h1v1h-1zM24 70h1v1h-1zM140 61h1v1h-1zM155 49h2v2h-2zM157 10h1v4h-1zM157 15h1v1h-1z'],
], true);
const emblem = mosaic({ K: '#030b07', D: '#0e2417', G: '#2f6a33', L: '#63b04a', H: '#c4ff78', Y: '#ffca54', W: '#fff3b0', O: '#ff8f3c' }, [
  '................',
  '...........W.O..',
  '..........WY....',
  '.........WY.....',
  '...HHHHHYY......',
  '..HLLLLLG.......',
  '..HLGGGGGD......',
  '..HGKGGKGD......',
  '..HGGYYGGD......',
  '..HGGYYGGD......',
  '..HGKKKKGD......',
  '..HGGGGGGD......',
  '..DGGGGGGD......',
  '..DDDDDDDDD.....',
  '...KKKKKKKK.....',
  '................',
]);
const check = 'repeating-conic-gradient(#6bff7610 0 25%, transparent 0 50%)';

// Raised plate bevel: lit top-left rim, deep bottom-right lip, hard pixel steps.
const raised = 'inset 0 0 0 1px #86d95733, inset 2px 2px 0 #e0ffad42, inset -2px -3px 0 #020805e6, 0 2px 0 #020805, 0 4px 0 #010503, 0 7px 12px #0000008c';
const raisedSm = 'inset 0 0 0 1px #86d95733, inset 1px 1px 0 #e0ffad45, inset -1px -2px 0 #020805e6, 0 1px 0 #020805, 0 2px 0 #010503, 0 4px 7px #0000008c';
const sunk = 'inset 2px 2px 0 #010503eb, inset -2px -1px 0 #8fe05b2e, inset 0 0 12px #000000a6';
const sunkSm = 'inset 1px 2px 0 #010503eb, inset -1px -1px 0 #8fe05b2b, inset 0 0 8px #000000a6';
const cellsOff = 'linear-gradient(#b9b25e59,#b9b25e59) left 3px top 2px / 3px 3px no-repeat, linear-gradient(#b9b25e59,#b9b25e59) right 3px top 2px / 3px 3px no-repeat, linear-gradient(#b9b25e59,#b9b25e59) left 3px bottom 2px / 3px 3px no-repeat, linear-gradient(#b9b25e59,#b9b25e59) right 3px bottom 2px / 3px 3px no-repeat';
const cellsLit = 'linear-gradient(#fffbd6,#ffe066) left 2px top 2px / 3px 3px no-repeat, linear-gradient(#ffe27a,#ffca54) right 2px top 2px / 3px 4px no-repeat, linear-gradient(#ffca54,#ff9e2f) left 2px bottom 2px / 3px 3px no-repeat, linear-gradient(#ffca54,#ff9e2f) right 2px bottom 2px / 3px 3px no-repeat';
const cellsEdge = 'linear-gradient(#b9b25e59,#b9b25e59) right 3px top 2px / 3px 3px no-repeat, linear-gradient(#b9b25e59,#b9b25e59) right 3px bottom 2px / 3px 3px no-repeat';
const cellsLitEdge = 'linear-gradient(#fffbd6,#ffe066) right 2px top 2px / 3px 4px no-repeat, linear-gradient(#ffca54,#ff9e2f) right 2px bottom 2px / 3px 3px no-repeat';
const sparks = 'linear-gradient(#fff9d2,#fff9d2) left 2px top 2px / 2px 2px no-repeat, linear-gradient(#ffd45e,#ffd45e) left 6px top 2px / 2px 1px no-repeat, linear-gradient(#ff9a3d,#ff9a3d) left 2px top 6px / 1px 2px no-repeat, linear-gradient(#fff9d2,#fff9d2) right 2px top 2px / 2px 2px no-repeat, linear-gradient(#ffd45e,#ffd45e) right 6px top 2px / 2px 1px no-repeat, linear-gradient(#ff9a3d,#ff9a3d) right 2px top 6px / 1px 2px no-repeat, linear-gradient(#ffd45e,#ffd45e) left 2px bottom 2px / 2px 2px no-repeat, linear-gradient(#fff9d2,#fff9d2) left 6px bottom 2px / 2px 1px no-repeat, linear-gradient(#ffd45e,#ffd45e) right 2px bottom 2px / 2px 2px no-repeat, linear-gradient(#ff9a3d,#ff9a3d) right 6px bottom 2px / 2px 1px no-repeat';
const hazardBands = 'repeating-linear-gradient(115deg,#0d1308 0 3px,#ffe27a 3px 6px) left top / 100% 4px no-repeat, repeating-linear-gradient(115deg,#0d1308 0 3px,#ffca54 3px 6px) left bottom / 100% 4px no-repeat';

export const creeper = {
  id: 'creeper', label: '苦力怕 · 伏苔警戒', schemaVersion: 2, builtin: true, base: 'dark',
  sidebarImage: { on: false, kind: 'none' }, regions: {},
  tokens: {
    'bg-primary': '#08140f', 'bg-secondary': '#101f19', 'bg-tertiary': '#192d23', 'bg-sidebar': '#091810',
    'bg-inset': '#050e0a', 'bg-under': '#040b07', 'bg-dock': '#0b1812', 'bg-dock-raised': '#11241a',
    'bg-elevated': '#12261d', 'bg-elevated-opaque': '#12261d', 'bg-elevated-primary': '#193324',
    'bg-hover': '#24452f', 'bg-active': '#203f20', 'bg-composer': '#0e2018', 'bg-chip': '#1c3627',
    'text-primary': '#ebf9e9', 'text-secondary': '#c8ddce', 'text-muted': '#aac6b4', 'text-faint': '#94b19e',
    tile: '#182f21', 'tile-hover': '#264934', 'tile-deep': '#07110d', raised: '#193322',
    'border-subtle': '#203a2a', 'border-default': '#36563e', 'border-strong': '#729974',
    accent: '#acfa51', 'accent-hover': '#cdff86', 'accent-soft': '#28491d', focus: '#dbff87',
    success: '#75f393', warning: '#ffca54', error: '#ff9284', info: '#7fe7cd', purple: '#d1b4ff',
    'settings-field-bg': '#08160f', 'settings-nav-active': '#243f1e', 'settings-rail-bg': '#0b1b12',
    'field-inset-bg': '#07140e', 'field-inset-focus-bg': '#0c2117', 'placeholder-ink': '#98b5a2',
    'tool-row-bg': '#0d1e16', 'code-head-bg': '#163023', 'code-hover-bg': '#1a3628', 'thinking-code-bg': '#091610',
    'send-disabled-bg': '#23382a', 'send-disabled-fg': '#acc4af', 'composer-radius': '2px', 'composer-radius-lg': '2px',
  },
  variables: {
    '--fuse-ink': '#020805',
    '--fuse-turf': 'repeating-conic-gradient(#8ce05b2e 0 25%, #030b07a6 0 50%) 0 0 / 6px 6px',
    '--fuse-turf-sm': 'repeating-conic-gradient(#8ce05b30 0 25%, #030b07a6 0 50%) 0 0 / 4px 4px',
    '--fuse-turf-soft': 'repeating-conic-gradient(#8ce05b14 0 25%, #02080559 0 50%) 0 0 / 8px 8px',
    '--fuse-turf-strong': 'repeating-conic-gradient(#8ce05b1c 0 25%, #02080566 0 50%) 0 0 / 32px 32px',
    '--fuse-turf-strip': 'repeating-conic-gradient(#9bea63a6 0 25%, #061109e6 0 50%) 0 0 / 10px 10px',
    '--fuse-turf-deck': 'repeating-conic-gradient(#8ce05b1f 0 25%, #02080559 0 50%) left bottom / 100% 46px no-repeat',
    '--fuse-hazard-deck': 'repeating-linear-gradient(115deg,#0b1207 0 3px,#ffca54 3px 6px) left bottom / 62px 3px no-repeat, repeating-linear-gradient(115deg,#0b1207 0 3px,#ffca54 3px 6px) right bottom / 62px 3px no-repeat',
    '--fuse-hazard': hazardBands,
    '--fuse-hazard-hi': 'repeating-linear-gradient(115deg,#0f1608 0 3px,#fff2ae 3px 6px) left top / 100% 4px no-repeat, repeating-linear-gradient(115deg,#0f1608 0 3px,#ffe07a 3px 6px) left bottom / 100% 4px no-repeat',
    '--fuse-hazard-dim': 'repeating-linear-gradient(115deg,#101b13 0 3px,#2a3d30 3px 6px) left top / 100% 4px no-repeat, repeating-linear-gradient(115deg,#101b13 0 3px,#24362a 3px 6px) left bottom / 100% 4px no-repeat',
    '--fuse-hatch': 'repeating-linear-gradient(135deg,#1f3528 0 4px,#16271d 4px 8px)',
    '--fuse-tape': 'repeating-linear-gradient(115deg,#ffca54 0 4px,#131a09 4px 8px)',
    '--fuse-tape-top': 'repeating-linear-gradient(115deg,#0b1207 0 4px,#ffca54 4px 8px) left top / 100% 3px no-repeat',
    '--fuse-stripe': 'repeating-linear-gradient(115deg,#ffca54 0 4px,#131a09 4px 8px)',
    '--fuse-cells-off': cellsOff, '--fuse-cells-lit': cellsLit,
    '--fuse-cells-edge': cellsEdge, '--fuse-cells-lit-edge': cellsLitEdge,
    '--fuse-sparks': sparks,
    '--fuse-raised': raised, '--fuse-raised-sm': raisedSm, '--fuse-sunk': sunk, '--fuse-sunk-sm': sunkSm,
    '--fuse-panel': '0 12px 30px #000000b3',
    '--fuse-check': check, '--fuse-lime': '#acfa51', '--fuse-gold': '#ffca54', '--fuse-mint': '#7fe7cd', '--fuse-ruby': '#ff9284',
    '--fuse-face': stencil(['256033', '194927', '38723a', '639449']),
    '--fuse-badge': stencil(['93ea48', '54a831', 'cbff74', 'aeff59']),
    '--fuse-alert': warning,
    '--fuse-mark': emblem,
    '--fuse-ui': '"Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, system-ui, "Microsoft YaHei UI", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif',
    '--fuse-title': 'Bahnschrift, "DIN Alternate", "Avenir Next Condensed", "Roboto Condensed", "DejaVu Sans Condensed", "Source Han Sans SC", "Noto Sans CJK SC", "Microsoft YaHei UI", "PingFang SC", "Microsoft YaHei", sans-serif',
    '--fuse-book': 'Aptos, "Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, "Microsoft YaHei UI", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", sans-serif',
    '--fuse-code': '"Cascadia Mono", "JetBrains Mono", Consolas, "SF Mono", Menlo, "DejaVu Sans Mono", "Liberation Mono", "Sarasa Mono SC", "Noto Sans Mono CJK SC", "NSimSun", "Microsoft YaHei UI", "PingFang SC", monospace',
    '--font-sans': 'var(--fuse-ui)', '--font-reply': 'var(--fuse-book)', '--font-mono': 'var(--fuse-code)',
  },
  shared: {
    panel: {
      background: 'var(--fuse-tape-top), linear-gradient(180deg,#132a1c,#0c1d14 58%,#08150f)',
      border: '1px solid #487447', 'border-radius': '0',
      'box-shadow': 'inset 2px 2px 0 #8fe05b36, inset -2px -3px 0 #020805e6, 0 3px 0 #020805, 0 5px 0 #010503, var(--fuse-panel)',
    },
    target: {
      background: 'var(--fuse-cells-lit-edge), linear-gradient(90deg,#315823,#1c3818)',
      color: '#dcffa2',
      'box-shadow': 'inset 3px 0 var(--fuse-lime), inset 2px 2px 0 #c8ff7a2e, inset -2px -2px 0 #020805d9, inset 0 0 0 1px #5d8f42',
    },
  },
  components: [
    { id: 'sidebar', styles: { background: 'var(--fuse-turf-strong), linear-gradient(180deg,#0c1f15,#08150f 58%,#060f0b)', 'box-shadow': 'inset -2px 0 #020805' } },
    { id: 'sidebar.nav', styles: { 'border-radius': '0', background: 'var(--fuse-cells-off), var(--fuse-turf-sm) #193a26', color: '#e2f3dd', 'font-family': 'var(--font-sans)', 'font-weight': '600', 'box-shadow': 'inset 2px 2px 0 #e0ffad3b, inset -2px -3px 0 #020805e6, inset 0 0 0 1px #3f6b4359' } },
    { id: 'sidebar.nav', states: ['hover'], styles: { background: 'var(--fuse-cells-lit), var(--fuse-turf-sm) #265236', color: '#fffbe0', 'box-shadow': 'inset 2px 2px 0 #fff3b04d, inset -2px -3px 0 #020805e6, inset 0 0 0 1px #ffca5473, inset 0 0 9px #ffca542e' } },
    { id: 'sidebar.nav', states: ['selected'], shared: 'target', styles: { 'font-weight': '700' } },
    { id: 'sidebar.session', styles: { 'border-radius': '0', background: 'linear-gradient(#0e2017,#0a1811)', 'box-shadow': 'inset 0 0 0 1px #1e3829, inset 0 2px 0 #030b07' } },
    { id: 'sidebar.session', states: ['hover'], styles: { background: 'var(--fuse-cells-edge), var(--fuse-turf-sm) #1d4029', 'box-shadow': 'inset 2px 2px 0 #d9ffa42e, inset -2px -2px 0 #020805c7, inset 0 0 0 1px #477547' } },
    { id: 'sidebar.session', states: ['selected'], shared: 'target', styles: {} },
    { id: 'chat.tool', styles: { background: 'var(--fuse-cells-edge), var(--fuse-turf-soft) #0e2117', margin: '5px 0', padding: '3px 8px', 'border-radius': '0', 'box-shadow': 'inset 2px 2px 0 #8fe05b26, inset -2px -3px 0 #020805d9, 0 2px 0 #020805', '--fuse-led': 'var(--fuse-mint)' } },
    ...Object.entries({ running: '#ffca54', success: '#75f393', error: '#ff9284', denied: '#d1b4ff', skipped: '#aac6b4' }).map(([state, color]) =>
      ({ id: 'chat.tool', states: [state], styles: { '--fuse-led': color } })),
    { id: 'chat.tool.content', styles: { background: '#050f0a', padding: '7px 10px', 'border-radius': '0', 'box-shadow': 'inset 2px 2px 0 #010503, inset -1px -1px 0 #6fb04b26' } },
    { id: 'composer', styles: { background: 'var(--fuse-hazard-deck), var(--fuse-turf-deck), linear-gradient(180deg,#12291c,#0c1d15 60%,#08150f)', border: '1px solid #487447', 'border-radius': '0', 'box-shadow': 'inset 2px 2px 0 #c8ff7a33, inset -2px -3px 0 #020805, 0 3px 0 #020805, 0 5px 0 #010503, 0 12px 26px #0000008c' } },
    { id: 'composer', states: ['focus'], styles: { background: 'var(--fuse-cells-lit), var(--fuse-hazard-deck), var(--fuse-turf-deck), linear-gradient(180deg,#163222,#0c1e16 60%,#08150f)', 'border-color': 'var(--fuse-lime)', 'box-shadow': 'inset 2px 2px 0 #c8ff7a40, inset -2px -3px 0 #020805, 0 0 0 1px #acfa51, 0 3px 0 #020805, 0 0 20px #acfa512e' } },
    { id: 'composer.send', styles: { 'border-radius': '2px' } },
    { id: 'composer.send', states: ['disabled'], styles: { background: 'var(--fuse-hazard-dim), var(--fuse-hatch), linear-gradient(#1c2f23,#16261c)', color: '#acc4af' } },
    ...['menu', 'notification', 'dialog'].map(id => ({ id, shared: 'panel', styles: {} })),
    { id: 'code', styles: { background: '#050f0a', border: '1px solid #2c5037', 'border-radius': '0', 'box-shadow': 'inset 2px 2px 0 #010503, 0 2px 0 #020805' } },
  ],
  files: {
    ...controls,
    'creeper.css': `:root[data-theme="dark"] {
  scrollbar-color: #55874c #07130c;
  & .chat-surface {
    background:
      linear-gradient(90deg,#050e0a00,#050e0ab3 5%,#050e0a8c 95%,#050e0a00),
      linear-gradient(180deg,#07130c99,#07130c1a 22%,#07130c26 62%,#050e0ad9),
      var(--fuse-face) right 2% top 17% / min(15%, 190px) auto no-repeat,
      var(--fuse-alert) left 3% top 35% / min(3.4%, 34px) auto no-repeat,
      ${ravine} center / 100% 100% no-repeat,
      var(--fuse-turf-strong),
      #08140f;
  }
  & .chat-surface .thread-scroll { background: transparent; }
  @media (max-width: 1050px) {
    & .chat-surface { box-shadow: inset 0 0 0 100vmax #06110c70; }
  }
  & :is(.sidebar-header,.main-titlebar,.conversation-topbar,.sidebar-footer,.work-panel-header) {
    background: var(--fuse-turf-soft), linear-gradient(180deg,#122a1d,#0b1c13);
    box-shadow: inset 0 2px 0 #7fbd4633, inset 0 -2px #020805;
  }

  /* A bulkhead pressure plate above the navigation list. */
  @media (min-height: 600px) {
    & .sidebar-primary-nav::before {
      content: ''; flex: none; height: clamp(68px, 11vh, 100px); margin: 2px 0 6px; pointer-events: none;
      background:
        repeating-linear-gradient(115deg,#0b1207 0 3px,#ffca54 3px 6px) left 0 top 0 / 100% 3px no-repeat,
        repeating-linear-gradient(115deg,#0b1207 0 3px,#ffca54 3px 6px) left 0 bottom 10px / 100% 3px no-repeat,
        var(--fuse-turf-strip) left bottom / 100% 10px repeat-x,
        var(--fuse-mark) center / auto 74% no-repeat,
        linear-gradient(180deg,#1d422d,#0b1c13 64%,#07130c);
      border: 1px solid #4d7e45; border-radius: 0; image-rendering: pixelated;
      box-shadow: inset 2px 2px 0 #d5ff8a33, inset -2px -3px 0 #020805, inset 0 0 0 3px #08170f, 0 2px 0 #020805, 0 4px 0 #010503;
    }
  }
  & .sidebar-primary-item[data-nav="new-task"] {
    background:
      var(--fuse-mark) right 8px center / 26px 26px no-repeat,
      repeating-linear-gradient(115deg,#ffca54 0 4px,#131a09 4px 8px) left 0 bottom / 100% 3px no-repeat,
      linear-gradient(100deg,#3a6422,#142c16);
    color: #e9ffc4; padding-right: 40px; font-weight: 700; image-rendering: pixelated;
    box-shadow: inset 2px 2px 0 #e0ffad4d, inset -2px -3px 0 #020805d9, inset 0 0 0 1px #84b84799;
  }
  & .sidebar-primary-item[data-nav="new-task"]:hover { box-shadow: inset 2px 2px 0 #f4ffd066, inset -2px -3px 0 #020805d9, inset 0 0 0 1px #ffca5499, inset 0 0 12px #ffca5426; }
  & .sidebar-primary-item:not(:disabled):active { box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ffca5473; }
  & .sidebar-footer { background: var(--fuse-tape) right 10px top 7px / 52px 3px no-repeat, var(--fuse-turf-soft), linear-gradient(180deg,#0d2016,#091810); }

  /* Thread rows are recessed slots; hovering arms one, selecting locks it. */
  & .thread-item { border-radius: 0; color: #c6dbc9; transition: background-color 100ms steps(2,end), box-shadow 110ms steps(2,end), color 80ms steps(2,end); }
  & .thread-item:hover { background: var(--fuse-cells-edge), var(--fuse-turf-sm) #1d4029; box-shadow: inset 2px 2px 0 #d9ffa42e, inset -2px -2px 0 #020805c7, inset 0 0 0 1px #477547; }
  & .thread-item:hover .thread-item-title { color: #f1ffe8; }
  & .thread-item:is(.active,.selected), & .thread-item:is(.active,.selected):hover {
    background: var(--fuse-cells-lit-edge), linear-gradient(90deg,#315823,#1c3818);
    box-shadow: inset 3px 0 var(--fuse-lime), inset 2px 2px 0 #c8ff7a2e, inset -2px -2px 0 #020805d9, inset 0 0 0 1px #5d8f42;
  }
  & .thread-item:is(.active,.selected) .thread-item-title { color: #d7ffa1; font-weight: 650; }
  & .thread-item:focus-within { box-shadow: inset 2px 2px 0 #d5ff8a2e, inset -2px -2px 0 #020805, inset 0 0 0 2px #f7ffd6; }
  & .thread-item.archived { opacity: .68; }
  & .thread-item:has(> .thread-item-status.running) {
    background: var(--fuse-cells-lit-edge), linear-gradient(90deg,#2e2b13,#171a0d);
    box-shadow: inset 3px 0 var(--fuse-gold), inset 2px 2px 0 #ffe08a33, inset -2px -2px 0 #020805, inset 0 0 0 1px #ffca5459;
  }
  & .thread-item:has(> .thread-item-status.running) .thread-item-title { color: #fff0bf; font-weight: 600; }
  & .thread-item:not(.active):not(:hover):has(> .thread-item-status.permission) {
    background: var(--fuse-cells-edge), linear-gradient(90deg,#2a2338,#191a24);
    box-shadow: inset 3px 0 #d1b4ff, inset 2px 2px 0 #e6d9ff2e, inset -2px -2px 0 #020805, inset 0 0 0 1px #d1b4ff59;
  }
  & .thread-item-status::before { border-radius: 0 !important; animation: none !important; }
  & .thread-item-status.running::before { width: 7px; height: 7px; border-radius: 0 !important; background: var(--fuse-gold); box-shadow: 0 0 0 2px #ffca5440, inset 2px 2px 0 #fff3b8, inset -1px -1px 0 #8a5309; }
  & .thread-item-status.permission::before { width: 7px; height: 7px; border-radius: 0 !important; background: #d1b4ff; box-shadow: 0 0 0 2px #d1b4ff40, inset 2px 2px 0 #f3e9ff, inset -1px -1px 0 #5f4794; }
  & .thread-item-status.selected::before { width: 4px; height: 16px; border-radius: 0 !important; background: linear-gradient(#dbff87,#8fe03f); box-shadow: 0 0 0 1px #030b07, inset 1px 1px 0 #f4ffcf; }
  & .thread-item-status.completed, & .thread-item-status.failed { border-radius: 0; }
  & .thread-item-status.completed { background: #1e4a27; color: #9dff9c; box-shadow: inset 1px 1px 0 #baffc066, inset -1px -1px 0 #07160b, 0 0 0 1px #3c7a45; }
  & .thread-item-status.failed { background: #52201a; color: #ffb0a1; box-shadow: inset 1px 1px 0 #ffc4b766, inset -1px -1px 0 #240806, 0 0 0 1px #8a3a2e; }

  /* Messages, prose and code keep distinct type voices and stay legible. */
  & .composer-input { color: #eef9ea; caret-color: var(--fuse-lime); }
  & .composer-input::selection { background: #41701f; color: #f6ffe9; }
  & :is(.composer-input::placeholder,.composer-placeholder) { color: var(--ds-placeholder-ink); -webkit-text-fill-color: var(--ds-placeholder-ink); opacity: 1; }
  & .composer-shell.is-drop-target { outline: 2px dashed var(--fuse-mint); outline-offset: -4px; }
  & .message-row.user .message-bubble {
    background: var(--fuse-cells-off), var(--fuse-turf-sm), linear-gradient(145deg,#274c30,#17311f);
    color: #f0fbe9; border-radius: 2px 2px 2px 10px;
    box-shadow: inset 2px 2px 0 #d5ff8a33, inset -2px -3px 0 #030b07, inset -3px 0 #97e550, 0 2px 0 #020805, 0 3px 0 #010503;
  }
  & .message-row.user .message-bubble::selection, & .message-user-text::selection { background: #4b7d2d; color: #f8ffee; }
  & .message-row.assistant .message-bubble .prose-chat { color: #e7f4e9; background: #08140fb8; box-shadow: 0 0 14px 5px #08140fb8; }
  & :is(.prose-chat a,.message-user-text .chat-text-link) { color: var(--fuse-mint); text-decoration-color: #7fe7cd99; text-underline-offset: .2em; }
  & .thread-content :is(.prose-chat a,.chat-code-link,.message-user-text) { max-width: 100%; overflow-wrap: anywhere; }
  & .prose-chat blockquote { border-left: 4px solid #7fbd4c; color: #cfe5d2; background: #0a1a1166; }
  & .prose-chat th { background: var(--fuse-turf-soft), linear-gradient(#163023,#11261b); color: #c6ff9a; }
  & .prose-chat :not(pre) > code { background: #07130c; color: #d9ff9f; border-radius: 2px; box-shadow: inset 0 0 0 1px #2b4d35, inset 0 -2px #1c3a24; }
  & .prose-chat hr { border-color: #2c4d36; }
  & .code-block-head { background: var(--fuse-turf-soft), linear-gradient(#163023,#11261b); color: #b9f7d8; border-bottom: 1px solid #020805; box-shadow: inset 0 1px 0 #8fe05b2e; }
  & .code-block pre { color: #dcecdf; }
  & :is(.code-block,.prose-chat pre) :is(.code-line-added,.diff-added) { background: #143620; box-shadow: inset 3px 0 #75f393; }
  & :is(.code-block,.prose-chat pre) :is(.code-line-removed,.diff-removed) { background: #3a1a16; box-shadow: inset 3px 0 #ff9284; }

  /* Tool rows read as rack modules with a state lamp; each state has its own plate. */
  & .tool-row { transition: background-color 110ms steps(2,end), box-shadow 110ms steps(2,end); }
  & .tool-row :is(.tool-row-icon,.tool-row-state,.tool-row-status) { color: var(--fuse-led); }
  & .tool-row .tool-row-name { color: #e3f2dd; font-weight: 600; }
  & .tool-row :is(.open > .tool-row-head,.open > .tool-row-header,.tool-row-head:hover,.tool-row-header:hover) { background: #dcff9a0d; box-shadow: inset 0 -1px #8fe05b2e; }
  & .tool-row :is(.tool-row-state-dot,.activity-marker) { width: 6px; height: 6px; border-radius: 0 !important; background: var(--fuse-led); box-shadow: inset 1px 1px 0 #ffffff73, inset -1px -1px 0 #0000008c, 0 0 0 2px #020805; }
  & .tool-row .tool-spinner { border-color: color-mix(in srgb,var(--fuse-led) 30%,transparent); border-top-color: var(--fuse-led); border-radius: 0; }
  & .tool-row-body { color: #cfe2d2; }
  & .tool-row.status-running {
    background: var(--fuse-tape) right 10px bottom 4px / 44px 4px no-repeat, var(--fuse-cells-lit-edge), linear-gradient(90deg,#22250f,#141a0b 72%);
    box-shadow: inset 3px 0 var(--fuse-gold), inset 2px 2px 0 #ffe08a33, inset -2px -2px 0 #020805, inset 0 0 0 1px #ffca5466, 0 2px 0 #020805;
  }
  & .tool-row.status-running .tool-row-name { color: #ffe9a8; }
  & .tool-row.status-running .tool-row-state { color: var(--fuse-gold); font-weight: 700; }
  & .tool-row.status-running .tool-row-state-dot { background: var(--fuse-gold); box-shadow: inset 2px 2px 0 #fff3b8, inset -1px -1px 0 #8a5309, 0 0 0 2px #ffca5459; }
  & .tool-row.status-success { background: var(--fuse-cells-lit-edge), linear-gradient(90deg,#12291b,#0b1a11 74%); box-shadow: inset 3px 0 var(--fuse-led), inset 2px 2px 0 #baffc033, inset -2px -2px 0 #020805, inset 0 0 0 1px #75f39359; }
  & .tool-row.status-error {
    background: repeating-linear-gradient(135deg,#2b1411 0 8px,#23100e 8px 16px);
    box-shadow: inset 3px 0 var(--fuse-ruby), inset 2px 2px 0 #ff928426, inset -2px -2px 0 #020805, inset 0 0 0 1px #ff92847a, 0 2px 0 #020805;
  }
  & .tool-row.status-error .tool-row-name { color: #ffd6cd; }
  & .tool-row.status-error .tool-row-state { color: var(--fuse-ruby); font-weight: 700; }
  & .tool-row.status-error .tool-row-body { background: #180b09; box-shadow: inset 2px 2px 0 #010503, inset 0 0 0 1px #7d3026; color: #ffd9d1; }
  & .tool-row.status-denied { background: linear-gradient(90deg,#241f33,#15131f 74%); box-shadow: inset 3px 0 #d1b4ff, inset 2px 2px 0 #e6d9ff26, inset -2px -2px 0 #020805, inset 0 0 0 1px #d1b4ff59; }
  & .tool-row.status-skipped { background: linear-gradient(90deg,#0e1a13,#0a140f 74%); box-shadow: inset 3px 0 #8aa397, inset 0 0 0 1px #31463b; }
  & .tool-row.status-skipped .tool-row-name { color: #b7c9be; }
  & .tool-row.thinking:not(.status-error) {
    --fuse-led: #d1b4ff;
    background: linear-gradient(90deg,#1b1e30,#10121f 74%);
    box-shadow: inset 3px 0 var(--fuse-led), inset 2px 2px 0 #d1b4ff2e, inset -2px -2px 0 #020805, inset 0 0 0 1px #d1b4ff4d, 0 2px 0 #020805;
  }
  & .tool-row.thinking:not(.status-error) .tool-row-name { color: #d9d0ff; }
  & .tool-row.thinking .tool-row-body { background: #0b0d17; box-shadow: inset 2px 2px 0 #010503, inset 0 0 0 1px #3a3c5e; }
  & :is(.permission-card,.plan-approval-menu) {
    border: 1px solid #b98a35; border-radius: 0;
    background: repeating-linear-gradient(135deg,#2b2811 0 10px,#23210e 10px 20px);
    box-shadow: inset 2px 2px 0 #ffe08a33, inset -2px -3px 0 #0a0803, 0 2px 0 #020805;
  }
  & .permission-card-title { background: var(--fuse-alert) left center / 16px 16px no-repeat; padding-left: 22px; color: var(--fuse-gold); font-family: var(--fuse-title); font-weight: 700; letter-spacing: .02em; }
  & .permission-card-args { background: #120f06; box-shadow: inset 2px 2px 0 #010503, inset 0 0 0 1px #6b5320; }

  /* Corrective rail and nested-row plates (same specificity, declared last). */
  & :is(.composer-model-rail,.settings-nav.sidebar-surface,.session-context-heading) { background: var(--fuse-turf-sm), linear-gradient(180deg,#0d2017,#08150f); box-shadow: inset -2px 0 #020805; }
  & .settings-row.settings-row-nested { box-shadow: inset 3px 0 #6d9358, inset 2px 2px 0 #d5ff8a2e, inset -2px -2px 0 #020805; }

  & :is(.sidebar-primary-item,.thread-item-main,.thread-item,.composer-shell,.send-btn,.btn,.mode-chip,.composer-model-thinking-chip,.icon-btn):focus-visible { outline: 2px solid #f7ffd6; outline-offset: -2px; }
}`,
  },
};
