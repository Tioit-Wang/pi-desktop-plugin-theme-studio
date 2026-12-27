// The pressable layer of Creeper: mechanical pressure-plate keys built only
// from bevels, checker turf and pixel fuse cells. Static artwork, no keyframes.
const keys = ':is(.composer-toolbar .mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn,.composer-toolbar .icon-btn,.composer-permission .mode-chip,.context-inspector-trigger,.session-context-toggle,.settings-font-trigger,.settings-language-trigger,.settings-theme-trigger,.settings-menu-select-trigger,.settings-dialog-close,.settings-icon-button,.jump-latest-btn,.turn-usage-capsule,.code-copy-btn,.icon-btn)';
const options = ':is(.composer-plus-item,.composer-menu-entry,.composer-menu-back,.composer-mode-menu-item,.composer-model-option,.composer-model-rail-item,.composer-model-row,.composer-ac-item,.plan-approval-menu-item,.settings-nav-item,.settings-font-item,.settings-theme-option,.settings-language-option,.settings-menu-select-option,.context-menu-item,.composer-model-settings,.composer-model-search-clear)';
const fields = ':is(.settings-search,.settings-font-search,.settings-theme-search,.settings-language-search,.composer-model-search,.agent-capability-search-wrap,.provider-models-search,.settings-shell-full .field-input,.settings-shell-full .field-select,.composer-thinking-rail)';
const ship = ':is(.composer-model-thinking-menu,.composer-mode-menu,.composer-permission-menu,.composer-plus-menu,.composer-autocomplete,.composer-expert-hover-card,.model-context-hud,.settings-dialog,.settings-theme-menu,.settings-language-menu,.settings-font-menu,.settings-menu-select-menu,.agent-capability-menu,.session-context-surface,.session-context-dialog,.turn-usage-popover,.context-inspector-popover,.plan-approval-menu,.context-menu)';

export const controls = {
  'controls.css': `:root[data-theme="dark"] {
  /* Raised pressure-plate keys: lit top-left, thick dark bottom-right. */
  & ${keys} {
    position: relative;
    border-radius: 0;
    background: var(--fuse-cells-off), var(--fuse-turf-sm) #1b3a26;
    color: #d9ead6;
    font-family: var(--font-sans);
    box-shadow: var(--fuse-raised-sm);
    transition: transform 80ms steps(2,end), box-shadow 110ms steps(2,end), background-color 110ms steps(2,end), color 80ms steps(2,end);
  }
  & ${keys}:not(:disabled,[aria-disabled="true"]):hover {
    background: var(--fuse-cells-lit), var(--fuse-turf-sm) #2b5635;
    color: #fffce4;
    box-shadow: var(--fuse-raised-sm), inset 0 0 0 1px #ffca5466, 0 0 10px #ffca5438;
  }
  & ${keys}:not(:disabled,[aria-disabled="true"]):is(:active,.active,[aria-expanded="true"],[data-open="true"],[aria-pressed="true"]) {
    background: var(--fuse-sparks), var(--fuse-cells-lit), var(--fuse-turf-sm) #10241a;
    color: #ffe9a6;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ffca5499;
    transform: translateY(2px);
  }
  & ${keys}:focus-visible {
    outline: 2px solid #f7ffd6;
    outline-offset: -2px;
    box-shadow: var(--fuse-raised-sm), inset 0 0 0 1px #061009, 0 0 12px #acfa5159;
  }
  & ${keys}:is(:disabled,[aria-disabled="true"]) {
    background: var(--fuse-hatch), linear-gradient(#16271d,#16271d);
    color: #93aa9a;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #1c3024;
    transform: none;
    outline: none;
  }

  /* Host mode keys force pill geometry and replace the entire hover fill. */
  & .composer-toolbar .mode-chip { border-radius:0 !important; }
  & .composer-toolbar .mode-chip:enabled:hover { background:var(--fuse-cells-lit),var(--fuse-turf-sm) #2b5635 !important; }
  & .composer-toolbar .mode-chip:enabled:is(:active,.active,[aria-expanded="true"],[data-open="true"]) {
    background:var(--fuse-sparks),var(--fuse-cells-lit),var(--fuse-turf-sm) #10241a !important;
  }

  /* The model chip carries host !important rules and must never shift its anchor. */
  & .composer-model-thinking-chip {
    border-radius: 0 !important;
    background: var(--fuse-cells-off), var(--fuse-turf-sm) #1b3a26 !important;
    color: #d9ead6 !important;
    box-shadow: var(--fuse-raised-sm);
    transition: box-shadow 110ms steps(2,end), background-color 110ms steps(2,end), color 80ms steps(2,end);
  }
  & .composer-model-thinking-chip:not(:disabled,[aria-disabled="true"]):hover {
    background: var(--fuse-cells-lit), var(--fuse-turf-sm) #2b5635 !important;
    color: #fffce4 !important;
    box-shadow: var(--fuse-raised-sm), inset 0 0 0 1px #ffca5466, 0 0 10px #ffca5438;
  }
  & .composer-model-thinking-chip:not(:disabled,[aria-disabled="true"]):is(:active,.active,[aria-expanded="true"],[data-open="true"]) {
    background: var(--fuse-sparks), var(--fuse-cells-lit), var(--fuse-turf-sm) #10241a !important;
    color: #ffe9a6 !important;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ffca5499;
    transform: none !important;
  }
  & .composer-model-thinking-chip:focus-visible {
    outline: 2px solid #f7ffd6;
    outline-offset: -2px;
    box-shadow: var(--fuse-raised-sm), inset 0 0 0 1px #061009, 0 0 12px #acfa5159;
  }
  & .composer-model-thinking-chip:is(:disabled,[aria-disabled="true"]) {
    background: var(--fuse-hatch), linear-gradient(#16271d,#16271d) !important;
    color: #93aa9a !important;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #1c3024;
    transform: none !important;
    outline: none;
  }
  & .composer-model-thinking-chip:is(:disabled,[aria-disabled="true"]) :is(.composer-model-thinking-model,.composer-model-thinking-level,.composer-model-thinking-fast,.composer-model-thinking-chevron,.composer-model-thinking-icon) {
    color: #819889 !important;
  }
  & .composer-model-thinking-model { color: #ecffe9; font-weight: 600; }
  & .composer-model-thinking-level {
    border-radius: 0; background: #07130c; color: var(--fuse-mint); font-family: var(--font-mono);
    box-shadow: inset 1px 1px 0 #010503, inset 0 0 0 1px #2a4a37;
  }
  & .composer-model-thinking-fast { color: var(--fuse-gold); }
  & .composer-model-thinking-chevron { color: #a9c7ad; }
  & .composer-model-thinking-chip:not(:disabled,[aria-disabled="true"]):is(:hover,.active,[aria-expanded="true"]) .composer-model-thinking-chevron { color: var(--fuse-gold); }
  & .composer-mode-chip[data-mode="agent"] .composer-mode-chip-label { color: var(--fuse-lime); font-weight: 700; }
  & .composer-mode-chip[data-mode="plan"] .composer-mode-chip-label { color: var(--fuse-gold); font-weight: 700; }
  & .composer-permission .mode-chip > svg { color: var(--fuse-gold); }
  @container composer-stack (max-width: 450px) or (max-width: 28em) {
    & .composer-model-thinking-chip:enabled .composer-model-thinking-icon { color: var(--fuse-gold); }
  }

  /* Detonator send switch: hazard-banded yellow plunger, sparks on press. */
  & .send-btn {
    border-radius: 2px;
    background: var(--fuse-hazard), linear-gradient(150deg,#ffe486,#f6b233 56%,#d98a1b);
    color: #131a07;
    font-weight: 800;
    opacity: 1;
    box-shadow: inset 0 0 0 1px #fff2b8, inset 2px 2px 0 #fffbd8, inset -2px -3px 0 #8a460b, 0 2px 0 #2a1703, 0 4px 0 #120a02, 0 7px 12px #000000b8;
    transition: transform 80ms steps(2,end), box-shadow 100ms steps(2,end), background-color 100ms steps(2,end), color 80ms steps(2,end);
    transform: translateY(0);
  }
  & .send-btn:not(:disabled,[aria-disabled="true"]):hover {
    opacity: 1;
    transform: translateY(-1px);
    background: var(--fuse-hazard-hi), linear-gradient(150deg,#fff0a2,#ffc247 56%,#e89a25);
    color: #101605;
    box-shadow: inset 0 0 0 1px #fff8d6, inset 2px 2px 0 #fffce6, inset -2px -3px 0 #9a520e, 0 3px 0 #2a1703, 0 5px 0 #120a02, 0 0 0 1px #ffe38a, 0 0 14px #ffca5473;
  }
  & .send-btn:not(:disabled,[aria-disabled="true"]):active {
    transform: translateY(2px);
    background: var(--fuse-sparks), linear-gradient(160deg,#f2c54c,#c4861d);
    color: #171c08;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ffca54b3, inset 0 0 14px #ff9a3d80;
  }
  & .send-btn:focus-visible {
    outline: 2px solid #f7ffd6;
    outline-offset: -4px;
    box-shadow: inset 0 0 0 1px #1c1405, inset 0 0 0 3px #f7ffd6, 0 2px 0 #2a1703, 0 4px 0 #120a02, 0 0 14px #ffe38a80;
  }
  & .send-btn:is(:disabled,[aria-disabled="true"]) {
    transform: translateY(0);
    background: var(--fuse-hazard-dim), var(--fuse-hatch), linear-gradient(#1c2f23,#16261c);
    color: #acc4af;
    box-shadow: inset 2px 2px 0 #010503, inset -1px -1px 0 #78968330, 0 0 0 1px #15251c;
    opacity: 1;
  }
  & .composer-toolbar .stop-btn {
    border-radius: 2px;
    background: var(--fuse-hazard), linear-gradient(150deg,#7c3320,#431a11);
    color: #ffe5d8;
    box-shadow: inset 0 0 0 1px #ffb199, inset 2px 2px 0 #ffc7b366, inset -2px -3px 0 #1c0704, 0 2px 0 #120503, 0 4px 0 #080201;
    transition: transform 80ms steps(2,end), box-shadow 100ms steps(2,end), background-color 100ms steps(2,end);
  }
  & .composer-toolbar .stop-btn:not(:disabled):hover {
    background: var(--fuse-hazard-hi), linear-gradient(150deg,#a8462a,#5a2215);
    color: #fff2ec;
    box-shadow: inset 0 0 0 1px #ffd0bf, inset 2px 2px 0 #ffd9cc66, inset -2px -3px 0 #260a05, 0 3px 0 #120503, 0 0 0 1px #ff928480, 0 0 12px #ff7a3c59;
  }
  & .composer-toolbar .stop-btn:not(:disabled):active {
    transform: translateY(2px);
    background: var(--fuse-sparks), linear-gradient(#8f3a22,#521c10);
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ff928499, inset 0 0 12px #ff7a3c66;
  }
  & .composer-toolbar .stop-btn:focus-visible { outline: 2px solid #f7ffd6; outline-offset: -2px; box-shadow: inset 0 0 0 1px #240a05, 0 0 12px #ff928466; }

  /* General buttons: secondary is turf, primary is a lime detonator, danger is ember. */
  & .btn {
    border-radius: 0;
    background: var(--fuse-cells-off), var(--fuse-turf) #20452d;
    color: #ecf9e6;
    font-family: var(--font-sans);
    font-weight: 650;
    letter-spacing: .01em;
    box-shadow: var(--fuse-raised-sm), inset 0 0 0 1px #4c7a4659;
    transition: transform 80ms steps(2,end), box-shadow 100ms steps(2,end), background-color 100ms steps(2,end), color 80ms steps(2,end);
  }
  & .btn-primary {
    background: var(--fuse-cells-off), linear-gradient(145deg,#c9ff78,#9be947 55%,#7fc836);
    color: #08140a;
    font-weight: 750;
    box-shadow: inset 0 0 0 1px #f0ffcf, inset 2px 2px 0 #f6ffd9, inset -2px -3px 0 #2f6413, 0 2px 0 #123007, 0 4px 0 #081b03, 0 7px 11px #00000099;
  }
  & .btn-danger {
    background: var(--fuse-hazard), linear-gradient(145deg,#ff9d7e,#f0603f 58%,#c53c24);
    color: #210805;
    font-weight: 750;
    box-shadow: inset 0 0 0 1px #ffd9c9, inset 2px 2px 0 #ffece4, inset -2px -3px 0 #6f1c0e, 0 2px 0 #2a0c06, 0 4px 0 #140503, 0 7px 11px #00000099;
  }
  & .btn-ghost {
    background: transparent;
    color: #cfe6d1;
    box-shadow: none;
  }
  & .btn:not(:disabled,[aria-disabled="true"]):hover {
    background: var(--fuse-cells-lit), var(--fuse-turf) #2d5a37;
    color: #fffce4;
    box-shadow: var(--fuse-raised-sm), inset 0 0 0 1px #ffca5480, 0 0 12px #ffca5438;
  }
  & .btn:not(:disabled,[aria-disabled="true"]):is(:active,.active,[aria-pressed="true"],[aria-expanded="true"]) {
    background: var(--fuse-sparks), var(--fuse-cells-lit), var(--fuse-turf) #10241a;
    color: #ffe9a6;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ffca5499;
    transform: translateY(2px);
  }
  & .btn-primary:not(:disabled,[aria-disabled="true"]):hover {
    background: var(--fuse-cells-lit), linear-gradient(145deg,#e0ffa6,#b1fb5c 55%,#93e148);
    color: #071208;
    box-shadow: inset 0 0 0 1px #f7ffe0, inset 2px 2px 0 #f9ffe8, inset -2px -3px 0 #367013, 0 3px 0 #123007, 0 5px 0 #081b03, 0 0 0 1px #e6ff9e, 0 0 14px #acfa5166;
  }
  & .btn-primary:not(:disabled,[aria-disabled="true"]):active {
    transform: translateY(2px);
    background: var(--fuse-sparks), linear-gradient(145deg,#a8ef55,#7dc934);
    color: #061007;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #e6ffb0, inset 0 0 12px #acfa5159;
  }
  & .btn-danger:not(:disabled,[aria-disabled="true"]):hover {
    background: var(--fuse-hazard-hi), linear-gradient(145deg,#ffb59c,#ff7350 58%,#d94a2e);
    color: #1d0603;
    box-shadow: inset 0 0 0 1px #ffe8df, inset 2px 2px 0 #fff2ec, inset -2px -3px 0 #7d2210, 0 3px 0 #2a0c06, 0 5px 0 #140503, 0 0 0 1px #ffb4a2, 0 0 14px #ff7a3c66;
  }
  & .btn-danger:not(:disabled,[aria-disabled="true"]):active {
    transform: translateY(2px);
    background: var(--fuse-sparks), linear-gradient(145deg,#e56e4c,#a9381f);
    color: #180402;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ffc4b3, inset 0 0 12px #ff7a3c66;
  }
  & .btn-ghost:not(:disabled,[aria-disabled="true"]):hover {
    background: linear-gradient(#1d3d2a,#16301f);
    color: #f5ffec;
    box-shadow: inset 2px 2px 0 #d5ff8a38, inset -2px -2px 0 #020805, inset 0 0 0 1px #46744a;
  }
  & .btn-ghost:not(:disabled,[aria-disabled="true"]):active {
    transform: translateY(1px);
    background: #0f2118;
    color: #ffe9a6;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ffca5473;
  }
  & .btn:focus-visible {
    outline: 2px solid #f7ffd6;
    outline-offset: -2px;
    box-shadow: var(--fuse-raised-sm), inset 0 0 0 1px #061009, 0 0 12px #acfa5159;
  }
  & .btn:is(:disabled,[aria-disabled="true"]) {
    background: var(--fuse-hatch), linear-gradient(#16271d,#16271d);
    color: #93aa9a;
    box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #1c3024;
    transform: translateY(1px);
    outline: none;
  }
  & :is(.btn-primary:disabled,.btn-secondary:disabled,.btn-danger:disabled,.btn-ghost:disabled) { color: #93aa9a; background: var(--fuse-hatch), linear-gradient(#16271d,#16271d); box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #1c3024; }

  /* Meters read as inset gauges with pixel cells. */
  & :is(.context-capacity-track,.turn-usage-bar,.usage-cache-bar) { border-radius: 0; background: #050f0a; box-shadow: inset 2px 2px 0 #010503, inset 0 0 0 1px #223d2d; }
  & .context-capacity-track > span { border-radius: 0; background: repeating-linear-gradient(90deg,transparent 0 7px,#050f0a 7px 9px), linear-gradient(#dbff87,#acfa51 55%,#6ea83a); box-shadow: inset 1px 1px 0 #f4ffcf80; }
  & :is(.turn-usage-bar,.usage-cache-bar) > * { border-radius: 0; }

  @media (prefers-reduced-motion: reduce) {
    & ${keys}, & .send-btn, & .composer-toolbar .stop-btn, & .btn { transition: none !important; }
    & ${keys}:is(:active,.active,[aria-expanded="true"],[data-open="true"]), & .send-btn:is(:hover,:active), & .composer-toolbar .stop-btn:is(:hover,:active), & .btn:is(:hover,:active,.active) { transform: none !important; }
  }
}`,

  'menus.css': `:root[data-theme="dark"] {
  /* Portals mount at document level: frame them as bunker doors with a hazard lintel. */
  & ${ship} {
    background: var(--fuse-tape-top), linear-gradient(180deg,#132a1c,#0c1d14 58%,#08150f);
    color: #e6f3e1;
    border: 1px solid #487447;
    border-radius: 0;
    box-shadow: inset 2px 2px 0 #8fe05b36, inset -2px -3px 0 #020805e6, 0 3px 0 #020805, 0 5px 0 #010503, 0 14px 30px #000000b8;
    backdrop-filter: none;
  }
  & :is(.composer-model-rail,.settings-nav.sidebar-surface,.session-context-heading) {
    background: var(--fuse-turf-sm) 0 0 / 4px 4px, linear-gradient(180deg,#0d2017,#08150f);
    box-shadow: inset -2px 0 #020805;
  }
  & ${fields} {
    background: #050f0a;
    border-color: #020805;
    border-radius: 0;
    color: #e4f4e0;
    box-shadow: inset 2px 2px 0 #010503, inset -1px -1px 0 #6fb04b2e;
    caret-color: var(--fuse-lime);
    font-family: var(--font-sans);
  }
  & ${fields}:focus-within {
    outline: 2px solid #f7ffd6;
    outline-offset: -2px;
  }
  & :is(.composer-model-group-label,.composer-model-reasoning-label,.composer-plus-menu-section,.composer-mode-menu-group,.settings-font-group-label,.settings-nav-group-label,.settings-theme-group-label,.settings-language-group-label) {
    color: var(--fuse-gold);
    font-family: var(--fuse-title);
    font-weight: 700;
    letter-spacing: .04em;
  }
  & :is(.composer-menu-separator,.settings-menu-separator) { background: #020805; box-shadow: 0 1px #ffffff14; }

  & ${options} {
    border-radius: 0;
    color: #d8e9d8;
    font-family: var(--font-sans);
    transition: background-color 90ms steps(2,end), box-shadow 90ms steps(2,end), color 70ms steps(2,end);
  }
  & ${options}:not(:disabled,[aria-disabled="true"]):is(:hover,.is-active,.kb-active,:focus-visible) {
    color: #f4ffe9;
    background: #24482f;
    box-shadow: inset 3px 0 #86d957, inset 2px 2px 0 #d5ff8a26, inset 0 -1px #020805;
  }
  & ${options}:not(:disabled,[aria-disabled="true"]):is(.active,.is-current,[aria-selected="true"],[aria-checked="true"]) {
    color: #d6ff9c;
    background: linear-gradient(90deg,#2f5322,#1c3718);
    box-shadow: inset 4px 0 var(--fuse-lime), inset 2px 2px 0 #d5ff8a30, inset 0 0 0 1px #588743;
  }
  & ${options}:is(:focus-visible,.kb-active) {
    outline: 2px solid #f7ffd6;
    outline-offset: -2px;
  }
  & ${options}:is(:disabled,[aria-disabled="true"]) {
    color: #8ba192;
    background: transparent;
    box-shadow: none;
  }
  & :is(.composer-plus-item.active svg,.composer-model-option.active .composer-model-label,.settings-nav-item.active .settings-nav-icon,.settings-theme-option.is-current .settings-theme-option-title,.settings-language-option.is-current .settings-language-option-title,.composer-ac-item[aria-selected="true"] .composer-ac-name,.composer-model-rail-count) { color: var(--fuse-lime); }
  & :is(.composer-model-option-badge,.composer-model-rail-count,.composer-model-option-ctx,.composer-model-thinking-level,.composer-menu-entry-value,.settings-font-size-percent,.composer-plus-menu-meta,.settings-menu-select-value) {
    border-radius: 0; color: var(--fuse-mint); font-family: var(--font-mono); font-variant-numeric: tabular-nums;
  }
  & .composer-model-rail-indicator { border-radius: 0; background: var(--fuse-lime); box-shadow: 0 0 8px #acfa5173; }
  & .composer-model-row[data-adjustable]:hover { background: #21422e; box-shadow: inset 3px 0 #86d957; }
  & .model-context-scrub:is(:hover,:focus-visible,[data-capped],[data-adjusting]) { color: var(--fuse-gold); background: #07160c; box-shadow: inset 2px 2px 0 #010503, inset 0 0 0 1px #ffca5473; }
  & :is(.model-context-track,.model-context-track > *,.model-context-dot,.composer-model-option-badge) { border-radius: 0; }
  & .composer-model-reasoning { border-color: #020805; background: #0e2118; box-shadow: inset 2px 2px 0 #010503; }
  & .composer-thinking-rail { border-radius: 0; background: #050f0a; }
  & .composer-thinking-thumb { border-radius: 0; background: linear-gradient(#3a6430,#2a4d24); box-shadow: inset 1px 1px 0 #c8ff7a4d, inset -1px -2px 0 #06110a, 0 0 0 1px #acfa5180; }
  & .composer-thinking-tick.active { color: #edffcd; font-weight: 700; text-shadow: 1px 1px #203a24; }
  & .composer-thinking-tick[data-hovered], & .composer-ac-hl { color: var(--fuse-gold); }
  & :is(.composer-model-settings,.composer-model-search-clear):hover { background: #2b5337; color: #fffce4; box-shadow: inset 2px 2px 0 #d5ff8a38, inset -2px -2px 0 #020805, inset 0 0 0 1px #ffca5473; }

  /* Chips are tagged plates: colored left rail, pixel fuse edge, square corners. */
  & :is(.composer-chip,.composer-expert-chip,.chat-command-chip,.directory-reference-card) { --fuse-tag: var(--fuse-mint); border-radius: 0; }
  & :is(.composer-chip[data-kind="agent"],.composer-chip[data-kind="sheet"],.composer-chip[data-task-mode="goal"],.composer-expert-chip) { --fuse-tag: var(--fuse-lime); }
  & :is(.composer-chip[data-kind="archive"],.composer-chip[data-kind="dir"],.directory-reference-card) { --fuse-tag: var(--fuse-gold); }
  & :is(.composer-chip[data-kind="skill"],.composer-chip[data-kind="session"],.composer-chip[data-task-mode="plan"]) { --fuse-tag: #d1b4ff; }
  & .composer-expert-chip.is-unavailable { --fuse-tag: #ff9284; }
  & :is(.composer-input,.message-row.user) .composer-chip,
  & :is(.composer-expert-chip,.chat-command-chip,.directory-reference-card) {
    background: linear-gradient(90deg,color-mix(in srgb,var(--fuse-tag) 20%,#0a1810),color-mix(in srgb,var(--fuse-tag) 9%,#08130c));
    color: #f2fbea;
    border-radius: 0;
    box-shadow: inset 3px 0 var(--fuse-tag), inset 0 0 0 1px color-mix(in srgb,var(--fuse-tag) 48%,transparent), inset 0 -2px #020805;
  }
  & :is(.composer-input,.message-row.user) .composer-chip:is(:hover,:focus-visible,:focus-within),
  & :is(.composer-expert-chip,.directory-reference-card,.chat-command-chip):hover {
    outline: 1px solid var(--fuse-tag);
    outline-offset: -1px;
    background: linear-gradient(90deg,color-mix(in srgb,var(--fuse-tag) 27%,#0a1810),color-mix(in srgb,var(--fuse-tag) 13%,#08130c));
  }
  & :is(.composer-chip-icon,.composer-chip-extra,.directory-reference-type,.composer-ac-icon,.composer-ac-path,.composer-expert-card-name,.composer-ac-browse) { color: var(--fuse-tag, var(--fuse-mint)); border-radius: 0; }
  & :is(.composer-chip-icon,.directory-reference-type) { color: var(--fuse-tag); }
  & .composer-chip-icon[data-mono] { font-family: var(--font-mono); background: #07130c; box-shadow: inset 1px 1px 0 #010503; }
  & :is(.composer-chip-remove,.composer-expert-chip-remove,.directory-reference-remove):hover { color: #ffd2c8; background: #502019; box-shadow: inset 0 0 0 1px #ff928480; }
  & .composer-ac-footer { background: #0a170f; border-color: #020805; }
  & :is(.composer-ac-icon,.composer-ac-path,.composer-expert-card-name,.subagent-topology-node-model) { color: var(--fuse-mint); }
  & .composer-ac-item[aria-selected="true"] { background: linear-gradient(90deg,#2f5322,#1c3718); box-shadow: inset 4px 0 var(--fuse-lime), inset 0 0 0 1px #588743; }
  & :is(.composer-directory-drop,.composer-queued-prompt,.composer-expert-card-mode-pill) { border-radius: 0; }
  & :is(.subagent-topology-root-icon,.subagent-topology-avatar,.subagent-topology-node-header,.subagent-stop-button,.context-inspector-heading-value) { border-radius: 0; }
  & .subagent-topology-node-title { font-family: var(--fuse-title); color: var(--fuse-lime); }
  & .subagent-topology-node-header:hover { background: #1f3e29; box-shadow: inset 2px 2px 0 #d5ff8a2e, inset 0 0 0 1px #477547; }

  /* Settings: recessed fields, plated rows, square switch cells. */
  & :is(.settings-shell,.settings-shell-full,.settings-content) { background: var(--fuse-turf-soft), linear-gradient(#08150e,#08150e); }
  & :is(.settings-panel,.settings-card-block,.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row,.modes-settings-row) {
    border-radius: 0;
    border-color: #2b4a36;
    background: linear-gradient(90deg,#10241a,#0c1e15);
    box-shadow: inset 2px 2px 0 #d5ff8a1f, inset -2px -2px 0 #020805, inset 0 0 0 1px #2b4a36;
  }
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row,.modes-settings-row):is(:hover,:focus-within) {
    background: linear-gradient(90deg,#173322,#112619);
    box-shadow: inset 2px 2px 0 #d5ff8a2e, inset -2px -2px 0 #020805, inset 0 0 0 1px #4c7a46;
  }
  & :is(.settings-nav-group-label,.settings-section-title,.settings-card-heading,.settings-page-heading h1) { font-family: var(--font-title, var(--fuse-title)); color: var(--fuse-gold); font-weight: 700; letter-spacing: .04em; }
  & :is(.settings-nav-icon,.settings-page-icon,.settings-icon-button,.settings-text-action,.shortcut-key-part,.settings-pill-select,.settings-segment,.settings-segment-item,.settings-toggle,.settings-toggle-thumb,.settings-row-control .field-select,.settings-dialog-close) { border-radius: 0; }
  & :is(.settings-row-title,.settings-card-heading) { color: #eef7e9; }
  & .settings-row.settings-row-nested { box-shadow: inset 3px 0 #6d9358, inset 2px 2px 0 #d5ff8a2e, inset -2px -2px 0 #020805; }
  & :is(.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger) { border-radius: 0; }
  & .settings-shell-full :is(.field-input,.field-select,.settings-instruction-editor,.settings-segment,.shortcut-recorder) { background: #050f0a; border-radius: 0; box-shadow: inset 2px 2px 0 #010503, inset -1px -1px 0 #6fb04b2e; caret-color: var(--fuse-lime); }
  & .settings-segment-item.active { background: linear-gradient(145deg,#3c6a2c,#2a4f20); color: #e2ffb4; font-weight: 700; box-shadow: inset 2px 2px 0 #d5ff8a40, inset -2px -2px 0 #020805, inset 0 0 0 1px #6fa653; }
  & .settings-segment-item:not(.active):not(:disabled):hover { color: var(--fuse-gold); background: #1d3c2a; box-shadow: inset 2px 2px 0 #d5ff8a26, inset 0 0 0 1px #476f48; }
  & .settings-toggle { background: #04100a; box-shadow: inset 2px 2px 0 #010503, inset 0 0 0 1px #223d2d; }
  & .settings-toggle.on { background: linear-gradient(#4e7f36,#3a6428); box-shadow: inset 2px 2px 0 #020805, inset 0 0 0 1px #acfa5180; }
  & .settings-toggle:not(:disabled):hover { box-shadow: inset 2px 2px 0 #010503, inset 0 0 0 2px #ffca5480; }
  & .settings-toggle-thumb { background: linear-gradient(#b9cfbe,#8ea997); box-shadow: inset 1px 1px 0 #f0fff066, inset -1px -1px 0 #2a4133, 0 1px 0 #020805; }
  & .settings-toggle.on .settings-toggle-thumb { background: linear-gradient(#efffc0,#c2f77b); box-shadow: inset 1px 1px 0 #ffffffb3, inset -1px -1px 0 #4c7d24, 0 1px 0 #0f2208, 0 0 8px #acfa5166; }
  & .settings-font-size-slider input[type="range"] { accent-color: var(--fuse-lime); }
  & :is(.settings-font-check,.settings-language-check,.settings-menu-select-check,.settings-theme-check,.settings-font-size-percent) { color: var(--fuse-lime); }
  & .settings-shell-full :is(.field-input,.field-select,[aria-invalid="true"]):focus-visible { outline: 2px solid #f7ffd6; outline-offset: -2px; }
  & :is(.settings-shell-full,.settings-dialog,.composer-shell) [aria-invalid="true"] { outline: 2px solid #ff9284; outline-offset: -2px; }

  /* Session context, usage and permission surfaces. */
  & .session-context-card.panel-card { background: transparent; border-radius: 0; }
  & :is(.session-context-heading h2,.session-context-dialog h2,.usage-details-heading) { font-family: var(--fuse-title); color: var(--fuse-gold); font-weight: 700; letter-spacing: .04em; }
  & :is(.session-context-branch,.session-context-count,.session-context-inline-value,.session-context-inline-status.badge,.context-inspector-heading-value,.usage-cache-rate) { border-radius: 0; font-family: var(--font-mono); color: var(--fuse-mint); }
  & .session-context-count, & .session-context-branch, & .session-context-inline-value { background: #050f0a; box-shadow: inset 1px 1px 0 #010503, inset 0 0 0 1px #223d2d; }
  & .session-context-body { padding-block-start: 6px; }
  & .session-context-group-head { background: linear-gradient(90deg,#1b3b28,#132a1d); box-shadow: inset 2px 2px 0 #d5ff8a26, inset 0 -2px #020805; }
  & :is(.session-context-open,.session-context-card .btn,.session-context-dialog .btn,.session-context-full-list .session-context-row,.session-context-resize::after,.session-context-inline-activity,.session-context-collaboration-icon,.context-inspector-summary,.context-inspector-kpis,.usage-call-body,.turn-usage-capsule,.usage-call-toggle) { border-radius: 0; }
  & :is(.session-context-preview,.session-context-roster,.session-context-todo-body,.usage-call-body,.context-inspector-summary) { background: #06110b; border-radius: 0; box-shadow: inset 2px 2px 0 #010503, inset 0 0 0 1px #1f3a2a; }
  & :is(.session-context-disclose[aria-expanded="true"] .session-context-icon,.session-context-disclose[aria-expanded="true"] .session-context-caret,.session-context-more,.session-context-delegate[data-status="running"] .session-context-delegate-status) { color: var(--fuse-lime); }
  & .session-context-delegate[data-status="waiting_permission"] .session-context-delegate-status { color: var(--fuse-gold); }
  & .session-context-toggle[data-new-content="true"]::after { border-radius: 0; background: var(--fuse-gold); box-shadow: 0 0 0 1px #020805; }
  & :is(.session-context-open,.session-context-disclose,.usage-call-toggle):not(:disabled):hover { outline: 1px solid #ffca5480; outline-offset: -1px; }
  & .session-context-delegate[data-status="failed"] .session-context-delegate-status, & .session-context-read-error { color: #ff9c8c; }
  & .session-context-resize:is(:hover,:focus-visible)::after { background: var(--fuse-lime); }
  & .context-inspector-trigger[aria-expanded="true"], & .context-inspector-trigger.active { background: var(--fuse-sparks), var(--fuse-cells-lit), var(--fuse-turf-sm) #10241a; color: #ffe9a6; box-shadow: var(--fuse-sunk-sm), inset 0 0 0 1px #ffca5499; }
  & .context-inspector-summary-row strong { font-family: var(--font-mono); }
  & .context-inspector-summary-row[data-compaction-due="true"] strong { color: var(--fuse-gold); }
  & :is(.context-capacity-track,.context-capacity-track > span,.turn-usage-bar) { border-radius: 0; }
  & :is(.message-error,.shortcut-error,.settings-config-sync-alert.error,.background-task-error) { color: #ff9c8c; }
  & :is(.session-context-toggle,.context-inspector-trigger):focus-visible { outline: 2px solid #f7ffd6; outline-offset: -2px; }
}`,

  'type.css': `:root[data-theme="dark"] {
  & :is(.sidebar,.conversation-topbar,.composer-shell,.settings-shell,.settings-shell-full,.session-context-surface,.tool-row,.context-menu,.composer-autocomplete) { font-family: var(--font-sans); }
  & :is(.message-row.user .message-bubble,.message-user-text,.prose-chat,.composer-input,.composer-placeholder,.message-edit-input) { font-family: var(--font-reply); }
  & :is(.brand,.ct-title,.sidebar-list-label,.sidebar-session-group-title,.settings-page-heading h1,.settings-section-title,.settings-card-heading,.session-context-heading h2,.usage-details-heading,.composer-model-heading,.empty-hero h1,.prose-chat :is(h1,h2,h3)) {
    font-family: var(--fuse-title); font-weight: 700; letter-spacing: .035em; color: #cdff92;
  }
  & :is(.tool-row-name,.tool-row-state,.tool-row-status,.code-block-head,.prose-chat code,.prose-chat pre,.code-block pre,.code-block code,.tool-row-body pre,.permission-card-args,.composer-ac-path,.shortcut-key-part) {
    font-family: var(--font-mono); font-variant-ligatures: none;
  }
  & :is(.message-timestamp,.composer-model-rail-count,.composer-model-thinking-level,.composer-model-option-ctx,.context-inspector-heading-value,.context-inspector-ring-value,.context-inspector-summary-values,.turn-usage-total,.turn-usage-cost-value,.usage-metric strong,.usage-cache-rate,.session-context-count,.settings-font-size-percent) {
    font-family: var(--font-mono); font-variant-numeric: tabular-nums slashed-zero; letter-spacing: 0;
  }
}`,
};
