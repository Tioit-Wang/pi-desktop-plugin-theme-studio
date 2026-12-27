import { readFileSync } from 'node:fs';
import { deskControls } from './desk-controls.mjs';

const pictures = Object.fromEntries(['left', 'right', 'side'].map(name => {
  const file = new URL(`../../assets/presets/puppy-${name}.webp`, import.meta.url);
  return [`--puppy-${name}`, `url("data:image/webp;base64,${readFileSync(file).toString('base64')}")`];
}));

export const creamPuppy = {
  id: 'cream-puppy', label: '线条小狗 · 奶油白', schemaVersion: 2, base: 'light', builtin: true,
  sidebarImage: { on: false, kind: 'none' }, regions: {},
  tokens: {
    'bg-primary': '#fffbf2', 'bg-secondary': '#fff6df', 'bg-tertiary': '#f8edd5', 'bg-sidebar': '#fff7df',
    'bg-under': '#f5ead4', 'bg-inset': '#fff8e9', 'bg-composer': '#ffffff', 'bg-chip': '#fff1c8',
    'bg-dock': '#fffbf2', 'bg-dock-raised': '#fff5dc', 'bg-elevated': '#fffefa', 'bg-elevated-opaque': '#fffefa',
    'bg-elevated-primary': '#fffefa', 'bg-hover': '#fff0c8', 'bg-active': '#ffe49e',
    tile: '#fffdf6', 'tile-hover': '#ffe9b3', 'tile-deep': '#f6e8cd', raised: '#ffffff',
    'text-primary': '#241e1b', 'text-secondary': '#4b3e36', 'text-muted': '#68574d', 'text-faint': '#736153',
    'border-default': '#c6b59a', 'border-strong': '#69584b', 'border-subtle': '#ecdfc7',
    accent: '#a03729', 'accent-hover': '#802b20', 'accent-soft': '#ffddd1', focus: '#a34a20',
    success: '#347145', warning: '#905309', error: '#ac293b', info: '#22638b', purple: '#784580',
    'tool-row-bg': '#fffefa', 'code-head-bg': '#f8eedc', 'settings-field-bg': '#fffefa',
    'settings-nav-active': '#ffe49e', 'settings-rail-bg': '#fff7df', 'placeholder-ink': '#736153',
    'composer-radius': '22px', 'composer-radius-lg': '22px',
  },
  variables: {
    ...pictures,
    '--desk-title': '"Arial Rounded MT Bold", "Yuanti SC", "Microsoft YaHei UI", sans-serif',
    '--desk-key': '#532f22', '--desk-alt': '#8c3929', '--desk-line': '#473a30', '--desk-rail': '#fff7df',
    '--desk-radius': '16px', '--desk-small': '11px', '--desk-shadow': '0 4px 0 #41292014',
    '--desk-meter': 'linear-gradient(90deg,#e4a53a,#ed705d)',
  },
  shared: { paper: { background: '#fffefa', 'border-radius': '16px', 'box-shadow': 'inset 0 0 0 1px #ccbca5' } },
  components: [
    { id: 'sidebar', styles: { background: '#fff7df', 'box-shadow': 'inset -1px 0 #473a30' } },
    ...['sidebar.nav', 'sidebar.session'].flatMap(id => [
      { id, styles: { 'border-radius': '14px' } },
      { id, states: ['hover'], styles: { background: '#ffefc0' } },
      { id, states: ['selected'], styles: { background: '#ffe49e', color: '#241e1b' } },
    ]),
    { id: 'composer', styles: { background: '#fff', 'border-radius': '22px 20px 23px 19px', 'box-shadow': 'none' } },
    { id: 'composer.input', styles: { 'caret-color': 'var(--ds-accent)' } },
    { id: 'chat.tool', shared: 'paper', styles: { padding: '4px 10px', margin: '6px 0' } },
    ...['menu', 'notification', 'dialog', 'code'].map(id => ({ id, shared: 'paper', styles: {} })),
  ],
  files: {
    'controls.css': deskControls('light'),
    'puppy.css': `:root[data-theme="light"] {
  & .sidebar-primary-nav::before {
    content:''; flex:none; height:clamp(52px,10vh,88px); margin:0 8px -3px;
    background:var(--puppy-side) center bottom/contain no-repeat; pointer-events:none;
  }
  & .sidebar-primary-item[data-nav="new-task"] {
    background:#ffedb5; color:#241e1b; border-radius:18px; box-shadow:inset 0 0 0 1.5px #302722;
  }
  & .sidebar-primary-item[data-nav="new-task"]:hover { background:#ffdf8c; }
  & .empty-hero-icon { width:min(100%,490px); justify-content:space-evenly; }
  & .empty-hero-icon::before, & .empty-hero-icon::after {
    content:''; width:clamp(0px,calc(50% - 56px),106px); aspect-ratio:1; flex:none;
    background:var(--puppy-left) center/contain no-repeat; pointer-events:none;
  }
  & .empty-hero-icon::after { background-image:var(--puppy-right); }
  & :is(.empty-hero h1,.brand,.ct-title) { font-family:var(--desk-title); font-weight:700; }
  & .message-row.user .message-bubble { background:#ffefc3; color:#241e1b; border-radius:18px 18px 5px 18px; }
  /* Clip only the ink. The editor, drop outline and popup menus remain untouched. */
  & .composer-shell::before {
    content:''; position:absolute; inset:0; pointer-events:none; border-radius:inherit; border:2px solid #241e1b;
    clip-path:polygon(0 0,18% 0,18% 4px,calc(18% + 11px) 4px,calc(18% + 11px) 0,
      100% 0,100% 39%,calc(100% - 4px) 39%,calc(100% - 4px) calc(39% + 9px),100% calc(39% + 9px),
      100% 100%,78% 100%,78% calc(100% - 4px),calc(78% - 12px) calc(100% - 4px),calc(78% - 12px) 100%,0 100%);
  }
  & .composer-shell:focus-within { box-shadow:0 0 0 4px #ffdf91; }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn) {
    border-radius:18px; box-shadow:inset 0 0 0 1px #69584b;
  }
  & .composer-toolbar .send-btn:enabled:not(.stop) {
    border-radius:50%; background:#ff826f; color:#271e19; box-shadow:inset 0 0 0 1.5px #302722;
  }
  & .composer-toolbar .send-btn:enabled:not(.stop):hover { background:#ff9c85; }
  @media (max-height:560px) { & .sidebar-primary-nav::before { display:none; } }
}`,
  },
};
