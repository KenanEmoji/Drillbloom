// Bosslar: hər qatın yeri qazan öz canlısı var. Qazma səsi onu oyadır. DOM-dan asılı deyil.
// Döyüş: nişan alır (qırmızı yol) → atılır → yorulur, quyruğu parlayır → qazıcı ilə vurursan.
(function (DQ) {
  'use strict';
  const { M, W, SURF, SOLID } = DQ, P = DQ.Game.prototype;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const near2 = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); // iki bucağın fərqi

  // Səs həddi, təqib vaxtı, qələbədən və özü gedəndən sonrakı sakitlik (san), birinci qatda lazım olan səviyyə
  DQ.BOSS = { limit: 100, chase: 26, quiet: 180, shy: 30, gate: 5, near: 25, reach: 36 };
  // hp: can (qatın sərtliyinə vurulur), v və dash: gəlmə və atılma sürəti (qazıcıya nisbətən), wind: nişan alma, rest: yorğunluq (san),
  // bite: dişləmənin apardığı gövdə payı, tail: quyruğa qədər xana, long: bədəni ilan kimi yoldan gəlir, combo: ardıcıl atılma, spit: atdığı güllə, lava: lavadan qorxmur
  DQ.BOSSES = {
    mole:   { hp: 11, v: 0.52, dash: 2.3, wind: 1.15, rest: 3.2, bite: 0.16, tail: 13, combo: 1, spit: 0 },
    worm:   { hp: 8,  v: 0.6,  dash: 2.4, wind: 1.1,  rest: 3.2, bite: 0.18, tail: 27, combo: 1, spit: 0, long: true },
    wolf:   { hp: 6,  v: 0.62, dash: 2.6, wind: 1,    rest: 3.4, bite: 0.14, tail: 14, combo: 2, spit: 5 },
    beetle: { hp: 11, v: 0.54, dash: 2.4, wind: 1.15, rest: 3.4, bite: 0.15, tail: 13, combo: 1, spit: 3, lava: true },
    centi:  { hp: 11, v: 0.6,  dash: 2.5, wind: 1,    rest: 3.2, bite: 0.15, tail: 31, combo: 2, spit: 7, long: true, lava: true },
  };
  const ORDER = Object.keys(DQ.BOSSES);
  DQ.bossOf = layer => ORDER[layer < ORDER.length ? layer : 1 + (layer - ORDER.length) % 4]; // uçurumlar öz görünüşünün bossunu alır

  Object.defineProperty(P, 'bossHere', { get() { return this.s.layer > 0 || this.s.lv >= DQ.BOSS.gate || this.s.expedition.active; } });

  // Bossun zəif yeri: quyruğu
  P.weakSpot = function (m) {
    const B = DQ.BOSSES[m.kind];
    if (!B.long) return { x: m.x - Math.cos(m.b) * B.tail, y: m.y - Math.sin(m.b) * B.tail };
    return this.trail[Math.min(B.tail, this.trail.length - 1)] || m;
  };
  P.wakeBoss = function () {
    const s = this.s, w = this.world, kind = DQ.bossOf(s.layer), max = DQ.BOSSES[kind].hp * w.layer.hard;
    const y = Math.max(SURF + 14, s.py + 44 < w.H - 14 ? s.py + 44 : s.py - 44), x = clamp(s.px + (s.px < W / 2 ? 34 : -34), 14, W - 14), a = Math.atan2(s.py - y, s.px - x);
    s.monster = { kind, layer: s.layer, x, y, a, b: a, mode: 'come', left: 1.2, t: 0, max, hp: max * Math.min(1, this.scar + 0.25), rage: 0, combo: 0, hurt: 0, burn: 0, walk: 0, ear: { x: s.px, y: s.py } };
    if (s.monster.hp < max * 0.67) s.monster.rage = s.monster.hp < max * 0.34 ? 2 : 1; // yarımçıq qalan döyüş davam edir
    this.trail.length = 0; this.shots.length = 0;
    this.emit('monsterwake', kind);
  };
  P.dropBoss = function (quiet) { this.s.monster = null; this.shots.length = 0; this.s.noise = 0; this.s.quiet = quiet; };

  // Dairəni boşaldır: bossun tuneli, güllənin izi
  P.bore = function (x0, y0, r) {
    const w = this.world;
    for (let y = Math.floor(y0 - r); y <= y0 + r; y++) for (let x = Math.floor(x0 - r); x <= x0 + r; x++) {
      const i = y * W + x, c = w.get(x, y);
      if ((x + 0.5 - x0) ** 2 + (y + 0.5 - y0) ** 2 > r * r || !SOLID[c] || c === M.BEDROCK || c === M.SEAL || y < SURF + 2) continue;
      w.c[i] = M.AIR; w.live[y] = 1;
      if (c >= M.ORE && Math.random() < 0.25) this.bits.push({ x: x + 0.5, y: y + 0.5, ore: c - M.ORE, rest: false, age: 0, vx: 0, vy: -10 });
      else if (Math.random() < 0.05) this.emit('debris', x, y, c);
    }
  };
  // Başı irəli aparır, gövdə onun yolu ilə gəlir. Dünyanın kənarına dirənəndə false qaytarır
  P.crawl = function (m, v) {
    const x = m.x + Math.cos(m.a) * v, y = m.y + Math.sin(m.a) * v;
    m.x = clamp(x, 12, W - 12); m.y = clamp(y, SURF + 12, this.world.H - 14);
    m.walk += v;
    this.bore(m.x, m.y, 4.8);
    const last = this.trail[0];
    if (!last || Math.hypot(last.x - m.x, last.y - m.y) > 1) { this.trail.unshift({ x: m.x, y: m.y }); if (this.trail.length > 48) this.trail.pop(); }
    return x === m.x && y === m.y;
  };

  P.hurtHull = function (part, x, y, push) { // qazıcıya hasar; öldürəndə true
    const s = this.s, dx = s.px - x, dy = s.py - y, d = Math.hypot(dx, dy) || 1;
    if (s.play < this.safe) return false; // zərbədən sonra bir an toxunulmazdır
    this.safe = s.play + 1.1;
    s.hull -= this.st.hull * part * (s.shield > 0 ? 0.35 : 1);
    this.vx += dx / d * push; this.vy += dy / d * push;
    if (s.hull > 0) return false;
    this.scar = s.monster ? s.monster.hp / s.monster.max : 1;
    this.dropBoss(DQ.BOSS.shy); this.home('dead');
    return true;
  };

  // Bossa hasar. weak: parlayan yerinə dəyib
  P.hitBoss = function (dmg, x, y, weak) {
    const s = this.s, m = s.monster, was = m.hp / m.max;
    if (m.mode === 'die') return;
    m.hp -= dmg; m.hurt = 0.12; m.t = Math.min(m.t, DQ.BOSS.chase - 15); // vurulan boss tez getmir
    this.emit('bosshit', x, y, dmg / m.max, weak);
    if (m.hp <= 0) { m.hp = 0; m.mode = 'die'; m.left = 1.7; this.shots.length = 0; this.emit('bossdying', m.x, m.y); return; }
    const now = m.hp / m.max;
    for (const k of [2 / 3, 1 / 3]) if (was > k && now <= k) { // canın hər üçdə birində qəzəblənir: itələyir, uzaqlaşıb yenidən gəlir
      const dx = s.px - m.x, dy = s.py - m.y, d = Math.hypot(dx, dy) || 1;
      m.rage++; m.mode = 'flee'; m.left = 1.5; m.combo = 0;
      this.vx += dx / d * 45; this.vy += dy / d * 45;
      this.emit('bossroar', m.x, m.y);
      if (DQ.BOSSES[m.kind].spit) this.spit(m, DQ.BOSSES[m.kind].spit + 3, Math.PI * 2 / (DQ.BOSSES[m.kind].spit + 3));
    }
  };
  P.slayBoss = function (m) {
    const s = this.s, L = this.world.layer, first = !s.kills[m.kind], total = L.ores.reduce((a, o) => a + o[1], 0);
    const gain = Math.round(this.st.cargo * (first ? 1 : 0.5) * L.ores.reduce((a, o) => a + o[1] * DQ.ITEMS[o[0]].value, 0) / total); // ilk qələbə bir çanta filizin pulu
    s.kills[m.kind] = (s.kills[m.kind] || 0) + 1;
    s.money += gain; s.stats.earned += gain; this.scar = 1;
    this.addXp(40 + 25 * this.world.layerIndex);
    const list = L.ores.slice(1);
    for (let i = 0; i < 16; i++) this.bits.push({ x: m.x, y: m.y - 3, ore: DQ.ORE_INDEX[list[i % list.length][0]], rest: false, age: 0, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 34 });
    this.dropBoss(DQ.BOSS.quiet);
    this.emit('bossdown', m.kind, gain, { x: m.x, y: m.y });
    if (first || Math.random() < 0.35) this.addPotion(this.randomPotion(), 'boss');
  };

  // --- güllələr: buz qəlpəsi, od, plazma ---
  P.spit = function (m, n, gap) {
    const aim = Math.atan2(this.s.py - m.y, this.s.px - m.x), v = m.kind === 'beetle' ? 20 : 25;
    for (let i = 0; i < n; i++) { const a = aim + (i - (n - 1) / 2) * gap; this.shots.push({ kind: m.kind, x: m.x + Math.cos(a) * 6, y: m.y + Math.sin(a) * 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0 }); }
    this.emit('spit', m.kind);
  };
  P.updateShots = function (dt) {
    const s = this.s;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const q = this.shots[i];
      q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt;
      const hit = Math.hypot(q.x - s.px, q.y - s.py) < this.st.radius + 1.2;
      if (!hit && q.t < 1.9 && q.x > 4 && q.x < W - 4 && q.y > SURF + 4 && q.y < this.world.H - 12) { this.bore(q.x, q.y, 1.1); continue; }
      this.shots.splice(i, 1);
      this.emit(hit ? 'shothit' : 'shotend', q.x, q.y, q.kind);
      if (hit && this.hurtHull(0.05, q.x, q.y, 14)) return;
    }
  };

  P.updateMonster = function (dt) {
    const s = this.s, w = this.world, E = DQ.BOSS;
    if (this.docked || !this.bossHere) {
      if (s.monster) this.scar = s.monster.mode === 'die' ? 1 : s.monster.hp / s.monster.max;
      s.noise = Math.max(0, s.noise - dt * 12); s.monster = null; this.trail.length = 0; this.shots.length = 0;
      return;
    }
    const loud = this.dig > 0.2;
    if (!s.monster) {
      s.quiet = Math.max(0, (s.quiet || 0) - dt);
      s.noise = clamp(s.noise + dt * (loud && !s.quiet ? 0.45 + 0.21 * Math.min(8, this.digHard) : -2), 0, E.limit);
      if (s.noise < E.limit) return;
      this.wakeBoss();
    }
    const m = s.monster, B = DQ.BOSSES[m.kind];
    if (!B || m.layer !== s.layer) { this.dropBoss(0); return; }
    m.t += dt; m.left -= dt; m.hurt = Math.max(0, m.hurt - dt); m.burn = Math.max(0, m.burn - dt);
    s.noise = Math.max(0, E.limit * (1 - m.t / E.chase)); // təqibin nə qədər qaldığı
    if (m.mode === 'die') { if (m.left <= 0) this.slayBoss(m); return; }
    if (m.t > E.chase && m.mode === 'come') { this.scar = m.hp / m.max; this.dropBoss(E.shy); this.emit('monstergone', m.kind); return; }

    // Kor köstəbək görmür: yalnız səs-küyün gəldiyi yeri bilir
    if (m.kind !== 'mole' || loud || Math.hypot(this.vx, this.vy) > 7) { m.ear.x = s.px; m.ear.y = s.py; m.deaf = 0; } else m.deaf = (m.deaf || 0) + dt;
    const dx = m.ear.x - m.x, dy = m.ear.y - m.y, far = Math.hypot(dx, dy) || 1, aim = Math.atan2(dy, dx), d = Math.hypot(s.px - m.x, s.py - m.y);
    const rage = 1 + m.rage * 0.1, pace = (3 + this.st.speed * B.v) * rage;
    const turn = (to, v) => { m.a += clamp(near2(to, m.a), -v * dt, v * dt); };
    const rest = k => { m.mode = 'tired'; m.left = B.rest * k; m.combo = 0; this.emit('bosstired', m.kind); };

    if (m.mode === 'come') {
      turn(aim + Math.sin(m.t * 2.4) * 0.3, 2.2);
      if (far > 4) this.crawl(m, pace * dt);
      else if (m.deaf > 0.5 && m.left < 0) rest(0.8); // səsi itirdi, çaş-baş qalıb
      if (m.left < 0 && far < E.near && far > 9 && !(m.deaf > 0.5)) { m.mode = 'wind'; m.left = B.wind / rage; m.combo = B.combo; this.emit('bosswind', m.kind); }
    } else if (m.mode === 'wind') {
      if (m.left > 0.34) turn(aim, 4.5); // sonda istiqamət dəyişmir: qaçmağa vaxt qalır
      if (m.left <= 0) { m.mode = 'dash'; m.go = E.reach; m.bit = false; this.emit('bossdash', m.kind); }
    } else if (m.mode === 'dash') {
      const v = (6 + this.st.speed * B.dash) * dt;
      m.go -= v;
      if (!this.crawl(m, v) || m.go <= 0) {
        if (--m.combo > 0) { m.mode = 'wind'; m.left = B.wind * 0.75 / rage; this.emit('bosswind', m.kind); } else { if (B.spit) this.spit(m, B.spit, 0.34); rest(1); }
      }
    } else if (m.mode === 'flee') {
      turn(Math.atan2(m.y - s.py, m.x - s.px) + Math.sin(m.t * 3) * 0.4, 5);
      this.crawl(m, pace * 1.5 * dt);
      if (m.left <= 0) { m.mode = 'come'; m.left = 0.5; }
    } else if (m.left <= 0) { m.mode = 'come'; m.left = 0.9; } // dincəldi
    m.b += clamp(near2(m.a, m.b), -3.4 * dt, 3.4 * dt); // gövdə başın arxasınca dönür

    // dişləmə: gələndə və atılanda, hər atılmada bir dəfə
    if ((m.mode === 'come' || (m.mode === 'dash' && !m.bit)) && d < this.st.radius + 4 && s.play >= this.safe) {
      m.bit = true;
      if (m.mode === 'come') { m.mode = 'flee'; m.left = 1.7; }
      this.emit('monsterhit', m.kind);
      if (this.hurtHull(B.bite, m.x, m.y, 60)) return;
    }
    // lava yandırır, bomba udulanda içində partlayır
    if (!B.lava && !m.burn) for (const [x, y] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) if (w.get(Math.floor(m.x + x), Math.floor(m.y + y)) === M.LAVA) {
      m.burn = 2.5; this.emit('monsterlava', m.x, m.y, m.kind);
      this.hitBoss(m.max * 0.3, m.x, m.y, true);
      if (m.mode !== 'die') rest(1);
      return;
    }
    for (const b of this.bombs) if (b.age > 0.5 && b.age < DQ.BOMB.fuse && Math.hypot(b.x - m.x, b.y - m.y) < 5.5) { b.age = DQ.BOMB.fuse; b.gulp = true; this.emit('bossgulp', m.x, m.y); }

    // qazıcı ilə vurmaq: parlayan quyruğu tam, yorulanda qalan bədəni zəif hasar alır
    if (Math.hypot(this.vx, this.vy) > 1.2 && s.fuel > 0) {
      const q = this.weakSpot(m), R = this.st.radius, tired = m.mode === 'tired';
      const weak = Math.hypot(q.x - s.px, q.y - s.py) < R + 4.2, body = !weak && tired && (d < R + 5 || Math.hypot((q.x + m.x) / 2 - s.px, (q.y + m.y) / 2 - s.py) < R + 4);
      if (weak || body) {
        this.dig = 1; this.digHard = 5;
        this.vx *= 0.55; this.vy *= 0.55; // bossa dirənir, içindən keçib getmir
        m.grind = (m.grind || 0) + this.st.power * (s.boost || s.surge > 0 ? 1.5 : 1) * (weak ? tired ? 1 : 0.6 : 0.25) * dt;
        m.beat = (m.beat || 0) + dt;
        if (m.beat > 0.15) { const v = m.grind; m.grind = m.beat = 0; this.hitBoss(v, weak ? q.x : (s.px + m.x) / 2, weak ? q.y : (s.py + m.y) / 2, weak); }
      }
    }
  };

  // Bomba: canın bir payını aparır və bossu yorur. Udulan bomba daha güclüdür
  P.blastBoss = function (b) {
    const m = this.s.monster;
    this.shots = this.shots.filter(q => Math.hypot(q.x - b.x, q.y - b.y) > b.size + 2);
    if (!m || m.mode === 'die') return;
    const q = this.weakSpot(m);
    if (!b.gulp && Math.min(Math.hypot(m.x - b.x, m.y - b.y), Math.hypot(q.x - b.x, q.y - b.y)) > b.size + 6) return;
    m.mode = 'tired'; m.left = DQ.BOSSES[m.kind].rest; m.combo = 0;
    this.hitBoss(m.max * (0.13 + 0.012 * (b.lv || 0)) * (b.gulp ? 1.6 : 1), m.x, m.y, true);
  };
})(globalThis.DQ = globalThis.DQ || {});
