// Oyun məntiqi: qazıcı, yanacaq, yük, səviyyə, satış, soba, kvota. DOM-dan asılı deyil.
(function (DQ) {
  'use strict';
  const { M, W, SURF, CPM, SOLID, HARDNESS, ORES, ITEMS } = DQ;
  const DT = 1 / 60;
  const DAILY_TASKS = [
    { id: 'mine', goal: 30 },
    { id: 'sell', goal: 250 },
    { id: 'chest', goal: 1 },
  ];
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }; // gün oyunçunun öz gecəyarısında dəyişir
  const dayNumber = day => Date.parse(day + 'T00:00:00Z') / 86400000;

  function newState() {
    const up = {};
    for (const k in DQ.UPGRADES) up[k] = 0;
    return {
      v: 1, money: 0, lv: 0, xp: 0, up,
      store: {}, cargo: {}, keep: {}, fire: {}, // fire: sobaya atılan filiz, külçə sayı ilə
      layer: 0, maxLayer: 0, quota: {}, quotaDone: false, won: false,
      seed: (Math.random() * 0x7fffffff) | 0,
      play: 0, fuel: 32, hull: 60, px: DQ.HOME_X, py: SURF - 9, home: true,
      guide: 0, tips: {},                    // öyrədicinin addımı (-1: bitib) və göstərilmiş ipucları
      order: null, nextOrder: 0, known: {},  // sifariş, növbətinin vaxtı, tanınan filizlər
      boost: false, skin: '', skins: [],     // xəzinədən çıxanlar
      survey: 0, shield: 0, surge: 0, sites: {},
      effects: {}, reserve: false,
      song: '',                              // bu şaxtanın mahnısı, boşdursa qatın özününkü
      daily: { day: '', id: '', progress: 0, goal: 0, streak: 0, lastDone: '', complete: false },
      gift: { day: '', n: 0, got: [], week: 0 }, // giriş hədiyyələri: həftənin neçə günü gəlib, hansılar alınıb
      prestige: 0,
      expedition: { active: false, depth: 0, multiplier: 1, pending: [], powers: [], buff: { power: 0, cargo: 0, armor: 0 } },
      tools: { dynamite: 3 }, noise: 0, monster: null, quiet: 0, kills: {}, // boss: səs, özü, sakitlik, qələbələr
      town: { houses: 0, skills: [] },
      stats: { deep: 0, dug: 0, earned: 0 }, last: 0,
    };
  }

  class Game {
    constructor(state, world) {
      this.s = state || newState();
      this.s.effects = Object.assign({}, this.s.effects);
      this.s.expedition = Object.assign({ active: false, depth: 0, multiplier: 1, pending: [], powers: [], buff: {} }, this.s.expedition);
      this.s.expedition.buff = Object.assign({ power: 0, cargo: 0, armor: 0 }, this.s.expedition.buff);
      this.s.tools = Object.assign({ dynamite: 3 }, this.s.tools);
      // Lent və buruq oyundan çıxarılıb: köhnə yaddaşda alınanların pulu qaytarılır
      if (Array.isArray(this.s.machines)) for (const m of this.s.machines) this.s.money += m.type === 'conveyor' ? 500 : m.type === 'drill' ? 1200 : 0;
      delete this.s.machines;
      this.s.kills = Object.assign({}, this.s.kills);
      this.s.town = Object.assign({ houses: 0, skills: [] }, this.s.town);
      this.world = world || DQ.World.generate(this.s.layer, this.s.seed, this.isOpen(this.s.layer));
      if (this.world.shift) { this.s.px += this.world.shift; this.world.shift = 0; }
      this.events = [];
      this.bits = [];       // yerə tökülən filiz parçaları
      this.vx = 0; this.vy = 0;
      this.face = Math.PI / 2;
      this.dig = 0;         // 0..1 qazma səsi/titrəməsi üçün
      this.digHard = 0;
      this.inWater = 0; this.inLava = 0;
      this.lavaWarned = false;
      this.fullWarn = 0; this.lowWarn = false; this.bedWarn = 0;
      this.smeltT = 0;
      this.sonarT = 0;
      this.eventTimer = 90 + Math.random() * 30;
      this.event = '';
      this.eventLeft = 0;
      this.part = 0;        // növbəti filiz parçasına qədər yığılan pay
      this.s.daily = Object.assign({ day: '', id: '', progress: 0, goal: 0, streak: 0, lastDone: '', complete: false }, this.s.daily);
      this.s.gift = Object.assign({ day: '', n: 0, got: [], week: 0 }, this.s.gift);
      if (this.s.tut !== undefined) { // köhnə yaddaş: oynamağı bilənə öyrədici təzədən göstərilmir
        if (this.s.tut > 4) { this.s.guide = -1; this.s.tips = { old: 1 }; }
        delete this.s.tut; delete this.s.rode;
      }
      this.newDay();
      this.recalc();
      this.s.noise = Math.min(DQ.BOSS.limit - 1, this.s.noise || 0);
      this.lavaDist = 99; this.man = null; this.goal = null;
      this.fresh();
      this.docked = false;
      // Köhnə yaddaşda qazıcı səthin üstündə dayanırdı
      if (this.s.py < SURF || (this.s.home && this.s.py <= this.dockY + 1)) { this.surface(); this.man.phase = 'walk'; }
      this.reveal();
      // Kvota azaldılıbsa, köhnə yaddaşda artıq ödənmiş ola bilər
      if (!this.s.quotaDone && this.quotaList().every(q => q.done >= q.need)) this.deliver();
    }

    recalc() {
      this.st = DQ.stats(this.s.up, this.s.lv, this.s.prestige || 0);
      const e = this.s.expedition;
      if (e.active) {
        this.st.power *= 1 + e.buff.power;
        this.st.cargo += e.buff.cargo;
        this.st.hull += e.buff.armor;
      }
      if (this.s.town.skills.includes('power')) this.st.power *= 1.1;
      if (this.s.town.skills.includes('cargo')) this.st.cargo += 10;
      if (this.s.town.skills.includes('armor')) this.st.hull += 15;
      if (this.s.town.skills.includes('fuel')) this.st.fuel += 8;
      if (this.s.town.skills.includes('magnet')) this.st.magnet += 4;
    }
    emit(type, a, b, c, d) { if (this.events.length < 400) this.events.push({ type, a, b, c, d }); }
    isOpen(layer) { return layer < this.s.maxLayer || this.s.quotaDone; }

    get depth() { return this.docked ? 0 : Math.max(0, (this.s.py + this.st.radius - SURF) / CPM); }
    get cargoCount() { let n = 0; for (const k in this.s.cargo) n += this.s.cargo[k]; return n; }
    isRareRevealed(index) {
      const m = this.world.c[index];
      return this.s.effects.glow > 0 && m >= M.ORE && m < M.ORE + ORES.length && ORES[m - M.ORE].glow === true;
    }

    // input: { x, y } uzunluğu 0..1
    update(input) {
      const s = this.s, st = this.st, w = this.world;
      if (this.docked && s.py > this.dockY + 2) this.docked = s.home = false;
      if (s.expedition.pending.length && !this.docked) return; // güc seçilənə qədər oyun gözləyir
      s.play += DT;
      this.newDay();
      for (const id of ['survey', 'shield', 'surge']) s[id] = Math.max(0, s[id] - DT);
      for (const id in s.effects) s.effects[id] = Math.max(0, s.effects[id] - DT);
      let ix = input.x, iy = input.y;
      const mag = Math.min(1, Math.hypot(ix, iy));
      const active = mag > 0.08;

      this.scanFluids();
      const empty = s.fuel <= 0;
      let speed = st.speed * (empty ? 0.55 : 1);
      if (this.inLava) speed *= 0.55; else if (this.inWater) speed *= 0.75;
      const k = Math.min(1, DT * 14);
      this.dig *= 0.86;
      if (this.docked) this.walk(ix, iy);
      else {
        this.vx += ((active ? ix * speed : 0) - this.vx) * k;
        this.vy += ((active ? iy * speed : 0) - this.vy) * k;
        if (active) {
          const target = Math.atan2(iy, ix);
          let d = target - this.face;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          this.face += d * Math.min(1, DT * 16);
          this.drillCells(ix / mag, iy / mag, empty);
        }
        this.move(this.vx * DT, this.vy * DT);
        // Qazıcı səthə çıxmır: lyukun altında dayanır, yuxarı insan çıxır
        if (s.py < SURF || (active && iy < -0.2 && s.py <= this.dockY)) { this.surface(); this.dock(); }
      }

      if (this.docked) {
        if (this.cargoCount && !s.expedition.active) this.unloadBag(); // maqnit lyukun altında da çəkir
        s.fuel = Math.min(st.fuel, s.fuel + st.fuel * DT * 0.9);
        s.hull = Math.min(st.hull, s.hull + st.hull * DT * 0.6);
        this.lowWarn = false;
      } else {
        s.fuel = Math.max(0, s.fuel - DT * (active ? 1 + this.dig * 0.35 : 0.15) * st.fuelUse);
        if (!this.lowWarn && s.fuel < st.fuel * 0.3) { this.lowWarn = true; this.emit('lowfuel'); }
        if (this.inLava) {
          s.hull -= DT * 26 * (1 - st.heat) * (s.shield > 0 ? 0.35 : 1) * (s.effects.cooling > 0 ? 0.5 : 1) * Math.min(1, this.inLava / 8);
          if (s.hull <= 0) { this.home('dead'); return; }
        }
        if (this.depth + DQ.layerOffset(s.layer) > s.stats.deep) s.stats.deep = this.depth + DQ.layerOffset(s.layer);
      }

      this.updateExpedition();
      this.updateBits();
      this.updateBombs(DT);
      this.updateHose(DT);
      this.updateChests();
      this.updateLandmarks();
      this.updateOrder();
      this.updateMonster(DT);
      this.updateShots(DT);
      this.furnace(DT);
      this.fullWarn -= DT; this.bedWarn -= DT;
      this.reveal();
      if (!this.docked && st.sonar) {
        this.sonarT -= DT;
        if (this.sonarT <= 0) { this.sonarT = 12; this.scanSonar(); }
      } else this.sonarT = 0;
      this.updateEvent(DT);
      w.step(s.py - 120, s.py + 120, s.effects.calm > 0);
      while (w.reactions.length) { const y = w.reactions.pop(), x = w.reactions.pop(); this.emit('steam', x, y); }

      // Dibi deşdi: növbəti qat
      if (s.py > w.H - 7) this.goLayer(s.layer + 1);
    }

    scanFluids() {
      const { px, py } = this.s, R = this.st.radius - 0.8, warningR = R + 6, farR = R + 16, c = this.world.c, H = this.world.H;
      const x0 = Math.floor(px - R), x1 = px + R, y0 = Math.max(0, Math.floor(py - R)), y1 = Math.min(H - 1, py + R);
      let wa = 0, la = 0, nearby = false, dist = 1e4;
      for (let y = Math.max(0, Math.floor(py - farR)); y <= Math.min(H - 1, py + farR); y++) {
        for (let x = Math.max(0, Math.floor(px - farR)); x <= Math.min(W - 1, px + farR); x++) {
          const m = c[y * W + x];
          if (m === M.WATER && x >= x0 && x <= x1 && y >= y0 && y <= y1) wa++;
          else if (m === M.LAVA) {
            if (x >= x0 && x <= x1 && y >= y0 && y <= y1) la++;
            const d = (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2;
            if (d < dist) dist = d;
            if (d <= warningR * warningR) nearby = true;
          }
        }
      }
      this.inWater = wa > 8 ? wa : 0;
      this.inLava = la;
      this.lavaDist = Math.sqrt(dist);
      if (nearby && !this.lavaWarned) { this.emit('lavaclose'); this.lavaWarned = true; }
      else if (!nearby) this.lavaWarned = false;
    }

    scanSonar(range = this.st.sonar) {
      const { px, py } = this.s, w = this.world, R = range, seen = w.seen;
      let found = 0;
      for (let y = Math.max(0, Math.floor(py - R)); y <= Math.min(w.H - 1, py + R); y++) {
        for (let x = Math.max(0, Math.floor(px - R)); x <= Math.min(W - 1, px + R); x++) {
          if ((x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 > R * R) continue;
          const i = y * W + x, m = w.c[i];
          if (m >= M.ORE && m < M.ORE + ORES.length && seen[i] < 255) {
            seen[i] = 255;
            found++;
          }
        }
      }
      if (found) this.emit('sonar', found);
      return found;
    }

    updateLandmarks() {
      const s = this.s;
      for (const site of this.world.landmarks) {
        if (s.sites[site.kind] || Math.hypot(site.x - s.px, site.y - s.py) > this.st.radius + 6) continue;
        s.sites[site.kind] = true;
        this.addXp(20 + this.world.layerIndex * 5);
        this.emit('site', site.kind);
      }
    }

    updateEvent(dt) {
      if (this.docked) return;
      if (this.eventLeft > 0) {
        this.eventLeft = Math.max(0, this.eventLeft - dt);
        if (!this.eventLeft) this.event = '';
        return;
      }
      this.eventTimer -= dt;
      if (this.eventTimer > 0) return;
      this.eventTimer = 120 + Math.random() * 45;
      const hasAmethyst = this.world.layer.ores.some(ore => ore[0] === 'amethyst');
      this.event = hasAmethyst && Math.random() < 0.5 ? 'bloom' : 'tremor';
      this.eventLeft = 20;
      if (this.event === 'tremor') this.scanSonar(Math.max(24, this.st.light + 8));
      this.emit('event', this.event);
    }

    drillCells(dx, dy, empty) {
      const s = this.s, w = this.world, c = w.c, R = this.st.radius + 1.2;
      const power = DQ.bite(this.st.power * (s.boost ? DQ.BOOST : 1) * (s.effects.speed > 0 ? 1.3 : 1), w.layer.hard) * (empty ? 0.3 : 1);
      let broke = 0, touch = 0, hardest = 0, bed = false;
      for (let y = Math.max(0, Math.floor(s.py - R)); y <= Math.min(w.H - 1, s.py + R); y++) {
        for (let x = Math.max(0, Math.floor(s.px - R)); x <= Math.min(W - 1, s.px + R); x++) {
          const ox = x + 0.5 - s.px, oy = y + 0.5 - s.py;
          if (ox * ox + oy * oy > R * R || ox * dx + oy * dy < -0.5) continue;
          const i = y * W + x, m = c[i];
          if (!SOLID[m]) continue;
          touch++;
          if (m === M.BEDROCK) { if (y >= w.H - DQ.FLOOR) bed = true; hardest = 9; continue; }
          const h = HARDNESS[m];
          if (h > hardest) hardest = h;
          // Aşağı hədd var ki, zəif qazma da heç vaxt tam ilişib qalmasın
          if (Math.random() < Math.max(0.012, power / h)) { this.breakCell(x, y, i, m, dx, dy); broke++; }
        }
      }
      if (touch) { this.dig = Math.min(1, this.dig + 0.25); this.digHard = hardest; }
      if (bed && this.bedWarn <= 0) { this.bedWarn = 4; this.emit('sealed'); }
      if (touch && !broke && Math.random() < 0.3) this.emit('spark', s.px + dx * R, s.py + dy * R);
    }

    breakCell(x, y, i, m, dx, dy) {
      const s = this.s;
      this.world.c[i] = M.AIR;
      s.stats.dug++;
      if (m >= M.ORE) {
        const ore = m - M.ORE;
        this.addXp(ORES[ore].xp);
        const bonus = (this.s.surge > 0 ? 1.5 : 1) * (this.event === 'bloom' ? 1.5 : 1);
        this.part += DQ.ORE_YIELD * bonus;
        if (this.part < 1) return;
        this.part--;
        this.bits.push({
          x: x + 0.5, y: y + 0.5, ore, rest: false, age: 0,
          vx: (Math.random() - 0.5) * 26 - dx * 10, vy: (Math.random() - 0.5) * 26 - dy * 10 - 6,
        });
        if (this.bits.length > 900) this.bits.shift();
      } else {
        this.addXp(0.04 * HARDNESS[m] * this.world.layer.hard);
        if (Math.random() < 0.22) this.emit('debris', x, y, m);
      }
    }

    addXp(v) {
      const s = this.s;
      s.xp += v;
      while (s.xp >= DQ.xpNeed(s.lv)) {
        s.xp -= DQ.xpNeed(s.lv);
        s.lv++;
        this.recalc();
        this.emit('level', s.lv);
        if ([10, 20, 30].includes(s.lv)) this.emit('unlock', s.lv);
      }
    }

    newDay(day = today()) { this.syncDaily(day); this.syncGift(day); }

    // --- giriş hədiyyələri: hər gün biri gəlir, alınmayan yığılıb gözləyir ---
    syncGift(day = today()) {
      const g = this.s.gift;
      if (g.day === day) return;
      const back = g.day && dayNumber(day) < dayNumber(g.day);
      g.day = day;
      if (back) return; // cihazın saatı geri çəkilib: hədiyyə yoxdur, amma növbəti gün yenə gələcək
      if (g.n >= DQ.GIFTS.length) { // həftə dolub: qalanı özü alınır, yenisi başlayır
        this.takeGifts(this.giftsReady(), true);
        g.week++; g.n = 0; g.got = [];
      }
      g.n++;
    }
    giftsReady() { return DQ.GIFTS.map((_, i) => i).filter(i => i < this.s.gift.n && !this.s.gift.got.includes(i)); }
    // Günün içindəki: pul oyunçunun çatdığı ən dərin qata görə böyüyür, iksir həftəyə görə dəyişir
    giftOf(i) {
      const s = this.s, q = DQ.GIFTS[i], ores = DQ.getLayer(s.maxLayer).ores, keys = Object.keys(DQ.POTIONS);
      const skins = q.skin ? Object.keys(DQ.SKINS).filter(k => !s.skins.includes(k)) : [];
      const each = ores.reduce((a, o) => a + o[1] * ITEMS[o[0]].value, 0) / ores.reduce((a, o) => a + o[1], 0);
      const v = ((q.bag || 0) + (q.skin && !skins.length ? 1 : 0)) * each * DQ.stats(s.up, s.lv, s.prestige).cargo, p = 10 ** Math.max(0, Math.floor(Math.log10(v || 1)) - 1);
      return { money: Math.round(v / p) * p, dynamite: q.dynamite || 0, skins, potion: q.potion ? keys[Math.floor(DQ.hash2(s.gift.week, i, 909) * keys.length)] : '' };
    }
    takeGifts(days = this.giftsReady(), auto = false) {
      const s = this.s, ready = this.giftsReady(), sum = { days: days.filter(i => ready.includes(i)), money: 0, dynamite: 0, potions: [], skin: '' };
      if (!sum.days.length) return null;
      for (const i of sum.days) {
        const q = this.giftOf(i);
        s.gift.got.push(i);
        sum.money += q.money; sum.dynamite += q.dynamite;
        if (q.potion) { const id = DQ.POTIONS[q.potion].id; s.store[id] = (s.store[id] || 0) + 1; sum.potions.push(id); }
        if (q.skins.length) { sum.skin = q.skins[Math.floor(Math.random() * q.skins.length)]; s.skins.push(sum.skin); if (!auto) s.skin = sum.skin; }
      }
      s.money += sum.money; s.stats.earned += sum.money; s.tools.dynamite += sum.dynamite;
      this.emit('gift', sum, auto);
      return sum;
    }

    syncDaily(day = today()) {
      const d = this.s.daily;
      if (d.day === day) return;
      if (!d.lastDone || dayNumber(d.lastDone) !== dayNumber(day) - 1) d.streak = 0;
      const task = DAILY_TASKS[((dayNumber(day) % DAILY_TASKS.length) + DAILY_TASKS.length) % DAILY_TASKS.length];
      Object.assign(d, { day, id: task.id, progress: 0, goal: task.goal, complete: false });
    }

    dailyPay(streak) { return (200 + Math.min(streak, 10) * 20) * (streak % 7 ? 1 : 4); } // yeddinci ləçək: çiçək sandığı
    dailyProgress(id, amount, day) {
      this.syncDaily(day);
      const d = this.s.daily;
      if (d.id !== id || d.complete || amount <= 0) return 0;
      d.progress = Math.min(d.goal, d.progress + amount);
      if (d.progress < d.goal) return 0;
      d.complete = true;
      d.streak = d.lastDone && dayNumber(d.lastDone) === dayNumber(d.day) - 1 ? d.streak + 1 : 1;
      d.lastDone = d.day;
      const week = d.streak % 7 === 0, reward = this.dailyPay(d.streak);
      this.s.money += reward;
      this.s.stats.earned += reward;
      this.emit('daily', reward, d.streak, week);
      if (week) this.addPotion(this.randomPotion(), 'daily');
      return reward;
    }

    // Yalnız hərəkət istiqamətindəki xanalar yolu bağlayır: üstünə daş/obsidian düşsə də ilişmir
    blocked(nx, ny, ax, ay) {
      const w = this.world, R = this.st.radius - 0.6;
      if (nx < R + 1 || nx > W - R - 1) return true;
      for (let y = Math.floor(ny - R); y <= ny + R; y++) for (let x = Math.floor(nx - R); x <= nx + R; x++) {
        const ox = x + 0.5 - nx, oy = y + 0.5 - ny;
        if (ox * ox + oy * oy > R * R || ox * ax + oy * ay <= 0.4) continue;
        if (SOLID[w.get(x, y)]) return true;
      }
      return false;
    }

    move(mx, my) {
      const s = this.s, n = Math.max(1, Math.ceil(Math.max(Math.abs(mx), Math.abs(my)) / 0.4));
      for (let k = 0; k < n; k++) {
        if (mx) { if (!this.blocked(s.px + mx / n, s.py, Math.sign(mx), 0)) s.px += mx / n; else this.vx *= 0.6; }
        if (my) { if (!this.blocked(s.px, s.py + my / n, 0, Math.sign(my))) s.py += my / n; else this.vy *= 0.6; }
      }
    }

    updateBits() {
      const s = this.s, w = this.world, st = this.st, R = st.radius + 0.8;
      const cap = st.cargo + (s.effects.cargo > 0 ? 5 : 0);
      const magnet = st.magnet + (s.effects.magnet > 0 ? 18 : 0);
      let count = this.cargoCount, got = 0, gotOre = -1;
      const bits = this.bits;
      for (let k = bits.length - 1; k >= 0; k--) {
        const b = bits[k];
        b.age += DT;
        const dx = s.px - b.x, dy = s.py - b.y, d = Math.hypot(dx, dy);
        if (d < magnet && count < cap && b.age > 0.12) {
          b.rest = false;
          const pull = 34 + Math.hypot(this.vx, this.vy) + (1 - d / magnet) * 26;
          const q = Math.min(1, DT * 7);
          b.vx += (dx / (d || 1) * pull - b.vx) * q;
          b.vy += (dy / (d || 1) * pull - b.vy) * q;
          b.x += b.vx * DT; b.y += b.vy * DT;
          if (d < R) {
            const id = ORES[b.ore].id;
            s.cargo[id] = (s.cargo[id] || 0) + 1;
            if (!s.known[id]) { s.known[id] = 1; if (this.rareOre(id)) this.emit('rareore', id); }
            count++; got++; gotOre = b.ore;
            bits[k] = bits[bits.length - 1]; bits.pop();
          }
          continue;
        }
        if (d < R && count >= cap && this.fullWarn <= 0) { this.fullWarn = 5; this.emit('full'); }
        if (b.rest) {
          if (!SOLID[w.get(b.x | 0, (b.y + 0.6) | 0)]) b.rest = false;
          else if (b.age > 240) { bits[k] = bits[bits.length - 1]; bits.pop(); }
          continue;
        }
        b.vy = Math.min(55, b.vy + 80 * DT);
        const nx = b.x + b.vx * DT, ny = b.y + b.vy * DT;
        if (SOLID[w.get(Math.floor(nx), Math.floor(b.y))]) b.vx *= -0.3; else b.x = nx;
        if (SOLID[w.get(Math.floor(b.x), Math.floor(ny))]) {
          if (b.vy > 12) b.vy *= -0.3; else { b.vy = 0; b.rest = true; }
          b.vx *= 0.6;
        } else b.y = ny;
      }
      if (got) this.emit('pickup', got, gotOre);
      if (got) this.dailyProgress('mine', got);
    }

    reveal() {
      const s = this.s, w = this.world, R = this.st.light + (s.survey > 0 ? 14 : 0), seen = w.seen;
      const y0 = Math.max(0, Math.floor(s.py - R)), y1 = Math.min(w.H - 1, Math.ceil(s.py + R));
      const x0 = Math.max(0, Math.floor(s.px - R)), x1 = Math.min(W - 1, Math.ceil(s.px + R));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - s.px, y + 0.5 - s.py) / R;
        if (d >= 1) continue;
        const v = d < 0.5 ? 255 : 255 * (1 - (d - 0.5) * 2);
        const i = y * W + x;
        if (v > seen[i]) seen[i] = v;
      }
    }

    // --- ev ---
    dock() {
      const s = this.s;
      if (s.expedition.active) { this.emit('dock', 0); return; }
      const n = this.unloadBag();
      s.boost = false;
      this.emit('dock', n);
    }
    unloadBag() {
      const s = this.s;
      let n = 0;
      for (const id in s.cargo) { s.store[id] = (s.store[id] || 0) + s.cargo[id]; n += s.cargo[id]; }
      s.cargo = {};
      return n;
    }
    // Nadir filiz: özü parlayan və ya bu qatda az rast gəlinən
    rareOre(id) { const o = this.world.layer.ores.find(q => q[0] === id); return !!ORES[ITEMS[id].ore].glow || (!!o && o[1] <= 2.4); }

    // why: 'rescue' yükün yarısını, 'dead' hamısını itirir
    home(why) {
      const s = this.s;
      const protectedCargo = why === 'dead' && s.reserve;
      const lostRun = why === 'dead' && s.expedition.active;
      const keep = why === 'rescue' ? 0.5 : why === 'dead' && !protectedCargo ? 0 : 1;
      if (protectedCargo) s.reserve = false;
      if (why === 'dead') this.emit('boom', s.px, s.py);
      let lost = 0;
      for (const id in s.cargo) { const k = Math.floor(s.cargo[id] * keep); lost += s.cargo[id] - k; s.cargo[id] = k; }
      if (lostRun && !protectedCargo) s.cargo = {};
      this.bits.length = 0;
      s.fuel = this.st.fuel; s.hull = this.st.hull;
      this.surface(DQ.HOME_X);
      if (lostRun) this.resetExpedition();
      this.dock();
      if (lostRun) {
        this.emit('expeditionlost');
      }
      this.emit('home', why, lost);
    }

    resetExpedition() {
      const e = this.s.expedition;
      e.active = false; e.depth = 0; e.multiplier = 1; e.pending = []; e.powers = [];
      e.buff = { power: 0, cargo: 0, armor: 0 };
      this.s.noise = 0; this.s.monster = null;
      this.recalc();
    }

    startExpedition() {
      if (!this.docked || this.s.expedition.active) return false;
      const e = this.s.expedition;
      e.active = true; e.depth = 1; e.multiplier = 1; e.pending = []; e.powers = [];
      e.buff = { power: 0, cargo: 0, armor: 0 };
      this.s.noise = 0; this.s.monster = null;
      this.s.seed = (Math.random() * 0x7fffffff) | 0;
      this.world = DQ.World.generate(this.s.layer, this.s.seed, this.isOpen(this.s.layer));
      this.bits.length = 0;
      this.fresh(); this.park(DQ.HOME_X);
      this.reveal();
      this.emit('expeditionstart');
      this.rollExpeditionChoice();
      return true;
    }

    rollExpeditionChoice() {
      const e = this.s.expedition, powers = ['power', 'cargo', 'armor'], r = DQ.rng(this.s.seed ^ 0x6e31);
      for (let k = powers.length - 1; k > 0; k--) {
        const j = Math.floor(r() * (k + 1));
        [powers[k], powers[j]] = [powers[j], powers[k]];
      }
      e.pending = powers;
    }

    returnExpedition() {
      const s = this.s, e = s.expedition;
      if (!this.docked || !e.active) return false;
      let bonus = 0;
      for (const id in s.cargo) {
        const n = s.cargo[id];
        bonus += n * this.price(id).each * (e.multiplier - 1);
        s.store[id] = (s.store[id] || 0) + n;
      }
      s.cargo = {};
      s.money += Math.round(bonus);
      s.stats.earned += Math.round(bonus);
      this.resetExpedition();
      this.emit('expeditionreturn', Math.round(bonus));
      return true;
    }

    chooseExpeditionPower(id) {
      const e = this.s.expedition;
      if (!e.pending.includes(id)) return false;
      e.pending = e.pending.filter(k => k !== id);
      if (e.pending.length === 1) e.pending = []; // 3 gücdən 2-si seçilir, sonuncusu sınır
      e.powers.push(id);
      if (id === 'power') e.buff.power += 0.15;
      else if (id === 'cargo') e.buff.cargo += 10;
      else if (id === 'armor') e.buff.armor += 15;
      this.recalc();
      this.emit('expeditionpower', id);
      return true;
    }

    buildHouse() {
      const t = this.s.town, s = this.s, cost = 400 * (t.houses + 1);
      if (t.houses >= 5) return false;
      if (!this.docked || s.money < cost || (s.store.copper || 0) < 20 || (s.store.iron || 0) < 10) return false;
      s.money -= cost; this.take('copper', 20); this.take('iron', 10);
      t.houses++; t.skills.push(['power', 'cargo', 'armor', 'fuel', 'magnet'][t.houses - 1]);
      this.recalc(); this.emit('resident', t.houses, t.skills[t.skills.length - 1]);
      return true;
    }

    price(id) {
      // Birja: qiymət hər 45 saniyədən bir 0.85–1.25 arasında dəyişir
      const it = ITEMS[id];
      const slot = Math.floor(this.s.play / 45);
      const h = DQ.hash2(slot, it.ore * 2 + (it.ingot ? 1 : 0), 4242);
      return { mult: 0.85 + h * 0.4, each: it.value * (0.85 + h * 0.4) };
    }
    get marketLeft() { return 45 - (this.s.play % 45); }

    sell(id, quiet, n = this.s.store[id] || 0) {
      const s = this.s;
      if (!n || ITEMS[id].potion) return 0;
      const gain = Math.max(1, Math.round(n * this.price(id).each));
      this.take(id, n);
      s.money += gain; s.stats.earned += gain;
      this.dailyProgress('sell', gain);
      if (!quiet) { this.emit('sold', gain); this.maybePotion(); }
      return gain;
    }
    sellable() {
      let sum = 0;
      for (const id in this.s.store) if (!this.s.keep[id] && !ITEMS[id].potion) sum += this.spare(id) * this.price(id).each;
      return Math.round(sum);
    }
    // Seçilən yeşikləri satır. Kilidlənən filizə, iksirə və müştərinin istədiyi miqdara toxunmur
    sellMany(ids) {
      let sum = 0;
      for (const id of ids) if (!this.s.keep[id] && !ITEMS[id].potion) sum += this.sell(id, true, this.spare(id));
      if (sum) { this.emit('sold', sum); this.maybePotion(); }
      return sum;
    }
    sellAll() { return this.sellMany(Object.keys(this.s.store)); }
    drink(id) {
      const s = this.s, item = ITEMS[id];
      if (!item || !item.potion || !(s.store[id] > 0)) return false;
      if (item.potion === 'patience' && !s.order) return false;
      switch (item.potion) {
        case 'fuel': s.fuel = this.st.fuel; break;
        case 'hull': s.hull = Math.max(s.hull, this.st.hull * 0.5); break;
        case 'speed': s.effects.speed = 30; break;
        case 'cargo': s.effects.cargo = 60; break;
        case 'magnet': s.effects.magnet = 30; break;
        case 'cooling': s.effects.cooling = 45; break;
        case 'calm': s.effects.calm = 30; break;
        case 'patience': s.order.until += 60; break;
        case 'glow': s.effects.glow = 60; break;
        case 'reserve': s.reserve = true; break;
        default: return false;
      }
      this.take(id, 1);
      this.emit('potionused', item.potion);
      return true;
    }
    addPotion(key, source, chest) {
      const potion = DQ.POTIONS[key];
      if (!potion) return false;
      this.s.store[potion.id] = (this.s.store[potion.id] || 0) + 1;
      if (source === 'chest') this.emit('chest', 'potion', potion.id, chest, 'rare');
      else this.emit('potiondrop', key);
      return true;
    }
    randomPotion() {
      const keys = Object.keys(DQ.POTIONS);
      return keys[Math.floor(Math.random() * keys.length)];
    }
    maybePotion() {
      if (Math.random() >= 0.01) return false;
      return this.addPotion(this.randomPotion(), 'sale');
    }

    // --- sifariş ---
    ordered(id) { const q = this.s.order && this.s.order.items.find(i => i[0] === id); return q ? q[1] : 0; }
    spare(id) { return Math.max(0, (this.s.store[id] || 0) - this.ordered(id)); } // sifarişdən artıq qalan
    orderReady() { const o = this.s.order; return !!o && o.items.every(([id, n]) => (this.s.store[id] || 0) >= n); }
    endOrder(wait) { this.s.order = null; this.s.nextOrder = this.s.play + wait; }

    updateOrder() {
      const s = this.s, O = DQ.ORDER;
      if (s.order) {
        const left = s.order.until - s.play;
        if (left <= 30 && left > 0 && !s.order.warned) { s.order.warned = true; this.emit('orderwarning'); }
        if (s.play > s.order.until) { const who = s.order.who || 0; this.endOrder(O.wait); this.emit('orderlate', who); }
        return;
      }
      if (s.play < s.nextOrder || !Object.values(s.up).some(Boolean)) return; // birinci müştəri ilk təkmilləşdirmədən sonra gəlir
      const all = this.world.layer.ores.filter(o => s.known[o[0]]), most = Math.max(...all.map(o => o[1]));
      const list = all.length > 2 ? all.filter(o => o[0] !== 'coal') : all, items = [];
      let pay = 0;
      for (const share of O.share) {
        if (!list.length) break;
        const [id, weight] = list.splice(Math.floor(Math.random() * list.length), 1)[0];
        const n = Math.max(3, Math.round(this.st.cargo * share * (0.8 + Math.random() * 0.4) * weight / most)); // nadir filizdən az istəyir
        items.push([id, n]); pay += n * ITEMS[id].value * O.pay;
      }
      if (!items.length) return;
      s.guest = ((s.guest === undefined ? Math.floor(s.play) : s.guest) + 7) % DQ.GUESTS; // 18 tipin hamısı növbə ilə gəlir, təkrar olmur
      s.order = { items, pay: Math.round(pay), until: s.play + O.time, who: s.guest };
      this.emit('order', s.guest);
    }
    fillOrder() {
      const s = this.s, o = s.order;
      if (!this.orderReady()) return 0;
      for (const [id, n] of o.items) this.take(id, n);
      s.money += o.pay; s.stats.earned += o.pay;
      this.endOrder(DQ.ORDER.wait);
      this.emit('orderdone', o.pay);
      return o.pay;
    }

    // --- xəzinə ---
    updateChests() {
      const s = this.s, w = this.world;
      for (const c of w.chests) {
        if (c.got) continue;
        if (Math.hypot(c.x + 0.5 - s.px, c.y - 3 - s.py) < this.st.radius + 4) { c.got = true; this.loot(c); continue; }
        let held = false; // altı qazılanda düşür
        for (let x = c.x - 3; x <= c.x + 3; x++) if (SOLID[w.get(x, Math.floor(c.y))]) held = true;
        c.y = held ? Math.floor(c.y) : c.y + 22 * DT;
      }
    }
    loot(c) {
      const s = this.s, left = Object.keys(DQ.SKINS).filter(k => !s.skins.includes(k)), roll = Math.random();
      if (roll < 0.04) { this.addPotion(this.randomPotion(), 'chest', c); this.dailyProgress('chest', 1); return; }
      const q = (roll - 0.04) / 0.96;
      if (q < 0.24 && left.length) {
        s.skin = left[Math.floor(Math.random() * left.length)]; s.skins.push(s.skin);
        this.emit('chest', 'skin', s.skin, c, 'rare');
      } else if (q < 0.4 && !s.boost) { s.boost = true; this.emit('chest', 'boost', DQ.BOOST, c, 'uncommon'); }
      else if (q < 0.58) { s.survey = 45; this.emit('chest', 'survey', 45, c, 'common'); }
      else if (q < 0.73) { s.shield = 45; this.emit('chest', 'shield', 45, c, 'common'); }
      else if (q < 0.88) { s.surge = 45; this.emit('chest', 'surge', 45, c, 'common'); }
      else { // təxminən yarım çanta filizin pulu
        const ores = this.world.layer.ores, w = ores.reduce((a, o) => a + o[1], 0);
        const gain = Math.round(this.st.cargo * 0.4 * (0.8 + Math.random() * 0.4) * ores.reduce((a, o) => a + o[1] * ITEMS[o[0]].value, 0) / w);
        s.money += gain; s.stats.earned += gain;
        this.emit('chest', 'money', gain, c, 'common');
      }
      this.dailyProgress('chest', 1);
    }

    promo(text) {
      const p = DQ.findPromo(text);
      if (!p) return false;
      this.s.money += p.money;
      this.emit('promo', p.money, p.text);
      return true;
    }

    canBuy(id) {
      const lv = this.s.up[id], u = DQ.UPGRADES[id];
      return (!u.max || lv < u.max) && this.s.money >= DQ.upgradeCost(id, lv);
    }
    buy(id) {
      if (!this.canBuy(id)) return false;
      const s = this.s, before = this.st;
      s.money -= DQ.upgradeCost(id, s.up[id]);
      s.up[id]++;
      this.recalc();
      if (this.docked) this.park(); // böyüyən qazıcı lyukun altına sığsın
      s.fuel += this.st.fuel - before.fuel;
      s.hull += this.st.hull - before.hull;
      this.emit('bought', id);
      return true;
    }

    // --- soba: 4 filiz + 1 kömür = 1 külçə. Atılan filiz anbardan çıxır, satılmır ---
    // Sifariş burada mane olmur: filizi sobaya, yoxsa müştəriyə verməyi oyunçu özü seçir
    batches(id) { const st = this.s.store; return Math.min(Math.floor((st[id] || 0) / DQ.ORES_PER_INGOT), st.coal || 0); }
    load(id, n = Infinity) {
      if (!this.st.smelt || !ORES[ITEMS[id].ore].smelt) return 0;
      n = Math.min(n, this.batches(id));
      if (n <= 0) return 0;
      this.take(id, n * DQ.ORES_PER_INGOT); this.take('coal', n);
      this.s.fire[id] = (this.s.fire[id] || 0) + n;
      return n;
    }
    loadAll() { // kömür çatmasa, əvvəl bahalı filizə gedir
      const got = {};
      for (let i = ORES.length - 1; i >= 0; i--) { const n = this.load(ORES[i].id); if (n) got[ORES[i].id] = n; }
      return got;
    }
    unload(id) {
      const s = this.s, n = s.fire[id] || 0;
      if (!n) return 0;
      delete s.fire[id];
      s.store[id] = (s.store[id] || 0) + n * DQ.ORES_PER_INGOT;
      s.store.coal = (s.store.coal || 0) + n;
      return n;
    }
    smeltTarget() { // bahalı filiz birinci əriyir
      for (let i = ORES.length - 1; i >= 0; i--) if (this.s.fire[ORES[i].id]) return ORES[i].id;
      return null;
    }
    get smeltLeft() { // neçə saniyəyə hamısı hazır olar
      let n = 0;
      for (const k in this.s.fire) n += this.s.fire[k];
      return n ? (n - this.smeltT) / this.st.smelt : 0;
    }
    // Böyük dt də işləyir (oflayn vaxt üçün)
    furnace(dt) {
      const s = this.s, rate = this.st.smelt;
      let id = rate ? this.smeltTarget() : null, made = 0, last = null;
      if (!id) { this.smeltT = 0; return 0; }
      this.smeltT += dt * rate;
      while (id && this.smeltT >= 1) {
        this.smeltT -= 1;
        if (!--s.fire[id]) delete s.fire[id];
        s.store[id + '_i'] = (s.store[id + '_i'] || 0) + 1;
        made++; last = id;
        id = this.smeltTarget();
      }
      if (!id) this.smeltT = 0;
      if (made) this.emit('smelted', made, last);
      return made;
    }
    take(id, n) {
      const st = this.s.store;
      st[id] -= n;
      if (st[id] <= 0) delete st[id];
    }

    quotaList() {
      return DQ.getLayer(this.s.maxLayer).quota.map(([id, need]) => ({
        id, need, done: this.s.quotaDone ? need : Math.min(need, this.s.quota[id] || 0), have: this.s.store[id] || 0,
      }));
    }
    deliver() {
      const s = this.s;
      if (s.quotaDone) return 0;
      let moved = 0;
      for (const q of this.quotaList()) {
        const n = Math.min(q.have, q.need - q.done);
        if (n <= 0) continue;
        s.quota[q.id] = q.done + n;
        this.take(q.id, n);
        moved += n;
      }
      if (this.quotaList().every(q => q.done >= q.need)) {
        s.quotaDone = true;
        if (s.layer === s.maxLayer) this.world.unseal();
        this.emit('quota');
      } else if (moved) this.emit('delivered', moved);
      return moved;
    }

    goLayer(i) {
      const s = this.s, previous = s.layer, e = s.expedition;
      if (i > s.maxLayer) {
        if (!s.quotaDone) return false;
        s.maxLayer = i; s.quota = {}; s.quotaDone = false;
        const deep = i - DQ.LAYERS.length; // ilk uçurumda, sonra hər üçüncü yeni uçurumda prestij
        if (deep >= 0 && !s.won) { s.won = true; this.emit('won'); }
        if (deep >= 0 && deep % 3 === 0) this.prestige();
      }
      s.song = DQ.nextSong(i, s.song || DQ.nextSong(s.layer), i === s.layer);
      s.layer = i;
      s.seed = (Math.random() * 0x7fffffff) | 0;
      this.world = DQ.World.generate(i, s.seed, this.isOpen(i));
      this.fresh();
      if (e.active && i > previous) {
        e.depth++;
        e.multiplier = Math.max(e.multiplier, e.depth);
        this.rollExpeditionChoice();
      }
      // yeni qatda tapılmayan filiz istəyən müştəri gözləmir
      if (s.order && !s.order.items.every(([id, n]) => (s.store[id] || 0) >= n || this.world.layer.ores.some(o => o[0] === id))) this.endOrder(20);
      this.home('travel');
      this.reveal();
      this.emit('layer', i);
      return true;
    }

    prestige() {
      const s = this.s;
      s.prestige = (s.prestige || 0) + 1;
      s.lv = 0; s.xp = 0;
      for (const id in s.up) s.up[id] = 0;
      this.recalc();
      this.emit('prestige', s.prestige);
    }
  }

  DQ.DT = DT;
  DQ.newState = newState;
  DQ.Game = Game;
})(globalThis.DQ = globalThis.DQ || {});
