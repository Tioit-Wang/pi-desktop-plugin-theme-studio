import { art } from './tidal-art.mjs';
import { controls } from './tidal-controls.mjs';

// 白沙浅湾 · 马尔代夫 — a bright Indian Ocean island: sky-blue and sea-blue
// gradients over coral-white sand, original inline SVG island scenes (far
// islands, stilted water villas, leaning palms, lagoon bands), porcelain and
// sea-glass rounded controls, sand-gold / coral accents and deep-sea navy ink.
// Artwork is static inline SVG; nothing animates at rest or leaves the package.
// Every token stays inside auditDesign's contrast gates.

const toolStates = { running: 'warning', success: 'success', error: 'error', denied: 'purple', skipped: 'text-muted' };
const shared = {
  panel: {
    'border-radius': '18px', border: '1px solid #0b5b8026',
    background: 'linear-gradient(180deg,#fffffffa,#f3fafdf7)',
    'box-shadow': 'inset 0 1px #ffffff, 0 22px 54px -18px #0b3b5240, 0 2px 8px #0b3b5214',
  },
  tool: {
    'border-radius': '16px', background: 'linear-gradient(180deg,#ffffff,#f5fbfd)',
    'box-shadow': 'inset 0 0 0 1px #0b5b801f, inset 3px 0 var(--tide-status, var(--ds-info)), 0 4px 14px -8px #0b3b5233',
  },
};

export const tidal = {
  id: 'tidal', label: '白沙浅湾 · 马尔代夫', schemaVersion: 2, builtin: true, base: 'light',
  sidebarImage: { on: false, kind: 'none' }, regions: {},
  tokens: {
    'bg-primary': '#f8fbfc', 'bg-secondary': '#eef7fb', 'bg-tertiary': '#e2f1f8', 'bg-inset': '#eaf4f9',
    'bg-under': '#dceef5', 'bg-dock': '#f1f8fb', 'bg-dock-raised': '#ffffff',
    'bg-elevated': '#ffffffe0', 'bg-elevated-opaque': '#ffffff', 'bg-elevated-primary': '#fffffff5',
    'bg-hover': '#0b6a9414', 'bg-active': '#0b6a9426', 'bg-composer': '#ffffff', 'bg-chip': '#0b6a940f',
    'bg-sidebar': '#e7f5fb',
    'text-primary': '#0b2c44', 'text-secondary': '#1e4962', 'text-muted': '#3b6079', 'text-faint': '#5f8194',
    tile: '#0b6a940d', 'tile-hover': '#0b6a9429', 'tile-deep': '#0b6a9433', raised: '#ffffff',
    'border-default': '#0b5b8030', 'border-subtle': '#0b5b801c', 'border-strong': '#0b5b8052',
    accent: '#0b6a94', 'accent-hover': '#085578', 'accent-soft': '#2f7f9f', focus: '#0b5f88',
    success: '#0f7a5a', warning: '#a05a12', error: '#b93a34', info: '#14648c', purple: '#6e49b8',
    'switch-track-off': '#0b2c4429', 'switch-track-off-hover': '#0b2c443d', 'switch-ring-off': '#0b2c4452',
    'switch-knob-off': '#ffffff', 'switch-knob-on': '#ffffff',
    'settings-field-bg': '#ffffff', 'settings-nav-active': '#d9eff9', 'settings-rail-bg': '#eef8fc',
    'field-inset-bg': '#f1f9fc', 'field-inset-focus-bg': '#ffffff', 'placeholder-ink': '#51768b',
    scrim: '#0b2c4466', 'modal-veil': '#0b2c4459',
    'tool-row-bg': '#ffffff', 'code-head-bg': '#e6f4fa', 'code-hover-bg': '#d9eef8',
    'thinking-code-bg': '#f4f9fc', 'mermaid-canvas': '#ffffff', 'prose-kbd-fg': '#114463',
    'send-disabled-bg': '#dbe8ef', 'send-disabled-fg': '#587c91',
    'raised-shadow': '0 1px 2px #0b3b521f, 0 0 0 1px #0b5b8021',
    'shadow-dialog': '0 28px 70px -22px #0b3b5247, 0 0 0 1px #0b5b8026',
    'elevation-stroke': '0 0 0 1px #0b5b8024',
    'shadow-composer': '0 14px 34px -16px #0b3b5247, 0 0 0 1px #0b6a9429',
    'composer-radius': '24px', 'composer-radius-lg': '28px',
  },
  variables: {
    '--tide': '#70e3cf', '--tide-lagoon': '#70e3cf', '--tide-sky': '#a9dbf7', '--tide-sea': '#1b86b0',
    '--tide-deep': '#0b6187', '--tide-sand': '#f3e2c3', '--tide-gold': '#e9b45e', '--tide-coral': '#ef8a72',
    '--tide-ink': '#0b2c44', '--tide-shell': '#fffdf8', '--tide-mist': '#eaf6fb',
    '--tide-scene': art.scene, '--tide-shore': art.shore, '--tide-banner': art.banner,
    '--tide-rule': art.rule, '--tide-marker': art.marker,
    '--tide-display': '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", "Noto Serif SC", "Source Han Serif SC", "Songti SC", STSong, "SimSun", Georgia, serif',
    '--tide-read': '"Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Microsoft YaHei UI", "Noto Sans CJK SC", sans-serif',
    '--tide-mono': '"JetBrains Mono", "Cascadia Mono", SFMono-Regular, Consolas, "Noto Sans Mono CJK SC", monospace',
    '--tide-focus-ring': '0 0 0 2px #f8fbfc, 0 0 0 4px #0b6a94',
  },
  shared,
  components: [
    { id: 'sidebar', styles: { background: 'linear-gradient(180deg,#d7effc 0%,#e7f6fd 24%,#d5eef8 52%,#dff3f1 76%,#f9edd4 100%)', 'box-shadow': 'inset -1px 0 #0b5b8024' } },
    { id: 'sidebar.nav', styles: { color: 'var(--ds-text-secondary)', 'border-radius': '13px', 'font-weight': '500', 'letter-spacing': '.01em' } },
    { id: 'sidebar.nav', states: ['hover'], styles: { background: 'linear-gradient(90deg,#ffffffb3,#ffffff80)', color: 'var(--ds-text-primary)', 'box-shadow': 'inset 0 0 0 1px #0b5b8021' } },
    { id: 'sidebar.nav', states: ['selected'], styles: { background: 'linear-gradient(90deg,#ffffff,#f0fbff)', color: 'var(--ds-text-primary)', 'box-shadow': 'inset 3px 0 var(--ds-accent), inset 0 0 0 1px #0b5b802e' } },
    { id: 'sidebar.nav', states: ['disabled'], styles: { color: 'var(--ds-text-faint)', background: 'transparent', 'box-shadow': 'none' } },
    { id: 'sidebar.session', styles: { 'border-radius': '12px', margin: '1px 0' } },
    { id: 'sidebar.session', states: ['hover'], styles: { background: '#ffffff99' } },
    { id: 'sidebar.session', states: ['selected'], styles: { background: 'linear-gradient(90deg,#ffffff,#f0fbff)', 'box-shadow': 'inset 3px 0 var(--ds-accent), inset 0 0 0 1px #0b5b8026' } },
    { id: 'sidebar.session', states: ['running'], styles: { background: 'linear-gradient(90deg,#fff3dc,#fffdf600)', 'box-shadow': 'inset 2px 0 var(--ds-warning)' } },
    { id: 'sidebar.session', states: ['archived'], styles: { opacity: '.56' } },
    { id: 'conversation', styles: { background: 'linear-gradient(180deg,#fffffff2,#f1fafde6)', 'box-shadow': 'inset 0 -1px #0b5b8024' } },
    { id: 'titlebar', styles: { background: 'linear-gradient(180deg,#fffffff2,#f3fafde0)', 'box-shadow': 'inset 0 -1px #0b5b8024, inset 0 1px #ffffff' } },
    { id: 'status', styles: { background: 'linear-gradient(180deg,#eef7fb,#e4f1f7)', color: '#2b556d', 'font-family': 'var(--tide-mono)', 'font-size': 'var(--text-2xs)' } },
    { id: 'chat.tool', shared: 'tool', styles: { margin: '7px 0', padding: '2px 9px 2px 11px', '--tide-status': 'var(--ds-info)' } },
    ...Object.entries(toolStates).map(([state, tone]) => ({ id: 'chat.tool', states: [state], styles: { '--tide-status': `var(--ds-${tone})` } })),
    { id: 'chat.tool.header', styles: { 'border-radius': '12px' } },
    { id: 'chat.tool.header', states: ['hover'], styles: { background: '#0b6a9410' } },
    { id: 'chat.tool.header', states: ['expanded'], styles: { background: '#0b6a9412' } },
    { id: 'chat.tool.content', styles: { background: '#e9f4fa', 'border-radius': '12px', 'box-shadow': 'inset 0 0 0 1px #0b5b801c', padding: '8px 11px', margin: '2px 0 4px' } },
    ...Object.entries(toolStates).map(([state, tone]) => ({ id: 'chat.tool.status', states: [state], styles: { color: `var(--ds-${tone})` } })),
    { id: 'chat.message.user', styles: { color: 'var(--ds-text-primary)' } },
    { id: 'chat.message.assistant', styles: { color: '#123449' } },
    { id: 'composer', styles: { background: 'linear-gradient(180deg,#ffffffee,#f5fcffef)', border: '1px solid #0b5b8030', 'box-shadow': '0 16px 36px -16px #0b3b5259, 0 2px 6px #0b3b5214, inset 0 1px #ffffff' } },
    { id: 'composer', states: ['focus'], styles: { 'border-color': '#0b6a9480', 'box-shadow': '0 0 0 4px #0b6a941f, 0 16px 36px -16px #0b3b5259, inset 0 1px #ffffff' } },
    { id: 'composer', states: ['disabled'], styles: { opacity: '.7' } },
    { id: 'composer.input', styles: { color: 'var(--ds-text-primary)', 'caret-color': 'var(--ds-accent)' } },
    { id: 'composer.send', styles: { background: 'linear-gradient(145deg,#1197c6,#0a5f88)', color: 'var(--ds-bg-primary)', 'box-shadow': '0 6px 16px -6px #0b6a9473, inset 0 1px #ffffff59' } },
    { id: 'composer.send', states: ['hover'], styles: { background: 'linear-gradient(145deg,#0d88b5,#084f72)' } },
    { id: 'composer.send', states: ['active'], styles: { background: '#0a5f88', 'box-shadow': 'inset 0 2px 5px #03293d' } },
    { id: 'composer.send', states: ['disabled'], styles: { background: 'var(--ds-send-disabled-bg)', color: 'var(--ds-send-disabled-fg)', 'box-shadow': 'inset 0 0 0 1px #0b5b801f' } },
    { id: 'markdown', styles: { 'font-family': 'var(--font-reply)', color: '#123449' } },
    { id: 'code', styles: { background: '#edf7fb', 'border-radius': '16px', 'box-shadow': 'inset 0 0 0 1px #0b5b8022, 0 10px 24px -14px #0b3b524d' } },
    { id: 'button', styles: { 'border-radius': '12px', 'font-weight': '500', 'letter-spacing': '.01em' } },
    { id: 'menu', shared: 'panel', styles: { background: 'linear-gradient(180deg,#fffffff7,#f4fbfff5)' } },
    { id: 'menu.item', styles: { 'border-radius': '10px' } },
    { id: 'menu.item', states: ['hover'], styles: { background: '#0b6a9412', color: '#062a44' } },
    { id: 'menu.item', states: ['checked'], styles: { color: 'var(--ds-accent)', 'font-weight': '600' } },
    { id: 'menu.item', states: ['disabled'], styles: { color: 'var(--ds-text-faint)', background: 'transparent' } },
    { id: 'dialog', shared: 'panel', styles: { 'border-radius': '22px', background: 'linear-gradient(180deg,#ffffff,#f2fafd)' } },
    { id: 'notification', shared: 'panel', styles: { 'border-radius': '16px', background: 'linear-gradient(180deg,#fffffffa,#f3fafdf7)' } },
    { id: 'thinking', styles: { background: '#f2f9fc', color: '#3a5f76' } },
    { id: 'workspace', styles: { background: 'linear-gradient(180deg,#f1f9fc,#e9f5f9)' } },
    { id: 'settings.toggle', styles: { background: '#d7e6ee', 'box-shadow': 'inset 0 1px 2px #0b3b5224, inset 0 0 0 1px #0b5b8024' } },
    { id: 'settings.toggle', states: ['checked'], styles: { background: 'linear-gradient(90deg,#0d84b1,#1197c6)', 'box-shadow': 'inset 0 0 0 1px #0b5b8033, 0 2px 8px #0b6a9433' } },
  ],
  files: {
    'tide.css': `:root[data-theme="light"] {
  --font-sans: "Avenir Next", "Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif;
  --font-reply: "Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Microsoft YaHei UI", "Noto Sans CJK SC", sans-serif;
  --font-mono: "JetBrains Mono", "Cascadia Mono", SFMono-Regular, Consolas, "Noto Sans Mono CJK SC", monospace;

  /* Shared island variables (also declared on the theme root by the variables map). */
  --tide: #70e3cf;
  --tide-art: ${art.banner};

  accent-color: #0b6a94;

  /* ── Lagoon surface: sky wash, sun glow, painted shore ─────────────── */
  & :is(.main-pane,.route-page) { background-color: #f8fbfc; }
  & .chat-surface {
    --tide-veil: transparent;
    background-color: #f8fbfc;
    background-image: linear-gradient(var(--tide-veil),var(--tide-veil)), var(--tide-shore), radial-gradient(72% 46% at 86% -8%, #ffe6b357 0%, transparent 62%), linear-gradient(180deg,#e9f7fd 0%,#f5fbfd 30%,#f9fcfc 64%,#ecf8f7 100%);
    background-size: 100% 100%, 100% auto, 100% 100%, 100% 100%;
    background-position: 0 0, center bottom, 0 0, 0 0;
    background-repeat: no-repeat;
  }
  /* Keep the shore legible at the edges, with a soft wash only under reading text. */
  & .chat-surface:has(> .session-panes) {
    background-image: linear-gradient(90deg,transparent,#f8fbfc80 18%,#f8fbfc80 82%,transparent),var(--tide-shore),
      radial-gradient(72% 46% at 86% -8%,#ffe6b357,transparent 62%),linear-gradient(#d6f1ff,#f6fcff 38%,#f9fcfc 63%,#b6edf0);
  }
  & :is(.thread-scroll,.thread-wrap,.session-pane) { background: transparent; }
  & ::selection { color: #052a40; background: #9fe9f0; }
  & ::-webkit-scrollbar { width: 7px; height: 7px; }
  & ::-webkit-scrollbar-track { background: transparent; }
  & ::-webkit-scrollbar-thumb { border: 1px solid transparent; border-radius: 999px; background-clip: content-box; }
  & :hover::-webkit-scrollbar-thumb, & :focus-within::-webkit-scrollbar-thumb, & [data-scrolling]::-webkit-scrollbar-thumb { background: #0b6a9452; background-clip: content-box; }
  & ::-webkit-scrollbar-thumb:hover, & ::-webkit-scrollbar-thumb:active { background: #0b6a948a; background-clip: content-box; }

  /* ── Sidebar: sky above, sand below, postcard on top ───────────────── */
  & .sidebar.sidebar-surface, & .sidebar-rail.sidebar-rail {
    background-color: #e7f5fb;
    background-image: var(--tide-banner), radial-gradient(90% 32% at 84% 0%, #fff3d6b8 0%, transparent 70%), linear-gradient(180deg,#d7effc 0%,#e7f6fd 22%,#d5eef8 50%,#dff3f1 76%,#f9edd4 100%);
    background-size: 100% auto, 100% 100%, 100% 100%;
    background-position: center bottom, 0 0, 0 0;
    background-repeat: no-repeat;
    box-shadow: inset -1px 0 #0b5b8024;
  }
  & .sidebar-header { background: #ffffffb8; backdrop-filter: blur(16px) saturate(1.25); box-shadow: inset 0 1px #ffffff, inset 0 -1px #0b5b801f; }
  & .sidebar-body { background: transparent; }
  & .brand { color: #0b3f5e; font-family: var(--tide-display); font-weight: 600; letter-spacing: .03em; }
  & .brand-logo { color: #0e7aa3; }
  & .sidebar-primary-nav { gap: 4px; padding-top: 8px; }
  & .sidebar-primary-nav::before {
    content: ""; display: block; flex: none; height: 64px; margin: 2px 4px 8px; border-radius: 16px; pointer-events: none;
    background: var(--tide-banner) center / cover no-repeat;
    box-shadow: inset 0 0 0 1px #ffffffa6, 0 0 0 1px #0b5b8026, 0 8px 18px #0b3b521f;
  }
  @media (max-height: 580px) {
    & .sidebar-primary-nav::before { height: 50px; margin-bottom: 4px; }
  }
  @media (max-height: 470px) {
    & .sidebar-primary-nav::before { display: none; }
  }
  & .sidebar-primary-item { border-radius: 13px; }
  & .sidebar-primary-item:not([data-nav="new-task"]):hover { background: #ffffff9e; box-shadow: inset 0 0 0 1px #0b5b801c; }
  & .sidebar-primary-item[data-nav="new-task"] { background: linear-gradient(135deg,#e2f5fd,#ffffff); box-shadow: inset 0 0 0 1px #0b6a9438, 0 2px 8px #0b3b5214; }
  & .sidebar-primary-item[data-nav="new-task"]:hover { background: linear-gradient(135deg,#eaf8fe,#ffffff); box-shadow: inset 0 0 0 1px #0b6a9459, 0 3px 10px #0b3b521f; }
  & .sidebar-primary-item[data-nav="new-task"]::after {
    content: ""; width: 13px; height: 13px; margin-left: auto; flex: none;
    background: var(--tide-marker) center / contain no-repeat;
  }
  & .sidebar-primary-item:is(:hover,.active) > svg { color: #0b6a94; }
  & .sidebar-primary-item.active { background: linear-gradient(90deg,#ffffff,#f0fbff); box-shadow: inset 3px 0 var(--ds-accent), inset 0 0 0 1px #0b5b802e, 0 3px 10px #0b3b521c; }
  & :is(.sidebar-list-label,.sidebar-session-group-title) { color: #12557a; font-family: var(--tide-display); font-weight: 600; letter-spacing: .05em; }
  & .sidebar-list-disclosure:hover .sidebar-list-label { color: #0b3f5e; }
  & .sidebar-session-group-header { border-radius: 12px; background: #ffffff5c; box-shadow: inset 0 -1px #0b5b801a; }
  & .sidebar-session-group-header:hover { background: #ffffffa6; }
  & .sidebar-session-group-title svg { color: #0b6a94; }
  & :is(.sidebar-session-group-add,.thread-item-more) { color: #3f6f88; border-radius: 8px; }
  & .thread-item { border-radius: 12px; }
  & .thread-item:hover { background: #ffffff85; box-shadow: inset 0 0 0 1px #0b5b8017; }
  & .thread-item-title { color: var(--ds-text-secondary); letter-spacing: .004em; }
  & .thread-item:hover .thread-item-title { color: var(--ds-text-primary); }
  & .thread-item:is(.active,.selected) { background: linear-gradient(90deg,#ffffff,#f2fbff); box-shadow: inset 3px 0 var(--ds-accent), inset 0 0 0 1px #0b5b8026, 0 3px 10px #0b3b5214; }
  & .thread-item:is(.active,.selected) .thread-item-title { color: var(--ds-text-primary); font-weight: 600; }
  & .thread-item.archived .thread-item-main { opacity: .56; }
  & .thread-item-last-reply { color: #3d667e; }
  & .thread-item-status { color: #4a7089; }
  & .thread-item-status.running::before { background: var(--ds-warning); box-shadow: 0 0 0 3px #a05a1224; }
  & .thread-item-status.permission::before { background: var(--ds-purple); box-shadow: 0 0 0 3px #6e49b826; }
  & .thread-item-status.selected::before { background: var(--ds-accent); box-shadow: 0 0 0 3px #0b6a9426; }
  & .thread-item-status.completed { color: var(--ds-success); background: #0f7a5a1f; }
  & .thread-item-status.failed { color: var(--ds-error); background: #b93a341c; }
  & .sidebar-footer { background: linear-gradient(180deg,#ffffff2e,#ffffffc4); backdrop-filter: blur(12px); box-shadow: inset 0 1px #ffffffcc, inset 0 -1px #0b5b8014; }
  & .footer-settings { border-radius: 12px; }
  & .footer-build { color: #3d667e; font-family: var(--font-mono); font-size: var(--text-2xs); }
  & .project-run-badge-dot, & .project-run-pip::before { background: var(--ds-warning); }

  /* ── Title bars: frosted sea-glass strips ──────────────────────────── */
  & :is(.conversation-topbar,.main-titlebar) { background: linear-gradient(180deg,#fffffff2,#f4fbfee6); backdrop-filter: blur(18px) saturate(1.2); box-shadow: inset 0 1px #ffffff, inset 0 -1px #0b5b8021; }
  & .conversation-topbar :is(.ct-title,.ct-title-trigger) { font-family: var(--tide-display); font-weight: 600; letter-spacing: .01em; color: #0b2c44; }
  & .conversation-topbar .ct-project { color: #456f87; letter-spacing: .02em; }
  & .conversation-topbar :is(.ct-project-trigger:hover,.ct-project-trigger[aria-expanded="true"],.ct-title-trigger:hover,.ct-back:hover) { background: #0b6a9412; color: #0b3f5e; }
  & .conversation-topbar .ct-icon-btn { color: #35627a; border-radius: 10px; }
  & .conversation-topbar .ct-icon-btn:hover:not(:disabled) { background: #0b6a9414; color: #0b2c44; }
  & .conversation-topbar .ct-sep { color: #a9c6d4; }
  & .app-work-panel-toggle { color: #35627a; border-radius: 10px; }
  & .app-work-panel-toggle:hover:not(:disabled) { background: #0b6a9414; color: #0b2c44; }

  /* ── Home: island postcard ─────────────────────────────────────────── */
  & .empty-hero { gap: 14px; }
  & .empty-hero-icon {
    width: min(420px, 100%); height: 176px; border-radius: 26px;
    background: var(--tide-scene) center / cover no-repeat;
    box-shadow: 0 0 0 1px #0b5b8026, 0 18px 40px -18px #0b3b5259, inset 0 0 0 1px #ffffff66;
  }
  & .empty-hero-icon > .home-mascot-logo { display: none; }
  & .empty-hero h1 { color: #0b2c44; font-family: var(--tide-display); font-size: calc(var(--text-2xl) * 1.06); font-weight: 600; line-height: 1.2; letter-spacing: .012em; }
  & .empty-hero::after { content: ""; width: 190px; height: 16px; flex: none; margin-top: -4px; background: var(--tide-rule) center / contain no-repeat; pointer-events: none; }
  & .empty-hero .project-underline-name { color: #0b6a94; }
  & .empty-hero p { color: var(--ds-text-secondary); }

  /* ── Replies and prose ─────────────────────────────────────────────── */
  & .message-row.user .message-bubble:not(:has(.message-edit)) {
    color: #0b2c44;
    background: linear-gradient(135deg,#ffffff 0%,#eef8fd 60%,#e4f4fa 100%);
    border-radius: 20px 20px 8px 20px;
    box-shadow: inset 0 0 0 1px #0b5b8026, inset 0 1px #ffffff, 0 10px 22px -12px #0b3b5240;
  }
  & .message-row.user .message-bubble:has(.message-edit) { background: #ffffff; border-radius: 16px; box-shadow: inset 0 0 0 1px #0b6a9459, 0 0 0 3px #0b6a9414; }
  & .message-edit-input { color: #0b2c44; caret-color: var(--ds-accent); }
  & .message-row.assistant .message-bubble { color: #123449; }
  & .prose-chat { font-family: var(--font-reply); font-size: var(--text-base); line-height: var(--leading-prose); letter-spacing: .004em; color: #123449; }
  & .prose-chat :is(h1,h2,h3) { color: #0b2c44; font-family: var(--tide-display); font-weight: 600; letter-spacing: .01em; }
  & .prose-chat h1 { color: #0b4f73; }
  & .prose-chat h2 { padding-bottom: 5px; border-bottom: 1px solid #0b6a9426; }
  & .prose-chat h4 { color: #234c64; font-weight: 600; letter-spacing: .01em; }
  & .prose-chat strong { color: #072338; }
  & .prose-chat em { color: #24475d; }
  & .prose-chat a { color: #0b6391; text-decoration: underline; text-decoration-color: #0b63918c; text-decoration-thickness: 1px; text-underline-offset: .22em; }
  & .prose-chat a:hover { color: #084d73; text-decoration-color: currentColor; }
  & .prose-chat blockquote { border-inline-start: 3px solid #f0b552; border-radius: 4px 12px 12px 4px; background: linear-gradient(90deg,#f7e7c166,#ffffff00); color: #234a60; }
  & .prose-chat th { background: linear-gradient(180deg,#e9f5fb,#ddeff8); color: #0d4767; letter-spacing: .05em; }
  & .prose-chat tbody tr:nth-child(even) td { background: #0b6a9408; }
  & .prose-chat :is(ul,ol) > li::marker { color: #d9745f; }
  & .prose-chat code { background: #e2f0f8; color: #0a4c70; border-radius: 6px; }
  & .prose-chat kbd { color: var(--ds-prose-kbd-fg); }
  & .prose-chat pre { background: #edf7fb; color: #12384f; border-radius: 16px; box-shadow: inset 0 0 0 1px #0b5b8022, 0 8px 20px -12px #0b3b5240; }
  & .prose-chat pre code { background: transparent; color: inherit; }
  & .thinking-prose { color: #3a5f76; }
  & .thinking-excerpt { color: #52758a; }

  /* ── Code cards: sea-glass paper ───────────────────────────────────── */
  & .code-block { background: #edf7fb; border-radius: 16px; box-shadow: inset 0 0 0 1px #0b5b8022, 0 10px 24px -14px #0b3b524d; }
  & .code-block-head { background: linear-gradient(180deg,#e6f4fa,#d9eef8); box-shadow: inset 0 -1px #0b5b801f; }
  & .code-block-lang { color: #0d6189; font-family: var(--font-mono); letter-spacing: .08em; font-size: var(--text-2xs); text-transform: uppercase; }
  & .code-block .code-copy-btn { color: #356880; border-radius: 8px; }
  & .code-block .code-copy-btn:hover { color: #0b3f5e; background: #0b6a9414; }
  & .code-block .code-copy-btn.copied { color: var(--ds-success); }
  & .code-block .code-copy-btn:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: -2px; }

  /* ── Tool rows: porcelain slips with a status ribbon ───────────────── */
  & .tool-row { --tide-status: var(--ds-info); }
  & .tool-row.status-running, & .tool-row.outcome-running, & .tool-row.outcome-creating, & .tool-row:has(> .tool-row-head .tool-row-state.is-running) { --tide-status: var(--ds-warning); }
  & .tool-row.status-success, & .tool-row.outcome-completed, & .tool-row:has(> .tool-row-head .tool-row-state.is-done) { --tide-status: var(--ds-success); }
  & .tool-row.status-error, & .tool-row.outcome-failed, & .tool-row:has(> .tool-row-head .tool-row-state.is-error) { --tide-status: var(--ds-error); }
  & .tool-row.status-denied, & .tool-row.outcome-denied, & .tool-row:has(> .tool-row-head .tool-row-state.is-denied) { --tide-status: var(--ds-purple); }
  & .tool-row.status-skipped, & .tool-row.outcome-aborted, & .tool-row.outcome-timed-out { --tide-status: var(--ds-text-muted); }
  & .tool-row.thinking { --tide-status: var(--ds-purple); background: linear-gradient(180deg,#fbf9ff,#f4f8fd); }
  & .tool-row .tool-row-icon { color: var(--tide-status); }
  & .tool-row .tool-row-name { color: #0b2c44; font-weight: 500; letter-spacing: .008em; }
  & .tool-row .tool-row-header:hover .tool-row-name { color: #062a44; }
  & .tool-row .tool-row-summary { color: #436b82; font-family: var(--font-mono); font-size: var(--text-xs-plus); }
  & .tool-row .tool-row-state, & .tool-row .tool-row-status { color: var(--tide-status); font-family: var(--font-mono); font-size: var(--text-2xs); letter-spacing: .03em; font-variant-numeric: tabular-nums; }
  & .tool-row .tool-row-state-dot { width: 8px; height: 8px; border-radius: 999px; background: var(--tide-status); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tide-status) 20%, transparent); }
  & .tool-row .tool-row-state.is-running .tool-row-state-dot { background: var(--ds-warning); }
  & .tool-row .tool-row-state.is-done .tool-row-state-dot { background: var(--ds-success); }
  & .tool-row .tool-row-state.is-error .tool-row-state-dot { background: var(--ds-error); }
  & .tool-row .tool-row-state.is-denied .tool-row-state-dot { background: var(--ds-purple); }
  & .tool-row .tool-row-header:hover { background: #0b6a9410; color: #062a44; }
  & .tool-row.open > .tool-row-header, & .tool-row.open > .tool-row-head, & .tool-row.open > .tool-row-head > .tool-row-header { background: #e3f3fb; border-radius: 12px; }
  & .tool-row .tool-row-head-copy:hover, & .tool-row .tool-row-head-copy.copied { background: #0b6a9414; color: #0a5a80; }
  & .tool-row .tool-row-caret { color: #5b7f94; }
  & .tool-row .tool-spinner { border-color: #0b6a9433; border-top-color: var(--ds-warning); }
  & .tool-row:not(.subagent-topology-node) > .tool-row-body { margin: 2px 0 4px; padding: 8px 11px; }
  & .tool-row .tool-row-body { color: #274c63; }
  & .tool-row .tool-row-body pre, & .tool-row .tool-row-content pre { background: #e8f4fa; color: #123a52; border-radius: 10px; box-shadow: inset 0 0 0 1px #0b5b801c; }
  & .tool-row .tool-chip { background: #dceff8; color: #15506e; border-radius: 7px; }
  & .tool-row .tool-row-state.is-error, & .tool-row .tool-row-status.error { color: var(--ds-error); }

  /* ── Message metadata ──────────────────────────────────────────────── */
  & .message-timestamp { color: #52768b; font-family: var(--font-mono); font-size: var(--text-2xs); letter-spacing: .02em; font-variant-numeric: tabular-nums; }
  & .message-row.user .message-timestamp { color: #4d7389; }
  & .message-meta-chip { background: #ffffffa6; color: #36617a; border-radius: 999px; font-size: var(--text-2xs); letter-spacing: .02em; box-shadow: inset 0 0 0 1px #0b5b801f; }
  & .message-meta-chip.model { color: #0d5f86; background: #e4f4fb; font-family: var(--font-mono); }
  & .message-actions .copy-btn { border-radius: 9px; }
  & .message-error { background: #fff1ef; border-radius: 16px; box-shadow: inset 0 0 0 1px #b93a3440; }
  & :is(.asktool-card,.permission-card,.plan-approval-bar) { background: linear-gradient(180deg,#ffffff,#f3fafd); border-radius: 16px; box-shadow: inset 0 0 0 1px #0b5b8026, 0 8px 20px -12px #0b3b5240; }
  & :is(.asktool-option,.permission-card-actions button):hover { background: #e7f5fc; border-radius: 10px; }

  /* ── Composer: porcelain input with a lagoon send button ───────────── */
  & .composer-shell { border: 1px solid #0b5b8030; background: linear-gradient(180deg,#ffffffee,#f5fcffef); backdrop-filter: blur(14px) saturate(1.2); box-shadow: 0 16px 36px -16px #0b3b5259, 0 2px 6px #0b3b5214, inset 0 1px #ffffff; }
  & .composer-shell:focus-within { border-color: #0b6a9480; box-shadow: 0 0 0 4px #0b6a941f, 0 16px 36px -16px #0b3b5259, inset 0 1px #ffffff; }
  & .composer-input-wrap { border-radius: calc(var(--ds-composer-radius, 24px) - 1px) calc(var(--ds-composer-radius, 24px) - 1px) 0 0; background: linear-gradient(180deg,#0b6a9408, transparent 32px); }
  & .composer-toolbar { padding: 6px 10px 10px; }
  & .send-btn:enabled { color: var(--ds-bg-primary); background: linear-gradient(145deg,#1197c6,#0a5f88); box-shadow: 0 6px 16px -6px #0b6a9473, inset 0 1px #ffffff59; }
  & .send-btn:enabled:hover { opacity: 1; outline: 2px solid #0b6a9440; outline-offset: 2px; }
  & .send-btn:enabled:active { transform: scale(.95); box-shadow: inset 0 2px 5px #03293d; }
  & .send-btn:disabled { background: #dbe8ef; color: #587c91; box-shadow: inset 0 0 0 1px #0b5b801f; }
  & .send-btn:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
  & .stop-btn { background: #fdeee9; color: #9c3f2b; box-shadow: inset 0 0 0 1px #e08a7438; }
  & .stop-btn:hover { background: #fbded6; }

  /* ── Work panel and status bar ─────────────────────────────────────── */
  & :is(.work-panel,.work-panel-main) { background: linear-gradient(180deg,#f1f9fc,#e9f5f9); }
  & .work-panel-header { background: linear-gradient(180deg,#ffffffd9,#eaf6fb); box-shadow: inset 0 -1px #0b5b8021; }
  & .work-panel-tab { border-radius: 10px; color: #456f87; }
  & .work-panel-tab:hover { background: #ffffff99; color: #0b3f5e; }
  & .work-panel-tab.active { background: #ffffffd9; color: #0b2c44; box-shadow: inset 0 -2px var(--ds-accent), inset 0 0 0 1px #0b5b8021; }
  & .work-panel-tab-label { letter-spacing: .01em; }
  & .work-panel-tab-button:focus-visible, & .work-panel-tab-close:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: -2px; }
  & .work-panel-body { background: transparent; }
  & .work-tab-empty-icon { color: #0b6a94; }
  & .work-tab-empty-title { font-family: var(--tide-display); color: #0b3b56; }
  & .work-tab-empty-body { color: #456f87; }
  & .jump-latest-btn { background: #ffffffe6; color: #0b5a80; border: 1px solid #0b6a9433; box-shadow: 0 6px 18px -8px #0b3b5247; }
  & .jump-latest-btn:hover { background: #ffffff; color: #0b3f5e; }
  & .status-bar { background: linear-gradient(180deg,#eef7fb,#e4f1f7); color: #2b556d; box-shadow: inset 0 1px #ffffff, inset 0 2px 0 #ffffff66; font-family: var(--font-mono); font-size: var(--text-2xs); letter-spacing: .02em; }
}`,
    ...controls,
  },
};
