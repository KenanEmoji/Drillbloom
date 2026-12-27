// Öyrədici: Usta ilk səfəri addım-addım göstərir, sonra hər yeni şeyi bir dəfə izah edir.
// Yuxarıdakı qaydalar DOM-dan asılı deyil, aşağıdakı sinif onları ekrana çıxarır.
(function (DQ) {
  'use strict';
  const { t } = DQ;
  const dock = id => `#dock .tab[data-id="${id}"]`;
  const HOME = { text: 'g_home', at: '#fuelrow', look: 1, hand: 'up' };

  // Addımlar. down: qazanda görülən iş; done: iş görülüb; on: bu hadisə addımı bitirir; show: hazırda nə göstərilir
  //   at: göstərilən yer, look: basmaq lazım deyil, yalnız baxmaq; hand: barmağın sürüşdüyü tərəf
  const STEPS = [
    { id: 'dive', done: g => !g.docked, show: () => ({ text: 'g_dive', at: '#dock .dive' }) },
    { id: 'dig', down: 1, done: g => g.depth > 3, show: () => ({ text: 'g_dig', keys: 1, hand: 'down' }) },
    { id: 'ore', down: 1, done: g => g.cargoCount >= 8, show: () => ({ text: 'g_ore', at: '#cargorow', look: 1 }) },
    { id: 'home', down: 1, done: g => g.docked && Object.keys(g.s.store).length > 0, show: () => HOME },
    { id: 'sell', on: 'sold', show: (g, ui) => ui.tab === 'store' ? { text: 'g_sell2', at: '#sheet [data-act="sellall"]' } : { text: 'g_sell', at: dock('store') } },
    { id: 'gift', on: 'gift', done: g => !g.giftsReady().length, show: (g, ui) => ui.gift ? { text: 'g_gift2', at: '.day.ready' } : { text: 'g_gift', at: '#daily' } },
    { id: 'shop', on: 'bought', show: (g, ui) => {
      if (!Object.keys(DQ.UPGRADES).some(id => id !== 'furnace' && g.canBuy(id))) return { text: 'g_poor' };
      return ui.tab === 'shop' ? { text: 'g_shop2', at: g.canBuy(ui.pick) ? '#sheet [data-act="buy"]' : '#sheet .slot.can' } : { text: 'g_shop', at: dock('shop') };
    } },
    { id: 'quota', done: (g, ui) => ui.tab === 'quota', show: () => ({ text: 'g_quota', at: dock('quota') }) },
    { id: 'end', time: 9, show: () => ({ text: 'g_end', ok: 1 }) },
  ];
  DQ.GUIDE = STEPS.map(q => q.id);

  // İpucları: hərəsi ömürdə bir dəfə. down: yalnız qazanda; tab: panel açılanda
  const TIPS = DQ.TIPS = [
    { id: 'gift', at: '#daily', when: g => g.docked && g.giftsReady().length > 0 },
    { id: 'layer', at: dock('quota'), when: g => g.docked && g.s.quotaDone },
    { id: 'order', at: '#want', when: g => g.docked && !!g.s.order },
    { id: 'furnace', tab: 1 }, { id: 'expedition', tab: 1 }, { id: 'town', tab: 1 },
    { id: 'lava', down: 1, when: g => g.lavaNear > 0.35 },
    { id: 'fuel', down: 1, at: '#fuelrow', look: 1, when: g => g.s.fuel < g.st.fuel * 0.35 },
    { id: 'full', down: 1, at: '#cargorow', look: 1, when: g => g.cargoCount >= g.st.cargo },
    { id: 'noise', down: 1, at: '#noiserow', look: 1, when: g => g.bossHere && g.s.noise > 40 },
    { id: 'dynamite', down: 1, at: '#tools [data-id="dynamite"]', when: g => g.s.guide < 0 && g.depth > 12 && g.s.tools.dynamite > 0 },
  ];

  // Bitən addımları keçir. Neçə addım irəli getdiyini qaytarır
  DQ.guideStep = function (g, ui, event) {
    const s = g.s;
    let n = 0;
    for (let q; (q = STEPS[s.guide]) && ((q.done && q.done(g, ui)) || (event && q.on === event)); event = null) { s.guide++; n++; }
    // Yük yolda itibsə, satmağa heç nə yoxdur: yenə qazmaq lazımdır
    const id = STEPS[s.guide] && STEPS[s.guide].id;
    if ((id === 'home' && !g.docked && g.cargoCount < 8) || (id === 'sell' && g.docked && !Object.keys(s.store).length && !g.events.some(e => e.type === 'sold'))) { s.guide = 2; n = 0; }
    if (s.guide >= STEPS.length) s.guide = -1;
    return n;
  };
  // Hazırkı addımın göstərdiyi, yoxsa null
  DQ.guideNow = function (g, ui) {
    const q = STEPS[g.s.guide];
    if (!q || (ui.gift && q.id !== 'gift')) return null;
    if (q.down && g.docked) return STEPS[0].show(g, ui);
    if (!q.down && !g.docked && !ui.gift) return g.cargoCount >= 8 || g.s.fuel < g.st.fuel * 0.4 ? HOME : null;
    return q.show(g, ui);
  };
  DQ.tipNow = function (g, ui) {
    const s = g.s, busy = s.guide >= 0;
    // Dərs gedəndə yalnız təhlükəli şeylər sözə qarışır; köhnə oyunçuya təkcə yeni gələn hədiyyə deyilir
    return TIPS.find(q => !s.tips[q.id] && (!busy || q.id === 'lava' || q.id === 'noise') && (!s.tips.old || q.id === 'gift')
      && !!q.down === !g.docked && (q.tab ? ui.tab === q.id : !ui.tab && q.when(g))) || null;
  };

  const $ = id => document.getElementById(id);

  class Guide {
    constructor(app) {
      this.app = app; this.tip = null; this.good = 0; this.t = 0; this.shown = ''; this.aim = '';
      const box = this.box = $('guide'), spot = this.spot = $('spot');
      box.innerHTML = `${DQ.guestFace('usta', 0)}<div><p></p><i>${STEPS.map(() => '<u></u>').join('')}</i></div><button type="button"></button>`;
      spot.innerHTML = DQ.icon('hand');
      box.querySelector('button').onclick = () => this.close();
    }
    // Oyunçu "Keç" və ya "OK" basdı
    close() {
      const s = this.app.game.s;
      this.app.sound.event({ type: 'click' });
      if (this.tip) this.tip = null;
      else if (s.guide >= 0) {
        if (STEPS[s.guide].id !== 'end') this.tip = { text: 'g_off', ok: 1, t: 5 };
        s.guide = -1;
      }
      this.app.save();
    }
    restart() { const s = this.app.game.s; s.guide = 0; s.tips = {}; this.reset(); }
    reset() { this.tip = null; this.good = 0; this.t = 0; }
    view() { const { ui, window: w } = this.app; return { tab: ui.tab, pick: ui.pick, gift: w === 'gift' }; }

    event(e) {
      const s = this.app.game.s;
      if (e.type === 'gift' && !e.b) s.tips.gift = 1;
      if (e.type === 'bomb') s.tips.dynamite = 1;
      if (s.guide >= 0) this.step(e.type);
    }
    step(event) {
      if (!DQ.guideStep(this.app.game, this.view(), event)) return;
      this.t = 0; this.good = 0.9; // qısa "Əla!", sonra növbəti addım
      this.app.sound.event({ type: 'multiplier' });
      this.app.save();
    }

    frame(dt) {
      const { app } = this, g = app.game, s = g.s, ui = this.view(), st = app.stage;
      const quiet = (app.paused && !ui.gift) || st.blocking || st.now || st.story || st.kr || s.monster || st.cheer > 0;
      if (quiet) { this.show(null); return; }
      if (s.guide >= 0) this.step();
      if (ui.gift) this.tip = null; // qutu artıq açılıb
      if ((!this.tip || (ui.tab && !this.tip.tab)) && this.good <= 0 && !app.paused) { // açılan panelin öz izahı köhnə ipucunu əvəz edir
        const q = DQ.tipNow(g, ui);
        if (q) { s.tips[q.id] = 1; this.tip = { text: 'tip_' + q.id, at: q.at, look: q.look, ok: 1, t: 10, tab: q.tab && q.id, down: !!q.down }; }
      }
      const tip = this.tip;
      if (tip) {
        tip.t -= dt;
        if (tip.t <= 0 || (tip.tab && ui.tab !== tip.tab) || (tip.down !== undefined && tip.down === g.docked)) this.tip = null;
      }
      this.good = Math.max(0, this.good - dt);
      let now = this.tip || (this.good > 0 ? { text: 'g_good', good: 1 } : DQ.guideNow(g, ui));
      const q = STEPS[s.guide];
      if (now && q && q.time && !this.tip && this.good <= 0 && (this.t += dt) > q.time) { s.guide = -1; now = null; }
      this.show(now, ui);
    }

    show(now, ui) {
      const { box, spot } = this, { app } = this, g = app.game;
      const text = !now ? '' : t(now.text) + (now.keys && matchMedia('(hover: hover)').matches ? ' ' + t('g_keys') : '');
      const sig = [text, now && now.ok, now && now.good, g.s.guide, DQ.lang].join('|');
      if (sig !== this.shown) {
        this.shown = sig;
        box.hidden = !now;
        if (now) {
          box.querySelector('p').textContent = text;
          box.querySelector('button').textContent = now.ok ? 'OK' : t('g_skip');
          box.querySelector('button').hidden = !!now.good;
          box.classList.toggle('good', !!now.good);
          const dots = box.querySelector('i'); dots.hidden = !!now.ok || g.s.guide < 0;
          [...dots.children].forEach((u, i) => u.classList.toggle('on', i < g.s.guide));
          box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
        }
      }
      // göstərilən yer
      const el = now && now.at && document.querySelector(now.at), drag = now && now.hand && !g.docked && !app.drag ? now.hand : '';
      let r = el && !el.disabled ? el.getBoundingClientRect() : null;
      if (r && this.aim !== now.at) { this.aim = now.at; if (el.closest('#sheet, .card')) { el.scrollIntoView({ block: 'nearest' }); r = el.getBoundingClientRect(); } }
      if (!now || !now.at) this.aim = '';
      if (r && !r.width) r = null;
      if (now) this.place(ui, el);
      const mode = r ? 'ring' + (now.look ? ' look' : r.top + r.height / 2 > innerHeight * 0.45 ? ' above' : ' below') : drag ? 'drag ' + drag : '';
      if (spot.className !== mode) spot.className = mode;
      spot.hidden = !mode;
      if (r) spot.style.cssText = `left:${(r.left - 4).toFixed(1)}px;top:${(r.top - 4).toFixed(1)}px;width:${(r.width + 8).toFixed(1)}px;height:${(r.height + 8).toFixed(1)}px`;
      else if (mode) spot.style.cssText = '';
    }
    // Danışıq açıq panelin və ya düymənin üstünü örtməsin
    place(ui, el) {
      let b = '', over = false; // over: panelin üstündə durur, enli ola bilər
      if (ui.gift) b = 14;
      else if (this.app.game.docked) {
        const wide = innerWidth >= 640 && innerWidth > innerHeight, q = ui.tab && $('sheet').getBoundingClientRect();
        if ((over = !!q && q.left < innerWidth / 2 - 60)) b = Math.min(innerHeight - q.top + 8, innerHeight - this.box.offsetHeight - 6);
        else if (!wide) b = el && el.closest('#dock') ? 134 : 84;
      }
      this.box.classList.toggle('over', over);
      b = b === '' ? '' : Math.round(b) + 'px';
      if (this.box.style.bottom !== b) this.box.style.bottom = b;
    }
  }
  DQ.Guide = Guide;
})(globalThis.DQ = globalThis.DQ || {});
