// Labyrinthe de l'accueil : génération par retour sur trace, puis plus court chemin.
{
  const C = 40, svg = document.getElementById('maze');
  const BERRY = ['...ggg...', '..ggggg..', '.rrgggrr.', 'rrrrrrrrr', 'rryrrryrr', 'rrrrrrrrr', '.rryrrrr.', '..rrryr..', '...rrr...', '....r....'];
  const HUE = { g: '#4fae7c', r: '#e0426b', y: '#fff0b8' };
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  function draw() {
    const box = svg.getBoundingClientRect(), k = box.width < 520 ? 0.72 : 1;
    const W = Math.max(6, Math.ceil(box.width / k / C)), H = Math.max(4, Math.ceil(box.height / k / C));
    const id = (x, y) => y * W + x, open = new Set(), key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
    const near = c => DIRS.map(([dx, dy]) => [c % W + dx, Math.floor(c / W) + dy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < W && y < H).map(([x, y]) => id(x, y));

    const seen = new Set([0]), stack = [0];
    while (stack.length) {
      const c = stack.at(-1), next = near(c).filter(n => !seen.has(n));
      if (!next.length) { stack.pop(); continue; }
      const n = next[Math.floor(Math.random() * next.length)];
      open.add(key(c, n)); seen.add(n); stack.push(n);
    }

    const start = id(0, H - 2), end = id(W - 3, 1), from = new Map([[start, -1]]), queue = [start];
    for (const c of queue) for (const n of near(c)) if (open.has(key(c, n)) && !from.has(n)) { from.set(n, c); queue.push(n); }
    const way = [];
    for (let c = end; c !== -1; c = from.get(c)) way.unshift(c);
    const mid = c => `${(c % W + .5) * C} ${(Math.floor(c / W) + .5) * C}`;

    let walls = '';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x < W - 1 && !open.has(key(id(x, y), id(x + 1, y)))) walls += `M${(x + 1) * C} ${y * C}v${C}`;
      if (y < H - 1 && !open.has(key(id(x, y), id(x, y + 1)))) walls += `M${x * C} ${(y + 1) * C}h${C}`;
      if (x === 0 && y !== H - 2) walls += `M4 ${y * C}v${C}`;
    }
    const ex = (end % W + .5) * C - 18, ey = 1.5 * C - 20;
    const berry = BERRY.map((row, j) => [...row].map((p, i) => HUE[p] ? `<rect x="${ex + i * 4}" y="${ey + j * 4}" width="4.2" height="4.2" fill="${HUE[p]}"/>` : '').join('')).join('');
    svg.setAttribute('viewBox', `0 0 ${box.width / k} ${box.height / k}`);
    svg.innerHTML = `<path class="w" d="${walls}"/><path class="p" pathLength="1" d="M${way.map(mid).join('L')}"/>${berry}`;
  }

  draw();
  document.getElementById('new-maze').addEventListener('click', draw);
  let last = innerWidth, t;
  addEventListener('resize', () => { if (innerWidth === last) return; last = innerWidth; clearTimeout(t); t = setTimeout(draw, 150); });
}
