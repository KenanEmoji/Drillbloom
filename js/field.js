// Meydan qaydaları: yer üstündə insan, bomba, şlanq, soxulcan. DOM-dan asılı deyil.
(function (DQ) {
  'use strict';
  const { M, W, SURF, SOLID, ORES, hash2 } = DQ, DT = DQ.DT, P = DQ.Game.prototype;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const soft = k => k * k * k * (k * (k * 6 - 15) + 10); // yumşaq başlayıb yumşaq bitir
  const near2 = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); // iki bucağın fərqi

  // İnsan binanın önündə dayananda açılan panel: [soldan, sağa, panel]
  DQ.DOORS = [[60, 83, 'store'], [84, 95, 'quota'], [112, 129, 'shop'], [130, 147, 'furnace']];
  DQ.MAN = { out: 1.35, in: 0.95, speed: 30, dash: 66 }; // liftlə qalxma, enmə (san), gəzmə sürəti, qazıcıya qaçış
  DQ.BOMB = { fuse: 5, price: 250, pack: 3 };
  DQ.WORM = { limit: 100, chase: 26, bite: 0.3, rest: 3.2 }; // səs həddi, təqib vaxtı, dişləmə, dişləyəndən sonra fasilə

  const diggable = m => SOLID[m] && m !== M.BEDROCK && m !== M.SEAL;

  // Yeni şaxta: köhnə şaxtadan qalan hər şey silinir
  P.fresh = function () {
    this.bombs = []; this.drops = []; this.hose = null; this.trail = [];
    this.s.monster = null;
  };

  // --- yer üstü ---
  Object.defineProperties(P, {
    // Qazıcı yuxarıda bu sətirdə dayanır: üstü yerlə bir səviyyədədir, səthə çıxmır
    dockY: { get() { return SURF + this.st.radius * 1.1 + 2.2; } },
    // Kameranın baxdığı nöqtə
    focus: {
      get() {
        const s = this.s, m = this.man;
        if (!this.docked || !m) return { x: s.px, y: s.py, vx: this.vx, vy: this.vy };
        // Lift gedəndə baxış dayanmadan qazıcıdan insana (və geri) axır
        const t = m.phase === 'out' ? clamp(m.t / DQ.MAN.out, 0, 1) : m.phase === 'in' ? 1 - clamp(m.t / DQ.MAN.in, 0, 1) : 1;
        const k = m.phase === 'out' ? 1 - (1 - t) ** 2.2 : soft(t), y0 = m.phase === 'out' ? m.from.y : s.py;
        return { x: m.x, y: y0 + (SURF - 9 - y0) * k, vx: m.vx, vy: 0 };
      },
    },
    // Qazıcının göründüyü yer və bucaq: lyukun altına sürüşür, insan minəndə aşağı çevrilir
    pose: {
      get() {
        const s = this.s, m = this.man, p = { x: s.px, y: s.py, face: this.face };
        if (!this.docked || !m) return p;
        if (m.phase === 'out') {
          const k = 1 - (1 - clamp(m.t / 0.55, 0, 1)) ** 3, f = m.from;
          p.x = f.x + (s.px - f.x) * k; p.y = f.y + (s.py - f.y) * k; p.face = f.face + near2(-Math.PI / 2, f.face) * soft(k);
        } else if (m.phase === 'in') p.face = -Math.PI / 2 + Math.PI * soft(clamp((m.t / DQ.MAN.in - 0.55) / 0.45, 0, 1));
        return p;
      },
    },
    // Liftin yeri: 0 qazıcının içində, 1 yerlə bir səviyyədə
    lift: {
      get() {
        const m = this.man;
        if (!m) return 0;
        return m.phase === 'out' ? soft(clamp((m.t / DQ.MAN.out - 0.2) / 0.72, 0, 1)) : m.phase === 'in' ? 1 - soft(clamp(m.t / DQ.MAN.in / 0.68, 0, 1)) : 1;
      },
    },
    lavaNear: { get() { return this.docked ? 0 : clamp(1 - (this.lavaDist - this.st.radius) / 15, 0, 1); } },
    wormHere: { get() { return this.s.layer > 0 || this.s.expedition.active; } },
    cargoValue: { get() { let v = 0; for (const id in this.s.cargo) v += this.s.cargo[id] * this.price(id).each; return Math.round(v); } },
  });

  // Qazıcını lyukun altına qoyur. Beton binaların altında lyuk ola bilməz
  P.park = function (x = this.s.px) {
    const s = this.s, w = this.world, R = this.st.radius + 1.4;
    for (const [a, b] of DQ.PADS) if (x > a - R && x < b + R) x = x < (a + b) / 2 ? a - R : b + R;
    s.px = x = clamp(x, 9 + R, W - 9 - R); s.py = this.dockY;
    for (let y = SURF; y <= s.py + R; y++) for (let i = Math.floor(x - R); i <= x + R; i++) {
      const dx = i + 0.5 - x, dy = Math.max(0, y + 0.5 - s.py), k = y * W + i;
      if (dx * dx + dy * dy <= R * R && w.c[k] !== M.BEDROCK && w.c[k] !== M.SEAL) w.c[k] = M.AIR;
    }
  };

  P.surface = function (x) {
    const s = this.s, from = { x: s.px, y: s.py, face: this.face }, dir = Math.cos(this.face) < -0.2 ? -1 : 1;
    this.vx = this.vy = 0; this.face = -Math.PI / 2;
    this.docked = s.home = true;
    this.park(x);
    if (Math.hypot(from.x - s.px, from.y - s.py) > 34) Object.assign(from, { x: s.px, y: s.py, face: this.face }); // uzaqdan qayıdıb, sürüşmür
    this.hose = null;
    this.man = { phase: 'out', t: 0, x: s.px, vx: 0, dir, step: 0, rest: 0, near: '', hand: false, from };
    this.goal = null;
  };

  P.enter = function () { // insan qazıcıya qayıdır
    this.docked = this.s.home = false;
    this.s.rode = true; // gəzməyi və enməyi bilir, izah daha göstərilmir
    this.man = null; this.goal = null;
    this.vx = this.vy = 0; this.face = Math.PI / 2;
    this.emit('undock');
    if (this.s.expedition.pending.length) this.emit('expeditionchoice', this.s.expedition.pending.slice());
  };

  // Toxunulan yerə özü gedir; qazıcının üstünə toxunanda içinə girir
  P.walkTo = function (x) {
    if (!this.docked || !this.man) return;
    this.goal = { x: clamp(x, 9, W - 9), enter: Math.abs(x - this.s.px) < 7 };
  };

  P.walk = function (ix, iy) {
    const s = this.s, m = this.man || (this.surface(), this.man);
    this.vx = this.vy = 0;
    m.t += DT * (m.phase !== 'walk' && (m.quick || this.goal || Math.hypot(ix, iy) > 0.3) ? 1.45 : 1); // tələsəndə lift də tez gedir
    if (m.phase === 'out') {
      m.x = this.pose.x;
      if (m.t >= DQ.MAN.out) { m.phase = 'walk'; m.t = 0; m.x = s.px; this.emit('landed'); }
      return;
    }
    if (m.phase === 'in') {
      m.x += (s.px - m.x) * Math.min(1, DT * 12);
      if (m.t >= DQ.MAN.in) this.enter();
      return;
    }
    m.hand = Math.abs(ix) > 0.15 || Math.abs(iy) > 0.15;
    if (m.hand) this.goal = null;
    const down = iy > 0.5 && iy > Math.abs(ix), goal = this.goal;
    let go = Math.abs(ix) > 0.15 && !down ? ix : 0;
    if (down || (goal && goal.enter)) {
      const d = s.px - m.x;
      if (Math.abs(d) < 1.6) { m.phase = 'in'; m.t = 0; m.vx = 0; m.quick = !!goal; this.goal = null; this.emit('lift'); return; }
      go = clamp(d / 5, -1, 1) || 0; if (Math.abs(go) < 0.35) go = Math.sign(d) * 0.35;
    } else if (goal) {
      const d = goal.x - m.x;
      if (Math.abs(d) < 1) this.goal = null; else go = clamp(d / 5, -1, 1);
    }
    m.vx += (go * (goal && goal.enter ? DQ.MAN.dash : DQ.MAN.speed) - m.vx) * Math.min(1, DT * 9);
    m.x = clamp(m.x + m.vx * DT, 9, W - 9);
    if (Math.abs(m.vx) > 2) {
      m.dir = m.vx < 0 ? -1 : 1; m.rest = 0;
      const was = Math.floor(m.step / 5);
      m.step += Math.abs(m.vx) * DT;
      if (Math.floor(m.step / 5) > was) this.emit('step');
      m.moved = true;
    } else m.rest += DT;
    const door = DQ.DOORS.find(d => m.x >= d[0] && m.x <= d[1]);
    m.near = door ? door[2] : '';
  };

  // --- bomba: atılır, yerə düşür, 5 saniyə sonra partlayır ---
  P.throwBomb = function () {
    const s = this.s;
    if (s.tools.dynamite <= 0) return false;
    s.tools.dynamite--;
    const dx = Math.cos(this.face), dy = Math.sin(this.face);
    this.bombs.push({ x: s.px + dx * 2, y: s.py + dy * 2, vx: dx * 20 + this.vx * 0.4, vy: dy * 14 - 12, r: 0, vr: dx < 0 ? -6 : 6, age: 0, lv: s.up.blast || 0, size: this.st.blast });
    this.emit('bomb');
    return true;
  };

  P.updateBombs = function (dt) {
    const w = this.world, free = (x, y) => !SOLID[w.get(Math.floor(x), Math.floor(y))];
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i], sec = Math.floor(b.age);
      b.age += dt;
      if (b.age >= DQ.BOMB.fuse) { this.bombs.splice(i, 1); this.explode(b); continue; }
      if (Math.floor(b.age) > sec) this.emit('fuse', DQ.BOMB.fuse - Math.floor(b.age));
      const m = w.get(Math.floor(b.x), Math.floor(b.y - 1)), wet = m === M.WATER || m === M.LAVA;
      b.vy = Math.min(wet ? 12 : 70, b.vy + 95 * dt);
      const nx = b.x + b.vx * dt;
      if (free(nx, b.y - 1)) b.x = nx; else b.vx *= -0.4;
      let left = b.vy * dt;
      while (left) { // 1 xanadan böyük addım atmır ki, nazik döşəmədən keçməsin
        const q = clamp(left, -0.8, 0.8); left -= q;
        if (free(b.x, b.y + q)) { b.y += q; continue; }
        if (q > 0) {
          b.y = Math.floor(b.y + q) - 0.01;
          if (b.vy > 14) { this.emit('thud', b.x, b.y); b.vy *= -0.34; } else b.vy = 0;
          b.vx *= 0.55; b.vr *= 0.4;
        } else b.vy = 0;
        break;
      }
      for (let k = 0; k < 6 && !free(b.x, b.y); k++) b.y -= 1; // üstünə qum tökülübsə, üzə çıxır
      if (!b.vy) b.vr *= 0.9;
      b.r += b.vr * dt;
    }
  };

  P.explode = function (b) {
    const s = this.s, w = this.world, R = b.size, x0 = Math.floor(b.x), y0 = Math.floor(b.y - 1);
    for (let y = Math.max(SURF, y0 - R - 1); y <= Math.min(w.H - DQ.FLOOR - 1, y0 + R + 1); y++) {
      for (let x = Math.max(1, x0 - R - 1); x <= Math.min(W - 2, x0 + R + 1); x++) {
        const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy), i = y * W + x;
        if (d > R - 0.7 + hash2(x, y, 5) * 1.6 || !diggable(w.c[i])) continue;
        this.breakCell(x, y, i, w.c[i], -dx / (d || 1), -dy / (d || 1));
        w.live[y] = 1;
      }
    }
    if (!this.docked) { // yaxında olsan gövdə zədələnir, amma bomba səni öldürmür
      const dx = s.px - b.x, dy = s.py - b.y, d = Math.hypot(dx, dy) || 1, k = 1 - (d - this.st.radius) / R;
      if (k > 0) {
        const keep = Math.min(s.hull, this.st.hull * 0.1);
        s.hull = Math.max(keep, s.hull - this.st.hull * 0.4 * Math.min(1, k) * (s.shield > 0 ? 0.35 : 1));
        this.vx += dx / d * 45 * k; this.vy += dy / d * 45 * k;
      }
    }
    const m = s.monster;
    if (m && Math.hypot(m.x - b.x, m.y - b.y) < R + 7) m.stun = DQ.WORM.rest;
    s.noise = Math.min(DQ.WORM.limit, s.noise + 25);
    this.emit('blast', b.x, b.y - 1, R);
  };

  // --- şlanq: ucu yaxın gölməçədə, burnu qazıcının baxdığı tərəfdə ---
  P.findWater = function (x, y, R) {
    const w = this.world;
    let best = null, dist = Infinity;
    for (let j = Math.max(SURF, Math.floor(y - R)); j <= Math.min(w.H - 2, y + R); j++) for (let i = Math.max(2, Math.floor(x - R)); i <= Math.min(W - 3, x + R); i++) {
      if (w.c[j * W + i] !== M.WATER) continue;
      const d = (i - x) ** 2 + (j - y) ** 2;
      if (d >= dist || d > R * R) continue;
      let n = 0;
      for (let q = -2; q <= 2; q++) for (let k = -2; k <= 2; k++) n += w.get(i + k, j + q) === M.WATER;
      if (n > 7) { dist = d; best = { x: i + 0.5, y: j + 0.5 }; } // tək damcılar sayılmır
    }
    return best;
  };
  P.toggleHose = function () {
    if (this.hose) { this.hose = null; this.emit('hose', 0); return true; }
    const a = this.findWater(this.s.px, this.s.py, 60);
    if (!a) return false;
    this.hose = { x: a.x, y: a.y, part: 0 };
    this.emit('hose', 1);
    return true;
  };
  P.updateHose = function (dt) {
    const h = this.hose, s = this.s, w = this.world;
    if (h) {
      const c = Math.cos(this.face), q = Math.sin(this.face), R = this.st.radius + 1.5;
      if (Math.hypot(h.x - s.px, h.y - s.py) > 78) { this.hose = null; this.emit('hose', -1); }
      else for (h.part += dt * 42; h.part >= 1; h.part--) {
        let i = -1;
        for (let y = Math.max(SURF, Math.floor(h.y) - 9); y <= Math.min(w.H - 2, h.y + 9) && i < 0; y++) for (let x = Math.max(2, Math.floor(h.x) - 16); x <= Math.min(W - 3, h.x + 16); x++) if (w.c[y * W + x] === M.WATER) { i = y * W + x; break; }
        if (i < 0) {
          const a = this.findWater(h.x, h.y, 26);
          if (a) { h.x = a.x; h.y = a.y; } else { this.hose = null; this.emit('hose', -1); }
          break;
        }
        w.c[i] = M.AIR; w.live[Math.floor(i / W)] = 1;
        const j = () => (Math.random() - 0.5) * 9;
        this.drops.push({ x: s.px + c * R, y: s.py + q * R, vx: c * 62 + j() + this.vx, vy: q * 62 + j() + this.vy, age: 0 });
      }
    }
    for (let k = this.drops.length - 1; k >= 0; k--) {
      const d = this.drops[k];
      d.age += dt; d.vy += 60 * dt;
      const n = Math.max(1, Math.ceil(Math.hypot(d.vx, d.vy) * dt));
      let done = d.age > 4;
      for (let i = 0; i < n && !done; i++) {
        const x = d.x + d.vx * dt / n, y = d.y + d.vy * dt / n, m = w.get(Math.floor(x), Math.floor(y));
        if (m === M.LAVA) { // su lavaya dəydi: qabıq bağlayır
          w.crust(Math.floor(x), Math.floor(y));
          d.gone = done = true;
        } else if (m !== M.AIR) done = true; else { d.x = x; d.y = y; }
      }
      if (!done) continue;
      this.drops[k] = this.drops[this.drops.length - 1]; this.drops.pop();
      if (d.gone) continue;
      for (let y = Math.floor(d.y), i = 0; i < 9 && y - i > SURF; i++) { // su itmir: ən yaxın boş xanaya yığılır
        const q = (y - i) * W + Math.floor(d.x);
        if (w.c[q] === M.AIR) { w.c[q] = M.WATER; w.live[y - i] = 1; break; }
      }
    }
  };

  P.useTool = function (id) {
    if (this.docked || this.s.expedition.pending.length) return false;
    return id === 'dynamite' ? this.throwBomb() : id === 'pipe' ? this.toggleHose() : false;
  };
  P.buyDynamite = function () {
    if (!this.docked || this.s.money < DQ.BOMB.price) return false;
    this.s.money -= DQ.BOMB.price;
    this.s.tools.dynamite += DQ.BOMB.pack;
    return true;
  };

  // --- qum soxulcanı: qazma səsi yığılır, dolanda oyanır ---
  P.updateMonster = function (dt) {
    const s = this.s, w = this.world, E = DQ.WORM;
    if (this.docked || !this.wormHere) { s.noise = Math.max(0, s.noise - dt * 12); s.monster = null; this.trail.length = 0; return; }
    if (!s.monster) {
      s.noise = clamp(s.noise + dt * (this.dig > 0.2 ? 0.55 + 0.28 * Math.min(8, this.digHard) : -2), 0, E.limit);
      if (s.noise < E.limit) return;
      const y = s.py + 44 < w.H - 14 ? s.py + 44 : s.py - 44, x = clamp(s.px + (s.px < W / 2 ? 34 : -34), 14, W - 14);
      s.monster = { x, y: Math.max(SURF + 14, y), a: Math.atan2(s.py - y, s.px - x), layer: s.layer, awake: true, t: 0, stun: 0 };
      this.trail.length = 0;
      this.emit('monsterwake');
    }
    const m = s.monster;
    if (m.layer !== undefined && m.layer !== s.layer) { s.monster = null; return; }
    m.t = (m.t || 0) + dt;
    s.noise = Math.max(0, E.limit * (1 - m.t / E.chase)); // göstərici təqibin nə qədər qaldığını göstərir
    for (const [x, y] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (w.get(Math.floor(m.x + x), Math.floor(m.y + y)) === M.LAVA) {
      s.monster = null; s.noise = 0;
      this.addXp(15 + 10 * w.layerIndex);
      const list = w.layer.ores.slice(1); // yediyi filizlər tökülür
      for (let i = 0; i < 12; i++) this.bits.push({ x: m.x, y: m.y - 3, ore: DQ.ORE_INDEX[list[i % list.length][0]], rest: false, age: 0, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30 });
      this.emit('monsterlava', m.x, m.y);
      return;
    }
    if (m.t > E.chase) { s.monster = null; s.noise = 0; this.emit('monstergone'); return; }
    const dx = s.px - m.x, dy = s.py - m.y, d = Math.hypot(dx, dy) || 1;
    m.stun = Math.max(0, (m.stun || 0) - dt);
    if (!m.stun && d < this.st.radius + 4.5) {
      m.stun = E.rest;
      s.hull -= this.st.hull * E.bite * (s.shield > 0 ? 0.35 : 1);
      this.vx += dx / d * 60; this.vy += dy / d * 60;
      this.emit('monsterhit');
      if (s.hull <= 0) { s.monster = null; s.noise = 0; this.home('dead'); return; }
    }
    m.a = (m.a === undefined ? Math.atan2(dy, dx) : m.a) + clamp(near2(Math.atan2(dy, dx) + (m.stun ? 2.6 : Math.sin(m.t * 2.4) * 0.35), m.a || 0), -1.7 * dt, 1.7 * dt);
    const v = (3 + this.st.speed * 0.6) * (m.stun ? 0.7 : 1) * dt;
    const nx = clamp(m.x + Math.cos(m.a) * v, 12, W - 12), ny = clamp(m.y + Math.sin(m.a) * v, SURF + 12, w.H - 14);
    m.x = nx; m.y = ny;
    for (let y = Math.floor(ny - 5); y <= ny + 5; y++) for (let x = Math.floor(nx - 5); x <= nx + 5; x++) {
      const i = y * W + x, c = w.get(x, y);
      if ((x + 0.5 - nx) ** 2 + (y + 0.5 - ny) ** 2 > 22 || !diggable(c)) continue;
      w.c[i] = M.AIR; w.live[y] = 1;
      if (c >= M.ORE && Math.random() < 0.25) this.bits.push({ x: x + 0.5, y: y + 0.5, ore: c - M.ORE, rest: false, age: 0, vx: 0, vy: -10 });
      else if (Math.random() < 0.04) this.emit('debris', x, y, c);
    }
    const last = this.trail[0]; // gövdə başın getdiyi yolla gəlir
    if (!last || Math.hypot(last.x - nx, last.y - ny) > 1) { this.trail.unshift({ x: nx, y: ny }); if (this.trail.length > 56) this.trail.pop(); }
  };

  // --- ekspedisiya ---
  P.updateExpedition = function () { // əmsal dərinliklə qalxır və qayıdanda azalmır
    const e = this.s.expedition;
    if (!e.active || this.docked) return;
    const m = Math.max(0, e.depth - 1) + 1 + Math.min(4, Math.floor(this.depth / (this.world.layer.meters / 5)));
    if (m > e.multiplier) { e.multiplier = m; this.emit('multiplier', m); }
  };
})(globalThis.DQ = globalThis.DQ || {});
