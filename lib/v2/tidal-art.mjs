// Original static island artwork for 白沙浅湾 · 马尔代夫. Every picture is an
// inline SVG data URL so exported themes stay fully offline: no scripts, no
// webfonts, no external images and no motion. encodeURIComponent() keeps
// apostrophes, which would terminate the quoted url(), so they are escaped too.
const data = (width, height, body, fit = '') => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"${fit ? ` preserveAspectRatio="${fit}"` : ''}>${body}</svg>`;
  const encoded = encodeURIComponent(svg).replaceAll('(', '%28').replaceAll(')', '%29').replaceAll("'", '%27');
  return `url("data:image/svg+xml,${encoded}")`;
};

// Home postcard (460 × 210): sun-warmed sky, a far island, overwater villas on
// stilts and a leaning coconut palm on a white sandbank in the foreground.
const scene = data(460, 210, `
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6d9f6"/><stop offset=".6" stop-color="#d9f1fc"/><stop offset="1" stop-color="#fff4e2"/></linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3496c3"/><stop offset=".3" stop-color="#2a9fcd"/><stop offset=".55" stop-color="#4ec6de"/><stop offset=".78" stop-color="#8fe7e2"/><stop offset="1" stop-color="#d2f6ee"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d6"/><stop offset=".5" stop-color="#ffe5a3" stop-opacity=".85"/><stop offset="1" stop-color="#ffe5a3" stop-opacity="0"/></radialGradient>
    <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f3e2c3"/></linearGradient>
  </defs>
  <rect width="460" height="210" fill="url(#sky)"/>
  <circle cx="352" cy="60" r="58" fill="url(#glow)"/>
  <circle cx="352" cy="60" r="19" fill="#fff3cf"/>
  <g fill="#ffffff">
    <g opacity=".82"><ellipse cx="86" cy="48" rx="28" ry="8"/><ellipse cx="68" cy="42" rx="14" ry="7"/><ellipse cx="102" cy="41" rx="17" ry="7"/></g>
    <g opacity=".58"><ellipse cx="268" cy="36" rx="34" ry="8"/><ellipse cx="246" cy="30" rx="16" ry="6"/><ellipse cx="288" cy="29" rx="15" ry="6"/></g>
    <g opacity=".5"><ellipse cx="416" cy="94" rx="28" ry="6"/><ellipse cx="432" cy="89" rx="12" ry="5"/></g>
  </g>
  <g fill="none" stroke="#4f7f97" stroke-width="1.6" stroke-linecap="round" opacity=".65">
    <path d="M138 64q6-6 12 0q6-6 12 0"/><path d="M176 52q4-4 8 0q4-4 8 0"/>
  </g>
  <g>
    <path d="M0 124C26 106 54 100 84 108C108 113 130 120 160 123V128H0Z" fill="#a9d1e0"/>
    <path d="M0 124C30 114 60 112 92 118C116 122 136 124 160 126V128H0Z" fill="#8fc0d4"/>
    <g stroke="#6fa8bf" stroke-width="1.4" stroke-linecap="round" fill="none"><path d="M70 112v-8M70 106l-5-4M70 106l5-4M70 106v-5"/><path d="M88 113v-6M88 108l-4-3M88 108l4-3"/></g>
    <path d="M350 126C372 116 400 113 428 118C440 120 452 122 460 122V128H350Z" fill="#9dc9da"/>
  </g>
  <rect y="126" width="460" height="84" fill="url(#sea)"/>
  <path d="M0 126H460" stroke="#d6f0fb" stroke-width="1" opacity=".8"/>
  <g>
    <path d="M270 132L282 123L294 132Z" fill="#c99d67"/>
    <path d="M270 132L282 123L282 132Z" fill="#dbb381"/>
    <rect x="274" y="132" width="16" height="9" fill="#fffaf0"/>
    <rect x="286" y="132" width="4" height="9" fill="#e8dccb"/>
    <rect x="269" y="141" width="26" height="2.5" rx="1" fill="#d3b187"/>
    <path d="M273 144v9M291 144v9" stroke="#8b684a" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M294 141Q318 138 340 142" fill="none" stroke="#e6d3b1" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M306 141v8M320 140v8M334 141v8" stroke="#8b684a" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
  </g>
  <g>
    <g fill="#8d6a4c"><rect x="342" y="166" width="4" height="24" rx="1"/><rect x="360" y="166" width="4" height="27" rx="1"/><rect x="400" y="166" width="4" height="27" rx="1"/><rect x="418" y="166" width="4" height="24" rx="1"/></g>
    <path d="M346 190L360 170M400 170L418 188" fill="none" stroke="#9c7a5a" stroke-width="1.2" opacity=".7"/>
    <rect x="334" y="159" width="96" height="7" rx="2" fill="#e0ba8b"/>
    <rect x="334" y="166" width="96" height="4" fill="#bd9265"/>
    <rect x="360" y="136" width="48" height="23" fill="#fffdf7"/>
    <path d="M396 136h12v23h-12z" fill="#ebe1d2"/>
    <rect x="366" y="142" width="14" height="10" rx="1.5" fill="#8ad5e8" stroke="#c9a36e" stroke-width="1.2"/>
    <path d="M373 142v10M366 147h14" stroke="#c9a36e" stroke-width="1"/>
    <rect x="391" y="144" width="10" height="15" rx="1.5" fill="#2a90b7"/>
    <path d="M350 139L386 111L422 139Z" fill="#c89a62"/>
    <path d="M350 139L386 111L386 139Z" fill="#dbb47c"/>
    <g fill="none" stroke="#a97f4d" stroke-width="1.3" stroke-linecap="round" opacity=".75"><path d="M358 134h56"/><path d="M364 128h44"/><path d="M370 122h32"/><path d="M377 117h18"/></g>
    <path d="M386 111v-6" stroke="#a97f4d" stroke-width="2" stroke-linecap="round"/>
    <path d="M350 139h72" stroke="#8f6b44" stroke-width="2" opacity=".5"/>
    <path d="M356 143h56" stroke="#ffffff" stroke-width="1" opacity=".35"/>
  </g>
  <g fill="#0b5b80" opacity=".16">
    <rect x="360" y="173" width="48" height="15" rx="4"/><rect x="342" y="176" width="4" height="15" rx="2"/><rect x="360" y="177" width="4" height="17" rx="2"/><rect x="400" y="177" width="4" height="17" rx="2"/><rect x="418" y="176" width="4" height="15" rx="2"/><rect x="273" y="147" width="4" height="8" rx="2"/><rect x="291" y="147" width="4" height="8" rx="2"/>
  </g>
  <g fill="none" stroke="#ffffff" stroke-linecap="round">
    <path stroke-width="1.6" opacity=".78" d="M326 176q7-3 14 0M338 188q9-3 18 0M392 184q9-3 18 0M408 196q7-3 14 0M348 202q8-3 16 0"/>
    <path stroke-width="1.4" opacity=".5" d="M150 160q14-4 28 0M196 170q18-5 36 0M232 184q22-6 44 0M282 194q18-5 36 0M388 206q22-6 44 0M18 190q16-5 32 0M428 164q12-4 24 0"/>
  </g>
  <g fill="#f0fffc" opacity=".8"><circle cx="182" cy="176" r="1.4"/><circle cx="246" cy="164" r="1.2"/><circle cx="330" cy="180" r="1.5"/><circle cx="414" cy="166" r="1.2"/><circle cx="296" cy="204" r="1.3"/></g>
  <path d="M0 184C40 172 84 174 120 186C144 194 162 202 176 210H0Z" fill="#a9ede5" opacity=".7"/>
  <path d="M0 188C32 176 74 176 108 186C136 194 154 202 170 210H0Z" fill="url(#sand)"/>
  <path d="M0 188C32 176 74 176 108 186C136 194 154 202 170 210" fill="none" stroke="#ffffff" stroke-width="2.2" opacity=".9"/>
  <g fill="none" stroke="#e6d5b6" stroke-width="1.4" stroke-linecap="round" opacity=".8"><path d="M16 200q26-7 54-3"/><path d="M28 207q22-5 46-1"/></g>
  <path d="M58 192C64 164 78 140 102 118L109 122C87 143 74 166 68 192Z" fill="#a87850"/>
  <path d="M58 192C64 164 78 140 102 118L105 120C81 141 67 165 61 192Z" fill="#c1946b"/>
  <g fill="none" stroke="#8a5f3c" stroke-width="1.3" stroke-linecap="round" opacity=".8"><path d="M64 178q5 2 10 1"/><path d="M72 162q5 2 10 0"/><path d="M81 146q5 2 9-1"/><path d="M91 132q4 2 8 0"/></g>
  <g>
    <path d="M106 118C124 107 148 108 166 120C146 118 124 120 108 125Z" fill="#2f8f6f"/>
    <path d="M106 118C128 120 150 132 162 152C142 140 122 131 108 125Z" fill="#3aa07e"/>
    <path d="M106 118C118 101 134 91 154 88C138 97 122 108 110 122Z" fill="#43ab86"/>
    <path d="M106 118C98 99 82 87 64 85C80 93 96 106 104 121Z" fill="#3aa07e"/>
    <path d="M106 118C88 107 64 110 46 122C66 118 88 120 104 125Z" fill="#2f8f6f"/>
    <path d="M106 118C92 122 76 135 64 154C80 142 94 131 108 125Z" fill="#278263"/>
    <path d="M106 118C101 102 104 88 116 76C114 91 110 105 109 120Z" fill="#4fb38e"/>
    <g fill="none" stroke="#a6e6cd" stroke-width="1" stroke-linecap="round" opacity=".55"><path d="M114 119q20-6 44-1"/><path d="M114 121q22 8 40 24"/><path d="M104 120q-20 8-36 26"/><path d="M104 120q-20-2-44 3"/></g>
    <circle cx="103" cy="122" r="3.2" fill="#8a5c3d"/><circle cx="109" cy="123" r="3" fill="#7a4f33"/>
  </g>
  <g transform="translate(120 190) scale(.85)"><path d="M7 1.2l1.7 3.6 3.9.5-2.9 2.7.8 3.9L7 10l-3.5 1.9.8-3.9L1.4 5.3l3.9-.5z" fill="#ef8a72"/><circle cx="7" cy="7" r="1.4" fill="#ffe2b0"/></g>
  <path d="M144 198c3-4 9-4 12 0-2 2-4 2-6 2s-4 0-6-2z" fill="#fff3e0" stroke="#e0c9ab" stroke-width=".8"/>`);

// Chat backdrop strip (1200 × 260, anchored to the bottom edge): calm lagoon
// bands, a bleached horizon island, a pale stilted villa and soft palm fronds
// in the left corner. Kept light so body copy keeps its contrast.
const shore = data(1200, 260, `
  <defs>
    <linearGradient id="ssea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2f5fc"/><stop offset=".18" stop-color="#c4ecf5"/><stop offset=".42" stop-color="#a6e8e6"/><stop offset=".7" stop-color="#c6f4ec"/><stop offset=".9" stop-color="#f6ecd5"/><stop offset="1" stop-color="#fbf5e6"/></linearGradient>
    <linearGradient id="ssand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f4e5c9"/></linearGradient>
    <linearGradient id="sisle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe9f2"/><stop offset="1" stop-color="#b4d9e6"/></linearGradient>
  </defs>
  <path d="M0 92C90 82 180 94 280 88S460 78 580 90S780 100 900 88S1080 82 1200 92V260H0Z" fill="url(#ssea)"/>
  <path d="M0 92C90 82 180 94 280 88S460 78 580 90S780 100 900 88S1080 82 1200 92V132H0Z" fill="#ffffff" opacity=".25"/>
  <g fill="none" stroke="#7da9bd" stroke-width="1.8" stroke-linecap="round" opacity=".6"><path d="M430 54q8-7 16 0q8-7 16 0"/><path d="M492 40q6-5 12 0q6-5 12 0"/></g>
  <path d="M36 96C72 78 124 74 176 82C214 88 250 92 300 96V102H36Z" fill="url(#sisle)"/>
  <path d="M60 98C92 88 136 86 184 92C212 95 238 98 268 100V102H60Z" fill="#a4cfdf"/>
  <g stroke="#86b8cb" stroke-width="2" stroke-linecap="round" fill="none"><path d="M142 86v-12M142 76l-8-6M142 76l8-6M142 76v-8"/><path d="M168 88v-9M168 81l-6-4M168 81l6-4"/></g>
  <g opacity=".9">
    <path d="M352 100l9-7 9 7z" fill="#d9bd92"/><rect x="355" y="100" width="12" height="6" fill="#fffaf0"/>
    <path d="M346 106h34" stroke="#e6d3b1" stroke-width="1.6" stroke-linecap="round"/><path d="M352 106v6M372 106v6" stroke="#a78968" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M378 100l8-6 8 6z" fill="#d3b488"/><rect x="380" y="100" width="11" height="6" fill="#fffaf0"/><path d="M394 106v6" stroke="#a78968" stroke-width="1.3" stroke-linecap="round"/>
  </g>
  <path d="M1010 100C1050 86 1100 84 1150 90C1174 93 1192 96 1200 96V102H1010Z" fill="#a9d2e1"/>
  <g fill="none" stroke="#ffffff" stroke-linecap="round">
    <path stroke-width="2" opacity=".6" d="M140 122q26-5 52 0M330 132q30-6 60 0M520 118q24-5 48 0M720 138q32-6 64 0M930 124q26-5 52 0M1080 140q26-5 52 0"/>
    <path stroke-width="1.6" opacity=".42" d="M220 150q30-6 60 0M440 158q34-6 68 0M650 152q28-5 56 0M860 160q32-6 64 0M1000 156q30-6 60 0M60 168q30-6 60 0"/>
    <path stroke-width="1.5" opacity=".34" d="M300 182q34-6 68 0M580 186q36-6 72 0M820 190q30-6 60 0M1100 196q32-6 64 0M160 198q30-6 60 0"/>
  </g>
  <g opacity=".88">
    <g fill="#b99a78"><rect x="912" y="176" width="4" height="20" rx="1.5"/><rect x="934" y="176" width="4" height="23" rx="1.5"/><rect x="984" y="176" width="4" height="23" rx="1.5"/><rect x="1004" y="176" width="4" height="20" rx="1.5"/></g>
    <path d="M916 196L934 180M984 180L1004 196" fill="none" stroke="#c3a988" stroke-width="1.4" opacity=".8"/>
    <rect x="906" y="170" width="108" height="7" rx="2.5" fill="#efd8b6"/><rect x="906" y="177" width="108" height="4" fill="#d5b992"/>
    <rect x="936" y="144" width="54" height="26" fill="#fffdf8"/><path d="M976 144h14v26h-14z" fill="#eee5d8"/>
    <rect x="944" y="151" width="15" height="11" rx="1.8" fill="#a5dcec" stroke="#d3b488" stroke-width="1.3"/><path d="M951.5 151v11M944 156.5h15" stroke="#d3b488" stroke-width="1"/>
    <rect x="976" y="152" width="10" height="18" rx="1.6" fill="#5fb6d3"/>
    <path d="M924 149L963 116L1002 149Z" fill="#d8b98c"/><path d="M924 149L963 116L963 149Z" fill="#e8d0a8"/>
    <g fill="none" stroke="#c2a273" stroke-width="1.4" stroke-linecap="round" opacity=".7"><path d="M934 143h58"/><path d="M942 136h44"/><path d="M950 129h28"/><path d="M957 123h13"/></g>
    <path d="M963 116v-7" stroke="#c2a273" stroke-width="2.2" stroke-linecap="round"/>
  </g>
  <path d="M820 178Q860 174 906 176" fill="none" stroke="#efdbb9" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M836 177v10M866 175v10M896 176v10" stroke="#b99a78" stroke-width="1.8" stroke-linecap="round"/>
  <g fill="#1b7f9f" opacity=".13"><rect x="936" y="181" width="54" height="18" rx="5"/><rect x="912" y="184" width="4" height="16" rx="2"/><rect x="934" y="184" width="4" height="20" rx="2"/><rect x="984" y="184" width="4" height="20" rx="2"/><rect x="1004" y="184" width="4" height="16" rx="2"/></g>
  <g opacity=".5" fill="#4f9c92">
    <path d="M-20 250C10 210 60 176 140 158C92 182 46 214 16 256Z"/>
    <path d="M-20 250C-4 200 24 158 78 124C50 162 26 206 4 252Z"/>
    <path d="M-20 250C30 226 86 216 160 222C104 228 50 240 6 258Z"/>
    <path d="M-20 250C26 188 80 148 152 124C100 152 48 194 6 252Z" opacity=".75"/>
  </g>
  <g fill="none" stroke="#2f7f80" stroke-width="2" stroke-linecap="round" opacity=".45"><path d="M0 246C30 204 78 170 132 146"/><path d="M0 250C32 220 82 204 144 200"/></g>
  <path d="M0 226C70 216 150 220 230 236C286 246 330 254 366 260H0Z" fill="url(#ssand)"/>
  <path d="M0 226C70 216 150 220 230 236C286 246 330 254 366 260" fill="none" stroke="#ffffff" stroke-width="3" opacity=".9"/>
  <g transform="translate(196 238) scale(1.1)"><path d="M7 1.2l1.7 3.6 3.9.5-2.9 2.7.8 3.9L7 10l-3.5 1.9.8-3.9L1.4 5.3l3.9-.5z" fill="#ef8a72"/><circle cx="7" cy="7" r="1.4" fill="#ffe2b0"/></g>
  <path d="M900 260C980 246 1080 240 1200 246V260Z" fill="#fdf6e8" opacity=".9"/>
  <path d="M900 260C980 246 1080 240 1200 246" fill="none" stroke="#ffffff" stroke-width="2.4" opacity=".8"/>`, 'xMidYMax slice');

// Sidebar / settings-rail postcard (260 × 72): a compact island vignette with a
// thatched water villa on stilts, jetty, leaning palm and coral starfish.
const banner = data(260, 72, `
  <defs>
    <linearGradient id="bsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9dbf7"/><stop offset="1" stop-color="#fdf3e0"/></linearGradient>
    <linearGradient id="bsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3496c3"/><stop offset=".4" stop-color="#3cb4d8"/><stop offset=".72" stop-color="#8fe7e2"/><stop offset="1" stop-color="#d3f6ee"/></linearGradient>
  </defs>
  <rect width="260" height="72" fill="url(#bsky)"/>
  <circle cx="206" cy="24" r="20" fill="#ffe7a8" opacity=".35"/><circle cx="206" cy="24" r="9" fill="#fff3cf"/>
  <g fill="#ffffff" opacity=".8"><ellipse cx="72" cy="18" rx="20" ry="5"/><ellipse cx="58" cy="14" rx="10" ry="4"/><ellipse cx="86" cy="13" rx="11" ry="4"/><ellipse cx="150" cy="11" rx="14" ry="3.5" opacity=".6"/></g>
  <path d="M4 42C22 31 44 30 62 36C76 40 92 42 110 43V46H4Z" fill="#a4cfdf"/>
  <path d="M222 44C234 38 248 37 260 40V46H222Z" fill="#9dc9da"/>
  <g stroke="#6fa8bf" stroke-width="1.1" stroke-linecap="round" fill="none"><path d="M50 34v-6M50 29l-4-3M50 29l4-3M50 29v-4"/><path d="M64 35v-5M64 31l-3-2M64 31l3-2"/></g>
  <rect y="44" width="260" height="28" fill="url(#bsea)"/>
  <path d="M0 44h260" stroke="#d6f0fb" stroke-width=".8" opacity=".8"/>
  <g>
    <rect x="168" y="54" width="48" height="3.5" rx="1" fill="#e0ba8b"/><rect x="168" y="57.5" width="48" height="2" fill="#bd9265"/>
    <g fill="#8d6a4c"><rect x="172" y="59" width="2.4" height="9"/><rect x="184" y="59" width="2.4" height="10"/><rect x="204" y="59" width="2.4" height="10"/><rect x="212" y="59" width="2.4" height="9"/></g>
    <rect x="180" y="42" width="26" height="12" fill="#fffdf7"/><rect x="200" y="42" width="6" height="12" fill="#ebe1d2"/>
    <rect x="185" y="45" width="7" height="5.5" rx=".8" fill="#8ad5e8" stroke="#c9a36e" stroke-width=".8"/>
    <rect x="197" y="46" width="5" height="8" rx=".8" fill="#2a90b7"/>
    <path d="M174 44L192 28L210 44Z" fill="#c89a62"/><path d="M174 44L192 28L192 44Z" fill="#dbb47c"/>
    <path d="M180 40h25M184 36h17M188 32h9" stroke="#a97f4d" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".75"/>
    <path d="M192 28v-3" stroke="#a97f4d" stroke-width="1.4" stroke-linecap="round"/>
  </g>
  <path d="M124 54h46" stroke="#e6d3b1" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M130 54v6M142 54v6M154 54v6M166 54v6" stroke="#8d6a4c" stroke-width="1.2" stroke-linecap="round"/>
  <g fill="#0b5b80" opacity=".16"><rect x="180" y="60" width="26" height="8" rx="3"/><rect x="172" y="61" width="2.4" height="8"/><rect x="212" y="61" width="2.4" height="8"/></g>
  <g fill="none" stroke="#ffffff" stroke-linecap="round" stroke-width="1.2">
    <path opacity=".7" d="M160 62q5-2 10 0M168 68q6-2 12 0M206 66q6-2 12 0M216 70q5-2 10 0M120 60q8-3 16 0M104 68q10-3 20 0"/>
    <path opacity=".45" d="M138 70q8-2 16 0"/>
  </g>
  <path d="M0 62C24 55 52 55 78 61C96 65 110 69 122 72H0Z" fill="#fff8e8"/>
  <path d="M0 62C24 55 52 55 78 61C96 65 110 69 122 72" fill="none" stroke="#ffffff" stroke-width="1.8" opacity=".9"/>
  <path d="M32 66C36 52 44 40 58 28L62 31C50 42 44 53 40 66Z" fill="#a87850"/>
  <g>
    <path d="M60 28C70 21 86 21 98 28C84 27 72 28 62 32Z" fill="#2f8f6f"/>
    <path d="M60 28C72 29 88 36 96 48C82 41 70 36 62 32Z" fill="#3aa07e"/>
    <path d="M60 28C68 17 80 11 92 10C82 16 72 23 62 30Z" fill="#43ab86"/>
    <path d="M60 28C54 16 42 9 30 9C42 15 52 23 58 30Z" fill="#3aa07e"/>
    <path d="M60 28C48 21 32 23 20 31C34 28 48 29 58 32Z" fill="#2f8f6f"/>
    <path d="M60 28C50 31 40 39 32 52C44 43 52 36 62 32Z" fill="#278263"/>
    <path d="M60 28C57 16 60 7 68 2C66 11 64 20 63 29Z" fill="#4fb38e"/>
    <circle cx="58" cy="30" r="1.8" fill="#8a5c3d"/><circle cx="62" cy="31" r="1.7" fill="#7a4f33"/>
  </g>
  <g transform="translate(84 60) scale(.62)"><path d="M7 1.2l1.7 3.6 3.9.5-2.9 2.7.8 3.9L7 10l-3.5 1.9.8-3.9L1.4 5.3l3.9-.5z" fill="#ef8a72"/><circle cx="7" cy="7" r="1.4" fill="#ffe2b0"/></g>
  <g fill="#f0fffc" opacity=".8"><circle cx="126" cy="50" r="1"/><circle cx="150" cy="62" r="1.1"/><circle cx="222" cy="52" r=".9"/><circle cx="236" cy="62" r="1"/></g>`);

// Small flourish under the home headline: two calm wave strokes, a sand-gold
// sun and two coral dots.
const rule = data(200, 16, `
  <g fill="none" stroke="#2d98bd" stroke-width="2" stroke-linecap="round">
    <path stroke-opacity=".8" d="M6 8q8-5 16 0t16 0t16 0"/>
    <path stroke-opacity=".8" d="M146 8q8-5 16 0t16 0t16 0"/>
  </g>
  <circle cx="100" cy="8" r="8" fill="#f2b552" opacity=".22"/>
  <circle cx="100" cy="8" r="4.6" fill="#f2b552"/>
  <circle cx="98.4" cy="6.4" r="1.3" fill="#fff6dc"/>
  <circle cx="126" cy="8" r="1.7" fill="#ef8a72"/><circle cx="74" cy="8" r="1.7" fill="#ef8a72"/>`);

// Coral starfish marker for the primary "new task" row.
const marker = data(14, 14, `
  <path d="M7 1.2l1.7 3.6 3.9.5-2.9 2.7.8 3.9L7 10l-3.5 1.9.8-3.9L1.4 5.3l3.9-.5z" fill="#ef8a72"/>
  <circle cx="7" cy="7" r="1.5" fill="#ffe2b0"/>`);

export const art = { scene, shore, banner, rule, marker };
