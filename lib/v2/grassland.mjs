import { readFileSync } from 'node:fs';
import { deskControls } from './desk-controls.mjs';
import { hills, clouds, daisies } from './pasture-art.mjs';

// Keep each crop once in the compiled CSS, including when a copy is exported.
const pictures = Object.fromEntries(['sheep', 'wolf', 'bell', 'cap'].map(name => {
  const file = ['sheep', 'wolf'].includes(name) ? `pasture-${name}` : name;
  const bytes = readFileSync(new URL(`../../assets/presets/${file}.webp`, import.meta.url));
  return [`--pasture-${name}`, `url("data:image/webp;base64,${bytes.toString('base64')}")`];
}));
const selected = { background: '#ffedaa', color: '#583808', 'box-shadow': 'inset 0 0 0 1px #d99f30, 0 2px #edce79' };
const paper = { background: '#fffef9', 'border-radius': '16px', 'box-shadow': 'var(--pasture-edge)' };
export const grassland = {
  id: 'grassland', label: '喜羊羊与灰太狼 · 青青草原', schemaVersion: 2, base: 'light', builtin: true,
  sidebarImage: { on: false, kind: 'none' }, regions: {},
  tokens: {
    'bg-primary': '#fffef7', 'bg-secondary': '#f2faef', 'bg-tertiary': '#e7f5ec', 'bg-sidebar': '#e8f9f6',
    'bg-under': '#dbf2e5', 'bg-inset': '#eaf5f5', 'bg-composer': '#fffef9', 'bg-chip': '#daf1ee',
    'bg-dock': '#f0faf3', 'bg-dock-raised': '#e6f6ed', 'bg-elevated': '#fffffb', 'bg-elevated-opaque': '#fffffb',
    'bg-elevated-primary': '#fffef9', 'bg-hover': '#d6f2ea', 'bg-active': '#c3eddf',
    tile: '#f4fbf3', 'tile-hover': '#d5eee3', 'tile-deep': '#dfede6', raised: '#ffffff',
    'text-primary': '#193e3c', 'text-secondary': '#31554f', 'text-muted': '#476960', 'text-faint': '#526f69',
    'border-default': '#99caba', 'border-strong': '#578d85', 'border-subtle': '#cce5d9',
    accent: '#00695d', 'accent-hover': '#005146', 'accent-soft': '#b2efdb', focus: '#0967a8',
    success: '#257338', warning: '#91500d', error: '#b12f3f', info: '#126498', purple: '#79488a',
    'tool-row-bg': '#fffffa', 'code-head-bg': '#deefe8', 'settings-field-bg': '#fffef9',
    'settings-nav-active': '#c3eddf', 'settings-rail-bg': '#e6f8f0', 'placeholder-ink': '#486963',
    'composer-radius': '20px', 'composer-radius-lg': '24px',
  },
  variables: {
    ...pictures,
    '--font-sans': '"Segoe UI", "Microsoft YaHei UI", "PingFang SC", "Noto Sans CJK SC", sans-serif',
    '--font-reply': '"Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
    '--font-mono': 'Consolas, Menlo, "Sarasa Mono SC", monospace',
    '--desk-title': '"Arial Rounded MT Bold", YouYuan, "Yuanti SC", "Microsoft YaHei UI", sans-serif',
    '--desk-key': '#075e52', '--desk-alt': '#125f91', '--desk-line': '#8bbfb0', '--desk-rail': '#e6f8f0',
    '--desk-radius': '18px', '--desk-small': '10px', '--desk-shadow': '0 4px #abd5c6, 0 12px 24px #16483d20',
    '--desk-meter': 'linear-gradient(90deg,#228357,#87bd32 65%,#e3a722)',
    '--pasture-edge': 'inset 0 0 0 1px #97cabe, inset 0 0 0 3px white, 0 3px #3b886c26',
    '--pasture-sky': 'linear-gradient(#a4e6ff,#e9faff)',
    '--pasture-hills': hills, '--pasture-clouds': clouds, '--pasture-flowers': daisies,
  },
  shared: { paper, tab: { 'border-radius': '12px', 'font-weight': '600' } },
  components: [
    { id: 'sidebar', styles: { background: 'linear-gradient(#aceaff,#f1fcf8 250px,#f7fce9 85%,#d6f4bb)', 'box-shadow': 'inset -1px 0 #92c7b4' } },
    ...['sidebar.nav', 'sidebar.session'].flatMap(id => [
      { id, shared: 'tab', styles: {} },
      { id, states: ['hover'], styles: { background: '#d2f0e7' } },
      { id, states: ['selected'], styles: selected },
    ]),
    { id: 'composer', shared: 'paper', styles: { 'border-radius': '22px' } },
    { id: 'composer', states: ['focus'], styles: { outline: '2px solid var(--ds-focus)', 'outline-offset': '1px' } },
    { id: 'composer.input', styles: { 'caret-color': 'var(--desk-key)', 'font-family': 'var(--font-reply)' } },
    { id: 'chat.tool', shared: 'paper', styles: { padding: '4px 10px', margin: '6px 0', '--wool-ink': 'var(--desk-alt)', 'border-left': '4px solid var(--wool-ink)' } },
    ...Object.entries({ running: 'info', success: 'success', error: 'error', denied: 'warning', skipped: 'text-muted' }).map(([state, token]) =>
      ({ id: 'chat.tool', states: [state], styles: { '--wool-ink': `var(--ds-${token})` } })),
    { id: 'chat.tool.header', states: ['hover'], styles: { background: '#e7f6ea', 'border-radius': '10px' } },
    { id: 'chat.tool.content', styles: { background: '#eef7f5', padding: '8px', 'border-radius': '10px' } },
    ...['menu', 'notification', 'dialog', 'code'].map(id => ({ id, shared: 'paper', styles: {} })),
  ],
  files: {
    'panels.css': deskControls('light'),
    'pasture.css': `
:root[data-theme="light"] {
  scrollbar-color: #80b5a3 transparent;
  & :is(.sidebar,.composer-shell,.settings-shell-full,.conversation-topbar) { font-family:var(--font-sans); }
  & :is(.prose-chat,.message-user-text,.message-edit-input) { font-family:var(--font-reply); }
  & :is(.brand,.ct-title,.sidebar-list-label,.sidebar-session-group-title,.empty-hero h1,.prose-chat h1,.prose-chat h2,.prose-chat h3) {
    font-family:var(--desk-title); font-weight:700; color:var(--desk-key);
  }
  & :is(.code-block,.prose-chat pre,.prose-chat code,.tool-row-name) { font-family:var(--font-mono); }
  & :is(.main-titlebar,.conversation-topbar,.work-panel-header,.sidebar-header) {
    background:var(--pasture-sky); box-shadow:inset 0 -1px #91c5d6;
  }
  & .sidebar-primary-nav { gap:3px; }
  & .sidebar-primary-nav::before {
    content:''; margin:1px 2px 5px; height:clamp(50px,8vh,72px); flex:none; pointer-events:none;
    background:var(--pasture-flowers) center bottom/140px 26px repeat-x,
      var(--pasture-bell) left 26% bottom 9px/auto 70% no-repeat,
      var(--pasture-cap) right 23% bottom 9px/auto 66% no-repeat,
      var(--pasture-hills) center bottom/100% 54% no-repeat,
      var(--pasture-clouds) center top/235px 51px no-repeat,linear-gradient(#88d9ff,#edfcff);
    border-radius:18px 18px 10px 10px; box-shadow:0 2px #589850;
  }
  & .sidebar-primary-item[data-nav="new-task"] { background:#fff8d7; color:#6b4208; box-shadow:inset 0 0 0 1px #e6bc53; }
  & .sidebar-primary-item[data-nav="new-task"]:hover { background:#ffea9b; }
  & .thread-item:is(.active,.selected) .thread-item-title { color:#573708; }
  /* Size each cut-out against the actual reading gutter, not the whole window.
     A collapsed gutter removes the animals, not the sidebar vignette. */
  & .chat-surface {
    --pasture-room:clamp(0px,calc((100% - var(--chat-content-max-width,760px)) / 2 - 9px),170px);
    --pasture-tint:linear-gradient(90deg,transparent,#fffef8db 22%,#fffef8db 78%,transparent);
    background:
      var(--pasture-flowers) center bottom/220px 54px repeat-x,
      var(--pasture-sheep) left 4px bottom 3px/var(--pasture-room) auto no-repeat,
      var(--pasture-wolf) right 4px bottom 1px/var(--pasture-room) auto no-repeat,
      var(--pasture-tint),var(--pasture-hills) center bottom/100% clamp(125px,26vh,255px) no-repeat,
      var(--pasture-clouds) 15% 8%/600px 130px repeat-x,
      linear-gradient(#c7f1ff,#f7fdfa 38%,#fffef4 80%);
  }
  & .chat-surface .thread-scroll { background:transparent; }
  & .chat-surface:has(.empty-hero) { --pasture-room:0px; --pasture-tint:linear-gradient(transparent,transparent); }
  & .empty-hero-icon {
    width:min(100%,390px); height:clamp(84px,18vh,150px); justify-content:space-between;
    background:var(--pasture-bell) center 32%/13% auto no-repeat;
  }
  & .empty-hero-icon > .home-mascot-logo { display:none; }
  & .empty-hero-icon::before, & .empty-hero-icon::after {
    content:''; flex:none; width:43%; height:100%; pointer-events:none;
    background:var(--pasture-flowers) center bottom/100% 26% no-repeat,
      var(--pasture-sheep) center bottom/contain no-repeat;
    border-radius:0 0 24px 24px;
  }
  & .empty-hero-icon::after { background-image:var(--pasture-flowers),var(--pasture-wolf); height:92%; align-self:flex-end; }
  & .empty-hero h1 { text-shadow:0 1px 2px white; }
  & .message-row.user .message-bubble { color:#143e46; background:#d7f4ff; border-radius:18px 18px 5px 18px; box-shadow:inset 0 0 0 1px #8bcada,0 2px #79b6c633; }
  & .prose-chat blockquote { background:#fff6cc; color:#5c421b; border-left:4px solid #dda42d; border-radius:4px 12px 12px 4px; }
  & .prose-chat th { color:#194734; background:#d3eedb; }
  & .prose-chat a { color:#075f96; text-decoration:underline; text-underline-offset:3px; }
  & .tool-row .tool-row-state { color:var(--wool-ink); }
  & .tool-row .tool-row-state-dot { background:var(--wool-ink); }
  & .composer-toolbar { border-top:1px dashed #abd6c5; }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn) {
    border-radius:14px 14px 14px 5px !important; background:#f0fbed; box-shadow:inset 0 0 0 1px #9aca86,0 2px #b5da9c;
  }
  & .composer-toolbar .send-btn:enabled { background:#ffe173; color:#603b13; border-radius:50%; box-shadow:inset 0 0 0 2px #9f671a,0 2px #aa762a; }
  & .composer-toolbar .send-btn:enabled:hover { background:#ffcf34; }
  & .composer-toolbar .send-btn:enabled:active { box-shadow:inset 0 2px 4px #88551d88; }
  & .sidebar-list-label::before, & .settings-section-title::before {
    content:''; display:inline-block; vertical-align:middle; width:18px; height:18px; margin-inline-end:4px;
    background:var(--pasture-bell) center/contain no-repeat; pointer-events:none;
  }
  & .settings-section-title::before { background-image:var(--pasture-cap); width:24px; }
  @media (max-height:560px) {
    & .sidebar-primary-nav::before { display:none; }
    & .sidebar-primary-nav { gap:1px; }
    & .empty-hero-icon { height:68px; width:min(100%,225px); }
    & .chat-surface { --pasture-room:0px; }
  }
}`,
  },
};
