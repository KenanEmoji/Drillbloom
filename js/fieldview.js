// Meydanın görüntüsü: insan və lyuk, bomba, şlanq, soxulcan, maşınlar, qəsəbə, prestij bürcü.
// Renderer-in davamıdır. Ölçü vahidi xanadır, şəkillərdə 1 piksel = yarım xana.
(function (DQ) {
  'use strict';
  const { M, W, SURF, ORES, ITEMS, Art, hash2 } = DQ, P = DQ.Renderer.prototype, TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), k01 = (t, x, y) => clamp((t - x) / (y - x)), lerp = (p, q, k) => p + (q - p) * k;
  const out = k => 1 - (1 - k) ** 3, io = k => k * k * (3 - 2 * k), back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
  DQ.ease = { clamp, k01, lerp, out, io, back };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  DQ.calm = () => still.matches; // istifadəçi az hərəkət istəyir

  // Obsidianın çat naxışı: ən yaxın iki nöqtənin sərhədi, 64×64 təkrarlanır
  const CRACK = DQ.CRACK = new Uint8Array(4096);
  {
    const near = (x, y) => {
      let best = 1e9, id = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = (x >> 3) + i, cy = (y >> 3) + j, wx = cx & 7, wy = cy & 7;
        const d = (cx * 8 + hash2(wx, wy, 71) * 8 - x) ** 2 + (cy * 8 + hash2(wx, wy, 72) * 8 - y) ** 2;
        if (d < best) { best = d; id = wy * 8 + wx; }
      }
      return id;
    };
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const n = near(x, y); CRACK[y * 64 + x] = near(x + 1, y) !== n || near(x, y + 1) !== n ? 1 : 0; }
  }

  // --- çəkiliş köməkçiləri ---
  P.rect = function (x, y, w, h, c) {
    const [X, Y] = this.toScreen(x, y), z = this.cell;
    this.ctx.fillStyle = c; this.ctx.fillRect(Math.round(X), Math.round(Y), Math.max(1, Math.round(w * z)), Math.max(1, Math.round(h * z)));
  };
  P.line = function (c, w, pts) {
    const g = this.ctx;
    g.strokeStyle = c; g.lineWidth = w * this.cell; g.lineJoin = g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i < pts.length; i += 2) { const [x, y] = this.toScreen(pts[i], pts[i + 1]); g[i ? 'lineTo' : 'moveTo'](x, y); }
    g.stroke();
  };
  P.halo = function (x, y, r, c, k = 1) {
    const g = this.ctx, [X, Y] = this.toScreen(x, y), z = r * this.cell, q = g.createRadialGradient(X, Y, 0, X, Y, z);
    q.addColorStop(0, `rgba(${c},${k.toFixed(3)})`); q.addColorStop(1, `rgba(${c},0)`);
    g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(X - z, Y - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over';
  };
  // k: böyütmə, r: dönmə, f: güzgü, a: şəffaflıq, ax/ay: dayaq nöqtəsi, sy: hündürlük
  P.put = function (img, x, y, o = {}) {
    const g = this.ctx, [X, Y] = this.toScreen(x, y), z = this.cell / 2 * (o.k === undefined ? 1 : o.k);
    g.save(); g.translate(Math.round(X), Math.round(Y));
    if (o.r) g.rotate(o.r);
    g.scale(o.f ? -z : z, z * (o.sy || 1));
    if (o.a !== undefined) g.globalAlpha = clamp(o.a);
    g.drawImage(img, -img.width * (o.ax === undefined ? 0.5 : o.ax), -img.height * (o.ay === undefined ? 0.5 : o.ay));
    g.restore();
  };
  P.label = function (s, x, y, size, c) {
    const g = this.ctx, [X, Y] = this.toScreen(x, y), z = Math.max(size * this.cell, 13 * this.dpr);
    g.font = `800 ${z}px ${DQ.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const w = g.measureText(s).width / 2 + z * 0.4, x0 = Math.max(w, Math.min(this.canvas.width - w, X)); // yazı ekrandan çıxmasın
    g.lineWidth = z * 0.24; g.strokeStyle = 'rgba(20,12,10,.9)'; g.strokeText(s, x0, Y); g.fillStyle = c; g.fillText(s, x0, Y);
    g.textBaseline = 'alphabetic';
  };

  // --- insan, lyuk, pilləkən ---
  const TOP = { store: [73, 19], quota: [90, 15], shop: [121, 21], furnace: [137, 23] }; // nişanın yeri: x, hündürlük
  P.drawMan = function (game, dt) {
    const m = game.man, s = game.s, g = this.ctx, R = game.st.radius + 1.4;
    if (!game.docked || !m) { this.bub = null; return; }
    // başqa yerdən qazılmış dəliklərin üstünə taxta düşür
    const half = this.canvas.width / this.cell / 2 + 2, c = game.world.c;
    for (let x = Math.max(1, Math.floor(this.cam.x - half)); x <= Math.min(W - 2, this.cam.x + half); x++) {
      if (Math.abs(x + 0.5 - s.px) < R || DQ.SOLID[c[SURF * W + x]]) continue;
      this.rect(x, SURF, 1, 1.5, x % 5 ? '#8d5a34' : '#5a3820'); this.rect(x, SURF, 1, 0.5, x % 5 ? '#c08a56' : '#6f4422');
    }

    const t = m.t, close = m.phase === 'out' ? io(k01(t, 0.72, 1.1)) : m.phase === 'in' ? 1 - io(k01(t, 0, 0.25)) : 1;
    if (m.phase === 'out') { // pilləkən qalxıb-enir
      const k = Math.min(k01(t, 0, 0.18), 1 - k01(t, 0.7, 0.95)), x = s.px + R * 0.45;
      if (k > 0) { for (const d of [0, 2.6]) this.rect(x + d, SURF - 1, 0.7, 7 * k, '#b07a48'); for (let i = 0; i < 4 * k; i++) this.rect(x, SURF + i * 1.6, 3.2, 0.6, '#dcae78'); }
    }
    if (close > 0) {
      const [x, y] = this.toScreen(s.px - R, SURF - 0.6);
      g.save(); g.beginPath(); g.rect(x, y, R * 2 * this.cell, 4 * this.cell); g.clip();
      for (const d of [-1, 1]) {
        const X = (d < 0 ? s.px - R : s.px) + d * R * (1 - close);
        this.rect(X, SURF - 0.5, R, 2.2, '#120b09'); this.rect(X, SURF - 0.2, R, 1.6, '#7d7684'); this.rect(X, SURF - 0.2, R, 0.5, '#d2ccd2');
        for (let i = 0; i < R / 1.6 - 0.5; i++) this.rect(X + 0.4 + i * 1.6, SURF + 0.4, 0.8, 0.9, i % 2 ? '#2b2630' : '#f7b63c');
      }
      g.restore();
    }

    let y = SURF, a = 1, f = 4, low = SURF + 1;
    if (m.phase === 'out') { const k = k01(t, 0.12, 1.05); y = lerp(SURF + 8, SURF, out(k)) - Math.sin(k * Math.PI) * 6; a = k * 5; f = k < 1 ? 1 : 4; low = SURF + 1 + 7 * (1 - k); }
    else if (m.phase === 'in') { const k = k01(t, 0.12, 0.62); y = SURF + 9 * k * k - Math.sin(k * Math.PI) * 5; a = 1 - k01(t, 0.5, 0.64); f = 1; low = SURF + 9; }
    else if (Math.abs(m.vx) > 2) f = Math.floor(m.step / 3) % 4;
    if (a > 0) {
      const [, cy] = this.toScreen(0, low);
      g.save(); g.beginPath(); g.rect(0, 0, this.canvas.width, cy); g.clip();
      this.put(Art.man(f), m.x, y + 0.1, { ay: 0.96, f: m.dir < 0, a, sy: f === 4 ? 1 + Math.sin(this.time * 3) * 0.02 : 1 });
      g.restore();
      this.halo(m.x + m.dir * 2.4, y - 11.4, 5 + this.sky.dark * 8, '255,240,190', 0.35);
    }
    if (m.phase === 'walk' && !m.near) { // qazıcının yerini göstərən ox
      const b = Math.sin(this.time * 4) * 0.8, x = s.px, u = SURF - 7 + b;
      if (Math.abs(m.x - x) > 6) for (const [w, h, col] of [[1, 0, '#2a1a14'], [0, 0, '#ffd25a']]) { const [X, Y] = this.toScreen(x, u), z = this.cell; g.fillStyle = col; g.beginPath(); g.moveTo(X - (2.2 + w) * z, Y - w * z * 0.6); g.lineTo(X + (2.2 + w) * z, Y - w * z * 0.6); g.lineTo(X, Y + (2.6 + w) * z + h); g.fill(); }
    }

    // binanın nişanı
    const b = this.bub || (this.bub = { id: '', k: 0 }), want = m.phase === 'walk' ? m.near : '';
    b.k = clamp(b.k + (want && want === b.id ? dt : -dt) * 5);
    if (!b.k) b.id = want;
    if (b.id && b.k > 0) {
      const [x, up] = TOP[b.id], [X, Y] = this.toScreen(x, SURF - up), z = this.cell / 4 * (DQ.calm() ? 1 : back(b.k));
      const box = (x0, y0, w, h, col, q = 0) => { g.fillStyle = col; g.fillRect(x0 + q, y0, w - 2 * q, h); if (q) g.fillRect(x0, y0 + q, w, h - 2 * q); };
      g.save(); g.translate(X, Y); g.scale(z, z);
      box(-19, -40, 38, 34, '#120b09', 6); box(-17, -38, 34, 30, '#fff6df', 5); box(-4, -9, 8, 5, '#fff6df'); box(-2, -5, 4, 4, '#fff6df');
      const im = Art.icon(b.id); g.drawImage(im, -im.width, -23 - im.height, im.width * 2, im.height * 2);
      g.restore();
    }
  };

  // --- bomba ---
  P.drawBombs = function (game) {
    for (const b of game.bombs) {
      const i = b.size < 10 ? 0 : b.size < 13 ? 1 : 2, img = Art.bomb(i), top = [6.5, 8.5, 11][i], left = DQ.BOMB.fuse - b.age, k = left / DQ.BOMB.fuse;
      const hot = left < 2 && (DQ.calm() || Math.sin(this.time * (30 - left * 8)) > 0);
      this.put(img, b.x, b.y + 0.6 - top / 2, { r: b.vy ? b.r : 0, ay: 0.95 - top / img.height, k: hot ? 1.08 : 1 });
      if (hot) this.halo(b.x, b.y - top / 2, top * 1.2, '255,60,40', 0.9);
      const n = Math.ceil(2 + k * 9), y0 = b.y - top + 0.6; // fitil yandıqca qısalır
      let x = b.x, y = y0;
      for (let q = 0; q < n; q++) { x = b.x + q * 0.42; y = y0 - Math.sin(q / 11 * 2.6) * 2.6; this.rect(x, y, 0.75, 0.75, q % 2 ? '#d8c49a' : '#9c8560'); }
      this.halo(x, y, 4 + Math.random() * 2, '255,190,80', 0.8); this.rect(x - 0.5, y - 0.5, 1.5, 1.5, '#fff6d0');
      if (Math.random() < 0.4) this.burst(x, y, 1, Math.random() < 0.5 ? '#ffd25a' : '#ff8a3a', 13, 0.6, 0.3, 24);
      this.label(Math.ceil(left), b.x + 0.5, y0 - 5, 4.4, left < 2 ? '#ff6a4a' : '#ffe29a');
    }
  };

  // --- şlanq ---
  P.drawHose = function (game) {
    const h = game.hose, s = game.s;
    for (const d of game.drops) this.line(hash2(d.age * 50 | 0, 1, 1) > 0.65 ? '#bfe6ff' : '#4a8cf0', 0.8, [d.x - d.vx * 0.02, d.y - d.vy * 0.02, d.x, d.y]);
    if (!h) return;
    const c = Math.cos(game.face), q = Math.sin(game.face), R = game.st.radius, ex = s.px - c * R * 0.5, ey = s.py - q * R * 0.5, sag = clamp(Math.hypot(ex - h.x, ey - h.y) * 0.28, 2, 13), pts = [], hi = [];
    for (let i = 0; i <= 26; i++) {
      const k = i / 26, x = lerp(h.x, ex, k), y = lerp(h.y, ey, k) + Math.sin(k * Math.PI) * sag + Math.sin(k * 9 + this.time * 2) * 0.5;
      pts.push(x, y); hi.push(x, y - 0.6);
    }
    this.line('#120b09', 3.2, pts); this.line('#4f8a3a', 2.3, pts); this.line('#9ad06a', 0.6, hi);
    for (let i = 2; i < pts.length - 2; i += 4) this.rect(pts[i] - 0.4, pts[i + 1] - 1.1, 0.8, 2.2, '#2f5a24');
    for (let i = 0; i < 6; i++) { const p = Math.min(26, ((this.time * 1.6 + i / 6) % 1) * 26 | 0) * 2; this.rect(pts[p] - 1, pts[p + 1] - 1.4, 2, 2.8, '#7fc25a'); } // içində gedən su
    this.nozzle = [s.px + c * (R + 1), s.py + q * (R + 1), game.face];
  };

  // --- soxulcan ---
  P.drawMonster = function (game) {
    const m = game.s.monster, T = game.trail;
    if (!m || (m.layer !== undefined && m.layer !== game.s.layer)) return;
    const shake = m.stun ? 0.5 : 0, n = Math.min(21, Math.floor((T.length - 1) / 2.4));
    for (let i = n; i > 0; i--) { const p = T[Math.round(i * 2.4)]; this.put(Art.seg(Math.round(12 - i * 0.42)), p.x, p.y + Math.sin(this.time * 9 - i) * 0.4, { k: 0.66 }); }
    this.put(Art.maw(!m.stun && Math.sin(this.time * 9) > 0 ? 1 : 0), m.x + (Math.random() - 0.5) * shake, m.y + (Math.random() - 0.5) * shake, { r: m.a || 0, k: 0.68 });
    if (Math.random() < 0.3) this.burst(m.x, m.y, 1, Art.rgb(game.world.layer.dirt), 24, 1, 0.6, 60);
    this.shake = Math.max(this.shake, 0.35 * clamp(1 - Math.hypot(m.x - game.s.px, m.y - game.s.py) / 45));
  };

  // --- lent və buruq ---
  P.drawMachines = function (game) {
    const t = this.time;
    for (const m of game.s.machines) {
      if (m.layer !== game.s.layer) continue;
      if (m.type === 'conveyor') {
        const w = m.x1 - m.x0, y = m.by, d = m.dir, end = d < 0 ? m.x0 : m.x1, bx = end + d * 3.5;
        for (let x = m.x0 + 3; x < m.x1; x += 9) { this.rect(x, y + 3, 1.2, m.y + 1 - y - 3, '#4d4852'); this.rect(x, y + 3, 0.4, m.y + 1 - y - 3, '#8d8690'); }
        this.rect(m.x0 - 0.5, y - 0.5, w + 1, 4.4, '#120b09'); this.rect(m.x0, y, w, 3.4, '#3a3440'); this.rect(m.x0, y, w, 0.7, '#6d6478');
        for (let x = (t * 11 * d % 6 + 6) % 6; x < w - 1; x += 6) for (const [ox, oy] of [[0, 1], [0.6 * d, 1.55], [0, 2.1]]) this.rect(m.x0 + x + ox, y + oy, 1, 0.6, '#f7b63c');
        for (let x = 2; x < w; x += 7.7) this.put(Art.wheel(3, ((Math.floor(t * 20) * d) % 12 + 12) % 12), m.x0 + x, y + 3.6, { k: 0.85 });
        if (m.last) for (const [x, u] of Art.heap(Math.min(14, m.got || 0), 5.4)) this.put(Art.lump(m.last), bx + x, m.y - 3 + u, { k: 0.6 });
        this.put(Art.bin(), bx, m.y + 1.3, { ay: 1, k: 0.6 });
        continue;
      }
      // buruq: uzun burğu enir, filiz borudan yuxarı çıxıb yeşiyə düşür
      const x = m.x + 0.5, y = m.y + 1, go = !m.done, bob = go ? Math.sin(t * 5) * 0.9 : 0, tip = y + (m.depth || 0) + 1.5 + bob, top = y - 14 + bob * 0.5, f = go ? Math.floor(t * 14) % 3 : 0;
      this.put(Art.rig(), x, y + 0.3, { ay: 1, k: 0.5 });
      this.rect(x - 0.6, top, 1.2, tip - top, '#120b09'); this.rect(x - 0.3, top, 0.6, tip - top, '#d2ccd2');
      for (let q = top + (go ? t * 14 % 2.4 : 0); q < tip - 1; q += 2.4) this.rect(x - 0.3, q, 0.6, 0.6, '#7d7684');
      this.put(Art.bit(f), x, tip, { k: 0.55 });
      this.put(Art.wheel(5, go ? Math.floor(t * 18) % 12 : 0, '#f7b63c'), x, y - 16.6, { k: 0.5 });
      this.rect(x + 5, y - 3.6, 5.4, 3.6, '#120b09'); this.rect(x + 5.3, y - 3.3, 4.8, 3, '#3d5a60'); this.rect(x + 5.3, y - 3.3, 4.8, 0.5, '#7fa4aa'); this.rect(x + 8.6, y - 5.6, 0.9, 2.3, '#4d4852');
      this.rect(x + 6, y - 2.2, 0.9, 0.9, !go ? '#ff5a3a' : t % 1 < 0.5 ? '#a6f07a' : '#4c6a2c');
      if (go && Math.random() < 0.12) this.fx.push({ x: x + 9, y: y - 6, vx: 1, vy: -4, life: 1.1, max: 1.1, size: 1.1, col: 'rgba(150,140,150,.7)', g: -2, grow: 1 });
      if (m.last) {
        if (go) for (let i = 0; i < 3; i++) { const k = (t * 0.8 + i / 3) % 1; this.put(Art.lump(m.last), lerp(x - 0.5, x - 6.5, k), lerp(y - 1, y - 3, k) - Math.sin(k * Math.PI) * 3.4, { k: 0.5 }); }
        for (const [q, u] of Art.heap(Math.min(12, m.got || 0), 3.6)) this.put(Art.lump(m.last), x - 6.8 + q, y - 3 + u, { k: 0.45 });
      }
      this.put(Art.bin(), x - 6.8, y + 0.2, { ay: 1, k: 0.4 });
    }
  };

  // --- qəsəbə: bazanın arxasındakı təpədə 5 ev ---
  const HOMES = [[56, 13], [98, 14], [110, 12], [144, 15], [72, 20]], SKY = 62; // x; təpənin üstündən şəklin hündürlüyü
  const hill = x => { x -= 50; return Math.max(3, Math.round(8 + 6 * Math.sin(x / 15 + 1) + 4 * Math.sin(x / 7) + 5 * Math.exp(-((x - 24) ** 2) / 160))); };
  const GAIN = { power: '+10%', cargo: '+10', armor: '+15', fuel: '+8', magnet: '+0.7' }; // sakinin verdiyi bacarıq (game.js recalc)
  DQ.BUILD = 2.6; // bir evin tikilmə vaxtı, saniyə
  P.drawTown = function (game, X, Y, dark, dt) {
    const L = game.world.layer, key = L.open ? 'open' : L.dirt.join();
    if (!this.town) { this.town = document.createElement('canvas'); this.town.width = W; this.town.height = SKY; this.hills = document.createElement('canvas'); this.hills.width = W; this.hills.height = SKY; }
    if (this.hillKey !== key) { // təpə qatın öz rəngindədir
      this.hillKey = key;
      const g = this.hills.getContext('2d'), c = L.open ? ['#5f8a4a', '#8fbc62', '#79a856', '#567f43'] : [0.62, 0.95, 0.8, 0.55].map(k => Art.rgb(L.dirt, k));
      g.clearRect(0, 0, W, SKY);
      for (let x = 0; x < W; x++) {
        const h = hill(x);
        g.fillStyle = c[x % 5 ? 0 : 3]; g.fillRect(x, SKY - h, 1, h); g.fillStyle = c[1]; g.fillRect(x, SKY - h, 1, 1);
        if (hash2(x, 1, 8) > 0.72) { g.fillStyle = c[2]; g.fillRect(x, SKY - h + 3 + hash2(x, 2, 8) * 5 | 0, 1, 1); }
      }
    }
    const g = this.town.getContext('2d'), wins = [], n = Math.min(5, game.s.town.houses);
    g.clearRect(0, 0, W, SKY); g.drawImage(this.hills, 0, 0);
    if (this.built === undefined || this.built > n) this.built = n; // yaddaşdan gələn evlər hazırdır
    if (this.built < n) { this.built = Math.min(n, this.built + dt / DQ.BUILD); if (Math.floor(this.built) === n) this.built = n; }
    for (let i = 0; i < n; i++) {
      const p = clamp(this.built - i), x = HOMES[i][0], [w, h] = Art.HOUSE[i], up = hill(x) - 1, y = SKY - up - 30, cut = Math.round(32 * (1 - p));
      if (!p) continue;
      g.fillStyle = '#9a7a4a'; g.fillRect(x - 5, SKY - up, 11, 2);
      g.drawImage(Art.house(i), 0, cut, 24, 32 - cut, x - 12, y + cut, 24, 32 - cut);
      const X0 = x - w / 2, Y0 = SKY - up - h;
      if (p < 1) { // iskele və toz
        g.fillStyle = '#c89a5a'; for (const q of [-9, 0, 9]) g.fillRect(x + q, y + 8, 1, 24);
        g.fillStyle = '#dcae78'; for (const q of [12, 20, 28]) g.fillRect(x - 9, y + q, 19, 1);
        if (Math.random() < 0.6) this.burst(x + (Math.random() - 0.5) * 14, SURF - SKY + y + cut, 1, Math.random() < 0.5 ? '#ffe28a' : '#d8c8a0', 12, 0.9, 0.4, 40);
        continue;
      }
      wins.push([X0 + w - 5, Y0 + 3]); if (h > 10) wins.push([X0 + 2, Y0 + 3]);
      if (dt && Math.random() < dt * 2.4) this.fx.push({ x: x + w / 2 - 3.5, y: SURF - SKY + Y0 - 10, vx: 1.5, vy: -5, life: 1.8, max: 1.8, size: 1.4, col: 'rgba(225,220,225,.5)', g: -1, grow: 1.4 });
    }
    if (dark > 0.02) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(8,12,38,${Math.min(0.9, dark * 1.05).toFixed(3)})`; g.fillRect(0, 0, W, SKY); g.globalCompositeOperation = 'source-over'; }
    if (dark > 0.22 || !L.open) for (const [x, y] of wins) { g.fillStyle = 'rgba(255,176,90,.16)'; g.fillRect(x - 2, y - 2, 7, 7); g.fillStyle = '#ffd98a'; g.fillRect(x, y, 3, 3); }
    this.lctx.drawImage(this.town, -X, SURF - SKY - Y);
  };

  // --- prestij: hər dəfə göydə bir ulduz yanır, yeddisi çiçək bürcüdür ---
  const STARS = [[125, SURF - 35], ...Array.from({ length: 6 }, (_, i) => { const q = i / 6 * TAU - Math.PI / 2; return [125 + Math.cos(q) * 10, SURF - 35 + Math.sin(q) * 8.6]; })];
  P.drawStars = function (game, dt) {
    const n = game.s.prestige || 0, g = this.ctx, star = this.star;
    if (!n) return;
    if (star) { star.t += dt; if (star.t > 5) this.star = null; }
    const day = game.world.layer.open ? clamp(0.5 + this.sky.stars * 0.6) : 1, lit = Math.min(7, n), t = star ? star.t : 9, now = star && star.n <= 7 ? star.n - 1 : -1, grow = k01(t, 2, 2.6);
    const on = i => i < lit && (i !== now || t > 2);
    for (let i = 1; i < 7; i++) {
      this.line(`rgba(200,220,255,${0.2 * day})`, 0.4, [...STARS[0], ...STARS[i]]);
      const k = on(i) && on(0) ? (i === now ? grow : 1) : 0;
      if (k) this.line(`rgba(255,226,154,${0.8 * day})`, 0.4, [...STARS[0], lerp(STARS[0][0], STARS[i][0], k), lerp(STARS[0][1], STARS[i][1], k)]);
    }
    STARS.forEach(([x, y], i) => {
      const z = on(i) ? 0.75 + (DQ.calm() ? 0 : Math.sin(this.time * 4 + i) * 0.16) : 0.4;
      g.globalAlpha = day;
      if (on(i)) { this.halo(x, y, 4, '255,230,150', 0.7 * day); g.globalAlpha = day; this.rect(x - z * 2, y - 0.3, z * 4, 0.6, '#fff6d0'); this.rect(x - 0.3, y - z * 2, 0.6, z * 4, '#fff6d0'); }
      this.rect(x - z, y - z, z * 2, z * 2, on(i) ? '#ffe29a' : 'rgba(200,220,255,.55)');
      g.globalAlpha = 1;
    });
    if (!star) return;
    const to = STARS[Math.min(6, Math.max(0, now))], k = k01(t, 0.4, 2);
    if (k > 0 && k < 1) for (let i = 0; i < 7; i++) { const q = io(clamp(k - i * 0.02)); this.rect(lerp(star.x, to[0], q) - 0.6, lerp(SURF - 6, to[1], q), 1.3 - i * 0.12, 1.3 - i * 0.12, `rgba(255,230,150,${1 - i * 0.13})`); }
    if (t > 2 && t < 3.4) this.halo(to[0], to[1], 16, '255,230,150', 1 - k01(t, 2, 3.4));
    if (t > 2.1) { const a = 1 - k01(t, 4.4, 5); g.globalAlpha = a; this.label(DQ.t('prestigeN', star.n), 125, SURF - 51, 4.6, '#ffe29a'); this.label(DQ.t('prestigePower', Math.round((1.1 ** star.n - 1) * 100)), 125, SURF - 47, 2.6, '#f4e3c1'); g.globalAlpha = 1; }
  };

  // Lava yaxındadır: qazıcının üstündə hava titrəyir
  P.drawHeat = function (game) {
    const k = game.lavaNear, s = game.s, t = this.time, R = game.st.radius;
    if (k < 0.1) return;
    this.halo(s.px, s.py, R * 2.6, '255,80,20', 0.5 * k);
    if (!DQ.calm()) for (let i = 0; i < 6; i++) { const y = s.py - R - 2 - ((t * 9 + i * 3.4) % 8) * 0.7, x = s.px - 5 + i * 2.2; this.line(`rgba(255,170,90,${(0.7 * k).toFixed(2)})`, 0.6, [x, y, x + 0.8 + Math.sin(t * 8 + i), y - 1.6, x, y - 3.2]); }
  };

  P.drawRings = function (dt) {
    const g = this.ctx;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i], k = (r.t += dt) / r.d;
      if (k >= 1) { this.rings.splice(i, 1); continue; }
      const [x, y] = this.toScreen(r.x, r.y);
      if (r.fire) this.halo(r.x, r.y, r.r * 1.3, '255,170,80', (1 - k) ** 2);
      g.globalAlpha = 1 - k; g.strokeStyle = r.c; g.lineWidth = this.cell * (0.5 + 2.5 * (1 - k)); g.beginPath(); g.arc(x, y, r.r * this.cell * out(k), 0, TAU); g.stroke(); g.globalAlpha = 1;
    }
  };

  P.fieldEvent = function (e, game) {
    const s = game.s, up = v => { this.shake = Math.max(this.shake, v); };
    if (e.type === 'thud') this.burst(e.a, e.b, 4, '#c9a27a', 10, 0.8, 0.3, 30);
    else if (e.type === 'step') this.burst(game.man ? game.man.x : s.px, SURF, 1, 'rgba(216,200,160,.7)', 5, 0.7, 0.35, 8);
    else if (e.type === 'blast') {
      const r = e.c;
      this.burst(e.a, e.b, 12 + r * 3, '#ff5a2a', r * 5, 1.7, 0.7, 20); this.burst(e.a, e.b, 10 + r * 2, '#ffd98a', r * 4, 1.6, 0.55, 0);
      this.burst(e.a, e.b, 12, '#ffffff', r * 2.4, 2.4, 0.35, 0); this.burst(e.a, e.b - 2, r * 2, '#4a4650', r * 1.6, 2.6, 1.5, -9);
      this.rings.push({ x: e.a, y: e.b, r: r * 2.1, t: 0, d: 0.6, c: '#ffffff', fire: true });
      up(1.4 + r / 6);
    } else if (e.type === 'monsterwake') { up(2); const m = s.monster; if (m) for (const d of [0.5, 0.9]) this.rings.push({ x: m.x, y: m.y, r: 26, t: 0, d, c: '#ff6a4a' }); }
    else if (e.type === 'monsterhit') { up(3); this.burst(s.px, s.py, 26, '#ff6a4a', 44, 1.1, 0.6, 40); }
    else if (e.type === 'monsterlava') { up(3); this.burst(e.a, e.b, 40, '#c9755a', 44, 1.6, 1, 40); this.burst(e.a, e.b, 30, '#ffb34e', 34, 1.2, 0.8, -10); this.rings.push({ x: e.a, y: e.b, r: 18, t: 0, d: 0.6, c: '#ffb34e' }); }
    else if (e.type === 'steam') for (let k = 0; k < 6 && game.world.get(e.a, e.b + k) === M.OBSIDIAN; k++) this.hot.set((e.b + k) * W + e.a, this.time);
    else if (e.type === 'multiplier') { this.burst(s.px, s.py, 20, '#ffd25a', 40, 0.9, 0.7, 0); this.text(s.px, s.py - 9, '×' + e.a, '#ffd25a', true); }
    else if (e.type === 'prestige') this.star = { n: e.a, t: 0, x: DQ.HOME_X };
    else if (e.type === 'resident') { const [x] = HOMES[e.a - 1]; this.look = { x, t: DQ.BUILD + 1 }; this.text(x, SURF - hill(x) - 22, DQ.t('skill_' + e.b) + ' ' + GAIN[e.b], '#ffe29a', true); }
  };

  // Obsidianın istiliyi: 1 təzə, 0.16 soyuq
  P.obsidianHeat = function (i) {
    const t = this.hot.get(i);
    if (t === undefined) return 0.16;
    const h = 1.25 - (this.time - t) / 4;
    if (h <= 0.16) { this.hot.delete(i); return 0.16; }
    return Math.min(1, h);
  };
})(globalThis.DQ = globalThis.DQ || {});
