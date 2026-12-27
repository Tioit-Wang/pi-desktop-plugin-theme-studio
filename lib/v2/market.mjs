import { backdrop } from './landscape.mjs';
import { orderPad } from './market-controls.mjs';
import { deskControls } from './desk-controls.mjs';

// Decorative candles, not actual quotes or a data feed. Red is up, green is down.
const close = [66,61,68,78,74,80,71,64,68,62,53,49,55,58,48,45,38,43,34,45,50,56,48,53,49,39,42,31,24,29,37,34,27,19,26,24,16];
const x = i => 5 + i * 10;
const candles = close.map((y, i) => {
  const open = (close[i-1] ?? 74) + i % 5 - 2;
  const high = Math.min(y, open), low = Math.max(y, open);
  const up = y < open, color = up ? '#ff495b' : '#18cd9c';
  return `<path stroke="${color}" d="M${x(i)} ${high-3-i%4}V${low+2+i%6}"/><rect x="${x(i)-3}" y="${high}" width="6" height="${Math.max(1,low-high)}" fill="${up ? '#100c13' : color}" stroke="${color}"/><path stroke="${color}" stroke-width="5" opacity=".62" d="M${x(i)} 119v-${4+Math.abs(open-y)+i%7}"/>`;
}).join('');
const averages = [[5,'#e7f6ff'],[10,'#ffe56c'],[20,'#ba9dff']].map(([days,color]) => {
  const points = close.map((_,i) => {
    const values = close.slice(Math.max(0,i-days+1),i+1);
    return `${x(i)},${(values.reduce((a,b) => a+b,0)/values.length).toFixed(1)}`;
  });
  return `<polyline fill="none" points="${points.join(' ')}" stroke="${color}" stroke-width="1"/>`;
}).join('');
const grid = Array.from({length:13},(_,i) => `M${i*31} 0V120${i<6 ? `M0 ${i*18}H370` : ''}`).join('');
const chart = backdrop(370,120,`<path d="${grid}" fill="none" stroke="#a83748" stroke-width=".55" stroke-dasharray="2 2"/>${candles}${averages}`);
const box = { 'border-radius':'0', border:'1px solid var(--desk-line)', background:'var(--ds-bg-secondary)' };
export const market = {
  id:'market', label:'股市无情 · 行情终端', schemaVersion:2, base:'dark', builtin:true,
  sidebarImage:{ on:false,kind:'none' }, regions:{},
  tokens:{
    'bg-primary':'#060708','bg-secondary':'#10141a','bg-tertiary':'#1b222e','bg-sidebar':'#090b0f','bg-under':'#050608','bg-inset':'#040507',
    'bg-dock':'#0c121c','bg-dock-raised':'#151f33','bg-elevated':'#141d2b','bg-elevated-opaque':'#101724','bg-elevated-primary':'#1e2b43',
    'bg-hover':'#203351','bg-active':'#18395a','bg-composer':'#0e1420','bg-chip':'#1c2d41','tile':'#192739','tile-hover':'#24344e','tile-deep':'#06090f',raised:'#19273a',
    'text-primary':'#eff3fa','text-secondary':'#c5d5ea','text-muted':'#9baec6','text-faint':'#8b9db4','border-default':'#354960','border-subtle':'#243348','border-strong':'#61799d',
    accent:'#ff6469','accent-hover':'#ff9091','accent-soft':'#53242f',focus:'#ffdf5a',success:'#4fe1ad',warning:'#ffd557',error:'#ff767b',info:'#67d9ff',purple:'#d0a9ff',
    'tool-row-bg':'#111927','code-head-bg':'#182335','settings-field-bg':'#090d16','settings-nav-active':'#153753','settings-rail-bg':'#0e1520',
    'composer-radius':'0px','composer-radius-lg':'0px','field-inset-bg':'#070b11','field-inset-focus-bg':'#0b1521','placeholder-ink':'#8eabc0',
  },
  variables:{
    '--font-sans':'Tahoma, "Microsoft YaHei UI", "PingFang SC", "Noto Sans CJK SC", sans-serif', '--font-reply':'"Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif',
    '--font-mono':'Consolas, "JetBrains Mono", Menlo, "Sarasa Mono SC", "Noto Sans Mono CJK SC", monospace', '--desk-title':'Bahnschrift, SimHei, "Microsoft YaHei UI", "PingFang SC", "Noto Sans CJK SC", sans-serif',
    '--desk-key':'#ffdd68','--desk-alt':'#72dcff','--desk-line':'#384c69','--desk-rail':'#0c1420','--desk-radius':'2px','--desk-small':'0px',
    '--desk-shadow':'0 10px 28px #0009, inset 0 2px #d94752','--desk-meter':'repeating-linear-gradient(90deg,#ff5965 0 8px,#38141a 8px 10px)',
    '--market-chart':chart, '--quote-up':'#ff6268', '--quote-down':'#29e596',
    '--quote-header':'linear-gradient(#343a44,#1b1e24 48%,#15181e 49%,#242832)',
    '--quote-cap':'inset 1px 1px #616977,inset -1px -1px #07080c,0 1px #000',
  },
  shared:{ quote:box },
  components:[
    {id:'sidebar',styles:{background:'var(--ds-bg-sidebar)','box-shadow':'inset -1px 0 #484a53'}},
    ...['sidebar.nav','sidebar.session'].flatMap(id=>[
      {id,styles:{'border-radius':'0','box-shadow':'inset 0 -1px #1c293b'}},
      {id,states:['hover'],styles:{background:'#1b2a3e'}},
      {id,states:['selected'],styles:{background:'#173a5b',color:'#ffdd68','box-shadow':'inset 3px 0 #ffdd68'}},
    ]),
    {id:'chat.tool',styles:{'--quote-state':'#7ddcff',margin:'0',padding:'2px 6px','border-radius':'0',background:'#090b0e','box-shadow':'inset 0 -1px #343743,inset 2px 0 var(--quote-state)'}},
    ...Object.entries({running:'#ffda63',success:'var(--quote-down)',error:'var(--quote-up)',denied:'#ffb164',skipped:'#aeb9cb'}).map(([state,color])=>({id:'chat.tool',states:[state],styles:{'--quote-state':color}})),
    {id:'chat.tool.header',states:['hover'],styles:{background:'#1b2b42'}},
    {id:'chat.tool.content',styles:{background:'#080e17',padding:'8px 10px',margin:'3px 0 6px','border-top':'1px dashed #334664'}},
    {id:'composer',shared:'quote',styles:{'box-shadow':'inset 0 2px #c04152,0 4px 12px #0006'}},
    {id:'composer',states:['focus'],styles:{'border-color':'#ffda63'}},
    {id:'composer.input',styles:{'caret-color':'#ffda63'}},
    ...['code','dialog','menu','notification'].map(id=>({id,shared:'quote',styles:{}})),
  ],
  files:{
    'panels.css':deskControls('dark'),
    'terminal.css':`
:root[data-theme="dark"] {
  scrollbar-color:#3b4d64 #080d14;
  & :is(.sidebar,.composer-shell,.settings-shell-full,.composer-model-thinking-menu) { font-family:var(--font-sans); }
  & :is(.message-user-text,.prose-chat,.composer-input) { font-family:var(--font-reply); }
  & :is(.thread-item-meta,.message-timestamp,.turn-usage-popover,.context-inspector-popover,.prose-chat table) { font-variant-numeric:tabular-nums; }
  & .chat-surface { background:var(--ds-bg-primary); }
  & .chat-surface .thread-scroll { background:transparent; }
  & .empty-hero-icon { width:min(100%,350px); height:clamp(48px,14vh,116px); background:var(--market-chart) center/100% 100% no-repeat; }
  & .empty-hero-icon > .home-mascot-logo { display:none; }
  & .thread-content :is(.prose-chat a,.message-user-text) { overflow-wrap:anywhere; }
  & :is(.main-titlebar,.conversation-topbar,.sidebar-header,.work-panel-header) {
    background:linear-gradient(180deg,#a81925,#83101a 55%,#640c15); color:white; box-shadow:inset 0 1px #f44d52,inset 0 -1px #ff494f;
    --ds-text-muted:#ffd8d6; --ds-text-secondary:#fff2ed; --ds-text-faint:#ffd8d6;
  }
  & .sidebar-footer { background:var(--quote-header); box-shadow:inset 0 1px #676977; }
  & .sidebar-primary-nav { padding-block:4px 8px; gap:0; }
  & .sidebar-primary-nav::after {
    content:'日 K 示意    MA5    MA10    MA20'; white-space:pre; overflow:hidden; pointer-events:none;
    font:600 11px/21px var(--font-mono); color:#d3e4f6; padding-inline:8px;
    background:linear-gradient(90deg,#ffd562 0 29%,#eef9ff 29% 48%,#ffe56c 48% 72%,#c8aaff 72%) text,var(--quote-header); color:transparent;
    box-shadow:inset 0 -1px #414752; order:-1; margin-bottom:5px;
  }
  & .sidebar-primary-nav::before {
    content:'股市无情'; display:flex; align-items:flex-start; flex:none; padding:9px 10px; box-sizing:border-box;
    font:700 16px/1.2 var(--desk-title); letter-spacing:.14em; color:var(--desk-key); text-shadow:0 1px 3px black;
    height:clamp(70px,12vh,110px); background:linear-gradient(125deg,#080d15 3%,transparent 64%),var(--market-chart) center / 100% 100% no-repeat,#090b11;
    border:1px solid #57303f; border-top:2px solid #ed515b; margin-top:2px; order:-2; pointer-events:none;
  }
  @media (max-height:600px) {
    & .sidebar-primary-nav::before { height:36px; padding:6px 8px; background-size:100% 100%,54% 100%; background-position:right; }
    & .sidebar-primary-nav::after { display:none; }
  }
  & :is(.brand,.ct-title,.sidebar-list-label,.sidebar-session-group-title,.prose-chat h1,.prose-chat h2,.prose-chat h3,.empty-hero h1) { font-family:var(--desk-title);color:var(--desk-key); font-weight:700; }
  & :is(.thread-item:is(.active,.selected) .thread-item-title,.sidebar-primary-item:hover) { color:#ffdd68; }
  & .sidebar-primary-item { background:var(--quote-header); box-shadow:var(--quote-cap); color:#eef1f5; }
  & .sidebar-primary-item[data-nav="new-task"] { color:white; background:linear-gradient(#bb2736,#8f101b); box-shadow:inset 1px 1px #fe555c,inset -1px -1px #501018; }
  & .sidebar-primary-item:enabled:hover { background:#204474; color:#fff19f; }
  & .sidebar-primary-item:enabled:active { background:#112849; box-shadow:inset 0 2px 4px #03050b; }
  & .sidebar-list-label { background:var(--quote-header); box-shadow:inset 0 1px #434852,inset 0 -1px #494a50; padding-inline:8px; letter-spacing:.06em; }
  & .thread-item { counter-increment:quote-row; font-variant-numeric:tabular-nums; }
  & .thread-item::before { content:counter(quote-row,decimal-leading-zero); font:12px/1 var(--font-mono); color:#8caac5; padding-right:5px; border-right:1px solid #373b44; pointer-events:none; }
  & .thread-item:is(.active,.selected)::before { color:var(--desk-key); }
  & .thread-item-meta { color:var(--desk-alt); font-family:var(--font-mono); }
  & .thread-item-status.selected::before, & :is(.tool-row-state-dot,.code-block-head,.tool-row-header,.settings-toggle,.settings-toggle-thumb,.btn,.icon-btn) { border-radius:0; }
  & .thread-item-status.selected::before { background:#ffda63; }
  & .tool-row .tool-row-name { color:var(--desk-alt); font-family:var(--font-mono); font-weight:700; }
  & .tool-row .tool-row-state { color:var(--quote-state); font-variant-numeric:tabular-nums; padding-inline:8px; min-width:5em; border-left:1px solid #3d414d; }
  & .tool-row .tool-row-state-dot { background:var(--quote-state); width:4px; height:10px; box-shadow:-3px 0 0 -1px var(--quote-state); }
  & .tool-row .tool-row-icon { color:var(--quote-state); border-right:1px solid #383c4b; padding-right:6px; box-sizing:content-box; }
  & .tool-row:is(.open,:hover) .tool-row-header { background:#132846; }
  & .tool-row.status-running { background:linear-gradient(90deg,#362608,#090b0e 42%); }
  & .tool-row:is(.status-error,.status-denied) { background:linear-gradient(90deg,#390f17,#090b0e 42%); }
  & .sidebar-session-group-header { background:#101b2a; box-shadow:inset 0 -1px #30435d; }
  & .thread-item:is(.active,.selected) .thread-item-main { font-weight:700; }
  & .thread-item-status:is(.completed,.failed) { border-radius:0; box-shadow:0 0 0 1px currentColor; }
  & .message-row.user .message-bubble { background:#132d48; color:#e5f5ff; border-radius:1px; box-shadow:inset -3px 0 #72dcff,inset 0 0 0 1px #2e5171; }
  & .prose-chat :is(a,blockquote) { color:var(--desk-alt); }
  & .prose-chat :is(table,td,th), & .message-timestamp { font-variant-numeric:tabular-nums; font-family:var(--font-mono); }
  & .prose-chat table { border-collapse:collapse; border:1px solid #394b65; background:#090e17; }
  & .prose-chat :is(th,td) { border:1px solid #293951; padding:5px 9px; }
  & .prose-chat th { color:#ffd967; background:linear-gradient(#1c2f46,#121e32); }
  & .prose-chat tr:nth-child(even) { background:#111d2e; }
  & .prose-chat tbody tr:hover { background:#173a5b; }
  & .prose-chat :is(th,td):not(:first-child,[align],[style*="text-align"]) { text-align:right; font-variant-numeric:tabular-nums; }
  & .prose-chat tbody td:first-child { color:var(--desk-alt); }
  & .prose-chat :is(pre,code) { font-family:var(--font-mono); }
  & .code-block-head { background:var(--quote-header); color:var(--desk-key); }
  & .settings-shell-full .settings-content { background:#0a101a; }
  & .settings-row { border-bottom:1px solid var(--ds-border-default); }
  & .settings-toggle.on { background:#197d64; }
  & .session-context-heading { border-bottom:1px solid #923444; }
}`,
    'order-pad.css':orderPad,
  },
};
