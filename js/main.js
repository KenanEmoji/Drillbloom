// Başlanğıc: idarəetmə, dövr, yadda saxlama.
(function (DQ) {
  'use strict';
  // Açarlar oyunun köhnə adındadır: dəyişsək, oyunçuların yaddaşı itər
  const KEY = 'derin-qaz.v1', KEY_SET = 'derin-qaz.settings';
  const OFFLINE_MAX = 2 * 3600;

  class App {
    constructor() {
      this.set = DQ.fixSound(Object.assign({ lang: DQ.guessLang(navigator.languages), vibro: true, shake: true, calm: false, day: 'auto', song: 'auto' }, this.read(KEY_SET)));
      if (!DQ.LANGS.includes(this.set.lang)) this.set.lang = 'en';
      if (!DQ.SONGS[this.set.song]) this.set.song = 'auto';
      DQ.lang = this.set.lang;
      this.sound = new DQ.Sound();
      this.paused = false;
      this.keys = {};
      this.drag = null;
      this.acc = 0; this.last = 0; this.saveT = 0;
      this.load();
      this.dayValue = DQ.dayTime(this.set.day, this.game.s.play);
      this.dayTransition = null;
      this.view = new DQ.Renderer(document.getElementById('game'));
      this.view.onSound = type => this.sound.event({ type });
      this.ui = new DQ.UI(this);
      this.menu = new DQ.Menu(this);
      this.stage = new DQ.Stage(this);
      this.guide = new DQ.Guide(this);
      this.paused = true;
      this.menu.go('main');
      this.applySettings();
      this.input();
      this.offline();
      const frame = now => { // bir kadrdakı xəta oyunu dondurmasın
        requestAnimationFrame(frame);
        try { this.frame(now); } catch (e) { if (this.broke !== String(e)) { this.broke = String(e); console.error(e); } }
      };
      requestAnimationFrame(frame);
    }

    read(key) {
      try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
    }
    write(key, v) {
      try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { console.warn('save failed', e); }
    }

    load() {
      const d = this.read(KEY);
      let state = null, world = null;
      if (d && d.state && d.state.v === 1) {
        const base = DQ.newState();
        state = Object.assign(base, d.state, { up: Object.assign(base.up, d.state.up), stats: Object.assign(base.stats, d.state.stats) });
        try { world = DQ.World.unpack(d.world); } catch (e) {
          // Dünya oxunmadısa irəliləyiş qalır, yalnız şaxta təzələnir
          console.warn('world reset', e); world = null; state.px = DQ.HOME_X; state.py = DQ.SURF - 9;
        }
      }
      this.game = new DQ.Game(state, world);
    }
    save() {
      if (this.noSave) return;
      this.game.s.last = Date.now();
      this.write(KEY, { state: this.game.s, world: this.game.world.pack() });
    }
    reset() {
      try { localStorage.removeItem(KEY); } catch (e) { /* yaddaş bağlıdırsa silinəcək heç nə yoxdur */ }
      this.game = new DQ.Game();
      this.view.cam.set = false; this.view.built = undefined;
      this.stage.reset(); this.guide.reset();
      this.ui.seen = {};
      this.settings(false);
      this.ui.open(null);
      this.save();
    }

    offline() {
      const g = this.game, away = g.s.last ? Math.min(OFFLINE_MAX, (Date.now() - g.s.last) / 1000) : 0;
      if (away < 20) return;
      const n = g.furnace(away);
      if (n && this.menu.page) this.made = n; // menyuda bildiriş görünmür, oyuna girəndə deyilir
      else if (n) this.ui.toast(DQ.t('e_offline', n), 'good');
    }

    // Menyudan və ya ayarlardan oyuna
    start() {
      this.menu.go(null);
      this.settings(false);
      this.last = 0;
      if (this.game.s.play < 1) this.stage.tell(this.game.s.layer);
      if (this.made) { this.ui.toast(DQ.t('e_offline', this.made), 'good'); this.made = 0; }
    }
    toMenu() {
      this.save();
      this.ui.open(null);
      this.menu.go('main');
      this.settings(true);
    }
    exit() {
      this.save();
      window.close(); // brauzer icazə verməsə, vidalaşma səhifəsi qalır
      this.menu.go('bye');
    }

    applySettings() {
      DQ.lang = this.set.lang;
      this.sound.use(this.set);
      this.view.steady = !this.set.shake;
      document.body.classList.toggle('calm', DQ.still = this.set.calm);
      this.write(KEY_SET, this.set);
    }
    changeDay(mode) {
      const menuPlay = this.menu && this.menu.page ? this.menu.time * 2 : 0;
      const target = DQ.dayTime(mode, this.game.s.play + menuPlay);
      const reduced = DQ.calm();
      this.set.day = mode;
      this.dayTransition = reduced ? null : { from: this.dayValue, to: target, elapsed: 0, duration: 2.4 };
      if (reduced) this.dayValue = target;
      this.applySettings();
    }
    displayDay(target, dt) {
      const transition = this.dayTransition;
      if (!transition) return (this.dayValue = target);
      transition.elapsed = Math.min(transition.duration, transition.elapsed + dt);
      this.dayValue = DQ.blendDay(transition.from, transition.to, transition.elapsed / transition.duration);
      if (transition.elapsed >= transition.duration) this.dayTransition = null;
      return this.dayValue;
    }
    // window: '' ayarlar, 'gift' giriş hədiyyələri
    settings(on, window = '') { this.paused = on; this.window = on ? window : ''; this.drag = null; this.keys = {}; this.ui.modal(); } // musiqi susmur: seçilən mahnı dərhal eşidilsin

    input() {
      const c = document.getElementById('game');
      c.addEventListener('pointerdown', e => {
        if (this.drag || (e.pointerType === 'mouse' && e.button)) return;
        if (this.stage.blocking) return;
        this.drag = { id: e.pointerId, tap: performance.now(), was: this.ui.tab, sx: e.clientX, sy: e.clientY, mouse: e.pointerType === 'mouse', x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY };
        try { c.setPointerCapture(e.pointerId); } catch (err) { /* göstərici artıq buraxılıb */ }
        if (this.ui.tab) this.ui.open(null);
      });
      c.addEventListener('pointermove', e => {
        const d = this.drag;
        if (!d || d.id !== e.pointerId) return;
        d.x1 = e.clientX; d.y1 = e.clientY;
        if (!d.mouse) { // çubuq barmağın arxasınca gəlir ki, istiqaməti dəyişmək asan olsun
          const dx = d.x1 - d.x0, dy = d.y1 - d.y0, n = Math.hypot(dx, dy);
          if (n > 60) { d.x0 += dx * (1 - 60 / n); d.y0 += dy * (1 - 60 / n); }
        }
      });
      const up = e => { if (this.drag && this.drag.id === e.pointerId) this.drag = null; };
      c.addEventListener('pointerup', e => {
        const d = this.drag;
        up(e);
        // Yer üstündə qısa toxunuş: qazıcı, müştəri, bina və ya getmək istədiyi yer
        if (d && d.id === e.pointerId && performance.now() - d.tap < 500 && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 14) this.ui.tap(e.clientX, e.clientY, d.was);
      });
      c.addEventListener('pointercancel', up);
      c.addEventListener('contextmenu', e => e.preventDefault());

      window.addEventListener('pointerdown', () => { this.sound.unlock(); this.menu.keys = false; }, true);
      window.addEventListener('keydown', e => {
        this.sound.unlock();
        this.menu.keys = true;
        if (this.menu.page) {
          if (e.code === 'Escape') this.menu.back();
          if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { this.menu.move(e.code === 'ArrowDown' ? 1 : -1); e.preventDefault(); }
          return;
        }
        if (e.code === 'Escape') { if (this.ui.tab) this.ui.open(null); else this.settings(!this.paused); return; }
        if (this.stage.blocking) return;
        const tool = /^Digit[12]$/.test(e.code) && !e.repeat && e.target.tagName !== 'INPUT' && document.querySelectorAll('#tools button')[e.code[5] - 1];
        if (tool && !document.getElementById('tools').hidden) { tool.click(); return; }
        const man = this.game.docked && !this.paused && !this.ui.tab && !e.repeat && this.game.man; // binanın önündə yuxarı ox və ya Enter panelini açır
        if (man && man.near && man.phase === 'walk' && (/^(ArrowUp|KeyW)$/.test(e.code) || (e.code === 'Enter' && e.target === document.body))) { this.ui.act('tab', man.near); e.preventDefault(); return; }
        if (/^Arrow|^Key[WASD]$/.test(e.code) && e.target.tagName !== 'INPUT') { this.keys[e.code] = true; e.preventDefault(); }
      });
      window.addEventListener('keyup', e => { this.keys[e.code] = false; });
      window.addEventListener('blur', () => { this.keys = {}; this.drag = null; });
      window.addEventListener('resize', () => { this.view.resize(); this.menu.resize(); });
      window.addEventListener('pagehide', () => this.save());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { this.save(); this.sound.pause(true); this.drag = null; this.keys = {}; }
        else { this.offline(); this.last = 0; this.sound.pause(false); }
      });
    }

    direction() {
      const k = this.keys;
      let x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0);
      let y = (k.ArrowDown || k.KeyS ? 1 : 0) - (k.ArrowUp || k.KeyW ? 1 : 0);
      const d = this.drag;
      if (d && d.mouse) { // siçan: qazıcı göstəriciyə tərəf gedir
        const v = this.view, f = this.game.focus, p = v.toScreen(f.x, f.y);
        x = d.x1 - p[0] / v.dpr; y = d.y1 - p[1] / v.dpr;
        const n = Math.hypot(x, y), k2 = Math.min(1, Math.max(0, n - 8) / 45);
        x = n ? x / n * k2 : 0; y = n ? y / n * k2 : 0;
      } else if (d) {
        x = d.x1 - d.x0; y = d.y1 - d.y0;
        const n = Math.hypot(x, y), k2 = Math.min(1, Math.max(0, n - 6) / 34);
        x = n ? x / n * k2 : 0; y = n ? y / n * k2 : 0;
      } else if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    }

    frame(now) {
      const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : DQ.DT;
      this.last = now;
      this.ui.scope();
      const g = this.game;
      const menu = !!this.menu.page;
      const dayPlay = g.s.play + (menu ? (this.menu.time + dt) * 2 : 0);
      const scene = { song: this.set.song, menu, day: this.displayDay(DQ.dayTime(this.set.day, dayPlay), dt) };
      if (scene.menu) { this.menu.frame(dt, scene.day); this.sound.frame(g, dt, false, scene); this.heard = null; return; }
      const run = !this.paused && !this.stage.blocking;
      if (run) {
        this.acc = Math.min(this.acc + dt, 5 * DQ.DT);
        while (this.acc >= DQ.DT) { this.acc -= DQ.DT; this.step(); }
        this.saveT += dt;
        if (this.saveT > 12) { this.saveT = 0; this.save(); }
      }
      this.view.draw(g, run ? dt : 0, {
        day: scene.day,
        stick: this.drag && !this.drag.mouse ? this.drag : null,
        guide: g.s.fuel < g.st.fuel * 0.35 || g.cargoCount >= g.st.cargo || DQ.GUIDE[g.s.guide] === 'home',
        // geniş ekranda baza paneli sağdadır: kamera binaları solda saxlayır
        camSide: g.docked && this.ui.tab && window.innerWidth >= 640 && window.innerWidth > window.innerHeight ? 210 * this.view.dpr / this.view.cell : 0,
        camShift: g.docked && window.innerHeight > window.innerWidth ? (this.ui.tab ? 36 : -16) : g.docked ? -5 : 0,
      });
      this.ui.frame(dt);
      this.stage.frame(this.paused ? 0 : dt);
      this.guide.frame(dt);
      this.sound.frame(g, dt, run, scene);
      const song = this.sound.playing;
      if (song && song !== this.heard) { this.heard = song; if (!this.paused) this.ui.toast('♪ ' + DQ.t('song_' + song)); }
    }

    step() {
      const g = this.game, s = g.s;
      const hadFuel = s.fuel > 0;
      g.update(this.direction());
      if (hadFuel && s.fuel <= 0) this.ui.toast(DQ.t('e_empty'), 'warn');
      this.flush();
    }

    // Baş verənləri görüntüyə, səsə, panellərə və öyrədiciyə çatdırır
    flush() {
      const g = this.game, list = g.events;
      if (!list.length) return;
      g.events = [];
      for (const e of list) {
        this.view.event(e, g); this.sound.event(e); this.ui.event(e); this.stage.event(e); this.guide.event(e);
        if (this.set.vibro && navigator.vibrate) {
          if (e.type === 'level') navigator.vibrate(40);
          else if (e.type === 'unlock') navigator.vibrate([45, 35, 90]);
          else if (e.type === 'boom' || e.type === 'blast' || e.type === 'monsterhit' || e.type === 'bossdown') navigator.vibrate([80, 40, 160]);
          else if (e.type === 'monsterwake' || e.type === 'bossroar' || e.type === 'rareore') navigator.vibrate([60, 40, 60]);
          else if (e.type === 'bosswind' || e.type === 'shothit') navigator.vibrate(30);
        }
        if (e.type === 'home') this.view.cam.set = false;
        if (e.type === 'dock' || e.type === 'quota' || e.type === 'layer' || e.type === 'chest' || e.type === 'daily' || e.type === 'gift' || e.type === 'bossdown') this.saveT = 99;
      }
    }
  }

  DQ.App = App;
  window.addEventListener('DOMContentLoaded', () => { DQ.app = new App(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
})(globalThis.DQ = globalThis.DQ || {});
