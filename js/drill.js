// Qazıcının görünüşü: "Çiçək turbin". Vahid: 1 = qazıcının radiusu, +x = irəli.
// Mərhələ qazma səviyyəsindən asılıdır (DQ.DRILL_LV), hissələr isə alınan təkmilləşdirmələrdən.
(function (DQ) {
  'use strict';
  const TAU = Math.PI * 2;

  // Pərlərin metalı oyundakı filizlərin sırasını izləyir
  // heat: sərt daşda nə qədər qızır
  const LOOKS = [
    { heat: 1, dark: '#573023', base: '#94563a', light: '#c08258', edge: '#d9b394', hull: '#b98434', hullD: '#7a5222', hullL: '#dcae58', trim: '#8a4a30', glass: '#9cc9c4', flame: ['#e8742a', '#ffd27a'] },
    { heat: 1, dark: '#7a3a20', base: '#cf7440', light: '#f5ab72', edge: '#ffdcb8', hull: '#efa22c', hullD: '#a5641a', hullL: '#ffce6e', trim: '#cf7440', glass: '#7fe3ea', flame: ['#ff8a2a', '#ffe08a'] },
    { heat: 1, dark: '#46515d', base: '#8b99a6', light: '#cbd7df', edge: '#ffffff', hull: '#f7b63c', hullD: '#a86c1a', hullL: '#ffdd86', trim: '#2b2422', glass: '#7fe3ea', flame: ['#ff8a2a', '#fff0b0'] },
    { heat: 0.8, dark: '#8a5512', base: '#e3a628', light: '#ffdc6c', edge: '#ff3f66', hull: '#b5303c', hullD: '#6e1826', hullL: '#e46460', trim: '#ffcf4a', glass: '#ffe9a8', flame: ['#ff4a3a', '#ffd27a'] },
    { heat: 0.5, dark: '#1d5a5a', base: '#46b39f', light: '#9cf0dc', edge: '#e8ffff', hull: '#dfe8ea', hullD: '#8398a0', hullL: '#ffffff', trim: '#35c4b4', glass: '#2f7fd6', flame: ['#3ac8ff', '#e0fbff'] },
    { heat: 0.4, dark: '#4b1a80', base: '#b24bf2', light: '#eda6ff', edge: '#ffffff', hull: '#2c1c4a', hullD: '#150c28', hullL: '#5a3f8c', trim: '#ff6cf0', glass: '#ffb8ff', flame: ['#c04bff', '#ffd6ff'], glow: true },
  ];
  // Hər mərhələnin ləçək sıraları: say, başlanğıc, uc, en, burulma, kənar, istiqamət, sürüşmə, rəng
  const ROWS = [
    [{ n: 3, r0: 0.4, r1: 1.12, w: 0.36, tw: 0, edge: 0, dir: 1 }],
    [{ n: 4, r0: 0.4, r1: 1.18, w: 0.36, tw: 0.1, edge: 0, dir: 1 }],
    [{ n: 5, r0: 0.4, r1: 1.24, w: 0.34, tw: 0.16, edge: 0.16, dir: 1 }],
    [{ n: 6, r0: 0.4, r1: 1.28, w: 0.32, tw: 0.14, edge: 0.18, dir: 1 },
      { n: 6, r0: 0.4, r1: 0.94, w: 0.2, tw: -0.08, edge: 0, dir: -1, off: 0.5, col: { base: '#b03048', light: '#f0667c', dark: '#5c1424' } }],
    [{ n: 8, r0: 0.45, r1: 1.32, w: 0.23, tw: 0.2, edge: 0.22, dir: 1 }],
    [{ n: 10, r0: 0.55, r1: 1.34, w: 0.18, tw: 0.22, edge: 0.2, dir: 1 },
      { n: 5, r0: 0.5, r1: 0.95, w: 0.14, tw: -0.12, edge: 0, dir: -1, col: { base: '#ff6cf0', light: '#ffd0ff', dark: '#8a2a9a' } }],
  ];

  // Hissələrin rəngi mərhələ ilə dəyişir: [tünd, əsas, işıqlı]
  const METAL = [['#4d4852', '#8d8690', '#d2ccd2'], ['#7a3f1f', '#cf7a42', '#ffc498'], ['#8a5a12', '#f0b030', '#ffe894'], ['#1d5a6a', '#3fb4c4', '#b4f6f4'], ['#5a2490', '#b45cf0', '#f0c0ff']];
  const TANK = [['#2f5a1c', '#5f9c34', '#c4ee8c'], ['#14606a', '#2fa8b0', '#a8f4f0'], ['#1c4a9a', '#3f86e8', '#b8dcff'], ['#8a4a10', '#f0922a', '#ffdc8c'], ['#5a2490', '#b45cf0', '#f0c0ff']];
  const WOOD = [['#5a3820', '#b07a48', '#dcae78'], ...METAL.slice(0, 1), ...METAL.slice(2)];
  const TIP = ['#dfe8ee', '#ffd25a', '#ff4a6a', '#4aa8ff', '#7dffb0', '#ff9cf8']; // qazma ucunun örtüyü
  const GEMS = ['#e98a52', '#ffd25a', '#7fe3ea', '#ff6a86'];
  const stage = (list, lv, each) => list[Math.min(list.length - 1, Math.floor((lv - 1) / each))];

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const memo = new Map();
  function mix(a, b, t) {
    t = Math.round(Math.max(0, Math.min(1, t)) * 16) / 16;
    if (!t) return a;
    const key = a + b + t;
    if (!memo.has(key)) {
      const p = rgb(a), q = rgb(b);
      memo.set(key, '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''));
    }
    return memo.get(key);
  }
  // Qızma: tünd narıncıdan ağ-sarıya, uclar daha isti
  const hot = (p, heat) => ({
    dark: mix(p.dark, '#8a1f0a', heat * 0.9), base: mix(p.base, '#ff5418', heat * 0.95),
    light: mix(p.light, '#ffb03a', heat), edge: mix(p.edge || '#ffffff', '#fff3b8', heat),
  });

  const spr = document.createElement('canvas');
  const g = spr.getContext('2d', { willReadFrequently: true });
  const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const ring = (r0, r1, a0, a1, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r1, a0, a1); g.arc(0, 0, r0, a1, a0, true); g.closePath(); g.fill(); };
  const pill = (x0, x1, y, r, c) => { g.strokeStyle = c; g.lineWidth = r * 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); };
  const at = (a, fn) => { g.save(); g.rotate(a); fn(); g.restore(); };

  function petal(p, r0, r1, w, twist, edge) {
    const path = half => {
      const m = r0 + (r1 - r0) * 0.55;
      g.beginPath(); g.moveTo(r0, -w * 0.45);
      g.quadraticCurveTo(m, -w * 1.5, r1, twist);
      if (half) g.quadraticCurveTo(m, 0, r0, 0); else g.quadraticCurveTo(m + 0.08, w * 1.5, r0, w * 0.45);
      g.closePath();
    };
    g.fillStyle = p.base; path(false); g.fill();
    g.fillStyle = p.light; path(true); g.fill();
    if (edge) { g.save(); path(false); g.clip(); ring(r1 - edge, r1 + 0.3, -1, 1, p.edge); g.restore(); }
    rect(r0, -0.03, (r1 - r0) * 0.6, 0.06, p.dark);
  }

  function petals(p, o) {
    const len = (0.62 + 0.38 * o.open) * o.grow, wide = 0.7 + 0.3 * o.open, lv = o.up.power | 0;
    const tip = lv ? Object.assign({}, p, { edge: stage(TIP, lv, 3) }) : p, coat = lv ? 0.17 + (lv - 1) % 3 * 0.08 : 0;
    ROWS[o.tier].forEach((row, k) => {
      const col = hot(row.col || tip, o.heat);
      for (let i = 0; i < row.n; i++) {
        at(row.dir * o.spin + (i + (row.off || 0)) / row.n * TAU, () => petal(col, row.r0, row.r0 + (row.r1 - row.r0) * len, row.w * wide, row.tw, k ? row.edge : coat || row.edge));
      }
    });
  }

  // Mühərrik: hər 3 səviyyədə bir soplo artır, arada soplolar uzanır və halqalanır
  function thrusters(p, o) {
    const lv = o.up.engine | 0, n = lv ? 2 + Math.min(3, Math.floor((lv - 1) / 3)) : 1, k = lv ? (lv - 1) % 3 : 0;
    const gap = Math.min(0.32, 0.96 / n), h = gap * 0.42, x = -0.62, end = x - 0.2 - k * 0.07, c = lv ? stage(METAL, lv, 3) : METAL[0];
    for (let i = 0; i < n; i++) {
      const y = (i - (n - 1) / 2) * gap;
      if (o.thrust) {
        const f = 0.2 + lv * 0.022 + Math.random() * 0.14;
        rect(end - f, y - h * 0.7, f + 0.05, h * 1.4, p.flame[0]); rect(end - f * 0.55, y - h * 0.35, f * 0.55 + 0.05, h * 0.7, p.flame[1]);
      }
      rect(end - 0.04, y - h - 0.03, 0.78 + end + 0.3, h * 2 + 0.06, '#1a100c'); rect(end, y - h, 0.76 + end + 0.3, h * 2, c[1]);
      rect(end, y - h, 0.09, h * 2, c[2]); if (k > 1) rect(end + 0.15, y - h, 0.06, h * 2, c[2]);
    }
  }

  function hub(p, o) {
    const t = o.tier, r = 0.58, armor = o.up.armor | 0;
    const lx = Math.cos(-o.face - 2.3) * 0.07, ly = Math.sin(-o.face - 2.3) * 0.07; // işıq həmişə sol-yuxarıdan düşür
    disc(0, 0, r + 0.07, '#1a100c');
    if (armor) { // zireh: lövhələr çoxalır, qalınlaşır, hər ikinci səviyyədə pərçimlənir
      const n = armor < 3 ? 3 : armor < 7 ? 4 : 6, out = r + 0.1 + armor * 0.014, c = stage(METAL, armor, 2), step = TAU / n;
      for (let i = 0; i < n; i++) {
        const a = i * step + 0.25, b = a + step - 0.42 + n * 0.02;
        ring(r - 0.08, out + 0.04, a - 0.05, b + 0.05, '#1a100c'); ring(r - 0.08, out, a, b, c[1]); ring(out - 0.06, out, a, b, c[2]);
        if (armor % 2 === 0) for (const q of [a + 0.14, b - 0.14]) disc(Math.cos(q) * (r + 0.03), Math.sin(q) * (r + 0.03), 0.045, c[0]);
      }
    }
    disc(0, 0, r - (armor ? 0.06 : 0), p.hullD);
    disc(lx, ly, r - 0.09, p.hull);
    disc(lx * 2.4, ly * 2.4, r - 0.27, p.hullL);
    if (t === 0) { rect(-0.42, 0.1, 0.24, 0.2, p.trim); rect(-0.36, -0.38, 0.12, 0.12, p.trim); }
    else if (t === 1) ring(0.4, 0.48, 0, TAU, p.trim);
    else if (t === 2) for (let i = 0; i < 8; i++) ring(0.38, 0.5, i * TAU / 8, i * TAU / 8 + 0.4, p.trim);
    else if (t === 3) ring(0.42, 0.5, 0, TAU, p.trim);
    else if (t === 4) for (let i = 0; i < 6; i++) at(i * TAU / 6, () => rect(0.34, -0.035, 0.18, 0.07, p.trim));
    else { ring(0.43, 0.5, 0, TAU, p.trim); for (let i = 0; i < 3; i++) at(o.time * -2 + i * TAU / 3, () => rect(0.3, -0.04, 0.16, 0.08, '#ffffff')); }
    disc(0.13, 0, 0.27, '#1a100c'); disc(0.13, 0, 0.2, o.dead ? '#4a6468' : p.glass);
    if (!o.dead) rect(0.04, -0.13, 0.1, 0.1, '#f4ffff');
  }

  function parts(o) {
    const tank = o.up.tank | 0, magnet = o.up.magnet | 0, cargo = o.up.cargo | 0, light = o.up.light | 0;
    if (cargo) { // yük qutusu: içindəki filiz hər səviyyədə artır, 4 səviyyədən bir qutunun özü dəyişir
      const c = stage(WOOD, cargo, 4), n = (cargo - 1) % 4 + 1, h = 0.18 + cargo * 0.003, x = -0.6, w = 0.45;
      rect(x - 0.04, -h - 0.04, w + 0.08, h * 2 + 0.08, '#1a100c'); rect(x, -h, w, h * 2, c[1]); rect(x, -h, 0.05, h * 2, c[2]);
      rect(x + 0.08, -h + 0.05, w - 0.13, h * 2 - 0.1, '#2a1a14');
      for (let i = 0; i < n; i++) disc(x + (n < 3 ? 0.24 : 0.17 + (i >> 1) * 0.15), n < 2 ? 0 : i % 2 ? h * 0.38 : -h * 0.38, 0.078, GEMS[i]);
    }
    for (const s of [-1, 1]) {
      if (tank) { // çən: uzanır, üstündə halqalar artır, 4 səviyyədən bir rəngi dəyişir
        const c = stage(TANK, tank, 4), y = s * 0.43, r = 0.12 + tank * 0.0025, x0 = -0.32 - tank * 0.007, x1 = -0.06;
        pill(x0, x1, y, r + 0.06, '#1a100c'); pill(x0, x1, y, r, c[1]); pill(x0 + 0.02, x1 - 0.03, y - r * 0.3, r * 0.36, c[2]);
        for (let i = 0; i < (tank - 1) % 4; i++) rect(x0 + 0.02 + i * 0.13, y - r, 0.055, r * 2, '#ffd25a');
      }
      if (magnet) { // maqnit: böyüyür, dolaqları artır, 4-cüdən sonra elektrikləşir
        const y = s * 0.45, r = 0.095 + magnet * 0.009, x1 = 0.36 + magnet * 0.014, c = magnet > 3 ? ['#2a49c8', '#8fd4ff'] : ['#e2374a', '#ff9aa4'];
        pill(0.18, x1 + 0.13, y, r + 0.06, '#1a100c'); pill(0.2, x1, y, r, c[0]); rect(x1, y - r, 0.2, r * 2, '#f2f6f8');
        for (let i = 0; i < (magnet - 1) % 3 + 1; i++) rect(x1 - 0.06 - i * 0.1, y - r, 0.05, r * 2, magnet > 3 ? c[1] : '#ffb050');
        if (magnet > 3 && !o.dead && (o.time * 9 + s) % 3 < magnet - 3) rect(x1 + 0.22, y - 0.06 + Math.sin(o.time * 31) * 0.07, 0.1, 0.05, '#8fe8ff');
      }
    }
    // fənər: hər səviyyədə bir lampa artır, 3-dən sonra qabaqda ayrıca lampa tağı qurulur
    const lamp = (r, a, z) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; disc(x, y, z + 0.05, '#1a100c'); disc(x, y, z, o.dead ? '#8a7a50' : '#ffd95a'); if (!o.dead) disc(x, y, z * 0.55, '#fffbe0'); };
    const near = Math.min(3, light + 1), far = light + 1 - near;
    if (far) { ring(0.63, 0.82, -0.16 * far - 0.02, 0.16 * far + 0.02, '#1a100c'); ring(0.67, 0.78, -0.16 * far + 0.03, 0.16 * far - 0.03, METAL[0][1]); }
    for (let i = 0; i < near; i++) lamp(0.48, (i - (near - 1) / 2) * (near > 2 ? 0.52 : 0.7), near > 1 ? 0.12 : 0.1);
    for (let i = 0; i < far; i++) lamp(0.74, (i - (far - 1) / 2) * 0.32, 0.09);
  }

  // o: { tier, skin, R, face, spin, open, heat, grow, thrust, dead, time, up }
  // Qaytarır: hazır şəkil; bir xanası S pikseldir
  function sprite(o, S) {
    const p = Object.assign({}, LOOKS[o.tier], DQ.SKINS[o.skin]), n = Math.ceil(o.R * 3.2 * S / 2) * 2;
    if (spr.width !== n) { spr.width = n; spr.height = n; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n);
    g.translate(n / 2, n / 2); g.rotate(o.face); g.scale(S * o.R, S * o.R);
    petals(p, o); thrusters(p, o); hub(p, o); parts(o);

    // Təmiz piksel kənarı və tünd kontur
    const img = g.getImageData(0, 0, n, n), d = new Uint32Array(img.data.buffer), src = d.slice();
    const full = i => (src[i] >>> 24) > 120;
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
      const i = y * n + x;
      d[i] = full(i) ? src[i] | 0xff000000 : (full(i - 1) || full(i + 1) || full(i - n) || full(i + n)) ? LINE : 0;
    }
    shine(d, n, o.R * S);
    g.putImageData(img, 0, 0);
    return spr;
  }

  // Metal parıltısı: işıq həmişə sol-yuxarıdan düşür, qazıcı dönəndə də yerində qalır
  const LINE = 0xff0c101a; // konturun rəngi
  const LIT = [0xff5ad9ff, 0xffe0fbff]; // lampanın rəngləri: kölgə düşmür, özü işıq saçır
  function shine(d, n, r) {
    const src = d.slice(), gap = v => !v || v === LINE;
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
      const i = y * n + x, c = src[i];
      if (gap(c) || c === LIT[0] || c === LIT[1]) continue;
      const u = (x - n / 2) / r, v = (y - n / 2) / r, hub = u * u + v * v < 0.36;
      let k = 1 - (u * 0.55 + v * 0.8) * (hub ? 0.62 : 0.3);
      if (gap(src[i - n]) || gap(src[i - 1])) k += 0.42; else if (gap(src[i + n]) || gap(src[i + 1])) k -= 0.3;
      if (hub && (u + 0.2) ** 2 + (v + 0.27) ** 2 < 0.01) k += 0.7;
      k = Math.round(k * 7) / 7; // piksel üslubu: pilləli işıq
      const add = k > 1 ? (k - 1) * 70 : 0, m = Math.max(0, Math.min(k, 1.25));
      const lit = a => Math.min(255, a * m + add) | 0;
      d[i] = 0xff000000 | lit(c >> 16 & 255) << 16 | lit(c >> 8 & 255) << 8 | lit(c & 255);
    }
  }

  // Ekranda bir xana cell pikseldirsə: şəklin hər pikseli tam k ekran pikseli olur, heç yerdə əyilmir
  function draw(ctx, o, x, y, cell) {
    const k = Math.max(1, Math.floor(cell / 8)), s = sprite(o, cell / k), z = s.width * k;
    ctx.drawImage(s, Math.round(x - z / 2), Math.round(y - z / 2), z, z);
  }

  const bladeCount = tier => ROWS[tier].reduce((n, r) => n + r.n, 0);
  DQ.Drill = { LOOKS, sprite, draw, bladeCount };
})(globalThis.DQ = globalThis.DQ || {});
