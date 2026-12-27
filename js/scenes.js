// Baza panellərinin səhnələri: anbar rəfləri, kərpic soba, şaxta xəritəsi.
// Vahid: 1 iri piksel = 2 ekran pikseli. Vəziyyət ui.js-dən gəlir, burada yalnız çəkiliş var.
(function (DQ) {
  'use strict';
  const { ORES, ITEMS } = DQ;
  let g; // hazırda çəkilən kətan

  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return n - Math.floor(n); };
  const rgb = (c, k = 1) => `rgb(${c.map(v => Math.min(255, v * k) | 0).join(',')})`;
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const B = (x, y, w, h, c) => { R(x + 1, y, w - 2, h, c); R(x, y + 1, w, h - 2, c); }; // küncləri kəsik
  const BOX = (x, y, w, h, [hi, c, lo]) => { B(x - 1, y - 1, w + 2, h + 2, '#120b09'); B(x, y, w, h, c); R(x + 1, y, w - 2, 1, hi); R(x + 1, y + h - 1, w - 2, 1, lo); };
  const ore = id => ORES[ITEMS[id].ore];

  // Dəyişməyən hissələr bir dəfə çəkilib saxlanılır
  const kept = new Map();
  function still(key, w, h, draw) {
    let c = kept.get(key);
    if (c) return c;
    if (kept.size > 90) kept.clear();
    c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h);
    const was = g; g = c.getContext('2d'); draw(); g = was;
    kept.set(key, c);
    return c;
  }

  function pile(id, x, y, w, h) {
    const o = ore(id);
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w * 2 - 1, k = Math.round(h * (1 - u * u) * (0.85 + hash(i >> 1, w) * 0.3));
      for (let j = 0; j < k; j++) {
        const q = hash((x + i) >> 1, (y - j) >> 1);
        R(x + i, y - 1 - j, 1, 1, j === k - 1 ? rgb(o.hi) : q > 0.8 ? rgb(o.hi, 0.95) : q > 0.35 ? rgb(o.color, 1.05) : rgb(o.color, 0.7));
      }
    }
  }
  function lump(id, x, y) { const o = ore(id); B(x - 2, y - 2, 5, 5, rgb(o.color, 0.6)); B(x - 2, y - 2, 4, 4, rgb(o.color)); R(x - 1, y - 2, 2, 1, rgb(o.hi)); }
  function ingot(id, x, y, hot = 0) { // hot: 1 qızmar, 0 soyumuş
    const o = ore(id), mix = (c, d) => c.map((v, i) => v * (1 - hot) + d[i] * hot), c = mix(o.color, [255, 140, 40]), h = mix(o.hi, [255, 236, 150]);
    R(x + 1, y, 8, 1, rgb(h)); R(x, y + 1, 10, 2, rgb(h, 0.95)); R(x, y + 3, 10, 3, rgb(c, 0.75)); R(x, y + 3, 10, 1, rgb(c));
  }
  function coin(x, y) { B(x - 2, y - 2, 5, 5, '#8a5a14'); B(x - 2, y - 2, 4, 5, '#f7b63c'); R(x - 1, y - 1, 1, 3, '#fff0b0'); }

  // --- anbar ---
  const ROW = 48; // bir rəfin hündürlüyü: qalaq, yeşik, taxta, yazı
  const CRATE = ['#c98d58', '#8d5a34', '#5a3820'];
  const wall = (w, h) => still(`wall${w}x${h}`, w, h, () => {
    for (let j = 0; j < h; j += 6) {
      R(0, j, w, 6, '#39241a'); R(0, j, w, 1, '#452c20'); R(0, j + 5, w, 1, '#26160f');
      for (let i = 0; i < w / 18; i++) R(hash(i, j) * w, j + 2, 6, 1, '#2f1c14');
    }
    for (let y = 33; y < h; y += ROW) {
      R(0, y + 4, w, 3, 'rgba(0,0,0,.35)');
      R(0, y, w, 4, '#a87146'); R(0, y, w, 1, '#d9a26c'); R(0, y + 3, w, 1, '#6a4226');
      for (const x of [Math.round(w * 0.06), Math.round(w * 0.94) - 4]) { R(x, y + 4, 4, 5, '#6a4226'); R(x, y + 4, 1, 5, '#8d5a34'); }
    }
  });
  const crate = (id, h) => still(`crate${id}:${h}`, 42, 34, () => {
    if (ITEMS[id].potion) for (let k = 0, n = Math.min(h, 3); k < n; k++) g.drawImage(DQ.Art.potion(ITEMS[id].potion), 14 + (k - (n - 1) / 2) * 12 - 1, k % 2 ? 1 : 3, 17, 21);
    else if (ITEMS[id].ingot) for (let k = 0; k < h; k++) { const f = k < 3 ? 0 : k < 5 ? 1 : 2; ingot(id, 5 + f * 5 + (k - [0, 3, 5][f]) * 11, 15 - f * 6); }
    else pile(id, 4, 22, 34, h);
    BOX(1, 20, 40, 13, CRATE);
    for (const y of [24, 28]) { R(1, y, 40, 1, '#6a4226'); R(1, y + 1, 40, 1, '#9c6840'); }
    for (const x of [3, 37]) { R(x, 20, 2, 13, '#6a4226'); R(x, 22, 1, 1, '#e0b080'); R(x, 30, 1, 1, '#e0b080'); }
  });
  // Qalaq say artdıqca hündürləşir: loqarifmlə, 1 ədəd də görünsün, 5000 də sığsın
  const heap = (id, n) => n <= 0 ? 0 : ITEMS[id].potion ? Math.min(4, n) : ITEMS[id].ingot ? Math.min(6, 1 + Math.floor(Math.log2(n))) : Math.min(21, Math.round(6 + Math.log2(n) * 1.55));

  function store(w, h, o) {
    g.drawImage(wall(w, h), 0, 0);
    for (const b of o.boxes) {
      const x = b.x - 21, y = b.row * ROW;
      R(x + 3, y + 32, 38, 1, 'rgba(0,0,0,.4)');
      g.drawImage(crate(b.id, heap(b.id, b.n)), x, y);
      if (b.on) { R(x - 1, y + 18, 44, 1, '#ffd25a'); R(x - 1, y + 33, 44, 1, '#ffd25a'); R(x - 1, y + 18, 1, 16, '#ffd25a'); R(x + 42, y + 18, 1, 16, '#ffd25a'); }
    }
  }

  // --- emalatxana: taxta divar, asılmış alətlər, lampa, dəzgah və qazıcının dayağı ---
  const bench = (w, h) => still(`bench${w}x${h}`, w, h, () => {
    const cx = w >> 1, top = h - 20;
    for (let x = 0, i = 0; x < w; x += 9, i++) { // divar taxtaları
      const c = ['#4d3122', '#553726', '#482d1f'][Math.floor(hash(i, 4) * 3)];
      R(x, 0, 9, h, c); R(x, 0, 1, h, '#38221a'); R(x + 1, 0, 1, h, '#64422e');
      for (let k = 0; k < 4; k++) R(x + 3 + hash(i, k) * 4, hash(k, i + 9) * h, 1, 5 + hash(i, k + 3) * 9, '#40281c');
    }
    const hang = (x, y, f) => { R(x, y - 2, 1, 2, '#d9a441'); f(x, y); };
    const S = ['#c9c2c8', '#938c98', '#5f5866'], H = ['#c98a4c', '#8f5a30'];
    for (const [a, b] of [[3, cx - 24], [cx + 24, w - 3]]) if (b - a > 10) { R(a, 9, b - a, 3, '#7d4f30'); R(a, 9, b - a, 1, '#a8703f'); R(a, 12, b - a, 1, 'rgba(0,0,0,.35)'); }
    // solda çəkic və açar, sağda mişar və kəlbətin
    hang(8, 14, (x, y) => { R(x - 4, y, 9, 4, S[1]); R(x - 4, y, 9, 1, S[0]); R(x, y + 4, 2, 13, H[0]); R(x + 1, y + 4, 1, 13, H[1]); });
    hang(20, 14, (x, y) => { R(x - 2, y, 2, 4, S[1]); R(x + 2, y, 2, 4, S[1]); R(x - 2, y + 3, 6, 2, S[1]); R(x, y + 5, 2, 12, S[1]); R(x, y + 5, 1, 12, S[0]); });
    hang(w - 9, 14, (x, y) => { R(x - 3, y, 7, 5, H[0]); R(x - 1, y + 1, 3, 2, '#4d3122'); for (let k = 0; k < 14; k++) { R(x - 3 + (k >> 2), y + 5 + k, 6 - (k >> 2), 1, k & 1 ? S[1] : S[0]); } });
    hang(w - 21, 14, (x, y) => { R(x - 2, y, 1, 4, S[0]); R(x + 2, y, 1, 4, S[1]); R(x - 1, y + 3, 3, 3, S[2]); R(x - 2, y + 6, 1, 9, '#c4513a'); R(x + 2, y + 6, 1, 9, '#8f3328'); });
    // dəzgah: üstü, qabağı, ayaqları
    R(0, top - 1, w, 1, 'rgba(0,0,0,.35)'); R(0, top, w, 4, '#a8703f'); R(0, top, w, 1, '#d9a26c'); R(0, top + 4, w, 1, '#5a3820');
    R(0, top + 5, w, h, '#6f4629'); for (let x = 0; x < w; x += 27) { R(x, top + 5, 1, 15, '#4a2c1a'); BOX(x + 6, top + 9, 16, 7, ['#a8703f', '#8a5a34', '#5a3820']); R(x + 12, top + 12, 4, 1, '#f7b63c'); }
    // üstündə məngənə, bolt qutusu, yonqar
    BOX(5, top - 8, 7, 8, S); BOX(14, top - 8, 4, 8, S); R(18, top - 5, 6, 2, S[1]); R(23, top - 7, 1, 6, S[0]);
    BOX(w - 19, top - 6, 14, 6, ['#e08a70', '#b4584a', '#7a382f']); for (let k = 0; k < 6; k++) R(w - 18 + k * 2, top - 8 + (k % 3), 2, 2, k & 1 ? S[0] : '#f7b63c');
    for (let k = 0; k < 16; k++) R(hash(k, 1) * w, top + hash(k, 2) * 3, 2, 1, '#e0b27a');
    // qazıcının dayağı
    B(cx - 12, top - 4, 24, 4, S[2]); R(cx - 11, top - 4, 22, 1, S[0]); R(cx - 3, h >> 1, 6, top - 4 - (h >> 1), '#4a4450'); R(cx - 3, h >> 1, 1, top - 4 - (h >> 1), S[1]);
    // lampa və işığı
    const beam = g.createLinearGradient(0, 8, 0, top); beam.addColorStop(0, 'rgba(255,214,130,.42)'); beam.addColorStop(1, 'rgba(255,190,100,.08)');
    g.fillStyle = beam; g.beginPath(); g.moveTo(cx - 8, 8); g.lineTo(cx + 8, 8); g.lineTo(cx + w * 0.42, top); g.lineTo(cx - w * 0.42, top); g.fill();
    R(cx, 0, 1, 3, '#1a100c'); B(cx - 4, 2, 9, 3, '#2f7f86'); B(cx - 9, 4, 19, 4, '#2f7f86'); R(cx - 8, 4, 17, 1, '#6fc0c4'); R(cx - 5, 8, 11, 2, '#fff0c0');
    const edge = g.createRadialGradient(cx, h * 0.45, h * 0.35, cx, h * 0.45, Math.max(w, h) * 0.75); edge.addColorStop(0, 'rgba(20,10,6,0)'); edge.addColorStop(1, 'rgba(20,10,6,.55)');
    g.fillStyle = edge; g.fillRect(0, 0, w, h);
  });

  // --- soba ---
  const TRIM = [['#e08a70', '#b4584a', '#7a382f'], ['#ffffff', '#b9b4c2', '#6d6878'], ['#ffe89a', '#e8ac34', '#96621a'], ['#c8fff6', '#46c4c8', '#1f6f80']]; // hər 3 səviyyədə yeni metal
  const FIRE = [['#e8481a', '#ff9a2a', '#ffe27a'], ['#e8481a', '#ff9a2a', '#ffe27a'], ['#f0621a', '#ffb52a', '#fff2a8'], ['#2a7fe0', '#5fd0ff', '#f0ffff']];
  const metal = lv => Math.min(3, Math.floor(lv / 3));

  function brick(x, y, w, h) {
    R(x, y, w, h, '#48211c');
    for (let j = 0; j * 4 < h; j++) for (let i = -1; i * 8 < w; i++) {
      const X = x + i * 8 + (j % 2 ? 4 : 0), l = Math.max(x, X), r = Math.min(x + w, X + 7);
      if (r > l) R(l, y + j * 4, r - l, Math.min(3, h - j * 4), hash(i + j * 7, j) > 0.5 ? '#8a4336' : '#6a3028');
    }
  }
  // Ölçülər səviyyədən asılıdır: soba böyüyür
  function plan(w, h, lv) {
    const k = Math.max(1, lv), bw = 50 + k * 3, bh = 43 + k * 2, fy = h - 7;
    const x = Math.round(24 + (w - 138) * 0.32 + (80 - bw) / 2), y = fy - bh;
    return { k, bw, bh, fy, x, y, mw: Math.round(bw * 0.5 / 2) * 2, mh: Math.round(bh * 0.62), hx: x + Math.round(bw * 0.36), out: x + bw };
  }
  const oven = (w, h, lv) => still(`oven${w}x${h}:${lv}`, w, h, () => {
    const p = plan(w, h, lv), T = TRIM[metal(p.k)], { x, y, bw, bh, fy, k } = p, mx = x + (bw - p.mw >> 1), my = fy - 3 - p.mh;
    const pipe = (px, ph) => { brick(px, y - ph, 12, ph); BOX(px - 1, y - ph - 3, 14, 3, T); };
    pipe(x + bw - 18, 10 + k);
    if (k >= 5) pipe(x + bw - 34 > p.hx + 14 ? x + bw - 34 : x + 3, 6 + k);
    BOX(p.hx - 13, y - 5, 26, 6, ['#8d8690', '#5c5560', '#39343f']); BOX(p.hx - 17, y - 10, 34, 5, ['#d2ccd2', '#8d8690', '#5c5560']); // bunker
    brick(x, y, bw, bh);
    BOX(x - 2, y - 1, bw + 4, 4, T);
    if (k >= 2) for (const q of [x, x + bw - 4]) { R(q, y + 4, 4, bh - 4, T[1]); R(q, y + 4, 1, bh - 4, T[0]); R(q + 3, y + 4, 1, bh - 4, T[2]); }
    if (k >= 4) { R(x, y + 8, bw, 3, T[1]); R(x, y + 8, bw, 1, T[0]); R(x, y + 11, bw, 1, 'rgba(0,0,0,.4)'); for (let i = 2; i < bw; i += 6) R(x + i, y + 9, 1, 1, T[2]); }
    if (k >= 8) { R(x, fy - 4, bw, 4, T[1]); R(x, fy - 4, bw, 1, T[0]); }
    B(mx - 2, my - 2, p.mw + 4, p.mh + 3, T[2]); B(mx - 1, my - 1, p.mw + 2, p.mh + 2, T[1]); // ağız
    B(mx, my, p.mw, p.mh, '#170d0a');
    for (let i = 0; i < p.mw; i++) { const u = i / (p.mw / 2) - 1, a = Math.round(u * u * 7); if (a > 0) R(mx + i, my, 1, a, T[1]); }
    if (k >= 6) for (const q of [mx - 8, mx + p.mw + 3]) { B(q - 1, my + 5, 7, 7, T[2]); B(q, my + 6, 5, 5, '#170d0a'); }
    BOX(p.out, fy - 22, 5, 13, ['#8d8690', '#4d4852', '#2f2a36']); R(p.out + 5, fy - 13, 9, 3, '#8d8690'); R(p.out + 5, fy - 13, 9, 1, '#d2ccd2'); // külçə çıxışı
  });
  const cellar = (w, h) => still(`cellar${w}x${h}`, w, h, () => {
    R(0, 0, w, h, '#1f1614');
    for (let i = 0; i < 46; i++) { const x = hash(i, 1) * w, y = hash(i, 2) * (h - 16); R(x, y, 5, 1, '#2a1e1a'); }
    for (let i = 0; i < w; i += 2) for (let j = 0; j < 7; j += 2) R(i, h - 7 + j, 2, 2, rgb([92, 70, 60], 0.62 + Math.floor(hash(i, j) * 4) * 0.1));
    R(0, h - 7, w, 1, '#7d6050');
  });
  const glow = (x, y, r, k, c) => {
    g.fillStyle = c;
    for (let i = 1; i <= 5; i++) { g.globalAlpha = k / 3; g.beginPath(); g.arc(x, y, r * i / 5, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  };
  function flames(x, y, w, h, t, C) {
    const f = Math.floor(t * 10);
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w * 2 - 1, k = h * (1 - u * u * 0.8) * (0.5 + 0.5 * hash(i >> 1, f % 97));
      R(x + i, y - k, 1, k, C[0]); R(x + i, y - k * 0.7, 1, k * 0.7, C[1]); R(x + i, y - k * 0.38, 1, k * 0.38, C[2]);
    }
  }
  function smoke(x, y, n, t) {
    for (let i = 0; i < n; i++) {
      const a = (t * 0.35 + i / n) % 1, z = 2 + a * 6;
      g.globalAlpha = 0.5 * (1 - a); B(x + a * 8 + Math.sin(a * 7 + i) * 2 - z / 2, y - a * 22, z, z, '#8d8288');
    }
    g.globalAlpha = 1;
  }
  const PILE = [0, 11, 0, 11, 0, 11, 0, 11, 5]; // külçə qalağında yerlər

  // o: { lv, on, t, heat 0..1, load: [id…], out: { id, n } }
  function forge(w, h, o) {
    const p = plan(w, h, o.lv), { x, y, bw, fy } = p, mx = x + (bw - p.mw >> 1), F = FIRE[metal(p.k)];
    g.drawImage(cellar(w, h), 0, 0);
    if (!o.lv) { // tikilməmiş soba: solğun şəkil və taxta iskele
      g.globalAlpha = 0.28; g.drawImage(oven(w, h, 0), 0, 0); g.globalAlpha = 1;
      const a = x - 7, b = x + bw + 4;
      for (const q of [a, b]) { R(q, y - 8, 3, fy - y + 8, '#8d5a34'); R(q, y - 8, 1, fy - y + 8, '#c98d58'); }
      for (const q of [y + 4, y + 26]) { R(a - 2, q, b - a + 7, 3, '#8d5a34'); R(a - 2, q, b - a + 7, 1, '#c98d58'); }
      brick(x + 8, fy - 8, bw - 16, 8);
      return;
    }
    o.load.forEach((id, i) => lump(id, p.hx - 13 + (i % 7) * 4 + (i > 6 ? 2 : 0), y - 12 - (i > 6 ? 4 : 0)));
    g.drawImage(oven(w, h, o.lv), 0, 0);
    if (o.on) {
      flames(mx + 2, fy - 4, p.mw - 4, p.mh * 0.82, o.t, F);
      glow(x + bw / 2, fy - 14, 30 + p.k, 0.13 + 0.03 * Math.sin(o.t * 9), F[1]);
      smoke(x + bw - 12, y - 14 - p.k, 4, o.t);
      if (p.k >= 6) for (const q of [mx - 8, mx + p.mw + 3]) B(q, fy + 3 - p.mh, 5, 5, F[Math.sin(o.t * 7 + q) > 0 ? 1 : 2]);
    } else for (let i = 0; i < p.mw - 6; i += 3) R(mx + 3 + i, fy - 5 - (hash(i, 3) > 0.5 ? 1 : 0), 2, 2, hash(i, Math.floor(o.t * 1.5)) > 0.7 ? '#a8401c' : '#4a2018'); // köz
    for (let i = 3; i < p.mw - 1; i += 6) R(mx + i, fy - 9, 2, 6, '#4d4852');
    R(mx, fy - 4, p.mw, 2, '#4d4852');
    // termometr: növbəti külçəyə qədər dolur
    const ty = fy - 60, th = 44, k = Math.round((th - 4) * o.heat);
    B(6, ty, 9, th + 4, '#8d8690'); R(8, ty + 2, 5, th, '#120b09'); R(9, ty + 2 + th - k, 3, k, F[0]); R(9, ty + 2 + th - k, 1, k, F[2]);
    B(4, ty + th, 13, 12, '#8d8690'); B(6, ty + th + 2, 9, 8, o.on ? F[0] : '#5a2a20'); R(8, ty + th + 3, 3, 2, o.on ? F[2] : '#7a4434');
    for (let i = 0; i < 5; i++) R(16, ty + 4 + i * 8, 3, 1, '#8d8690');
    if (o.out) for (let i = 0; i < Math.min(9, o.out.n); i++) ingot(o.out.id, p.out + 12 + PILE[i], fy - 6 - (i >> 1) * 6);
  }

  // Uçan şeylər: atılan filiz, çıxan külçə, satış pulu. false qaytaranda silinir
  function bit(b, dt, w, h, lv) {
    b.t += dt;
    if (b.t < 0) return true;
    if (b.k === 'coin') { b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; coin(b.x, b.y); return b.t < 0.8; }
    const p = plan(w, h, lv);
    if (b.k === 'ore') { const y = -4 + 190 * b.t * b.t; lump(b.id, p.hx + b.dx, y); return y < p.y - 9; }
    const a = Math.min(1, b.t / 0.35), d = Math.max(0, b.t - 0.35); // külçə novla çıxır, sonra qalağa düşür
    ingot(b.id, p.out + a * 10, p.fy - 19 + Math.min(13, 160 * d * d), Math.max(0, 1 - b.t * 1.3));
    return b.t < 0.7;
  }

  // --- xəritə ---
  const SHAFT = 6, WIDE = 16;
  const ground = (i, w, h, dim) => still(`ground${i}:${w}x${h}:${dim}`, w, h, () => {
    const L = DQ.getLayer(i);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const v = hash(x * 0.7 + i * 9, y + i * 31);
      R(x, y, 2, 2, rgb(v > 0.95 ? L.rock : v > 0.87 ? L.stone : L.dirt, dim * (0.88 + hash(x, y + i * 50) * 0.2)));
    }
    for (let n = 0; n < w / 26; n++) { // hər qatın öz filizləri görünür
      const id = L.ores[Math.floor(hash(n, i + 5) * L.ores.length)][0], o = ore(id), x = 30 + hash(n, i) * (w - 36), y = 4 + hash(n, i + 9) * (h - 9);
      R(x, y, 4, 2, rgb(o.color, dim)); R(x + 1, y - 1, 2, 4, rgb(o.color, dim)); R(x + 1, y - 1, 1, 1, rgb(o.hi, dim));
    }
    R(0, 0, w, 1, 'rgba(255,255,255,.08)'); R(0, h - 1, w, 1, 'rgba(0,0,0,.6)');
  });

  // o: { rows: [{ i, y, h, dim, open }], seal: y ya null, t, drill: { y, face, tier, skin, up } }
  function map(w, h, o) {
    let end = 0;
    for (const r of o.rows) { g.drawImage(ground(r.i, w, r.h, r.dim), 0, r.y); if (r.open) end = r.y + r.h; }
    R(SHAFT - 1, 0, WIDE + 2, end, '#0d0706'); R(SHAFT, 0, WIDE, end, '#1a100c');
    for (let y = 5; y < end; y += 12) { R(SHAFT, y, 2, 1, '#6a4226'); R(SHAFT + WIDE - 2, y, 2, 1, '#6a4226'); }
    if (o.seal !== null) { // bağlı lay
      R(0, o.seal - 3, w, 5, '#120b09');
      for (let x = -4; x < w; x += 8) for (let j = 0; j < 3; j++) R(x + j, o.seal - 2 + j, 4, 1, '#f7b63c');
    }
    const d = o.drill, s = DQ.Drill.sprite({ tier: d.tier, skin: d.skin, R: 4.2, face: d.face, spin: o.t * 3, open: 1, heat: 0, grow: 1, thrust: d.go, dead: false, time: o.t, up: d.up }, 8);
    const z = s.width * 0.21, x = SHAFT + WIDE / 2;
    R(x, 0, 1, Math.max(0, d.y - 5), '#8d8690');
    g.drawImage(s, x - z / 2, d.y - z / 2, z, z);
  }

  // Kətanı hazırlayır (2 dəqiq piksel = 1 iri piksel) və səhnəni çəkir
  function paint(c, fn) {
    const w = Math.ceil(c.parentNode.clientWidth / 2), h = Math.ceil(c.parentNode.clientHeight / 2);
    if (!w || !h) return;
    if (c.width !== w * 2 || c.height !== h * 2) { c.width = w * 2; c.height = h * 2; c.style.width = w * 2 + 'px'; c.style.height = h * 2 + 'px'; }
    g = c.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = false;
    fn(w, h);
  }

  DQ.Scenes = { paint, store, bench, forge, bit, map, ROW };
})(globalThis.DQ = globalThis.DQ || {});
