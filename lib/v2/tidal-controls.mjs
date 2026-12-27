// Portalled menus, pickers, fields and dialog controls for 白沙浅湾 · 马尔代夫:
// white porcelain sheets, sea-glass focus rings, sand-gold and coral only as
// small accents. Kept in their own file so the island layout stays separate.
const root = ':root[data-theme="light"]';
const items = `:is(.composer-menu-entry,.composer-menu-back,.composer-plus-item,.composer-model-option,.composer-model-rail-item,.composer-ac-item,.plan-approval-menu-item,.settings-font-item,.settings-theme-option,.settings-language-option,.settings-menu-select-option,.settings-nav-item,.context-menu-item,.agent-capability-row,.notification-action)`;
const triggers = `:is(.composer-toolbar .mode-chip,.composer-toolbar .composer-model-thinking-chip,.composer-plus > .icon-btn,.session-context-toggle,.settings-theme-trigger,.settings-language-trigger,.settings-font-trigger,.settings-menu-select-trigger,.context-inspector-trigger,.turn-usage-capsule)`;
const enabled = ':not(:disabled,[aria-disabled="true"])';
const fields = `:is(.composer-model-search,.composer-thinking-rail,.settings-search,.settings-font-search,.settings-language-search,.settings-theme-search,.agent-capability-search-wrap,.provider-models-search,.settings-shell-full .field-input,.settings-shell-full .field-select,.settings-instruction-editor)`;

export const controls = {
  'menus.css': `${root} {
  & :is(.composer-model-thinking-menu,.composer-mode-menu,.composer-permission-menu,.composer-plus-menu,.composer-autocomplete,.composer-expert-hover-card,.model-context-hud,.plan-approval-menu,.settings-font-menu,.settings-language-menu,.settings-theme-menu,.settings-menu-select-menu,.agent-capability-menu,.session-context-surface,.session-context-dialog,.context-inspector-popover,.turn-usage-popover,.notification-popover,.search-overlay) {
    background: linear-gradient(180deg,#fffffffa,#f4fbfff7);
    border: 1px solid #0b5b8026;
    border-radius: 18px;
    box-shadow: inset 0 1px #ffffff, 0 24px 60px -18px #0b3b5247, 0 2px 8px #0b3b5214;
    color: var(--ds-text-primary);
    font-family: var(--font-sans);
    backdrop-filter: blur(22px) saturate(1.25);
  }
  & .settings-dialog {
    background: linear-gradient(180deg,#ffffff,#f2fafd);
    border: 1px solid #0b5b802e;
    border-radius: 24px;
    box-shadow: inset 0 1px #ffffff, 0 30px 80px -24px #0b3b5259;
  }
  & .settings-dialog-overlay { background: #0b2c444d; backdrop-filter: blur(4px); }
  & .search-overlay { background: #0b2c4440; }
  & .search-dialog { background: linear-gradient(180deg,#ffffff,#f3fafd); border: 1px solid #0b5b8026; border-radius: 20px; box-shadow: inset 0 1px #ffffff, 0 30px 80px -24px #0b3b5259; }
  & :is(.search-input,.search-input-row) { background: #f1f9fc; border-radius: 12px; box-shadow: inset 0 0 0 1px #0b5b8021; color: var(--ds-text-primary); caret-color: var(--ds-accent); }
  & .search-hit:hover, & .search-hit.is-active { background: #e2f3fb; box-shadow: inset 2px 0 var(--ds-accent); }
  & ${fields} {
    background: #f1f9fc; color: var(--ds-text-primary); border-radius: 12px; border-color: #0b5b8024;
    box-shadow: inset 0 1px 2px #0b3b5212; caret-color: var(--ds-accent); font-family: var(--font-sans);
  }
  & ${fields}::placeholder { color: #51768b; opacity: 1; }
  & :is(.composer-thinking-rail,.composer-model-search,.settings-search,.settings-font-search,.settings-language-search,.settings-theme-search,.agent-capability-search-wrap,.provider-models-search):focus-within,
  & .settings-shell-full :is(.field-input,.field-select):focus { outline: 2px solid var(--ds-focus); outline-offset: 1px; background: #ffffff; }
  & :is(.composer-model-rail,.composer-model-reasoning,.composer-ac-footer,.composer-menu-separator) { background: transparent; border-color: #0b5b801c; }
  & .composer-model-rail { background: #eef8fc; box-shadow: inset -1px 0 #0b5b801c; }
  & .composer-model-reasoning { background: #eef8fc; border: 1px solid #0b5b801c; border-radius: 14px; }
  & .composer-menu-separator, & .composer-ac-footer { box-shadow: inset 0 1px #0b5b801c; }
  & ${items} { border-radius: 10px; color: var(--ds-text-primary); }
  & ${items}${enabled}:is(:hover,:focus-visible,.is-active,.kb-active) {
    background: linear-gradient(90deg,#e2f3fb,#f0fafd);
    color: #062a44; box-shadow: inset 0 0 0 1px #0b6a9426;
  }
  & ${items}${enabled}:is(.active,.is-current,[aria-checked="true"],[aria-selected="true"],.selected) {
    background: linear-gradient(90deg,#d6effa,#eaf7fd);
    color: #0b3552; box-shadow: inset 3px 0 var(--ds-accent), inset 0 0 0 1px #0b6a9430; font-weight: 600;
  }
  & ${items}:is(:disabled,[aria-disabled="true"]) { color: #829aa8; background: transparent; box-shadow: none; opacity: .72; }
  & ${triggers} {
    color: var(--ds-text-secondary) !important; border-radius: 999px !important;
    background: #ffffffe0 !important; box-shadow: inset 0 0 0 1px #0b5b8026, 0 1px 2px #0b3b5212;
  }
  & ${triggers}${enabled}:is(:hover,:active,.active,[aria-expanded="true"]) {
    background: #e7f5fc !important; color: #0b3552 !important;
    outline: 1px solid #0b6a9459; outline-offset: -1px;
  }
  & ${triggers}:is(:disabled,[aria-disabled="true"]) { color: #829aa8 !important; background: transparent !important; box-shadow: none; outline: none; }
  & .composer-model-thinking-chip .composer-model-thinking-model { color: #0b2c44; }
  & .composer-model-thinking-level { color: #a05a12; font-family: var(--font-mono); font-size: var(--text-2xs); letter-spacing: .02em; }
  & .composer-toolbar .mode-chip { color: var(--ds-text-secondary) !important; }
  & .composer-toolbar .mode-chip${enabled}:is(:hover,[aria-expanded="true"]) { color: #0b3552 !important; background: #e7f5fc !important; }
  & .composer-permission .mode-chip:disabled { background: transparent !important; color: var(--ds-text-secondary) !important; }
  & .composer-mode-chip[data-mode="agent"] .composer-mode-chip-label { color: #0b6187; font-weight: 600; }
  & :is(.composer-model-group-label,.composer-mode-menu-group,.composer-plus-menu-section,.composer-model-reasoning-label,.settings-nav-group-label,.settings-font-group-label,.settings-theme-option-group,.composer-ac-footer-label) {
    color: #15577a; font-family: var(--font-sans); font-weight: 600; letter-spacing: .09em; text-transform: uppercase; font-size: var(--text-2xs);
  }
  & :is(.composer-model-option.active .composer-model-label,.composer-ac-hl,.composer-ac-item[aria-selected="true"] .composer-ac-name,.composer-expert-card-name,.settings-theme-check,.settings-language-check,.settings-font-check,.settings-menu-select-check,.composer-model-rail-item.active .composer-model-rail-label) { color: var(--ds-accent); font-weight: 600; }
  & .composer-model-rail-indicator { background: var(--ds-accent); border-radius: 999px; box-shadow: 0 0 0 3px #0b6a9421; }
  & :is(.composer-model-rail-count,.composer-model-option-ctx,.composer-menu-entry-value,.composer-ac-path,.composer-model-rail-label,.composer-ac-item-name,.settings-font-size-percent) { font-variant-numeric: tabular-nums; }
  & :is(.composer-model-rail-count,.composer-model-option-ctx,.composer-menu-entry-value,.composer-ac-path) { color: var(--ds-info); font-family: var(--font-mono); font-size: var(--text-2xs); }
  & .composer-model-label { color: #0b2c44; }
  & .composer-model-label.is-alias, & .composer-model-option-provider { color: #456f87; }
  & .composer-model-row[data-adjustable]:hover { background: #0b6a9410; border-radius: 10px; }
  & .composer-model-option.active { background: linear-gradient(90deg,#d6effa,#eaf7fd); box-shadow: inset 3px 0 var(--ds-accent); border-radius: 10px; }
  & .model-context-scrub:is(:hover,:focus-visible,[data-adjusting],[data-capped]) { color: var(--ds-accent); background: #e7f5fc; border-radius: 9px; box-shadow: inset 0 0 0 1px #0b6a943d; }
  & .model-context-track, & .model-context-track > *, & .model-context-dot { border-radius: 999px; }
  & .model-context-track { background: #d6e7f0; box-shadow: inset 0 1px 2px #0b3b5212; }
  & .model-context-track > * { background: linear-gradient(90deg,#1a8fbc,#70e3cf); }
  & .composer-thinking-thumb { background: linear-gradient(180deg,#2fb2d6,#0b7aa4); border-radius: 999px; box-shadow: 0 0 0 2px #ffffff, 0 2px 6px #0b3b5240; }
  & .composer-thinking-tick.active { color: #0b2c44; font-weight: 600; }
  & .composer-thinking-tick[data-hovered] { color: var(--ds-accent); text-decoration: underline; text-underline-offset: 2px; }
  & .composer-thinking-rail:has(.composer-thinking-range:focus-visible) { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
  & .composer-thinking-rail { border-radius: 12px; box-shadow: inset 0 0 0 1px #0b5b8024; }
  & :is(.composer-model-settings,.composer-model-search-clear):hover { background: #e7f5fc; color: #0b2c44; border-radius: 9px; box-shadow: inset 0 0 0 1px #0b6a9433; }
  & .composer-expert-hover-card { border-color: #0b5b8026; }
  & .composer-expert-card-version, & .composer-expert-card-mode-pill { color: #14648c; background: #e7f5fc; border-radius: 999px; box-shadow: inset 0 0 0 1px #0b5b8024; }
  & .notifications-popover, & .home-project-switcher-menu { background: linear-gradient(180deg,#fffffff7,#f4fbfff5); border: 1px solid #0b5b8026; border-radius: 16px; box-shadow: inset 0 1px #ffffff, 0 24px 60px -18px #0b3b5247; }
  & :is(.home-project-switcher-item,.home-project-switcher-search) { border-radius: 10px; }
  & .home-project-switcher-item:hover, & .home-project-switcher-item[aria-selected="true"] { background: #e3f3fb; color: #0b2c44; }
}`,

  'controls.css': `${root} {
  & .btn { border-radius: 12px; font-weight: 500; letter-spacing: .01em; }
  & .btn-primary { color: var(--ds-bg-primary); background: linear-gradient(145deg,#1197c6,#0a5f88); box-shadow: 0 4px 14px -4px #0b6a9459, inset 0 1px #ffffff52; }
  & .btn-primary:hover:not(:disabled) { background: linear-gradient(145deg,#0d88b5,#084f72); }
  & .btn-primary:active:not(:disabled) { background: #0a5f88; box-shadow: inset 0 2px 4px #03293d; }
  & .btn-secondary { background: linear-gradient(180deg,#ffffff,#f0f9fd); color: #0b2c44; box-shadow: inset 0 0 0 1px #0b5b802e, 0 1px 2px #0b3b5214; }
  & .btn-secondary:hover:not(:disabled) { background: #f8fdff; box-shadow: inset 0 0 0 1px #0b6a944d; }
  & .btn-secondary:active:not(:disabled) { background: #e9f5fb; box-shadow: inset 0 1px 3px #0b3b521a; }
  & .btn-ghost { color: #2b556d; }
  & .btn-ghost:hover:not(:disabled) { background: #0b6a9412; color: #0b2c44; }
  & :is(.btn,.send-btn,.icon-btn,.settings-toggle):is(:disabled,[aria-disabled="true"]) { cursor: not-allowed; }
  & .btn:is(:disabled,[aria-disabled="true"]) { background: #e5eff4; color: #6f8a9b; box-shadow: inset 0 0 0 1px #0b5b801a; opacity: .78; }
  & .btn-secondary:is(:disabled,[aria-disabled="true"]) { background: #eaf2f6; color: #6f8a9b; }
  & :is(.icon-btn,.copy-btn,.sidebar-toolbar-button,.sidebar-session-group-add,.thread-item-more,.ct-icon-btn):not(:disabled):hover { color: #0b2c44; background: #0b6a9414; }
  & :is(.icon-btn,.copy-btn,.sidebar-toolbar-button,.sidebar-session-group-add,.thread-item-more,.ct-icon-btn):focus-visible { outline: 2px solid var(--ds-focus); outline-offset: -2px; }
  & .icon-btn:disabled { color: #9ab0bd; background: transparent; }

  /* Composer controls */
  & .composer-toolbar .icon-btn:not(.send-btn):not(.stop-btn) { color: #3f6a82; border-radius: 11px; }
  & .composer-toolbar .icon-btn:not(.send-btn):not(.stop-btn):hover:not(:disabled) { background: #0b6a9412; color: #0b2c44; }
  & .composer-toolbar .icon-btn:not(.send-btn):not(.stop-btn):disabled { color: #9ab0bd; }
  & .composer-toolbar .composer-model-thinking-model { color: #0b2c44; }
  & .composer-toolbar .context-inspector-trigger { color: #2b556d; background: #ffffffb3; box-shadow: inset 0 0 0 1px #0b5b8024; }
  & .composer-toolbar .context-inspector-trigger:hover { background: #e7f5fc; color: #0b3552; }
  & .composer-input { color: #0b2c44; caret-color: var(--ds-accent); font-family: var(--font-reply); }
  & .composer-input::placeholder, & .composer-placeholder { color: #5d7f93; opacity: .86; }
  & .composer-input::selection { color: #052a40; background: #9fe9f0; }
  & .composer-shell.is-drop-target { outline: 2px dashed var(--ds-accent); outline-offset: 3px; }
  & .composer-queued-prompt { background: #f1f9fc; border-radius: 12px; box-shadow: inset 0 0 0 1px #0b5b8021; }
  & .composer-queued-prompt[data-priority="true"] { box-shadow: inset 2px 0 #e9b45e, inset 0 0 0 1px #e9b45e4d; }
  & :is(.composer-chip,.composer-expert-chip,.directory-reference-card,.chat-command-chip) { --tide-tag: var(--ds-info); }
  & :is(.composer-chip[data-kind="agent"],.composer-chip[data-task-mode="goal"],.composer-expert-chip) { --tide-tag: var(--ds-success); }
  & :is(.composer-chip[data-kind="skill"],.composer-chip[data-kind="session"],.composer-chip[data-task-mode="plan"]) { --tide-tag: var(--ds-purple); }
  & :is(.composer-chip[data-kind="dir"],.composer-chip[data-kind="archive"],.directory-reference-card) { --tide-tag: var(--ds-warning); }
  & .composer-expert-chip.is-unavailable { --tide-tag: var(--ds-error); }
  & :is(.composer-input,.message-row.user) .composer-chip,
  & :is(.composer-expert-chip,.directory-reference-card,.chat-command-chip) {
    color: #12384f; border-radius: 10px; background: color-mix(in srgb, var(--tide-tag) 12%, #ffffff);
    box-shadow: inset 2px 0 var(--tide-tag), inset 0 0 0 1px #0b5b801f;
  }
  & :is(.composer-chip-icon,.composer-chip-extra,.directory-reference-type) { color: var(--tide-tag); }
  & :is(.composer-chip,.composer-expert-chip,.directory-reference-card,.chat-command-chip):is(:hover,:focus-within) { outline: 1px solid var(--tide-tag); outline-offset: 0; }
  & :is(.composer-chip-remove,.composer-expert-chip-remove,.directory-reference-remove):is(:hover,:focus-visible) { color: var(--ds-error); background: #fff1ef; border-radius: 8px; }
  & :is(.composer-directory-drop,.subagent-topology-node-header) { border-radius: 12px; background: #f3fafd; box-shadow: inset 0 0 0 1px #0b5b8021; }
  & .subagent-topology-node-title { font-family: var(--tide-display); color: var(--ds-accent); }
  & .subagent-topology-node:is(.outcome-failed,.outcome-denied) .subagent-topology-node-title { color: var(--ds-error); }
  & .subagent-topology-node-model { color: #456f87; }

  /* Settings */
  & .settings-shell-full { background: linear-gradient(180deg,#eef8fc,#f8fcfd 46%,#eaf6f9); }
  & .settings-shell { background: transparent; }
  & .settings-content { background: transparent; }
  & .settings-nav.sidebar-surface {
    background-color: #e8f6fb;
    background-image: var(--tide-banner), linear-gradient(180deg,#dff2fc 0%,#e8f6fd 45%,#d9f0f6 78%,#f9efdb 100%);
    background-size: 100% auto, 100% 100%;
    background-position: center bottom, 0 0;
    background-repeat: no-repeat;
    box-shadow: inset -1px 0 #0b5b801f;
  }
  & .settings-nav-item { border-radius: 12px; }
  & .settings-nav-item.active { background: linear-gradient(90deg,#ffffff,#effaff); color: #0b2c44; box-shadow: inset 2px 0 var(--ds-accent), inset 0 0 0 1px #0b5b8026; }
  & .settings-nav-item.active .settings-nav-icon { color: var(--ds-accent); }
  & .settings-nav-group-label { color: #15577a; }
  & .settings-page-icon { width: 42px; height: 42px; border-radius: 14px; background: linear-gradient(145deg,#e2f4fc,#ffffff); color: var(--ds-accent); box-shadow: inset 0 0 0 1px #0b5b8024, 0 6px 14px -8px #0b3b5240; }
  & :is(.settings-page-heading h1,.settings-page-heading,.settings-section-title) { font-family: var(--tide-display); font-weight: 600; letter-spacing: .01em; color: #0b2c44; }
  & .settings-page-subtitle { color: #3d667e; }
  & .settings-card-heading { color: #0d3d59; font-family: var(--tide-display); font-size: var(--text-lg); letter-spacing: .01em; text-transform: none; }
  & .settings-card-caption { color: #456f87; }
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row) { background: linear-gradient(180deg,#ffffff,#f4fbfd); border-radius: 16px; box-shadow: inset 0 0 0 1px #0b5b801f, 0 1px 2px #0b3b520f; }
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row):is(:hover,:focus-within) { background: linear-gradient(180deg,#ffffff,#eef9fd); box-shadow: inset 0 0 0 1px #0b6a9438; }
  & .settings-row-title { color: #0b2c44; }
  & .settings-row-detail { color: #456f87; }
  & .settings-toggle { background: #d7e6ee; box-shadow: inset 0 1px 2px #0b3b5224, inset 0 0 0 1px #0b5b8024; }
  & .settings-toggle:hover { background: #cbdfe9; }
  & .settings-toggle.on { background: linear-gradient(90deg,#0d84b1,#1197c6); box-shadow: inset 0 0 0 1px #0b5b8033, 0 2px 8px #0b6a9433; }
  & .settings-toggle-thumb { background: #ffffff; box-shadow: 0 1px 3px #0b3b5240; }
  & .settings-toggle.on .settings-toggle-thumb { background: #ffffff; }
  & .settings-toggle:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; box-shadow: none; }
  & .settings-segment-item.active { background: #ffffff; color: #0b2c44; box-shadow: inset 0 0 0 1px #0b6a9438, 0 1px 3px #0b3b5214; }
  & .settings-font-size-slider input { accent-color: var(--ds-accent); }
  & .settings-search-wrap, & .settings-theme-search { border-radius: 12px; }
  & .settings-shell-full .field-input, & .settings-shell-full .field-select { background: #f1f9fc; color: var(--ds-text-primary); border-color: #0b5b8024; border-radius: 12px; }
  & .settings-shell-full :is(.field-input,.field-select):hover { border-color: #0b6a9452; }
  & .settings-shell-full :is(.field-input,.field-select)::placeholder { color: #51768b; }
  & .settings-theme-option, & .settings-language-option, & .settings-font-item { border-radius: 12px; }
  & .settings-theme-option.is-current, & .settings-language-option.is-current, & .settings-language-option[aria-checked="true"] { background: linear-gradient(90deg,#d9f1fb,#edf9fe); box-shadow: inset 3px 0 var(--ds-accent), inset 0 0 0 1px #0b6a9433; }
  & .settings-theme-option-title { color: #0b2c44; }
  & .settings-theme-option.is-current .settings-theme-option-title { color: #0b5680; }
  & .settings-theme-option-hint, & .settings-language-option-english { color: #456f87; }
  & .settings-empty, & .settings-recovery { color: #456f87; }
  & .settings-icon-button:hover { background: #0b6a9414; color: #0b2c44; border-radius: 10px; }
  & .settings-dialog-close { color: #3f6a82; border-radius: 999px; }
  & .settings-dialog-close:hover { background: #0b6a9416; color: #0b2c44; }
  & .field-input, & .field-select { border-radius: 12px; }

  /* Toasts and floating notices */
  & .toast { background: linear-gradient(180deg,#fffffffa,#f3fafdf7); border: 1px solid #0b5b8026; border-radius: 16px; box-shadow: inset 0 1px #ffffff, 0 18px 44px -18px #0b3b5247; color: var(--ds-text-primary); }
  & .toast.info .toast-icon { color: var(--ds-info); }
  & .toast.success .toast-icon { color: var(--ds-success); }
  & .toast.warning .toast-icon { color: var(--ds-warning); }
  & .toast.error .toast-icon { color: var(--ds-error); }
  & .toast-dismiss:hover { background: #0b6a9412; color: #0b2c44; }
  & .toast-action:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
  & :is(.notification-trigger,.notification-action,.notification-filter,.home-project-switcher-item):focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
  & .notification-unread-dot { background: var(--ds-accent); box-shadow: 0 0 0 3px #0b6a9426; }
  & .notification-badge { background: var(--ds-accent); color: var(--ds-bg-primary); font-weight: 700; }

  /* Motion: short, state-driven, reduced-motion aware */
  & :is(.btn,.icon-btn,.send-btn,.stop-btn,.composer-toolbar .mode-chip,.settings-toggle,.settings-toggle-thumb,.thread-item,.sidebar-primary-item,.settings-nav-item,.settings-row,.field-input,.field-select,.work-panel-tab,.code-copy-btn,.toast-dismiss) { transition: background-color 120ms ease-out, color 120ms ease-out, box-shadow 160ms ease-out, border-color 120ms ease-out, opacity 120ms ease-out, transform 180ms cubic-bezier(.22,1,.36,1); }
  & :is(.send-btn:enabled:active,.btn-primary:not(:disabled):active,.icon-btn:not(:disabled):active,.settings-toggle:enabled:active) { transform: scale(.96); }
  @media (prefers-reduced-motion: reduce) {
    & :is(.btn,.icon-btn,.send-btn,.stop-btn,.composer-toolbar .mode-chip,.settings-toggle,.settings-toggle-thumb,.thread-item,.sidebar-primary-item,.settings-nav-item,.settings-row,.field-input,.field-select,.work-panel-tab,.code-copy-btn,.toast-dismiss) { transition: none; }
    & :is(.send-btn:enabled:active,.btn-primary:not(:disabled):active,.icon-btn:not(:disabled):active,.settings-toggle:enabled:active) { transform: none; }
  }

  /* Global keyboard focus */
  & :is(button:not(.tool-row-header),a[href],[role="button"],[role="option"],[role="menuitem"],[role="tab"],input,textarea,select,[contenteditable]):focus-visible {
    outline: 2px solid var(--ds-focus); outline-offset: 2px;
  }
  & :is(.sidebar-primary-item,.thread-item-main,.tool-row-header,.work-panel-tab-button,.settings-nav-item):not(:disabled):focus-visible { outline-offset: -2px; }
  & :is(input,textarea,select,[contenteditable])[aria-invalid="true"] { outline: 2px solid var(--ds-error); outline-offset: 1px; }
  & .context-menu-item:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: -2px; }
}`,

  'context.css': `${root} {
  & .session-context-card.panel-card { border-radius: 16px; background: transparent; }
  & .session-context-heading { color: #0b2c44; font-family: var(--tide-display); box-shadow: inset 0 -1px #0b5b8026; }
  & :is(.session-context-branch,.session-context-count,.session-context-inline-value,.session-context-inline-status.badge,.session-context-preview,.session-context-roster,.session-context-todo-body,.context-inspector-kpis,.usage-call-body) { background: #eef7fb; border-radius: 10px; box-shadow: inset 0 0 0 1px #0b5b801c; }
  & :is(.session-context-group-head,.usage-call-toggle,.context-inspector-summary) { background: #e5f3fb; border-radius: 10px; }
  & :is(.session-context-open,.session-context-disclose,.session-context-row,.usage-call-toggle):is(:hover,[aria-expanded="true"]) { background: #d9effa; color: #0b2c44; }
  & :is(.session-context-delegate-name,.session-context-more,.session-context-disclose[aria-expanded="true"] .session-context-icon,.session-context-branch svg,.context-inspector-heading-value) { color: #0b6590; }
  & .session-context-read-error { color: var(--ds-error); }
  & .session-context-resize:is(:hover,:focus-visible)::after { background: var(--ds-accent); }
  & :is(.usage-metric>:last-child,.usage-cache-rate strong,.context-inspector-summary-row strong,.context-inspector-kpis strong,.session-context-count,.context-inspector-ring-value,.thread-item-last-reply,.settings-font-size-percent) { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
  & .usage-details { --usage-input: var(--ds-info); --usage-output: var(--ds-purple); --usage-hit: var(--ds-success); --usage-miss: var(--ds-warning); --usage-write: var(--ds-error); --usage-rate: var(--ds-accent); }
  & :is(.context-capacity-track,.usage-cache-bar) { background: #e3eff5; border-radius: 999px; box-shadow: inset 0 0 0 1px #0b5b8021; }
  & .context-capacity-track > span { background: linear-gradient(90deg,#1a8fbc,#70e3cf); border-radius: 999px; }
  & .context-inspector-summary-row[data-compaction-due="true"] strong { color: var(--ds-warning); }
  & .context-inspector-ring-track { stroke: #d5e7f0; }
  & .context-inspector-ring-value { color: #0b6590; }
  & .turn-usage-capsule { border-radius: 999px; background: #ffffffe0; box-shadow: inset 0 0 0 1px #0b5b8021; color: #2b556d; }
  & .turn-usage-capsule:hover { background: #e7f5fc; color: #0b2c44; }
}`,
};
