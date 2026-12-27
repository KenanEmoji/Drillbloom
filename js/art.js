// Piksel şəkillər: insan, bomba, evlər, iksirlər, alətlər. Hamısı kodla bir dəfə çəkilib saxlanılır.
(function (DQ) {
  'use strict';
  const { ORES, ITEMS, hash2 } = DQ, TAU = Math.PI * 2;
  const lerp = (p, q, k) => p + (q - p) * k;
  const rgb = (c, k = 1) => `rgb(${c.map(v => Math.min(255, v * k) | 0).join(',')})`;
  const cache = new Map();
  let a; // hazırda çəkilən şəklin kətanı

  // Fiqurlarla çəkilən rəsmi təmizləyir: kəskin kənar, üstdən işıq, altdan kölgə, tünd kontur. wash: ağ parıltı 0..1, tone: rəng çaları
  let mask = new Uint8Array(0);
  function ink(w, h, wash = 0, tone) {
    const im = a.getImageData(0, 0, w, h), d = im.data, W2 = w + 2, need = W2 * (h + 2);
    if (mask.length < need) mask = new Uint8Array(need);
    const s = mask; s.fill(0, 0, need);
    for (let y = 0, i = 3, j = W2 + 1; y < h; y++, j += 2) for (let x = 0; x < w; x++, i += 4, j++) s[j] = d[i] > 110 ? 1 : 0;
    for (let y = 0, i = 0, j = W2 + 1; y < h; y++, j += 2) for (let x = 0; x < w; x++, i += 4, j++) {
      if (s[j]) {
        const f = !s[j - W2] || !s[j - 1] ? 1.28 : !s[j + W2] || !s[j + 1] ? 0.7 : 1, up = f > 1 ? 14 : 0;
        for (let k = 0; k < 3; k++) { let v = d[i + k] * f + up; if (tone) v *= tone[k]; d[i + k] = Math.min(255, v + (255 - v) * wash); }
        d[i + 3] = 255;
      } else if (s[j - 1] || s[j + 1] || s[j - W2] || s[j + W2]) { d[i] = 18; d[i + 1] = 11; d[i + 2] = 9; d[i + 3] = 255; } else d[i + 3] = 0;
    }
    a.putImageData(im, 0, 0);
  }
  const under = (g, draw) => { const was = a; a = g; draw(); a = was; };
  function art(key, w, h, draw) {
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = w; c.height = h;
    under(c.getContext('2d', { willReadFrequently: true }), () => { draw(); ink(w, h); });
    cache.set(key, c);
    return c;
  }
  // Hər kadr yenidən çəkilən canlılar üçün: üslub eynidir, yaddaşa yazılmır
  function live(c, w, h, draw, wash, tone) {
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    const g = c.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, c.width, c.height);
    under(g, () => { draw(); ink(w, h, wash, tone); });
  }
  const D = (x, y, r, c) => { a.fillStyle = c; a.beginPath(); a.arc(x, y, r, 0, TAU); a.fill(); };
  const E = (x, y, rx, ry, c) => { a.fillStyle = c; a.beginPath(); a.ellipse(x, y, rx, ry, 0, 0, TAU); a.fill(); };
  const B = (x, y, w, h, c) => { a.fillStyle = c; a.fillRect(x, y, w, h); };
  const path = p => { a.beginPath(); for (let i = 0; i < p.length; i += 2) a[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); };
  const PG = (c, ...p) => { a.fillStyle = c; path(p); a.closePath(); a.fill(); };
  const L = (c, w, ...p) => { a.strokeStyle = c; a.lineWidth = w; a.lineCap = a.lineJoin = 'round'; path(p); a.stroke(); };

  // Evlərin hissələri: kirəmit, tir, daş, pəncərə, qapı
  const LIT = {}; // gecə yanan pəncərələr: ev → [x, y, en, hündürlük]
  let lit;
  const roof = (cx, y0, y1, w0, w1, [hi, mid, lo, dk], bend = 1) => {
    for (let y = y0; y <= y1; y++) {
      const w = lerp(w0, w1, ((y - y0) / (y1 - y0)) ** bend), r = (y1 - y) % 4, odd = (y1 - y) >> 2 & 1;
      B(cx - w, y, w * 2, 1, r === 0 ? lo : r === 3 ? hi : mid);
      for (let x = Math.ceil((cx - w) / 5) * 5 + odd * 2; x < cx + w; x += 5) if (r < 3) B(x, y, 1, 1, lo);
      B(cx + w * 0.42, y, w * 0.58, 1, 'rgba(30,10,20,.2)');
    }
    B(cx - w1 - 1, y1 + 1, w1 * 2 + 2, 2, dk); B(cx - w1 - 1, y1 + 1, w1 * 2 + 2, 1, hi);
  };
  const logs = (x, y, w, h, [hi, mid, lo]) => {
    for (let j = 0; j < h; j += 4) { B(x, y + j, w, Math.min(4, h - j), mid); B(x, y + j, w, 1, hi); if (h - j > 3) B(x, y + j + 3, w, 1, lo); }
    for (let j = 0; j + 3 < h; j += 4) for (const q of [x - 0.5, x + w + 0.5]) { D(q, y + j + 2, 2, '#e0b27a'); B(q - 0.5, y + j + 1.5, 1, 1, '#8a5730'); }
  };
  const planks = (x, y, w, h, [hi, mid, lo], n = 4) => { B(x, y, w, h, mid); for (let i = 0; i < w; i += n) { B(x + i, y, 1, h, lo); B(x + i + 1, y, 1, h, hi); } };
  const stones = (x, y, w, h, [hi, mid, lo]) => {
    B(x, y, w, h, lo);
    for (let j = 0, r = 0; j < h; j += 4, r++) for (let i = -(r & 1) * 3; i < w;) {
      const n = 5 + Math.floor(hash2(i + x, r, 31) * 4), x0 = Math.max(x, x + i), x1 = Math.min(x + w, x + i + n - 1);
      if (x1 > x0) { B(x0, y + j, x1 - x0, Math.min(3, h - j), hash2(i, r, 32) > 0.7 ? hi : mid); B(x0, y + j, x1 - x0, 1, hi); }
      i += n;
    }
  };
  const win = (x, y, w, h, frame, shut, flowers) => {
    lit.push([x, y, w, h]);
    B(x - 1, y - 1, w + 2, h + 2, frame); B(x, y, w, h, '#2c4258'); B(x, y, w, 1, '#6f97b0'); B(x + 1, y + 1, 1, 1, '#a9cfe2');
    B(x + (w >> 1), y, 1, h, frame); if (h > 5) B(x, y + (h >> 1), w, 1, frame);
    if (shut) for (const q of [x - 4, x + w + 1]) { B(q, y - 1, 3, h + 2, shut); B(q, y + 1, 3, 1, 'rgba(0,0,0,.25)'); B(q, y + 3, 3, 1, 'rgba(0,0,0,.25)'); }
    B(x - 2, y + h + 1, w + 4, 1, '#f0d8a8');
    if (flowers) { B(x - 2, y + h + 2, w + 4, 2, '#7d4a2a'); for (let i = 0; i < w + 4; i++) B(x - 2 + i, y + h + (i % 3 ? 1 : 0), 1, 1, i % 3 ? '#5f9a3f' : flowers[(i / 3 | 0) % flowers.length]); }
  };
  const door = (x, y, w, h, c, dk) => { B(x - 1, y - 1, w + 2, h + 1, '#3a2418'); B(x, y, w, h, c); for (let i = 2; i < w; i += 3) B(x + i, y, 1, h, dk); B(x, y + 2, w, 1, dk); B(x + w - 2, y + (h >> 1), 1, 1, '#ffd25a'); B(x - 2, y + h, w + 4, 2, '#a59a90'); };
  const lamp = (x, y) => { lit.push([x, y + 1, 2, 2]); B(x, y, 2, 1, '#3a2418'); B(x, y + 1, 2, 2, '#ffcf6a'); };
  const bricks = (x, y, w, h) => {
    B(x, y, w, h, '#b9674a');
    for (let j = 0, r = 0; j < h; j += 3, r++) { B(x, y + j + 2, w, 1, '#93492f'); for (let i = r & 1 ? 2 : 5; i < w; i += 6) B(x + i, y + j, 1, 2, '#93492f'); }
    for (let i = 0; i < w * h / 26; i++) B(x + Math.floor(hash2(i, x, 41) * (w - 3)), y + Math.floor(hash2(i, y, 42) * h / 3) * 3, 3, 2, i & 1 ? '#cf8060' : '#a85a3f');
  };
  const clock = (x, y, f) => {
    D(x, y, 7.4, BEAM); D(x, y, 6, '#fff3d8');
    for (let k = 0; k < 4; k++) B(x - 0.5 + Math.round(Math.cos(k * TAU / 4) * 5), y - 0.5 + Math.round(Math.sin(k * TAU / 4) * 5), 1, 1, '#c9832a');
    for (const [q, r, w] of [[f / 48, 2.8, 1.5], [f / 12, 4.6, 1]]) L('#3a2418', w, x, y, x + Math.sin(q * TAU) * r, y - Math.cos(q * TAU) * r);
  };
  const RED = ['#e8805a', '#c4513a', '#8f3328', '#5f2119'], SLATE = ['#8fa3c4', '#5f7199', '#434f73', '#2b334d'], OCHRE = ['#f0c060', '#cf9436', '#96631f', '#5f3c14'], MOSS = ['#93bd68', '#5f8f4a', '#406a38', '#294526'];
  const PINE = ['#d9a06a', '#b07844', '#7d5230'], STONE = ['#c4bcb4', '#988f8c', '#655d60'], WHITE = '#f1e2c2', BEAM = '#5a3826';

  const Art = DQ.Art = {
    // Mədənçi: mis dəbilqə və eynək, şərf, kürk yaxalıqlı gödəkçə, bel çantası.
    // walk: 12 kadrlıq addım (2 addım = 10 xana yol), idle: 0 durur, 1 göz qırpır, 2..5 əli dəbilqəyə qalxır
    MAN: { w: 38, h: 36, foot: 34, walk: 12 },
    man: (pose, i) => art('man' + pose + i, 38, 36, () => {
      const X = 18, go = pose === 'walk', u = i / 12, h = go ? [1, 1, 0, 0, 0, 1][i % 6] : 0, b = h + 3, hx = X + (go ? 2 : 1), lift = go || i < 2 ? 0 : (i - 1) / 4;
      const step = q => { // ayağın yeri: yarım dövr yerdədir, yarım dövr qabağa aparılır
        q -= Math.floor(q);
        if (!go) return [0, 0];
        if (q < 0.5) return [5 - 20 * q, 0];
        const v = (q - 0.5) * 2;
        return [-5 + 10 * v * v * (3 - 2 * v), Math.sin(v * Math.PI) * 3.6];
      };
      const leg = (q, side, c, boot, cuff) => {
        const [fx, up] = step(q), x = X + side + fx, y = 31 - up, hy = 22 + b;
        L(c, 3.2, X + side * 0.6, hy, X + side * 0.8 + fx * 0.45 + (go ? 1.1 : 0) + up * 0.35, (hy + y) / 2, x, y - 1);
        B(x - 2, y - 1, 4, 3.4, boot); B(x - 2, y + 0.4, 5.6, 2, boot); B(x - 2, y - 2, 4, 1.2, cuff);
      };
      const arm = (q, c, glove, hand) => {
        const v = go ? Math.cos(q * TAU) : 0, x = lerp(X + 1 - v * 5, hx + 7, hand), y = lerp(23 + b - Math.abs(v) * 1.4, 10, hand);
        L(c, 3, X + 0.5, 17.6 + b, lerp(X - v * 2.2, X + 7, hand), lerp(20.6 + b, 18, hand), x, y); D(x, y + 0.4, 1.9, glove);
      };
      // külüng, bel çantası, bükülmüş yorğan
      L('#a8743f', 1.7, X - 3, 25 + b, X - 11.5, 9 + b); L('#cfd8de', 2.2, X - 15.2, 13.4 + b, X - 12, 8.6 + b, X - 7, 7 + b);
      B(X - 10, 15 + b, 7, 8.6, '#8a5a34'); B(X - 10, 19 + b, 7, 1.2, '#5f3b20'); B(X - 7.4, 18.2 + b, 2, 2.6, '#f2b233'); E(X - 6.6, 14 + b, 4, 2.1, '#d8c49a');
      arm(u, '#1f5a62', '#7a5230', 0);
      leg(u + 0.5, go ? -1.2 : -2.6, '#3c2f2c', '#2a1c16', '#9a8a68'); leg(u, go ? 1 : 2.2, '#5a463c', '#4a3020', '#d8c49a');
      PG('#2f8088', X - 5, 15.6 + b, X + 5, 15.6 + b, X + 5.6, 23.6 + b, X - 5.6, 23.6 + b); // gödəkçə
      B(X + 2, 17 + b, 1, 6, '#1f5a62'); B(X - 5.4, 21.6 + b, 11, 1.8, '#4a2c1a'); B(X + 1.6, 21.4 + b, 2.4, 2.2, '#f2b233');
      L('#5f3b20', 1.4, X - 3.4, 16.6 + b, X - 1.2, 21 + b);
      if (!lift) arm(u + 0.5, '#3a98a0', '#a06c3c', 0);
      B(hx - 5, 8 + h, 10, 8.6, '#f3c49a'); B(hx + 4.6, 11.6 + h, 1.8, 2, '#e0a478'); B(hx + 2, 14.6 + h, 2.6, 1, '#9a4a32');
      PG('#c93a2c', X - 5.6, 15 + b, X + 6.4, 15 + b, X + 5, 17.6 + b, X + 1.4, 20.6 + b, X - 3, 17.8 + b); // boyun yaylığı
      B(X - 2, 16 + b, 1, 1, '#ffe2c8'); B(X + 1, 17 + b, 1, 1, '#ffe2c8'); B(X + 4, 16 + b, 1, 1, '#ffe2c8');
      B(hx - 5.4, 10 + h, 10, 1.6, '#3a241a'); // eynək
      for (const [x, r] of [[hx + 3.6, 2.8], [hx - 1.9, 2.5]]) { D(x, 11 + h, r, '#4a2c1a'); D(x, 11 + h, r - 1, i === 1 && !go ? '#2f6f78' : '#7ff0f0'); B(x - 1, 10 + h, 1, 1, '#ffffff'); }
      a.fillStyle = '#f2b233'; a.beginPath(); a.ellipse(hx - 0.4, 8 + h, 7, 6.6, 0, Math.PI, 0); a.fill(); // dəbilqə
      B(hx - 1.4, 1.6 + h, 2, 5, '#ffdc85'); B(hx - 7.8, 6.8 + h, 16.4, 1.7, '#b87818');
      D(hx + 5.4, 4.8 + h, 2.7, '#8a5a12'); D(hx + 6.2, 4.8 + h, 1.8, '#fffbe0');
      if (lift) arm(0, '#3a98a0', '#a06c3c', lift);
    }),
    bomb: i => art('bomb' + i, 26, 28, () => {
      const r = [5.5, 7.5, 10][i], y = 26 - r;
      B(11, y - r - 2, 4, 3, '#8d8690'); D(13, y, r, '#2d2a38'); D(13 - r * 0.25, y - r * 0.25, r * 0.55, '#45415a'); D(13 - r * 0.4, y - r * 0.42, r * 0.2, '#dfe6ff');
    }),
    nozzle: () => art('nozzle', 12, 9, () => { B(1, 2, 7, 5, '#d9a441'); B(7, 1, 3, 7, '#8a5a12'); }),
    // Qəsəbənin 5 evi, hərəsi öz sakininə görə: tir ev, anbarlı ev, daş qala, saatlı ev, böyük malikanə.
    // Kətan 64×88, evin oturacağı y = 86. LIT gecə yanan yerləri saxlayır
    house: i => { const was = lit; lit = LIT[i] || (LIT[i] = []); const c = art('house' + i, 64, 88, HOMES[i]); lit = was; return c; },
    LIT, SMOKE: [[45, 32], [18, 14], null, [52, 28], [47, 26]], // bacanın ağzı
    // saatlı evin siferblatı: f 0..47, dəqiqə əqrəbi hər 12 kadrda bir dövr vurur
    clock: f => art('clock' + f, 17, 17, () => clock(8.5, 8.5, f)),
    // sakin: s 0..4, f addım 0..1
    folk: (s, f) => art('folk' + s + f, 12, 15, () => {
      const c = ['#c4513a', '#4f6fa8', '#8a7a86', '#d8a53a', '#5f8f4a'][s];
      B(4, 11, 1.6, 3, '#3a2a22'); B(f ? 7 : 6, 11, 1.6, 3, '#3a2a22'); B(3, 6, 6, 5.4, c); B(3, 9, 6, 1, 'rgba(0,0,0,.3)');
      B(3.5, 2, 5, 4, '#f0c09a'); B(3, 1, 6, 2, ['#5a3020', '#e8d29a', '#6d6676', '#8a4a20', '#2c1c14'][s]); B(7, 3.4, 1, 1, '#1a100c');
    }),
    fence: () => art('fence', 24, 11, () => { for (const y of [4, 7]) B(1, y, 22, 1.4, '#c99a66'); for (let x = 2; x < 23; x += 5) { B(x, 2, 2, 8, '#a8743f'); B(x, 1, 2, 1, '#e0b27a'); } }),
    plot: () => art('plot', 24, 18, () => { B(11, 7, 2, 10, '#8a5a34'); B(4, 1, 16, 8, '#d8b07a'); B(5, 2, 14, 1, '#f0d8a8'); L('#7d4a2a', 1.6, 9, 7, 14, 3); B(12, 2, 4, 2, '#6d6676'); }), // boş sahə
    gear: f => art('gear' + f, 16, 16, () => { for (let k = 0; k < 8; k++) { const q = (k + f / 6) * Math.PI / 4; L('#c98a2a', 2.4, 8, 8, 8 + Math.cos(q) * 6, 8 + Math.sin(q) * 6); } D(8, 8, 4.8, '#e8ac34'); D(8, 8, 2, '#4a2c1a'); }),
    pine: ([hi, mid, lo], n) => art('pine' + mid + n, 26, 40, () => { B(11.5, 32, 3, 7, '#6a4428'); for (let k = 0; k < 3 + n; k++) { const y = 30 - k * 7, w = 11 - k * 2.4; PG(mid, 13 - w, y + 4, 13, y - 8, 13 + w, y + 4); PG(lo, 13 + 1, y + 4, 13, y - 8, 13 + w, y + 4); L(hi, 1, 13 - w + 2, y + 2, 12, y - 5); } }),
    bush: ([hi, mid, lo]) => art('bush' + mid, 18, 12, () => { D(6, 8, 4.4, mid); D(12, 8, 4, lo); D(9, 6, 4.4, mid); B(6, 4, 3, 1, hi); B(4, 7, 2, 1, hi); }),
    crystal: c => art('crystal' + c, 24, 32, () => { PG(c, 12, 1, 22, 11, 18, 27, 12, 31, 6, 27, 2, 11); PG('rgba(255,255,255,.45)', 12, 1, 12, 31, 6, 27, 2, 11); }),
    gem: id => { // nadir filiz
      const o = ORES[ITEMS[id].ore];
      return art('gem' + id, 26, 24, () => { PG(rgb(o.color), 6, 1, 20, 1, 25, 8, 13, 23, 1, 8); PG(rgb(o.hi), 6, 1, 13, 1, 10, 8, 1, 8); PG(rgb(o.color, 0.68), 13, 23, 25, 8, 16, 8); B(8, 3, 3, 2, '#ffffff'); });
    },
    petal: on => art('petal' + (on ? 1 : 0), 26, 17, () => { PG(on ? '#ff8a5a' : '#4b5a62', 1, 8.5, 9, 1, 19, 2, 25, 8.5, 19, 15, 9, 16); if (on) PG('#ffd08a', 3, 8.5, 10, 4, 18, 8.5, 10, 11); }),
    core: () => art('core', 20, 20, () => { D(10, 10, 9, '#ffd25a'); D(8, 8, 5, '#fff0b0'); }),
    bulb: hot => art('bulb' + (hot ? 1 : 0), 18, 18, () => { D(9, 9, 8, '#8d8690'); D(9, 9, 6, hot ? '#ff4a2a' : '#f7a03a'); D(7, 7, 2, '#ffe8c8'); }),
    // giriş hədiyyələri
    coins: n => art('coins' + n, 36, 34, () => {
      const pile = (x, h) => { for (let k = 0; k < h; k++) { const X = x + (k % 2) * 0.8, y = 28 - k * 4; E(X, y + 1.6, 6.4, 3.2, '#8a5410'); E(X, y, 6.4, 3.2, '#f7b63c'); if (k === h - 1) { E(X, y, 4.2, 1.9, '#ffdf7a'); E(X - 1, y - 0.5, 1.8, 0.8, '#fff6cf'); } else B(X - 4, y + 1.4, 2, 1, '#ffdf7a'); } };
      if (n) { pile(9, 5); pile(27, 4); pile(18, 3); } else { pile(12, 3); pile(24, 2); }
      const x = n ? 26 : 26, y = n ? 7 : 12; D(x, y, 5.6, '#8a5410'); D(x, y - 0.4, 5, '#ffd25a'); D(x, y - 0.4, 3.4, '#f7b63c'); B(x - 0.8, y - 3, 1.8, 5, '#fff6cf');
    }),
    present: () => art('present', 40, 38, () => {
      B(5, 17, 30, 19, '#c9364a'); B(5, 17, 6, 19, '#e8606a'); B(29, 17, 6, 19, '#9a2438'); B(17, 17, 6, 19, '#ffd25a'); B(17, 17, 2, 19, '#fff0b0');
      B(3, 11, 34, 7, '#e2495a'); B(3, 11, 34, 2, '#ff8a8a'); B(3, 16.4, 34, 1.6, '#9a2438'); B(16, 11, 8, 7, '#ffd25a'); B(16, 11, 3, 7, '#fff0b0');
      PG('#f7b63c', 20, 11, 9, 2, 6, 6, 9, 11); PG('#f7b63c', 20, 11, 31, 2, 34, 6, 31, 11); PG('#a86c14', 17, 10.4, 11, 5, 9.4, 7, 11, 10); PG('#a86c14', 23, 10.4, 29, 5, 30.6, 7, 29, 10); D(20, 9.6, 3, '#ffe08a');
    }),
    // alət panelinin ikonları
    tool: id => art('tool' + id, 22, 20, () => {
      if (id === 'dynamite') {
        D(10, 12, 7, '#2d2a38'); D(8, 10, 3.6, '#45415a'); B(6, 7, 2, 2, '#dfe6ff'); B(12, 3, 4, 4, '#8d8690');
        L('#d8c49a', 1.6, 15, 4, 17, 2, 19, 3); B(18, 2, 3, 3, '#ffb03a');
      } else if (id === 'pipe') {
        L('#4f8a3a', 4, 3, 5, 10, 3, 14, 8, 8, 12, 6, 16, 13, 17); L('#9ad06a', 1.2, 3, 4, 10, 2.4, 13, 7, 7, 11.4);
        B(12, 14, 5, 6, '#d9a441'); B(16, 13, 3, 7, '#8a5a12');
      }
    }),
    potion: key => art('potion' + key, 26, 32, () => {
      const c = rgb(DQ.POTIONS[key].color), dark = '#2a1a24', wood = '#a86c3a';
      const sign = (y, x = 9.5) => SIGN[key].forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') B(x + i, y + j, 1, 1, dark); }));
      ({
        fuel() { B(5, 8, 16, 22, c); B(8, 3, 7, 6, c); B(16, 5, 6, 4, '#8a5a12'); sign(17); },
        hull() { PG(c, 13, 31, 3, 20, 3, 9, 13, 5, 23, 9, 23, 20); sign(13); },
        speed() { PG(c, 15, 4, 5, 19, 12, 19, 9, 31, 21, 15, 14, 15, 18, 4); },
        cargo() { B(3, 12, 20, 18, c); B(8, 7, 10, 6, '#7d5230'); sign(17); },
        magnet() { D(13, 19, 11, c); B(9, 6, 8, 13, dark); D(13, 19, 4.4, dark); B(2, 5, 7, 5, '#f2f6f8'); B(17, 5, 7, 5, '#f2f6f8'); B(2, 9, 7, 10, c); B(17, 9, 7, 10, c); },
        cooling() { PG(c, 13, 4, 22, 11, 22, 24, 13, 31, 4, 24, 4, 11); sign(13); },
        calm() { D(13, 21, 9.6, c); PG(c, 13, 4, 5, 18, 21, 18); sign(17); },
        patience() { PG(c, 4, 5, 22, 5, 14, 18, 22, 30, 4, 30, 12, 18); B(3, 3, 20, 3, wood); B(3, 29, 20, 3, wood); },
        glow() { for (let k = 0; k < 5; k++) { const q = k / 5 * TAU - Math.PI / 2, P = (r, o) => [13 + Math.cos(q + o) * r, 18 + Math.sin(q + o) * r]; PG(c, ...P(13, 0), ...P(7, 0.9), ...P(7, -0.9)); } D(13, 18, 7, c); sign(15); },
        reserve() { B(4, 13, 18, 17, c); a.strokeStyle = '#b9b4c2'; a.lineWidth = 3; a.beginPath(); a.arc(13, 13, 6, Math.PI, 0); a.stroke(); B(11, 18, 4, 7, dark); },
      })[key]();
      B(7, 14, 2, 5, 'rgba(255,255,255,.75)');
    }),
  };
  const HOMES = [
    () => { // 0: tir ev, qırmızı kirəmit, daş baca
      stones(42, 34, 7, 24, STONE); B(41, 33, 9, 2, '#6d6466');
      logs(12, 62, 40, 20, PINE); stones(11, 82, 42, 4, STONE);
      roof(32, 42, 60, 13, 25, RED);
      door(18, 70, 8, 14, '#8a4a2a', '#5f2f1a'); lamp(29, 70); win(36, 68, 9, 7, BEAM, '#3f7a6a', ['#ff6f5a', '#ffd25a', '#fff0d8']);
      B(14, 78, 2, 6, '#7d5230'); B(12, 76, 6, 2, '#a8703f'); // odun kötüyü
    },
    () => { // 1: iki mərtəbəli ev, yan tərəfində yük qaldıran dirək
      stones(16, 16, 6, 26, STONE); B(15, 15, 8, 2, '#6d6466');
      stones(18, 64, 28, 22, STONE);
      B(15, 42, 34, 22, WHITE); B(15, 42, 34, 2, BEAM); B(15, 62, 34, 2, BEAM); for (const x of [15, 25, 37, 47]) B(x, 42, 2, 22, BEAM);
      L(BEAM, 1.6, 17, 61, 24, 45); L(BEAM, 1.6, 47, 61, 40, 45);
      roof(32, 16, 40, 6, 22, SLATE);
      B(27, 24, 10, 12, WHITE); PG('#5f7199', 24, 25, 32, 17, 40, 25); win(29, 27, 6, 6, BEAM); // çardaq pəncərəsi
      win(28, 49, 8, 8, BEAM, '', ['#f7a6c0', '#ffd25a']);
      door(27, 71, 9, 14, '#4f6fa8', '#34496f'); lamp(22, 70); win(39, 71, 4, 6, BEAM);
      L('#7d5230', 2, 47, 44, 58, 42); L('#d8c49a', 1, 57, 43, 57, 60); D(57, 64, 4, '#c9a36a'); B(55, 60, 4, 1, '#7d5230');
    },
    () => { // 2: daş qala-ev, sivri dam, bayraq
      L('#7d5230', 1.4, 27, 12, 27, 2); PG('#dc4433', 27, 2, 37, 4.5, 27, 8);
      stones(17, 36, 20, 50, STONE); B(15, 40, 24, 3, '#6d6466');
      roof(27, 11, 36, 1, 16, OCHRE, 1.25);
      logs(38, 66, 16, 16, PINE); stones(37, 82, 18, 4, STONE); roof(44, 57, 64, 8, 13, OCHRE);
      win(24, 47, 6, 8, '#4a4048'); win(43, 69, 7, 6, BEAM, '', ['#fff0d8', '#9fb8ff']);
      B(22, 71, 10, 15, '#3a2418'); D(27, 71, 5, '#3a2418'); B(23, 72, 8, 14, '#7a4a2a'); D(27, 72, 4, '#7a4a2a'); B(26, 69, 1, 17, '#54301a'); B(29, 78, 1, 1, '#ffd25a'); lamp(33, 70);
      PG('#d2ccd2', 24, 59, 30, 59, 30, 63, 27, 66, 24, 63); B(26.4, 60, 1.2, 4, '#dc4433'); // qalxan
    },
    () => { // 3: saatlı ev: enli kərpic bina, pilləli fronton, ortada saat
      stones(49, 30, 7, 24, STONE); B(48, 29, 9, 2, '#6d6466');
      for (const [hw, y, h] of [[7, 21, 8], [13, 28, 8], [19, 35, 8], [25, 42, 44]]) { bricks(32 - hw, y, hw * 2, h); B(32 - hw - 1, y - 2, hw * 2 + 2, 2, WHITE); }
      B(7, 60, 50, 2, WHITE); stones(6, 82, 52, 4, STONE);
      L('#4a4048', 1.2, 32, 20, 32, 9); L('#ffd25a', 1.8, 24, 12, 38, 12); PG('#ffd25a', 37, 8, 44, 12, 37, 16); PG('#ffd25a', 20, 8.6, 25, 12, 20, 15.4); D(32, 12, 1.8, '#dc4433'); // külək oxu
      clock(32, 38, 10);
      win(13, 48, 8, 8, BEAM, '#3f6f8a', ['#ffd25a', '#fff0d8']); win(43, 48, 8, 8, BEAM, '#3f6f8a', ['#ffd25a', '#fff0d8']); win(28, 50, 8, 6, BEAM);
      door(27, 69, 10, 15, '#3f6f8a', '#284a5e'); lamp(23, 69); lamp(39, 69);
      for (let i = 0; i < 7; i++) B(22 + i * 3, 63, 3, 4, i & 1 ? '#f4ead5' : '#d8663f'); B(22, 67, 21, 1, 'rgba(0,0,0,.3)'); // qapının üstündə zolaqlı talvar
      win(11, 69, 8, 7, BEAM, '', ['#ff6f5a', '#ffd25a']); win(45, 69, 8, 7, BEAM, '', ['#ff6f5a', '#ffd25a']);
    },
    () => { // 4: malikanə, iki fronton, eyvan
      stones(44, 28, 7, 24, STONE); B(43, 27, 9, 2, '#6d6466');
      planks(8, 58, 48, 24, ['#e0a870', '#c08450', '#8f5d34']); stones(7, 82, 50, 4, STONE);
      roof(32, 36, 56, 16, 29, MOSS);
      B(23, 42, 18, 18, WHITE); for (const x of [23, 39]) B(x, 42, 2, 18, BEAM); PG('#5f8f4a', 19, 44, 32, 31, 45, 44); PG(WHITE, 26, 43, 32, 37, 38, 43); D(32, 41, 1.6, '#ffd25a');
      win(28, 47, 8, 8, BEAM, '', ['#ff6f5a', '#ffd25a', '#f7a6c0']);
      B(20, 60, 24, 2, BEAM); for (let x = 21; x < 44; x += 4) B(x, 57, 1, 4, '#f0d8a8'); B(20, 56.4, 24, 1, '#f0d8a8'); // eyvan
      door(27, 69, 10, 15, '#6a3a5a', '#452339'); lamp(23, 69); lamp(39, 69); win(12, 67, 7, 7, BEAM, '', ['#ffd25a', '#fff0d8']); win(45, 67, 7, 7, BEAM, '', ['#ffd25a', '#fff0d8']);
    },
  ];
  const SIGN = {
    fuel: ['...#...', '..###..', '..###..', '.#####.', '.#####.', '.#####.', '..###..'],
    hull: ['.......', '.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
    cargo: ['.......', '.#.#.#.', '#######', '#.....#', '#######', '#.....#', '#######'],
    cooling: ['...#...', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '...#...'],
    calm: ['.......', '.##..##', '#..##..', '.......', '.##..##', '#..##..', '.......'],
    glow: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
  };

  // Şəkli <img> kimi: düymələr və siyahılar üçün
  const urls = {};
  Art.img = (key, c, cls = '') => `<img class="px ${cls}" src="${urls[key] || (urls[key] = c.toDataURL())}" alt="">`;
  // İkon sətirlərindən kətan
  Art.icon = name => {
    const key = 'ico' + name;
    let c = cache.get(key);
    if (!c) {
      const [pal, rows] = DQ.ICONS[name], all = Object.assign({ '#': '#f4e3c1', o: '#f7b63c', k: '#1a100c', w: '#fff6df' }, pal);
      c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
      const g = c.getContext('2d');
      rows.forEach((r, y) => [...r].forEach((z, x) => { if (z !== '.') { g.fillStyle = all[z]; g.fillRect(x, y, 1, 1); } }));
      cache.set(key, c);
    }
    return c;
  };

  Art.rgb = rgb;
  Art.pen = { art, live, D, E, B, PG, L, lerp, ctx: () => a };
})(globalThis.DQ = globalThis.DQ || {});
