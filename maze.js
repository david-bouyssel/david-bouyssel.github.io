// Accueil : un labyrinthe vu de l'intérieur, dessiné en caractères par lancer de rayons.
// Le pilote automatique suit le chemin vers la sortie ; on peut prendre les commandes.
{
  const canvas = document.getElementById('maze'), ctx = canvas.getContext('2d');
  const say = document.getElementById('say'), pauseBtn = document.getElementById('pause'), driveBtn = document.getElementById('drive');
  const RAMP = ' .:-=+*%#@', COLORS = ['#343932', '#525850', '#7b8177', '#a9aea3', '#e8eae4', '#c8f542'], HOT = 5;
  const FONT = '"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace';
  const N = 7, SIZE = 2 * N + 1; // cases, puis côté de la grille murs compris

  let map, path, exit, s, pos, angle, seen;
  let W, H, cw, ch, cols, rows, atlas, dpr;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches, driving = false, visible = true, last = 0;
  const keys = new Set();

  const wall = (x, y) => map[Math.floor(y)]?.[Math.floor(x)] ?? 1;
  const at = t => {
    const c = Math.max(0, Math.min(path.length - 1.001, t)), i = Math.floor(c), f = c - i;
    return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f];
  };
  const place = t => { const a = at(t - .4), b = at(t + .4); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const aim = t => { const a = place(t), b = at(t + 1.3); return Math.atan2(b[1] - a[1], b[0] - a[0]); };

  function build() {
    map = Array.from({ length: SIZE }, () => Array(SIZE).fill(1));
    const stack = [[1, 1]]; map[1][1] = 0;
    while (stack.length) {
      const [x, y] = stack.at(-1);
      const next = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => map[y + dy]?.[x + dx] === 1);
      if (!next.length) { stack.pop(); continue; }
      const [dx, dy] = next[Math.floor(Math.random() * next.length)];
      map[y + dy / 2][x + dx / 2] = map[y + dy][x + dx] = 0;
      stack.push([x + dx, y + dy]);
    }
    const goal = SIZE - 2, from = new Map([['1,1', null]]), queue = [[1, 1]];
    for (const [x, y] of queue) for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (!map[y + dy][x + dx] && !from.has(k)) { from.set(k, [x, y]); queue.push([x + dx, y + dy]); }
    }
    path = [];
    for (let c = [goal, goal]; c; c = from.get(c + '')) path.unshift([c[0] + .5, c[1] + .5]);
    const [px, py] = path.at(-2), dx = goal + .5 - px, dy = goal + .5 - py;
    exit = [goal + dx, goal + dy];
    map[exit[1]][exit[0]] = 2;
    path.push([goal + .5 + dx, goal + .5 + dy]);
    s = .5; pos = place(s); angle = aim(s); seen = new Set();
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2); W = box.width; H = box.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const size = W < 700 ? 11 : 15;
    cw = size * .62; ch = size * 1.12; cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
    atlas = document.createElement('canvas');
    atlas.width = Math.ceil(cw * dpr) * RAMP.length; atlas.height = Math.ceil(ch * dpr) * COLORS.length;
    const a = atlas.getContext('2d');
    a.font = `600 ${size * dpr}px ${FONT}`; a.textAlign = 'center'; a.textBaseline = 'middle';
    COLORS.forEach((color, j) => { a.fillStyle = color; [...RAMP].forEach((g, i) => a.fillText(g, (i + .5) * Math.ceil(cw * dpr), (j + .52) * Math.ceil(ch * dpr))); });
  }

  function glyph(level, color, c, r) {
    const i = Math.max(0, Math.min(RAMP.length - 1, Math.round(level * (RAMP.length - 1))));
    if (!i) return;
    const w = Math.ceil(cw * dpr), h = Math.ceil(ch * dpr);
    ctx.drawImage(atlas, i * w, color * h, w, h, c * cw * dpr, r * ch * dpr, w, h);
  }

  function ray(dx, dy) {
    let x = Math.floor(pos[0]), y = Math.floor(pos[1]), side = 0;
    const ax = Math.abs(1 / dx), ay = Math.abs(1 / dy), sx = Math.sign(dx), sy = Math.sign(dy);
    let tx = (dx < 0 ? pos[0] - x : x + 1 - pos[0]) * ax, ty = (dy < 0 ? pos[1] - y : y + 1 - pos[1]) * ay;
    for (let i = 0; i < 60; i++) {
      if (tx < ty) { x += sx; tx += ax; side = 0; } else { y += sy; ty += ay; side = 1; }
      const hit = map[y]?.[x] ?? 1;
      if (hit) {
        const t = Math.max(.05, side ? ty - ay : tx - ax), u = side ? pos[0] + dx * t : pos[1] + dy * t;
        return { t, side, hit, u: u - Math.floor(u), id: x * 31 + y * 17 + side * 7 };
      }
    }
    return { t: 60, side, hit: 1, u: 0, id: 0 };
  }

  function draw() {
    ctx.fillStyle = '#0a0b0a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const wide = innerWidth > 860, cx = W * (wide ? .7 : .5), cy = H * .5, f = wide ? Math.min(W * .32, H * .62) : W * .5;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    for (let c = 0; c < cols; c++) {
      const k = ((c + .5) * cw - cx) / f, h = ray(cos - sin * k || 1e-6, sin + cos * k || 1e-6);
      const half = f * .5 / h.t, light = (h.side ? .62 : 1) * Math.min(1, 1.25 / (1 + h.t * h.t * .11));
      for (let r = 0; r < rows; r++) {
        const y = (r + .5) * ch - cy;
        if (Math.abs(y) <= half) {
          const v = (y / half + 1) / 2;
          if (h.hit === 2) { glyph(h.u > .12 && h.u < .88 && v > .1 ? .95 : .45, HOT, c, r); continue; }
          const line = Math.floor(v * 5), bu = h.u * 2 + (line % 2) * .5, brick = Math.floor(bu);
          const fine = h.t < 5, joint = fine && (v * 5 % 1 < Math.max(.1, ch * 5 / half / 2) || bu % 1 < Math.max(.05, cw * 2 * h.t / f));
          if (joint) { glyph(.12, 0, c, r); continue; }
          const n = Math.abs(Math.sin((h.id + line * 13 + brick * 5) * 12.9898) * 43758.5453) % 1;
          const l = light * (.7 + n * .42);
          glyph(.12 + l * .88, n > .95 && fine ? HOT : Math.min(4, Math.floor(l * 5.6)), c, r);
        } else if (y > 0) {
          const d = f * .5 / y, fx = pos[0] + (cos - sin * k) * d, fy = pos[1] + (sin + cos * k) * d;
          if ((Math.floor(fx * 2) + Math.floor(fy * 2)) % 2 === 0) glyph(.4 / (1 + d * .3), d < 1.6 ? 1 : 0, c, r);
        }
      }
    }
    if (wide) radar();
  }

  function radar() {
    const u = 7 * dpr, ox = canvas.width - SIZE * u - Math.max(18, innerWidth * .05, (innerWidth - 1240) / 2) * dpr, oy = 88 * dpr;
    ctx.fillStyle = 'rgb(10 11 10 / .86)'; ctx.fillRect(ox - u, oy - u, (SIZE + 2) * u, (SIZE + 2) * u);
    for (const k of seen) { const [x, y] = k.split(',').map(Number); ctx.fillStyle = COLORS[1]; ctx.fillRect(ox + x * u, oy + y * u, u, u); }
    ctx.fillStyle = COLORS[HOT]; ctx.fillRect(ox + exit[0] * u, oy + exit[1] * u, u, u);
    ctx.fillStyle = COLORS[4]; ctx.fillRect(ox + (pos[0] - .5) * u, oy + (pos[1] - .5) * u, u, u);
  }

  function move(dt) {
    if (driving) {
      const turn = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), go = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
      angle += turn * 2.4 * dt;
      const vx = Math.cos(angle) * go * 2.4 * dt, vy = Math.sin(angle) * go * 2.4 * dt, pad = .22;
      const nx = pos[0] + vx + Math.sign(vx) * pad, ny = pos[1] + vy + Math.sign(vy) * pad;
      if (wall(nx, pos[1]) === 2 || wall(pos[0], ny) === 2) { build(); say.textContent = 'Sortie trouvée ! Nouveau labyrinthe.'; return; }
      if (!wall(nx, pos[1])) pos[0] += vx;
      if (!wall(pos[0], ny)) pos[1] += vy;
    } else {
      s += dt * 1.05;
      if (s > path.length - 1.75) { build(); return; }
      pos = place(s);
      const d = Math.atan2(Math.sin(aim(s) - angle), Math.cos(aim(s) - angle));
      angle += d * Math.min(1, dt * 4);
    }
    const [x, y] = pos.map(Math.floor);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!map[y + j]?.[x + i]) seen.add(`${x + i},${y + j}`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || now - last < 32) return;
    const dt = Math.min(.08, (now - last) / 1000); last = now;
    if (paused && !driving) return;
    move(dt); draw();
  }

  function label() {
    pauseBtn.textContent = paused ? 'Relancer' : 'Pause'; pauseBtn.hidden = driving;
    driveBtn.textContent = driving ? 'Rendre la main' : 'Prendre les commandes';
  }
  function setDriving(on) {
    if (driving === on) return;
    driving = on; keys.clear();
    if (!on) { build(); draw(); }
    say.textContent = on ? '↑ ↓ ← → pour trouver la sortie, Échap pour arrêter' : '';
    label();
  }
  pauseBtn.addEventListener('click', () => { paused = !paused; label(); });
  driveBtn.addEventListener('click', () => setDriving(!driving));
  addEventListener('keydown', e => {
    if (!driving) return;
    if (e.key === 'Escape') setDriving(false);
    else if (e.key.startsWith('Arrow')) { keys.add(e.key); e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(e.key));
  addEventListener('blur', () => keys.clear());
  const watch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) setDriving(false); });
  watch.observe(canvas);
  let size = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== size || innerWidth > 860) { size = innerWidth; resize(); draw(); } });

  build(); resize(); label(); move(0); draw();
  document.fonts?.load(`600 15px "JetBrains Mono"`).then(() => { resize(); draw(); });
  requestAnimationFrame(frame);
}
