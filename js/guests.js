// Müştərilər: 18 tip, hərəsinin öz geyimi, papağı və əşyası var. Mədənçi ilə eyni ölçüdə çəkilir.
// Renderer-in davamıdır: gəlir, gözləyir, sifarişi alıb gedir.
(function (DQ) {
  'use strict';
  const { SURF, Art } = DQ, { art, D, E, B, PG, L, lerp, ctx } = Art.pen, P = DQ.Renderer.prototype, TAU = Math.PI * 2;
  const { clamp, k01, io, back } = DQ.ease;

  // --- köməkçi fiqurlar ---
  const flush = c => '#' + [1, 3, 5].map((i, k) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.62 + [232, 74, 48][k] * 0.38).toString(16).padStart(2, '0')).join(''); // əsəbdən qızaran üz
  const half = (x, y, rx, ry, c) => { const a = ctx(); a.fillStyle = c; a.beginPath(); a.ellipse(x, y, rx, ry, 0, Math.PI, 0); a.fill(); }; // yarım dairə: papaq, saç
  const ring = (x, y, r, w, c) => { const a = ctx(); a.strokeStyle = c; a.lineWidth = w; a.beginPath(); a.arc(x, y, r, 0, TAU); a.stroke(); };
  const beard = (x, y, c, n) => PG(c, x - 5, y + 11.4, x - 3.4, y + 13.2, x + 5, y + 13, x + 5.4, y + 15.4, x + 2.4, y + 15.4 + n, x - 2.6, y + 14.6 + n, x - 5.4, y + 15);
  const stache = (x, y, c) => L(c, 1.7, x - 1, y + 14.2, x + 1.8, y + 13.2, x + 4.8, y + 14.2);
  const glasses = (x, y, c, lens) => { for (const q of [x - 0.4, x + 3.8]) { D(q, y + 11.4, 2.3, c); D(q, y + 11.4, 1.5, lens); B(q - 0.4, y + 10.6, 1, 1.8, '#1a100c'); } L(c, 0.9, x - 5, y + 11, x - 2, y + 11.2); };
  const FAIR = '#f3c49a', TAN = '#d9a06c', DARK = '#8f5c3c', PALE = '#f7d7b8', INK = '#1a100c', GOLD = '#ffd25a', STEEL = '#aab6c4';

  // Hər tip: rənglər və çəkən funksiyalar. x, y başın, X, Y bədənin yeridir (mədənçinin ölçüləri)
  //   coat/arm/arm2: üst geyim, qabaq və arxa qol; long: paltarın ətəyi; behind, body, head, tool: arxada, üstündə, başda, əldə
  const WHO = [
    { // 0 dəmirçi
      skin: TAN, coat: '#e8dcc4', arm: TAN, arm2: '#b87f50', glove: '#6a4428', leg: '#4a3a34', boot: '#2a1c16', brow: '#5a3418', fat: 1,
      body(X, Y) { PG('#7a4a2a', X - 3.4, 17 + Y, X + 5, 17 + Y, X + 5.8, 28 + Y, X - 4.6, 28 + Y); B(X - 2, 23 + Y, 5, 2.6, '#5f3620'); L('#5f3620', 1.2, X - 3, 17 + Y, X - 1, 15 + Y); },
      beard: (x, y) => beard(x, y, '#6a3a1c', 4.4),
      head(x, y) { half(x, 8.6 + y, 5.2, 3.4, TAN); B(x - 5.4, 8 + y, 10.8, 1.8, '#c4513a'); D(x - 5.6, 9 + y, 1.4, '#c4513a'); },
      tool(x, y) { L('#a8743f', 1.7, x, y + 4, x, y - 5); B(x - 3, y - 8.6, 8, 4.4, '#8d8690'); B(x - 3, y - 8.6, 8, 1.2, '#d2ccd2'); },
    },
    { // 1 aşpaz
      skin: FAIR, coat: '#fff8ea', arm: '#f4ead5', arm2: '#cfc4ae', leg: '#4a5060', boot: '#20242c', brow: '#2c1c14', fat: 1,
      body(X, Y) { for (const j of [18.4, 20.6]) { B(X - 1.4, j + Y, 1, 1, '#c93a2c'); B(X + 2, j + Y, 1, 1, '#c93a2c'); } PG('#c93a2c', X - 4.6, 15 + Y, X + 5.4, 15 + Y, X + 1, 18.4 + Y); },
      beard: (x, y) => stache(x, y, '#2c1c14'),
      head(x, y) { D(x - 3.8, 1.6 + y, 3.4, '#fff8ea'); D(x + 0.2, -0.4 + y, 3.8, '#fff8ea'); D(x + 4, 1.8 + y, 3.2, '#fff8ea'); B(x - 5, 2.6 + y, 10, 5, '#fff8ea'); B(x - 5.4, 6.4 + y, 10.8, 2.2, '#d8d0c0'); },
      tool(x, y) { L('#c9d2d6', 1.4, x, y + 2, x + 1, y - 8); half(x + 2.4, y - 8, 3, 3, '#aab4ba'); B(x - 0.6, y - 8.6, 6, 1, '#e8f0f4'); },
    },
    { // 2 zərgər
      skin: DARK, coat: '#7a4aa0', arm: '#9a68c4', arm2: '#5f3882', leg: '#5f3882', boot: '#3a2248', brow: '#1f1418', long: 30, lips: '#d8445a',
      behind(X, Y, x, y) { D(x - 4.8, 6 + y, 3.6, '#2a1a20'); },
      body(X, Y) { B(X - 5.6, 21.8 + Y, 11.4, 1.6, GOLD); L(GOLD, 1, X - 2.6, 16 + Y, X + 0.8, 18.4 + Y, X + 4, 16 + Y); D(X + 0.9, 19 + Y, 1.3, '#7ff0f0'); },
      head(x, y) { half(x - 0.6, 10 + y, 6, 6, '#2a1a20'); B(x - 6.4, 9.6 + y, 2.4, 4, '#2a1a20'); D(x - 4.2, 15.4 + y, 1.1, GOLD); B(x - 5, 5.6 + y, 10, 1.2, GOLD); D(x + 3, 5.4 + y, 1.6, '#e2374a'); },
      tool(x, y) { PG('#74d8eb', x - 2.6, y - 7, x + 2.6, y - 7, x + 5, y - 4, x, y + 1.6, x - 5, y - 4); PG('#d8fbff', x - 2.6, y - 7, x, y - 7, x - 1.4, y - 4, x - 5, y - 4); },
    },
    { // 3 kovboy
      skin: TAN, coat: '#c4513a', arm: '#c4513a', arm2: '#8f3328', leg: '#4f6fa8', boot: '#6a3a1c', brow: '#6a3a1c',
      body(X, Y) { PG('#6a4428', X - 5, 15.8 + Y, X - 1.6, 15.8 + Y, X - 0.8, 23.4 + Y, X - 5.6, 23.4 + Y); PG('#6a4428', X + 5, 15.8 + Y, X + 3, 15.8 + Y, X + 3.4, 23.4 + Y, X + 5.6, 23.4 + Y); D(X - 3, 19 + Y, 1.4, GOLD); PG('#3f7ab0', X - 4.6, 15 + Y, X + 5.6, 15 + Y, X + 1.4, 19 + Y); B(X - 5.4, 22.4 + Y, 11, 1.4, '#3a2418'); B(X, 22 + Y, 2, 2.2, GOLD); },
      beard: (x, y) => stache(x, y, '#8a4a20'),
      head(x, y) { PG('#a06c3c', x - 5.6, 7 + y, x - 4.6, 0.4 + y, x - 1, 1.8 + y, x + 2.6, 0.4 + y, x + 5, 7 + y); B(x - 5.4, 5 + y, 10.4, 1.6, '#3a2418'); E(x, 7.4 + y, 10, 1.8, '#8a5a34'); L('#b07a48', 1.4, x - 9.4, 6.6 + y, x - 6, 7.6 + y); L('#b07a48', 1.4, x + 9.4, 6.6 + y, x + 6, 7.6 + y); },
      tool(x, y) { ring(x + 1, y + 3, 4, 1.8, '#d8b07a'); ring(x + 2, y + 4, 4, 1, '#a8743f'); },
    },
    { // 4 pirat, çiynində tutuquşu
      skin: TAN, coat: '#2c3f6a', arm: '#3a5288', arm2: '#1f2c4c', glove: '#3a5288', leg: '#4a3a44', boot: '#1c1418', brow: '#1c1418', patch: 1,
      behind(X, Y) { E(X - 7, 13 + Y, 2.4, 3.6, '#5fb04a'); L('#3f8a3a', 1.6, X - 7.6, 15 + Y, X - 9.6, 19 + Y); D(X - 6.6, 9.4 + Y, 2.1, '#e0503a'); B(X - 5, 9.2 + Y, 1.6, 1.4, GOLD); B(X - 6.6, 8.6 + Y, 1, 1, INK); },
      body(X, Y) { B(X - 1.6, 16 + Y, 5, 7, '#f4ead5'); for (const j of [17, 19.4, 21.8]) B(X - 1.6, j + Y, 5, 1.2, '#c93a2c'); L(GOLD, 0.9, X - 2, 16 + Y, X - 2.4, 23 + Y); L(GOLD, 0.9, X + 3.8, 16 + Y, X + 4, 23 + Y); },
      beard: (x, y) => beard(x, y, '#241a1c', 3),
      head(x, y) { PG('#241c2c', x - 9.6, 7.6 + y, x - 7, 1.6 + y, x, -0.8 + y, x + 7, 1.6 + y, x + 9.8, 7.6 + y, x, 5.4 + y); L(GOLD, 1, x - 9, 7 + y, x, 5 + y, x + 9.2, 7 + y); D(x, 2.6 + y, 1.9, '#f4ead5'); B(x - 1, 2.2 + y, 0.8, 0.9, INK); B(x + 0.4, 2.2 + y, 0.8, 0.9, INK); B(x - 5.2, 7 + y, 10.4, 1.6, '#c93a2c'); },
      tool(x, y) { B(x - 1.6, y - 1.4, 3.2, 2.6, '#8a5a34'); L('#d2dae0', 1.6, x, y - 2, x + 0.4, y - 5, x + 3, y - 6, x + 4.4, y - 3.6); },
    },
    { // 5 sehrbaz
      skin: PALE, coat: '#3a4fb0', arm: '#4f68d0', arm2: '#2a3a86', leg: '#2a3a86', boot: '#5a3820', brow: '#e8ecf4', long: 31,
      body(X, Y) { L('#d8a53a', 1.4, X - 5.6, 22.4 + Y, X + 5.8, 22.4 + Y); for (const [i, j] of [[-3.4, 26], [3, 25.4], [0, 29]]) B(X + i, j + Y - 1, 1.6, 1.6, GOLD); },
      beard: (x, y) => { beard(x, y, '#f2f4f8', 8); stache(x, y, '#ffffff'); },
      head(x, y) { PG('#3a4fb0', x - 6, 7.4 + y, x - 3.4, 0 + y, x - 7.6, -6 + y, x + 0.6, -4 + y, x + 6, 7.4 + y); B(x - 5.6, 5 + y, 11, 1.6, '#d8a53a'); E(x, 7.6 + y, 9.4, 1.7, '#2f429a'); B(x - 1.6, 0.6 + y, 1.8, 1.8, GOLD); B(x + 1.6, 3 + y, 1.2, 1.2, '#ffffff'); },
      tool(x, y) { L('#8a5a34', 1.8, x, y + 12, x, y - 11); L('#8a5a34', 1.4, x, y - 11, x - 2.6, y - 14); L('#8a5a34', 1.4, x, y - 11, x + 2.6, y - 14); D(x, y - 14.6, 2.4, '#7ff0f0'); D(x - 0.6, y - 15.2, 1, '#ffffff'); },
    },
    { // 6 cəngavər
      skin: FAIR, coat: '#93a0b0', arm: STEEL, arm2: '#76828f', glove: '#6d7682', leg: '#7d8794', boot: '#5a626e', bare: 1,
      behind(X, Y, x, y) { E(X - 7, 21 + Y, 4.6, 6.4, GOLD); E(X - 7, 21 + Y, 3.4, 5.2, '#3f6fb0'); B(X - 7.6, 17.6 + Y, 1.2, 7, '#f4ead5'); B(X - 9.6, 20 + Y, 5, 1.2, '#f4ead5'); PG('#dc4433', x - 1, 2 + y, x - 5, -3.6 + y, x - 11, -1 + y, x - 11.6, 6 + y, x - 8, 2.6 + y, x - 4, 4 + y); },
      body(X, Y) { PG('#c4513a', X - 2.6, 17 + Y, X + 4, 17 + Y, X + 4.6, 27 + Y, X - 2.8, 27 + Y); B(X + 0.2, 18.4 + Y, 1.2, 5, GOLD); B(X - 1.4, 20 + Y, 4.4, 1.2, GOLD); D(X - 4.4, 17.2 + Y, 2.4, STEEL); },
      head(x, y, m) { half(x, 9 + y, 6.4, 7.4, STEEL); B(x - 6.4, 8.8 + y, 12.4, 7.6, STEEL); B(x - 6.4, 8.4 + y, 12.4, 1, '#dfe8f0'); B(x - 1.4, 10.4 + y, 7.8, 2.4, '#141820'); for (const q of [x + 0.2, x + 3.6]) B(q, 10.8 + y, 1.4, 1.4, ['#ffffff', '#ffe29a', '#ff6a4a'][m]); for (const j of [14, 15.6]) for (const q of [0.6, 2.8, 5]) B(x + q, j + y - 0.4, 1, 0.8, '#5a626e'); },
      tool(x, y) { L('#dfe8f0', 2.2, x, y - 2, x + 0.6, y - 13); B(x - 3, y - 2.6, 6, 1.6, GOLD); L('#6a4428', 1.6, x, y - 1, x, y + 2); },
    },
    { // 7 alim
      skin: PALE, coat: '#f2f6f8', arm: '#ffffff', arm2: '#c4ccd2', leg: '#4a5060', boot: '#2a2420', brow: '#dfe4ea', long: 27,
      body(X, Y) { PG('#5a8a9a', X - 1, 15.6 + Y, X + 4, 15.6 + Y, X + 1.6, 21 + Y); L('#c93a2c', 1.4, X + 1.6, 16.6 + Y, X + 1.6, 20 + Y); B(X - 4.2, 20 + Y, 2.6, 0.9, '#9aa6b0'); B(X - 3.6, 18.2 + Y, 1, 2, '#3f7ab0'); L('#c4ccd2', 0.9, X + 1.4, 21.4 + Y, X + 1.6, 30 + Y); },
      beard: (x, y) => stache(x, y, '#eef2f6'),
      head(x, y) { half(x, 8.4 + y, 5.2, 4, PALE); for (const [i, j, r] of [[-5.8, 10, 2.8], [-7, 6.8, 2.6], [-5, 4, 2.4], [4.8, 5.6, 2], [6.6, 7.6, 1.6]]) D(x + i, j + y, r, '#e4e9ef'); glasses(x, y, '#2a2a34', '#cfefff'); },
      tool(x, y) { B(x - 1, y - 8, 2.4, 4, '#d8f0f4'); PG('#d8f0f4', x - 1, y - 5, x + 1.4, y - 5, x + 4.4, y + 1, x - 4, y + 1); PG('#6fdc5a', x - 2.2, y - 2.4, x + 2.6, y - 2.4, x + 4, y + 0.6, x - 3.6, y + 0.6); B(x - 1.6, y - 8.6, 3.6, 1.2, '#8a5a34'); D(x + 1.6, y - 10.4, 1, '#a6f07a'); },
    },
    { // 8 kosmonavt
      skin: FAIR, coat: '#eef2f6', arm: '#eef2f6', arm2: '#b8c2cc', glove: '#ff8a3a', leg: '#d8e0e8', boot: '#8a96a4', bare: 1, fat: 1,
      behind(X, Y) { B(X - 10.4, 14 + Y, 6.4, 11, '#9aa6b4'); B(X - 10.4, 17 + Y, 6.4, 1.2, '#ff8a3a'); },
      body(X, Y) { B(X - 1.4, 18.6 + Y, 5, 3.4, '#4a5a6a'); B(X - 0.8, 19.2 + Y, 1, 1, '#ff5a3a'); B(X + 1, 19.2 + Y, 1, 1, '#7fe07a'); B(X - 5.6, 22.6 + Y, 11.4, 1.2, '#ff8a3a'); },
      head(x, y, m) { D(x, 9.6 + y, 8.2, '#f4f8fc'); E(x + 1.6, 10 + y, 6, 5.2, '#d8a53a'); E(x + 1.8, 10 + y, 5.2, 4.4, '#1f3a6a'); for (const q of [x + 0.4, x + 3.8]) { const c = ['#9ff0ff', '#ffe29a', '#ff7a5a'][m]; B(q, 8.6 + y + (m === 2 ? 0.6 : 0), 1.6, m === 2 ? 1.4 : 2.2, c); } L(['#9ff0ff', '#ffe29a', '#ff7a5a'][m], 0.9, x + 0.8, 12.4 + y + (m ? 0.6 : 0), x + 2.6, 13 + y - (m === 2 ? 0.8 : 0), x + 4.6, 12.4 + y + (m ? 0.6 : 0)); L('#ffffff', 1, x - 1.6, 7.4 + y, x + 0.4, 6.4 + y); L('#8a96a4', 1, x - 5.6, 3.6 + y, x - 7, -1.6 + y); D(x - 7, -2 + y, 1.3, '#ff5a3a'); },
      tool(x, y) { L('#c9d2d6', 1.3, x, y + 6, x, y - 12); PG('#3f86dc', x, y - 12, x + 8, y - 11, x + 8, y - 6, x, y - 5); D(x + 3.6, y - 8.4, 1.5, '#ffffff'); },
    },
    { // 9 fermer
      skin: FAIR, coat: '#6fa04a', arm: '#6fa04a', arm2: '#4c7432', leg: '#4a6fa8', boot: '#5a3820', brow: '#a86a2a',
      body(X, Y) { PG('#4a6fa8', X - 3, 18.4 + Y, X + 4.4, 18.4 + Y, X + 5.8, 25 + Y, X - 5.8, 25 + Y); L('#4a6fa8', 1.5, X - 3, 18.6 + Y, X - 3.6, 15.8 + Y); L('#4a6fa8', 1.5, X + 4, 18.6 + Y, X + 3.8, 15.8 + Y); D(X - 2.6, 18.8 + Y, 0.9, GOLD); D(X + 4, 18.8 + Y, 0.9, GOLD); B(X - 0.6, 20.4 + Y, 3, 2.4, '#38568a'); },
      head(x, y) { B(x - 6, 9 + y, 2.4, 4, '#a86a2a'); half(x - 0.2, 6.8 + y, 5.8, 6, '#f0d48a'); B(x - 5.8, 4.8 + y, 11.4, 1.6, '#c4513a'); E(x, 7.2 + y, 10.4, 1.9, '#e8c878'); for (const q of [-7, -3, 2, 6]) L('#c9a552', 0.8, x + q, 7 + y, x + q + 1.4, 8 + y); L('#e8c878', 0.9, x + 3.4, 14.6 + y, x + 8, 13 + y); },
      tool(x, y) { L('#a8743f', 1.6, x, y + 12, x, y - 9); L('#c9d2d6', 1.2, x - 3, y - 14, x - 3, y - 9.6, x + 3, y - 9.6, x + 3, y - 14); L('#c9d2d6', 1.2, x, y - 9, x, y - 14.6); },
    },
    { // 10 balıqçı
      skin: TAN, coat: '#f2c230', arm: '#f2c230', arm2: '#c4921c', leg: '#3f6a4a', boot: '#2c4a34', brow: '#b9b4b0', long: 26,
      body(X, Y) { L('#c4921c', 0.9, X + 1.2, 16 + Y, X + 1.4, 28 + Y); for (const j of [18, 21, 24]) B(X + 2.2, j + Y, 1.2, 1.2, '#5a3820'); },
      beard: (x, y) => beard(x, y, '#c9c4c0', 2.6),
      head(x, y) { half(x - 0.2, 8 + y, 6.4, 6.6, '#f2c230'); PG('#d8a520', x - 9.6, 12.4 + y, x - 6.4, 6.6 + y, x + 7.6, 6.8 + y, x + 9, 9 + y, x - 5, 9.2 + y); L('#ffe07a', 1, x - 3.4, 4.6 + y, x + 1, 3 + y); },
      tool(x, y) { L('#8a5a34', 1.4, x - 1, y + 4, x + 5, y - 15); L('#e8eef2', 0.8, x + 5, y - 15, x + 7.4, y - 5); E(x + 7.4, y - 2.4, 1.8, 3.4, '#5fb0d8'); PG('#3f86b0', x + 7.4, y + 0.4, x + 9.4, y + 3, x + 5.4, y + 3); B(x + 7.6, y - 4.4, 0.9, 0.9, INK); },
    },
    { // 11 kraliça
      skin: PALE, coat: '#d8486e', arm: '#ec6a8c', arm2: '#a83252', leg: '#a83252', boot: '#7a2440', brow: '#c9832a', long: 31, lips: '#c4283c',
      behind(X, Y, x, y) { PG('#7a2a8a', X - 5, 15 + Y, X + 1, 15 + Y, X - 2, 30.6, X - 12, 31.4); L('#fff6e8', 1.8, X - 12, 31, X - 3, 30.6); E(x - 4.4, 12 + y, 3.6, 6.4, '#f0c050'); },
      body(X, Y) { PG('#fff6e8', X - 5.4, 14.8 + Y, X + 6, 14.8 + Y, X + 4, 18 + Y, X - 3.4, 18 + Y); B(X - 1.4, 16 + Y, 1, 1, INK); B(X + 2.6, 16 + Y, 1, 1, INK); B(X - 5.4, 22 + Y, 11, 1.5, GOLD); L('#f2a0b8', 1, X + 1, 24 + Y, X + 1.6, 31); },
      head(x, y) { half(x - 0.6, 9.8 + y, 6, 4.4, '#f0c050'); B(x - 6.4, 9 + y, 2.4, 6, '#f0c050'); PG(GOLD, x - 5.4, 7 + y, x - 6, 0.6 + y, x - 2.8, 3.6 + y, x, -0.6 + y, x + 2.8, 3.6 + y, x + 6, 0.6 + y, x + 5.4, 7 + y); D(x, 5 + y, 1.4, '#e2374a'); D(x - 3.4, 5.4 + y, 1, '#3f86dc'); D(x + 3.4, 5.4 + y, 1, '#3f86dc'); },
      tool(x, y) { L('#d8a53a', 1.6, x, y + 6, x, y - 8); D(x, y - 10, 2.8, GOLD); D(x, y - 10, 1.6, '#e2374a'); },
    },
    { // 12 robot
      coat: '#8fa6b0', arm: '#6f868f', arm2: '#55686f', glove: '#ff9a3a', leg: '#5f747c', boot: '#3c4c52', bare: 1, box: 1,
      body(X, Y) { B(X - 3, 17.6 + Y, 7.4, 4.6, '#22343c'); B(X - 2.2, 18.4 + Y, 1.4, 1.4, '#ff5a3a'); B(X, 18.4 + Y, 1.4, 1.4, GOLD); B(X + 2.2, 18.4 + Y, 1.4, 1.4, '#7fe07a'); L('#74d8eb', 0.8, X - 2.2, 21 + Y, X - 0.4, 20.4 + Y, X + 1, 21.4 + Y, X + 3.6, 20.6 + Y); for (const q of [-4.8, 5]) D(X + q, 16.8 + Y, 0.9, '#d8e6ea'); },
      head(x, y, m, blink) { const c = ['#7ff0f0', GOLD, '#ff5a3a'][m]; L('#6f868f', 1.3, x, 5 + y, x, 1 + y); D(x, 0 + y, 1.8, c); B(x - 7.4, 9 + y, 2, 4, '#55686f'); B(x - 6, 5 + y, 13, 11.4, '#a9bec6'); B(x - 6, 5 + y, 13, 1.4, '#dcebf0'); B(x - 3.6, 7.6 + y, 9.6, 6.8, '#12242a'); for (const q of [x - 1.8, x + 2.6]) B(q, (blink ? 10 : 8.8) + y, 2, blink ? 0.9 : 2.2, c); L(c, 0.9, x - 1, 12.4 + y + (m === 2 ? 0.8 : 0), x + 1.2, 13.2 + y - (m === 2 ? 1 : m ? 0.8 : 0), x + 3.4, 12.4 + y + (m === 2 ? 0.8 : 0)); },
      tool(x, y) { L('#c9d2d6', 2, x, y + 2, x, y - 6); ring(x, y - 8.4, 2.4, 1.8, '#c9d2d6'); B(x - 0.9, y - 12, 1.8, 2.6, '#8fa6b0'); },
    },
    { // 13 ninca
      skin: FAIR, coat: '#3a3a4e', arm: '#3a3a4e', arm2: '#26262f', glove: '#5a5a70', leg: '#2e2e3c', boot: '#1c1c24', brow: '#1c1418', mask: 1,
      behind(X, Y, x, y, t) { L('#1c1c24', 2.4, X - 9, 26 + Y, X + 1, 11 + Y); L('#d8a53a', 2, X + 1.4, 10.6 + Y, X + 3, 8.4 + Y); L('#dc3a34', 1.8, x - 5, 8.4 + y, x - 9, 9.4 + y + t, x - 12.6, 8 + y - t); },
      body(X, Y) { PG('#26262f', X - 4.6, 15.6 + Y, X + 5, 15.6 + Y, X + 1, 21 + Y); B(X - 5.6, 22 + Y, 11.2, 1.8, '#dc3a34'); L('#dc3a34', 1.4, X + 2, 23 + Y, X + 3.4, 27 + Y); },
      head(x, y) { half(x - 0.2, 9 + y, 5.8, 6, '#3a3a4e'); B(x - 6, 8.6 + y, 11.6, 1.2, '#3a3a4e'); PG('#3a3a4e', x - 6, 13.2 + y, x + 6.2, 13.2 + y, x + 5, 17.4 + y, x - 5, 17.4 + y); B(x - 6, 9 + y, 3.6, 5, '#3a3a4e'); B(x - 5.8, 7 + y, 11.4, 2, '#dc3a34'); B(x - 1, 6.8 + y, 4.6, 2.4, '#c9d2d6'); },
    },
    { // 14 vikinq
      skin: PALE, coat: '#6a4a34', arm: PALE, arm2: '#c99a78', leg: '#5a4a3c', boot: '#8a6a4a', brow: '#c4602a', fat: 1,
      body(X, Y) { for (const q of [-4.6, -1.6, 1.8, 4.8]) D(X + q, 16.4 + Y, 2.3, '#a8896a'); B(X - 6, 22 + Y, 12.4, 1.8, '#3a2418'); ring(X + 1, 22.8 + Y, 1.3, 1, GOLD); },
      beard: (x, y) => { beard(x, y, '#d8702e', 5); for (const q of [x - 1.6, x + 1.8]) { L('#d8702e', 1.8, q, 18 + y, q, 22 + y); B(q - 1, 20.4 + y, 2, 1.2, GOLD); } stache(x, y, '#ec8a44'); },
      head(x, y) { for (const d of [-1, 1]) PG('#f4ead5', x + d * 5, 5.6 + y, x + d * 10, 3.4 + y, x + d * 10.6, -3.6 + y, x + d * 8, 0.4 + y, x + d * 4.6, 2 + y); half(x, 8.2 + y, 6.4, 6.8, STEEL); B(x - 6.4, 6.8 + y, 12.8, 1.9, '#c98a2a'); B(x - 0.8, 1.6 + y, 1.8, 6, '#c98a2a'); },
      tool(x, y) { L('#8a5a34', 1.8, x, y + 9, x, y - 11); PG('#dfe8f0', x, y - 11, x + 6, y - 13, x + 7, y - 4, x, y - 6); L('#8d97a4', 1, x + 1, y - 10, x + 1, y - 7); },
    },
    { // 15 rəssam
      skin: FAIR, coat: '#f4f0e6', arm: '#f4f0e6', arm2: '#c4bca8', leg: '#3a3a4e', boot: '#8a3a2a', brow: '#a04a20', lips: '#d8445a',
      behind(X, Y, x, y) { E(x - 4, 12.6 + y, 3.8, 6.6, '#d8602e'); },
      body(X, Y) { for (const j of [18.6, 20.8, 23]) B(X - 5.4, j + Y, 11, 1.1, '#2c4a8a'); PG('#3f9a8a', X - 4.8, 15 + Y, X + 5.4, 15 + Y, X + 4, 17.8 + Y, X - 3.6, 17.8 + Y); L('#3f9a8a', 2, X - 2.6, 17 + Y, X - 3.4, 22 + Y); },
      head(x, y) { half(x - 0.6, 10 + y, 6, 4.6, '#d8602e'); B(x - 6.4, 9 + y, 2.4, 6, '#d8602e'); E(x - 1.8, 5.4 + y, 7.8, 3.4, '#c93a5a'); B(x - 2.4, 0.8 + y, 1.4, 2.4, '#a02a48'); },
      tool(x, y) { L('#a8743f', 1.2, x - 1, y + 3, x + 3, y - 9); B(x + 2.2, y - 11.4, 2, 2.8, '#3f86dc'); E(x + 1.4, y - 0.4, 5, 3.8, '#dcae78'); D(x - 1.4, y - 1, 1, '#dc4433'); D(x + 1, y - 2.4, 1, GOLD); D(x + 3.6, y - 1.4, 1, '#5fb04a'); D(x + 3.2, y + 1.2, 1, '#3f86dc'); },
    },
    { // 16 detektiv
      skin: DARK, coat: '#c9a56a', arm: '#d8b67c', arm2: '#96763f', leg: '#3a3430', boot: '#241c18', brow: '#1f1418', long: 28,
      body(X, Y) { PG('#f4ead5', X - 0.6, 15.6 + Y, X + 4, 15.6 + Y, X + 1.8, 20 + Y); L('#4a3a6a', 1.3, X + 1.8, 16.4 + Y, X + 1.8, 19.6 + Y); PG('#b08a4e', X - 5, 15 + Y, X - 0.6, 15.4 + Y, X + 1.4, 20.6 + Y, X - 4, 19 + Y); B(X - 5.6, 22 + Y, 11.6, 1.6, '#7d5f30'); B(X + 0.4, 21.8 + Y, 2.2, 2, GOLD); },
      head(x, y) { PG('#5f5046', x - 5.4, 7 + y, x - 4.8, 1.4 + y, x - 0.4, 2.6 + y, x + 4, 1 + y, x + 5.2, 7 + y); B(x - 5.4, 4.8 + y, 10.6, 1.8, '#1f1a1c'); E(x + 0.4, 7.4 + y, 9, 1.7, '#4a3e36'); },
      tool(x, y) { L('#5a3820', 2, x - 0.6, y + 2.4, x + 1, y - 2.4); D(x + 2, y - 6, 4.2, '#c98a2a'); D(x + 2, y - 6, 3, '#bfeaf4'); D(x + 1, y - 7, 1, '#ffffff'); },
    },
    { // 17 nənə
      skin: PALE, coat: '#5f9a8a', arm: '#e88aa0', arm2: '#b85e76', leg: '#4a7a6c', boot: '#5a3820', brow: '#c9c4cc', long: 30, lips: '#c4506a',
      behind(X, Y, x, y) { L('#7a4aa0', 1.3, x - 6, 3.4 + y, x + 4, 0.4 + y); D(x - 1, 2.4 + y, 3.4, '#c4bfca'); },
      body(X, Y) { PG('#e88aa0', X - 5.8, 15 + Y, X + 5.8, 15 + Y, X + 6, 19.4 + Y, X + 1, 23 + Y, X - 5.6, 20 + Y); D(X + 0.8, 18.4 + Y, 1.3, GOLD); for (const q of [-4, -1, 2, 5]) B(X + q, 27 + Y, 1.2, 1.2, '#f4ead5'); },
      head(x, y) { half(x - 0.6, 10 + y, 6, 5.4, '#d8d4dc'); B(x - 6.2, 9 + y, 2.2, 3.4, '#d8d4dc'); glasses(x, y, '#c98a2a', '#f0fbff'); },
      tool(x, y) { ring(x + 1, y, 4, 1.4, '#8a5a34'); D(x - 1.4, y + 1, 1.9, '#dc4433'); D(x + 1.6, y + 0.4, 1.9, '#7fb04a'); D(x + 4, y + 1.2, 1.7, '#dc4433'); PG('#c98a4c', x - 4, y + 1.6, x + 6.4, y + 1.6, x + 5, y + 7, x - 2.6, y + 7); L('#8a5a34', 0.9, x - 3.2, y + 4, x + 5.6, y + 4); },
    },
  ];

  // Usta: öyrədici. Müştəri deyil, ona görə növbəyə düşmür
  WHO.usta = {
    skin: FAIR, coat: '#e07a2c', arm: '#3f6f8a', arm2: '#2c5068', glove: '#6a4428', leg: '#2c5068', boot: '#3a2418', brow: '#f2f4f8', fat: 1,
    body(X, Y) { B(X - 1.4, 15.8 + Y, 5, 8, '#3f6f8a'); for (const q of [-4.4, 4]) B(X + q, 16 + Y, 1.6, 8, '#ffe27a'); B(X - 6, 21 + Y, 13, 1.5, '#ffe27a'); },
    beard: (x, y) => { beard(x, y, '#e8ecf2', 2.4); stache(x, y, '#ffffff'); },
    head(x, y) { half(x + 0.2, 8 + y, 6.6, 6.8, '#f7b63c'); half(x - 1.6, 6.4 + y, 3, 3.6, '#ffe08a'); B(x - 6.8, 6.6 + y, 14.6, 2, '#d8902a'); D(x + 3.4, 4.4 + y, 2.3, '#5a4a40'); D(x + 3.4, 4.4 + y, 1.5, '#fffbe0'); },
    tool(x, y) { L('#8a5a34', 1.7, x - 1, y + 4, x + 1, y - 5); L('#aab6c4', 2, x - 4, y - 4.6, x + 1, y - 7, x + 6, y - 4); },
  };

  // pose: walk 0..7, idle: 0 durur, 1 göz qırpır, 2..3 əl edir. mood: 0 sakit, 1 narahat, 2 əsəbi. sack: aldığını aparır
  function figure(who, pose, i, mood, sack) {
    const c = WHO[who], X = 18, go = pose === 'walk', u = i / 8, y = go ? [1, 0, 0, 0][i % 4] : 0, Y = y + 3, x = X + (go ? 1.6 : 1);
    const blink = !go && i === 1, wave = !go && i > 1 ? (i - 1) / 2 : 0, skin = c.skin || STEEL, glove = c.glove || skin, w = c.fat ? 1 : 0;
    const step = q => { // ayağın yeri: mədənçinin yerişi ilə eynidir
      q -= Math.floor(q);
      if (!go) return [0, 0];
      if (q < 0.5) return [4.4 - 17.6 * q, 0];
      const v = (q - 0.5) * 2;
      return [-4.4 + 8.8 * v * v * (3 - 2 * v), Math.sin(v * Math.PI) * 3];
    };
    const leg = (q, side) => {
      const [fx, up] = step(q), X1 = X + side + fx * (c.long > 29 ? 0.55 : 1), Y1 = 31 - up, hy = 22 + Y;
      L(c.leg, 3.3, X + side * 0.6, hy, X + side * 0.8 + fx * 0.45 + (go ? 1 : 0) + up * 0.35, (hy + Y1) / 2, X1, Y1 - 1);
      B(X1 - 2, Y1 - 1, 4, 3.4, c.boot); B(X1 - 2, Y1 + 0.4, 5.4, 2, c.boot);
    };
    const swing = q => { const v = go ? Math.cos(q * TAU) : 0; return [X + 1 - v * 4.6, 23 + Y - Math.abs(v) * 1.4, X - v * 2.2, 20.6 + Y]; };
    if (sack) { D(X - 8.4, 17 + Y, 5.6, '#b98a52'); PG('#b98a52', X - 8, 12 + Y, X - 3, 9 + Y, X - 4, 15 + Y); L('#6a4428', 1.2, X - 6.6, 12 + Y, X - 3.8, 12.6 + Y); D(X - 9.6, 15 + Y, 1.3, '#d8b07a'); } else if (c.behind) c.behind(X, Y, x, y, go && i & 1 ? 1.4 : 0);
    { const [a, b, p, q] = swing(u); L(c.arm2, 3, X - 0.5, 17.6 + Y, p, q, a, b); D(a, b + 0.4, 1.8, glove); }
    leg(u + 0.5, go ? -1 : -2.5); leg(u, go ? 1 : 2.2);
    // bədən və ətək
    if (c.box) { B(X - 1.6, 15 + y, 4.4, 5, '#55686f'); B(X - 6.4, 15.4 + Y, 13, 9.6, c.coat); B(X - 6.4, 15.4 + Y, 13, 1.2, '#c9dce4'); } else PG(c.coat, X - 5 - w, 15.6 + Y, X + 5 + w, 15.6 + Y, X + 5.6 + w, 24 + Y, X - 5.6 - w, 24 + Y);
    if (c.long) { const s = go ? Math.sin(u * TAU) * 1.2 : 0; PG(c.coat, X - 5.6, 22 + Y, X + 5.6, 22 + Y, X + 7 + s, c.long, X - 7 + s, c.long); }
    if (c.body) c.body(X, Y);
    // baş və üz
    if (!c.bare) {
      B(X - 2, 15 + y, 5, 4, skin); B(X - 2, 17 + y, 5, 1.6, 'rgba(90,40,20,.35)');
      B(x - 5, 8 + y, 10, 8.6, mood === 2 ? flush(skin) : skin); B(x + 4.6, 11.6 + y, 1.8, 2, 'rgba(150,70,40,.55)');
      if (c.beard) c.beard(x, y);
      for (const [q, d] of [[x - 0.8, -1], [x + 2.8, 1]]) {
        if (c.patch && d < 0) { D(q + 0.6, 11.4 + y, 2, INK); L(INK, 0.9, x - 5, 8.6 + y, x + 3, 12.6 + y); continue; }
        if (blink) B(q, 11.6 + y, 1.8, 0.8, INK); else { B(q, 10.4 + y, 1.7, 2.3, INK); B(q, 10.4 + y, 0.8, 0.9, '#ffffff'); }
        L(c.brow || INK, 1.1, q - 0.6, 9 + y + (mood === 2 ? d * -0.7 : mood ? d * 0.6 : 0), q + 2, 9 + y + (mood === 2 ? d * 0.7 : mood ? d * -0.6 : 0));
      }
      if (!c.mask) {
        if (mood === 2) E(x + 2, 14.9 + y, 1.9, 1.2, '#4a1414'); else L(c.lips || '#8a3a2a', 1, x + 0.4, 14.6 + y + (mood ? 0.7 : 0), x + 2, 15.2 + y - (mood ? 0.5 : 0), x + 3.7, 14.5 + y + (mood ? 0.7 : 0));
      }
    }
    if (c.head) c.head(x, y, mood, blink);
    // qabaq qol: əşyanı tutur, sevinəndə yuxarı qaldırır
    const hold = !!c.tool && !sack, [a, b, p, q] = hold ? [X + 8.6, 21 + Y, X + 2.8, 22 + Y] : swing(u + 0.5), hx = lerp(a, x + 8.4, wave), hy = lerp(b, 14 + y, wave);
    if (hold) c.tool(hx, hy);
    L(c.arm, 3, X + 0.5, 17.6 + Y, lerp(p, X + 6, wave), lerp(q, 19 + Y, wave), hx, hy); D(hx, hy + 0.4, 1.9, glove);
  }

  // Kətan 46×46: mədənçidən bir az böyükdür ki, hündür papaqlar və əşyalar sığsın. Ayağın yeri (21, 43)
  Art.GUEST = { w: 46, h: 46, x: 21, foot: 43, n: WHO.length };
  Art.guest = (who, pose, i, mood = 0, sack = false) => art(`guest${who}${pose}${i}${mood}${sack ? 's' : ''}`, 46, 46, () => { ctx().translate(3, 9); figure(who, pose, i, mood, sack); });
  // Portret: eyni fiqur yaxından
  Art.guestFace = (who, mood) => art(`guestface${who}-${mood}`, 40, 42, () => { const a = ctx(); a.translate(20, 25); a.scale(1.72, 1.72); a.translate(-19.4, -12.2); figure(who, 'idle', 0, mood, false); });
  DQ.guestFace = (who, mood) => Art.img(`guestface${who}-${mood}`, Art.guestFace(who, mood), 'face');
  DQ.guestName = who => DQ.t('guest' + who);

  // --- yer üstündə: gəlir, gözləyir, gedir ---
  const SPOT = 130, SPEED = 25; // emalatxana ilə sobanın arası: altı betondur, lyuk ora düşmür
  DQ.GUEST_X = SPOT;
  DQ.guestMood = (o, play) => { const left = o.until - play; return left > 45 ? 0 : left > 18 ? 1 : 2; };
  P.drawGuests = function (game, dark, dt) {
    const s = game.s, o = s.order, calm = DQ.calm(), far = this.canvas.width / this.cell / 2 + 7;
    if (this.guestsOf !== game) { this.guestsOf = game; this.guests = []; }
    if (o && !this.guests.some(q => q.o === o)) {
      const late = DQ.ORDER.time - (o.until - s.play) > 4 || calm; // çoxdan gəlib: yerində dayanıb
      this.guests.push({ o, who: o.who || 0, x: late ? SPOT : Math.max(SPOT + 24, this.cam.x + far), dir: -1, step: 0, t: 0, bub: 0, z: 0 });
    }
    for (let i = this.guests.length - 1; i >= 0; i--) {
      const q = this.guests[i], stay = q.o === o;
      let go = 0, mood = 0, jump = 0, wave = false;
      q.t += dt; q.z = Math.min(1, q.z + dt * 3);
      if (stay) {
        const d = SPOT - q.x;
        if (Math.abs(d) > 0.6) go = Math.sign(d) * Math.min(1, Math.abs(d) / 5 + 0.25); else q.x = SPOT;
        mood = DQ.guestMood(o, s.play); wave = game.orderReady();
        if (!go && game.man) q.dir = game.man.x < q.x ? -1 : 1;
        if (wave && !go) jump = calm ? 0 : Math.abs(Math.sin(this.time * 7)) * 1.1;
      } else { // aldı və ya gözləmədi
        if (!q.gone) { q.gone = true; q.t = 0; q.x0 = q.x; }
        mood = q.paid ? 0 : 2;
        if (q.t < 0.9) { wave = q.paid; jump = calm ? 0 : Math.abs(Math.sin(q.t * (q.paid ? 7 : 14))) * (q.paid ? 2.2 : 0.7); } else go = q.paid ? 1 : 1.35;
        if (q.x > this.cam.x + far + 3 || q.x > q.x0 + 110) { this.guests.splice(i, 1); continue; }
      }
      if (go) { q.dir = go < 0 ? -1 : 1; q.x += go * SPEED * dt; q.step += Math.abs(go) * SPEED * dt; }
      q.bub = clamp(q.bub + (stay && !go ? dt : -dt) * 5);
      this.drawGuest(q, go ? 'walk' : 'idle', go ? Math.floor(q.step / 8.8 * 8) % 8 : wave ? (Math.sin(this.time * 9) > 0 ? 3 : 2) : (this.time + q.who) % 3.6 < 0.12 ? 1 : 0, mood, q.gone && q.paid && q.t >= 0.9, jump, dark);
      if (stay && q.bub > 0) this.guestBubble(game, q, mood);
    }
  };

  P.drawGuest = function (q, pose, i, mood, sack, jump, dark) {
    const px = this.cell / 2, z = clamp(Math.round(px * 0.82) / px, 0.75, 0.95), A = Art.GUEST, g = this.ctx, [X, Y] = this.toScreen(q.x, SURF + 0.3);
    g.fillStyle = 'rgba(10,6,4,.32)'; g.beginPath(); g.ellipse(X, Y, (4.6 - jump * 0.6) * this.cell, 0.7 * this.cell, 0, 0, TAU); g.fill();
    let im = Art.guest(q.who, pose, i, mood, sack);
    if (dark > 0.05) { // gecə qaranlığı müştərinin də üstünə düşür
      const c = this.dusk || (this.dusk = document.createElement('canvas')); c.width = A.w; c.height = A.h;
      const d = c.getContext('2d'); d.drawImage(im, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = `rgba(8,12,38,${(dark * 0.5).toFixed(3)})`; d.fillRect(0, 0, A.w, A.h); im = c;
    }
    const breathe = pose === 'walk' || DQ.calm() ? 1 : 1 + Math.sin(this.time * 2.4 + q.who) * 0.013;
    this.put(im, q.x, SURF + 0.1 - jump, { ax: A.x / A.w, ay: A.foot / A.h, f: q.dir < 0, a: q.z, k: z, sy: breathe });
  };

  // Buludcuqda istədiyi filizlər, altında səbir zolağı. Hər şey hazır olanda yaşıllaşır
  P.guestBubble = function (game, q, mood) {
    const g = this.ctx, o = q.o, z = this.cell / 4 * (DQ.calm() ? 1 : back(q.bub)), n = o.items.length, w = n * 26 + 10, ok = game.orderReady(), s = game.s, [X, Y] = this.toScreen(q.x - 1, SURF - 18);
    const box = (x0, y0, W, H, c, r = 0) => { g.fillStyle = c; g.fillRect(x0 + r, y0, W - 2 * r, H); if (r) g.fillRect(x0, y0 + r, W, H - 2 * r); };
    g.save(); g.translate(Math.round(X), Math.round(Y)); g.scale(z, z);
    box(-w / 2 - 2, -40, w + 4, 38, '#120b09', 5); box(-w / 2, -38, w, 34, ok ? '#d8f7b0' : mood === 2 ? '#ffd9cc' : '#fff6df', 4); box(-4, -5, 8, 5, '#120b09'); box(-2, -7, 4, 9, ok ? '#d8f7b0' : mood === 2 ? '#ffd9cc' : '#fff6df');
    o.items.forEach(([id, need], i) => {
      const x = -w / 2 + 6 + i * 26, have = (s.store[id] || 0) >= need;
      g.drawImage(DQ.itemCanvas(id), x, -36, 24, 24);
      if (have) { g.fillStyle = '#2f7a34'; for (const [a, b] of [[14, 6], [16, 8], [18, 6], [20, 4], [22, 2]]) g.fillRect(x + a, -26 + b, 3, 4); }
    });
    const left = clamp((o.until - s.play) / DQ.ORDER.time);
    box(-w / 2 + 5, -12, w - 10, 4, 'rgba(60,40,30,.28)'); box(-w / 2 + 5, -12, (w - 10) * left, 4, mood === 2 ? '#e0452f' : mood ? '#f0a030' : '#6fae3e');
    g.restore();
  };

  // --- toxunulan yer: 'drill', 'guest', bina və ya '' ---
  P.hit = function (game, clientX, clientY) {
    const x = this.worldX(clientX), y = this.cam.y + (clientY * this.dpr - this.canvas.height / 2 - this.sy) / this.cell, s = game.s;
    const near = Math.max(game.st.radius + 3, 26 * this.dpr / this.cell), dx = Math.abs(x - s.px); // barmaq üçün ən azı 52 piksel
    if (dx < near && y > SURF - 3) return 'drill';
    const q = this.guests && this.guests.find(v => v.o === s.order);
    if (s.order && q && Math.abs(x - q.x) < 5.5 && y > SURF - 29 && y < SURF + 3) return 'guest';
    if (dx < near && y > SURF - 18) return 'drill';
    const d = y > SURF - 30 && y < SURF + 6 && DQ.DOORS.find(v => x >= v[0] && x <= v[1]);
    return d ? d[2] : '';
  };
})(globalThis.DQ = globalThis.DQ || {});
