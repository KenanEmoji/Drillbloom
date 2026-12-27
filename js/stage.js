// Ekran səhnələri: kristal seçimi, dərinlik şkalası, nadir tapıntı, çertyoj, kino zolağı, əsəbi müştəri, termometr, gündəlik çiçək.
(function (DQ) {
  'use strict';
  const { t, Art, hash2 } = DQ, { clamp, k01, lerp, out, io, back } = DQ.ease, TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const HOT = ['#cdb596', '#ffe29a', '#ffb03a', '#ff7a3a', '#ff4a4a']; // ×1 .. ×5
  const HOVER = matchMedia('(hover: hover)').matches;
  const GEMS = { power: '#6fc9e0', cargo: '#dcae78', armor: '#ff8a7a' };
  let g, room = 400; // hazırkı kətan və yazıya qalan en

  // --- çəkiliş: vahid = ekran nöqtəsi ---
  const H = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const HB = (x, y, w, h, c, q = 4) => { H(x + q, y, w - 2 * q, h, c); H(x, y + q, w, h - 2 * q, c); };
  const panel = (x, y, w, h, c = '#1a2a31', e = '#3a5660') => { HB(x - 2, y - 2, w + 4, h + 4, '#0b1216', 6); HB(x, y, w, h, e, 6); HB(x + 2, y + 2, w - 4, h - 4, c, 5); };
  function say(font, s, x, y, z, c, al, ln, max) {
    g.font = font(z); g.textAlign = al; g.textBaseline = 'middle';
    const w = g.measureText(s).width;
    if (w > max) { z *= max / w; g.font = font(z); } // uzun dillərdə yazı kiçilir, kəsilmir
    if (ln) { g.lineJoin = 'round'; g.lineWidth = z * 0.24; g.strokeStyle = 'rgba(20,12,10,.9)'; g.strokeText(s, x, y); }
    g.fillStyle = c; g.fillText(s, x, y);
  }
  const T = (s, x, y, z, c = '#f4e3c1', al = 'center', ln = 1, w = 700, max = room - 24) => say(q => `${w} ${q}px ${DQ.FONT}`, s, x, y, z, c, al, ln, max);
  const N = (s, x, y, z, c, al = 'center', ln = 1) => say(q => `${q}px "DQ Num","Segoe UI",sans-serif`, s, x, y, z, c, al, ln, 200);
  const pic = (img, x, y, z, o = {}) => {
    g.save(); g.imageSmoothingEnabled = false; g.translate(x, y); if (o.r) g.rotate(o.r); g.scale(z, z); if (o.a !== undefined) g.globalAlpha = clamp(o.a);
    g.drawImage(img, -img.width * (o.ax === undefined ? 0.5 : o.ax), -img.height * (o.ay === undefined ? 0.5 : o.ay)); g.restore();
  };
  const rays = (x, y, n, r, c, turn, k) => {
    if (k <= 0) return;
    g.save(); g.translate(x, y); g.rotate(DQ.calm() ? 0.2 : turn); g.globalCompositeOperation = 'lighter';
    const q = g.createRadialGradient(0, 0, 4, 0, 0, r); q.addColorStop(0, `rgba(${c},${0.55 * k})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q;
    for (let i = 0; i < n; i++) { g.rotate(TAU / n); g.beginPath(); g.moveTo(0, 0); g.lineTo(r, -r * 0.13); g.lineTo(r, r * 0.13); g.fill(); }
    g.restore();
  };
  // Qazıcının özü istənilən ölçüdə
  const head = (x, y, px, o, z = 2) => {
    const s = DQ.Drill.sprite(Object.assign({ tier: 0, skin: '', R: 1, face: Math.PI / 2, spin: 0, open: 1, heat: 0, grow: 1, thrust: false, dead: false, time: 0, up: {} }, o), px / z);
    g.imageSmoothingEnabled = false; g.drawImage(s, Math.round(x - s.width * z / 2), Math.round(y - s.height * z / 2), s.width * z, s.height * z);
  };
  // Panelin içindəki kiçik kətan
  function paint(c, w, h, draw) {
    const d = Math.min(window.devicePixelRatio || 1, 3), W = Math.round(w * d), H0 = Math.round(h * d);
    if (c.width !== W || c.height !== H0) { c.width = W; c.height = H0; c.style.width = w + 'px'; c.style.height = h + 'px'; }
    g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    const was = room; room = w; draw(); room = was;
  }

  // Yeddi ləçəkli çiçək. n: açılan ləçək, grow: sonuncunun açılması 0..1
  function flower(x, y, z, n, grow, label) {
    for (let i = 0; i < 7; i++) {
      const on = i < n - 1 ? 1 : i === n - 1 ? back(grow) : 0;
      g.save(); g.translate(x, y); g.rotate(i / 7 * TAU - Math.PI / 2);
      pic(Art.petal(on > 0), 20 * z, 0, z * (on > 0 ? 0.4 + 0.6 * on : 1)); g.restore();
    }
    pic(Art.core(), x, y, z); N(label, x, y + z * 0.5, 10 * z, '#5a3516', 'center', 0);
  }
  // Çiçəkdə neçə ləçək açıqdır: həftə dolanda sabah boş çiçəklə başlayır
  DQ.petals = d => d.complete ? (d.streak - 1) % 7 + 1 : d.streak % 7;
  DQ.flower = (c, d, w = 132) => paint(c, w, w, () => flower(w / 2, w / 2 + 3, w / 66, DQ.petals(d), 1, String(d.streak)));

  const SHOW = { find: 2.8, blue: 4.8, bloom: 3.6 }; // səhnələrin uzunluğu, saniyə

  class Stage {
    constructor(app) {
      this.app = app; this.time = 0;
      this.list = []; this.now = null; // növbədəki və hazırkı səhnə
      this.wake = 0; this.pulse = 0; this.foe = null; this.cheer = 0;
      this.kr = null; this.story = null; this.mood = -1; this.layer = app.game.s.layer;
      const skip = () => { if (this.now && this.now.t > 0.7) this.now.t = Math.max(this.now.t, SHOW.blue - 0.35); };
      $('stage').addEventListener('pointerdown', skip);
      $('cine').addEventListener('pointerdown', () => { if (this.story) this.story.t = Math.max(this.story.t, this.story.len); });
      window.addEventListener('keydown', e => {
        if (!this.blocking || !['Enter', 'Space', 'Escape'].includes(e.code)) return;
        e.preventDefault(); e.stopImmediatePropagation(); skip();
      }, true);
    }
    // Çertyoj açılanda oyun dayanır: qazıcı bu vaxt lavaya düşməsin
    get blocking() { return !!this.now && this.now.kind === 'blue'; }

    push(kind, data) { if (this.list.length < 4) this.list.push(Object.assign({ kind, t: 0 }, data)); }
    reset() { this.list = []; this.now = null; this.kr = null; this.story = null; this.wake = this.cheer = 0; this.layer = this.app.game.s.layer; }

    tell(layer) { // qatın hekayəsi
      this.layer = layer;
      const text = t('story_' + DQ.getLayer(layer).key), box = $('cine');
      this.story = { text, t: 0, len: 2.8 + text.length / 20 };
      box.querySelector('b').textContent = t('layerN', layer + 1) + ' · ' + DQ.layerName(layer);
      box.querySelector('p').textContent = ''; box.setAttribute('aria-label', text);
      box.hidden = false;
    }

    event(e) {
      const s = this.app.game.s;
      if (e.type === 'unlock') this.push('blue', { lv: e.a });
      else if (e.type === 'rareore') this.push('find', { img: Art.gem(e.a), name: DQ.itemName(e.a), col: Art.rgb(DQ.ORES[DQ.ITEMS[e.a].ore].hi) });
      else if (e.type === 'chest' && e.d === 'rare') this.push('find', e.a === 'potion' ? { img: Art.potion(DQ.ITEMS[e.b].potion), name: DQ.itemName(e.b), col: '#ffe29a' } : { skin: e.b, name: t('c_skin'), col: DQ.SKINS[e.b].hullL });
      else if (e.type === 'daily') this.push('bloom', { pay: e.a, n: DQ.petals(s.daily), streak: e.b, week: e.c });
      else if (e.type === 'monsterwake') { this.foe = { kind: e.a }; this.wake = 1.9; this.cheer = 0; }
      else if (e.type === 'bossdown') { this.foe = { kind: e.a, pay: e.b }; this.cheer = 2.8; this.wake = 0; }
      else if (e.type === 'multiplier') this.pulse = 1;
      else if (e.type === 'layer') { if (e.a !== this.layer) this.tell(e.a); }
      else if (e.type === 'expeditionpower' && this.kr) {
        const k = this.kr.find(q => q.id === e.a);
        if (k) { k.go = 'in'; k.t = 0; }
        if (!s.expedition.pending.length) for (const q of this.kr) if (!q.go) { q.go = 'out'; q.t = 0; }
      }
    }

    frame(dt) {
      this.time += dt;
      const g0 = this.app.game, s = g0.s, down = !g0.docked, on = s.expedition.active && down;
      this.choice(dt);
      this.cinema(dt);

      // dərinlik şkalası və yükün hesabı
      $('deep').hidden = $('haul').hidden = !on;
      if (on) {
        this.pulse = Math.max(0, this.pulse - dt * 2);
        paint($('deep'), 64, 240, () => this.scale(g0));
        const v = g0.cargoValue, m = s.expedition.multiplier, text = `${DQ.money(v)} × ${m} = ${DQ.money(v * m)}`;
        if (this.sum !== text) { this.sum = text; $('haul').querySelector('b').textContent = text; $('haul').style.color = HOT[Math.min(4, m - 1)]; }
      }
      const heat = down ? g0.lavaNear : 0;
      $('heat').classList.toggle('on', heat > 0.05);
      if (heat > 0.05) paint($('heat'), 44, 178, () => this.thermo(heat));
      this.customer(s);
      this.show(dt);
    }

    scale(game) {
      const e = game.s.expedition, v = Math.min(4, game.depth / (game.world.layer.meters / 5)), z = 1 + this.pulse * 0.25;
      panel(20, 2, 42, 236);
      for (let i = 0; i < 5; i++) {
        const y = 24 + i * 48, n = e.depth + i, lit = e.multiplier >= n, c = HOT[Math.min(4, n - 1)];
        if (i < 4) H(38, y + 14, 6, 21, e.multiplier > n ? HOT[Math.min(4, n)] : '#31454e');
        N('×' + n, 41, y, e.multiplier === n ? 20 * z : 20, lit ? c : '#6f848a');
      }
      head(11, 24 + v * 48, 9, { tier: DQ.drillTier(game.s.lv), skin: game.s.skin, spin: this.time * 3, up: game.s.up }, 1);
    }

    thermo(k) {
      const h = 0.12 + 0.88 * k, hot = h > 0.7;
      T(Math.round(40 + 780 * h) + '°', 22, 11, 15, hot ? '#ff6a4a' : '#ffe29a', 'center', 1, 800);
      panel(4, 24, 36, 152); HB(14, 32, 16, 116, '#0b1216');
      H(18, 146 - 110 * h, 8, 110 * h, hot ? '#ff4a2a' : h > 0.4 ? '#ff9a3a' : '#f7d27a');
      pic(Art.bulb(hot), 22, 156, 2);
    }

    // Yerin altında olanda son 30 saniyədə müştəri küncdən baxır və əsəbiləşir
    customer(s) {
      const left = s.order && !this.app.game.docked ? s.order.until - s.play : 99, m = left > 30 || left <= 0 ? -1 : left > 18 ? 0 : left > 8 ? 1 : 2, box = $('angry');
      if (m !== this.mood) { this.mood = m; box.hidden = m < 0; if (m >= 0) { box.dataset.mood = m; box.querySelector('p').textContent = t('mood' + m); } }
      if (m < 0) return;
      const j = m === 2 && !DQ.calm() ? Math.sin(this.time * 44) * 1.4 : 0;
      paint(box.querySelector('canvas'), 72, 74, () => {
        panel(3, 3, 66, 68, m === 2 ? '#4a1c18' : '#243740', ['#3a5660', '#c98a2a', '#ff5a3a'][m]);
        g.save(); g.beginPath(); g.rect(5, 5, 62, 64); g.clip(); pic(Art.guestFace(s.order.who || 0, m), 36 + j, 70, 1.6, { ay: 1 }); g.restore();
        if (m === 2) for (const x of [12, 58]) for (let i = 0; i < 3; i++) H(x + Math.sin(this.time * 8 + i) * 2, 26 - ((this.time * 30 + i * 8) % 20), 4, 4, 'rgba(240,230,230,.7)');
      });
    }

    // --- üç kristal qazıcının ətrafında fırlanır ---
    choice(dt) {
      const app = this.app, game = app.game, e = game.s.expedition, box = $('choice'), open = e.pending.length > 0 && !game.docked && !app.menu.page;
      if (open && !this.kr) {
        this.kr = e.pending.map((id, i) => ({ id, i, t: 0, go: '', a: i / e.pending.length * TAU - Math.PI / 2 }));
        box.querySelector('div').innerHTML = this.kr.map(k => `<button data-act="chooseExpeditionPower" data-id="${k.id}">${Art.img('crystal' + k.id, Art.crystal(GEMS[k.id]), 'gem')}${Art.img('ico' + k.id, Art.icon(k.id), 'sign')}<b>${t('expPower_' + k.id)}</b><small>${t('expPower_' + k.id + '_desc')}</small></button>`).join('');
        [...box.querySelectorAll('button')].forEach((b, i) => { this.kr[i].el = b; });
        box.hidden = false;
        if (app.menu.keys) this.kr[0].el.focus();
      }
      if (this.kr && !open && !this.kr.some(k => k.go)) this.kr = null; // menyu açılıb və ya evə qayıdılıb
      if (!this.kr) { box.hidden = true; return; }
      const view = app.view, [X, Y] = view.toScreen(game.s.px, game.s.py).map(v => v / view.dpr), rx = Math.min(innerWidth * 0.33, innerHeight * 0.3, 170), ry = rx * 0.86;
      const held = box.querySelector(HOVER ? 'button:hover, button:focus-visible' : 'button:focus-visible'); // seçən zaman kristallar qaçmasın
      box.classList.toggle('ready', open);
      if (open) box.querySelector('h2').textContent = t('expeditionChoice', e.pending.length - 1);
      for (const k of this.kr) {
        if (!held && !DQ.calm() && !k.go) k.a += dt * 0.35;
        k.t += dt;
        const p = k.go === 'in' ? io(k01(k.t, 0, 0.55)) : 0, x = X + Math.cos(k.a) * rx * (1 - p), y = Y + Math.sin(k.a) * ry * (1 - p);
        k.el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(1 - p * 0.8).toFixed(3)})`;
        if (k.go) k.el.disabled = true;
        if (k.go === 'in' && k.t >= 0.55) {
          view.burst(game.s.px, game.s.py, 26, GEMS[k.id], 40, 1.1, 0.8, 0); view.flash = 1;
          view.text(game.s.px, game.s.py - 9, t('expPower_' + k.id + '_desc').replace(/\.$/, ''), '#ffe29a', true);
          k.done = true;
        } else if (k.go === 'out' && k.t >= 0.5) { // seçilməyən sınır
          view.burst(game.s.px + (x - X) * view.dpr / view.cell, game.s.py + (y - Y) * view.dpr / view.cell, 18, GEMS[k.id], 34, 1.2, 0.8, 50);
          k.done = true;
        }
        if (!k.done) continue;
        const next = document.activeElement === k.el && this.kr.find(q => !q.go);
        k.el.remove();
        if (next) next.el.focus();
      }
      this.kr = this.kr.filter(k => !k.done);
      if (!this.kr.length) { this.kr = null; box.hidden = true; }
    }

    cinema(dt) {
      const q = this.story, box = $('cine');
      if (!q || this.app.menu.page) return;
      q.t += dt;
      const k = Math.min(io(k01(q.t, 0, 0.5)), 1 - io(k01(q.t, q.len, q.len + 0.45)));
      box.style.setProperty('--k', DQ.calm() ? (q.t < q.len ? 1 : 0) : k.toFixed(3));
      const n = DQ.calm() ? q.text.length : Math.floor((q.t - 0.6) * 24), s = q.text.slice(0, Math.max(0, n)) + (n < q.text.length && q.t * 3 % 1 < 0.5 ? '▌' : ''), p = box.querySelector('p');
      if (p.textContent !== s) p.textContent = s;
      if (q.t > q.len + 0.45) { this.story = null; box.hidden = true; }
    }

    // --- bütöv ekran: nadir tapıntı, çertyoj, çiçək, oyanma ---
    show(dt) {
      const c = $('stage');
      // döyüşdə ekran örtülmür: səhnə bossdan sonraya qalır
      if (!this.now && this.list.length && !this.story && !this.kr && !this.app.game.s.monster) { this.now = this.list.shift(); if (this.now.kind === 'blue') this.app.drag = null; }
      const q = this.now;
      if (!q && this.wake <= 0 && this.cheer <= 0) { c.hidden = true; return; }
      c.hidden = false; c.classList.toggle('block', this.blocking);
      const d = Math.min(window.devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, u = Math.min(w / 400, h / 300, 2);
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
      const ox = (w - 400 * u) / 2, oy = (h - 300 * u) / 2;
      g.setTransform(d * u, 0, 0, d * u, ox * d, oy * d);
      this.box = [-ox / u, -oy / u, w / u, h / u]; room = Math.min(560, w / u);
      if (q) {
        q.t += dt;
        const end = SHOW[q.kind]; g.globalAlpha = 1;
        this[q.kind](q, DQ.calm() ? Math.max(q.t, end * 0.8) : q.t);
        c.style.opacity = clamp((end - q.t) / 0.35).toFixed(2);
        if (q.t >= end) this.now = null;
      } else c.style.opacity = 1;
      if (this.wake > 0) {
        this.wake -= dt;
        const t0 = 1.9 - this.wake, k = back(k01(t0, 0, 0.35)), [x, y, W, H0] = this.box, r = Math.hypot(W, H0) / 2, v = g.createRadialGradient(200, 150, r * 0.4, 200, 150, r);
        v.addColorStop(0, 'rgba(255,40,20,0)'); v.addColorStop(1, `rgba(255,40,20,${(0.55 * clamp(this.wake)).toFixed(3)})`); H(x, y, W, H0, v);
        g.globalAlpha = clamp(this.wake * 3); const up = Math.max(-80, y + 8);
        pic(DQ.bossFace(this.foe.kind), 200, up + 50, 1.2 + 0.8 * k);
        T(t('boss_' + this.foe.kind), 200, up + 92, 22, '#ffe1c4', 'center', 1, 800); T(t('wokeUp'), 200, up + 119, 24 + (DQ.calm() ? 0 : 12 * (1 - out(k01(t0, 0, 0.3)))), '#ff6a4a', 'center', 1, 900); g.globalAlpha = 1;
      }
      if (this.cheer > 0) { // boss məğlub oldu; oyun davam edir, ona görə ekran qaralmır
        this.cheer -= dt;
        const t0 = 2.8 - this.cheer, k = back(k01(t0, 0, 0.45)), y = Math.max(-80, this.box[1] + 8);
        g.globalAlpha = clamp(this.cheer * 2.5); rays(200, y + 62, 14, 150, '255,214,110', t0 * 0.6, k01(t0, 0, 0.4)); pic(DQ.bossFace(this.foe.kind), 200, y + 56, 1.2 + 1.2 * k);
        T(t('boss_' + this.foe.kind), 200, y + 102, 19, '#ffe1c4', 'center', 1, 800); T(t('bossDown'), 200, y + 131, 30, '#ffd25a', 'center', 1, 900); N('+' + DQ.money(this.foe.pay), 200, y + 162, 18, '#a6e07a'); g.globalAlpha = 1;
      }
    }
    dim(k) { const [x, y, w, h] = this.box; H(x, y, w, h, `rgba(18,11,9,${k})`); }

    find(q, s) {
      const k = back(k01(s, 0, 0.5)), y = lerp(142, 112, k01(s, 0, 0.6));
      this.dim(0.34 * k01(s, 0, 0.3)); // oyun davam edir, ona görə çox qaralmır
      rays(200, 120, 14, 190, '255,214,110', s * 0.5, k01(s, 0, 0.4));
      if (q.skin) head(200, y, 34 * k, { tier: DQ.drillTier(this.app.game.s.lv), skin: q.skin, spin: s * 2, up: this.app.game.s.up });
      else pic(q.img, 200, y, 1.6 + k * 1.4);
      if (s > 0.55) { T(t('rare'), 200, 38, 32, '#ffe29a', 'center', 1, 900); T(q.name, 200, 188, 21, q.col); }
    }

    blue(q, s) {
      const [x0, y0, w, h] = this.box, tier = DQ.drillTier(q.lv), L = DQ.Drill.LOOKS, n = DQ.Drill.bladeCount(tier), cool = Math.round((1 - L[tier].heat / L[tier - 1].heat) * 100);
      g.globalAlpha = k01(s, 0, 0.35); H(x0, y0, w, h, '#173a6a');
      for (let x = Math.ceil(x0 / 20) * 20; x < x0 + w; x += 20) H(x, y0, 1, h, x % 100 ? 'rgba(160,200,255,.13)' : 'rgba(160,200,255,.32)');
      for (let y = Math.ceil(y0 / 20) * 20; y < y0 + h; y += 20) H(x0, y, w, 1, y % 100 ? 'rgba(160,200,255,.13)' : 'rgba(160,200,255,.32)');
      g.globalAlpha = 1;
      const k = k01(s, 0.4, 1.6), f = io(k01(s, 1.8, 2.6)), line = '#cfe4ff', blades = Math.min(12, n);
      g.strokeStyle = line; g.lineWidth = 2;
      for (const [r, a] of [[30, 1], [44, 1], [78, 0.7]]) { g.globalAlpha = a; g.beginPath(); g.arc(200, 158, r, -1.57, -1.57 + TAU * k); g.stroke(); }
      g.globalAlpha = 1;
      for (let i = 0; i < blades * k; i++) { g.save(); g.translate(200, 158); g.rotate(i / blades * TAU); g.beginPath(); g.moveTo(26, -8); g.quadraticCurveTo(54, -20, 76, 6); g.quadraticCurveTo(54, 14, 26, 8); g.stroke(); g.restore(); }
      if (f) { // xətlərin üstündən real rəng keçir
        const y = lerp(66, 256, f);
        g.save(); g.beginPath(); g.rect(100, 60, 200, y - 60); g.clip(); H(110, 66, 180, 190, '#173a6a');
        head(200, 158, 56, { tier, skin: this.app.game.s.skin, face: Math.PI / 2, spin: 0.2 + Math.max(0, s - 2.7) * 3, up: this.app.game.s.up }, 2);
        g.restore();
        if (f < 1) H(100, y - 2, 200, 4, '#ffffff');
      }
      if (k > 0.5) {
        H(284, 96, 30, 1, line); T(t('bpPetals', n), 318, 96, 15, line, 'left', 0, 700, 78);
        if (cool > 0) { H(86, 158, 30, 1, line); T(`−${cool}%`, 82, 150, 16, line, 'right', 0); T(t('bpHeat'), 82, 169, 13, '#a8c8f0', 'right', 0, 500, 78); }
      }
      if (s > 2.2) { T(t('levelN', q.lv), 200, 34, 30, '#ffffff', 'center', 0, 900); T(t('bpNew'), 200, 276, 17, line, 'center', 0); T(t('tier' + tier), 200, 302, 23, '#ffffff', 'center', 0, 800); }
    }

    bloom(q, s) {
      const k = k01(s, 0.7, 1.3), y = lerp(-30, 0, out(k01(s, 0, 0.4)));
      g.save(); g.translate(0, y); g.globalAlpha = k01(s, 0, 0.3);
      panel(70, 62, 260, 150);
      flower(142, 140, 1.75, q.n, k, String(q.streak)); rays(142, 140, 10, 84, '255,190,110', s, k > 0 ? 1 - k01(s, 1.3, 2) : 0);
      T(t('daily'), 262, 88, 17, '#f4e3c1', 'center', 0, 700, 120);
      T(t('daily_streak', q.streak), 262, 116, 17, '#ffe29a', 'center', 0, 700, 120);
      N('+' + DQ.money(q.pay), 262, 146, 20 + 6 * k, '#b4df86', 'center', 0);
      pic(Art.icon('chest'), 262, 176, 2);
      T(q.n === 7 ? t('dailyWeek') : t('dailyLeft', 7 - q.n), 200, 201, 13, '#a7bbb6', 'center', 0, 600, 240);
      g.restore();
    }
  }
  DQ.Stage = Stage;
})(globalThis.DQ = globalThis.DQ || {});
