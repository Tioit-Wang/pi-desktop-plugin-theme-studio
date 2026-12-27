import { backdrop } from './landscape.mjs';

// Keep flowers at a fixed scale; only the distant hills stretch with the window.
const flower = (x, y, color) => `<g transform="translate(${x} ${y})">
  <path d="M0 14 Q-1 8 1 0 M0 10 Q-6 3 -8 6 Q-5 11 0 10" stroke="#499447" fill="#6fb947"/>
  <path fill="${color}" d="M-2 -2C-6 -8 5 -9 3 -2C10 -4 9 5 3 3C6 10 -4 9 -2 3C-10 6 -9 -5 -2 -2Z"/>
  <circle r="2.6" fill="#ffb930"/></g>`;
export const hills = backdrop(1000, 180, `
  <path d="M0 28Q112 0 240 80T530 91T854 62Q968 41 1000 27V180H0Z" fill="#c8efc6"/>
  <path d="M0 79Q96 61 217 106Q342 156 546 105Q787 45 1000 87V180H0Z" fill="#b3e796"/>
  <path d="M0 108Q122 68 364 133Q590 205 1000 97V180H0Z" fill="#8dd477"/>
  <path d="M0 153Q156 95 396 155T1000 138V180H0Z" fill="#70c573"/>`);
export const daisies = backdrop(240, 54, `
  <path fill="#6abd61" d="M0 43Q12 20 21 36Q24 15 41 29Q61 7 88 31Q103 20 123 37Q142 15 170 36Q198 9 212 36Q230 22 240 43V54H0Z"/>
  <path fill="#95d857" d="M0 45Q30 32 49 40T113 39Q139 30 169 43T240 45V54H0Z"/>
  ${flower(32, 27, '#fff')}${flower(65, 36, '#fff7c3')}${flower(152, 31, '#fff')}${flower(199, 24, '#ffed86')}
  <path fill="#459b55" d="M11 46l-5 -9 7 6 4 -8 -1 11M98 48l-5 -8 6 4 5 -7 -3 11M218 49l-8 -8 9 4 3 -6 -1 10"/>`);
export const clouds = backdrop(480, 104, `<path fill="white" opacity=".85" d="M13 71Q-2 51 25 49Q27 24 58 32Q84 -1 109 34Q137 21 145 51Q166 52 157 68Q102 78 13 71ZM336 38Q336 26 355 26Q370 2 389 24Q412 12 422 32Q438 35 431 42H344Z"/>`);
