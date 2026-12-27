// Baza panellərinin səhnələri: anbar zirzəmisi, soba, şaxta xəritəsi, qəsəbə küçəsi, ekspedisiya mağarası. Hərəsinin öz rəngi var.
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
  const pix = (im, x, y) => g.drawImage(im, Math.round(x * 2) / 2, Math.round(y * 2) / 2, im.width / 2, im.height / 2); // Art şəkilləri: 1 piksel = yarım vahid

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
  const TOP = 22; // rəflərin üstündəki tir: fənərlər və yatan pişik
  const CRATE = ['#c98d58', '#8d5a34', '#5a3820'];
  const wall = (w, h) => still(`wall${w}x${h}`, w, h, () => {
    R(0, 0, w, h, '#1d2619');
    for (let j = 0, y = 0; y < h; j++, y += 9) for (let i = -1; i * 16 < w; i++) { // mamırlı daş hörgü
      const x = i * 16 + (j % 2) * 8, q = hash(i + 3, j), c = [[78, 90, 66], [68, 80, 58], [88, 100, 74], [62, 72, 54]][Math.floor(q * 4)];
      R(x, y, 15, 8, rgb(c)); R(x, y, 15, 1, rgb(c, 1.28)); R(x, y + 7, 15, 1, rgb(c, 0.72)); R(x + 14, y, 1, 8, rgb(c, 0.8)); R(x + 3 + q * 7, y + 3, 3, 1, rgb(c, 0.8));
      if (hash(i, j + 7) > 0.62) for (let k = 0; k < 15; k++) { const d = Math.floor(hash(x + k, j) * 4); R(x + k, y - 1, 1, 1 + d, '#6f9340'); if (d > 1) R(x + k, y - 1, 1, 1, '#9cc25a'); }
    }
    const plank = (y, d) => { R(0, y + d, w, 3, 'rgba(0,0,0,.4)'); R(0, y, w, d, '#b57f4a'); R(0, y, w, 1, '#ecc088'); R(0, y + d - 1, w, 1, '#6f4726'); for (let x = 7; x < w; x += 23) R(x + hash(x, y) * 9, y + 2, 7, 1, '#96663a'); };
    plank(14, 4);
    for (let y = TOP + 33; y < h; y += ROW) {
      plank(y, 4);
      for (const x of [Math.round(w * 0.05), Math.round(w * 0.95) - 4]) { R(x, y + 4, 4, 6, '#4a4f52'); R(x, y + 4, 1, 6, '#8b9296'); R(x + 1, y + 5, 1, 1, '#d5dadc'); }
      for (const x0 of [0, w - 9]) for (let k = 0; k < 9; k += 2) { const n = 3 + Math.floor(hash(x0 + k, y) * 8); for (let q = 0; q < n; q++) R(x0 + k + (q >> 1 & 1), y + 4 + q, 1, 1, q % 3 ? '#5c8236' : '#a4cc62'); } // sarmaşıq
    }
    // tirin üstündə: küp, ip, kitablar, dəbilqə
    const a = Math.round(w * 0.27), b = Math.round(w * 0.68);
    B(a, 6, 7, 8, '#7a4f8a'); R(a + 1, 7, 1, 5, '#b98acb'); R(a + 1, 5, 5, 1, '#e0c090'); B(a + 9, 9, 8, 5, '#c9a566'); R(a + 9, 11, 8, 1, '#94733c'); R(a + 11, 10, 4, 1, '#ecd096');
    for (const [k, c, d] of [[0, '#b4584a', 8], [3, '#3f7f86', 7], [6, '#d9a441', 9]]) { R(b + k, 14 - d, 3, d, c); R(b + k, 15 - d, 1, d - 1, 'rgba(255,255,255,.3)'); }
    B(b + 12, 9, 11, 5, '#e8ac34'); R(b + 13, 8, 9, 1, '#ffe08a'); R(b + 11, 13, 13, 1, '#a8741c'); B(b + 16, 8, 3, 3, '#fff6d0');
    const v = g.createRadialGradient(w / 2, h * 0.4, h * 0.3, w / 2, h * 0.4, Math.max(w, h) * 0.8); v.addColorStop(0, 'rgba(8,14,6,0)'); v.addColorStop(1, 'rgba(8,14,6,.6)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  });
  function lantern(x, y, t, c = '255,206,110', r = 30) {
    const q = Math.sin(t * 1.3 + x) * 1.2, X = Math.round(x + q);
    for (let i = 0; i < y; i++) R(x + q * i / y, i, 1, 1, '#1a130c');
    B(X - 3, y, 7, 2, '#3a3f42'); R(X - 2, y + 2, 5, 5, '#ffcf6a'); R(X - 1, y + 3, 3, 3, '#fff6c8'); R(X - 3, y + 2, 1, 5, '#3a3f42'); R(X + 3, y + 2, 1, 5, '#3a3f42'); B(X - 3, y + 7, 7, 2, '#3a3f42');
    glow(X, y + 5, r + Math.sin(t * 7 + x), 0.13, `rgb(${c})`);
  }
  function cat(x, y, t) { // tirin üstündə yatır, quyruğu sallanır
    const s = Math.sin(t * 1.7), up = s > 0.3 ? 1 : 0;
    for (let i = 0; i < 8; i++) R(x + 15 + Math.sin(t * 1.4 + i * 0.35) * i * 0.25, y + i, 2, 1, i > 5 ? '#fff0dc' : '#d8803a');
    B(x + 3, y - 6 - up, 14, 6 + up, '#d8803a'); R(x + 5, y - 6 - up, 10, 1, '#f2a85e'); for (const q of [7, 10, 13]) R(x + q, y - 6 - up, 1, 3, '#a85a22'); R(x + 5, y - 1, 9, 1, '#fff0dc');
    B(x - 2, y - 6, 8, 6, '#e08c44'); R(x - 2, y - 7, 2, 2, '#e08c44'); R(x + 4, y - 7, 2, 2, t % 5 < 0.16 ? '#fff0dc' : '#e08c44'); R(x - 1, y - 4, 2, 1, '#5a2c10'); R(x + 3, y - 4, 2, 1, '#5a2c10'); R(x + 1, y - 3, 2, 1, '#f08a90'); R(x, y - 2, 4, 1, '#fff0dc');
    const a = t * 0.45 % 1; g.globalAlpha = Math.max(0, 1 - a); const zx = x - 5 - a * 5, zy = y - 9 - a * 5; R(zx, zy, 3, 1, '#f4e3c1'); R(zx + 1, zy + 1, 1, 1, '#f4e3c1'); R(zx, zy + 2, 3, 1, '#f4e3c1'); g.globalAlpha = 1;
  }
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
    cat(Math.round(w * 0.5) - 6, 14, o.t);
    for (const b of o.boxes) {
      const x = b.x - 21, y = TOP + b.row * ROW;
      R(x + 3, y + 32, 38, 1, 'rgba(0,0,0,.4)');
      g.drawImage(crate(b.id, heap(b.id, b.n)), x, y);
      if (b.on) { R(x - 1, y + 18, 44, 1, '#ffd25a'); R(x - 1, y + 33, 44, 1, '#ffd25a'); R(x - 1, y + 18, 1, 16, '#ffd25a'); R(x + 42, y + 18, 1, 16, '#ffd25a'); }
    }
    lantern(Math.round(w * 0.13), 4, o.t); lantern(Math.round(w * 0.87), 4, o.t + 2);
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
    for (let j = 0, y = 0; y < h; j++, y += 22) for (let x = -(j % 2) * 15, i = 0; x < w; x += 30, i++) { // pərçimli dəmir lövhələr
      const k = 0.86 + hash(i, j) * 0.24;
      R(x, y, 30, 22, rgb([50, 42, 42], k)); R(x, y, 30, 1, rgb([84, 70, 66], k)); R(x, y, 1, 22, rgb([70, 58, 56], k)); R(x + 29, y, 1, 22, '#1a1212'); R(x, y + 21, 30, 1, '#1a1212');
      for (const [a, b] of [[3, 3], [26, 3], [3, 18], [26, 18]]) { R(x + a, y + b, 2, 2, '#6e5c58'); R(x + a, y + b, 1, 1, '#a08a80'); }
      if (hash(i, j + 5) > 0.6) for (let q = 0; q < 7; q++) R(x + 6 + hash(i, q) * 16, y + 4 + q * 2, 3, 1, 'rgba(150,70,34,.35)'); // pas
    }
    R(0, 6, w, 5, '#8a4a2a'); R(0, 6, w, 1, '#d98a54'); R(0, 10, w, 1, '#54281a'); for (let x = 14; x < w; x += 46) { B(x, 5, 5, 7, '#b0643a'); R(x + 1, 5, 1, 6, '#eaa06a'); } // mis boru
    const X = w - 20; for (let y = 11; y < 34; y += 3) { R(X, y, 1, 2, '#8d8690'); R(X + 1, y + 1, 1, 2, '#5c5560'); } R(X - 2, 34, 5, 1, '#d2ccd2'); R(X + 2, 35, 1, 4, '#8d8690'); R(X - 2, 38, 4, 1, '#8d8690'); // zəncir və qarmaq
    B(X - 30, 15, 12, 12, '#8d8690'); B(X - 29, 16, 10, 10, '#f4ead5'); R(X - 25, 18, 1, 4, '#c4342a'); R(X - 24, 21, 2, 1, '#c4342a'); for (const [a, b] of [[-27, 21], [-21, 21], [-26, 18], [-22, 18]]) R(X + a, b, 1, 1, '#3a2a24'); // təzyiqölçən
    for (let i = 0; i < w; i += 2) for (let j = 0; j < 7; j += 2) R(i, h - 7 + j, 2, 2, rgb([96, 74, 66], 0.62 + Math.floor(hash(i, j) * 4) * 0.1));
    R(0, h - 7, w, 1, '#8a6a58');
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

  // --- qəsəbə: günbatan küçəsi ---
  const lane = x => Math.sin(x * 0.045 + 0.6) * 2.4;
  const valley = (w, h) => still(`valley${w}x${h}`, w, h, () => {
    const road = h - 14, C = ['#5b3868', '#83466c', '#b45a68', '#dd7a5c', '#f6a35e', '#ffcb7e', '#ffe6a8'], z = (road - 12) / C.length;
    C.forEach((c, i) => { const y = Math.round(i * z); R(0, y, w, z + 1, c); if (i) for (let x = 0; x < w; x += 4) { R(x, y - 1, 2, 1, c); R(x + 2, y - 3, 1, 1, c); } });
    const sx = w * 0.66, sy = road - 24; for (const [r, c] of [[19, 'rgba(255,240,190,.28)'], [15, 'rgba(255,240,190,.4)'], [11, '#fff4cc']]) for (let j = -r; j <= r; j++) { const q = Math.round(Math.sqrt(r * r - j * j)); R(sx - q, sy + j, q * 2, 1, c); }
    for (const [x, y, n] of [[0.08, 10, 30], [0.36, 17, 22], [0.82, 9, 26]]) { R(w * x, y, n, 2, 'rgba(255,214,190,.55)'); R(w * x + 5, y - 2, n - 12, 2, 'rgba(255,230,205,.6)'); R(w * x + 3, y + 2, n - 8, 1, 'rgba(120,60,90,.35)'); }
    for (let x = 0; x < w; x++) { const a = 27 + Math.sin(x * 0.055) * 7 + Math.abs(x * 0.35 % 14 - 7), b = 17 + Math.sin(x * 0.04 + 2) * 6; R(x, road - a, 1, a, '#a5586c'); R(x, road - a, 1, 1, '#e09a86'); R(x, road - b, 1, b, '#75485e'); R(x, road - b, 1, 1, '#a86a70'); }
    for (let i = 0; i < w / 9; i++) { const x = i * 9 + hash(i, 1) * 6, y = road - 11 - hash(i, 2) * 7; for (let k = 0; k < 4; k++) R(x - k, y + k * 2, k * 2 + 1, 2, '#553550'); }
    for (let x = 0; x < w; x++) { const y = road - 8 + lane(x); R(x, y, 1, 20, '#6d8038'); R(x, y, 1, 1, '#c8c25a'); R(x, y + 1, 1, 1, '#97a044'); if (hash(x, 5) > 0.8) R(x, y - 1, 1, 1, '#c8c25a'); if (hash(x, 9) > 0.93) R(x, y + 2, 2, 1, ['#ff9a8a', '#ffe08a', '#f4d0ff'][x % 3]); }
    R(0, road, w, 14, '#6a4a42'); // daş döşəmə
    for (let j = 0, y = road; y < h; j++, y += 4) for (let i = -1; i * 7 < w; i++) { const x = i * 7 + (j % 2) * 3, c = [[190, 142, 112], [168, 122, 100], [206, 160, 124]][Math.floor(hash(i, j) * 3)]; B(x, y + 1, 6, 3, rgb(c, 1 - j * 0.09)); R(x + 1, y + 1, 4, 1, rgb(c, 1.16 - j * 0.09)); }
    R(0, road, w, 1, '#4c3430');
  });
  // o: { n: tikilən ev, t }
  function town(w, h, o) {
    const A = DQ.Art, road = h - 14, at = i => (i + 0.5) * w / 5, foot = x => road - 1 + lane(x) * 0.5;
    g.drawImage(valley(w, h), 0, 0);
    for (let i = 0; i < 4; i++) { const x = (o.t * 5 + i * 43) % (w + 30) - 15, y = 14 + i * 3 + Math.sin(o.t + i) * 2, f = Math.sin(o.t * 7 + i * 2) > 0 ? 1 : 0; R(x, y, 1, 1, '#4a2a44'); R(x - 2, y - f, 2, 1, '#4a2a44'); R(x + 1, y - f, 2, 1, '#4a2a44'); } // quşlar
    for (let i = 0; i <= 5; i++) pix(A.pine(['#9aa84a', '#5f7a3a', '#3f5634'], i % 2), i * w / 5 - 6.5, foot(i * w / 5) - 19);
    for (let i = 0; i < 5; i++) {
      const x = at(i), y = foot(x), X = x - 16, Y = y - 43;
      if (i > o.n) { pix(A.plot(), x - 6, y - 8); continue; }
      R(x - 14, y - 1, 28, 2, 'rgba(40,24,30,.35)');
      if (i === o.n) { // növbəti ev: solğun şəkil, taxta iskele
        g.globalAlpha = 0.32 + 0.08 * Math.sin(o.t * 3); pix(A.house(i), X, Y); g.globalAlpha = 1;
        for (const q of [x - 14, x, x + 13]) { R(q, y - 27, 1, 27, '#c98d58'); R(q + 1, y - 27, 1, 27, '#7d4f30'); }
        for (const q of [9, 18, 27]) { R(x - 16, y - q, 33, 1, '#e8b880'); R(x - 16, y - q + 1, 33, 1, '#8d5a34'); }
        for (let k = 0; k < 3; k++) R(x - 11 + k * 3, y - 11 - k % 2, 5, 2, '#b4584a');
        continue;
      }
      pix(A.house(i), X, Y);
      if (i === 3) pix(A.clock(Math.floor(o.t * 0.8) % 48), X + 11.75, Y + 14.75);
      for (const [a, b, c, d] of A.LIT[i]) { g.globalAlpha = 0.72 + 0.12 * Math.sin(o.t * 2 + a); g.fillStyle = '#ffd879'; g.fillRect(X + a / 2, Y + b / 2, c / 2, d / 2); g.globalAlpha = 1; }
      glow(x, y - 9, 13, 0.07, '#ffc060');
      const s = A.SMOKE[i]; if (s) smoke(X + s[0] / 2, Y + s[1] / 2, 3, o.t * 0.7 + i);
    }
    for (let i = 1; i < 5; i++) { const x = i * w / 5, y = road + 2; R(x, y - 17, 1, 17, '#3a2830'); R(x - 1, y - 1, 3, 1, '#3a2830'); B(x - 2, y - 22, 5, 5, '#3a2830'); R(x - 1, y - 21, 3, 3, '#ffe49a'); glow(x + 0.5, y - 19, 11, 0.12, '#ffcf70'); } // fənərlər
    for (let i = 0; i < o.n; i++) { // sakinlər gəzir
      const v = 0.028 + i * 0.006, q = (o.t * v + i * 0.31) % 1, back = q > 0.5, x = 6 + (w - 12) * (back ? 2 - q * 2 : q * 2), im = A.folk(i, Math.floor(o.t * 5 + i) & 1);
      g.save(); g.translate(Math.round(x * 2) / 2, road + 1 + i % 3 * 2); if (back) g.scale(-1, 1); g.drawImage(im, -im.width / 4, -5.5, im.width / 2, im.height / 2); g.restore();
    }
  }

  // --- ekspedisiya: kristal mağara ---
  const cave = (w, h) => still(`cave${w}x${h}`, w, h, () => {
    const cx = w >> 1;
    R(0, 0, w, h, '#160d28');
    for (const [k, c] of [[1, '#1f1338'], [0.8, '#2b1a4c'], [0.6, '#3b2466'], [0.42, '#533187'], [0.25, '#7a48b4']]) for (let j = 0; j < h; j += 2) { const q = w * 0.62 * k * Math.sqrt(Math.max(0, 1 - ((h - j) / (h * 1.05 * k)) ** 2)); R(cx - q + hash(j, k * 9) * 3, j, q * 2, 2, c); }
    for (const [x, a, c] of [[0.3, 26, '#2a1a48'], [0.7, 30, '#2a1a48'], [0.4, 15, '#35215a'], [0.6, 18, '#35215a']]) for (let j = 0; j < a; j++) R(w * x - (a - j) * 0.16, h - a + j, (a - j) * 0.1 + j * 0.42 + 1, 1, c); // uzaq dirəklər
    const stone = (x, y, k) => { const q = hash(x >> 1, y >> 1); return rgb(q > 0.86 ? [118, 94, 160] : q > 0.5 ? [84, 64, 122] : [70, 52, 104], k); };
    for (let y = 0; y < h; y += 2) for (const s of [0, 1]) { // yan qayalar
      const n = w * 0.17 + Math.sin(y * 0.13 + s * 2) * 4 + hash(y, s) * 4 + Math.max(0, y - h * 0.72) * 1.1 + Math.max(0, 14 - y) * 0.9;
      for (let i = 0; i < n; i += 2) { const x = s ? w - 2 - i : i; R(x, y, 2, 2, stone(x, y, i > n - 3 ? 1.5 : 1 - i / n * -0.15 - 0.25)); }
    }
    for (let i = 0; i < w / 13; i++) { const x = i * 13 + hash(i, 2) * 6, n = 5 + hash(i, 3) * 11; for (let j = 0; j < n; j++) R(x + j * 0.22, 0 + j, Math.max(1, 6 - j * 0.45), 1, j < 2 ? '#8a6ac0' : '#5a4386'); } // sallaqlar
    const A = DQ.Art; for (const [x, y, c] of [[0.02, 25, '#ff7ac8'], [0.08, 17, '#b07aff'], [0.13, 11, '#6fe0ff'], [0.88, 24, '#6fe0ff'], [0.82, 14, '#b07aff'], [0.94, 14, '#ff7ac8']]) pix(A.crystal(c), w * x, h - y - 3);
    for (const x of [cx - 27, cx + 24]) { R(x, 9, 3, h * 0.45, '#8d5a34'); R(x, 9, 1, h * 0.45, '#d9a26c'); R(x + 2, 9, 1, h * 0.45, '#4a2c1a'); } // şaxtanın çərçivəsi
    BOX(cx - 31, 6, 62, 4, ['#ecc088', '#b57f4a', '#6f4726']); for (const s of [-1, 1]) for (let k = 0; k < 8; k++) R(cx + s * (24 - k) - (s > 0 ? 0 : 1), 10 + 8 - k, 2, 1, '#a06a3c');
    B(cx - 5, 9, 11, 8, '#4a4450'); B(cx - 4, 10, 9, 6, '#8d8690'); R(cx - 1, 11, 3, 4, '#d2ccd2');
  });
  // o: { t, on, depth, drill: { tier, skin, up } }
  function trek(w, h, o) {
    const cx = w >> 1, t = o.t;
    g.drawImage(cave(w, h), 0, 0);
    glow(cx, h - 2, 38 + Math.sin(t * 1.4) * 3, 0.12, '#b070ff');
    for (const [x, y, c, k] of [[0.08, 16, '#ff7ac8', 0], [0.91, 18, '#6fe0ff', 2]]) glow(w * x + 4, h - y, 17 + Math.sin(t * 1.8 + k) * 2, 0.12, c);
    for (const [x, y, k] of [[-17, 9, 0], [14, 15, 1.7], [2, 5, 3.1]]) if (Math.sin(t * 0.8 + k * 2) > -0.2 && (t + k) % 2.6 > 0.14) for (const s of [0, 5]) { R(cx + x + s, h - y, 2, 2, '#ffe27a'); R(cx + x + s + (Math.sin(t * 0.6 + k) > 0 ? 1 : 0), h - y, 1, 2, '#ff7a3a'); } // qaranlıqda gözlər
    for (let i = 0; i < 12; i++) { const a = (t * (0.06 + hash(i, 1) * 0.07) + hash(i, 2)) % 1; g.globalAlpha = Math.sin(a * Math.PI) * 0.9; R(cx + (hash(i, 3) - 0.5) * w * 0.55 + Math.sin(t + i) * 3, h - a * h * 0.85, 1, 1, i % 3 ? '#d6b4ff' : '#8af0ff'); g.globalAlpha = 1; }
    const y = o.on ? Math.min(h - 26, 34 + o.depth * 5) + Math.sin(t * 1.6) * 1.5 : 35 + Math.sin(t * 1.2), x = cx + Math.sin(t * 0.9) * 1.6, d = o.drill;
    const beam = g.createLinearGradient(0, y, 0, h); beam.addColorStop(0, 'rgba(255,236,170,.5)'); beam.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = beam; g.beginPath(); g.moveTo(x - 4, y + 4); g.lineTo(x + 5, y + 4); g.lineTo(x + 21, h); g.lineTo(x - 20, h); g.fill();
    for (let q = 16; q < y - 11; q += 3) { const X = cx + (x - cx) * (q - 16) / Math.max(1, y - 27); R(X, q, 1, 2, '#d2ccd2'); R(X + 1, q + 1, 1, 2, '#6d6676'); }
    const s = DQ.Drill.sprite({ tier: d.tier, skin: d.skin, R: 1, face: Math.PI / 2, spin: t * (o.on ? 5 : 1), open: 1, heat: 0, grow: 1, thrust: false, dead: false, time: t, up: d.up }, 24), z = s.width * 0.5;
    g.drawImage(s, Math.round((x - z / 2) * 2) / 2, Math.round((y - z / 2) * 2) / 2, z, z);
    lantern(cx - 20, 14, t); lantern(cx + 20, 14, t + 1);
  }

  // --- əsas menyu: zəncirdən asılmış taxta lövhələr ---
  const BOLT = 13; // zəncirin lövhənin qırağından məsafəsi
  const WOOD = { // işıq, taxta, damar, kölgə
    gold: ['#fff2c0', '#f4bd50', '#dc9a34', '#a4661e'], wood: ['#e0ac74', '#a96f41', '#935c34', '#5f3a21'],
    dark: ['#ad8059', '#744d33', '#64412a', '#3c2517'], moss: ['#d3ec9c', '#7f9f4c', '#6c8b3f', '#43592a'],
  };
  const urls = new Map();
  // strap: zəncir bağlanan dəmir qayışlar. Nəticə düymənin fon şəklidir
  function board(w, h, kind, strap) {
    const key = [w, h, kind, strap].join();
    if (urls.has(key)) return urls.get(key);
    if (urls.size > 60) urls.clear();
    const c = document.createElement('canvas'), was = g, C = WOOD[kind], seed = kind.length + h; c.width = w; c.height = h; g = c.getContext('2d');
    const end = (y, s) => y < 1 || y > h - 2 ? 2 : Math.floor(hash(y >> 2, s + seed) * 2.6); // uclar nahamardır
    for (let y = 0; y < h; y++) { const l = end(y, 1), r = w - end(y, 2); R(l, y, r - l, 1, '#1a0f0a'); if (y && y < h - 1) R(l + 1, y, r - l - 2, 1, y === 1 ? C[0] : y > h - 4 ? C[3] : C[1]); }
    for (let i = 0; i < w * h / 70; i++) { const y = 3 + Math.floor(hash(i, seed) * (h - 7)), n = 5 + hash(i, 7) * 17, x = 4 + hash(i, 3) * (w - n - 8); R(x, y, n, 1, C[2]); if (hash(i, 9) > 0.7) R(x + 2, y + 1, n * 0.6, 1, C[2]); }
    for (const q of [0.3, 0.74]) { const x = w * q + hash(w, h + q) * 8, y = 5 + hash(h, q) * (h - 12); B(x - 2, y - 1, 6, 4, C[2]); B(x - 1, y, 4, 2, C[3]); } // budaq yerləri
    for (const x of strap ? [BOLT - 3, w - BOLT - 3] : [4, w - 6]) {
      if (!strap) { R(x, 4, 2, 2, '#2e1c12'); R(x, 4, 1, 1, '#d5cdd2'); R(x, h - 7, 2, 2, '#2e1c12'); R(x, h - 7, 1, 1, '#d5cdd2'); continue; }
      R(x - 1, 0, 8, h, '#1a0f0a'); R(x, 1, 6, h - 2, '#5a525c'); R(x, 1, 1, h - 2, '#958c98'); R(x + 5, 1, 1, h - 2, '#38323c');
      for (const y of [4, h - 7]) { R(x + 2, y, 2, 2, '#c9c1cc'); R(x + 3, y + 1, 1, 1, '#38323c'); }
    }
    g = was;
    const url = c.toDataURL(); urls.set(key, url);
    return url;
  }
  function chain(x, y0, y1) {
    for (let y = y1 - 4, i = 0; y > y0 - 4; y -= 3, i++) {
      if (i % 2) { R(x - 1, y, 3, 4, '#1a1418'); R(x, y, 1, 4, '#b9b0bd'); } else { R(x - 2, y - 1, 5, 5, '#1a1418'); R(x - 1, y, 3, 3, '#8d8492'); R(x - 1, y, 1, 3, '#d8d0dc'); R(x, y + 1, 1, 1, '#1a1418'); }
    }
  }
  // Lövhələrin üstündən çəkilir. o: { w, h, pad: yanlarda boş yer, rows: [[y, hündürlük]…], t, dark: gecə 0..1 }, hamısı css pikseli ilə
  function hang(c, o) {
    const p = o.pad / 2, w = Math.ceil(o.w / 2), h = Math.ceil(o.h / 2), rows = o.rows.map(r => r.map(v => Math.round(v / 2)));
    if (c.width !== (w + p * 2) * 2 || c.height !== h * 2) { c.width = (w + p * 2) * 2; c.height = h * 2; }
    g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, o.pad, 0); g.imageSmoothingEnabled = false; g.clearRect(-p, 0, w + p * 2, h);
    let y = 0;
    for (const [top, high] of rows) { for (const x of [BOLT, w - BOLT]) chain(x, y, top + 1); y = top + high - 1; }
    const top = rows[0][0], vine = (x, n, s) => { for (let i = 0; i < n; i++) { const q = Math.sin(i * 0.8 + s) > 0 ? 1 : 0; R(x + q, top - 1 + i, 2, 1, '#4d7a34'); if (i % 3 === 1) { R(x + (q ? 3 : -2), top - 1 + i, 2, 2, '#7fb04a'); R(x + (q ? 3 : -2), top - 1 + i, 1, 1, '#b9e07a'); } } };
    vine(BOLT + 5, 5, 0); vine(BOLT + 17, 4, 2);
    for (let i = 0; i < 15; i++) R(BOLT + 3 + i, top - 1 - (hash(i, 5) > 0.5 ? 1 : 0), 1, 2, hash(i, 6) > 0.5 ? '#7fb04a' : '#5c8a3a');
    for (const [x, a] of [[BOLT + 6, '#ff8a9a'], [BOLT + 14, '#ffd25a']]) { const q = top - 4 + (o.t && Math.sin(o.t * 1.6 + x) > 0 ? 0 : 1); R(x, q + 1, 1, 4, '#4d7a34'); R(x - 1, q - 1, 3, 3, a); R(x, q - 2, 1, 5, a); R(x - 2, q, 5, 1, a); R(x, q, 1, 1, '#fff6d0'); } // çiçəklər
    cat(Math.round(w * 0.66), top + 1, o.t);
    if (h - y > 18) { // son lövhənin altında fənər
      g.save(); g.translate(0, y); const x = BOLT; lantern(x, 6, o.t, undefined, 16); glow(x, 11, 17, 0.04 + 0.14 * o.dark, 'rgb(255,206,110)'); g.restore();
    }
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

  DQ.Scenes = { paint, store, bench, forge, bit, map, town, trek, board, hang, ROW, TOP };
})(globalThis.DQ = globalThis.DQ || {});
