import { stars, dragon, citadel, gem, gemDim, wing, obsidian, rune } from './ender-dragon-art.mjs';
import { controls } from './ender-dragon-controls.mjs';

const status = { running: '#ffda96', success: '#7eeaca', error: '#ff94ad', denied: '#ffab80', skipped: '#aaa0be' };
const panel = 'linear-gradient(116deg,#2f2143,#1e192f 58%,#241c38)';
const selected = 'linear-gradient(105deg,#54356c,#38234f 67%,#302044)';
const edge = 'inset 0 1px #f6ceff24, inset 0 -1px #070512aa';

export const enderDragon = {
  id: 'ender-dragon', label: '末影龙 · 终界之夜', schemaVersion: 2, builtin: true, base: 'dark',
  sidebarImage: { on: false, kind: 'none' }, regions: {},
  tokens: {
    'bg-primary': '#110e20', 'bg-secondary': '#1a142b', 'bg-tertiary': '#261d38', 'bg-sidebar': '#171129',
    'bg-inset': '#100d1c', 'bg-under': '#0b0914', 'bg-dock': '#181328', 'bg-dock-raised': '#251d38',
    'bg-elevated': '#251d38', 'bg-elevated-opaque': '#251d38', 'bg-elevated-primary': '#35284e',
    'bg-hover': '#39294f', 'bg-active': '#462d5e', 'bg-composer': '#201930', 'bg-chip': '#382950',
    tile: '#2d2141', 'tile-hover': '#41305c', 'tile-deep': '#110e20', raised: '#2c2240',
    'text-primary': '#f6f0ff', 'text-secondary': '#ded3ef', 'text-muted': '#bcb1d2', 'text-faint': '#a69abb',
    'border-subtle': '#392d50', 'border-default': '#55416e', 'border-strong': '#9274b5',
    accent: '#e2a3ff', 'accent-hover': '#f3caff', 'accent-soft': '#402754', focus: '#90f5e8',
    success: status.success, error: status.error, warning: status.running, info: '#86e1f4', purple: '#beabff',
    'settings-field-bg': '#130f22', 'settings-nav-active': '#402754', 'settings-rail-bg': '#19142c',
    'field-inset-bg': '#130f22', 'field-inset-focus-bg': '#1d1630', 'placeholder-ink': '#afa3c6',
    'tool-row-bg': '#211a33', 'code-head-bg': '#271f3c', 'code-hover-bg': '#30254a', 'thinking-code-bg': '#151024',
    'send-disabled-bg': '#403453', 'send-disabled-fg': '#bdb0ce', 'composer-radius': '6px', 'composer-radius-lg': '10px',
  },
  variables: {
    // Static pixel art: night sky, dragon, citadel, faceted core, wing sigil, obsidian tile, crystal stud.
    '--end-sky': stars, '--end-dragon': dragon, '--end-isle': citadel,
    '--end-gem': gem, '--end-gem-dim': gemDim, '--end-wing': wing, '--end-obsidian': obsidian, '--end-rune': rune,
    '--end-plate': panel, '--end-chosen': selected, '--end-cut': edge,
    '--end-void': '#0b0816', '--end-amethyst': '#b57be8', '--end-iris': '#8b55c4',
    '--end-pearl': '#90f5e8', '--end-flame': '#edafff', '--end-gold': '#ffdfa6',
    // Cut facets, conduit ticks, double crystal lines and the two easing curves state changes use.
    '--end-facet': 'repeating-linear-gradient(135deg,#ffffff08 0 1px,transparent 1px 8px),repeating-linear-gradient(45deg,#05030d3d 0 1px,transparent 1px 10px)',
    '--end-conduit': 'repeating-linear-gradient(90deg,transparent 0 8px,#c9a2f24d 8px 10px)',
    '--end-snap': 'cubic-bezier(.3,1.4,.5,1)', '--end-ease': 'cubic-bezier(.22,.8,.28,1)',
    '--end-display': 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", "DejaVu Serif", "Liberation Serif", "STZhongsong", "Songti SC", "Source Han Serif SC", "Noto Serif CJK SC", "Noto Serif SC", SimSun, serif',
    '--end-reading': '"Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif',
    '--end-machine': '"JetBrains Mono", "Cascadia Mono", Consolas, "SF Mono", Menlo, "DejaVu Sans Mono", "Liberation Mono", "Sarasa Mono SC", "Noto Sans Mono CJK SC", "NSimSun", "Microsoft YaHei UI", "PingFang SC", monospace',
    '--font-sans': 'var(--end-reading)', '--font-reply': 'var(--end-reading)', '--font-mono': 'var(--end-machine)',
  },
  shared: {
    engraved: { 'border-radius': '3px 10px', 'box-shadow': 'var(--end-cut)' },
  },
  components: [
    { id: 'sidebar.nav', styles: { 'border-radius': '2px 11px', color: '#e4d7f6' } },
    { id: 'sidebar.nav', states: ['hover'], styles: { background: '#34234f', 'box-shadow': 'inset 3px 0 var(--end-flame)' } },
    { id: 'sidebar.nav', states: ['selected'], styles: { background: selected, 'box-shadow': 'inset 3px 0 var(--end-flame)' } },
    { id: 'sidebar.session', styles: { 'border-radius': '2px 10px', color: '#ddd0ef' } },
    { id: 'sidebar.session', states: ['hover'], styles: { background: '#2f2145', 'box-shadow': 'inset 2px 0 #a57ad4' } },
    { id: 'sidebar.session', states: ['selected'], styles: { background: selected, 'box-shadow': 'inset 3px 0 var(--end-flame)' } },
    { id: 'chat.tool', shared: 'engraved', styles: { background: '#211a33f2', '--end-state': '#c3a7ff', margin: '6px 0', padding: '3px 10px 3px 9px' } },
    ...Object.entries(status).map(([state, color]) => ({ id: 'chat.tool', states: [state], styles: { '--end-state': color } })),
    { id: 'chat.tool.content', styles: { background: '#120e20f2', padding: '7px 10px', 'border-radius': '3px 8px' } },
    { id: 'composer', styles: { border: '1px solid #7d58a6', 'border-radius': '4px 16px', 'box-shadow': 'var(--end-cut), 0 12px 30px #06030fb3' } },
    { id: 'composer', states: ['focus'], styles: { 'border-color': '#d9b0ff', 'box-shadow': 'inset 0 0 0 2px #1a102e, 0 0 0 3px #9b5bff38, 0 0 24px #7a3fc03d' } },
    { id: 'composer.input', styles: { 'caret-color': 'var(--end-pearl)', 'font-family': 'var(--font-reply)' } },
    { id: 'button', styles: { 'border-radius': '3px 10px' } },
    { id: 'code', shared: 'engraved', styles: { background: '#100d1ef7', border: '1px solid #4a385e' } },
    ...['dialog', 'notification', 'menu'].map(id => ({ id, shared: 'engraved', styles: { background: panel, border: '1px solid #8a63b5' } })),
  ],
  files: {
    'night.css': `:root[data-theme="dark"] {
  & .chat-surface {
    background:
      radial-gradient(ellipse 65% 60% at 46% 56%,#0f0c1ef5 15%,#110d20ae 54%,#130d241c 90%),
      var(--end-dragon) right 2% top 6% / min(48%, 570px, 62vh) auto no-repeat,
      linear-gradient(90deg,#120e2444,#110e22bc 30%,#110e22b3 70%,#120e2466),
      var(--end-isle) left -18px bottom 12% / clamp(158px,25%,340px) auto no-repeat,
      var(--end-isle) right -35px bottom 3% / clamp(135px,17%,235px) auto no-repeat,
      var(--end-sky) 0 0 / 292px 238px,
      radial-gradient(ellipse at 83% 13%,#43235f,transparent 48%),
      radial-gradient(ellipse at 9% 74%,#372051,transparent 51%),#0f0c1e;
  }
  & .chat-surface .thread-scroll { background: transparent; }
  @media (max-width: 1050px) {
    & .chat-surface { box-shadow: inset 0 0 0 100vmax #0f0c1e66; }
  }

  /* Serif display headings and monospace code stay the theme's two type voices. */
  & :is(.brand,.ct-title,.empty-hero h1,.prose-chat h1,.prose-chat h2,.prose-chat h3,.settings-page-heading h1,.settings-section-title,.settings-card-heading,.session-context-heading h2,.session-context-dialog h2,.composer-model-heading) {
    font-family: var(--end-display); font-weight: 700; letter-spacing: .055em; color: #f9e5ff;
    text-shadow: 1px 2px #130826, 0 0 15px #db75ff3d;
  }
  & :is(.prose-chat code,.prose-chat pre,.code-block pre,.code-block code,.code-block-head,.tool-row-body pre,.tool-row-name,.tool-row-state,.tool-row-status,.composer-ac-path,.composer-model-option-ctx,.composer-model-thinking-level,.session-context-count,.context-inspector-summary-row strong,.context-inspector-ring-value,.turn-usage-capsule,.shortcut-key-part) {
    font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-variant-ligatures: none;
  }
  & :is(.message-timestamp,.composer-model-rail-count,.context-inspector-heading-value,.session-context-branch,.settings-font-size-percent) { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
  & :is(.composer-ac-name,.settings-row-title,.thread-item-title,.sidebar-primary-item) { font-family: var(--font-sans); }
  & :is(.message-row.user .message-bubble,.message-user-text,.message-edit-input,.prose-chat,.composer-placeholder) { font-family: var(--font-reply); }

  & .message-row.user .message-bubble {
    color: #fdf4ff; border-radius: 11px 3px 11px 11px;
    background: var(--end-facet), linear-gradient(104deg,#523174,#382350 68%,#2f1f47);
    box-shadow: inset -2px 0 #d791ff, inset 0 0 0 1px #d0a6ff59, var(--end-cut);
  }
  & .message-row.assistant .message-bubble .prose-chat { background: #100d20b8; box-shadow: 0 0 18px 10px #100d20b8; color: #f4eeff; }
  & .prose-chat a, & .message-user-text .chat-text-link { color: var(--end-pearl); text-underline-offset: .2em; }
  & .thread-content :is(.prose-chat a,.chat-code-link,.message-user-text) { max-width: 100%; overflow-wrap: anywhere; }
  & .prose-chat blockquote { border-left: 2px solid var(--end-flame); background: #2e1b42ab; color: #e9dcf8; }
  & .prose-chat :not(pre) > code { background: #39254e; color: #f1c2ff; border-radius: 2px 6px; padding: 1px 4px; }
  & :is(.code-block-head,.prose-chat th) { background: #2b2042; color: #d8c2ff; }
  & .prose-chat th, & .prose-chat td { border-color: #4a385e; }
  & :is(.message-error,.background-task-error) { color: #ff9ab3; }

  @media (prefers-reduced-motion: reduce) {
    & :is(.message-row,.message-bubble) { transition: none !important; }
  }
}`,
    ...controls,
  },
};
