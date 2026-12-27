// Əsas menyu: canlı fon (göy, dağlar, meşə, yerin altında qazan qazıcı) və səhifələr.
(function (DQ) {
  'use strict';
  const { SURF, ORES, hash2, wave, t, icon, headIcon } = DQ;
  const $ = id => document.getElementById(id);
  const SPEED = 5; // fon saniyədə neçə xana sürüşür

  // Şam ağacı: dy = təpədən aşağı məsafə. Qaytarır: 0 boş, 1 kölgə, 2 orta, 3 işıqlı, 4 gövdə
  function pine(dx, dy, h) {
    if (dy < 0) return 0;
    if (dy > h - 4 && Math.abs(dx) < 1.5) return 4;
    if (dy > h - 3) return 0;
    const w = dy * 0.2 + (dy % 6) * 0.42 + 0.4;
    if (Math.abs(dx) > w) return 0;
    return dx < -w * 0.35 ? 3 : dx > w * 0.3 || dy % 6 < 1 ? 1 : 2;
  }
  function forest(X, up, gap, low, high, seed) { // up = yerdən hündürlük
    const k = Math.floor(X / gap);
    for (let i = k + 1; i >= k - 1; i--) {
      const h = low + hash2(i, 3, seed) * (high - low), c = (i + 0.2 + hash2(i, 4, seed) * 0.6) * gap;
      const v = pine(Math.round(X - c), Math.round(h - up), Math.round(h));
      if (v) return v;
    }
    return 0;
  }

  class Scene {
    constructor(view) { this.view = view; this.scroll = 400; }

    draw(dt, day, game) {
      const v = this.view, { cols, rows, buf, ctx, canvas, cell } = v, time = v.time += dt, calm = DQ.calm();
      this.scroll += calm ? 0 : dt * SPEED;
      const sky = v.sky = DQ.skyAt(day), { hill, low, amb } = sky, tall = rows > cols;
      const G = rows - Math.round(Math.max(17, Math.min(46, rows * 0.23))); // yer səthinin sətri
      const big = Math.max(1, Math.min(1.5, G / 70)), shift = SURF - G + (tall ? 30 : -3);
      v.cam.x = 100; v.cam.set = false; v.sx = v.sy = 0;

      const S = this.scroll, far = S * 0.12, mid = S * 0.28, back = S * 0.5, front = S * 0.75;
      const L = DQ.getLayer(0), dc = Math.round(cols * (tall ? 0.62 : 0.74)), depth = rows - G, D = depth * 0.52;
      const path = X => D + Math.sin(X * 0.05) * depth * 0.13 + Math.sin(X * 0.021 + 1) * depth * 0.1;
      const drillX = S + dc, drillK = path(drillX);
      const h1 = new Float32Array(cols), h2 = new Float32Array(cols), fall = new Uint8Array(cols);
      for (let i = 0; i < cols; i++) {
        const X = i + far, m = Math.max(0, Math.min(1, (wave(X / 26, 51) - 0.4) / 0.13));
        h1[i] = (15 + 24 * m + wave(X / 4, 52) * 4 + wave(X / 13, 53) * 7) * big; // yastı təpəli qayalar
        fall[i] = m > 0.95 && Math.floor(X) % 47 < 2 ? 1 : 0;
        h2[i] = (9 + wave((i + mid) / 21, 54) * 21 + wave((i + mid) / 6, 55) * 2) * big;
      }
      const PINE = [0, [24, 58, 48], [36, 84, 58], [58, 116, 68], [58, 40, 34]];
      const shade = c => [0, 1, 2].map(n => c[n] * amb[n]);
      const frontC = PINE.map(c => c && shade(c)), backC = PINE.map(c => c && shade(c).map((q, n) => q * 0.45 + (hill[n] * 0.75 + low[n] * 0.12) * 0.55));

      for (let j = 0; j < rows; j++) {
        const up = G - j;
        for (let i = 0; i < cols; i++) {
          let c;
          if (up > 0) {
            if (up < 40 * big && (c = frontC[forest(i + front, up, 15 * big, 19 * big, 33 * big, 56)]));
            else if (up < 48 * big && (c = backC[forest(i + back, up - 3, 9 * big, 17 * big, 27 * big, 57)]));
            else if (up <= h2[i]) { const q = 0.2 * (1 - up / h2[i]); c = hill.map((a, n) => a * 0.74 * (1 - q) + low[n] * q); }
            else if (up <= h1[i]) {
              const q = 0.34 + 0.22 * (1 - up / h1[i]), edge = up > h1[i] - 1.5 ? 1.12 : 1;
              c = hill.map((a, n) => (a * (1 - q) + low[n] * q) * edge);
              if (fall[i] && up < h1[i] - 2 && ((j - Math.floor(time * 14)) % 7 + 7) % 7 < 5) c = c.map((a, n) => a * 0.6 + low[n] * 0.4 + 14);
            } else c = v.sample(100 + i - cols / 2, j + shift);
          } else c = this.ground(L, i + S, -up, drillX, drillK, path, amb, G, time);
          buf[j * cols + i] = 0xff000000 | Math.min(255, c[2]) << 16 | Math.min(255, c[1]) << 8 | Math.min(255, c[0]);
        }
      }
      if (sky.dark > 0.3) for (let n = 0; n < cols / 9; n++) { // işıldaquşlar
        const x = Math.floor((n * 37 + Math.sin(time * 0.5 + n) * 9 + cols - (S * 0.75) % cols) % cols), y = Math.floor(G - 4 - (n * 13) % 26 + Math.sin(time * 0.8 + n * 2) * 4);
        if (Math.sin(time * 2 + n * 1.7) > 0 && x >= 0 && x < cols) buf[y * cols + x] = 0xff7af0d8;
      }
      v.lctx.putImageData(v.img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(v.low, 0, 0, cols, rows, 0, 0, cols * cell, rows * cell);

      // oyunçunun öz qazıcısı
      const s = game.s;
      DQ.Drill.draw(ctx, { tier: DQ.drillTier(s.lv), skin: s.skin, R: 3.4, face: Math.atan2(path(drillX + 3) - drillK, 3), spin: time * 5, open: 1, heat: 0, grow: 1, thrust: !calm, time, up: s.up }, dc * cell, (G + drillK) * cell, cell);
      if (!calm) for (let n = 0; n < 7; n++) { // qopan qırıntılar
        const a = (time * 2.3 + n * 0.37) % 1, h = hash2(n, Math.floor(time * 2.3 + n * 0.37), 58);
        ctx.fillStyle = h > 0.7 ? '#e8a060' : '#8a5a3a';
        ctx.fillRect(Math.round((dc + 3 - a * 9 - h * 3) * cell), Math.round((G + drillK + (h - 0.5) * 7 + a * a * 5) * cell), cell, cell);
      }
    }

    ground(L, x, k, drillX, drillK, path, amb, G, time) {
      const X = Math.floor(x), hx = X & 1023, grain = 0.86 + Math.floor((hash2(X >> 1, k >> 1, 5) * 0.65 + hash2(X, k, 6) * 0.35) * 4) * 0.085;
      if (k < 2 + hash2(X, 1, 59) * 1.6) { const g = k ? 0.8 : 1.12; return [104 * g * amb[0], 156 * g * amb[1], 62 * g * amb[2]]; }
      const lamp = Math.max(0, 1 - Math.hypot(x - drillX - 5, k - drillK) / 20), light = 0.5 + 0.75 * lamp;
      const sun = Math.max(0, 1 - k / 9), am = n => (amb[n] * sun + (1 - sun)) * light;
      const off = Math.abs(k - path(x));
      if (off < 3.6 && x < drillX) { const q = off > 2.7 ? 0.75 : 1; return [L.tunnel[0] * q * (0.5 + light) + 5, L.tunnel[1] * q * (0.5 + light) + 4, L.tunnel[2] * q * (0.5 + light) + 5]; }
      const blob = (y, s, z) => { const u = X / z, w = y / z, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j; return (hash2(i, j, s) * (1 - a) + hash2(i + 1, j, s) * a) * (1 - b) + (hash2(i, j + 1, s) * (1 - a) + hash2(i + 1, j + 1, s) * a) * b; };
      let c = L.dirt;
      if (k > 4 && blob(k, 60, 6.5) > 0.76) { // filizlər
        const o = ORES[Math.floor(hash2(Math.floor(X / 26), Math.floor(k / 13), 61) * 5)], glint = ((X * 7 + k * 13 + Math.floor(time * 5)) & 127) === 0;
        c = glint || blob(k - 1, 60, 6.5) <= 0.76 ? o.hi : o.color;
      } else if (blob(k, 62, 9) > 0.68) c = L.stone;
      return [c[0] * grain * am(0) + 5, c[1] * grain * am(1) + 4, c[2] * grain * am(2) + 6];
    }
  }

  class Menu {
    constructor(app) {
      this.app = app; this.page = null; this.time = 0;
      this.scene = new Scene(app.view);
      $('menu').addEventListener('click', e => {
        const b = e.target.closest('[data-go]');
        if (b) { app.sound.event({ type: 'click' }); this.act(b.dataset.go, b.dataset.id); }
      });
      this.resize();
    }

    act(a, id) {
      const app = this.app;
      if (a === 'play') { if (app.game.s.play > 1) this.go('play'); else app.start(); }
      else if (a === 'continue') app.start();
      else if (a === 'new') app.ui.confirm('newgame', 'resetAsk', 'newGame', () => { app.reset(); app.start(); });
      else if (a === 'lang') { app.set.lang = id; app.applySettings(); app.ui.texts(); this.go('settings'); }
      else if (a === 'song') { app.set.song = id; app.applySettings(); this.go('songs'); if (this.keys) $('page').querySelector('.on').focus(); }
      else if (a === 'exit') app.exit();
      else this.go(a);
    }

    // null: menyu bağlanır
    go(page) {
      this.page = page;
      document.body.classList.toggle('menu', !!page);
      if (!page) { $('page').innerHTML = ''; return; }
      this.render();
      if (this.keys) this.move(1); // klaviatura ilə gəzəndə ilk düymə seçili olsun
    }
    back() { if (this.page !== 'main') this.go(this.page === 'langs' || this.page === 'songs' ? 'settings' : 'main'); }

    // Klaviatura: yuxarı-aşağı oxları düymələr arasında gəzdirir
    move(d) {
      const list = [...$('page').querySelectorAll('button, select, input')].filter(e => !e.disabled), i = list.indexOf(document.activeElement);
      if (list.length) list[(i + d + list.length) % list.length].focus();
    }

    render() {
      const p = $('page'), s = this.app.game.s, btn = (go, key, cls, id, img = '') => `<button class="${cls || 'item'}" data-go="${go}"${id ? ` id="${id}"` : ''}>${img}<span>${t(key)}</span></button>`;
      p.className = 'pg-' + this.page;
      $('menu').dataset.page = this.page;
      if (this.page === 'main') p.innerHTML = btn('play', 'play', 'item', '', headIcon(DQ.drillTier(s.lv), s.skin)) + btn('settings', 'settings', 'item', '', icon('gear')) + btn('exit', 'exit', 'item', '', icon('exit')) + '<canvas id="hang" aria-hidden="true"></canvas>';
      else if (this.page === 'play') {
        p.innerHTML = `<h2>${t('single')}</h2>
          <button class="save" data-go="continue">${headIcon(DQ.drillTier(s.lv), s.skin)}<span><b>${t('resume')}</b><small>${DQ.layerName(s.layer)}</small></span>
            <span class="facts"><i>${icon('drill')}${s.lv}</i><i class="n">${DQ.money(s.money)}</i></span></button>` + btn('new', 'newGame', 'item', 'newgame') + btn('main', 'back', 'item dim');
      } else if (this.page === 'settings') {
        p.innerHTML = `<div class="card settings-card"><h2>${t('settings')}</h2>${this.app.ui.settingsRows(true)}</div>` + btn('main', 'back', 'item dim');
      } else if (this.page === 'langs') {
        p.innerHTML = `<h2>${t('lang')}</h2><div class="langs">${DQ.LANGS.map(l => `<button class="item${l === DQ.lang ? ' on' : ''}" lang="${l}" data-go="lang" data-id="${l}"><span>${DQ.LANG_NAMES[l]}</span></button>`).join('')}</div>` + btn('settings', 'back', 'item dim');
      } else if (this.page === 'songs') {
        const now = this.app.set.song;
        p.innerHTML = `<h2>${t('song')}</h2><div class="langs songs">${DQ.SONG_LIST.map(id => `<button class="item${id === now ? ' on' : ''}" data-go="song" data-id="${id}"><span>${t('song_' + id)}</span></button>`).join('')}</div><p class="note">${t('songHint')}</p>` + btn('settings', 'back', 'item dim');
      } else p.innerHTML = `<h2 class="bye">${t('bye')}</h2>` + btn('main', 'back');
      this.dress();
    }

    // Düymələrin taxta fonu ölçüsünə görə çəkilir; əsas səhifədə lövhələr zəncirdən asılır
    dress() {
      const p = $('page'), main = this.page === 'main';
      for (const b of p.querySelectorAll('.item, .save')) {
        const go = b.dataset.go, kind = b.classList.contains('on') ? 'moss' : go === 'play' || go === 'continue' ? 'gold' : b.classList.contains('dim') || go === 'exit' ? 'dark' : 'wood';
        b.style.backgroundImage = `url(${DQ.Scenes.board(Math.round(b.offsetWidth / 2), Math.round(b.offsetHeight / 2), kind, main)})`;
      }
      this.signs = null;
      if (!main) return;
      const c = $('hang'), up = Math.max(44, p.offsetTop - $('logo').offsetTop - $('logo').offsetHeight + 26); // zəncir loqonun arxasından başlayır
      const w = p.clientWidth, h = p.offsetHeight + up + 6, pad = 12; // fənərin işığı kənara çıxır
      c.style.top = -up + 'px'; c.style.left = -pad + 'px'; c.style.width = Math.ceil(w / 2) * 2 + pad * 2 + 'px'; c.style.height = Math.ceil(h / 2) * 2 + 'px';
      this.signs = { c, w, h, pad, rows: [...p.querySelectorAll('.item')].map(b => [b.offsetTop + up, b.offsetHeight]) };
    }

    resize() {
      const w = window.innerWidth, h = window.innerHeight, tall = h > w, dpr = this.app.view.dpr;
      if (!this.logo || this.tall !== tall) { this.tall = tall; this.logo = new DQ.Logo(tall); }
      const c = $('logo'), { w: W, h: H } = this.logo;
      let k = Math.min((tall ? w - 24 : w * 0.66) * dpr / W, h * (tall ? 0.3 : 0.36) * dpr / H);
      k = k >= 2 ? Math.floor(k) : Math.max(0.75, Math.floor(k * 4) / 4); // tam misil: piksellər bərabər qalır
      c.width = W; c.height = H; c.style.width = W * k / dpr + 'px'; c.style.height = H * k / dpr + 'px';
      if (this.page) this.dress();
    }

    frame(dt, day) {
      this.time += dt;
      const app = this.app;
      const calm = DQ.calm();
      this.scene.draw(dt, day, app.game);
      if (this.signs) DQ.Scenes.hang(this.signs.c, { ...this.signs, t: calm ? 0 : this.time, dark: this.app.view.sky.dark });
      this.logo.draw($('logo').getContext('2d'), this.time, calm ? 0 : Math.round(Math.sin(this.time * 1.1) * 1.5));
    }
  }
  DQ.Menu = Menu;
})(globalThis.DQ = globalThis.DQ || {});
