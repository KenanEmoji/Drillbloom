// Görüntü: dünya xana ölçüsündə ImageData-ya çəkilir, sonra böyüdülür. Bütün qrafika kodla yaradılır.
(function (DQ) {
  'use strict';
  const { M, W, SURF, SOLID, ORES, hash2 } = DQ;

  const TEX = new Uint8Array(4096);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    TEX[y * 64 + x] = Math.min(3, Math.floor((hash2(x >> 1, y >> 1, 5) * 0.65 + hash2(x, y, 6) * 0.35) * 4));
  }
  const SHADE = [0.86, 0.95, 1.03, 1.12];
  const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;

  // Göyün rəngləri: [vaxt, yuxarı, aşağı, təpələr, buludun əlavəsi, yerə düşən işıq, ulduzlar]
  const NIGHT = [[9, 12, 34], [36, 50, 96], [22, 26, 52], [8, 10, 18], [0.45, 0.5, 0.76], 1];
  const NOON = [[82, 150, 216], [190, 226, 238], [98, 134, 142], [46, 40, 32], [1, 1, 1], 0];
  const SUNSET = [[58, 74, 122], [244, 164, 104], [122, 84, 104], [22, 18, 20], [1, 0.97, 0.94], 0];
  const DAWN = [[52, 62, 118], [232, 144, 130], [88, 72, 110], [24, 16, 18], [0.74, 0.7, 0.84], 0.3];
  const SKY = [
    [0, ...DAWN], [0.07, [96, 128, 186], [255, 206, 166], [112, 104, 136], [34, 26, 20], [0.95, 0.91, 0.92], 0],
    [0.18, ...NOON], [0.4, ...NOON], [0.49, ...SUNSET], [0.55, ...SUNSET],
    [0.64, [26, 28, 66], [126, 70, 106], [54, 42, 76], [10, 8, 14], [0.62, 0.6, 0.8], 0.5],
    [0.72, ...NIGHT], [0.93, ...NIGHT], [1, ...DAWN],
  ];
  const skyAt = DQ.skyAt = function (t) {
    let i = 1;
    while (SKY[i][0] < t) i++;
    const a = SKY[i - 1], b = SKY[i], k = (t - a[0]) / (b[0] - a[0]);
    const mix = n => a[n].map((v, j) => v + (b[n][j] - v) * k);
    const sun = t < 0.6, u = sun ? t / 0.6 : (t - 0.6) / 0.4, low = mix(2);
    return {
      top: mix(1), low, hill: mix(3), cloud: mix(4), amb: mix(5), stars: a[6] + (b[6] - a[6]) * k,
      sun, x: 68 * u - 34, y: 62 - 36 * Math.pow(Math.sin(Math.PI * u), 0.3125), // günəş və ay soldan sağa keçir
      beam: (low[0] + low[1] + low[2]) / 765, dark: 1 - (a[5][0] + (b[5][0] - a[5][0]) * k),
    };
  };
  const HOLE = 104; // mağaraların tavanındakı dəlik: göy və işıq oradan görünür
  const PIX = [0, 0, 0];

  // Xəzinə sandığı: 1 hərf = 1 xana
  const CHEST = document.createElement('canvas');
  (rows => {
    const col = { k: '#1a100c', a: '#e8b04a', b: '#9a6234', d: '#6f4422', c: '#ffe27a', w: '#fff6df' }, g = CHEST.getContext('2d');
    CHEST.width = rows[0].length; CHEST.height = rows.length;
    rows.forEach((r, y) => [...r].forEach((q, x) => { if (col[q]) { g.fillStyle = col[q]; g.fillRect(x, y, 1, 1); } }));
  })(['.kkkkkkkkk.', 'kabbbbbbbak', 'kabbbbbbbak', 'kkkkkckkkkk', 'kaddkwkddak', 'kadddkdddak', 'kadddddddak', 'kkkkkkkkkkk']);

  function wave(x, s) { // 1 ölçülü hamar küy: təpələr və tavan üçün
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return hash2(i, 0, s) * (1 - u) + hash2(i + 1, 0, s) * u;
  }

  DQ.wave = wave;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.low = document.createElement('canvas');
      this.lctx = this.low.getContext('2d');
      this.house = document.createElement('canvas'); this.house.width = 184; this.house.height = 68; // baza binaları, 1 piksel = yarım xana
      this.cam = { x: DQ.HOME_X, y: SURF - 9, set: false };
      this.off = { x: 0, y: 0 }; this.veil = 0;
      this.fx = [];
      this.texts = [];
      this.rockets = [];
      this.rings = [];
      this.hot = new Map(); // təzə obsidian: xana → yaranma vaxtı
      this.shake = 0;
      this.spin = 0; this.open = 0; this.heat = 0; // pərlərin fırlanması, açılması, qızması
      this.grow = 1; this.flash = 0;               // təkamül animasiyası
      this.time = 0;
      this.pal = new Float32Array(64 * 4 * 3);
      this.palLayer = null;
      this.resize();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(200, Math.round(window.innerWidth * dpr)), h = Math.max(200, Math.round(window.innerHeight * dpr));
      this.canvas.width = w; this.canvas.height = h;
      this.dpr = dpr;
      this.cell = Math.max(2, Math.floor(Math.min(w, h) / 88));
      this.cols = Math.ceil(w / this.cell) + 2;
      this.rows = Math.ceil(h / this.cell) + 2;
      this.low.width = this.cols; this.low.height = this.rows;
      this.img = this.lctx.createImageData(this.cols, this.rows);
      this.buf = new Uint32Array(this.img.data.buffer);
      this.gw = (this.cols >> 2) + 3; this.gh = (this.rows >> 2) + 3;
      this.glow = new Float32Array(this.gw * this.gh);
      this.tmp = new Float32Array(this.gw * this.gh);
    }

    palette(layer) {
      if (this.palLayer === layer) return;
      this.palLayer = layer;
      const set = (m, c) => {
        for (let v = 0; v < 4; v++) for (let k = 0; k < 3; k++) this.pal[(m * 4 + v) * 3 + k] = c[k] * SHADE[v];
      };
      set(M.AIR, layer.tunnel); set(M.DIRT, layer.dirt); set(M.STONE, layer.stone); set(M.HARD, layer.rock);
      set(M.SAND, layer.key === 'sand' ? [232, 200, 124] : [186, 166, 130]);
      set(M.WATER, [40, 104, 214]); set(M.LAVA, [255, 120, 30]); set(M.OBSIDIAN, [42, 27, 28]);
      set(M.BEDROCK, [38, 36, 42]); set(M.SEAL, [210, 160, 50]); set(M.GRASS, [104, 150, 62]);
      ORES.forEach((o, i) => set(M.ORE + i, o.color));
      for (let v = 0; v < 4; v++) for (let k = 0; k < 3; k++) { // tunel fonu sakit olsun
        this.pal[v * 3 + k] = layer.tunnel[k] * (0.94 + v * 0.04);
      }
    }

    worldX(clientX) { return this.cam.x + (clientX * this.dpr - this.canvas.width / 2 - this.sx) / this.cell; }
    toScreen(x, y) {
      return [(x - this.cam.x) * this.cell + this.canvas.width / 2 + this.sx, (y - this.cam.y) * this.cell + this.canvas.height / 2 + this.sy];
    }

    draw(game, dt, ui) {
      const { ctx, canvas, cell, cols, rows, cam } = this;
      this.time += dt;
      if (this.map !== game.world) { this.map = game.world; this.hot.clear(); this.rings.length = 0; }
      this.palette(game.world.layer);
      this.sky = skyAt(ui.day || 0);

      if (this.look && ((this.look.t -= dt) < 0 || !game.docked)) this.look = null; // tikilən evə baxır, sonra insana qayıdır
      const f = game.focus, off = this.off, soft = cam.set ? 1 - Math.exp(-dt * 3.2) : 1; // panellərin payı ayrıca və yavaş dəyişir
      off.x += ((ui.camSide || 0) - off.x) * soft; off.y += ((ui.camShift || 0) - off.y) * soft;
      const tx = (this.look ? this.look.x : f.x + f.vx * 0.12) + off.x, ty = f.y + f.vy * 0.12 + off.y;
      if (!cam.set || Math.hypot(tx - cam.x, ty - cam.y) > 60) { cam.x = tx; cam.y = ty; cam.set = true; }
      const q = 1 - Math.exp(-dt * 7);
      cam.x += (tx - cam.x) * q; cam.y += (ty - cam.y) * q;
      const half = canvas.width / cell / 2;
      cam.x = half * 2 > W + 8 ? W / 2 : Math.max(half - 4, Math.min(W - half + 4 + off.x * 1.4, cam.x)); // sağdakı panel qədər artıq sürüşür ki, insan altında qalmasın

      this.shake *= DQ.calm() ? 0 : Math.exp(-dt * 9);
      this.sx = Math.round((Math.random() - 0.5) * this.shake * cell);
      this.sy = Math.round((Math.random() - 0.5) * this.shake * cell);

      const left = Math.round(cam.x * cell - canvas.width / 2), top = Math.round(cam.y * cell - canvas.height / 2);
      const ox = Math.floor(left / cell), oy = Math.floor(top / cell);
      this.world(game, ox, oy);
      this.lctx.putImageData(this.img, 0, 0);
      const dark = game.world.layer.open ? this.sky.dark : 0;
      if (oy < SURF) this.drawHills(game, ox, oy, dark);

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(this.low, 0, 0, cols, rows, ox * cell - left + this.sx, oy * cell - top + this.sy, cols * cell, rows * cell);

      this.bx = this.sx - left; this.by = this.sy - top; // xananın ekrandakı başlanğıcı
      if (oy < SURF) { this.drawStars(game, dt); this.drawTown(game, dark, dt); this.base(game, dark); }
      this.drawChests(game);
      this.drawBits(game);
      this.drawMonster(game);
      this.drawHose(game);
      this.drawHatch(game);
      this.drill(game, dt);
      if (game.hose) { const [x, y, r] = this.nozzle; this.put(DQ.Art.nozzle(), x, y, { r, ax: 0.35 }); }
      this.drawHeat(game);
      this.drawBombs(game);
      this.drawMan(game, dt);
      this.drawRings(dt);
      this.drawRockets(dt);
      this.drawFx(dt, game);
      this.guide(game, ui);
      if (ui.stick) this.stick(ui.stick);
      if (this.veil > 0) { ctx.fillStyle = `rgba(8,5,4,${Math.min(1, this.veil).toFixed(3)})`; ctx.fillRect(0, 0, canvas.width, canvas.height); this.veil -= dt * 1.7; } // evə qayıdış qaranlıqdan açılır
    }

    world(game, ox, oy) {
      const { cols, rows, buf, pal, time } = this;
      const w = game.world, c = w.c, seen = w.seen, H = w.H, layer = w.layer;
      const { x: px, y: py } = game.pose, R = game.st.light, R2 = R * R;
      const potionGlow = game.s.effects.glow > 0;
      const flick = 0.985 + Math.sin(time * 11) * 0.015;
      this.glowMap(w, ox, oy);
      const { glow, gw } = this, amb = layer.open ? this.sky.amb : [1, 1, 1];
      const gx0 = ox >> 2, gy0 = oy >> 2;
      const twinkle = Math.floor(time * 5);

      // səth üçün sütunlar
      const sky = oy < SURF;
      let h1, h2;
      if (sky) {
        h1 = new Float32Array(cols); h2 = new Float32Array(cols);
        for (let i = 0; i < cols; i++) {
          const x = ox + i, p = this.cam.x;
          if (layer.open) {
            h1[i] = SURF - 8 - wave((x - p * 0.5) / 16, 11) * 16;
            h2[i] = SURF - 18 - wave((x - p * 0.75) / 26, 12) * 22;
          } else {
            h1[i] = SURF - 4 - wave((x - p * 0.4) / 9, 13) * 18;
            h2[i] = SURF - 50 + wave(x / 7, 14) * 14 + (hash2(x >> 1, 1, 15) > 0.86 ? 7 : 0);
          }
        }
      }

      for (let j = 0; j < rows; j++) {
        const y = oy + j;
        let o = j * cols;
        if (y >= H) { for (let i = 0; i < cols; i++) buf[o++] = 0xff1a110c; continue; }
        const row = y * W;
        const gy = (y - gy0 * 4) / 4, gj = gy | 0, gf = gy - gj;
        const deep = Math.max(0, Math.min(1, (y - SURF) / 12)); // günün işığı torpağın üstünə düşür, dərinə yox
        const ar = amb[0] + (1 - amb[0]) * deep, ag = amb[1] + (1 - amb[1]) * deep, ab = amb[2] + (1 - amb[2]) * deep;
        for (let i = 0; i < cols; i++, o++) {
          let x = ox + i;
          if (y < SURF && (y < 0 || x < 0 || x >= W || c[row + x] === M.AIR)) { buf[o] = this.skyColor(layer, x, y, h1[i], h2[i]); continue; }
          x = x < 0 ? 0 : x >= W ? W - 1 : x; // dünyanın kənarı son sütunla davam edir
          const n = row + x, m = c[n], v = TEX[((y & 63) << 6) + (x & 63)];
          let p = (m * 4 + v) * 3;
          let r = pal[p], g = pal[p + 1], b = pal[p + 2];

          // işıq
          const dx = x + 0.5 - px, dy = y + 0.5 - py, d2 = dx * dx + dy * dy;
          let l = seen[n] / 255;
          if (game.isRareRevealed(n)) l = Math.max(l, 0.8);
          if (l > 0) l *= d2 < R2 ? 0.64 + 0.5 * (1 - d2 / R2) * flick : 0.64;

          if (m >= M.ORE) {
            const up = c[n - W] !== m || c[n - 1] !== m, dn = (y + 1 < H && c[n + W] !== m) || c[n + 1] !== m;
            const o2 = ORES[m - M.ORE];
            if (up) { r = r * 0.45 + o2.hi[0] * 0.55; g = g * 0.45 + o2.hi[1] * 0.55; b = b * 0.45 + o2.hi[2] * 0.55; }
            else if (dn) { r *= 0.62; g *= 0.62; b *= 0.62; }
            if (((x * 7 + y * 13 + twinkle) & 127) === 0) { r = o2.hi[0]; g = o2.hi[1]; b = o2.hi[2]; l *= 1.3; }
            if (o2.glow) l = Math.max(l, l * 0.5 + 0.25 * (seen[n] ? 1 : 0.3));
          } else if (m === M.WATER) {
            if (c[n - W] !== M.WATER) { r = 134; g = 200; b = 255; }
            else { const k = 0.92 + 0.1 * Math.sin(x * 0.5 + y * 0.35 + time * 2.4); r *= k; g *= k; b *= k; }
          } else if (m === M.LAVA) {
            const k = 0.5 + 0.25 * Math.sin(x * 0.55 + time * 1.7) + 0.25 * Math.sin(y * 0.8 - time * 1.2 + x * 0.25);
            r = 226 + 29 * k; g = 62 + 128 * k * k; b = 14 + 36 * k;
            if (c[n - W] === M.AIR) { r = 255; g = 220; b = 110; }
            l = Math.max(0.12, l * 1.25 + (seen[n] ? 0.25 : 0));
          } else if (m === M.OBSIDIAN) { // qabığın çatları əvvəl narıncı yanır, soyuduqca sönür
            if (DQ.CRACK[((y & 63) << 6) + (x & 63)]) {
              const h = this.hot.size ? this.obsidianHeat(n) : 0.16;
              r = 90 + 165 * h; g = 24 + 150 * h * h; b = 16 + 40 * h;
              if (h > 0.2) l = Math.max(l, h * (seen[n] ? 1 : 0.3)); else l *= 1.2;
            } else if (!SOLID[c[n - W]]) { r = 90; g = 60; b = 58; }
          } else if (m === M.SEAL) {
            if (((x + y) >> 2) & 1) { r = 44; g = 34; b = 30; }
          } else if (m === M.BEDROCK) {
            if (((x ^ y) & 3) === 0) { r *= 1.35; g *= 1.35; b *= 1.35; }
          } else if (SOLID[m]) {
            const a = c[n - W];
            if (!SOLID[a]) { r *= 1.22; g *= 1.22; b *= 1.18; }
            else if (y + 1 < H && !SOLID[c[n + W]]) { r *= 0.8; g *= 0.8; b *= 0.82; }
          } else if (SOLID[c[n - W]] || (y > 1 && SOLID[c[n - 2 * W]])) { r *= 0.72; g *= 0.72; b *= 0.72; }

          // lava parıltısı
          const gx = (x - gx0 * 4) / 4, gi = gx | 0, gu = gx - gi, a = gj * gw + gi;
          const e = (glow[a] * (1 - gu) + glow[a + 1] * gu) * (1 - gf) + (glow[a + gw] * (1 - gu) + glow[a + gw + 1] * gu) * gf;
          r *= l * ar + e * 0.95; g *= l * ag + e * 0.36; b *= l * ab + e * 0.12;
          r += 7; g += 5; b += 7;
          buf[o] = 0xff000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r);
        }
      }
    }

    glowMap(w, ox, oy) {
      const { glow, tmp, gw, gh } = this, c = w.c;
      glow.fill(0);
      const x0 = (ox >> 2) * 4, y0 = (oy >> 2) * 4;
      let any = false;
      for (let j = 0; j < gh * 4; j += 2) {
        const y = y0 + j;
        if (y < SURF || y >= w.H) continue;
        for (let i = 0; i < gw * 4; i += 2) {
          const x = x0 + i;
          if (x < 0 || x >= W) continue;
          const m = c[y * W + x];
          if (m === M.LAVA) { glow[(j >> 2) * gw + (i >> 2)] += 0.42; any = true; }
          else if (m === M.OBSIDIAN && this.hot.size) { const h = this.obsidianHeat(y * W + x); if (h > 0.3) { glow[(j >> 2) * gw + (i >> 2)] += 0.3 * h; any = true; } }
        }
      }
      if (!any) return;
      for (let pass = 0; pass < 3; pass++) {
        for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
          const a = j * gw + i;
          tmp[a] = (glow[a] * 2 + (i ? glow[a - 1] : 0) + (i < gw - 1 ? glow[a + 1] : 0)) / 4;
        }
        for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
          const a = j * gw + i;
          glow[a] = (tmp[a] * 2 + (j ? tmp[a - gw] : 0) + (j < gh - 1 ? tmp[a + gw] : 0)) / 4;
        }
      }
    }

    // Açıq göy: qradiyent, günəş və ya ay, ulduzlar, buludlar. Nəticə PIX-dədir
    openSky(x, y) {
      const { top: a, low: b, cloud, stars, sun } = this.sky;
      let t = Math.max(0, Math.min(1, (y + 30) / (SURF + 24)));
      t = Math.floor((t * t) * 14 + ((x + y) & 1) * 0.5) / 14; // zolaqlı piksel qradiyenti
      let r = a[0] + (b[0] - a[0]) * t, g = a[1] + (b[1] - a[1]) * t, u = a[2] + (b[2] - a[2]) * t;
      if (stars > 0 && y < 54) {
        const sx = Math.floor(x - this.cam.x * 0.8), h = hash2(sx, y, 41);
        if (h > 0.986) { const k = stars * (0.35 + 0.65 * Math.abs(Math.sin(this.time * 1.3 + h * 4000))) * (h > 0.996 ? 1 : 0.55); r += 200 * k; g += 206 * k; u += 190 * k; }
      }
      const dx = x - (this.cam.x * 0.8 + 20 + this.sky.x), dy = y - this.sky.y, d = Math.hypot(dx, dy);
      if (sun) {
        if (d < 9) { r = 255; g = 232 + 14 * this.sky.amb[2]; u = 170 + 30 * (1 - Math.min(1, Math.abs(this.sky.x) / 24)); }
        else if (d < 13) { r += 30; g += 26; u += 10; }
      } else if (d < 7) { // ay və kraterləri
        const pit = Math.hypot(dx + 2, dy + 2) < 1.8 || Math.hypot(dx - 2.5, dy - 1) < 2.2 || Math.hypot(dx + 1.5, dy - 3.5) < 1.3;
        const k = pit ? 0.82 : dx + dy > 6 ? 0.88 : 1;
        r = 236 * k; g = 240 * k; u = 250 * k;
      } else if (d < 11) { r += 16; g += 20; u += 32; }
      const band = Math.floor(y / 9), thin = Math.max(0, 6 - y, y - 32) * 0.02 + Math.abs(y - band * 9 - 4) * 0.028; // buludun kənarları seyrəlir
      if (thin < 0.3 && wave(x / 14 + this.time * 0.05 + Math.floor(y / 3) * 0.2, 20 + band) > 0.68 + thin) { r += cloud[0]; g += cloud[1]; u += cloud[2]; }
      PIX[0] = r; PIX[1] = g; PIX[2] = u;
    }

    sample(x, y) { this.openSky(x, y); return PIX; } // menyunun fonu üçün

    skyColor(layer, x, y, h1, h2) {
      let r, g, u;
      if (layer.open) {
        const h = this.sky.hill;
        if (y > h1) { r = h[0] * 0.72; g = h[1] * 0.72; u = h[2] * 0.72; }
        else {
          this.openSky(x, y); [r, g, u] = PIX;
          if (y > h2) { r = (h[0] + r) / 2; g = (h[1] + g) / 2; u = (h[2] + u) / 2 + 8; }
        }
      } else {
        const rock = layer.rock, edge = 10 + (wave(y / 4, 31) - 0.5) * 6 - Math.abs(x - HOLE);
        if (edge > 0 && y < 25) { this.openSky(x, y + 16); [r, g, u] = PIX; }
        else if (edge <= 0 && y < h2) { const k = 0.7 + TEX[((y & 63) << 6) + (x & 63)] * 0.12, q = edge > -1.5 ? 1 : 0.6 * k; r = rock[0] * q; g = rock[1] * q; u = rock[2] * q; }
        else if (edge <= 0 && y < h2 + 1) { r = rock[0]; g = rock[1]; u = rock[2]; }
        else {
          const a = layer.skyTop, b = layer.skyBottom, h = layer.hill;
          let t = Math.max(0, Math.min(1, (y + 30) / (SURF + 24)));
          t = Math.floor((t * t) * 14 + ((x + y) & 1) * 0.5) / 14;
          if (y > h1) { r = h[0]; g = h[1]; u = h[2]; }
          else { r = a[0] + (b[0] - a[0]) * t; g = a[1] + (b[1] - a[1]) * t; u = a[2] + (b[2] - a[2]) * t; }
          // dəlikdən düşən işıq zolağı, günəşin əks tərəfinə əyilir
          const fall = y - 25, wide = 10 + fall * 0.1, off = Math.abs(x - HOLE + fall * this.sky.x / 80) / wide;
          if (off < 1) {
            const k = Math.floor((1 - off * off) * Math.max(0.6, 1.9 - fall * 0.05) * 5 + ((x + y) & 1) * 0.5) / 5 * this.sky.beam * 0.34, c = this.sky.low;
            r += c[0] * k; g += c[1] * k; u += c[2] * k;
          }
        }
      }
      return 0xff000000 | (Math.min(255, u) << 16) | (Math.min(255, g) << 8) | Math.min(255, r);
    }

    // Səthdəki baza: anbar, emalatxana, soba, kvota lövhəsi. dark: 0 gündüz .. 0.55 gecə
    base(game, dark) {
      const s = game.s, t = this.time, ox = 56, oy = SURF - 30; // binalar ayrıca çəkilir ki, gecə yalnız onlar tündləşsin
      const g = this.house.getContext('2d');
      g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, 92, 34);
      const lamps = [];
      const box = (x, up, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x * 2) / 2 - ox, SURF - up - oy, w, h); };

      // anbar
      box(63, 13, 21, 13, '#8d4a34'); box(63, 13, 21, 1, '#b8674a');
      for (let i = 0; i < 5; i++) box(64 + i * 4, 12, 1, 12, '#763b2b');
      box(62, 15, 23, 2, '#54302b'); box(64, 17, 19, 2, '#6d4035'); box(64, 17, 19, 1, '#93584a');
      box(69, 9, 9, 9, '#241815'); box(69, 9, 9, 1, '#e3a93a');
      for (let i = 0; i < 9; i += 2) box(69 + i, 9, 1, 1, '#33231d');
      for (let j = 2; j < 13; j += 2) { box(63, j, 6, 0.5, '#6d3426'); box(78, j, 6, 0.5, '#6d3426'); }
      for (const x of [63, 83]) { box(x, 13, 1, 13, '#5f2f24'); box(x, 13, 0.5, 13, '#a55a42'); }
      for (let i = 0; i < 23; i += 2) { box(62.5 + i, 15, 0.5, 2, '#3f2320'); box(63.5 + i, 17, 0.5, 2, '#54302b'); }
      box(62, 15, 23, 0.5, '#7d4a3e');
      box(79.5, 11, 3.5, 4, '#3a2418'); box(80, 10.5, 2.5, 3, '#e0b27a'); box(80.5, 10, 1.5, 2, '#f7b63c'); box(80.5, 10, 1, 0.5, '#fff0b0'); // sikkəli lövhə
      box(64.5, 8, 3, 4, '#3a2418'); box(65, 7.5, 2, 3, '#3a5068'); box(65, 7.5, 2, 0.5, '#7fa4ba');
      const ids = Object.keys(s.store).slice(0, 6);
      ids.forEach((id, i) => {
        const x = 70 + (i % 3) * 2.6, up = 3 + Math.floor(i / 3) * 3, item = DQ.ITEMS[id];
        const color = item.potion ? DQ.POTIONS[item.potion].color : ORES[item.ore].color;
        const hi = item.potion ? color.map(v => Math.min(255, v + 70)) : ORES[item.ore].hi;
        box(x, up, 2, 2, css(color)); box(x, up, 2, 1, css(hi));
      });
      box(58, 6, 4, 6, '#5d4a3a'); box(58, 6, 4, 1, '#8d7358');

      // kvota lövhəsi
      const q = game.quotaList(), need = q.reduce((a, b) => a + b.need, 0), done = q.reduce((a, b) => a + b.done, 0);
      box(87, 7, 1, 7, '#4a3a34'); box(92, 7, 1, 7, '#4a3a34');
      box(85, 13, 10, 6, '#2b211e'); box(86, 12, 8, 4, s.quotaDone ? '#2f5b33' : '#1a1412');
      box(87, 10, Math.max(0, Math.round(6 * done / need)), 1, s.quotaDone ? '#a6f07a' : '#f0b13c');

      // emalatxana
      box(114, 13, 14, 13, '#b98142');
      for (let i = 0; i < 14; i += 2) { box(114 + i, 13, 0.5, 13, '#8a5a2a'); box(114.5 + i, 13, 0.5, 13, '#d6a05c'); }
      for (let j = 0; j < 8; j += 0.5) { // fronton və dam taxtaları
        const w = 8.5 - j * 1.02;
        box(121 - w, 13 + j + 0.5, w * 2, 0.5, j % 2 ? '#a06c34' : '#ad7639');
        box(121 - w - 0.5, 13 + j + 0.5, 2, 0.5, '#8a4a30'); box(121 - w - 0.5, 13 + j + 0.5, 0.5, 0.5, '#c47a4c'); box(121 + w - 1.5, 13 + j + 0.5, 2, 0.5, '#5f3020');
      }
      box(120, 21.5, 2, 1, '#8a4a30'); box(120, 21.5, 2, 0.5, '#c47a4c');
      box(113, 13.5, 16, 1, '#5f3020'); box(113, 13.5, 16, 0.5, '#9c5a3a');
      box(114, 1.5, 14, 1.5, '#6d6466'); for (let i = 0; i < 14; i += 3) box(114.5 + i, 1.5, 2, 1, '#988f8c');
      g.drawImage(DQ.Art.gear(DQ.calm() ? 0 : Math.floor(t * 5) % 6), 117 - ox, 0.5 + SURF - 21 - oy, 8, 8); // damın altında dişli çarx
      box(116.5, 9.5, 7.5, 9.5, '#4a2c1a'); box(116.5, 9.5, 7.5, 0.5, '#7a4a2a'); // açıq qapı, içəridə iş gedir
      box(117, 9, 6.5, 9, '#2c1b14'); box(117, 4, 6.5, 4, '#3a2418'); box(117, 1, 6.5, 1, '#6a4428');
      for (const [x, h] of [[117.5, 2], [119, 3], [120.5, 1.5]]) { box(x, 8.5, 0.5, h, '#8d8690'); box(x - 0.5, 8.5 - h, 1.5, 0.5, '#c9d2d6'); }
      const hit = !DQ.calm() && t % 1.1 < 0.12;
      box(119, 3, 3.5, 1, '#9a94a4'); box(120, 2, 1.5, 1, '#5f5866'); box(119.5, 1.5, 2.5, 0.5, '#7d7684'); box(119.5, 3.5, 1.5, 0.5, hit ? '#fff0b8' : '#ff9a3a'); // zindan və qızmar dəmir
      if (hit && Math.random() < 0.5) this.fx.push({ x: 120.5, y: SURF - 4, vx: (Math.random() - 0.5) * 16, vy: -6 - Math.random() * 8, life: 0.35, max: 0.35, size: 0.6, col: '#ffd25a', g: 40 });
      box(124.5, 8, 3, 3.5, '#5a3826'); box(125, 7.5, 2, 2.5, '#3a5068'); box(125, 7.5, 2, 0.5, '#7fa4ba');
      box(112, 3.5, 1.5, 3.5, '#7d7684'); box(112, 3.5, 0.5, 3.5, '#b9b4c2'); box(112.5, 2, 2, 2, '#8a5a34'); box(112.5, 2, 2, 0.5, '#c08450'); // divara söykənən dəmir, yeşik

      // soba
      if (s.up.furnace) {
        const on = !!game.smeltTarget(), f = on ? 0.6 + 0.4 * Math.sin(t * 9) : 0;
        box(132, 11, 11, 11, '#7a4038'); box(132, 11, 11, 1, '#a5594c');
        for (let i = 0; i < 5; i++) box(133 + (i & 1) * 3 + (i % 3) * 2, 9 - i, 2, 1, '#5f302b');
        for (let j = 1; j < 11; j += 1.5) { box(132, j, 11, 0.5, '#5f302b'); for (let i = j % 3 ? 1 : 2.5; i < 11; i += 3) box(132 + i, j + 1, 0.5, 1, '#5f302b'); }
        for (let i = 0; i < 4; i++) box(133.5 + i * 2.5, 9 - (i % 2) * 3, 1.5, 0.5, '#a5594c');
        box(138, 20, 4, 9, '#5f302b'); for (let j = 13; j < 20; j += 1.5) box(138, j, 4, 0.5, '#4a2420'); box(138, 20, 0.5, 9, '#8f4d42'); box(137, 21, 6, 1, '#8f4d42');
        box(134, 6, 5, 6, '#1c0f0d');
        if (on) {
          lamps.push(() => { box(134, 4, 5, 4, `rgb(${200 + 55 * f | 0},${80 + 60 * f | 0},30)`); box(135, 3, 3, 3, '#ffd46a'); });
          if (Math.random() < 0.12) this.fx.push({ x: 140, y: SURF - 21, vx: 2 + Math.random() * 2, vy: -7, life: 2.2, max: 2.2, size: 2, col: '#8a7f86', g: -1, grow: 1.4 });
        }
      } else {
        g.fillStyle = 'rgba(255,240,210,.55)';
        for (let i = 0; i < 11; i += 2) { g.fillRect(132 + i - ox, SURF - 11 - oy, 1, 1); g.fillRect(132 + i - ox, SURF - 1 - oy, 1, 1); g.fillRect(132 - ox, SURF - 11 + i - oy, 1, 1); g.fillRect(142 - ox, SURF - 11 + i - oy, 1, 1); }
      }

      // müştəri: emalatxana ilə sobanın arasında gözləyir, buludcuqda istədiyi filizlər
      if (s.order) {
        const hop = game.orderReady() && Math.floor(t * 5) & 1;
        box(129, 7 + hop, 3, 1, '#f7b63c'); box(128, 6 + hop, 5, 1, '#f7b63c'); box(129, 5 + hop, 3, 2, '#f2c9a0'); box(129, 3 + hop, 3, 2, '#2f86dc');
        box(129, 1 + hop, 1, 1, '#1d3450'); box(131, 1 + hop, 1, 1, '#1d3450'); if (hop) { box(128, 5 + hop, 1, 1, '#f2c9a0'); box(132, 5 + hop, 1, 1, '#f2c9a0'); }
        const n = s.order.items.length, w = n * 3 + 1;
        lamps.push(() => {
          box(130 - w / 2, 15, w, 4, '#fff6df'); box(130, 11, 1, 1, '#fff6df');
          s.order.items.forEach(([id], i) => { const o = ORES[DQ.ITEMS[id].ore]; box(130 - w / 2 + 1 + i * 3, 14, 2, 2, css(o.color)); box(130 - w / 2 + 1 + i * 3, 14, 1, 1, css(o.hi)); });
        });
      }

      // quyu ağzındakı fənər
      const blink = (t % 1.4) < 0.7;
      box(111, 9, 1, 9, '#4a3a34');

      if (dark > 0.02) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(8,12,38,${(dark * 1.05).toFixed(3)})`; g.fillRect(0, 0, 92, 34); g.globalCompositeOperation = 'source-over'; }
      // işıqlar qaranlıqdan sonra çəkilir: pəncərə, fənər, ocaq
      box(125, 7.5, 2, 2.5, '#ffd98a'); box(125, 7.5, 2, 0.5, '#fff0c8'); box(114.5, 8, 1, 1.5, '#ffcf6a');
      box(110, 11, 3, 2, blink ? '#ffcf5a' : '#8a6526');
      if (dark > 0.25) { box(69, 9, 9, 1, '#ffdf8a'); box(70, 8, 7, 3, 'rgba(255,190,90,.45)'); box(117, 8.5, 6.5, 8.5, 'rgba(255,190,90,.22)'); }
      lamps.forEach(f => f());
      this.ctx.drawImage(this.house, ox * this.cell + this.bx, oy * this.cell + this.by, 92 * this.cell, 34 * this.cell);
      if (dark < 0.1) return;

      const l = this.ctx, z = this.cell, halo = (x, up, r) => { // piksel işıq dairəsi
        for (let k = 3; k > 0; k--) { const q = Math.round(r * k / 3); l.fillRect((x - q) * z + this.bx, (SURF - up - Math.round(q * 0.8)) * z + this.by, q * 2 * z, Math.round(q * 1.6) * z); }
      };
      l.globalCompositeOperation = 'lighter';
      l.fillStyle = `rgba(255,170,70,${(dark * 0.16).toFixed(3)})`;
      halo(121, 6, 9); halo(73, 7, 11); if (blink) halo(111, 10, 6);
      l.globalCompositeOperation = 'source-over';
      if (dark > 0.4) for (let i = 0; i < 9; i++) { // işıldaquşlar
        const a = Math.sin(t * (0.9 + i * 0.13) + i * 2.1);
        if (a < 0.15) continue;
        l.fillStyle = `rgba(214,255,120,${(a * 0.9).toFixed(2)})`;
        this.rect(52 + i * 12 + Math.sin(t * 0.4 + i * 1.7) * 6, SURF - 5 - i % 4 * 3 - Math.sin(t * 0.7 + i) * 2, 0.7, 0.7, l.fillStyle);
      }
    }

    // Sandıq görünəndə özü, qaranlıqda isə yalnız parıltısı seçilir
    drawChests(game) {
      const { ctx, cell, time } = this, w = game.world, s = game.s;
      for (const c of w.chests) {
        if (c.got) continue;
        const [x, y] = this.toScreen(c.x + 0.5, c.y), seen = Math.max(w.seen[Math.floor(c.y - 3) * W + c.x] / 255, s.effects.glow > 0 ? 0.65 : 0);
        if (seen > 0.1) {
          const k = Math.round(cell), r = cell * 13, glow = ctx.createRadialGradient(x, y - 4 * k, 0, x, y - 4 * k, r);
          glow.addColorStop(0, `rgba(255,200,90,${(0.3 * seen).toFixed(2)})`); glow.addColorStop(1, 'rgba(255,200,90,0)');
          ctx.fillStyle = glow; ctx.fillRect(x - r, y - 4 * k - r, r * 2, r * 2);
          ctx.globalAlpha = seen;
          ctx.drawImage(CHEST, Math.round(x - 5.5 * k), Math.round(y - 8 * k), 11 * k, 8 * k);
          ctx.globalAlpha = 1;
        }

        const blink = Math.sin(time * 2.2 + c.x), far = Math.hypot(c.x - s.px, c.y - s.py);
        if (blink <= 0 || far > 75) continue;
        const z = Math.round(blink * 2) * cell, q = cell / 2, cx = x + 3 * cell, cy = y - 7 * cell;
        ctx.globalAlpha = seen > 0.1 ? 1 : 0.6 * (1 - far / 90); ctx.fillStyle = '#fff0b8';
        ctx.fillRect(cx - z - q, cy - q, z * 2 + cell, cell); ctx.fillRect(cx - q, cy - z - q, cell, z * 2 + cell);
        ctx.globalAlpha = 1;
      }
    }

    drawBits(game) {
      const { ctx, cell } = this, z = Math.max(2, Math.round(cell * 0.85));
      for (const b of game.bits) {
        const [x, y] = this.toScreen(b.x, b.y);
        if (x < -9 || y < -9 || x > this.canvas.width || y > this.canvas.height) continue;
        const o = ORES[b.ore];
        ctx.fillStyle = css(o.color); ctx.fillRect(x - z / 2, y - z / 2, z, z);
        ctx.fillStyle = css(o.hi); ctx.fillRect(x - z / 2, y - z / 2, z / 2, z / 2);
      }
    }

    // Qazıcı: görünüşü js/drill.js çəkir, burada yalnız hərəkəti və effektləri
    drill(game, dt) {
      const { ctx, cell } = this, s = game.s, R = game.st.radius, tier = DQ.drillTier(s.lv), look = DQ.Drill.LOOKS[tier];
      const moving = Math.hypot(game.vx, game.vy), fuel = s.fuel > 0, pose = game.pose, [x, y] = this.toScreen(pose.x, pose.y);

      // pərlər: dayananda yığılır, uçanda yarımaçıq, qazanda tam açıq
      const open = game.dig > 0.1 ? 1 : moving > 3 ? 0.45 : 0;
      this.open += (open - this.open) * Math.min(1, dt * 7);
      this.spin += dt * (1 + game.dig * 6 + moving * 0.08) * (fuel ? 1 : 0.35);
      this.grow = Math.min(1, this.grow + dt * 1.6);

      // sərt daşda qızır (yaxşı metal daha az), suda tez soyuyub buxarlanır; 9 = qazılmayan beton
      const rock = game.dig > 0.4 && game.digHard > 2.7 && game.digHard < 9 && !game.inWater;
      const target = game.inLava ? 1 : rock ? Math.min(1, game.digHard / 3.3) * look.heat : 0;
      this.heat += (target - this.heat) * Math.min(1, dt * (target > this.heat ? 0.9 : game.inWater ? 2.5 : 0.7));
      if (game.inWater && this.heat > 0.12 && Math.random() < this.heat * dt * 60) {
        this.fx.push({ x: s.px + (Math.random() - 0.5) * R * 2, y: s.py - R * 0.5, vx: 0, vy: -9 - Math.random() * 8, life: 0.9, max: 0.9, size: 1.6, col: 'rgba(225,238,246,.7)', g: -6 });
      }

      if (s.up.light && !game.docked && fuel) { // fara işığı
        const far = game.st.light * cell, c = Math.cos(game.face), q = Math.sin(game.face), wide = far * 0.4;
        const beam = ctx.createRadialGradient(x, y, R * cell, x, y, far);
        beam.addColorStop(0, 'rgba(255,240,170,.2)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + c * far - q * wide, y + q * far + c * wide); ctx.lineTo(x + c * far + q * wide, y + q * far - c * wide); ctx.fill();
      }
      if (look.glow || s.boost || this.heat > 0.2) {
        const far = R * cell * 2, glow = ctx.createRadialGradient(x, y, R * cell * 0.4, x, y, far);
        glow.addColorStop(0, s.boost ? 'rgba(255,214,90,.6)' : look.glow ? 'rgba(196,91,255,.5)' : `rgba(255,96,24,${(0.5 * this.heat).toFixed(3)})`); glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = glow; ctx.fillRect(x - far, y - far, far * 2, far * 2);
        ctx.globalCompositeOperation = 'source-over';
      }

      const e = this.grow - 1, grow = Math.max(0.02, 1 + 2.7 * e * e * e + 1.7 * e * e); // yeni pərlər yaylanaraq çıxır
      const j = game.dig * 0.12 * cell * (game.digHard > 2.7 ? 2 : 1), jolt = () => (Math.random() - 0.5) * j;
      DQ.Drill.draw(ctx, { tier, skin: s.skin, R, face: pose.face, spin: this.spin, open: this.open, heat: this.heat, grow, thrust: moving > 3 && fuel, dead: !fuel, time: this.time, up: s.up }, x + jolt(), y + jolt(), cell);

      if (this.flash > 0) { // təkamül halqası
        ctx.strokeStyle = look.light; ctx.lineWidth = (0.3 + this.flash * 1.5) * cell; ctx.globalAlpha = Math.min(1, this.flash * 2);
        ctx.beginPath(); ctx.arc(x, y, R * cell * (1 + (1 - this.flash) * 2.6), 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
        this.flash = Math.max(0, this.flash - dt * 1.8);
      }
    }

    // Fişənglər: ekranın yuxarı yarısında partlayır, yerin altında olsan da görünür
    fireworks(n) {
      const w = this.canvas.width / this.cell, h = this.canvas.height / this.cell;
      for (let i = 0; i < n; i++) {
        this.rockets.push({
          wait: i * 0.28 + Math.random() * 0.2, up: 0, x: (Math.random() - 0.5) * w * 0.8, y: -h * (0.14 + Math.random() * 0.28), rise: h * 0.3,
          col: ['#ffd25a', '#ff5a6e', '#6fc9e0', '#a6f07a', '#d68cff', '#ff9a3a'][i % 6],
        });
      }
    }
    drawRockets(dt) {
      const { ctx, cell, cam } = this;
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0) this.onSound('rocket'); continue; }
        r.up = Math.min(1, r.up + dt * 1.7);
        const x = cam.x + r.x, top = cam.y + r.y, left = (1 - r.up) * (1 - r.up);
        const from = top < DQ.SURF ? Math.min(top + r.rise, DQ.SURF) : top + r.rise; // göydədirsə torpaqdan qalxır
        const y = top + (from - top) * left;
        if (r.up < 1) {
          const [sx, sy] = this.toScreen(x, y);
          ctx.fillStyle = '#fff6d0'; ctx.fillRect(sx - cell / 2, sy - cell, cell, cell * 2);
          if (dt && Math.random() < 0.8) this.fx.push({ x, y: y + 1, vx: (Math.random() - 0.5) * 3, vy: 8, life: 0.4, max: 0.4, size: 0.6, col: '#ffb45a', g: 0 });
          continue;
        }
        for (const [n, v, col] of [[26, 28, r.col], [18, 18, r.col], [10, 8, '#ffffff']]) { // üç halqa
          for (let k = 0; k < n; k++) {
            const q = (k + Math.random() * 0.5) / n * 6.283, w = v * (0.9 + Math.random() * 0.2);
            this.fx.push({ x, y, vx: Math.cos(q) * w, vy: Math.sin(q) * w, life: 1 + Math.random() * 0.5, max: 1.5, size: 1.5, col, g: 13 });
          }
        }
        this.onSound('firework');
        this.rockets.splice(i, 1);
      }
    }

    // Yeni mərhələ: köhnə pərlər qopub dağılır
    evolve(game, from) {
      const p = DQ.Drill.LOOKS[from], R = game.st.radius;
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * 6.283, v = 16 + Math.random() * 30;
        this.fx.push({ x: game.s.px + Math.cos(a) * R, y: game.s.py + Math.sin(a) * R, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, max: 1, size: 0.9 + Math.random() * 1.2, col: [p.base, p.light, p.dark][i % 3], g: 45 });
      }
      this.grow = 0; this.flash = 1; this.heat = 0; this.shake = Math.max(this.shake, 1.6);
    }

    burst(x, y, n, col, speed, size, life, grav) {
      for (let i = 0; i < n && this.fx.length < 500; i++) {
        const a = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.7);
        this.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.4), max: life, size, col, g: grav });
      }
    }
    text(x, y, str, col, big) {
      if (this.texts.length > 14) this.texts.shift();
      this.texts.push({ x, y, str, col, life: big ? 1.8 : 1.1, max: big ? 1.8 : 1.1, big });
    }

    event(e, game) {
      const L = game.world.layer;
      this.fieldEvent(e, game);
      if (e.type === 'debris') {
        const c = e.c === M.STONE ? L.stone : e.c === M.HARD ? L.rock : e.c === M.OBSIDIAN ? [90, 60, 58] : e.c === M.GRASS ? [104, 150, 62] : e.c === M.SAND ? [220, 190, 120] : L.dirt;
        this.burst(e.a, e.b, 1, css(c), 26, 1, 0.5, 70);
      } else if (e.type === 'spark') { this.burst(e.a, e.b, 3, '#ffe28a', 40, 0.6, 0.25, 0); this.shake = Math.max(this.shake, 0.25); }
      else if (e.type === 'steam') this.burst(e.a, e.b, 2, 'rgba(220,235,245,.6)', 8, 1.6, 0.9, -22);
      else if (e.type === 'boom') { this.burst(e.a, e.b, 60, '#ff9a3a', 60, 1.4, 0.9, 30); this.shake = 4; }
      else if (e.type === 'chest') {
        const rare = e.d === 'rare', col = rare ? '#d68cff' : e.d === 'uncommon' ? '#6fc9e0' : '#ffd25a';
        this.burst(e.c.x, e.c.y - 4, rare ? 60 : 40, col, rare ? 58 : 42, 1, 1, 34);
        this.burst(e.c.x, e.c.y - 4, 16, rare ? '#fff0b8' : '#9a6234', 30, 1.3, 0.8, 60);
        this.flash = 1; this.shake = Math.max(this.shake, rare ? 3.2 : e.d === 'uncommon' ? 1.8 : 1);
      }
      else if (e.type === 'orderdone') this.burst(130, SURF - 9, 26, '#ffd25a', 26, 0.9, 0.9, 30);
      else if (e.type === 'promo') this.fireworks(16);
      else if (e.type === 'level' && DQ.drillTier(e.a) > DQ.drillTier(e.a - 1)) this.evolve(game, DQ.drillTier(e.a - 1));
      else if (e.type === 'level') { this.text(game.s.px, game.s.py - 9, DQ.t('e_level', e.a), '#ffd25a', true); this.burst(game.s.px, game.s.py, 26, '#ffd25a', 45, 0.9, 0.7, 0); }
      else if (e.type === 'unlock') { this.burst(game.s.px, game.s.py, 72, '#d68cff', 68, 1.4, 1.2, 0); this.shake = Math.max(this.shake, 2.4); }
    }

    drawFx(dt) {
      const { ctx, cell } = this;
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const p = this.fx[i];
        p.life -= dt;
        if (p.life <= 0) { this.fx[i] = this.fx[this.fx.length - 1]; this.fx.pop(); continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const [x, y] = this.toScreen(p.x, p.y), z = cell * p.size * (p.grow ? 1 + (1 - p.life / p.max) * p.grow : 1);
        ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
        ctx.fillStyle = p.col; ctx.fillRect(x - z / 2, y - z / 2, z, z);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const p = this.texts[i];
        p.life -= dt; p.y -= dt * 6;
        if (p.life <= 0) { this.texts.splice(i, 1); continue; }
        const [x, y] = this.toScreen(p.x, p.y), z = cell * (p.big ? 4.6 : 3.2);
        ctx.globalAlpha = Math.min(1, p.life * 2.5);
        ctx.font = `800 ${z}px ${DQ.FONT}`;
        ctx.lineWidth = z * 0.22; ctx.strokeStyle = 'rgba(20,12,10,.85)';
        ctx.strokeText(p.str, x, y); ctx.fillStyle = p.col; ctx.fillText(p.str, x, y);
      }
      ctx.globalAlpha = 1;
    }

    // Evə yol göstərən ox
    guide(game, ui) {
      if (game.docked || !ui.guide) return;
      const { ctx, cell } = this, s = game.s;
      const dx = DQ.HOME_X - s.px, dy = SURF - 8 - s.py, a = Math.atan2(dy, dx);
      const [x, y] = this.toScreen(s.px, s.py), r = (game.st.radius + 8 + Math.sin(this.time * 6)) * cell;
      ctx.save();
      ctx.translate(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.rotate(a);
      ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = cell * 0.5;
      ctx.beginPath(); ctx.moveTo(cell * 3.6, 0); ctx.lineTo(-cell * 2, -cell * 3); ctx.lineTo(-cell * 0.6, 0); ctx.lineTo(-cell * 2, cell * 3); ctx.closePath();
      ctx.stroke(); ctx.fill();
      ctx.restore();
    }

    stick(k) {
      const { ctx, dpr } = this;
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(255,240,210,.28)';
      ctx.beginPath(); ctx.arc(k.x0 * dpr, k.y0 * dpr, 52 * dpr, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,210,.4)';
      ctx.beginPath(); ctx.arc(k.x1 * dpr, k.y1 * dpr, 20 * dpr, 0, 7); ctx.fill();
    }
  }

  DQ.FONT = '"Segoe UI", Roboto, "Noto Sans", system-ui, sans-serif';
  DQ.Renderer = Renderer;
})(globalThis.DQ = globalThis.DQ || {});
