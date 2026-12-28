// Dünya: xana şəbəkəsi, qatların yaradılması və "tökülən qum" fizikası.
(function (DQ) {
  'use strict';
  const { M, W, SURF, CPM, SOLID, MOBILE } = DQ;

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  DQ.rng = rng;

  function hash2(x, y, s) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  DQ.hash2 = hash2;

  function noise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s);
    const c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  const fbm = (x, y, s) => noise(x, y, s) * 0.65 + noise(x * 2.1, y * 2.1, s + 7) * 0.35;

  // Binaların altındakı beton: qazılmır ki, bina havada qalmasın
  DQ.PADS = [[98, 127], [153, 184]];

  class World {
    constructor(layerIndex, seed, open) {
      this.layerIndex = layerIndex;
      this.layer = DQ.getLayer(layerIndex);
      this.seed = seed;
      this.H = SURF + this.layer.meters * CPM + DQ.FLOOR;
      this.c = new Uint8Array(W * this.H);
      this.seen = new Uint8Array(W * this.H);
      this.stamp = new Uint8Array(W * this.H);
      this.live = new Uint8Array(this.H).fill(1); // sətirdə axan nəsə var?
      this.tick = 0;
      this.reactions = [];
      this.chests = [];
      this.landmarks = [];
      this.r = rng(seed ^ 0x51ed);
    }

    static generate(layerIndex, seed, open) {
      const w = new World(layerIndex, seed);
      w.build(open);
      return w;
    }

    build(open) {
      const { c, H, layer, seed } = this;
      const r = rng(seed);
      const bottom = H - DQ.FLOOR;
      for (let y = SURF; y < H; y++) {
        const depth = (y - SURF) / (bottom - SURF);
        for (let x = 0; x < W; x++) {
          let m = M.DIRT;
          const n = fbm(x / 20, y / 16, seed);
          if (y > SURF + 6) {
            if (n > 0.75 - depth * 0.05) m = M.HARD;
            else if (n > 0.63 - depth * 0.05) m = M.STONE;
            if (y > SURF + 60 && y < bottom - 12 && fbm(x / 17, y / 10, seed + 99) > layer.caves) m = M.AIR;
          }
          if (y < SURF + 2 && layer.open) m = M.GRASS;
          c[y * W + x] = m;
        }
      }

      const area = W * (bottom - SURF);
      const total = Math.round(area / 1000 * layer.veins * 1.55);
      for (let k = 0; k < total; k++) {
        const y = SURF + 8 + r() * (bottom - SURF - 14);
        this.vein(10 + r() * (W - 20), y, this.pickOre(r, (y - SURF) / (bottom - SURF)), r);
      }
      // Hər qatın başında evin yaxınlığında bir neçə damar: ilk səfər boş qalmasın
      const first = DQ.ORE_INDEX[layer.ores[0][0]], second = DQ.ORE_INDEX[layer.ores[1][0]];
      [[-13, 16, first], [11, 25, first], [-7, 40, second], [15, 52, second], [2, 66, first]].forEach(v =>
        this.vein(DQ.HOME_X + v[0], SURF + v[1], v[2], r));

      this.pockets(layer.sand, M.SAND, r);
      this.pockets(layer.water, M.WATER, r);
      this.pockets(layer.lava, M.LAVA, r);

      for (let y = SURF; y < H; y++) {
        const j = Math.floor(noise(3, y / 5, seed + 3) * 4), k = Math.floor(noise(9, y / 5, seed + 5) * 4);
        for (let x = 0; x < 4 + j; x++) c[y * W + x] = M.BEDROCK;
        for (let x = W - 4 - k; x < W; x++) c[y * W + x] = M.BEDROCK;
      }
      for (let y = bottom; y < H; y++) for (let x = 0; x < W; x++) c[y * W + x] = M.BEDROCK;
      for (const [a, b] of DQ.PADS) {
        for (let y = SURF; y < SURF + 3; y++) for (let x = a; x <= b; x++) c[y * W + x] = M.BEDROCK;
      }
      if (open) this.unseal();
      this.bury(true);
      this.makeLandmarks();

      for (let y = 0; y < SURF + 12; y++) {
        const v = y < SURF ? 255 : Math.max(0, 255 - (y - SURF) * 22);
        this.seen.fill(v, y * W, y * W + W);
      }
    }

    // Xəzinə sandıqları, vault = daş otağın içində. Öz toxumu var ki, köhnə yaddaşda da eyni yerə düşsün
    bury(vault) {
      const { c, H } = this, r = rng(this.seed ^ 0xc4e5), n = r() < 0.5 ? 3 : 4;
      for (let k = 0; k < n; k++) {
        const x = Math.round(24 + r() * (W - 48)), y = Math.round(SURF + (H - SURF - DQ.FLOOR) * (0.25 + (k + r() * 0.7) * 0.6 / n));
        this.chests.push({ x, y, got: false });
        if (!vault) continue;
        for (let j = y - 11; j < y + 2; j++) for (let i = x - 8; i <= x + 8; i++) {
          c[j * W + i] = j < y - 9 || j >= y || Math.abs(i - x) > 6 ? M.HARD : M.AIR;
        }
      }
    }

    makeLandmarks() {
        const candidates = [
          { kind: 'fossil', ore: 'amber', layers: [0, 1] },
          { kind: 'outpost', ore: 'tin', layers: [0, 1, 2] },
          { kind: 'geode', ore: 'amethyst', layers: [2, 4] },
          { kind: 'shaft', ore: 'cobalt', layers: [2, 3] },
          { kind: 'meteor', ore: 'meteorite', layers: [3, 4] },
        ].filter(site => (site.layers.includes(this.layerIndex) || this.layerIndex >= 5) &&
          this.layer.ores.some(ore => ore[0] === site.ore));
        const r = rng(this.seed ^ 0x10ac);
        for (const site of candidates) {
          if (r() > 0.78) continue;
          let x = Math.floor(22 + r() * (W - 44));
          if (x >= DQ.PADS[0][0] - 8 && x <= DQ.PADS[1][1] + 8) x = x < DQ.HOME_X ? DQ.PADS[0][0] - 13 : DQ.PADS[1][1] + 11;
          const y = Math.floor(SURF + 80 + r() * Math.max(1, this.H - SURF - DQ.FLOOR - 150));
          const shaft = site.kind === 'shaft', rx = shaft ? 4 : 8, ry = shaft ? 17 : 6;
          for (let yy = y - ry; yy <= y + ry; yy++) for (let xx = x - rx - 1; xx <= x + rx + 1; xx++) {
            if (xx < 6 || xx >= W - 6 || yy < SURF + 12 || yy >= this.H - DQ.FLOOR - 4) continue;
            const d = shaft ? Math.abs(xx - x) / rx : Math.hypot((xx - x) / rx, (yy - y) / ry);
            const i = yy * W + xx;
            if (d < 0.72) this.c[i] = M.AIR;
            else if (d < 1.18) this.c[i] = M.HARD;
          }
          const ore = M.ORE + DQ.ORE_INDEX[site.ore];
          this.vein(x - rx, y, DQ.ORE_INDEX[site.ore], r);
          this.vein(x + rx, y - 2, DQ.ORE_INDEX[site.ore], r);
          for (let n = 0; n < 7; n++) {
            const xx = Math.max(6, Math.min(W - 7, x + Math.floor((r() - 0.5) * rx * 2)));
            const yy = Math.max(SURF + 12, Math.min(this.H - DQ.FLOOR - 5, y + Math.floor((r() - 0.5) * ry * 1.2)));
            if (this.c[yy * W + xx] === M.HARD) this.c[yy * W + xx] = ore;
          }
          if (site.kind === 'outpost') this.chests.push({ x, y: y + ry - 1, got: false, kind: 'outpost' });
          this.landmarks.push({ kind: site.kind, x, y });
      }
    }

    pickOre(r, depth) {
      const list = this.layer.ores.filter(o => depth >= o[2]);
      let sum = 0;
      for (const o of list) sum += o[1];
      let t = r() * sum;
      for (const o of list) { t -= o[1]; if (t <= 0) return DQ.ORE_INDEX[o[0]]; }
      return DQ.ORE_INDEX[list[0][0]];
    }

    vein(x, y, ore, r) {
      const { c, H } = this;
      const parts = 2 + Math.floor(r() * 4);
      let a = r() * Math.PI * 2;
      for (let p = 0; p < parts; p++) {
        const rad = 1.7 + r() * 1.9;
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          if (dx * dx + dy * dy > rad * rad + r() * 1.5) continue;
          const xx = Math.round(x + dx), yy = Math.round(y + dy);
          if (xx < 5 || xx >= W - 5 || yy < SURF + 4 || yy >= H - DQ.FLOOR) continue;
          if (SOLID[c[yy * W + xx]]) c[yy * W + xx] = M.ORE + ore;
        }
        a += (r() - 0.5) * 1.8;
        x += Math.cos(a) * rad * 1.3; y += Math.sin(a) * rad * 1.1;
      }
    }

    pockets(count, mat, r) {
      const { c, H } = this;
      for (let k = 0; k < count; k++) {
        const cx = 18 + r() * (W - 36), cy = SURF + 45 + r() * (H - SURF - DQ.FLOOR - 70);
        const rx = 6 + r() * 11, ry = 4 + r() * 6, s = Math.floor(r() * 1e6);
        for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
          if (x < 5 || x >= W - 5) continue;
          const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (noise(x / 5, y / 5, s) - 0.5) * 0.5;
          if (d < 1) c[y * W + x] = (mat !== M.SAND && y < cy - ry * 0.45) ? M.AIR : mat;
        }
      }
    }

    // Kvota ödənəndə dibdəki lay qazıla bilən olur
    unseal() {
      const { c, H } = this;
      for (let y = H - DQ.FLOOR; y < H; y++) for (let x = 8; x < W - 8; x++) {
        if (c[y * W + x] === M.BEDROCK) c[y * W + x] = M.SEAL;
      }
    }

    get(x, y) {
      if (x < 0 || x >= W || y >= this.H) return M.BEDROCK;
      if (y < 0) return M.AIR;
      return this.c[y * W + x];
    }

    // Bir fizika addımı, yalnız [y0, y1] sətirləri (kameranın ətrafı)
    step(y0, y1, slowFluids = false) {
      const { c, stamp, H, r } = this;
      this.tick = this.tick >= 255 ? 1 : this.tick + 1;
      const t = this.tick;
      y0 = Math.max(1, y0 | 0); y1 = Math.min(H - 2, y1 | 0);
      for (let y = y1; y >= y0; y--) {
        if (!this.live[y]) continue;
        let found = 0;
        const ltr = ((y + t) & 1) === 0;
        for (let k = 1; k < W - 1; k++) {
          const x = ltr ? k : W - 1 - k;
          const i = y * W + x, m = c[i];
          if (!MOBILE[m]) continue;
          found = 1;
          if (stamp[i] === t) continue;

          if (m === M.SAND) {
            const b = c[i + W];
            if (b === M.AIR || b === M.WATER || b === M.LAVA) { this.swap(i, i + W, t); continue; }
            const d = r() < 0.5 ? 1 : -1;
            if (this.loose(i + d) && this.loose(i + W + d)) this.swap(i, i + W + d, t);
            else if (this.loose(i - d) && this.loose(i + W - d)) this.swap(i, i + W - d, t);
            continue;
          }

          if (slowFluids && (t & 1) === 0 && (m === M.WATER || m === M.LAVA)) continue;

          if (m === M.LAVA) {
            const n = c[i - 1] === M.WATER ? i - 1 : c[i + 1] === M.WATER ? i + 1
              : c[i - W] === M.WATER ? i - W : c[i + W] === M.WATER ? i + W : -1;
            if (n >= 0) {
              this.crust(x, y); c[n] = M.AIR;
              continue;
            }
            if (r() > 0.3) continue; // lava özlüdür
          }
          this.flow(i, m, t, m === M.WATER ? 9 : 4);
        }
        if (!found) this.live[y] = 0;
      }
    }

    // Su dəyən lava 3-5 xana qalınlıqda bərkiyir: üstündən keçmək olan körpü alınır
    crust(x, y) {
      const c = this.c, i = y * W + x;
      c[i] = M.OBSIDIAN;
      for (let k = 1; k < 3 + hash2(x >> 1, y >> 3, 9) * 3 && c[i + k * W] === M.LAVA; k++) c[i + k * W] = M.OBSIDIAN;
      if (this.reactions.length < 80) this.reactions.push(x, y);
    }

    loose(i) { const m = this.c[i]; return m === M.AIR || m === M.WATER || m === M.LAVA; }

    swap(a, b, t) {
      const c = this.c, m = c[a];
      c[a] = c[b]; c[b] = m;
      this.stamp[a] = t; this.stamp[b] = t;
      this.live[(b / W) | 0] = 1; this.live[(a / W) | 0] = 1;
    }

    flow(i, m, t, reach) {
      const c = this.c;
      if (c[i + W] === M.AIR) {
        // su bir addımda iki xana düşür
        const two = m === M.WATER && i + 2 * W < c.length && c[i + 2 * W] === M.AIR;
        this.swap(i, two ? i + 2 * W : i + W, t);
        return;
      }
      const d0 = this.r() < 0.5 ? 1 : -1;
      const pressed = c[i - W] === m;
      let best = 0;
      for (let s = 0; s < 2; s++) {
        const d = s ? -d0 : d0;
        for (let k = 1; k <= reach; k++) {
          const n = i + d * k;
          if (c[n] !== M.AIR) break;
          if (c[n + W] === M.AIR) { this.swap(i, n, t); return; }
          if (pressed && !s) best = d * k;
          if (pressed && s && !best) best = d * k;
        }
      }
      if (best) this.swap(i, i + best, t);
    }

    // --- yadda saxlama: RLE + base64 ---
    pack() {
      const runs = [];
      const c = this.c;
      for (let i = 0; i < c.length;) {
        let n = 1;
        while (n < 255 && i + n < c.length && c[i + n] === c[i]) n++;
        runs.push(c[i], n);
        i += n;
      }
      const sw = W >> 2, sh = Math.ceil(this.H / 4), fog = [];
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        fog.push(this.seen[Math.min(this.H - 1, y * 4 + 2) * W + x * 4 + 2]);
      }
      return { layer: this.layerIndex, seed: this.seed, w: W, c: b64(runs), fog: b64(fog), chests: this.chests, landmarks: this.landmarks };
    }

    static unpack(p) {
      const runs = unb64(p.c), fog = unb64(p.fog), w0 = p.w || 200; // 200: eni yazılmayan köhnə yaddaş
      let i = 0, n = 0;
      for (let k = 1; k < runs.length; k += 2) n += runs[k];
      const cells = new Uint8Array(n);
      for (let k = 0; k < runs.length; k += 2) { cells.fill(runs[k], i, i + runs[k + 1]); i += runs[k + 1]; }
      const w = new World(p.layer, p.seed);
      if (w0 !== W || n !== w.c.length) return World.widen(p, cells, fog, w0);
      w.c = cells;
      const sw = W >> 2;
      for (let y = 0; y < w.H; y++) for (let x = 0; x < W; x++) w.seen[y * W + x] = fog[(y >> 2) * sw + (x >> 2)];
      w.landmarks = p.landmarks || [];
      if (p.chests) w.chests = p.chests;
      else {
        w.bury(false);
        for (const site of w.landmarks) if (site.kind === 'outpost') w.chests.push({ x: site.x, y: site.y + 5, got: false, kind: 'outpost' });
      }
      return w;
    }

    // Xəritə böyüyəndən əvvəlki yaddaş: qazılmış şaxta ortada olduğu kimi qalır, yanlarına və altına yeni torpaq gəlir
    static widen(p, cells, fog, w0) {
      const h0 = cells.length / w0, dx = (W - w0) >> 1, bottom = h0 - DQ.FLOOR, sw = w0 >> 2;
      const w = World.generate(p.layer, p.seed, cells.includes(M.SEAL));
      if (dx < 0 || h0 > w.H || h0 % 1 || bottom <= SURF) throw new Error('world size mismatch');
      for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
        const m = cells[y * w0 + x], i = y * W + x + dx;
        if (m !== M.BEDROCK && (y < bottom || m === M.AIR)) w.c[i] = m; // köhnə kənar divar və dib yeni torpaqla əvəz olunur
        w.seen[i] = Math.max(w.seen[i], fog[(y >> 2) * sw + (x >> 2)]);
      }
      // köhnə yerdəki sandıq və kəşflər qalır, təzələri yalnız yeni torpaqda olur
      const fresh = q => q.x + 10 < dx || q.x - 10 >= dx + w0 || q.y - 18 >= bottom, move = q => Object.assign({}, q, { x: q.x + dx });
      if (p.chests) w.chests = p.chests.map(move).concat(w.chests.filter(fresh));
      w.landmarks = (p.landmarks || []).map(move).concat(w.landmarks.filter(fresh));
      w.shift = dx; // qazıcının yeri də bu qədər sürüşür (Game)
      return w;
    }
  }

  function b64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.slice(i, i + 8192));
    return btoa(s);
  }
  function unb64(str) {
    const s = atob(str), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  DQ.World = World;
})(globalThis.DQ = globalThis.DQ || {});
