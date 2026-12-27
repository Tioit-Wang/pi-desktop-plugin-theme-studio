import { backdrop } from './landscape.mjs';

// Keep icon aspect ratios intrinsic; only the water backdrop stretches.
const icon = (width, height, body) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  const data = encodeURIComponent(svg).replaceAll('(', '%28').replaceAll(')', '%29');
  return `url("data:image/svg+xml,${data}")`;
};
const penguin = `<ellipse cx="50" cy="93" rx="40" ry="5" fill="#016693" opacity=".22"/>
  <path fill="#ffad05" stroke="#c87108" d="M48 85Q25 76 15 87T49 94ZM52 85Q75 76 85 87T51 94Z"/>
  <path fill="#111826" d="M20 41C17-9 83-9 80 41C91 54 100 91 88 77L81 67C79 103 21 103 19 67L12 77C0 91 9 54 20 41Z"/>
  <path fill="#354152" d="M23 30C27 1 64-5 76 23Q42 8 23 30Z"/>
  <path fill="#fff" d="M27 54Q50 43 73 54C87 100 13 100 27 54Z"/>
  <path fill="#dae9f2" d="M26 57Q49 70 74 57L72 51H28Z"/>
  <g fill="white"><ellipse cx="41" cy="28" rx="7" ry="10"/><ellipse cx="59" cy="28" rx="7" ry="10"/></g>
  <ellipse cx="44" cy="29" rx="3" ry="5"/><path d="M55 31Q58 20 63 31" fill="none" stroke="#101625" stroke-width="2.6" stroke-linecap="round"/>
  <path fill="#ffb311" d="M27 41Q48 31 73 41Q54 54 27 41Z"/><path fill="#ffe470" d="M31 41Q51 34 67 41Q44 39 31 41Z"/>
  <path fill="#b40a18" d="M30 51L46 55L42 75Q35 78 28 73Z"/><path fill="#ff2930" d="M30 54L42 56L39 73H29Z"/>
  <path fill="#ed1221" stroke="#a20919" d="M20 43Q48 55 80 43Q87 47 82 55Q53 68 18 55Q13 50 20 43Z"/>
  <path fill="none" stroke="#ff7562" stroke-width="2" d="M20 46Q51 58 80 46"/>`;

const bubble = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 20})">
  <circle r="19" fill="#c9f7ff" fill-opacity=".34" stroke="#fff" stroke-width="1.6"/>
  <path d="M-16 7Q0 26 16 6Q3 20-16 7" fill="#369cdd" opacity=".65"/>
  <ellipse cx="-6" cy="-10" rx="8" ry="4" transform="rotate(-25 -6 -10)" fill="white"/>
  <circle cx="10" cy="7" r="2" fill="white"/></g>`;

// The profile stamp is decorative, not a network connectivity indicator.
const q = x => `<g transform="translate(${x} 19)"><ellipse rx="8" ry="9"/><path d="M3 5L11 12"/></g>`;
const star = x => `<path transform="translate(${x} 45)" fill="#ffdb33" stroke="#d08307" d="M0-7L2-2L7-2L3 1L4 6L0 3L-4 6L-3 1L-7-2L-2-2Z"/>`;
const profile = icon(188, 64, `<rect x="2" y="2" width="60" height="60" rx="5" fill="#fff" stroke="#397ea9"/>
  <rect x="5" y="5" width="54" height="54" rx="2" fill="#b6eafa" stroke="#86bdde"/>
  <g transform="translate(5 5) scale(.54)">${penguin}</g>
  <circle cx="56" cy="55" r="8" stroke="white" stroke-width="2" fill="#178820"/><circle cx="56" cy="54" r="6" fill="#6acf12"/><ellipse cx="55" cy="51" rx="4" ry="2" fill="#edffca"/>
  <g fill="none" stroke="#094f91" stroke-width="4" stroke-linecap="round">${q(82)}${q(106)}</g>
  <g fill="none" stroke="#145b96" stroke-width="2.8"><path d="M124 18C124 9 137 10 133 19L124 27H135"/>
    <rect x="139" y="12" width="9" height="15" rx="4.5"/><rect x="153" y="12" width="9" height="15" rx="4.5"/>
    <path d="M172 19C164 19 166 12 172 12S180 19 172 19C164 19 165 27 172 27S180 19 172 19Z"/></g>
  <path fill="#ffca18" stroke="#d68b07" d="M82 34L84 39L90 37L88 43L93 45L88 47L90 53L84 51L82 56L80 51L74 53L76 47L71 45L76 43L74 37L80 39Z"/>
  <circle cx="82" cy="45" r="6" fill="#fff298"/><path fill="#ffe459" stroke="#da9106" d="M111 49A8 8 0 0 1 103 36A9 9 0 1 0 111 49Z"/>
  ${star(124)}${star(142)}${star(160)}`);

const water = backdrop(960, 300, `<path fill="#8bcdf6" d="M0 180Q150 110 368 215T960 105V300H0Z"/>
  <path fill="#d6f5ff" d="M0 102Q230 299 565 204T960 153V300H0Z"/>
  <path fill="#7abdeb" d="M0 150Q201 330 599 217T960 195V300H0Z"/>
  <path stroke="white" stroke-width="3" fill="none" d="M0 129Q210 314 568 212T960 170"/>
  <path stroke="#d2fbff" stroke-width="2" fill="none" d="M0 118Q210 326 568 220T960 164"/>`);

// Small buddy-list portraits occupy the status slot only when it is vacant.
const buddy = (hair, shirt, fringe) => icon(20, 20, `<path fill="${shirt}" stroke="#446389" d="M2 19Q2 12 10 12T18 19Z"/>
  <circle cx="10" cy="8" r="6.5" fill="#ffdaab" stroke="#995331"/>
  <path fill="${hair}" d="${fringe}"/><path stroke="#663a28" stroke-width="1.5" d="M8 8v2m5-2v2"/><path fill="none" stroke="#bd563f" d="M9 12q2 1 3 0"/>`);

export const art = {
  penguin: icon(100, 100, penguin), profile, water,
  foam: icon(200, 210, `${bubble(142, 125, 47)}${bubble(78, 163, 17)}${bubble(123, 41, 23)}${bubble(48, 91, 10)}`),
  boy: buddy('#4c3629', '#388fea', 'M3 10L1 4L5 5L5 1L8 2Q18-2 17 9L12 5L10 7L9 5Z'),
  girl: buddy('#883a22', '#f07989', 'M3 14Q-2 0 10 1Q19 1 17 14L15 10L14 5L4 8L5 13Z'),
};
