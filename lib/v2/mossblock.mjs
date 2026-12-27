import { controls } from './mossblock-controls.mjs';
import { landscape } from './landscape.mjs';
import { moonCamp } from './moon-camp.mjs';

// Original pixel artwork. Only the resulting static CSS travels with the theme.
function pixels(width, height, layers) {
  const paths = layers.map(([fill, d]) => `<path fill="#${fill}" d="${d}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${paths}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// A 96 × 30 sunrise, from the far ridge to the grass and dirt at the front.
const camp = pixels(96, 30, [
  ['629baf', 'M0 0h96v30H0z'], ['8bbdbb', 'M0 6h96v24H0z'], ['eac583', 'M0 12h96v18H0z'],
  ['ffe7a2', 'M61 3h10v10H61z'], ['fff6c9', 'M62 4h8v8h-8z'],
  ['d7e5d5', 'M8 4h6V2h10v1h5v2H8zM44 8h7V6h5v1h9v2H44zM77 3h9V2h7v2H77z'],
  ['4a7981', 'M0 12h8V9h3V7h4V5h6v2h4v3h5v3h4v-2h6V9h5v2h4v3h7v2h9v-2h5v-3h4V8h5V6h7v3h6v2h4v19H0z'],
  ['afcdc3', 'M11 7h4V5h6v2h4v2h-6V8h-3v2h-5zM74 8h5V6h7v2h-4v2h-4V9h-4z'],
  ['345c60', 'M0 15h8v-3h6v-2h4v3h5v2h6v2h8v-2h5v-2h5v2h4v3h17v-2h8v-3h6v-2h6v3h8v16H0z'],
  ['477b68', 'M0 18h12v-3h5v3h7v2h16v-2h9v1h27v-3h12v2h8v12H0z'],
  ['29616b', 'M34 20h40v7H34z'], ['7cb5a0', 'M38 20h35v1H38zM53 22h9v1h-9zM65 23h5v1h-5z'],
  ['f3d483', 'M61 20h9v1h-9zM63 22h4v1h-4z'],
  ['203e3b', 'M0 12h3V9h2V6h3v3h2v3h2v2h-2v2h4v3h-2v3h5v-5h2v-4h3v4h2v2h-1v2h4v3h-7v3H0zM78 18h3v-4h2v-4h2v4h2v3h2v3h-2v2h5V7h2V4h2v24H76v-6h3v-2h-1z'],
  ['37684a', 'M2 12h3V7h1v4h2v2H4v2H2zM1 17h5v-2h2v3H4v2H1zM80 18h3v-5h1v6h-4zM91 14h3v-4h2v6h-5z'],
  ['4c3126', 'M29 18h15v7H29zM39 12h2v5h-2z'], ['80472a', 'M26 18h3v-2h3v-2h8v2h3v2h3v2H26z'],
  ['d18240', 'M26 18h3v-2h3v-2h7v1h-6v2h-3v2h-4zM30 20h13v1H30z'],
  ['ffda75', 'M31 21h2v2h-2zM39 21h3v2h-3z'], ['e1e2ce', 'M39 10h2v1h-2zM41 8h3v1h-3zM43 5h2v1h-2z'],
  ['49392f', 'M0 24h22v-2h8v2h21v2h16v-2h5v-2h24v8H0z'], ['70513b', 'M2 27h6v2H2zM15 28h3v2h-3zM27 26h3v2h-3zM37 27h5v2h-5zM78 26h7v2h-7zM89 27h4v3h-4z'],
  ['50843e', 'M0 23h21v-1h9v1h21v2h16v-2h6v-1h23v4H77v1H66v1H50v-1H40v-1H29v1H18v-1H0z'],
  ['9cc659', 'M0 23h21v-1h9v1h21v2h16v-2h6v-1h23v1H74v1h-6v2H50v-2H29v-1h-7v1H0z'],
  ['f6b24f', 'M14 21h2v2h-2zM47 21h1v2h-1zM76 20h2v2h-2z'],
]);
const rock = pixels(24, 24, [
  ['222b2c', 'M0 0h24v24H0z'], ['262e30', 'M1 2h7v3H5v2H1zM11 13h6v3h-6zM21 4h3v4h-3zM2 19h5v3H2z'],
  ['1e2628', 'M9 1h4v3H9zM0 11h6v2H0zM4 15h4v2H4zM17 18h6v3h-6zM12 7h8v3h-5V9h-3z'],
]);
const pick = pixels(16, 16, [
  ['492b19', 'M1 12h2v-2h2V8h2V6h2V4h3v3h-2v2H8v2H6v2H4v2H1z'],
  ['ecae52', 'M2 12h2v-2h2V8h2V6h2V4h2v2h-2v2H8v2H6v2H4v2H2z'],
  ['267879', 'M3 2h6v1h2v2h2v2h1v6h-2V9h-2V7H8V5H6V4H3z'],
  ['8bf4da', 'M3 1h6v1h2v2h2v2h2v6h-1V8h-2V6h-2V4H8V3H3z'],
]);
const clock = pixels(16, 16, [
  ['e7a844', 'M4 1h8v2h2v2h1v6h-2v2h-2v2H5v-2H3v-2H1V5h1V3h2z'],
  ['3b414c', 'M5 3h6v2h2v6h-2v2H5v-2H3V5h2z'], ['fff5bd', 'M7 4h2v4h2v2H7zM4 1h7v1H4z'],
]);
const crate = pixels(16, 16, [
  ['3f271e', 'M1 2h14v12H1z'], ['b7783f', 'M2 3h12v4H2zM2 8h12v5H2z'],
  ['ffc068', 'M2 3h12v1H2zM3 9h2v3H3zM11 9h2v3h-2z'], ['fbefb3', 'M7 6h2v4H7z'],
]);
const book = pixels(16, 16, [
  ['543320', 'M1 2h5v1h4V2h5v12H9v1H7v-1H1z'], ['c27d40', 'M1 2h6v1h2V2h6v11H9v1H7v-1H1z'],
  ['f8dfa4', 'M2 2h4v1h1v9H6v-1H2zM9 3h1V2h4v9h-4v1H9z'], ['aa7846', 'M3 5h3v1H3zM3 8h2v1H3zM10 5h3v1h-3zM10 8h3v1h-3z'],
]);
const terminal = pixels(16, 16, [
  ['497f73', 'M0 1h16v14H0z'], ['82d5b4', 'M0 1h16v1H1v11H0z'], ['102621', 'M2 3h12v10H2z'],
  ['b6f8af', 'M3 5h2v1h1v1h1v2H6v1H5v1H3V9h2V7H3zM8 10h4v1H8z'],
]);
const pencil = pixels(16, 16, [
  ['5d3821', 'M1 11h1V9h2V7h2V5h2V3h2V1h3v1h1v1h1v3h-2v2h-2v2H9v2H7v2H5v1H1z'],
  ['ffc45b', 'M3 10h2V8h2V6h2V4h1v1h1v1h1v1h-2v2H8v2H6v2H5v-1H4v-1H3z'],
  ['ffeed1', 'M2 11h1v1h1v1h1v1H2zM9 4h1V3h1v1h1v1h1v1h-1v1h-1V6h-1V5H9z'], ['ed8579', 'M11 2h2v1h1v2h-1V4h-1V3h-1z'],
]);

const gem = pixels(16, 16, [
  ['174446', 'M5 0h6v2h2v2h2v8h-2v2h-2v2H5v-2H3v-2H1V4h2V2h2z'],
  ['3dafa2', 'M5 1h6v2h2v2h1v6h-2v2h-2v2H6v-2H4v-2H2V5h1V3h2z'],
  ['9cffe0', 'M5 2h6v1H6v2H4v5H3V5h1V4h1zM6 5h4v5H6z'], ['edfff3', 'M5 4h3v3H5z'],
]);
const scout = pixels(16, 16, [
  ['be9047', 'M7 1h2v4H7zM0 7h16v5H0z'], ['ffe597', 'M6 0h4v2H6z'],
  ['91b4a9', 'M2 4h12v10H2z'], ['e3eedc', 'M2 4h12v2H4v7H2z'],
  ['142c2c', 'M4 7h8v5H4z'], ['baff80', 'M5 8h2v2H5zM9 8h2v2H9z'],
]);
const bevel = 'inset 2px 2px #ffffff2b, inset -2px -2px #0006, 0 2px var(--ore-ink)';
const inset = 'inset 2px 2px #0007, inset -2px -2px #ffffff1c';
export const mossblock = {
  id: 'mossblock', label: '苔岩营地 · Mossblock', schemaVersion: 2, builtin: true, base: 'dark',
  sidebarImage: { on: false, kind: 'none' }, regions: {},
  tokens: {
    'bg-primary': '#171e21', 'bg-secondary': '#202a2d', 'bg-tertiary': '#293236', 'bg-sidebar': '#222b2c',
    'bg-inset': '#12191c', 'bg-under': '#101619', 'bg-dock': '#1d2528', 'bg-dock-raised': '#253034',
    'bg-elevated': '#283336', 'bg-elevated-opaque': '#283336', 'bg-elevated-primary': '#324044',
    'bg-hover': '#394749', 'bg-active': '#34492f', 'bg-composer': '#253034', 'bg-chip': '#384548',
    'text-primary': '#edf1e5', 'text-secondary': '#ced9cf', 'text-muted': '#acbdb7', 'text-faint': '#92a59f',
    tile: '#303c3e', 'tile-hover': '#415052', 'tile-deep': '#141c1f', raised: '#2c383b',
    'border-subtle': '#344143', 'border-default': '#475656', 'border-strong': '#798b87',
    accent: '#b1e672', 'accent-hover': '#cff998', 'accent-soft': '#35472f', focus: '#caef88',
    success: '#9cde7e', warning: '#ffd379', error: '#ff9685', info: '#7de1d4', purple: '#c4acf4',
    'settings-field-bg': '#161e21', 'settings-nav-active': '#364b32', 'settings-rail-bg': '#20292b',
    'field-inset-bg': '#151e20', 'field-inset-focus-bg': '#1a2525', 'placeholder-ink': '#a2b2ae',
    'tool-row-bg': '#263134', 'code-head-bg': '#2d393d', 'code-hover-bg': '#293635', 'thinking-code-bg': '#182124',
    'send-disabled-bg': '#3c4848', 'send-disabled-fg': '#acbdb7', 'composer-radius': '0px', 'composer-radius-lg': '0px',
  },
  variables: {
    '--ore-ink': '#0c1113', '--ore-moss': '#b1e672', '--ore-amber': '#ffd379', '--ore-crystal': '#7de1d4',
    '--ore-ruby': '#ff9685', '--ore-geode': '#c4acf4', '--ore-bevel': bevel, '--ore-inset': inset,
    '--ore-stone': rock, '--ore-gem': gem, '--ore-scout': scout,
    '--ore-camp': moonCamp, '--ore-night': '#0f1a22cb',
    '--ore-edge': 'inset 1px 1px #ffffff38, inset -1px -1px #0007',
    '--ore-popup': 'inset 2px 2px #ffffff28, inset -2px -2px #0006, 4px 5px #080e10a8',
    '--ore-type': 'Consolas, "Cascadia Mono", "Microsoft YaHei UI", monospace',
  },
  shared: {
    slab: { 'border-radius': '0', border: '2px solid var(--ore-ink)', 'box-shadow': 'var(--ore-bevel)' },
    slot: { 'border-radius': '0', background: '#141c1f', 'box-shadow': 'var(--ore-inset)' },
  },
  components: [
    { id: 'sidebar', styles: { background: '#222b2c var(--ore-stone) 0 0 / 72px 72px', 'box-shadow': 'inset -2px 0 var(--ore-ink)' } },
    { id: 'sidebar.nav', shared: 'slab', styles: { background: '#414e50', color: '#f3f5e7', 'text-shadow': '1px 2px #151c1f', 'font-weight': '600' } },
    { id: 'sidebar.nav', states: ['hover'], styles: { background: '#526360', 'border-color': 'var(--ore-moss)' } },
    { id: 'sidebar.nav', states: ['selected'], styles: { background: '#34492f', 'border-color': 'var(--ore-moss)', 'box-shadow': 'var(--ore-inset)' } },
    { id: 'sidebar.session', styles: { 'border-radius': '0', 'margin-block': '2px' } },
    { id: 'sidebar.session', states: ['hover'], styles: { background: '#384748', 'box-shadow': 'inset 2px 0 #7e9288' } },
    { id: 'sidebar.session', states: ['selected'], styles: { background: '#34492f', 'box-shadow': 'inset 4px 0 var(--ore-moss), inset 0 1px #63814c, inset 0 -2px #1d2919' } },
    { id: 'chat.tool', shared: 'slab', styles: { background: '#263134', margin: '6px 0', padding: '3px 9px', '--ore-status': 'var(--ore-crystal)' } },
    { id: 'chat.tool.header', styles: { 'border-radius': '0', 'min-height': '26px' } },
    { id: 'chat.tool.header', states: ['hover'], styles: { background: '#354346' } },
    { id: 'chat.tool.content', shared: 'slot', styles: { margin: '2px 0 6px', padding: '8px 10px' } },
    ...Object.entries({ running: 'amber', success: 'moss', error: 'ruby', denied: 'geode' }).map(([state, ore]) =>
      ({ id: 'chat.tool', states: [state], styles: { '--ore-status': `var(--ore-${ore})`, 'border-left-color': 'var(--ore-status)' } })),
    { id: 'composer', shared: 'slab', styles: { background: '#293539', padding: '3px' } },
    { id: 'composer', states: ['focus'], styles: { 'border-color': 'var(--ore-moss)' } },
    { id: 'composer.input', styles: { 'caret-color': 'var(--ore-moss)' } },
    { id: 'composer.send', styles: { 'border-radius': '0', 'box-shadow': 'var(--ore-bevel)' } },
    ...['menu','dialog','notification','code'].map(id => ({ id, shared: 'slab', styles: { background: '#263135' } })),
    { id: 'menu.item', styles: { 'border-radius': '0' } },
    { id: 'menu.item', states: ['hover'], styles: { color: 'var(--ore-moss)', background: '#39493a' } },
  ],
  files: { 'landscape.css': landscape('var(--ore-camp)', 'var(--ore-night)', 'dark',
    'linear-gradient(#10192e, #24435d 26%, #477982 48%, #ac8a67 62%, #1a3035 72%)'),
    'camp.css': `:root[data-theme="dark"] {
  --font-sans: "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif;
  --font-reply: "Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif;
  --font-mono: "Cascadia Mono", Consolas, "Sarasa Mono SC", monospace;
  scrollbar-color: #566866 #151d20;
  & :is(.sidebar-header,.conversation-topbar,.main-titlebar,.window-controls,.work-panel-header,.code-block-head,.sidebar-footer) {
    background: #273235; box-shadow: inset 0 1px #ffffff15, inset 0 -2px var(--ore-ink);
  }
  & :is(.brand,.sidebar-list-label,.sidebar-session-group-title,.tool-row-name,.code-block-head,.context-inspector-ring-value) {
    font-family: var(--ore-type); font-weight: 700; letter-spacing: .025em;
  }
  & :is(.brand,.sidebar-list-label,.sidebar-session-group-title) { color: var(--ore-amber); text-shadow: 1px 2px #101517; }
  & .sidebar-primary-nav { gap: 5px; padding-block: 6px 10px; }
  @media (min-height: 600px) {
    & .sidebar-primary-nav::before {
      content: ''; display: block; aspect-ratio: 96/30; max-height: 100px; flex: none;
      background: #477b68 ${camp} center / cover no-repeat; image-rendering: pixelated;
      border: 2px solid var(--ore-ink); box-shadow: inset 0 2px #ffffff30, 0 2px #0006; margin-bottom: 3px;
    }
  }
  & .sidebar-primary-item[data-nav="new-task"] { --ore-icon: ${pick}; background-color: #405b38; }
  & .sidebar-primary-item[data-nav="scheduled"] { --ore-icon: ${clock}; }
  & .sidebar-primary-item[data-nav="plugins"] { --ore-icon: ${crate}; }
  & .sidebar-primary-item:is([data-nav="new-task"],[data-nav="scheduled"],[data-nav="plugins"]) > svg {
    background: var(--ore-icon) center / contain no-repeat; image-rendering: pixelated; color: transparent;
  }
  & .sidebar-primary-item:active { box-shadow: var(--ore-inset); }
  & .thread-item:is(.active,.selected) .thread-item-title { color: #d6fba5; font-weight: 600; }
  & .thread-item-status.selected::before { width: 6px; height: 6px; border-radius: 0; box-shadow: inset 2px 2px #e1ffb0, inset -1px -1px #47702a; }
  & :is(.sidebar-session-group-header,.thread-item-main,.footer-settings,.tool-row-head,.tool-row-content,.code-copy-btn,.composer-toolbar .icon-btn,.btn,.settings-nav-item,.settings-toggle,.context-inspector-trigger) { border-radius: 0; }
  & .tool-row .tool-row-icon { color: var(--ore-status); }
  & .tool-row[data-tool-kind="read"] { --ore-tool: ${book}; }
  & .tool-row[data-tool-kind="bash"] { --ore-tool: ${terminal}; }
  & .tool-row:is([data-tool-kind="edit"],[data-tool-kind="write"]) { --ore-tool: ${pencil}; }
  & .tool-row:is([data-tool-kind="read"],[data-tool-kind="bash"],[data-tool-kind="edit"],[data-tool-kind="write"]) > .tool-row-head .tool-row-icon > svg {
    width: 16px; height: 16px; background: var(--ore-tool) center / contain no-repeat; image-rendering: pixelated; color: transparent;
  }
  & .tool-row .tool-row-name { color: #e6eee3; }
  & .tool-row .tool-row-state { color: var(--ore-status); font-family: var(--ore-type); }
  & .tool-row .tool-row-state-dot { background: var(--ore-status); width: 7px; height: 7px; border-radius: 0; box-shadow: inset 2px 2px #ffffff55, inset -1px -1px #0007; }
  & .tool-row[data-tool-kind="bash"] .tool-row-name { color: var(--ore-crystal); }
  & .tool-row.open > .tool-row-head { background: #314043; }
  & .tool-row.thinking { background: #282735; border-left-color: var(--ore-geode); }
  & .message-row.user .message-bubble { background: #304332; border: 2px solid var(--ore-ink); border-radius: 0; box-shadow: var(--ore-bevel); }
  & .prose-chat :is(h1,h2,h3) { color: var(--ore-amber); }
  & .prose-chat a { color: var(--ore-crystal); }
  & .prose-chat blockquote { border-left: 3px solid var(--ore-moss); }
  & .prose-chat th { background: #334144; }
  & .code-block-head { color: var(--ore-crystal); }
  & .composer-input-wrap { margin: 4px; padding: 9px; background: #172023; box-shadow: var(--ore-inset); }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn) {
    border-radius: 0 !important; background-color: #364447; box-shadow: inset 1px 1px #ffffff25, inset -1px -1px #161f21, 0 1px var(--ore-ink);
  }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn):enabled:hover { background: #495c5b !important; }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn):is(:active,.active,[aria-expanded="true"]) {
    background: #34492f !important; box-shadow: var(--ore-inset); outline: 1px solid var(--ore-moss); outline-offset: -1px;
  }
  & .composer-toolbar .mode-chip:disabled { background: #263033; color: var(--ds-text-faint) !important; box-shadow: var(--ore-inset); }
  & .jump-latest-btn { border-radius: 0; color: var(--ore-moss); box-shadow: var(--ore-bevel); }
  & .jump-latest-btn:hover { background: var(--ds-bg-hover); }
  & .context-inspector-trigger { color: inherit; box-shadow: var(--ore-inset); background: #172023; }
  & .context-capacity-track { height: 10px; background: #121a16; border-radius: 0; box-shadow: var(--ore-inset); }
  & .context-capacity-track > span { background: repeating-linear-gradient(90deg, transparent 0 9px, #111c15 9px 11px), linear-gradient(#cef78e 0 30%,#87c755 30% 75%,#609939 75%); }
  & :is(.btn-primary,.btn-secondary) { border-radius: 0; box-shadow: var(--ore-bevel); }
  & :is(.btn-primary,.btn-secondary,.send-btn):enabled:active { box-shadow: var(--ore-inset); }
  & :is(.send-btn,.sidebar-primary-item,.thread-item-main,.tool-row-header):focus-visible { outline: 2px solid var(--ore-amber); outline-offset: -2px; }
}`, ...controls },
};
