// Piksel şəkillər: insan, bomba, soxulcan, maşınlar, evlər, iksirlər, alətlər. Hamısı kodla bir dəfə çəkilib saxlanılır.
(function (DQ) {
  'use strict';
  const { ORES, ITEMS, hash2 } = DQ, TAU = Math.PI * 2;
  const rgb = (c, k = 1) => `rgb(${c.map(v => Math.min(255, v * k) | 0).join(',')})`;
  const cache = new Map();
  let a; // hazırda çəkilən şəklin kətanı

  // Fiqurlarla çəkilir, sonra təmiz piksel, işıq və tünd kontur alır
  function art(key, w, h, draw) {
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = w; c.height = h;
    const was = a;
    a = c.getContext('2d', { willReadFrequently: true }); draw();
    const im = a.getImageData(0, 0, w, h), d = im.data, s = d.slice();
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 110;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (on(x, y)) {
        const f = !on(x, y - 1) || !on(x - 1, y) ? 1.28 : !on(x, y + 1) || !on(x + 1, y) ? 0.7 : 1;
        for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, s[i + k] * f + (f > 1 ? 14 : 0));
        d[i + 3] = 255;
      } else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) { d[i] = 18; d[i + 1] = 11; d[i + 2] = 9; d[i + 3] = 255; } else d[i + 3] = 0;
    }
    a.putImageData(im, 0, 0);
    a = was; cache.set(key, c);
    return c;
  }
  const D = (x, y, r, c) => { a.fillStyle = c; a.beginPath(); a.arc(x, y, r, 0, TAU); a.fill(); };
  const E = (x, y, rx, ry, c) => { a.fillStyle = c; a.beginPath(); a.ellipse(x, y, rx, ry, 0, 0, TAU); a.fill(); };
  const B = (x, y, w, h, c) => { a.fillStyle = c; a.fillRect(x, y, w, h); };
  const path = p => { a.beginPath(); for (let i = 0; i < p.length; i += 2) a[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); };
  const PG = (c, ...p) => { a.fillStyle = c; path(p); a.closePath(); a.fill(); };
  const L = (c, w, ...p) => { a.strokeStyle = c; a.lineWidth = w; a.lineCap = a.lineJoin = 'round'; path(p); a.stroke(); };

  const Art = DQ.Art = {
    // f: addımın fazası 0..3, 4 = durur
    man: f => art('man' + f, 20, 26, () => {
      const st = [3.4, 0, -3.4, 0][f] || 0, y = f === 1 || f === 3 ? 1 : 0, blue = '#2f5f9e', skin = '#f2c9a0', coat = '#e2703a';
      L('#24487a', 3, 10, 16 - y, 10 - st, 23); L(blue, 3, 10, 16 - y, 10 + st, 23);
      B(8.5 - st, 22, 4, 2, '#2a1c16'); B(8.5 + st, 22, 4, 2, '#3a271d');
      L(coat, 2.6, 9, 11 - y, 8 - st, 15); B(6, 9 - y, 8, 8, coat); B(7, 11 - y, 6, 6, blue);
      B(7, 9 - y, 1.6, 3, blue); B(11, 9 - y, 1.6, 3, blue);
      L('#f08a4c', 2.6, 11, 11 - y, 12 + st, 15); D(12 + st, 15.6, 1.4, skin);
      B(7, 4 - y, 7, 5, skin); B(12, 5 - y, 1, 2, '#1a100c'); B(9, 7 - y, 5, 2, '#6a3c20');
      B(6, 1 - y, 8, 3, '#f7b63c'); B(7, 0 - y, 6, 1, '#f7b63c'); B(5, 4 - y, 11, 1, '#b87818'); B(13, 1 - y, 2, 2, '#fffbe0');
    }),
    bomb: i => art('bomb' + i, 26, 28, () => {
      const r = [5.5, 7.5, 10][i], y = 26 - r;
      B(11, y - r - 2, 4, 3, '#8d8690'); D(13, y, r, '#2d2a38'); D(13 - r * 0.25, y - r * 0.25, r * 0.55, '#45415a'); D(13 - r * 0.4, y - r * 0.42, r * 0.2, '#dfe6ff');
    }),
    nozzle: () => art('nozzle', 12, 9, () => { B(1, 2, 7, 5, '#d9a441'); B(7, 1, 3, 7, '#8a5a12'); }),
    // soxulcan: bədən halqası və ağız
    seg: r => art('seg' + r, r * 2 + 4, r * 2 + 4, () => { const c = r + 2; D(c, c, r, '#b86a4c'); E(c, c + r * 0.45, r * 0.8, r * 0.5, '#e7b288'); L('#8a4532', 1.6, c - r * 0.2, c - r, c + r * 0.15, c, c - r * 0.2, c + r); }),
    maw: o => art('maw' + o, 38, 38, () => {
      D(19, 19, 15, '#c9755a'); D(19, 19, 12.5, '#7a3428'); D(20, 19, 8 + o * 3, '#2a0c10');
      for (let i = 0; i < 12; i++) {
        const q = i / 12 * TAU, r = 9 + o * 3;
        PG('#fff2d8', 20 + Math.cos(q - 0.2) * r, 19 + Math.sin(q - 0.2) * r, 20 + Math.cos(q + 0.2) * r, 19 + Math.sin(q + 0.2) * r, 20 + Math.cos(q) * (r - 5), 19 + Math.sin(q) * (r - 5));
      }
      D(20, 19, 3, '#e2374a');
    }),
    // fabrik
    bin: () => art('bin', 30, 22, () => { B(2, 4, 26, 17, '#b07a48'); for (const y of [8, 13, 18]) B(2, y, 26, 1, '#7d5230'); B(4, 4, 3, 17, '#7d5230'); B(23, 4, 3, 17, '#7d5230'); }),
    wheel: (r, f, c = '#8d8690') => art('wheel' + r + ':' + f + c, r * 2 + 4, r * 2 + 4, () => {
      const o = r + 2; D(o, o, r, c); D(o, o, r - 1.8, '#2b2630');
      for (let i = 0; i < 3; i++) { const q = i / 3 * Math.PI + f * Math.PI / 12, x = Math.cos(q) * (r - 1), y = Math.sin(q) * (r - 1); L(c, 1.4, o - x, o - y, o + x, o + y); }
      D(o, o, 1.6, '#f7b63c');
    }),
    rig: () => art('rig', 68, 74, () => {
      for (const [x0, x1] of [[4, 28], [64, 40]]) L('#d9603a', 3, x0, 72, x1, 4);
      for (let i = 0; i < 5; i++) {
        const y = 68 - i * 14, y2 = y - 14, w = (y - 4) / 68 * 24 + 6, w2 = (y2 - 4) / 68 * 24 + 6;
        L('#f0956a', 1.8, 34 - w, y, 34 + w, y);
        if (i < 4) { L('#a5482a', 1.6, 34 - w, y, 34 + w2, y2); L('#a5482a', 1.6, 34 + w, y, 34 - w2, y2); }
      }
      B(24, 1, 20, 5, '#f7b63c');
    }),
    bit: f => art('bit' + f, 14, 14, () => { PG('#c3ced6', 1, 1, 13, 1, 7, 13); for (let i = 0; i < 3; i++) L('#5f6b78', 1.6, 2 + i * 2, 3 + i * 3 + f, 12 - i * 2, 1 + i * 3 + f); }),
    lump: id => { const o = ORES[ITEMS[id].ore]; return art('lump' + id, 9, 8, () => { E(4.5, 4, 3.6, 2.8, rgb(o.color)); B(3, 2, 2, 1, rgb(o.hi)); }); },
    // qəsəbə: 5 taxta ev
    house: i => art('house' + i, 24, 32, () => {
      const [w, h] = Art.HOUSE[i], x = 12 - w / 2, y = 31 - h;
      B(x, y, w, h, '#a8703f'); for (let j = y + 2; j < 31; j += 2) B(x, j, w, 1, '#8a5730');
      B(x + w - 5, y - 9, 3, 6, '#7d7684');
      PG(['#b8432f', '#3f7a8a', '#c98a2a', '#7a4a8a', '#4f8a3a'][i], x - 2, y + 0.5, 12, y - 8, x + w + 2, y + 0.5);
      B(x + 2, 26, 3, 5, '#4a2c1a'); B(x + w - 5, y + 3, 3, 3, '#2a3a4a'); if (h > 10) B(x + 2, y + 3, 3, 3, '#2a3a4a');
    }),
    HOUSE: [[13, 9], [11, 12], [13, 8], [12, 11], [14, 10]], // en, hündürlük
    crystal: c => art('crystal' + c, 24, 32, () => { PG(c, 12, 1, 22, 11, 18, 27, 12, 31, 6, 27, 2, 11); PG('rgba(255,255,255,.45)', 12, 1, 12, 31, 6, 27, 2, 11); }),
    gem: id => { // nadir filiz
      const o = ORES[ITEMS[id].ore];
      return art('gem' + id, 26, 24, () => { PG(rgb(o.color), 6, 1, 20, 1, 25, 8, 13, 23, 1, 8); PG(rgb(o.hi), 6, 1, 13, 1, 10, 8, 1, 8); PG(rgb(o.color, 0.68), 13, 23, 25, 8, 16, 8); B(8, 3, 3, 2, '#ffffff'); });
    },
    petal: on => art('petal' + (on ? 1 : 0), 26, 17, () => { PG(on ? '#ff8a5a' : '#4b5a62', 1, 8.5, 9, 1, 19, 2, 25, 8.5, 19, 15, 9, 16); if (on) PG('#ffd08a', 3, 8.5, 10, 4, 18, 8.5, 10, 11); }),
    core: () => art('core', 20, 20, () => { D(10, 10, 9, '#ffd25a'); D(8, 8, 5, '#fff0b0'); }),
    bulb: hot => art('bulb' + (hot ? 1 : 0), 18, 18, () => { D(9, 9, 8, '#8d8690'); D(9, 9, 6, hot ? '#ff4a2a' : '#f7a03a'); D(7, 7, 2, '#ffe8c8'); }),
    // müştəri: 0 sakit, 1 narahat, 2 əsəbi
    face: m => art('face' + m, 40, 44, () => {
      const c = ['#f2c9a0', '#f0a888', '#e8705a'][m], b = m * 1.6, dark = '#1a100c';
      B(8, 34, 24, 10, '#2f86dc'); D(20, 23, 12, c); B(6, 11, 28, 4, '#f7b63c'); E(20, 11, 11, 7, '#f7b63c');
      L('#4a2a1a', 2, 11, 19 - (m ? 1 : 0), 17, 19 + b); L('#4a2a1a', 2, 29, 19 - (m ? 1 : 0), 23, 19 + b);
      B(13, 22, 3, 3, dark); B(24, 22, 3, 3, dark);
      if (m < 1) L('#8a3a2a', 1.6, 16, 30, 24, 30);
      else if (m < 2) L('#8a3a2a', 1.8, 15, 31, 20, 29, 25, 31);
      else { E(20, 30, 5, 3.4, '#4a1414'); B(16, 28, 8, 1, '#ffffff'); }
    }),
    // alət panelinin ikonları
    tool: id => art('tool' + id, 22, 20, () => {
      if (id === 'dynamite') {
        D(10, 12, 7, '#2d2a38'); D(8, 10, 3.6, '#45415a'); B(6, 7, 2, 2, '#dfe6ff'); B(12, 3, 4, 4, '#8d8690');
        L('#d8c49a', 1.6, 15, 4, 17, 2, 19, 3); B(18, 2, 3, 3, '#ffb03a');
      } else if (id === 'pipe') {
        L('#4f8a3a', 4, 3, 5, 10, 3, 14, 8, 8, 12, 6, 16, 13, 17); L('#9ad06a', 1.2, 3, 4, 10, 2.4, 13, 7, 7, 11.4);
        B(12, 14, 5, 6, '#d9a441'); B(16, 13, 3, 7, '#8a5a12');
      } else if (id === 'conveyor') {
        B(1, 8, 20, 9, '#4a4450'); for (const x of [5, 11, 17]) D(x, 12.5, 3, '#b9b4c2'); E(7, 5, 3.6, 2.8, '#d6703a'); E(15, 5, 3.6, 2.8, '#d8ccc0');
      } else {
        L('#d9603a', 2, 4, 17, 9.5, 2); L('#d9603a', 2, 18, 17, 12.5, 2); L('#f0956a', 1.4, 6, 12, 16, 12); L('#f0956a', 1.4, 8, 6, 14, 6);
        B(8, 0, 6, 3, '#f7b63c'); B(10, 4, 2, 11, '#d2ccd2'); PG('#c3ced6', 7, 14, 15, 14, 11, 20);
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

  // Üst-üstə yığılmış filiz: yerləri sabitdir ki, titrəməsin
  Art.heap = (n, w) => Array.from({ length: n }, (_, i) => [(hash2(i, 1, 6) - 0.5) * w * (1 - i / 26), -i * 0.32]);
  Art.rgb = rgb;
})(globalThis.DQ = globalThis.DQ || {});
