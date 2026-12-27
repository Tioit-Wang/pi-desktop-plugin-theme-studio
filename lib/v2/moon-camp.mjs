import { backdrop } from './landscape.mjs';

// An evening view of the same lakeside camp as the sidebar's sunrise.
const pine = (x, y, size, bark, needles, light) => `<g transform="translate(${x} ${y}) scale(${size})">
  <path fill="${bark}" d="M-1 12h3v14h-3z"/>
  <path fill="${needles}" d="M-1 0h3v4h2v3h2v2H4v2h3v3h2v2H6v2h4v3H-9v-3h4v-2h-3v-2h2v-3h3V9h-2V7h2V4h2z"/>
  <path fill="${light}" d="M0 1h2v4h2v2H1V5H0zM2 10h2v2h3v2H4v-1H2zM4 17h2v2h4v1H6v-1H4z"/>
</g>`;
const stars = [[7,10],[21,21],[29,6],[36,16],[43,27],[51,10],[61,23],[70,5],[88,15],[104,9],[112,27],[131,14],[144,6],[153,18],[160,9],[170,27],[181,14],[189,6],[194,26],[19,39],[11,30],[127,37],[164,40]];
export const moonCamp = backdrop(200, 150, `
  <path fill="#98d4d5" d="${stars.map(([x,y]) => `M${x} ${y}h1v1h-1z`).join('')}"/>
  <path fill="#619baf" d="M26 28h3v1h-3zM27 27h1v3h-1zM167 13h3v1h-3zM168 12h1v3h-1zM5 45h3v1H5zM6 44h1v3H6z"/>
  <path fill="#8cd2d3" opacity=".11" d="M172 16h21v21h-21z"/>
  <path fill="#abdcda" opacity=".22" d="M174 18h17v17h-17z"/>
  <path fill="#d7f3db" d="M176 20h13v13h-13z"/><path fill="#a3cec1" d="M177 21h5v3h-2v2h-3zM185 28h3v3h-3z"/>
  <path fill="#6392a2" opacity=".55" d="M0 36h11v-3h6v-3h8v3h9v3h6v2H0zM159 38h7v-3h9v-3h7v3h10v4h-33zM38 47h9v-3h14v2h10v3H38z"/>
  <path fill="#3c657c" d="M0 67h6v-5h5v-4h4v-4h5v-6h5v-5h7v5h4v5h6v5h6v4h6v5h14v-4h7v-5h8v4h8v4h8v6h28v-7h10v-6h7v-5h7v-6h9v-5h6v6h6v6h4v5h7v4h8v-6h9v48H0z"/>
  <path fill="#87b7b4" d="M15 54h5v-6h5v-5h7v5h4v5h6v5h-8v-4h-5v-4h-3v5h-6v3h-5zM145 54h6v-6h9v-5h6v6h6v6h-6v-3h-4v4h-5v-3h-5v5h-7z"/>
  <path fill="#284e59" d="M0 54h7v6h7v5h10v6h12v-4h7v-5h7v5h10v6h10v4h17v5h33v-4h13v-6h11v-6h12v5h12v-6h9v-4h8v-6h6v-5h9v59H0z"/>
  <path fill="#1a4144" d="M0 76h21v6h17v6h14v-4h13v6h19v4h45v-3h9v-4h12v-3h10v2h8v-7h12v-6h20v34H0z"/>
  <path fill="#285768" d="M0 98h200v52H0z"/><path fill="#3a7884" d="M0 98h200v2H0zM25 104h18v1H25zM52 107h64v1H52zM163 106h22v1h-22zM18 114h30v2H18z"/>
  <path fill="#82b8a9" d="M176 98h14v2h-14zM179 102h9v1h-9zM172 105h9v1h-9zM183 109h9v1h-9zM175 114h14v1h-14zM171 118h11v1h-11z"/>
  ${[[-2,52,2.15],[15,68,1.62],[27,74,1.1],[40,82,.78],[151,80,.9],[166,70,1.4],[194,64,1.9]].map(row => pine(...row,'#11272e','#102f36','#266056')).join('')}
  <path fill="#142425" d="M0 103h23v4h8v3h11v4h16v4h14v5h18v6h25v-5h16v-4h15v-5h15v-4h11v-3h6v-4h22v46H0z"/>
  <path fill="#407358" d="M0 101h22v4h10v3h10v3h-9v-1H21v-3H0zM157 114h5v-5h12v-3h6v-4h20v5h-18v3h-6v3h-12v3h-7z"/>
  ${pine(199,46,2.92,'#0c191e','#0c2229','#1d4441')}
  <path fill="#203b2f" d="M0 116h13v-3h15v5h16v3h17v6h56v-3h29v-3h19v-5h18v-4h17v38H0z"/>
  <path fill="#589451" d="M0 115h12v-3h16v4h18v4H27v-4H15v3H0zM160 120h7v-4h15v-5h18v5h-16v4h-16v3h-8z"/>
  <path fill="#71422b" d="M6 113h2v-5h3v3h8v3H8v1H6zM14 108h3v5h-3z"/>
  <path fill="#ffaa42" opacity=".13" d="M4 99h16v16H4z"/><path fill="#f17e37" d="M8 110v-6h2v2h2v-6h2v4h2v2h1v4z"/>
  <path fill="#ffd35d" d="M10 110v-3h2v-3h2v4h1v2zM9 99h1v2H9zM16 96h1v1h-1zM11 92h1v1h-1z"/>
  <path fill="#ffef9d" d="M11 110h3v-2h-3z"/>
  <path fill="#101c21" d="M0 131h16v-5h13v4h17v4h98v-5h9v4h17v-4h12v-6h18v27H0z"/>
  <path fill="#355243" d="M3 129h7v-4h3v4h3v3H3zM21 138h9v3h-9zM185 131h5v-3h7v6h-12zM171 142h10v3h-10z"/>
  <path fill="#e8c077" d="M2 85h1v1H2zM20 95h1v1h-1zM189 92h1v1h-1zM181 79h1v1h-1zM193 113h1v1h-1z"/>`, true);
