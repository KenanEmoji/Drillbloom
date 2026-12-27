// Bossların görüntüsü: beş qazıcı canlı, nişan yolu, zəif yerin işarəsi, can zolağı, güllələr.
// Canlılar hər kadr təzədən çəkilir ki, ayaq, çənə və buğumlar həqiqətən tərpənsin. 1 piksel = yarım xana.
(function (DQ) {
  'use strict';
  const { Art } = DQ, P = DQ.Renderer.prototype, TAU = Math.PI * 2, { D, PG, L, lerp, ctx } = Art.pen, { clamp } = DQ.ease;
  const sin = Math.sin, cos = Math.cos, near2 = (a, b) => Math.atan2(sin(a - b), cos(a - b));

  // Canlının öz oxları: u başa tərəf, v ayağa tərəf (f güzgü edir ki, ayaqlar həmişə aşağıda qalsın)
  const frame = (x, y, a, f = 1, z = 1) => { const c = cos(a), s = sin(a), T = (u, v) => [x + (u * c - v * f * s) * z, y + (u * s + v * f * c) * z]; T.a = a; T.f = f; T.z = z; return T; };
  const pts = (T, p) => { const r = []; for (let i = 0; i < p.length; i += 2) r.push(...T(p[i], p[i + 1])); return r; };
  const dot = (T, u, v, r, c) => D(...T(u, v), r * T.z, c);
  const poly = (T, c, ...p) => PG(c, ...pts(T, p));
  const bone = (T, c, w, ...p) => L(c, w * T.z, ...pts(T, p));
  const limb = (T, c, w, ...p) => { bone(T, '#120b09', w + 2, ...p); bone(T, c, w, ...p); };
  const oval = (T, u, v, ru, rv, c, r = 0) => { const g = ctx(), [x, y] = T(u, v); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, ru * T.z, rv * T.z, T.a + r * T.f, 0, TAU); g.fill(); };

  // Rənglər: hissəciklər və parıltı üçün
  const LOOK = {
    mole: { fx: ['#54445e', '#f09aa4', '#fff0d0'], glow: '255,150,170', eye: [2, -3] },
    worm: { fx: ['#c4754e', '#e9b98a', '#ffcf7a'], glow: '255,150,70', eye: [4, 0] },
    wolf: { fx: ['#8af0ff', '#ffffff', '#3a5076'], glow: '120,230,255', eye: [7, -4] },
    beetle: { fx: ['#ff7a2a', '#ffd25a', '#46303f'], glow: '255,120,40', eye: [5, 0] },
    centi: { fx: ['#e256ff', '#8f7cff', '#ffd6ff'], glow: '210,90,255', eye: [4, 0] },
  };

  // --- başlar: H başın oxları, o ağzın açılması 0..1, t vaxt, tired yorulub ---
  const HEAD = {
    mole(H, o, t, tired) {
      oval(H, -2, 0, 11, 9.8, '#231a28'); oval(H, -1, 0, 10, 8.8, '#3b2f42'); poly(H, '#4a3b53', 0, -8, 12, -3, 12, 4, 0, 8.4); oval(H, -1.5, -2, 8.4, 5.8, '#54445e'); oval(H, -2, -4.6, 5.6, 2.6, '#75617f');
      poly(H, '#2a0c10', 3, 4, 11, 3, 9.5, 6 + o * 4, 3, 7 + o * 2); poly(H, '#fff2d8', 7, 3.4, 10.4, 3, 9.6, 6.6, 7.6, 6.8); oval(H, 1, 6 + o * 2.4, 4.6, 2.2, '#8a7488');
      oval(H, 4, -3.2, 3.6, 2.8, '#8a7488'); // kor göz: yumulu qapaq və çapıq
      if (tired) { bone(H, '#120b09', 1.5, 2.4, -5, 5.6, -1.6); bone(H, '#120b09', 1.5, 5.6, -5, 2.4, -1.6); } else { bone(H, '#120b09', 1.6, 1.4, -3.4, 4, -2, 6.8, -3.2); bone(H, '#f0a0aa', 1.1, 2.4, -8, 4.6, -4.6); }
      for (const k of [0, 1, 2]) bone(H, '#cbb8cc', 0.8, 8, 1.6, 9 - k * 2.4, 8 + k * 1.4 + sin(t * 9 + k));
      for (let i = 0; i < 11; i++) { // ulduz burun
        const q = i / 11 * TAU, n = 6 + sin(t * 9 + i * 2.1) * 1.4, u = 13 + cos(q) * n * 0.72, v = 0.4 + sin(q) * n;
        bone(H, '#e8707f', 2.4, 13, 0.4, u, v); dot(H, u, v, 1.3, '#ffc2c8');
      }
      dot(H, 13.4, 0.4, 3, '#ff8f9e'); dot(H, 14.2, -0.8, 0.8, '#7a2438'); dot(H, 14.2, 1.6, 0.8, '#7a2438');
    },
    worm(H, o, t) {
      dot(H, -2, 0, 11, '#4f241f'); dot(H, -1.4, 0, 9.8, '#c4754e'); oval(H, -2, -5, 6, 3, '#e39a68');
      dot(H, 3.4, 0, 7.6, '#6d1c22'); dot(H, 4, 0, 6, '#2a080c');
      for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + t * 0.8; poly(H, '#fff2d8', 4 + cos(q - 0.2) * 6.4, sin(q - 0.2) * 7, 4 + cos(q + 0.2) * 6.4, sin(q + 0.2) * 7, 4 + cos(q) * 3, sin(q) * 3.4); }
      dot(H, 4.6, 0, 2.2 + sin(t * 8) * 0.5, '#ff7a3a');
      poly(H, '#8a4532', 3, -5.4 + o * 2, 10, -4.6 + o * 3.4, 19 - o * 9, 0, 10, 4.6 - o * 3.4, 3, 5.4 - o * 2); // orta dodaq: ağız açılanda yığılır
      for (const k of [-1, 1]) { // üst və alt çənə
        const v = q => k * q, tip = [19 - o * 5, v(0.6 + o * 14)], mid = [11 + o * 1.5, v(8 + o * 8)];
        poly(H, '#4f241f', -3, v(10.4), ...mid.map((q, i) => q + (i ? k * 1.4 : 0)), tip[0] + 1.6, tip[1], 7, v(1 + o * 6), 0, v(5));
        poly(H, k < 0 ? '#d3855a' : '#b0623f', -2, v(9.4), ...mid, ...tip, 7.4, v(2.4 + o * 6), 1, v(5.6));
        for (let i = 0; i < 4; i++) { const f = i / 4, u = lerp(7.4, tip[0], f), w0 = lerp(2.4 + o * 6, 0.6 + o * 14, f); poly(H, '#fff2d8', u, v(w0 + 0.6), u + 2.4, v(w0 + 0.6), u + 1, v(w0 - 2.6)); }
        for (const [u, w0] of [[1, 8.4], [5, 8 + o * 3], [-2.6, 7]]) { dot(H, u, v(w0), 1.7, '#3a1512'); dot(H, u, v(w0), 1.1, '#ffd25a'); }
      }
    },
    wolf(H, o, t, tired) {
      for (const [u, h] of [[-5, 9], [-1.6, 11]]) poly(H, '#2f8fc0', u - 2, -5, u - 3.4, -6 - h, u + 2.4, -6);
      poly(H, '#1c2940', -2, -7, -5, -16, 3.4, -9.4); oval(H, 1.4, -2.6, 8, 7, '#1c2940'); oval(H, 1.8, -3, 7, 5.8, '#2f4465'); oval(H, 0.6, -5.8, 4.8, 2.4, '#5a7ba8');
      poly(H, '#7a1f3a', 4, 0, 16, -1, 14, 3 + o * 5, 4, 4);
      poly(H, '#1c2940', 3, 1.6, 15.6, 2.6 + o * 7, 14, 5 + o * 7.4, 2, 6); poly(H, '#3f5a84', 3.4, 2.4, 14.4, 3.4 + o * 7, 13, 4.4 + o * 7, 3, 4.8);
      for (const u of [13, 9]) poly(H, '#eaffff', u, 2 + o * u * 0.46, u + 2, 2.4 + o * u * 0.46, u + 1.4, -1.6 + o * u * 0.4);
      poly(H, '#1c2940', 4, -7.4, 18.6, -3.4, 18.6, 1, 4, 2); poly(H, '#3f5a84', 5, -6, 17.4, -2.6, 17.4, -0.6, 5, 0.6); dot(H, 17.6, -2.6, 1.7, '#0e1420');
      for (const u of [15, 11, 7.6]) poly(H, '#eaffff', u, 0.4, u + 2.2, 0.2, u + 1.2, u > 14 ? 5 : 3.4);
      poly(H, '#1c2940', 0, -8, 0.6, -17, 6, -8); poly(H, '#5a7ba8', 1.6, -8.4, 1.8, -13.6, 4.4, -8.4);
      if (tired) bone(H, '#8af0ff', 1.2, 5.4, -3.6, 9.4, -3); else { poly(H, '#8af0ff', 4.8, -6, 10.4, -3.6, 6, -2.4); dot(H, 7.2, -3.8, 0.9, '#ffffff'); }
    },
    beetle(H, o, t, tired, heat = 0) {
      oval(H, 2, 1, 8.4, 7.6, '#1e131c'); oval(H, 2, 0.4, 7.2, 6.4, '#3a2734'); oval(H, 0.6, -3, 5, 2.4, '#6a4a5c');
      for (const k of [0, 1]) limb(H, k ? '#c98a4c' : '#8a5a34', 2, 6, 6, 11, 8.6 + o * 2 + k, 13.4, 5.4 + o * 4 + k);
      const spin = t * (tired ? 1 : 16);
      poly(H, '#120b09', 6, -8.4, 31, -2, 6, 5); // buynuz: fırlanan burğu
      for (let u = 7; u < 29; u += 0.8) { const h = 5.6 * (1 - (u - 7) / 23), s = ((u * 1.15 - spin) % 6 + 6) % 6; bone(H, s < 2 ? (heat ? '#fff0b8' : '#f4ead5') : s < 3.8 ? (heat ? '#ffb03a' : '#b9a79c') : heat ? '#d8481a' : '#6d5a5c', 1.2, u - h * 0.3, -1.8 - h, u + h * 0.3, -1.8 + h); }
      limb(H, '#8a5a34', 2, 5, -8, 9.4, -11 + sin(t * 5)); dot(H, 9.4, -11 + sin(t * 5), 1.6, '#ff9a3a');
      if (tired) bone(H, '#ffb03a', 1.4, 2.6, 1.4, 6.6, 2.4); else { dot(H, 4.6, 1, 2.7, '#120b09'); dot(H, 4.8, 1, 2, '#ffb03a'); dot(H, 5.4, 0.4, 0.9, '#fff6d0'); }
    },
    centi(H, o, t, tired) {
      for (const k of [-1, 1]) { // bığlar və oraq çənələr
        const q = n => k * (4 + n * 4 + sin(t * 5 + n + k) * 1.4);
        bone(H, '#120b09', 2.6, 5, q(0), 13, q(1.4), 21, q(2)); bone(H, '#8f7cff', 1.1, 5, q(0), 13, q(1.4), 21, q(2));
        limb(H, '#b06cf0', 3.4, 5, k * 6, 11, k * (9.6 + o * 5), 16, k * (6 + o * 6)); poly(H, '#120b09', 13, k * (9 + o * 6), 23, k * (0.4 + o * 5), 12.6, k * (3.6 + o * 6)); poly(H, '#ffd6ff', 14, k * (8 + o * 6), 21, k * (1.4 + o * 5), 13.6, k * (5 + o * 6));
      }
      dot(H, 0, 0, 10, '#17103a'); oval(H, 0.6, 0, 9, 8.4, '#3f2f8c'); oval(H, -0.4, -2.8, 6.6, 3.6, '#6a55cc'); poly(H, '#17103a', -8, -1, 3, 0, -8, 1);
      poly(H, '#8f7cff', -4, -8, -10, -12, -7, -5); poly(H, '#8f7cff', -4, 8, -10, 12, -7, 5);
      for (const [u, v, r] of [[4.6, -3.6, 2], [4.6, 3.6, 2], [1, -5.4, 1.3], [1, 5.4, 1.3]]) { dot(H, u, v, r + 0.8, '#17103a'); dot(H, u, v, r, tired ? '#7a5cb0' : '#ffe27a'); }
      dot(H, 7.8, 0, 2.4, '#e256ff');
    },
  };

  const claws = (T, u, v, dir, n, len, c) => { for (let i = 0; i < n; i++) { const q = dir + (i - (n - 1) / 2) * 0.4; limb(T, c, 1.8, u + cos(q) * 2.6, v + sin(q) * 2.6, u + cos(q) * len, v + sin(q) * len); } };
  // --- gövdələr: T gövdənin oxları (0 başdadır), s: { t, w yeriş, mode, k yorğunluğun açılması, weak zəif yerin rəngi } ---
  const BODY = {
    mole(T, s) {
      const run = q => sin(s.w * 0.75 + q), hot = s.weak;
      const hand = (q, c, far) => { // kürək kimi əllər növbə ilə qazır
        const wind = s.mode === 'wind', lay = s.mode === 'tired', u = lay ? 0 : wind ? 3 + sin(s.t * 40) * 0.5 : -6 + cos(s.w * 0.75 + q) * 8, v = lay ? 12 : wind ? 9 - far * 4 : 10 + sin(s.w * 0.75 + q) * 4;
        limb(T, far ? '#33283a' : '#4a3b53', 5.4, -13, 3, (u - 14) / 2, v * 0.6 + 3, u, v);
        claws(T, u, v, wind ? -0.3 : lay ? 0.2 : 0.35 + sin(s.w * 0.75 + q) * 0.5, 4, 9, c);
        dot(T, u, v, 5.2, '#8a4452'); dot(T, u, v, 4.2, far ? '#c9707e' : '#f09aa4'); dot(T, u - 0.6, v - 1.2, 1.8, far ? '#dc8f9a' : '#ffc2c8');
      };
      hand(Math.PI, '#d9c4a0', 1);
      limb(T, '#c9707e', 3.4, -20, 5, -22 + run(2) * 4, 11.4); claws(T, -22 + run(2) * 4, 11.4, 0.5, 3, 5, '#d9c4a0');
      const wag = sin(s.t * (s.mode === 'tired' ? 12 : 6)) * 3;
      limb(T, hot, 3.6, -26, 0, -32, -1 + wag * 0.4, -38, -4 + wag); dot(T, -26, 0, 6.4, '#8a4452'); dot(T, -26.4, 0, 5.2, hot);
      oval(T, -13, 0, 16.6, 11.6, '#3b2f42'); oval(T, -13, -1.6, 15, 9.2, '#4a3b53'); oval(T, -14, -4.6, 12, 5.4, '#5f4e6a'); oval(T, -14, -7, 7, 2.4, '#7d6a88'); oval(T, -11, 7.4, 11, 3.2, '#8a7488');
      for (let i = 0; i < 9; i++) bone(T, i & 1 ? '#33283a' : '#7d6a88', 1.1, -4 - i * 2.3, -4 + (i * 5 % 9), -7 - i * 2.3, -3 + (i * 5 % 9)); // xəz
      limb(T, '#f09aa4', 3.8, -18, 7, -17 + run(-1) * 4, 12.4); claws(T, -17 + run(-1) * 4, 12.4, 0.5, 3, 5.4, '#fff0d0');
      return () => hand(0, '#fff0d0', 0);
    },
    wolf(T, s) {
      const leg = (x, y, q, c, back) => { // qaçış: ayaq yerdə geri gedir, havada qabağa
        const lay = s.mode === 'tired', crouch = s.mode === 'wind', a = s.w * 0.62 + q, u = lay ? x + 7 : crouch ? x + (back ? -4 : 6) : x + cos(a) * 9, v = lay ? 11 : crouch ? 10 : 12.4 + Math.min(0, sin(a)) * 6, k = back ? 4.4 : -3.4;
        limb(T, c, 4.4, x, y, (x + u) / 2 + k, (y + v) / 2 - 0.6); limb(T, c, 3, (x + u) / 2 + k, (y + v) / 2 - 0.6, u, v);
        claws(T, u, v, 0.35, 3, 6, '#c8fbff'); dot(T, u, v, 2.4, c);
      };
      leg(-22, 2, 2.2, '#1c2940', 1); leg(-4, 3, 0.7, '#1c2940', 0);
      const wag = sin(s.t * 5) * 2; // quyruq: iri kristal
      limb(T, '#2f4465', 4, -24, -2, -28, -5 + wag * 0.4);
      poly(T, '#120b09', -23, -4, -28, -13 + wag * 0.6, -42, -15 + wag * 1.6, -34, -2 + wag * 0.6, -27, 2); poly(T, s.weak, -25, -4, -29, -11 + wag * 0.6, -39.4, -13.4 + wag * 1.6, -33, -3 + wag * 0.6, -27, 0.6); poly(T, '#ffffff', -27, -5, -30, -9 + wag * 0.6, -37, -12 + wag * 1.6, -30, -6 + wag * 0.6);
      for (let i = 0; i < 5; i++) { const u = -23 + i * 4.6, h = [7, 11, 14, 11, 8][i] + (s.mode === 'wind' ? 2 : 0), c = i & 1; poly(T, '#120b09', u - 3.8, -3, u - 5, -8 - h, u + 4, -4); poly(T, c ? '#49b6de' : '#2f8fc0', u - 2.6, -4, u - 4, -5.6 - h, u + 2.8, -4); poly(T, c ? '#d8fbff' : '#8af0ff', u - 2.6, -4, u - 4, -5.6 - h, u - 0.4, -4); }
      oval(T, -21, 0, 8.6, 8, '#1c2940'); poly(T, '#1c2940', -22, -7.6, -5, -8.8, -5, 8.6, -22, 7); oval(T, -5, 0, 9.6, 9, '#1c2940');
      oval(T, -21, -0.4, 7.4, 6.6, '#2f4465'); poly(T, '#2f4465', -21, -6.4, -5, -7.4, -5, 6, -21, 5); oval(T, -5, -0.4, 8.2, 7.6, '#2f4465'); oval(T, -14, -4.4, 11, 2.2, '#5a7ba8'); oval(T, -8, 5.4, 8, 2.4, '#7fa4cc');
      for (let i = 0; i < 4; i++) poly(T, '#5a7ba8', -4 + i * 1.6, -5 + i * 3.4, -9 + i, -4 + i * 3.8, -3 + i * 1.4, -1.4 + i * 3.4); // boyun xəzi
      leg(-20, 3, 0, '#3f5a84', 1); leg(-6, 4, 2.9, '#3f5a84', 0);
    },
    beetle(T, s) {
      const pulse = 0.5 + 0.5 * sin(s.t * 5), lava = `rgb(255,${90 + 90 * pulse | 0},${20 + 50 * pulse | 0})`;
      const legs = (c, off, far) => { for (let i = 0; i < 3; i++) { const u = -3 - i * 8.4, a = s.w * 0.8 + i * 2.1 + off, lay = s.mode === 'tired', x = u + (lay ? (1 - i) * 5 : cos(a) * 4 + (1 - i) * 3), v = lay ? 10 : 12.6 + Math.min(0, sin(a)) * 4; limb(T, c, 2.8, u, 5, u + (1 - i) * 4 + 1, 9.6 - far * 2, x, v); bone(T, '#ff9a3a', 1.6, (u + x) / 2 + 1, 11 - far, x, v); } };
      legs('#1e131c', Math.PI, 1);
      oval(T, -14, 3, 14.6, 8, '#2a141a'); oval(T, -14, 3, 13, 6.6, '#6d3230'); for (let i = 0; i < 4; i++) bone(T, '#2a141a', 1.2, -6 - i * 5, 3, -7 - i * 5, 9.4);
      if (s.k > 0.05) { // zireh açılanda yumşaq qarın görünür
        oval(T, -17, -1, 11.6, 7.4, '#8a2a14'); oval(T, -17.6, -1, 10, 6, s.weak); for (let i = 0; i < 3; i++) bone(T, '#c9501e', 1.2, -12 - i * 4.4, -5.6, -13 - i * 4.4, 3.6); dot(T, -23, -1.6, 3.4, '#fff0b8');
        const w = T(-3, -5), X = frame(w[0], w[1], T.a + (s.k * 0.95 + sin(s.t * 34) * 0.05) * T.f, T.f, T.z); oval(X, -13, 0, 13, 3.4, '#8a5a34'); oval(X, -13, 0, 12, 2.4, '#ffd9a0');
      } else { dot(T, -27, 1, 5, '#2a141a'); dot(T, -27, 1, 4, s.weak); }
      const h = T(0, -3), S = frame(h[0], h[1], T.a + s.k * 0.62 * T.f, T.f, T.z);
      oval(S, -13, 0.6, 15.6, 10.4, '#1e131c'); oval(S, -13, -0.4, 14.2, 8.8, '#3a2734'); oval(S, -13, -3.4, 12, 5, '#523847'); oval(S, -11, -6.2, 7, 2, '#8a6478');
      for (const p of [[-2, -4, -8, -1, -11, -4, -17, -1, -22, -3], [-6, 5, -10, 2, -16, 5, -21, 3], [-11, -4, -13, -8], [-16, 5, -18, 8], [-8, -1, -6, 5]]) { bone(S, '#5a1c10', 2.6, ...p); bone(S, lava, 1.2, ...p); }
      for (const u of [-6, -13, -20]) { poly(S, '#1e131c', u - 3, -7.4, u - 2, -13.4, u + 3, -7.8); poly(S, '#ff9a3a', u - 1.6, -10.4, u - 1.6, -12.6, u + 0.6, -10); }
      legs('#3a2734', 0, 0);
    },
  };

  // Uzun canlılar: p(d) başdan d xana arxadakı nöqtə, n bədənin görünən uzunluğu
  const LONG = {
    worm(p, n, s, tail) {
      for (let d = tail; d > 1; d -= 1.7) {
        if (d > n) continue;
        const [x, y, a] = p(d), S = frame(x, y, a, s.f), i = Math.round(d / 1.7), r = lerp(9.8, 4.4, (d / tail) ** 1.5) * (1 + 0.06 * sin(s.t * 8 - d * 0.6) + (s.mode === 'wind' ? 0.08 * sin(d) : 0));
        if (d >= tail - 0.1) { // quyruq: iynə və parlayan kisə
          const w = sin(s.t * 7) * 2.4;
          poly(S, '#120b09', 0, -4, -15, w, 0, 4); poly(S, '#8a4532', 0, -2.6, -12.6, w, 0, 2.6); dot(S, 0, 0, 7.4, '#4f241f'); dot(S, 0, 0, 6.2, s.weak); dot(S, 1.4, -2, 2.2, '#fff6d0');
          continue;
        }
        poly(S, '#4f241f', -4, -r * 0.6, -6, -r - 4.6, 3.4, -r * 0.7); poly(S, '#e9b98a', -4.6, -r - 1, -5.4, -r - 3.4, -2, -r - 0.4); // bel tikanı
        dot(S, 0, 0, r, '#4f241f'); dot(S, 0.9, 0, r - 1.2, i & 1 ? '#b0623f' : '#c4754e'); oval(S, 1, -r * 0.42, r * 0.62, r * 0.34, i & 1 ? '#cf8258' : '#e39a68'); oval(S, 0.6, r * 0.52, r * 0.66, r * 0.34, '#f0cba0'); bone(S, '#c99a70', 1, 0.6, r * 0.3, 0.6, r * 0.8);
        if (i % 2) { dot(S, 1, 0.4, 1.7, '#7d3f2e'); dot(S, 1, 0.4, 1, '#ffcf7a'); }
      }
    },
    centi(p, n, s, tail) {
      for (let d = tail; d > 1; d -= 1.75) {
        if (d > n) continue;
        const [x, y, a] = p(d), S = frame(x, y, a), i = Math.round(d / 1.75), r = lerp(8.6, 4.6, (d / tail) ** 1.3), lit = sin(s.t * 7 - i * 0.75) > 0.2;
        if (d >= tail - 0.1) {
          for (const k of [-1, 1]) { const w = sin(s.t * 6 + k) * 1.6; limb(S, '#8f7cff', 2.2, 0, k * 3, -8, k * 7 + w, -15, k * 4.6 + w); }
          dot(S, 0, 0, 7.2, '#17103a'); dot(S, 0, 0, 6, s.weak); dot(S, 1, -1.6, 2.4, '#ffffff');
          continue;
        }
        for (const k of [-1, 1]) { const q = s.w * 0.9 + i * 0.85 + (k > 0 ? 0 : 1.6), u = s.mode === 'tired' ? sin(s.t * 20 + i) * 0.6 : cos(q) * 4, e = r + 7.6 + Math.max(0, sin(q)) * 1.4; bone(S, '#120b09', 3.2, 0, k * r * 0.6, 2 + u * 0.5, k * (r + 3.4), -1 + u * 1.4, k * e); bone(S, i & 1 ? '#6a55cc' : '#8f7cff', 1.5, 0, k * r * 0.6, 2 + u * 0.5, k * (r + 3.4), -1 + u * 1.4, k * e); }
        poly(S, '#17103a', 4.4, -r * 0.7, 1, -r - 1, -5, -r * 0.9, -3.6, 0, -5, r * 0.9, 1, r + 1, 4.4, r * 0.7); poly(S, i & 1 ? '#3f2f8c' : '#4c3aa4', 3.2, -r * 0.62, 0.6, -r + 0.4, -3.6, -r * 0.76, -2.4, 0, -3.6, r * 0.76, 0.6, r - 0.4, 3.2, r * 0.62);
        bone(S, '#8f7cff', 1.2, 2.4, -r * 0.5, 0.2, -r * 0.78); bone(S, '#8f7cff', 1.2, 2.4, r * 0.5, 0.2, r * 0.78);
        dot(S, 0, 0, 2.9, '#17103a'); dot(S, 0, 0, 2.1, lit ? '#ffd6ff' : '#b03cd8');
        if (i % 3 === 0) for (const k of [-1, 1]) poly(S, '#e256ff', 1, k * r * 0.9, -4, k * (r + 4), -3, k * r * 0.8);
      }
    },
  };

  // Üz şəkli: göstərici və ekran kənarındakı ox üçün
  DQ.bossFace = kind => Art.pen.art('face' + kind, 34, 28, () => HEAD[kind](frame(kind === 'beetle' || kind === 'centi' ? 10 : 12, kind === 'wolf' ? 18 : kind === 'beetle' ? 15 : 14, 0, 1, 0.86), 0.45, 0.4, false));
  const SHOT = {
    wolf: () => Art.pen.art('shotwolf', 16, 10, () => { PG('#2f8fc0', 1, 5, 7, 1, 15, 5, 7, 9); PG('#c8fbff', 3, 5, 7, 2, 13, 5); }),
    beetle: () => Art.pen.art('shotbeetle', 16, 12, () => { PG('#d8481a', 1, 6, 9, 1, 9, 11); D(10, 6, 5, '#ff7a2a'); D(11, 6, 3, '#ffe27a'); }),
    centi: () => Art.pen.art('shotcenti', 13, 13, () => { D(6.5, 6.5, 5.4, '#8a2ab8'); D(6.5, 6.5, 3.8, '#e256ff'); D(5.6, 5.4, 1.8, '#ffffff'); }),
  };

  const sheet = document.createElement('canvas');
  P.drawMonster = function (game) {
    const m = game.s.monster, s = game.s, B = m && DQ.BOSSES[m.kind];
    this.drawShots(game);
    if (!B || m.layer !== s.layer) { this.beast = null; return; }
    const b = this.beast && this.beast.m === m ? this.beast : (this.beast = { m, f: 1, open: 0, k: 0, wave: 0, n: B.tail, at: this.time }), dt = Math.min(0.1, this.time - b.at), t = this.time, calm = DQ.calm(), look = LOOK[m.kind];
    b.at = t;
    const move = m.mode === 'come' || m.mode === 'dash' || m.mode === 'flee', tired = m.mode === 'tired', dead = m.mode === 'die', die = dead ? clamp(1 - m.left / 1.7) : 0;
    const want = m.mode === 'dash' ? 1 : m.mode === 'wind' ? 0.75 + 0.2 * sin(t * 30) : dead ? 0.9 : tired ? 0.35 + 0.1 * sin(t * 5) : 0.25 + 0.2 * sin(t * 6);
    b.open += (want - b.open) * Math.min(1, dt * 14); b.k += ((tired || dead ? 1 : 0) - b.k) * Math.min(1, dt * 9);
    const a = B.long ? m.a : m.b, c = cos(a);
    if (c < -0.25) b.f = -1; else if (c > 0.25) b.f = 1; // şaquli gedəndə tez-tez çevrilməsin

    if (m.kind === 'mole' && m.ear && !m.deaf && !dead) { // eşitdiyi səs dalğaları
      b.wave -= dt;
      if (b.wave <= 0) { b.wave = 0.5; this.rings.push({ x: s.px, y: s.py, r: 17, t: 0, d: 0.9, c: 'rgba(190,232,255,.4)' }); }
    }

    // bədənin bütün nöqtələri və onların tutduğu yer
    const T = game.trail, jig = dead && !calm ? (Math.random() - 0.5) * 1.4 : m.mode === 'wind' && !calm ? (Math.random() - 0.5) * 0.5 : 0;
    const at = d => { const i = Math.min(T.length - 1, Math.max(0, d)), q = i | 0, u = T[q] || m, v = T[Math.min(T.length - 1, q + 1)] || u, k = i - q; return [lerp(u.x, v.x, k), lerp(u.y, v.y, k)]; };
    const p = d => { // yolun üstündə, eninə dalğalanır
      const [x, y] = at(d), [x0, y0] = at(d - 1.5), [x1, y1] = at(d + 1.5), q = x0 === x1 && y0 === y1 ? m.a : Math.atan2(y0 - y1, x0 - x1), w = calm ? 0 : sin(t * 6 - d * 0.42) * Math.min(1, d / 6) * (tired ? 0.25 : 0.8);
      return [(x - sin(q) * w) * 2 - ox, (y + cos(q) * w) * 2 - oy, q];
    };
    let x0 = m.x, x1 = m.x, y0 = m.y, y1 = m.y, ox = 0, oy = 0;
    if (B.long) for (let d = 0; d <= B.tail + 2; d += 3) { const [x, y] = at(d); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } else { const x = m.x - cos(a) * B.tail, y = m.y - sin(a) * B.tail; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const hw = this.canvas.width / this.cell / 2 + 1, hh = this.canvas.height / this.cell / 2 + 1, pad = 17;
    x0 = Math.floor(Math.max(x0 - pad, this.cam.x - hw)); x1 = Math.ceil(Math.min(x1 + pad, this.cam.x + hw)); y0 = Math.floor(Math.max(y0 - pad, this.cam.y - hh)); y1 = Math.ceil(Math.min(y1 + pad, this.cam.y + hh));
    const w = (x1 - x0) * 2, h = (y1 - y0) * 2, spot = game.weakSpot(m);
    if (w > 4 && h > 4) {
      ox = x0 * 2; oy = y0 * 2;
      const beat = 0.5 + 0.5 * sin(t * (tired ? 14 : 5)), g0 = tired ? 150 + 100 * beat : 120 + 50 * beat;
      const st = { t: calm ? 0.4 : t, w: m.walk, mode: m.mode, k: b.k, f: b.f, weak: `rgb(255,${g0 | 0},${tired ? 60 + 120 * beat | 0 : 70})` };
      const hx = (m.x + jig) * 2 - ox, hy = (m.y + jig) * 2 - oy, bend = clamp(near2(m.a, m.b), -0.8, 0.8), n = dead ? B.tail * (1 - die * 1.05) : B.tail;
      const wash = clamp((calm ? 0.12 : 0.36) * clamp(m.hurt / 0.1) + (dead ? die * die * (0.6 + 0.4 * sin(t * 40)) : 0)), tone = game.world.layer.key === 'abyss' ? [0.86, 0.72, 1.24] : null;
      Art.pen.live(sheet, w, h, () => {
        if (B.long) { LONG[m.kind](p, n, st, B.tail); HEAD[m.kind](frame(hx, hy, m.a, b.f), clamp(b.open), st.t, tired); } else {
          const z = 1 + (calm ? 0 : (tired ? 0.02 : 0.012) * sin(t * (tired ? 7 : 3))), body = frame(hx, hy + (move && !calm ? Math.abs(sin(m.walk * 0.6)) * -1 : 0), m.b, b.f, z), over = BODY[m.kind](body, st);
          HEAD[m.kind](frame(...body(m.kind === 'wolf' ? 3 : 0, m.kind === 'wolf' ? -4 : 0), m.b + bend + (tired ? 0.22 * b.f : 0), b.f, z), clamp(b.open), st.t, tired, m.mode === 'dash' || m.mode === 'wind' ? 1 : 0);
          if (over) over();
        }
      }, wash, tone);
      const [X, Y] = this.toScreen(x0, y0);
      this.ctx.drawImage(sheet, 0, 0, w, h, Math.round(X), Math.round(Y), w * this.cell / 2, h * this.cell / 2);
      if (B.long && dead) while (b.n > n) { const [x, y] = at(b.n); this.burst(x, y, 9, look.fx[Math.random() * 3 | 0], 30, 1.3, 0.6, 40); b.n -= 1.75; }
    }
    // işıq: gözlər, zəif yer
    const ex = m.x + cos(m.a) * look.eye[0] / 2, ey = m.y + sin(m.a) * look.eye[0] / 2;
    this.halo(ex, ey, m.mode === 'wind' ? 15 : 11, m.mode === 'wind' ? '255,70,40' : look.glow, m.mode === 'wind' ? 0.45 : 0.14);
    if (!dead) this.halo(spot.x, spot.y, tired ? 11 : 6, '255,190,80', tired ? 0.5 : 0.22);

    if (move && !dead) { // qazılan torpaq
      const L = game.world.layer, n = m.mode === 'dash' ? 3 : 1;
      if (Math.random() < 0.6) this.burst(m.x + cos(m.a) * 5, m.y + sin(m.a) * 5, n, Art.rgb(Math.random() < 0.7 ? L.dirt : L.stone), m.mode === 'dash' ? 42 : 24, 1.1, 0.6, 60);
      if (m.kind !== 'mole' && Math.random() < 0.25) this.burst(m.x, m.y, 1, look.fx[Math.random() * 2 | 0], 9, 0.7, 0.8, m.kind === 'beetle' ? -12 : 6);
    }
    if (dead && Math.random() < 0.5) { const q = Math.random() * B.tail, x = B.long ? at(q)[0] : m.x - cos(a) * q, y = B.long ? at(q)[1] : m.y - sin(a) * q; this.burst(x, y, 6, look.fx[Math.random() * 3 | 0], 34, 1.2, 0.6, 20); if (Math.random() < 0.35) this.rings.push({ x, y, r: 6, t: 0, d: 0.3, c: '#fff0b8' }); }
    this.shake = Math.max(this.shake, (dead ? 1.2 : m.mode === 'dash' ? 0.9 : 0.3) * clamp(1 - Math.hypot(m.x - s.px, m.y - s.py) / 45));
  };

  // Hara atılacağını göstərən qırmızı yol
  P.lane = function (m) {
    if (m.mode !== 'wind') return;
    const g = this.ctx, z = this.cell, [X, Y] = this.toScreen(m.x, m.y), len = DQ.BOSS.reach * z, w = 5 * z, lock = m.left <= 0.34, k = lock ? 1 : 0.7, run = DQ.calm() ? 0 : this.time * 1.6 % 1;
    g.save(); g.translate(X, Y); g.rotate(m.a); g.globalAlpha = k;
    const q = g.createLinearGradient(0, 0, len, 0); q.addColorStop(0, 'rgba(255,62,30,0)'); q.addColorStop(0.15, lock ? 'rgba(255,62,30,.42)' : 'rgba(255,62,30,.26)'); q.addColorStop(1, 'rgba(255,62,30,.1)');
    g.fillStyle = q; g.fillRect(0, -w, len, w * 2);
    g.fillStyle = lock ? '#ff5a3a' : '#e0452f'; g.fillRect(0, -w, len, z * 0.5); g.fillRect(0, w - z * 0.5, len, z * 0.5);
    for (let i = 0; i < 6; i++) { const x = (i + run) / 6 * len, q = w * 0.62; g.globalAlpha = k * 0.75 * Math.min(1, (len - x) / (len * 0.25)); g.beginPath(); g.moveTo(x - z * 2, -q); g.lineTo(x, -q); g.lineTo(x + z * 3, 0); g.lineTo(x, q); g.lineTo(x - z * 2, q); g.lineTo(x + z, 0); g.fill(); }
    g.restore();
  };

  P.drawShots = function (game) {
    for (const q of game.shots) { this.halo(q.x, q.y, 6, LOOK[q.kind].glow, 0.55); this.put(SHOT[q.kind](), q.x, q.y, { r: q.kind === 'centi' ? this.time * 6 : Math.atan2(q.vy, q.vx) }); }
  };

  // Hər şeyin üstündə: hədəf işarəsi, can zolağı, ekrandan kənardakı bossa ox
  P.drawBossOver = function (game) {
    const m = game.s.monster, s = game.s;
    if (!m || !this.beast || m.mode === 'die') return;
    this.lane(m); // qaranlığın üstündə çəkilir: həmişə görünsün
    const g = this.ctx, z = this.cell, t = this.time, [X, Y] = this.toScreen(m.x, m.y), w = this.canvas.width, h = this.canvas.height;
    if (m.mode === 'tired') { // vurulacaq yer: dörd künc yığılıb-açılır
      const q = game.weakSpot(m), [x, y] = this.toScreen(q.x, q.y), r = (5.4 + (DQ.calm() ? 0 : sin(t * 8) * 0.9)) * z, e = 2.4 * z, l = 0.9 * z;
      for (const [d, c] of [[l * 0.5, '#2a1a14'], [0, '#ffe27a']]) { g.fillStyle = c; for (const i of [-1, 1]) for (const j of [-1, 1]) { g.fillRect(x + i * r - (i > 0 ? e : 0) - d, y + j * r - (j > 0 ? l : 0) - d, e + d * 2, l + d * 2); g.fillRect(x + i * r - (i > 0 ? l : 0) - d, y + j * r - (j > 0 ? e : 0) - d, l + d * 2, e + d * 2); } }
    }
    if (m.deaf > 0.5) this.label('?', m.x, m.y - 15, 7, '#bfe6ff');
    const edge = 26 * this.dpr;
    if (X > -z * 4 && X < w + z * 4 && Y > -z * 4 && Y < h + z * 4) {
      const W0 = 9, B = DQ.BOSSES[m.kind], x = m.x - W0 - (B.long ? 0 : cos(m.b) * B.tail / 2), y = m.y - (B.long ? 11.5 : 14) - Math.abs(sin(m.b)) * (B.long ? 0 : 4), k = m.hp / m.max;
      this.rect(x - 0.6, y - 0.6, W0 * 2 + 1.2, 2.6, '#120b09'); this.rect(x, y, W0 * 2, 1.4, '#4a1a16'); this.rect(x, y, W0 * 2 * k, 1.4, m.hurt ? '#ffe0c8' : '#e0452f'); this.rect(x, y, W0 * 2 * k, 0.45, '#ff9a7a');
      for (const q of [1 / 3, 2 / 3]) this.rect(x + W0 * 2 * q - 0.2, y, 0.4, 1.4, '#120b09');
      return;
    }
    const a = Math.atan2(Y - h / 2, X - w / 2), k = Math.min((w / 2 - edge) / Math.abs(cos(a) || 1e-6), (h / 2 - edge * 3.2) / Math.abs(sin(a) || 1e-6)), x = w / 2 + cos(a) * k, y = h / 2 + sin(a) * k, r = 15 * this.dpr;
    g.fillStyle = '#120b09'; g.beginPath(); g.arc(x, y, r + 2 * this.dpr, 0, TAU); g.fill(); g.fillStyle = '#5a1f1a'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#ff5a3a'; g.beginPath(); g.moveTo(r + 9 * this.dpr, 0); g.lineTo(r + 2 * this.dpr, -6 * this.dpr); g.lineTo(r + 2 * this.dpr, 6 * this.dpr); g.fill(); g.restore();
    const im = DQ.bossFace(m.kind), q = this.dpr * 0.85; g.drawImage(im, x - im.width * q / 2, y - im.height * q / 2, im.width * q, im.height * q);
  };

  P.bossEvent = function (e, game) {
    const s = game.s, m = s.monster, up = v => { this.shake = Math.max(this.shake, v); }, ring = (x, y, r, d, c, fire) => this.rings.push({ x, y, r, t: 0, d, c, fire });
    if (e.type === 'monsterwake') { up(2.4); if (m) for (const d of [0.5, 0.8, 1.1]) ring(m.x, m.y, 28, d, '#ff6a4a'); }
    else if (e.type === 'bosswind') { if (m) this.burst(m.x, m.y, 10, '#ff6a4a', 20, 0.9, 0.5, 0); }
    else if (e.type === 'bossdash') { if (m) { ring(m.x, m.y, 12, 0.35, '#ffb08a'); this.burst(m.x, m.y, 16, Art.rgb(game.world.layer.dirt), 34, 1.4, 0.7, 40); } up(1.2); }
    else if (e.type === 'monsterhit') { up(3); this.burst(s.px, s.py, 26, '#ff6a4a', 44, 1.1, 0.6, 40); ring(s.px, s.py, 12, 0.3, '#ff6a4a'); }
    else if (e.type === 'shothit') { up(1.6); this.burst(e.a, e.b, 14, LOOK[e.c].fx[0], 34, 1, 0.5, 20); }
    else if (e.type === 'shotend') this.burst(e.a, e.b, 5, LOOK[e.c].fx[0], 16, 0.8, 0.35, 20);
    else if (e.type === 'bosshit') {
      const c = m ? LOOK[m.kind].fx : ['#fff'];
      this.burst(e.a, e.b, e.d ? 9 : 4, e.d ? c[Math.random() * 3 | 0] : '#ffe28a', 40, 1, 0.45, 40); if (e.d) this.burst(e.a, e.b, 3, '#ffffff', 26, 1.4, 0.2, 0);
      if (e.c >= 0.01) this.text(e.a + (Math.random() - 0.5) * 5, e.b - 4, String(Math.max(1, Math.round(e.c * 100))), e.d ? '#ffe27a' : '#d8cfc4', e.c > 0.09);
      up(e.d ? 0.8 : 0.3);
    } else if (e.type === 'bossroar') { up(3); for (const d of [0.4, 0.65, 0.9]) ring(e.a, e.b, 24, d, '#ff6a4a'); this.burst(e.a, e.b, 30, '#ffb08a', 46, 1.2, 0.6, 0); }
    else if (e.type === 'monsterlava') { up(2.4); this.burst(e.a, e.b, 34, '#ffb34e', 40, 1.4, 0.9, -10); ring(e.a, e.b, 16, 0.5, '#ffb34e', true); }
    else if (e.type === 'bossgulp') this.burst(e.a, e.b, 8, '#ffd25a', 18, 1, 0.3, 0);
    else if (e.type === 'bossdying') { up(2.6); ring(e.a, e.b, 20, 0.6, '#ffffff'); }
    else if (e.type === 'bossdown') {
      const { x, y } = e.c, c = LOOK[e.a].fx;
      up(5); this.flash = 1; ring(x, y, 34, 0.9, '#ffffff', true); ring(x, y, 24, 0.6, '#ffd25a', true);
      for (const q of c) this.burst(x, y, 34, q, 62, 1.6, 1.2, 40);
      this.burst(x, y, 30, '#ffd25a', 44, 1.2, 1.1, 30);
    }
  };
})(globalThis.DQ = globalThis.DQ || {});
