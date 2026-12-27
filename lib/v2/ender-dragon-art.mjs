// Hand-drawn on an integer grid. SVGs contain only flat paths, without external references.
function sprite(w, h, layers) {
  const paths = layers.map(([color, d]) => `<path fill="#${color}" d="${d}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${paths}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Pixel rows to merged horizontal runs: one flat path per palette entry.
function grid(rows, palette) {
  const runs = new Map();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const key = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === key) end += 1;
      if (key !== '.' && key !== ' ') {
        if (!runs.has(key)) runs.set(key, []);
        runs.get(key).push(`M${x} ${y}h${end - x}v1H${x}z`);
      }
      x = end;
    }
  });
  return [...runs].map(([key, marks]) => [palette[key], marks.join('')]);
}

// Faceted amethyst octahedron: bright crown, stepped girdle, dark pavilion.
function gemRows(n) {
  const mid = (n - 1) / 2;
  const rows = [];
  for (let y = 0; y < n; y += 1) {
    const lift = y <= mid ? y : n - 1 - y;
    const half = Math.max(1, Math.round((lift / mid) * (n / 2 - 1.5)));
    let row = '';
    for (let x = 0; x < n; x += 1) {
      const dx = x - mid;
      if (Math.abs(dx) > half + 0.01) { row += '.'; continue; }
      if (half >= 3 && Math.abs(dx) > half - 1) { row += 'k'; continue; }
      if (Math.abs(y - mid) <= 1) { row += dx < -1.5 ? 'l' : dx > 1.5 ? 'p' : 'w'; continue; }
      if (y < mid) row += dx < -half * 0.55 ? 'v' : dx < -half * 0.1 ? 'l' : dx < half * 0.3 ? 'w' : 'v';
      else row += dx < -half * 0.35 ? 'p' : dx < half * 0.2 ? 'v' : dx < half * 0.6 ? 'p' : 'd';
    }
    rows.push(row);
  }
  return rows;
}

const AMETHYST = { k: '170d28', d: '33204f', p: '6a3d9c', v: '8b55c4', l: 'c896f5', w: 'fdf2ff' };
const DULL_SHARD = { k: '17111f', d: '2b2337', p: '40364f', v: '514663', l: '746690', w: '9788b3' };

// The send core and its unlit twin for the disabled state.
export const gem = sprite(28, 28, grid(gemRows(28), AMETHYST));
export const gemDim = sprite(28, 28, grid(gemRows(28), DULL_SHARD));

// Swept wing sigil: leading membrane with feathered notch and trailing finger.
export const wing = sprite(24, 16, grid([
  '....................cc..',
  '..................ccaac.',
  '................ccaabac.',
  '..............ccaabbaac.',
  '............ccaabbbaac..',
  '..........ccaabbbbaac...',
  '........ccaabbbbcaac....',
  '......ccaabbbbcc.aac....',
  '....ccaabbbbcc...aac....',
  '..ccaabbbbcc.....aac....',
  'ccaabbbbcc.......aac....',
  'c.aabbbcc........aac....',
  '...aabbcc........aac....',
  '....aacc.........aac....',
  '.....c...........aac....',
  '.................cc.....',
], { c: '3a2058', b: '8b55c4', a: 'e0b6ff' }));

// Obsidian block tile: stepped seams and faint crystal glints, 24px square.
export const obsidian = sprite(24, 24, grid(Array.from({ length: 24 }, (_, y) =>
  Array.from({ length: 24 }, (_, x) => {
    if (y === 0 || x === 0) return 'p';
    if (y === 23 || x === 23) return 'd';
    const seam = (x + y * 2) % 11;
    if (seam === 5) return 'g';
    if (seam === 4) return 'r';
    if ((x * 3 + y * 5) % 19 === 8) return 'd';
    return 'o';
  }).join('')), { o: '171127', p: '201935', d: '100b1c', r: '1b1430', g: '281d44' }));

// Inlaid amethyst crystal used as a corner stud.
export const rune = sprite(12, 12, grid([
  '.....cc.....',
  '....caac....',
  '...caaaac...',
  '..caabbaac..',
  '.caabbbbaac.',
  'caabbbbbbaac',
  'caabbbbbbaac',
  '.caabbbbaac.',
  '..caabbaac..',
  '...caaaac...',
  '....caac....',
  '.....cc.....',
], { c: '2a1545', a: 'b57be8', b: 'e7c4ff' }));

export const stars = sprite(146, 119, [
  ['302445', 'M8 26h2v1H8zM94 19h1v1h-1zM45 12h1v1h-1zM70 44h2v2h-2zM25 104h1v1h-1zM109 63h1v1h-1zM84 92h1v1h-1zM57 77h1v1h-1zM40 65h1v1h-1zM126 6h1v1h-1zM105 114h2v1h-2zM138 90h2v1h-2zM26 30h1v1h-1zM22 37h1v1h-1zM64 102h1v1h-1zM4 69h1v1H4z'],
  ['56406e', 'M16 93h1v1h-1zM84 4h1v1h-1zM130 38h1v1h-1zM97 78h1v1h-1zM48 52h1v1h-1zM34 113h1v1h-1zM3 43h1v1H3zM73 62h1v1h-1z'],
  ['76528f', 'M111 26h1v2h1v1h-1v2h-1v-2h-1v-1h1zM29 68h1v1h1v1h-1v1h-1v-1h-1v-1h1zM56 19h1v1h-1zM75 106h1v1h-1z'],
  ['78a2ac', 'M111 28h1v1h-1zM134 67h1v1h-1zM13 6h1v1h-1z'],
]);

export const dragon = sprite(168, 104, [
  // Stepped eclipse and thin drifts of violet dust.
  ['35204f', 'M53 6h24v3h8v4h6v5h5v7h4v8h3v22h-3v8h-4v7h-5v5h-6v4h-8v3H53v-3h-8v-4h-6v-5h-5v-7h-4v-8h-3V33h3v-8h4v-7h5v-5h6V9h8z'],
  ['603582', 'M55 10h20v2h7v4h6v5h5v6h4v7h2v20h-2v7h-4v6h-5v5h-6v4h-7v2H55v-2h-7v-4h-6v-5h-5v-6h-4v-7h-2V34h2v-7h4v-6h5v-5h6v-4h7z'],
  ['a360bd', 'M55 13h20v2h7v4h5v5h4v6h3v8h2v12h-2v8h-3v6h-4v5h-5v4h-7v2H55v-2h-7v-4h-5v-5h-4v-6h-3v-8h-2V38h2v-8h3v-6h4v-5h5v-4h7z'],
  ['482661', 'M58 15h18v2h6v4h5v5h4v7h2v19h-3v7h-4v5h-6v4h-7v2H56v-2h-7v-4h-5v-5h-4v-7h-2V35h2v-6h3v-5h4v-4h5v-3h6z'],
  ['72428d', 'M19 54h23v2H19zM9 58h21v1H9zM32 70h43v2H32zM51 76h40v1H51zM3 55h9v1H3zM95 20h18v1H95z'],
  // Far wing, trailing edge and spars.
  ['100c1d', 'M77 52H62V40h-6V29h-8v-7h-9v-5H28v-4H15v-3H3v4h5v6h4v9h2v10h5v-4h7v-2h7v4h6v7h5v-2h6v5h5v7h5v6h17z'],
  ['512b70', 'M10 15h8v2h10v4h10v5h8v7h7v8h-3v-3h-8v-5h-6v-4H23v2h-6v-6h-3v-6h-4z'],
  ['271939', 'M15 16h6v4h6v5h5v5h-4v-4h-5v-5h-5v-3h-3zM31 21h6v4h4v5h3v6h-3v-4h-3v-5h-4v-4h-3z'],
  ['9760bb', 'M3 9h13v3h13v4h11v5h9v7h7v2h-9v-7h-9v-5H27v-4H15v-3H3z'],
  // Hooked tail and hind claws.
  ['0b0816', 'M91 49h19v4h10v5h8v5h6v4h6v3h10v-3h5v-6h-5v-4h8v3h2v9h-4v4h-6v3h-13v-2h-8v-4h-7v-4h-8v-3h-10v-2H91zM89 60h12v6h5v9h-4v6h-9v-4h5v-6h-9z'],
  ['574170', 'M111 53h10v4h8v5h6v4h6v3h9v2h-11v-3h-6v-4h-6v-5h-8v-4h-8zM155 62h2v6h-2zM117 64h5v2h-5zM92 78h4v3h-4zM98 78h2v3h-2z'],
  ['211631', 'M106 56h8v5h-8zM122 60h4v6h-4zM130 66h3v5h-3zM144 72h5v3h-5z'],
  // Curved neck, breast plates, forelegs and greaves.
  ['0b0816', 'M41 46h10v-5h7v5h6v-4h6v5h5v-6h15v4h12v4h8v9h-6v6H94v5H70v-3h-8v-3h-7v-3H41zM61 61h9v9h-4v6h-9v-4h5zM76 64h10v12h-4v8H70v-5h6z'],
  ['352148', 'M50 48h7v10h-7zM59 49h6v11h-6zM67 50h8v13h-8zM78 54h9v10h-9zM91 56h8v6h-8zM77 68h5v7h-5z'],
  ['735888', 'M51 40h7v5h-3v-3h-4zM64 41h6v4h-3v-2h-3zM54 59h6v2h-6zM62 62h6v2h-6zM70 65h5v2h-5zM56 73h3v3h-3zM61 73h2v3h-2zM69 81h3v3h-3zM74 81h3v3h-3zM79 81h2v3h-2z'],
  // Near wing: jagged membrane between four distinct fingers.
  ['0b0816', 'M70 52v-9h6V32h7V21h9V12h13V8h13V5h16V2h17v4h-7v5h-5v6h-4v7h-3v7h-2v15h-5v-4h-5v-3h-6v2h-5v5h-4v6h-5v-3h-6v2h-6v5H76v-4z'],
  ['602d80', 'M81 44V34h6V24h9v-8h12v-4h12V9h16v4h-4v6h-3v6h-3v12h-4v-3h-10v3h-6v5h-4v3H91v2h-6v3h-4z'],
  ['3d205d', 'M85 36h4v-8h7v-7h6v-4h6v4h-4v5h-5v6h-5v7h-4v6h-5zM107 37v-7h3v-7h3v-6h6v-4h6v5h-3v6h-3v7h-8v6zM123 29h3v6h-3z'],
  ['170f26', 'M88 51V41h3v-9h4v-7h5v-6h5v-6h6v5h-4v5h-5v6h-4v6h-4v7h-2v9zM102 48V36h3V25h4v-6h4v-6h7v4h-4v5h-4v7h-3v8h-3v11zM121 37V23h3v-8h4V9h5v5h-3v6h-3v7h-2v10z'],
  ['9360b3', 'M71 43h4V31h7V20h9v-9h13V7h13V4h16V1h18v2h-16v3h-16v3h-13v4H93v9h-9v11h-7v12h-6zM93 29h2v4h-2zM109 23h2v5h-2zM124 17h2v5h-2z'],
  // Swept twin horns, block skull and two-level muzzle.
  ['0a0713', 'M22 39h5V28h-3v-5h6v4h4v7h10v-5h6v-5h6v-4h6v8h-5v6h-5v6h3v15h-5v5h-8v7H14v-4h-4V49h5v-3h7z'],
  ['736782', 'M26 25h3v4h3v7h-4V29h-2zM45 35v-5h6v-5h6v-4h4v5h-6v6h-5v5h-5z'],
  ['c4adc9', 'M26 24h3v2h-3zM51 25h6v-4h4v2h-3v4h-7z'],
  ['30243e', 'M24 39h5v-3h15v2h6v3H39v3h-9v-2h-6zM12 50h5v-2h15v3h5v4H12zM38 52h8v-3h5v5h-4v3h-9zM15 63h17v2H15z'],
  ['59416c', 'M23 38h6v-3h14v2H30v3h-7zM13 49h4v-2h14v2H18v2h-5zM37 55h2v5h-2zM42 57h5v1h-5z'],
  ['110d1e', 'M16 52h4v2h-4zM27 52h4v2h-4z'],
  ['86229d', 'M21 42h7v6h-7zM34 43h5v-2h10v6h-6v2h-9zM13 59h21v3H13z'],
  ['f167ff', 'M22 43h4v3h-4zM35 44h5v-2h8v3h-6v2h-7zM14 59h16v1H14z'],
  ['ffd8ff', 'M23 43h2v2h-2zM40 43h5v2h-5zM16 59h2v2h-2zM29 59h2v2h-2z'],
  ['ae57c8', 'M8 65h2v2H8zM20 73h3v2h-3zM3 74h2v2H3zM12 81h3v3h-3zM29 85h1v1h-1zM39 72h1v1h-1zM118 80h2v2h-2zM146 32h2v2h-2z'],
]);

export const citadel = sprite(112, 126, [
  // Distant archipelago, then obsidian pylons and cut crystal.
  ['392951', 'M74 78h8v-4h13v3h10v4h-5v4h-7v5h-7v-5h-7v-3h-5zM6 57h10v-3h9v3h8v3h-5v4h-6v4h-5v-3h-5v-4H6zM89 43h11v3h-3v3h-4v-3h-4z'],
  ['171126', 'M16 90V72h10v18zM37 86V34h16v52zM64 83V54h11v29zM86 77V61h6v16z'],
  ['4a3563', 'M37 34h5v50h-5zM64 54h3v29h-3zM16 72h3v17h-3zM86 61h2v15h-2z'],
  ['281d3d', 'M42 34h4v11h-4zM45 49h5v6h-5zM41 59h5v9h-5zM49 72h4v7h-4zM67 54h4v12h-4zM71 68h4v8h-4zM19 79h5v5h-5z'],
  ['88619c', 'M36 33h18v2H36zM63 53h13v2H63zM15 71h12v1H15zM85 60h8v1h-8zM37 35h1v35h-1z'],
  ['743998', 'M42 10h6v4h4v4h4v6h-4v4h-4v3h-6v-3h-4v-4h-4v-6h4v-4h4zM68 39h3v4h3v4h-3v3h-3v-3h-3v-4h3z'],
  ['db78ee', 'M44 12h2v3h3v3h3v2h2v2h-2v2h-3v3h-3v2h-2v-2h-3v-3h-3v-2h-2v-2h2v-2h3v-3h3zM68 42h3v5h-3zM19 65h3v3h-3zM32 13h2v2h-2zM56 26h2v2h-2zM50 6h1v1h-1z'],
  ['fff1d8', 'M42 18h6v6h-6zM44 15h2v12h-2zM39 20h12v2H39zM69 43h1v3h-1z'],
  ['231934', 'M1 91h9v-5h18v-4h10v-3h22v3h16v4h11v5h9v6h-8v4h-9v5H67v5H54v6h-6v6h-8v-8h-9v-6h-6v-6H13v-5H1z'],
  ['4b365e', 'M3 92h18v4h12v5h8v13h-6v-7h-8v-6H14v-5H3zM51 91h6v14h-4v5h-4V99h2zM71 89h9v9h-5v5h-4zM84 92h8v4h-8z'],
  ['897190', 'M1 90h9v-5h18v-4h10v-3h22v3h16v4h11v5h9v4H77v-2h-8v4H49v-3h-7v4H29v-3H10v-1H1z'],
  ['ceafaa', 'M1 90h9v-5h18v-4h10v-3h22v3H40v3H30v4H12v4H1zM63 81h13v3H63zM77 85h10v2H77zM34 89h5v3h-5zM20 89h7v1h-7zM51 84h8v2h-8zM64 88h5v2h-5z'],
  ['302141', 'M35 86h4v-6h4v5h6v3H35zM64 85h10v2H64zM80 109h6v5h-6zM20 114h3v3h-3zM100 94h4v4h-4z'],
]);
