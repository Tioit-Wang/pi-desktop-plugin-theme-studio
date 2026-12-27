// Control surfaces: obsidian slabs, amethyst inlays and wing-tipped selection.
// Menus mount in document-level portals, so every file scopes from the theme root.
export const controls = {
  'relic.css': `@keyframes end-ember {
  0%, 100% { opacity: 1; }
  50% { opacity: .4; }
}
:root[data-theme="dark"] {
  scrollbar-color: #6d4b9a #120c22;

  & .sidebar {
    background:
      linear-gradient(180deg,#150f28e6,#1b1233c7 46%,#140e26e6),
      var(--end-isle) center bottom 38px / 104% auto no-repeat,
      var(--end-sky) 10px 0 / 232px auto,
      linear-gradient(158deg,#3b1f5c,#17112c 46%,#2c1747);
    box-shadow: inset -1px 0 #b48adf66, inset -8px 0 18px -12px #05030c;
  }
  @media (min-height: 600px) {
    & .sidebar-primary-nav::before {
      content: ''; flex: none; height: clamp(76px, 12vh, 112px); margin: 4px 0 8px; pointer-events: none;
      background:
        var(--end-wing) 14px 50% / auto 34% no-repeat,
        var(--end-dragon) right 2% center / auto 96% no-repeat,
        var(--end-isle) left -14px bottom -10px / 34% auto no-repeat,
        var(--end-isle) right -10px bottom -8px / 28% auto no-repeat,
        var(--end-sky) center / 146px auto,
        radial-gradient(ellipse at 60% 40%,#8a4794,#28193d 68%,#150f24);
      border-radius: 4px 16px 4px 16px;
      box-shadow: inset 0 0 0 1px #c79bf099, inset 0 0 0 3px #150e26, 0 2px 8px #0c071680;
      image-rendering: pixelated;
    }
  }
  & :is(.sidebar-header,.sidebar-footer,.main-titlebar,.conversation-topbar,.work-panel-header) {
    background: linear-gradient(90deg,#2a1c42,#191329 72%,#271a3e);
    box-shadow: inset 0 -1px #b48adf4d, inset 0 1px #f4dcff1f;
  }

  /* Primary navigation: beveled obsidian, crystal edge, wing-tipped selection. */
  & .sidebar-primary-item {
    border-radius: 2px 11px 2px 11px; padding: 0 10px 0 11px; color: #e4d7f6; font-family: var(--font-sans);
    background: linear-gradient(100deg,#251b3a,#1b142d 62%,#221a38);
    box-shadow: inset 0 0 0 1px #8f6bc02e, inset 2px 0 #7d5aa766, inset 0 -2px #0b0715cc;
    transition: color .14s var(--end-ease), box-shadow .18s var(--end-ease), transform .12s var(--end-snap);
  }
  & .sidebar-primary-item > svg { color: #c9a2f2; transition: color .14s var(--end-ease), filter .18s var(--end-ease); }
  & .sidebar-primary-item:not(:disabled):hover {
    background: linear-gradient(100deg,#34234f,#241936 60%,#2f2048); color: #fcf3ff;
    box-shadow: inset 0 0 0 1px #c79bf0a6, inset 3px 0 var(--end-flame), inset 0 -2px #0b0715cc, 0 0 14px #a45cff47;
  }
  & .sidebar-primary-item:not(:disabled):hover > svg { color: var(--end-flame); filter: drop-shadow(0 0 5px #c47dff99); }
  & .sidebar-primary-item:not(:disabled):active { transform: translateY(1px); box-shadow: inset 0 0 0 1px #c79bf0a6, inset 3px 0 var(--end-flame), inset 0 2px 4px #05030c99; }
  & .sidebar-primary-item:focus-visible { outline: 2px solid var(--end-pearl); outline-offset: -2px; }
  & .sidebar-primary-item:is(.active,[aria-current="page"],[aria-selected="true"]) {
    color: #fff1ff;
    background:
      var(--end-wing) right 7px center / auto 18px no-repeat,
      linear-gradient(96deg,#5a3780 0,#3c2759 54%,#57347f calc(100% - 32px),#3a2358 calc(100% - 24px),#7a4aa8 calc(100% - 24px) calc(100% - 15px),#4a2c6d calc(100% - 15px) calc(100% - 7px),transparent calc(100% - 7px));
    box-shadow: inset 3px 0 var(--end-flame), inset 0 1px #efd2ff66, inset 0 -2px #140c26, 0 0 16px #9f5bff40;
  }
  & .sidebar-primary-item:is(.active,[aria-current="page"]) > svg { color: #fff0ff; filter: drop-shadow(0 0 5px #e7b3ff); }
  & .sidebar-primary-item[data-nav="new-task"] {
    height: 36px; padding-right: 38px; font-weight: 600; color: #fff0ff;
    background: var(--end-gem) right 9px center / 20px 20px no-repeat, linear-gradient(100deg,#4d2c73,#2c1a47 68%,#472a6b);
    box-shadow: inset 0 0 0 1px #d0a6ff99, inset 0 0 0 3px #170f2a, inset 0 -2px #0e0818cc, 0 2px 0 #0c0716;
  }
  & .sidebar-primary-item[data-nav="new-task"]:not(:disabled):hover {
    background: var(--end-gem) right 9px center / 20px 20px no-repeat, linear-gradient(100deg,#5f3890,#37215a 68%,#5a3688);
    box-shadow: inset 0 0 0 1px #f0d0ffcc, inset 0 0 0 3px #1d1233, inset 0 -2px #0e0818cc, 0 0 18px #b469ff66, 0 2px 0 #0c0716;
  }
  & .sidebar-primary-item[data-nav="new-task"]:is(.active,[aria-current="page"]) {
    background: var(--end-gem) right 9px center / 20px 20px no-repeat, linear-gradient(100deg,#6a3f99,#3f2767 68%,#5c3790);
  }
  & :is(.sidebar-session-group-title,.sidebar-list-label,.sidebar-session-group-header) { font-family: var(--end-display); font-weight: 700; letter-spacing: .07em; color: var(--end-gold); }

  /* Session rows: quiet obsidian strips; the chosen row ends in a feathered wing. */
  & .thread-item {
    min-height: 31px; padding-right: 5px; border-radius: 2px 10px 2px 10px; color: #ddd0ef;
    background: linear-gradient(92deg,#1e1731e6,#191327b8 68%,#1d1631cc);
    box-shadow: inset 0 0 0 1px #9773c226, inset 0 -1px #0c0818b3;
    transition: color .14s var(--end-ease), box-shadow .18s var(--end-ease);
  }
  & .thread-item:hover { background: linear-gradient(100deg,#342350,#251a3a 72%,#2d2045); color: #f9efff; box-shadow: inset 0 0 0 1px #b88de65c, inset 2px 0 #a57ad4; }
  & .thread-item.active {
    color: #ffeaff;
    background:
      var(--end-wing) right 6px center / auto 16px no-repeat,
      linear-gradient(94deg,#4f2f78 0,#35214f 48%,#4e2e75 calc(100% - 30px),#3a2258 calc(100% - 22px),#6a4098 calc(100% - 22px) calc(100% - 13px),#432868 calc(100% - 13px) calc(100% - 6px),transparent calc(100% - 6px));
    box-shadow: inset 3px 0 var(--end-flame), inset 0 1px #efd2ff59, inset 0 -2px #150c26, 0 0 14px #9f5bff38;
  }
  & .thread-item.selected:not(.active) { background: linear-gradient(100deg,#33225a,#221939 70%); color: #f2e6ff; box-shadow: inset 2px 0 var(--end-pearl), inset 0 0 0 1px #90f5e63d; }
  & .thread-item.selected.active { box-shadow: inset 3px 0 var(--end-flame), inset 0 0 0 1px #90f5e659, 0 0 14px #9f5bff38; }
  & .thread-item:not(.active):not(:hover):has(> .thread-item-status.permission) { background: linear-gradient(96deg,#33205a,#231838 70%); color: #fbefff; box-shadow: inset 2px 0 #d9a6ffcc, inset 0 0 0 1px #b88de63d; }
  & .thread-item:focus-within { box-shadow: inset 0 0 0 1px #90f5e68c, inset 2px 0 var(--end-pearl); }
  & .thread-item:is(.active,.selected) .thread-item-title { color: #ffeaff; font-weight: 600; }
  & .thread-item-title { font-family: var(--font-sans); }
  & .thread-item.archived { opacity: .62; }
  & .thread-item-status.selected::before { width: 5px; height: 15px; border-radius: 1px 3px 1px 3px; background: linear-gradient(180deg,#f1d6ff,#8ef5e6 58%,#6d43a0); box-shadow: 0 0 8px #8ef5e680; }
  & .thread-item-status.running::before { width: 6px; height: 6px; border-radius: 1px; background: var(--end-gold); box-shadow: 0 0 0 2px #ffda9633, 0 0 8px #ffda9680; }
  & .thread-item-status.permission::before { border-radius: 1px; transform: rotate(45deg); background: #d9a6ff; box-shadow: 0 0 0 2px #be8cff33; }
  & :is(.thread-item-status.completed,.thread-item-status.failed) { border-radius: 2px 5px 2px 5px; box-shadow: inset 0 0 0 1px #ffffff1f; }
  & .thread-item-pin { color: var(--end-gold); }
  & .thread-item-more:is(:hover,:focus-visible,[aria-expanded="true"]) { background: #3e2b5c; color: #fff0ff; border-radius: 2px 6px; box-shadow: inset 0 0 0 1px #c79bf073; }

  /* Buttons: cut obsidian slabs; the primary carries the amethyst bevel. */
  & .btn {
    border-radius: 3px 10px 3px 10px; padding: 7px 14px; font-family: var(--font-sans); letter-spacing: .02em;
    box-shadow: inset 0 0 0 1px #d3a8ff3d, inset 0 0 0 2px #120c20a6, inset 0 1px #ffffff24;
    transition: background-color .14s var(--end-ease), color .14s var(--end-ease), box-shadow .18s var(--end-ease), transform .12s var(--end-snap), opacity .14s var(--end-ease);
  }
  & .btn:not(:disabled,[aria-disabled="true"]):active { transform: translateY(1px) scale(.985); }
  & .btn-primary {
    background: linear-gradient(158deg,#f6d3ff 0,#e0a1ff 32%,#b46be6 68%,#8440b8); color: #1a0c2b; font-weight: 700;
    box-shadow: inset 0 0 0 1px #ffeaffb3, inset 0 0 0 2px #b06be033, inset 0 -2px #5a2585cc, 0 0 16px #b469ff59;
  }
  & .btn-primary:not(:disabled,[aria-disabled="true"]):hover { background: linear-gradient(158deg,#fde4ff,#efb8ff 36%,#c680f5 72%,#9a4ed2); box-shadow: inset 0 0 0 1px #ffffff, inset 0 -2px #5a2585cc, 0 0 22px #c47dff8c; }
  & .btn-secondary {
    background: var(--end-facet), linear-gradient(150deg,#3c2b59,#281c3d 60%,#34254e); color: #f4e9ff;
    box-shadow: inset 0 0 0 1px #a67dd67a, inset 0 0 0 2px #140d22b3, inset 0 2px #e3c8ff2e;
  }
  & .btn-secondary:not(:disabled,[aria-disabled="true"]):hover { background: var(--end-facet), linear-gradient(150deg,#4c366e,#33244c 60%,#432e63); box-shadow: inset 0 0 0 1px #d9b3ffb3, inset 0 2px #f0dcff3d, 0 0 14px #a45cff3d; }
  & .btn-ghost { background: transparent; color: #ded0f0; box-shadow: none; }
  & .btn-ghost:not(:disabled,[aria-disabled="true"]):hover { background: #2e2045; color: #fff2ff; box-shadow: inset 0 0 0 1px #a67dd666, inset 2px 0 var(--end-flame); }
  & .btn:is(:disabled,[aria-disabled="true"]) { background: repeating-linear-gradient(135deg,#2a2238 0 6px,#231c2f 6px 12px); color: #9c90b0; box-shadow: inset 0 0 0 1px #6a5c8033; opacity: 1; }
  & .btn:focus-visible { outline: 2px solid var(--end-pearl); outline-offset: -2px; }

  & .icon-btn:not(.mode-chip):not(.composer-model-thinking-chip) {
    border-radius: 3px 8px 3px 8px;
    transition: background-color .14s var(--end-ease), color .14s var(--end-ease), box-shadow .16s var(--end-ease), transform .12s var(--end-snap);
  }
  & .icon-btn:not(.mode-chip):not(.composer-model-thinking-chip):not(:disabled,[aria-disabled="true"]):hover { background: #3a2857; color: #fff1ff; box-shadow: inset 0 0 0 1px #c79bf073, 0 0 12px #a45cff38; }
  & .icon-btn:not(.mode-chip):not(.composer-model-thinking-chip).active { background: #4a3069; color: #fff0ff; box-shadow: inset 0 0 0 1px #e0bcffa6, inset 0 -2px var(--end-pearl); }
  & .icon-btn:not(.mode-chip):not(.composer-model-thinking-chip):is(:disabled,[aria-disabled="true"]) { color: #8d81a3; }

  /* Tool rows: the call slab; state lives in the rail, the ink and the hatch. */
  & .tool-row {
    --end-state: #c3a7ff; position: relative; margin: 6px 0; padding: 3px 10px 3px 9px; border-radius: 3px 10px 3px 10px;
    background: linear-gradient(100deg,#241b38f2,#1a1329f2 72%,#201730f2);
    box-shadow: inset 3px 0 var(--end-state), inset 0 0 0 1px #a67dd63d, inset 0 1px #ecd4ff24, 0 1px 0 #0a0614;
    transition: background-color .16s var(--end-ease), box-shadow .18s var(--end-ease);
  }
  & .tool-row:is(.open,:hover) { background: linear-gradient(100deg,#33254e,#241a3a 72%,#2d2044); box-shadow: inset 3px 0 var(--end-state), inset 0 0 0 1px #c09ae66b, inset 0 1px #f6e2ff33; }
  & .tool-row :is(.tool-row-icon,.tool-row-state,.tool-row-status) { color: var(--end-state); }
  & .tool-row .tool-row-name { color: #f1e6ff; font-family: var(--font-mono); }
  & .tool-row .tool-row-state-dot, & .tool-row .activity-marker { border-radius: 1px; background: var(--end-state); box-shadow: 0 0 6px color-mix(in srgb,var(--end-state) 70%,transparent); }
  & .tool-row .tool-spinner { border-color: color-mix(in srgb,var(--end-state) 30%,transparent); border-top-color: var(--end-state); }
  & .tool-row[data-tool-kind="bash"] .tool-row-name { color: var(--end-pearl); }
  & .tool-row-body { background: #120e20f2; border-radius: 3px 8px; box-shadow: inset 0 0 0 1px #a67dd62e, inset 0 2px 6px #05030c80; }
  & .tool-row-body pre { font-family: var(--font-mono); }
  & .tool-row.status-running, & .tool-row[data-status="running"] {
    background: var(--end-conduit) right 10px bottom 5px / 68px 3px no-repeat, linear-gradient(100deg,#30273f,#221b35 72%,#2b2140);
    box-shadow: inset 3px 0 var(--end-state), inset 0 0 0 1px #ffda9659, inset 0 1px #ffe9bd33, 0 0 14px #ffda9629;
  }
  & .tool-row.status-running .tool-row-state-dot, & .tool-row.status-running .activity-marker { width: 6px; height: 6px; box-shadow: 0 0 0 2px #ffda9633, 0 0 8px #ffda96a6; animation: end-ember 1.1s steps(4) infinite; }
  & .tool-row.status-success, & .tool-row[data-status="success"] { box-shadow: inset 3px 0 var(--end-state), inset 0 0 0 1px #7eeaca4d, inset 0 1px #c8fff233, 0 0 12px #7eeaca1f; }
  & .tool-row.status-denied, & .tool-row[data-status="denied"] { background: var(--end-facet), linear-gradient(100deg,#2e2136,#211828 72%,#2a1d31); box-shadow: inset 3px 0 var(--end-state), inset 0 0 0 1px #ffab8059; }
  & .tool-row.status-skipped, & .tool-row[data-status="skipped"] { background: linear-gradient(100deg,#1f1a2d,#181323); box-shadow: inset 3px 0 var(--end-state), inset 0 0 0 1px #aaa0be33; }
  & .tool-row.status-skipped :is(.tool-row-name,.tool-row-icon,.tool-row-state,.tool-row-status) { opacity: .8; }
  & .tool-row.status-error, & .tool-row[data-status="error"] {
    color: #ffe2e8;
    background: repeating-linear-gradient(135deg,#3c1a2b 0 7px,#2c1422 7px 14px);
    box-shadow: inset 4px 0 var(--end-state), inset 0 0 0 1px #ff94ad99, inset 0 0 0 3px #1b0a13, 0 0 16px #ff6f8b3d;
  }
  & .tool-row.status-error :is(.tool-row-name,.tool-row-state,.tool-row-status) { color: #ffc4d2; }
  & .tool-row.status-error .tool-row-status { font-weight: 700; letter-spacing: .03em; }
  & .tool-row.status-error .tool-row-state-dot, & .tool-row.status-error .activity-marker { width: 7px; height: 7px; border-radius: 1px; background: #ff94ad; box-shadow: 0 0 0 2px #ff94ad40; animation: none; }
  & .tool-row.status-error .tool-row-body { background: #1f0d16; box-shadow: inset 0 0 0 1px #ff94ad59, inset 0 0 0 3px #150810; }
  & .tool-row.status-error :is(.tool-row-header,.tool-row-body) { color: #ffd6df; }
  & .tool-row.thinking { --end-state: #bea0ff; background: var(--end-facet), linear-gradient(100deg,#272041,#1c1731); box-shadow: inset 3px 0 var(--end-state), inset 0 0 0 1px #bea0ff4d; }
  & .tool-row:focus-visible { outline: 2px solid var(--end-pearl); outline-offset: -2px; }

  & .code-block { background: #100d1ef7; border: 1px solid #4a385e; border-radius: 3px 10px; box-shadow: var(--end-cut); }

  @media (prefers-reduced-motion: reduce) {
    & .tool-row .tool-row-state-dot, & .tool-row .activity-marker { animation: none !important; }
    & :is(.sidebar-primary-item,.thread-item,.btn,.icon-btn) { transition: none !important; }
  }
}`,

  'ritual.css': `:root[data-theme="dark"] {
  /* Composer: an obsidian energy channel with luminous double rails. */
  & .composer-shell {
    border-radius: 4px 16px 4px 16px;
    background: var(--end-conduit) left 10px bottom 3px / calc(100% - 20px) 3px no-repeat, var(--end-facet), var(--end-plate);
    border: 1px solid #7d58a6;
    box-shadow: inset 0 0 0 2px #140d24b3, inset 0 1px #f2d8ff4d, inset 0 -3px #0c0718cc, var(--end-cut), 0 12px 30px #06030fb3;
    transition: border-color .18s var(--end-ease), box-shadow .22s var(--end-ease);
  }
  & .composer-shell:focus-within {
    border-color: #d9b0ff;
    box-shadow: inset 0 0 0 2px #1a102e, inset 0 0 24px #7a3fc03d, var(--end-cut), 0 0 0 3px #9b5bff38, 0 14px 32px #06030fcc;
  }
  & .composer-shell.is-drop-target { outline: 2px dashed var(--end-pearl); outline-offset: 3px; border-color: var(--end-pearl); }
  & .composer-input-wrap {
    background: linear-gradient(180deg,#0f0b1d,#130e24 68%,#0d091a); border-radius: 3px 11px;
    box-shadow: inset 0 0 0 1px #6f4f9740, inset 0 2px 6px #05030bcc, inset 3px 0 #a678d64d;
    transition: box-shadow .18s var(--end-ease);
  }
  & .composer-input-wrap:focus-within { box-shadow: inset 0 0 0 1px #b88de67a, inset 0 2px 6px #05030bcc, inset 3px 0 var(--end-pearl), 0 0 12px #8ef5e62e; }
  & .composer-input { caret-color: var(--end-pearl); font-family: var(--font-reply); }
  & .composer-input::selection { background: #4b2b78; color: #fdf4ff; }
  & .composer-placeholder { font-family: var(--font-reply); color: var(--placeholder-ink); }

  /* Toolbar triggers: cut rune tabs with crystal corner inlays. */
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn) {
    border-radius: 0 !important;
    clip-path: polygon(0 0,calc(100% - 9px) 0,100% 9px,100% 100%,9px 100%,0 calc(100% - 9px));
    color: #e9dcfa !important;
    background:
      linear-gradient(135deg,#d0a6ff4d 0 5px,transparent 5px) left top / 11px 11px no-repeat,
      linear-gradient(315deg,#d0a6ff4d 0 5px,transparent 5px) right bottom / 11px 11px no-repeat,
      linear-gradient(160deg,#35264f,#221935 58%,#2c2043);
    box-shadow: inset 0 0 0 1px #b48adf5c, inset 0 0 0 2px #130c22b3, inset 0 1px #f4dcff3d, 0 1px 0 #0a0614;
    transition: color .14s var(--end-ease), box-shadow .18s var(--end-ease), transform .12s var(--end-snap), filter .16s var(--end-ease);
  }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn):not(:disabled,[aria-disabled="true"]):hover {
    background:
      linear-gradient(135deg,#f0d0ff7a 0 5px,transparent 5px) left top / 11px 11px no-repeat,
      linear-gradient(315deg,#f0d0ff7a 0 5px,transparent 5px) right bottom / 11px 11px no-repeat,
      linear-gradient(160deg,#4a326f,#2e2049 58%,#3c285d) !important;
    color: #fff4ff !important;
    box-shadow: inset 0 0 0 1px #e6c1ffbf, inset 0 0 0 2px #1a102e, inset 0 1px #ffffff33, 0 0 16px #b469ff66, 0 0 3px #f0c8ff99;
  }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn):not(:disabled,[aria-disabled="true"]):active {
    &:not(.composer-model-thinking-chip) { transform: translateY(1px); }
    box-shadow: inset 0 0 0 1px #e6c1ffbf, inset 0 2px 5px #090512cc, 0 0 10px #b469ff4d;
  }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn):is([aria-expanded="true"],.active,[data-open="true"]) {
    background:
      linear-gradient(135deg,#ffe4ffa6 0 5px,transparent 5px) left top / 11px 11px no-repeat,
      linear-gradient(315deg,#ffe4ffa6 0 5px,transparent 5px) right bottom / 11px 11px no-repeat,
      linear-gradient(160deg,#5e3c90,#3c2563 62%,#4d2f7a) !important;
    color: #fff0ff !important;
    box-shadow: inset 0 0 0 1px #f6d6ffbf, inset 0 0 0 2px #1d1133, inset 0 -2px var(--end-pearl), 0 0 18px #b469ff73 !important;
  }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn):not(.composer-permission .mode-chip):is(:disabled,[aria-disabled="true"]) {
    background: repeating-linear-gradient(135deg,#2a2238 0 5px,#231c2f 5px 10px) !important;
    color: #9a8db0 !important;
    box-shadow: inset 0 0 0 1px #6a5c8033 !important;
  }
  & .composer-permission .mode-chip:disabled, & .composer-permission .mode-chip[aria-disabled="true"] {
    background: linear-gradient(160deg,#33244e,#221935 58%,#2b1f42) !important;
    color: #d9c8f2 !important;
    box-shadow: inset 0 0 0 1px #b48adf5c, inset 0 -2px #8ef5e6 !important; opacity: 1;
  }
  & .composer-permission .mode-chip:is(:disabled,[aria-disabled="true"]):hover { background: linear-gradient(160deg,#33244e,#221935 58%,#2b1f42) !important; color: #d9c8f2 !important; }
  & .composer-permission .mode-chip > svg { color: var(--end-gold); }
  & .composer-mode-chip[data-mode="agent"] .composer-mode-chip-label { color: var(--end-pearl); font-weight: 700; }
  & .composer-mode-chip[data-mode="plan"] .composer-mode-chip-label { color: var(--end-gold); font-weight: 700; }
  & .composer-mode-chip-caret, & .composer-model-thinking-chevron { color: #c1a5e6; }
  & .composer-plus > .icon-btn > svg { color: var(--end-flame); }
  & .composer-model-thinking-icon { background: var(--end-gem) center / contain no-repeat; image-rendering: pixelated; }
  & .composer-model-thinking-icon > svg { color: transparent; }
  & .composer-model-thinking-level { background: #150f27; color: var(--end-pearl); border-radius: 2px 6px; box-shadow: inset 0 0 0 1px #8ef5e63d; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
  & .composer-toolbar .stop-btn {
    border-radius: 3px 10px 3px 10px; color: #ffd6e0;
    background: repeating-linear-gradient(135deg,#4a1c2a 0 4px,#2c1420 4px 8px);
    box-shadow: inset 0 0 0 1px #ff94adcc, inset 0 2px 5px #1a0710, 0 0 12px #ff6f8b40;
  }
  & .composer-toolbar .stop-btn:hover { background: repeating-linear-gradient(135deg,#5c2233 0 4px,#371826 4px 8px); box-shadow: inset 0 0 0 1px #ffb4c4, 0 0 16px #ff6f8b66; }

  /* Send: a faceted amethyst core; it dulls into a grey shard when disabled. */
  & .send-btn {
    border-radius: 0; color: #190b2c;
    clip-path: polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);
    background: var(--end-gem) center / 28px 28px no-repeat, #2a1840;
    box-shadow: inset 0 0 0 1px #c79bf0a6, inset 0 0 0 3px #1a102e, 0 0 14px #9b5bff59;
    transition: box-shadow .18s var(--end-ease), filter .16s var(--end-ease), transform .12s var(--end-snap), background-color .16s var(--end-ease);
  }
  & .send-btn:not(:disabled,[aria-disabled="true"]):hover {
    opacity: 1; filter: brightness(1.12) saturate(1.08); transform: translateY(-1px);
    box-shadow: inset 0 0 0 1px #f6dcff, inset 0 0 0 3px #241338, 0 0 20px #c47dffa6, 0 0 4px #ffffff66;
  }
  & .send-btn:not(:disabled,[aria-disabled="true"]):active {
    transform: translateY(1px) scale(.96); filter: brightness(.92);
    box-shadow: inset 0 0 0 1px #c79bf0a6, inset 0 2px 5px #090512cc, 0 0 10px #9b5bff59;
  }
  & .send-btn:is(:disabled,[aria-disabled="true"]) {
    opacity: 1; color: #8275a0; filter: saturate(.35);
    background: var(--end-gem-dim) center / 28px 28px no-repeat, #1b1526;
    box-shadow: inset 0 0 0 1px #51446566;
  }

  /* Prompt chips: crystal tags keyed by kind. */
  & :is(.composer-chip,.composer-expert-chip,.directory-reference-card,.chat-command-chip) { --end-node: #c6b2ff; }
  & :is(.composer-chip[data-kind="agent"],.composer-expert-chip,.composer-chip[data-kind="code"]) { --end-node: var(--end-pearl); }
  & :is(.directory-reference-card,.composer-chip[data-kind="dir"],.composer-chip[data-kind="archive"]) { --end-node: var(--end-gold); }
  & :is(.composer-chip[data-kind="skill"],.composer-chip[data-kind="task"],.composer-chip[data-kind="session"]) { --end-node: var(--end-flame); }
  & .composer-expert-chip.is-unavailable { --end-node: #ff94ad; }
  & :is(.composer-input .composer-chip,.message-row.user .composer-chip,.composer-expert-chip,.directory-reference-card,.chat-command-chip,.composer-queued-prompt) {
    border-radius: 2px 8px 2px 8px; color: #fbf2ff;
    background:
      linear-gradient(135deg,color-mix(in srgb,var(--end-node) 30%,transparent) 0 5px,transparent 5px) left top / 10px 10px no-repeat,
      color-mix(in srgb,var(--end-node) 13%,#170f27);
    box-shadow: inset 2px 0 var(--end-node), inset 0 0 0 1px color-mix(in srgb,var(--end-node) 30%,transparent);
  }
  & :is(.composer-chip-icon,.composer-chip-extra,.directory-reference-type) { color: var(--end-node); }
  & :is(.composer-chip,.composer-expert-chip,.directory-reference-card):is(:hover,:focus-within) { outline: 1px solid var(--end-node); outline-offset: -1px; background-color: color-mix(in srgb,var(--end-node) 20%,#170f27); }
  & :is(.composer-chip-remove,.directory-reference-remove,.composer-expert-chip-remove):is(:hover,:focus-visible) { color: #ffd2dc; background: #57243a; border-radius: 2px; box-shadow: inset 0 0 0 1px #ff94ada6; }
  & .composer-chip-icon[data-mono] { font-family: var(--font-mono); background: #130e24; box-shadow: inset 0 0 0 1px #8ef5e63d; border-radius: 2px; }
  & .composer-ac-footer { background: #150f27; border-color: #6a4b92; }
  & :is(.composer-ac-hl,.composer-ac-item[aria-selected="true"] .composer-ac-name) { color: var(--end-gold); }
  & :is(.composer-ac-icon,.composer-ac-path) { color: var(--end-pearl); font-family: var(--font-mono); }

  /* Focus rings sit inside the control so host clipping never eats them. */
  & :is(.sidebar,.chat-surface,.composer-shell,.composer-toolbar,.settings-shell-full,.settings-dialog,.dialog,.session-context-surface,.context-inspector-popover,.plan-approval-menu,[role="menu"],[role="listbox"],[role="dialog"]) :is(button,input,select,textarea,a,[role="option"],[role="menuitem"],summary):focus-visible,
  & :is(.sidebar-primary-item,.thread-item,.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn,.btn,.icon-btn,.send-btn,.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.session-context-toggle,.context-inspector-trigger,.composer-model-option,.composer-plus-item,.composer-menu-entry):focus-visible {
    outline: 2px solid var(--end-pearl); outline-offset: -2px;
  }

  @media (prefers-reduced-motion: reduce) {
    & :is(.send-btn,.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn,.composer-shell,.composer-input-wrap,.composer-chip) { transition: none !important; }
    & .send-btn:not(:disabled,[aria-disabled="true"]):hover, & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn):not(:disabled,[aria-disabled="true"]):active { transform: none; }
  }
}`,

  'menus.css': `@keyframes end-rise {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: none; }
}
:root[data-theme="dark"] {
  /* Portaled menus and dialogs: obsidian plates with a crystal double line. */
  & :is(.composer-model-thinking-menu,.composer-mode-menu,.composer-permission-menu,.composer-plus-menu,.composer-model-menu,.composer-autocomplete,.composer-expert-hover-card,.model-context-hud,.plan-approval-menu,.settings-dialog,.settings-font-menu,.settings-language-menu,.settings-theme-menu,.settings-menu-select-menu,.agent-capability-menu,.session-context-surface,.session-context-dialog,.context-inspector-popover,.turn-usage-popover,.context-menu) {
    color: #f3e9ff;
    border: 1px solid #8a63b5;
    border-radius: 4px 14px 4px 14px;
    background: var(--end-obsidian) 0 0 / 24px 24px, linear-gradient(116deg,#2f2143eb,#1e192ff0 58%,#241c38eb);
    box-shadow: inset 0 0 0 2px #120b20b3, inset 0 1px #f4dcff33, 0 0 0 1px #c79bf033, 0 16px 40px #05030cb3;
    backdrop-filter: none;
  }
  & :is(.composer-model-rail,.settings-nav.sidebar-surface,.session-context-heading,.model-context-hud) { background: var(--end-obsidian) 0 0 / 24px 24px, linear-gradient(160deg,#241a3a,#171128); }
  & .composer-model-rail { box-shadow: inset -1px 0 #8a63b54d; }
  & .composer-menu-separator { height: 1px; background: linear-gradient(90deg,transparent,#b48adf73 16% 84%,transparent); }
  & .composer-plus-sep { height: 6px; }
  & :is(.composer-model-group-label,.composer-mode-menu-group,.composer-plus-menu-section,.composer-model-reasoning-label,.settings-nav-group-label,.settings-font-group-label,.composer-plus-menu-meta) { font-family: var(--end-display); font-weight: 700; color: var(--end-gold); letter-spacing: .07em; }
  & :is(.composer-model-heading,.usage-details-heading,.subagent-topology-node-title) { font-family: var(--end-display); color: #f9e5ff; letter-spacing: .04em; }

  & :is(.composer-plus-item,.composer-menu-entry,.composer-menu-back,.composer-model-rail-item,.composer-model-option,.composer-model-row,.composer-ac-item,.plan-approval-menu-item,.settings-font-item,.settings-language-option,.settings-theme-option,.settings-menu-select-option,.settings-nav-item,.settings-segment-item,.context-menu-item,.session-context-row) {
    border-radius: 2px 8px 2px 8px;
    transition: color .13s var(--end-ease), background-color .13s var(--end-ease), box-shadow .16s var(--end-ease);
  }
  & :is(.composer-plus-item,.composer-menu-entry,.composer-menu-back,.composer-model-rail-item,.composer-model-option,.composer-ac-item,.plan-approval-menu-item,.settings-font-item,.settings-language-option,.settings-theme-option,.settings-menu-select-option,.settings-nav-item,.settings-segment-item,.context-menu-item,.session-context-row):not(:disabled,[aria-disabled="true"]):is(:hover,.kb-active,.is-active) {
    background: #3d2b5b; color: #fff2ff; box-shadow: inset 2px 0 #c9a2f2, inset 0 0 0 1px #c79bf04d;
  }
  & :is(.composer-plus-item,.composer-model-rail-item,.composer-model-option,.composer-ac-item,.settings-font-item,.settings-language-option,.settings-theme-option,.settings-menu-select-option,.settings-nav-item,.settings-segment-item):not(:disabled,[aria-disabled="true"]):is(.active,.is-current,[aria-checked="true"],[aria-selected="true"]) {
    background: linear-gradient(100deg,#573573,#3a2755 62%,#5e3a86); color: #fff0ff;
    box-shadow: inset 3px 0 var(--end-flame), inset 0 0 0 1px #d9b0ff59, 0 0 12px #9f5bff2e;
  }
  & :is(.composer-plus-item,.composer-model-rail-item,.composer-model-option,.composer-ac-item,.settings-font-item,.settings-language-option,.settings-theme-option,.settings-menu-select-option,.settings-nav-item,.settings-segment-item,.context-menu-item):is(:focus-visible,.kb-active) { outline: 2px solid var(--end-pearl); outline-offset: -2px; }
  & :is(.composer-plus-item,.composer-menu-entry,.composer-menu-back,.composer-model-option,.composer-ac-item,.settings-font-item,.settings-language-option,.settings-theme-option,.settings-menu-select-option,.settings-nav-item,.context-menu-item,.session-context-row):is(:disabled,[aria-disabled="true"]) { color: #9a8db0; background: transparent; box-shadow: none; opacity: .72; }
  & :is(.composer-model-option.active .composer-model-label,.composer-model-rail-item.active,.composer-ac-item[aria-selected="true"] .composer-ac-name,.settings-theme-option.is-current .settings-theme-option-title,.settings-nav-item.active,.composer-plus-item.active svg) { color: var(--end-pearl); }
  & .composer-model-check { color: var(--end-pearl) !important; }
  & .composer-model-rail-indicator { border-radius: 1px; background: linear-gradient(180deg,#f1d6ff,#90f5e6); box-shadow: 0 0 8px #90f5e680; }
  & :is(.composer-model-rail-count,.composer-model-option-ctx,.composer-menu-entry-value,.session-context-count,.session-context-branch,.session-context-inline-value,.session-context-inline-status.badge,.context-inspector-heading-value) { background: #150f27; color: var(--end-pearl); border-radius: 2px 6px; font-family: var(--font-mono); font-variant-numeric: tabular-nums; box-shadow: inset 0 0 0 1px #8ef5e62e; }
  & :is(.composer-model-search,.composer-thinking-rail,.settings-search,.settings-font-search,.settings-language-search,.settings-theme-search,.settings-shell-full .field-input,.settings-shell-full .field-select,.agent-capability-search-wrap,.provider-models-search,.settings-instruction-editor,.shortcut-recorder) {
    background: #0f0b1c; border-color: #6a4b92; border-radius: 3px 8px; caret-color: var(--end-pearl); color: #f5ecff;
    box-shadow: inset 0 0 0 1px #07040f, inset 0 2px 5px #05030c99;
  }
  & :is(.composer-model-search,.composer-thinking-rail,.settings-search,.settings-font-search,.settings-language-search,.settings-theme-search,.agent-capability-search-wrap,.provider-models-search):focus-within { outline: 2px solid var(--end-pearl); outline-offset: -2px; background: #151029; }
  & .composer-model-reasoning { background: #1c162d; border-color: #6a4b92; border-radius: 3px 9px; }
  & .composer-thinking-thumb { background: linear-gradient(180deg,#d0a6f2,#7d4bb3); border-radius: 2px 6px; box-shadow: inset 0 0 0 1px #f6dcff99, 0 1px 0 #0a0614; }
  & .composer-thinking-tick.active { color: #fff3ff; font-weight: 700; }
  & .composer-thinking-tick[data-hovered] { color: var(--end-gold); }
  & .composer-model-row[data-adjustable]:hover { background: #38284f; }
  & .model-context-scrub:is(:hover,:focus-visible,[data-capped],[data-adjusting]) { color: var(--end-gold); background: #130e24; box-shadow: inset 0 0 0 1px #8ef5e63d; }
  & .model-context-track > *, & .model-context-dot { border-radius: 1px; }
  & .model-context-dot { background: var(--end-pearl); }
  & .composer-model-option-badge { border-radius: 2px 6px; }
  & .composer-model-label.is-alias { color: #d7c3f2; }

  /* Plus menu opens with a short staggered rise; reduced motion drops it. */
  & .composer-plus-menu.is-open :is(.composer-plus-item,.composer-menu-entry,.composer-plus-menu-section) { animation: end-rise .22s var(--end-snap) both; }
  & .composer-plus-menu.is-open :is(.composer-plus-item,.composer-menu-entry,.composer-plus-menu-section):nth-child(2) { animation-delay: .025s; }
  & .composer-plus-menu.is-open :is(.composer-plus-item,.composer-menu-entry,.composer-plus-menu-section):nth-child(3) { animation-delay: .05s; }
  & .composer-plus-menu.is-open :is(.composer-plus-item,.composer-menu-entry,.composer-plus-menu-section):nth-child(4) { animation-delay: .075s; }
  & .composer-plus-menu.is-open :is(.composer-plus-item,.composer-menu-entry,.composer-plus-menu-section):nth-child(n+5) { animation-delay: .1s; }

  /* Settings, context and usage surfaces. */
  & :is(.settings-shell,.settings-shell-full,.settings-content) { background: #130e24; }
  & .settings-shell-full .settings-nav { box-shadow: inset -1px 0 #8a63b54d; }
  & :is(.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.session-context-toggle,.context-inspector-trigger,.jump-latest-btn,.settings-dialog-close,.settings-pill-select,.shortcut-key-part) {
    border-radius: 3px 9px 3px 9px; color: #ecdcff;
    background: linear-gradient(160deg,#36274f,#231a37 62%,#2e2145);
    box-shadow: inset 0 0 0 1px #b48adf5c, inset 0 0 0 2px #130c22b3, inset 0 1px #f4dcff33;
    transition: color .14s var(--end-ease), background-color .14s var(--end-ease), box-shadow .18s var(--end-ease);
  }
  & :is(.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.session-context-toggle,.context-inspector-trigger,.jump-latest-btn,.settings-dialog-close):not(:disabled,[aria-disabled="true"]):hover {
    background: linear-gradient(160deg,#4a326f,#2e2049 62%,#3c285d); color: #fff4ff;
    box-shadow: inset 0 0 0 1px #e6c1ffbf, inset 0 2px #ffffff24, 0 0 14px #b469ff59;
  }
  & :is(.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.session-context-toggle,.context-inspector-trigger):is([aria-expanded="true"],.active,:active) {
    background: linear-gradient(160deg,#5c3b8c,#3a255f 62%,#4b2e76); color: #fff0ff;
    box-shadow: inset 0 0 0 1px #f6d6ffbf, inset 0 -2px var(--end-pearl), 0 0 14px #b469ff59;
  }
  & .session-context-toggle[data-new-content="true"]::after { border-radius: 1px; background: var(--end-gold); box-shadow: 0 0 8px #ffdfa6a6; }
  & .settings-toggle { background: #0f0b1c; border-radius: 3px 8px; box-shadow: inset 0 0 0 1px #6a4b9280, inset 0 2px 4px #05030b99; }
  & .settings-toggle.on { background: linear-gradient(90deg,#7f46b8,#a765e0); box-shadow: inset 0 0 0 1px #edc6ffa6, 0 0 12px #a765e059; }
  & .settings-toggle-thumb { border-radius: 2px 6px; background: #cdb6e8; box-shadow: inset 0 0 0 1px #f6dcff80, 0 1px 0 #0a0614; transition: transform .18s var(--end-snap), background-color .16s var(--end-ease); }
  & .settings-toggle.on .settings-toggle-thumb { background: #fff0ff; }
  & .settings-toggle:not(:disabled):hover { box-shadow: inset 0 0 0 1px var(--end-pearl), inset 0 2px 4px #05030b99, 0 0 10px #90f5e63d; }
  & .settings-shell-full .settings-segment-item.active { background: linear-gradient(100deg,#553473,#3a2755); color: #fff0ff; box-shadow: inset 0 -2px var(--end-pearl); }
  & .settings-shell-full .settings-segment-item:not(.active):not(:disabled):hover { background: #3a2857; color: var(--end-gold); }
  & :is(.settings-font-check,.settings-language-check,.settings-menu-select-check,.settings-theme-check,.settings-font-size-percent) { color: var(--end-pearl); }
  & :is(.settings-card-block,.settings-panel,.settings-row,.shortcut-row,.model-provider-row,.session-context-group-head,.subagent-topology-node-header,.context-inspector-kpis,.usage-call-toggle,.turn-usage-capsule,.subagent-stop-button,.subagent-topology-avatar,.subagent-topology-root-icon) { border-radius: 3px 9px; }
  & .settings-card-block { background: transparent; }
  & :is(.settings-row,.shortcut-row,.model-provider-row,.session-context-group-head,.subagent-topology-node-header,.context-inspector-kpis,.modes-settings-row,.agent-capability-row) {
    background: var(--end-facet), linear-gradient(100deg,#2d2146,#211834 70%,#2a1e41);
    box-shadow: inset 0 0 0 1px #a67dd63d, inset 0 1px #f4dcff1f;
  }
  & :is(.settings-row,.shortcut-row,.model-provider-row,.session-context-group-head,.subagent-topology-node-header,.usage-call-toggle,.composer-model-row,.modes-settings-row,.agent-capability-row):hover { background: var(--end-facet), linear-gradient(100deg,#3b2b59,#2b2044 70%,#362754); box-shadow: inset 0 0 0 1px #c79bf073; }
  & .settings-row-title { color: #f4e9ff; font-family: var(--font-sans); }
  & .settings-row.settings-row-nested { box-shadow: inset 3px 0 var(--end-flame), inset 0 0 0 1px #a67dd63d; }
  & :is(.settings-page-heading h1,.settings-section-title,.settings-card-heading,.session-context-heading h2,.session-context-dialog h2,.settings-dialog h2,.usage-details-heading) { font-family: var(--end-display); font-weight: 700; color: #f9e5ff; text-shadow: 1px 2px #130826, 0 0 15px #db75ff3d; }
  & :is(.session-context-preview,.session-context-roster,.session-context-todo-body,.usage-call-body,.context-inspector-summary) { background: #0f0b1c; border-radius: 3px 8px; box-shadow: inset 0 0 0 1px #6f4f973d; }
  & :is(.session-context-delegate-name,.context-inspector-heading-value,.session-context-more,.session-context-disclose[aria-expanded="true"] :is(.session-context-icon,.session-context-caret),.session-context-delegate[data-status="running"] .session-context-delegate-status) { color: var(--end-pearl); }
  & :is(.context-inspector-summary-row[data-compaction-due="true"] strong,.session-context-delegate[data-status="waiting_permission"] .session-context-delegate-status) { color: var(--end-gold); }
  & .context-inspector-summary-row strong, & .context-inspector-ring-value { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
  & :is(.context-capacity-track,.usage-cache-bar,.turn-usage-bar) { background: #0c0818; border-radius: 2px; box-shadow: inset 0 0 0 1px #6f4f973d; }
  & .context-capacity-track > span { border-radius: 2px; background: repeating-linear-gradient(90deg,transparent 0 10px,#150e26 10px 12px), repeating-linear-gradient(90deg,#8deedb 0 22px,#f1a4ff 22px 34px,#bc91ff 34px 46px); }
  & .turn-usage-capsule { background: #2b2042; color: var(--end-pearl); box-shadow: inset 0 0 0 1px #a67dd64d; font-family: var(--font-mono); }
  & .turn-usage-capsule:is(:hover,:focus-visible,[data-open="true"]) { background: #3b2b59; color: #fff0ff; box-shadow: inset 0 0 0 1px #e0bcffa6; }
  & :is(.session-context-open,.session-context-disclose,.usage-call-toggle):not(:disabled):hover { outline: 1px solid #c9a2f28c; outline-offset: -1px; }
  & .session-context-heading { padding-block: 8px; box-shadow: inset 0 -1px #b48adf59; }
  & .session-context-body { padding-block-start: 6px; }
  & .session-context-group-head { color: #f2e6ff; }
  & .session-context-heading-value, & .session-context-inline-value { color: var(--end-pearl); }
  & :is(.session-context-surface,.session-context-dialog,.settings-dialog,.settings-theme-menu,.settings-language-menu,.settings-font-menu,.settings-menu-select-menu,.agent-capability-menu,.settings-shell-full) :is(button,input,select,textarea,a,[role="option"],[role="menuitem"]):focus-visible { outline: 2px solid var(--end-pearl); outline-offset: -2px; }
  & :is(.permission-card,.plan-approval-menu) { border: 1px solid #b08a3f; background: linear-gradient(140deg,#2b2333,#1e1829); box-shadow: inset 0 0 0 2px #120c20, 0 0 18px #ffda9626; }
  & .permission-card-title { color: var(--end-gold); font-family: var(--end-display); }
  & .subagent-topology-node-title { color: var(--end-pearl); }
  & .subagent-topology-node-model { color: var(--end-gold); font-family: var(--font-mono); }
  & .subagent-topology-node-header:hover { background: #3a2b57; }

  /* Failure and invalid ink across menus, settings and the transcript. */
  & :is(.session-context-read-error,.composer-expert-chip.is-unavailable,.subagent-stop-button:hover,.shortcut-error,.settings-config-sync-alert.error,.background-task-error,.message-error,.session-context-delegate[data-status="failed"] .session-context-delegate-status) { color: #ff9ab3; }
  & :is(.composer-expert-chip.is-unavailable,.shortcut-error,[aria-invalid="true"]) { border-color: #eb7b9e; }
  & [aria-invalid="true"] { outline: 2px solid #ff9ab3; outline-offset: -2px; }

  @media (prefers-reduced-motion: reduce) {
    & .composer-plus-menu.is-open :is(.composer-plus-item,.composer-menu-entry,.composer-plus-menu-section) { animation: none !important; }
    & :is(.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.session-context-toggle,.context-inspector-trigger,.composer-plus-item,.composer-menu-entry,.settings-nav-item,.composer-model-option,.settings-toggle-thumb) { transition: none !important; }
  }
}`,
};
