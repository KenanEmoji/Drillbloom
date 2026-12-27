// Meydanın görüntüsü: insan və lyuk, bomba, şlanq, soxulcan, qəsəbə, prestij bürcü.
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
  const TOP = { store: [73, 19], quota: [90, 15], shop: [121, 22], furnace: [137, 23] }; // nişanın yeri: x, hündürlük
  const LOW = 17; // liftin qalxdığı hündürlük: insan qazıcının içindən çıxır
  // Lyuk qazıcıdan əvvəl çəkilir: lift və üstündəki insan gövdənin içindən qalxır
  P.drawHatch = function (game) {
    const m = game.man, s = game.s, g = this.ctx, R = game.st.radius + 1.4;
    if (!game.docked || !m) return;
    // başqa yerdən qazılmış dəliklərin üstünə taxta düşür
    const half = this.canvas.width / this.cell / 2 + 2, c = game.world.c;
    for (let x = Math.max(1, Math.floor(this.cam.x - half)); x <= Math.min(W - 2, this.cam.x + half); x++) {
      if (Math.abs(x + 0.5 - s.px) < R || DQ.SOLID[c[SURF * W + x]]) continue;
      this.rect(x, SURF, 1, 1.5, x % 5 ? '#8d5a34' : '#5a3820'); this.rect(x, SURF, 1, 0.5, x % 5 ? '#c08a56' : '#6f4422');
    }

    const k = game.lift, x = s.px, y = SURF + LOW * (1 - k), move = m.phase !== 'walk', top = game.pose.y - game.st.radius * 0.5;
    if (move) this.halo(x, SURF + 3, 13, '255,205,120', 0.42 * Math.sin(k * Math.PI)); // lyukdan çıxan işıq
    g.save(); g.beginPath(); g.rect(0, 0, this.canvas.width, this.toScreen(0, top)[1]); g.clip();
    if (move) { // teleskopik dirək
      this.rect(x - 1.1, y, 2.2, top - y + 1, '#120b09'); this.rect(x - 0.8, y, 1.6, top - y + 1, '#8d8690'); this.rect(x - 0.8, y, 0.5, top - y + 1, '#d2ccd2');
      this.rect(x - 1.7, y + (top - y) * 0.5, 3.4, top - y + 1, '#120b09'); this.rect(x - 1.4, y + (top - y) * 0.5, 2.8, top - y + 1, '#5f5866');
    }
    const w = lerp(Math.min(4.6, R - 1), R, io(k01(k, 0.68, 1))); // platformanın qanadları yuxarıda açılır
    this.rect(x - w, y - 0.1, w * 2, 2, '#120b09'); this.rect(x - w, y, w * 2, 1.5, '#7d7684'); this.rect(x - w, y, w * 2, 0.5, '#d2ccd2');
    for (let q = Math.ceil(-w / 1.6); q < w / 1.6 - 0.4; q++) this.rect(x + q * 1.6 + 0.3, y + 0.7, 0.8, 0.7, q & 1 ? '#2b2630' : '#f7b63c');
    if (move) this.drawMiner(m, y, k01(k, 0.03, 0.16), lerp(0.62, 1, out(k01(k, 0, 0.6))));
    g.restore();

    // lyukun kənarındakı iki fənər: hərəkətdə sarı, sonra yaşıl
    const q = m.phase === 'out' ? io(k01(m.t, 0, 0.35)) : m.phase === 'in' ? 1 - io(k01(m.t / DQ.MAN.in, 0.75, 1)) : 1;
    if (q > 0.02) for (const d of [-1, 1]) {
      const X = x + d * (R + 0.4) - 0.9, on = !move || DQ.calm() || Math.sin(this.time * 14) > 0;
      this.rect(X - 0.3, SURF - 2.3 * q, 2.4, 3, '#120b09'); this.rect(X, SURF - 2 * q, 1.8, 2.7, '#6d6676'); this.rect(X, SURF - 2 * q, 0.5, 2.7, '#a9a2b2');
      this.rect(X + 0.4, SURF - 1.7 * q, 1, 0.9, !on ? '#5a4420' : move ? '#ffcf5a' : '#a6f07a');
      if (on) this.halo(X + 0.9, SURF - 1.4 * q, 3.4, move ? '255,200,90' : '150,240,120', 0.35 * q);
    }
  };

  // Mədənçinin özü: y ayağının yeri, a şəffaflıq, z böyüklük
  P.drawMiner = function (m, y, a = 1, z = 1) {
    const px = this.cell / 2; z *= clamp(Math.round(px * 0.82) / px, 0.75, 0.95); // binalara uyğun boy, pikselləri tam düşür
    const g = this.ctx, A = Art.MAN, walk = m.phase === 'walk' && Math.abs(m.vx) > 2, calm = DQ.calm(), n = m.rest % 9, land = m.phase === 'walk' ? k01(m.t, 0, 0.3) : 1;
    const f = walk ? Math.floor(m.step / 10 * A.walk) % A.walk : n > 5 && n < 7 ? 2 + Math.round(3 * io(Math.min(k01(n, 5, 5.35), 1 - k01(n, 6.6, 7)))) : this.time % 3.4 < 0.12 ? 1 : 0;
    const sy = z * (1 - 0.07 * Math.sin(land * Math.PI)) * (walk || calm ? 1 : 1 + Math.sin(this.time * 2.6) * 0.014);
    if (m.phase === 'walk') { const [X, Y] = this.toScreen(m.x, SURF + 0.3); g.fillStyle = 'rgba(10,6,4,.32)'; g.beginPath(); g.ellipse(X, Y, 4.6 * this.cell, 0.7 * this.cell, 0, 0, TAU); g.fill(); }
    // şərfin ucu: hər düyün əvvəlkinin arxasınca gəlir
    const nx = m.x - m.dir * 1.6 * z, ny = y - 7.9 * z, S = this.scarf;
    if (!S || Math.hypot(S[0][0] - nx, S[0][1] - ny) > 12) this.scarf = Array.from({ length: 6 }, (_, i) => [nx - m.dir * i * 0.7, ny + i * 0.5]);
    else {
      S[0] = [nx, ny];
      for (let i = 1; i < S.length; i++) {
        const p = S[i], q = S[i - 1], wind = calm ? 0 : Math.sin(this.time * 6 - i * 0.9) * 0.05;
        p[0] -= m.dir * 0.05; p[1] += 0.16 + wind;
        const dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy) || 1;
        p[0] = q[0] + dx / d * 1.1 * z; p[1] = Math.min(y - 0.6, q[1] + dy / d * 1.1 * z);
      }
    }
    g.globalAlpha = a;
    const T = this.scarf;
    for (const [w, c] of [[2.1, '#120b09'], [1.4, '#dc4433']]) this.line(c, w * z, T.flat());
    this.line('#f27a5c', 0.4 * z, T.slice(0, 4).flatMap(p => [p[0], p[1] - 0.4 * z]));
    this.put(Art.man(walk ? 'walk' : 'idle', f), m.x, y + 0.1, { ax: 18 / A.w, ay: A.foot / A.h, f: m.dir < 0, a, k: z, sy: sy / z });
    g.globalAlpha = 1;
    this.halo(m.x + m.dir * (walk ? 4.2 : 3.7) * z, y - 13 * sy, (4.5 + this.sky.dark * 9) * z, '255,240,190', 0.4 * a);
  };

  P.drawMan = function (game, dt) {
    const m = game.man, s = game.s, g = this.ctx;
    if (!game.docked || !m) { this.bub = null; return; }
    if (m.phase === 'walk') this.drawMiner(m, SURF);
    this.arrow = clamp((this.arrow || 0) + (m.phase === 'walk' && !m.near && Math.abs(m.x - s.px) > 8 ? dt : -dt) * 4);
    if (this.arrow > 0) { // qazıcının yerini göstərən ox
      const u = SURF - 7 + Math.sin(this.time * 4) * 0.8;
      g.globalAlpha = this.arrow;
      for (const [w, h, col] of [[1, 0, '#2a1a14'], [0, 0, '#ffd25a']]) { const [X, Y] = this.toScreen(s.px, u), z = this.cell; g.fillStyle = col; g.beginPath(); g.moveTo(X - (2.2 + w) * z, Y - w * z * 0.6); g.lineTo(X + (2.2 + w) * z, Y - w * z * 0.6); g.lineTo(X, Y + (2.6 + w) * z + h); g.fill(); }
      g.globalAlpha = 1;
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

  // --- qəsəbə: bazanın arxasındakı təpədə 5 ev ---
  // Evlər: x və təpənin orada hündürlüyü. Uzaqdakılar (2, 3) əvvəl çəkilir
  const HOMES = [[103, 10], [151, 9], [76, 14], [124, 14], [47, 8]], ORDER = [2, 3, 0, 1, 4], SPAN = [54, 46, 44, 58, 60], SKY = 62;
  const RIDGE = [[0, 9], [20, 5], [38, 8], [57, 8], [66, 14], [86, 14], [93, 10], [113, 10], [115, 14], [134, 14], [141, 9], [162, 9], [178, 5], [200, 10], [226, 6], [262, 12], [300, 7]];
  const hill = x => { // evlərin altı düz, araları yumşaq yamac
    let i = 1;
    while (i < RIDGE.length - 1 && RIDGE[i][0] < x) i++;
    const [a, h0] = RIDGE[i - 1], [b, h1] = RIDGE[i];
    return Math.round(lerp(h0, h1, io(k01(x, a, b))) + (h0 === h1 ? 0 : Math.sin(x / 2.3) * 0.5));
  };
  const TREES = [[8, 1], [15, 0], [30, 1], [35, 0], [62, 0], [90, 1], [94, 0], [113, 0], [138, 1], [142, 0], [165, 1], [171, 0], [186, 1], [193, 0], [207, 1], [216, 0], [232, 0], [246, 1], [259, 0], [270, 1]], BUSHES = [25, 58, 88, 116, 134, 163, 181, 201, 224, 253];
  const WIDE = W + 90; // geniş ekranda dünyanın kənarından o yana da görünür
  const GAIN = { power: '+10%', cargo: '+10', armor: '+15', fuel: '+8', magnet: '+0.7' }; // sakinin verdiyi bacarıq (game.js recalc)
  DQ.BUILD = 2.6; // bir evin tikilmə vaxtı, saniyə
  const greens = L => L.open ? ['#93bd68', '#5f8f4a', '#406a38'] : [1.5, 1, 0.66].map(k => Art.rgb(L.dirt, k)); // təpə və ağaclar qatın öz rəngindədir
  // Təpə torpaqla eyni iri piksellədir, aşağı dəqiqlikli kətana çəkilir
  P.drawHills = function (game, X, Y, dark) {
    const L = game.world.layer, key = (L.open ? 'open' : L.dirt.join()) + dark.toFixed(2);
    if (this.hillKey !== key) {
      this.hillKey = key;
      const c = this.hills || (this.hills = document.createElement('canvas')), [hi, mid, lo] = greens(L);
      c.width = WIDE; c.height = SKY;
      const g = c.getContext('2d');
      for (let x = 0; x < WIDE; x++) {
        const h = hill(x);
        g.fillStyle = mid; g.fillRect(x, SKY - h, 1, h); g.fillStyle = hi; g.fillRect(x, SKY - h, 1, hash2(x, 3, 8) > 0.6 ? 2 : 1);
        g.fillStyle = lo;
        for (let y = 3; y < h; y++) if (hash2(x >> 1, y, 9) < (y - 2) / h * 0.75) g.fillRect(x, SKY - h + y, 1, 1);
        if (L.open && hash2(x, 5, 8) > 0.9) { g.fillStyle = ['#ffd25a', '#fff0d8', '#f7a6c0'][x % 3]; g.fillRect(x, SKY - h + 2 + (x % 2), 1, 1); }
      }
      if (dark > 0.02) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(8,12,38,${Math.min(0.9, dark * 1.05).toFixed(3)})`; g.fillRect(0, 0, WIDE, SKY); }
    }
    this.lctx.drawImage(this.hills, -X, SURF - SKY - Y);
  };

  // Ağaclar, evlər və sakinlər: bir piksel xananın üçdə biri qədərdir
  P.drawTown = function (game, dark, dt) {
    const L = game.world.layer, u = Math.max(1, Math.round(this.cell * 0.36)), K = this.cell / u, t = this.time, calm = DQ.calm();
    const c = this.town || (this.town = document.createElement('canvas')), cw = Math.ceil(WIDE * K), ch = Math.ceil(SKY * K);
    const show = () => this.ctx.drawImage(c, Math.round(this.bx), Math.round((SURF - SKY) * this.cell + this.by), cw * u, ch * u);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; this.townKey = ''; }
    // Kənd saniyədə 15 dəfə təzələnir, aradakı kadrlarda hazır şəkil göstərilir
    const key = L.key + game.s.town.houses;
    this.townT = (this.townT || 0) + dt;
    if (this.townKey === key && this.townT < 1 / 15) { show(); return; }
    this.townKey = key; dt = this.townT; this.townT = 0;
    let face = null; // saatın siferblatı gecə də işıqlıdır
    const g = c.getContext('2d'), lights = [], n = Math.min(5, game.s.town.houses), G = greens(L), Z = this.canvas.width / this.cell / 2 + 16;
    const seen = x => Math.abs(x - this.cam.x) < Z, put = (im, x, h, foot = im.height - 1) => { const X0 = Math.round(x * K - im.width / 2), Y0 = Math.round(ch - h * K - foot); g.drawImage(im, X0, Y0); return [X0, Y0]; };
    g.clearRect(0, 0, cw, ch); g.imageSmoothingEnabled = false;
    for (const [x, k] of TREES) if (seen(x)) put(Art.pine(G, k), x, hill(x) - 0.6);
    for (const x of BUSHES) if (seen(x)) put(Art.bush(G), x, hill(x) - 0.6);

    if (this.built === undefined || this.built > n) this.built = n; // yaddaşdan gələn evlər hazırdır
    if (this.built < n) { this.built = Math.min(n, this.built + dt / DQ.BUILD); if (Math.floor(this.built) === n) this.built = n; }
    if (n < 5 && this.built === n && seen(HOMES[n][0])) put(Art.plot(), HOMES[n][0], HOMES[n][1] - 0.3);
    for (const i of ORDER) {
      const p = clamp(this.built - i), [x, h] = HOMES[i];
      if (!p || i >= n || !seen(x)) continue;
      const im = Art.house(i), cut = Math.round(im.height * (1 - p)), X0 = Math.round(x * K - 32), Y0 = Math.round(ch - h * K - 86);
      g.drawImage(im, 0, cut, 64, 88 - cut, X0, Y0 + cut, 64, 88 - cut);
      if (p < 1) { // iskele və toz
        const w = SPAN[i], x0 = X0 + 32 - w / 2, top = Math.max(6, cut - 12);
        for (let q = 0; q <= w; q += w / 4) { g.fillStyle = '#7d5230'; g.fillRect(Math.round(x0 + q), Y0 + top, 2, 86 - top); g.fillStyle = '#c89a5a'; g.fillRect(Math.round(x0 + q), Y0 + top, 1, 86 - top); }
        for (let y = 74; y > top; y -= 13) { g.fillStyle = '#dcae78'; g.fillRect(x0 - 2, Y0 + y, w + 5, 1); g.fillStyle = '#8a5a34'; g.fillRect(x0 - 2, Y0 + y + 1, w + 5, 1); }
        if (Math.random() < 0.6) this.burst(x + (Math.random() - 0.5) * w / K, SURF - (ch - Y0 - cut) / K, 1, Math.random() < 0.5 ? '#ffe28a' : '#d8c8a0', 12, 0.8, 0.4, 40);
        continue;
      }
      for (const q of Art.LIT[i]) lights.push([X0 + q[0], Y0 + q[1], q[2], q[3]]);
      if (i === 3) face = [Art.clock(calm ? 10 : Math.floor(t * 0.8) % 48), X0 + 23.5 | 0, Y0 + 29.5 | 0];
      if (face && i === 3) g.drawImage(...face);
      if (i === 0 || i === 4) put(Art.fence(), x + (i ? 1 : -1) * 13.4, h - 0.2);
      const s = Art.SMOKE[i];
      if (s && dt && Math.random() < dt * 2.2) this.fx.push({ x: (X0 + s[0] + 1.5) / K, y: SURF - (ch - Y0 - s[1]) / K - 0.5, vx: 1.4, vy: -4, life: 2, max: 2, size: 1, col: 'rgba(232,228,232,.42)', g: -0.6, grow: 1.8 });
    }
    if (dark < 0.3) for (let i = 0; i < n; i++) { // sakinlər gündüz evlərinin qabağında gəzir
      if (this.built < i + 1 || !seen(HOMES[i][0])) continue;
      const q = calm ? 0.7 : (t * 0.045 + i * 0.37) % 1, k = clamp(Math.abs(q * 2 - 1) * 1.5 - 0.25), x = HOMES[i][0] - 7 + 14 * io(k), go = !calm && k > 0 && k < 1, back = q < 0.5, im = Art.folk(i, go ? Math.floor(t * 5) & 1 : 0), X0 = Math.round(x * K), Y0 = Math.round(ch - (HOMES[i][1] - 0.8) * K - 14);
      g.save(); g.translate(X0, Y0); if (back) g.scale(-1, 1); g.drawImage(im, -6, 0); g.restore();
    }

    if (dark > 0.02) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(8,12,38,${Math.min(0.9, dark * 1.05).toFixed(3)})`; g.fillRect(0, 0, cw, ch); g.globalCompositeOperation = 'source-over'; }
    if (face && dark > 0.2) g.drawImage(...face);
    if (dark > 0.2 || !L.open) for (const [x, y, w, h] of lights) {
      g.fillStyle = 'rgba(255,176,90,.12)'; g.fillRect(x - 4, y - 3, w + 8, h + 6); g.fillRect(x - 2, y - 5, w + 4, h + 10);
      const m = w >> 1; g.fillStyle = '#ffd98a';
      if (w < 5) g.fillRect(x, y, w, h); else { g.fillRect(x, y, m, h); g.fillRect(x + m + 1, y, w - m - 1, h); g.fillStyle = '#fff0c0'; g.fillRect(x, y, m, 1); g.fillRect(x + m + 1, y, w - m - 1, 1); }
    }
    show();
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
    else if (e.type === 'landed') { for (const d of [-1, 1]) this.burst(s.px + d * (game.st.radius + 1), SURF, 3, 'rgba(216,200,160,.7)', 7, 0.9, 0.5, 6); }
    else if (e.type === 'home') this.veil = 1;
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
    else if (e.type === 'resident') { const [x] = HOMES[e.a - 1]; this.look = { x, t: DQ.BUILD + 1 }; this.text(x, SURF - hill(x) - 34, DQ.t('skill_' + e.b) + ' ' + GAIN[e.b], '#ffe29a', true); }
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
