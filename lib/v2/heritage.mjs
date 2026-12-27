import { PRESETS } from '../presets.mjs';
import { art } from './heritage-art.mjs';
import { controls } from './heritage-controls.mjs';

const source = PRESETS.find(theme => theme.id === 'qq-2008');
const { id, base } = source;
const root = `:root[data-theme="${base}"]`;
const selected = { background: 'var(--h-active)', 'box-shadow': 'inset 0 0 0 1px #d79328,inset 0 0 0 2px #fff8ce' };
const sidebar = 'linear-gradient(#65bcf4,#c4edff 136px,#f3fbff 320px,#e5f5ff 92%,#98d1f4)';

export const heritage = [{
    id, label: 'QQ 2008 · 经典水蓝', base, builtin: true, schemaVersion: 2,
    sidebarImage: { on: false, kind: 'none' }, regions: {},
    tokens: {
      ...source.tokens, accent: '#07558f', 'accent-hover': '#07467b', focus: '#06457b',
      'text-primary': '#10293e', 'text-secondary': '#173955', 'text-faint': '#36536e', 'text-muted': '#304c67',
      'bg-inset': '#f3faff', 'bg-primary': '#f6fcff', 'bg-elevated-opaque': '#fff',
      success: '#156334', warning: '#794000', error: '#a31b31', purple: '#703691', info: '#064f83',
    },
    variables: {
      '--h-face': 'Tahoma, SimSun, "Microsoft YaHei UI", "PingFang SC", sans-serif',
      '--h-title': 'Verdana, "Microsoft YaHei UI", "PingFang SC", sans-serif',
      '--h-mono': 'var(--font-mono, Consolas, monospace)', '--h-small': '4px', '--h-panel': '6px',
      '--h-plate': 'linear-gradient(#fff,#ebf8ff 48%,#c9e7fa 50%,#e0f4ff)',
      '--h-active': 'linear-gradient(#fff9df,#ffe499 49%,#ffd376 51%,#fff0ac)',
      '--h-edge': 'inset 0 0 0 1px #699abd,inset 0 0 0 2px white,0 1px 2px #27527733',
      '--h-meter': 'linear-gradient(#c5f9ff,#4dbbfd 45%,#0476c5 50%,#47adf3)',
      '--h-glass': 'linear-gradient(#d1f4ff,#a4e3ff 16%,#86ceff 48%,#67bcf5 50%,#abe6ff)',
    },
    shared: {
      tile: { 'border-radius': 'var(--h-small)', 'box-shadow': 'var(--h-edge)', background: 'var(--h-plate)' },
      panel: { 'border-radius': 'var(--h-panel)', 'box-shadow': 'var(--h-edge)' },
    },
    components: [
      { id: 'sidebar', styles: { background: sidebar, 'box-shadow': 'inset -1px 0 #529acb,inset -2px 0 #fff' } },
      { id: 'sidebar.nav', shared: 'tile', styles: { color: 'var(--ds-text-primary)', 'font-weight': '600' } },
      { id: 'sidebar.session', styles: { 'border-radius': 'var(--h-small)' } },
      ...['sidebar.nav','sidebar.session'].flatMap(id => [
        { id, states: ['hover'], styles: { background: 'linear-gradient(#fff,#c2ebff)', 'box-shadow': 'var(--h-edge)' } },
        { id, states: ['selected'], styles: { ...selected } },
      ]),
      { id: 'chat.tool', shared: 'tile', styles: { '--h-status': 'var(--ds-info)', margin: '6px 0', padding: '4px 9px', 'border-inline-start': '3px solid var(--h-status)' } },
      ...Object.entries({ running: 'warning', success: 'success', error: 'error', denied: 'purple', skipped: 'text-muted' }).map(([state, tone]) =>
        ({ id: 'chat.tool', states: [state], styles: { '--h-status': `var(--ds-${tone})` } })),
      { id: 'chat.message.assistant', styles: { color: 'var(--ds-text-primary)' } },
      { id: 'code', shared: 'panel', styles: { background: 'var(--ds-bg-inset)' } },
      { id: 'composer', shared: 'panel', styles: { background: 'var(--ds-bg-composer)' } },
      { id: 'composer', states: ['focus'], styles: { outline: '2px solid var(--ds-accent)' } },
      { id: 'composer.input', styles: { 'caret-color': 'var(--ds-accent)' } },
      { id: 'menu', shared: 'panel', styles: { background: 'var(--ds-bg-elevated-opaque)' } },
    ],
    files: {
      'landscape.css': `${root} {
  --font-sans: var(--h-face);
  --h-penguin: ${art.penguin};
  --h-foam: ${art.foam};
  --h-water: ${art.water};
  & .chat-surface {
    --h-veil: transparent;
    background: linear-gradient(var(--h-veil),var(--h-veil)),var(--h-foam) right 72% / min(26%,200px) auto no-repeat,
      var(--h-foam) left 91% / min(18%,144px) auto no-repeat,var(--h-water) center bottom / 100% 48% no-repeat,
      linear-gradient(#b8e2ff,#f7fcff 24%,#e5f5ff 64%,#bddef8);
  }
  & .chat-surface:has(> .session-panes) { --h-veil: #ffffffab; }
  & :is(.sidebar,.chat-surface,.settings-shell-full,.composer-input,.conversation-topbar) { font-family: var(--font-sans); }
  & :is(.prose-chat,.message-row.user .message-bubble) { font-family: var(--font-reply,var(--h-face)); font-size: var(--text-base); line-height: var(--leading-prose); }
  & :is(.brand,.sidebar-list-label,.sidebar-session-group-title,.empty-hero h1,.prose-chat h1,.prose-chat h2,.prose-chat h3,.settings-section-title,.settings-page-heading h1,.session-context-heading h2,.usage-details-heading) { color: var(--ds-accent); font-family: var(--h-title); font-weight: 700; }
  & :is(.sidebar-header,.main-titlebar,.conversation-topbar,.session-context-heading) { background: var(--h-glass); box-shadow: inset 0 1px #fff,inset 0 -1px #428fc7,inset 0 -2px #ceefff; }
  & :is(.brand,.ct-title,.ct-title-trigger,.ct-project,.conversation-topbar .ct-icon-btn) { color: #053761; text-shadow: 0 1px #def6ff; }
  & :is(.sidebar-footer,.code-block-head,.status-bar) { background: var(--h-plate); }
  & .empty-hero-icon { background: var(--h-penguin) center / contain no-repeat; }
  & .empty-hero-icon > .home-mascot-logo { visibility: hidden; }
  & .sidebar-primary-nav { gap: 4px; }
  & .sidebar-primary-nav::before {
    content: ''; flex: none; height: clamp(48px,9vh,72px); pointer-events: none;
    background: ${art.profile} 4px center / min(90%,188px,24vh) auto no-repeat,
      var(--h-foam) right center / 68px auto no-repeat,var(--h-water) center bottom / 100% 100% no-repeat;
  }
  @media (max-height: 540px) {
    & .sidebar-primary-nav { gap: 1px; }
    & .sidebar-primary-nav::before { height: 36px; background-size: 104px auto,44px auto,100% 100%; }
  }
  & .sidebar-session-group-header { background: linear-gradient(#fff,#dbf1ff); box-shadow: inset 0 -1px #aacee6,inset 0 1px white; }
  & .sidebar-session-group-header:hover { background: var(--h-active); }
  & .sidebar-session-group-title svg { color: #195882; }
  & .thread-item:not(:has(> .thread-item-status)) > .thread-item-main { background: ${art.boy} 3px center / 15px 15px no-repeat; }
  & .thread-item:nth-child(even):not(:has(> .thread-item-status)) > .thread-item-main { background-image: ${art.girl}; }
  & .thread-item.archived .thread-item-main { filter: grayscale(1); }
  & .thread-item:is(.active,.selected) .thread-item-title { font-weight: 700; color: var(--ds-text-primary); }
  & .thread-item-status:is(.completed,.failed) { box-shadow: inset 0 1px 2px white,0 0 0 1px currentColor; }
}`,
      'history.css': `${root} {
  & .message-row.assistant .message-timestamp, & .message-meta-chip.model { color: #064fa4; font-weight: 700; }
  & .message-row.user .message-timestamp { color: #136833; font-weight: 700; }
  & .message-timestamp { font-family: Tahoma,sans-serif; font-variant-numeric: tabular-nums; font-size: var(--text-sm); }
  & .tool-row-state-dot { box-shadow: inset 1px 1px #fff9,0 0 0 1px #4588b5; }
  & .tool-row:is(.outcome-running,.outcome-creating,:has(> .tool-row-head .tool-row-state.is-running)) { --h-status: var(--ds-warning); }
  & .tool-row:has(> .tool-row-head .tool-row-state.is-done):not(.status-denied,.status-skipped,.status-error) { --h-status: var(--ds-success); }
  & .tool-row:is(.outcome-failed,:has(> .tool-row-head .tool-row-state.is-error)) { --h-status: var(--ds-error); }
  & .tool-row:is(.outcome-denied,:has(> .tool-row-head .tool-row-state.is-denied)) { --h-status: var(--ds-purple); }
  & .tool-row :is(.tool-row-state,.tool-row-status,.tool-row-icon) { color: var(--h-status); }
  & .tool-row :is(.tool-row-state,.tool-row-status) { font-size: var(--text-sm); font-variant-numeric: tabular-nums; }
  & .tool-row .tool-row-state-dot { background: var(--h-status); }
  & .tool-row.open > .tool-row-head { background: var(--h-active); border-radius: var(--h-small); }
  & .tool-row.thinking { border-inline-start-style: dotted; }
  & .message-row.user .message-bubble:not(:has(.message-edit)) { color: var(--ds-text-primary); background: linear-gradient(#fbfff7,#e3f7db); border-radius: 4px; box-shadow: inset 0 0 0 1px #93cba9,inset 0 0 0 2px white; }
  & .prose-chat a { color: var(--ds-info); text-decoration: underline; text-underline-offset: .2em; }
  & .prose-chat blockquote { border-inline-start: 3px solid var(--ds-accent); color: var(--ds-text-secondary); }
  & .prose-chat th { background: var(--h-plate); }
  & :is(.prose-chat code,.prose-chat pre,.code-block,.tool-row-name,.tool-row-state) { font-family: var(--h-mono); }
}`,
      ...controls(root),
    },
}];
