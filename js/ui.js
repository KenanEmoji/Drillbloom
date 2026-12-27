// HTML interfeysi: göstəricilər, baza paneli, ayarlar.
(function (DQ) {
  'use strict';
  const { t, ORES, ITEMS, icon, itemIcon, headIcon, Scenes } = DQ;
  const $ = id => document.getElementById(id);

  // Emalatxana sxemi: ikon hansı tərəfdədir və qazıcının harasını göstərir (vahid: radius, burun aşağı)
  const LEFT = ['engine', 'tank', 'cargo', 'magnet'], RIGHT = ['armor', 'power', 'size', 'light'];
  const FIELD_KIT = ['blast', 'sonar', 'thermal', 'recycler', 'drone'];
  const SPOT = { engine: [-0.2, -0.78], tank: [-0.43, -0.2], cargo: [0, -0.34], magnet: [-0.45, 0.4], armor: [0.52, -0.42], power: [0.95, -0.12], size: [1.3, 0.3], light: [0.17, 0.46] };
  const DAYS = ['auto', 'dawn', 'day', 'sunset', 'night'];

  const clock = sec => { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

  // Səs sürgüsü: dolu hissənin yeri (bas və zildə ortadan başlayır) və yanındakı yazı
  const span = (v, lo) => { const k = lo < 0 ? 0.5 - v / lo / 2 : v / 100, m = lo < 0 ? 0.5 : 0; return `--a:${Math.min(k, m)};--b:${Math.max(k, m)}`; };
  const shown = (v, lo) => lo < 0 ? (v > 0 ? '+' : '') + v : v + '%';

  class UI {
    constructor(app) {
      this.app = app;
      this.tab = null;
      this.seen = {};
      this.refresh = 0;
      this.pick = 'power'; this.clock = 0; this.flash = 0; // emalatxanada seçilən hissə
      this.kit = this.kitNew = ''; this.armed = false; // Kəşfiyyat dəstində seçilən, təzə alınan və ikinci toxunuşu gözləyən
      this.sel = new Set();              // anbarda satmaq üçün seçilən yeşiklər
      this.bits = []; this.ping = 0;     // səhnədə uçan filiz, külçə, pul
      this.pour = null; this.trip = null; // basılı saxlayıb atmaq; liftlə qata getmək
      document.querySelectorAll('[data-i]').forEach(e => { e.innerHTML = icon(e.dataset.i); });
      $('gear').innerHTML = icon('gear');
      $('gear').onclick = () => app.settings(true);
      $('dock').onclick = $('sheet').onclick = e => {
        const b = e.target.closest('[data-act]');
        if (b && !b.disabled) this.act(b.dataset.act, b.dataset.id);
      };
      $('tools').querySelectorAll('button').forEach(b => { b.insertAdjacentHTML('afterbegin', DQ.Art.img('tool' + b.dataset.id, DQ.Art.tool(b.dataset.id))); });
      for (const id of ['tools', 'choice']) this.controls($(id));
      $('want').onclick = () => { if (app.game.docked) this.act('order'); };
      $('daily').onclick = () => { this.took = []; app.sound.event({ type: 'click' }); app.settings(true, 'gift'); };
      $('modal').addEventListener('click', e => { if (e.target === $('modal') && app.window === 'gift') app.settings(false); }); // pəncərənin kənarına toxunanda bağlanır
      // Filizi basılı saxlayanda dalbadal atılır; barmaq qalxanda oyun saxlanılır
      $('sheet').addEventListener('pointerdown', e => {
        const b = e.target.closest('[data-act="throw"]');
        if (b && !b.disabled && !e.button) this.pour = { id: b.dataset.id, t: 0.4, n: 0 };
      });
      for (const e of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(e, () => { if (this.pour && this.pour.n) app.save(); this.pour = null; });
      $('sheet').addEventListener('contextmenu', e => e.preventDefault());
      for (const id of ['modal', 'menu']) this.controls($(id)); // ayarlar həm oyunda, həm menyudadır
      this.texts();
    }

    controls(box) {
      const app = this.app;
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (b) this.act(b.dataset.act, b.dataset.id);
      });
      box.oninput = e => {
        const s = app.set;
        if (e.target.name === 'promo') { $('promobad').textContent = ''; return; }
        if (e.target.type !== 'range') return;
        const v = +e.target.value, lo = +e.target.min, [k, part] = e.target.name.split('.');
        if (part) s[k][part] = v / 100; else s[k] = lo < 0 ? v : v / 100;
        e.target.style.cssText = span(v, lo); e.target.closest('.vol, .fader').querySelector('output').textContent = shown(v, lo);
        app.applySettings();
      };
      box.onchange = e => {
        if (e.target.type === 'range') app.sound.sample(e.target.name);
        if (e.target.name === 'lang' || e.target.name === 'song') this.act(e.target.name, e.target.value);
      };
      box.onsubmit = e => { e.preventDefault(); this.promo(e.target.elements.promo); };
    }

    promo(input) {
      if (!input.value.trim()) return;
      if (!this.app.game.promo(input.value)) {
        this.app.sound.event({ type: 'sealed' });
        $('promobad').textContent = t('promoBad');
        input.select();
        return;
      }
      input.blur(); // telefonda klaviatura bağlansın, fişənglər görünsün
      this.open(null);
      this.app.start();
    }

    texts() {
      document.documentElement.lang = DQ.lang;
      document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
      document.querySelectorAll('[data-l]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.l)); });
      this.seen = {};
      this.dock(); this.render();
    }

    // İki dəfə basmaq tələb edən düymələr
    confirm(id, askKey, normalKey, fn) {
      const b = $(id);
      if (b.classList.contains('ask')) { clearTimeout(this.askT); b.classList.remove('ask'); b.querySelector('span').textContent = t(normalKey); fn(); return; }
      b.classList.add('ask'); b.querySelector('span').textContent = t(askKey);
      this.askT = setTimeout(() => { b.classList.remove('ask'); b.querySelector('span').textContent = t(normalKey); }, 3000);
    }

    act(a, id) {
      const g = this.app.game, s = g.s;
      this.app.sound.event({ type: 'click' });
      if (a === 'tab') { this.open(this.tab === id ? null : id); if (this.tab === id) this.visit(id); }
      else if (a === 'close') this.open(null);
      else if (a === 'dive') { this.open(null); g.dive(); }
      else if (a === 'sellall') { this.coins(Object.keys(s.store).filter(k => !s.keep[k])); g.sellAll(); }
      else if (a === 'sellsel') { this.coins([...this.sel]); g.sellMany([...this.sel]); }
      else if (a === 'sell10') { this.coins([id]); g.sell(id, false, 10); }
      else if (a === 'clear') this.sel.clear();
      else if (a === 'crate') { // iksir tək seçilir, filizlər isə bir neçəsi birdən
        const had = this.sel.has(id);
        if (ITEMS[id].potion || [...this.sel].some(k => ITEMS[k].potion)) this.sel.clear();
        if (had) this.sel.delete(id); else this.sel.add(id);
      }
      else if (a === 'drink') g.drink(id);
      else if (a === 'keep') { if (s.keep[id]) delete s.keep[id]; else s.keep[id] = true; }
      else if (a === 'pick') this.pick = id;
      else if (a === 'buy') { if (g.buy(id)) this.flash = 1; }
      else if (a === 'throw') { this.toss(id, 1); this.app.save(); return; }
      else if (a === 'throwall') { const got = g.loadAll(); for (const k in got) this.drop(k, got[k]); }
      else if (a === 'unload') g.unload(id);
      else if (a === 'deliver') g.deliver();
      else if (a === 'order') { if (!g.fillOrder()) this.nudge = 1; }
      else if (a === 'useTool') {
        if (!g.useTool(id)) this.toast(t(id === 'dynamite' ? 'e_noDynamite' : 'e_noPipe'), 'warn');
      }
      else if (a === 'kit') { this.tapKit(id); return; }
      else if (a === 'buildHouse') {
        if (!g.buildHouse()) this.toast(t('e_house'), 'warn');
      }
      else if (a === 'startExpedition') g.startExpedition();
      else if (a === 'returnExpedition') g.returnExpedition();
      else if (a === 'chooseExpeditionPower') {
        g.chooseExpeditionPower(id);
      }
      else if (a === 'skin') s.skin = id;
      else if (a === 'travel') { this.travel(+id); return; }
      else if (a === 'resume') this.app.settings(false);
      else if (a === 'returnHome') {
        this.confirm('returnhome', 'rescueAsk', 'rescue', () => {
          g.home('rescue');
          this.app.settings(false);
          this.app.save();
        });
        return;
      }
      else if (a === 'lang') { this.app.set.lang = id; this.app.applySettings(); this.texts(); this.panel(); }
      else if (a === 'song') { this.app.set.song = id; this.app.applySettings(); }
      else if (a === 'settingsSection') { this.settingsSection = id; this.panel(); return; }
      else if (a === 'day') { this.app.changeDay(id); this.panel(); }
      else if (a === 'flip') {
        const s = this.app.set; s[id] = !s[id]; this.app.applySettings(); this.panel();
        if (id === 'night') this.app.sound.sample(id);
        return;
      } else if (a === 'mixer') { this.mixer = !this.mixer; this.panel(); }
      else if (a === 'soundreset') { Object.assign(this.app.set, DQ.SOUND, { mix: null }); DQ.fixSound(this.app.set); this.app.applySettings(); this.panel(); }
      else if (a === 'gift') { // id yoxdursa hamısını alır
        const got = g.takeGifts(id === undefined ? undefined : [+id]);
        this.took = got ? got.days : []; this.app.flush(); this.panel(); this.took = [];
      }
      else if (a === 'guide') { this.app.guide.restart(); this.app.start(); }
      else if (a === 'mainmenu') { this.app.toMenu(); return; }
      this.dock(); this.render();
      this.app.save();
    }

    open(tab) {
      this.tab = tab; this.kit = ''; this.armed = false; this.bits = []; this.pour = this.trip = null; this.sel.clear();
      $('base').classList.toggle('open', !!tab);
      $('base').dataset.tab = tab || '';
      this.dock(); this.render();
      if (!tab) return;
      const el = $('sheet'), next = el.querySelector('.lay.next'); // xəritədə açılacaq qat görünsün
      el.scrollTop = next ? next.offsetTop + next.parentNode.offsetTop + next.offsetHeight + 130 - el.clientHeight : 0;
    }

    // Düymə ilə açılan panelin binasına insan özü gedir
    visit(tab) {
      const g = this.app.game, d = DQ.DOORS.find(q => q[2] === tab);
      if (d && g.docked && g.man && g.man.near !== tab) g.goal = { x: (d[0] + d[1]) / 2, enter: false };
    }
    // Yer üstündə toxunuş. Panel yalnız binanın özünə toxunanda açılır; was: toxunanda açıq olan panel
    tap(x, y, was) {
      const app = this.app, g = app.game, hit = g.docked ? app.view.hit(g, x, y) : '';
      if (hit === 'drill') { const b = document.querySelector('#dock .dive'); if (b) { b.classList.remove('here'); void b.offsetWidth; b.classList.add('here'); } } // minmək üçün orta düyməni göstərir
      else if (hit === 'guest') { g.walkTo(DQ.GUEST_X - 9); this.act('order'); }
      else if (hit) { if (hit !== was) this.act('tab', hit); }
      else if (!was) g.walkTo(app.view.worldX(x));
    }
    // Klaviatura ilə gəzib binadan uzaqlaşanda açıq panel bağlanır
    leaveDoor() {
      const m = this.app.game.man;
      if (this.tab && m && m.hand && Math.abs(m.vx) > 8 && m.near !== this.tab) this.open(null);
    }

    set(id, v, fn) { if (this.seen[id] !== v) { this.seen[id] = v; fn($(id), v); } }

    frame(dt) {
      const g = this.app.game, s = g.s, st = g.st;
      this.set('tools', g.docked || this.app.paused || s.expedition.pending.length > 0, (e, v) => { e.hidden = v; });
      if (!g.docked) {
        const [bomb, hose] = $('tools').children, badge = (b, v, off) => { if (b.lastChild.textContent !== v) b.lastChild.textContent = v; b.classList.toggle('off', off); };
        badge(bomb, String(s.tools.dynamite), !s.tools.dynamite);
        hose.setAttribute('aria-pressed', !!g.hose);
      }
      const text = (e, v) => { e.textContent = v; }, width = (e, v) => { e.style.transform = `scaleX(${v})`; };
      const ratio = v => Math.round(Math.max(0, Math.min(1, v)) * 200) / 200;
      this.set('depth', String(Math.floor(g.depth + (g.docked ? 0 : DQ.layerOffset(s.layer)))), text);
      this.set('lname', DQ.layerName(s.layer), text);
      this.set('money', DQ.money(s.money), (e, v) => { e.textContent = v; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); });
      this.set('dlv', String(s.lv), text);
      this.set('xpbar', ratio(s.xp / DQ.xpNeed(s.lv)), width);
      this.set('fuelbar', ratio(s.fuel / st.fuel), width);
      this.set('fueltxt', String(Math.ceil(s.fuel)), text);
      this.set('hullbar', ratio(s.hull / st.hull), width);
      this.set('hulltxt', String(Math.ceil(s.hull)), text);
      this.set('cargobar', ratio(g.cargoCount / st.cargo), width);
      this.set('cargotxt', g.cargoCount + '/' + st.cargo, text);
      const boss = s.monster && !g.docked ? s.monster : null, loud = boss ? 'wake' : s.noise > 66 ? 'loud' : s.noise > 33 ? 'mid' : '';
      this.set('noiserow', g.docked || !g.bossHere ? null : loud, (e, v) => { e.hidden = v === null; e.dataset.k = v || ''; });
      this.set('noiseicon', (boss ? boss.kind : '') + DQ.lang, e => { // boss gələndə səsin yerində onun üzü və canı durur
        e.innerHTML = boss ? DQ.Art.img('face' + boss.kind, DQ.bossFace(boss.kind)) : icon('sound'); e.setAttribute('aria-label', t(boss ? 'boss_' + boss.kind : 'noise'));
      });
      const share = boss ? boss.hp / boss.max : s.noise / DQ.BOSS.limit;
      this.set('noisebar', ratio(share), width);
      this.set('noisetxt', Math.ceil(share * 100) + '%', text);
      const low = !g.docked && s.fuel < st.fuel * 0.3;
      const orderUrgent = !g.docked && s.order && s.order.until - s.play <= 30 && s.order.until > s.play;
      this.set('vignette', s.hull < st.hull * 0.5 && g.inLava ? 'burn' : low ? 'low' : orderUrgent ? 'urgent' : '', (e, v) => { e.className = v; });
      this.set('fuelrow', low, (e, v) => e.classList.toggle('warn', v));
      this.set('cargorow', g.cargoCount >= st.cargo, (e, v) => e.classList.toggle('warn', v));
      this.set('base', g.docked, (e, v) => { e.classList.toggle('show', v); if (!v) this.open(null); else this.dock(); });

      this.set('gauges', g.docked, (e, v) => { e.hidden = v; }); // yer üstündə yanacaq və gövdə doludur, göstəriciyə ehtiyac yoxdur
      // sifariş: yer üstündə müştərinin üzü və qiyməti, qazanda yalnız filizlər və vaxt
      const o = s.order, ready = g.docked && g.orderReady(), time = o ? `<em class="${o.until - s.play < 30 ? 'late' : ''}">${clock(o.until - s.play)}</em>` : '';
      this.set('want', !o ? '' : g.docked ? `${DQ.guestFace(o.who || 0, DQ.guestMood(o, s.play))}<span><span class="wants">${this.wants(o)}</span><small>${ready ? `<u>${t('orderGive')}</u>` : time}<b>${DQ.money(o.pay)}</b></small></span>` : this.wants(o, true) + time, (e, v) => { e.innerHTML = v; e.hidden = !v; });
      this.set('wantmode', [g.docked, ready, !!orderUrgent, !!o && (o.who || 0), DQ.lang].join(), () => {
        const e = $('want');
        e.className = (g.docked ? 'card2' : '') + (ready ? ' ready' : '') + (orderUrgent ? ' urgent' : '');
        e.setAttribute('aria-label', o ? t('order') + ': ' + DQ.guestName(o.who || 0) : t('order'));
      });
      if (this.nudge) { this.nudge = 0; const e = $('want'); e.classList.remove('nudge'); void e.offsetWidth; e.classList.add('nudge'); } // hələ hazır deyil: kart silkələnir
      const wait = g.giftsReady().length; // hədiyyə gözləyirsə qutu və sayı, yoxsa günün çiçəyi
      this.set('daily', [wait, s.daily.streak, DQ.petals(s.daily), DQ.lang].join(), e => {
        e.classList.toggle('ready', wait > 0);
        e.setAttribute('aria-label', wait ? t('giftWait', wait) : t('gifts'));
        e.innerHTML = wait ? DQ.Art.img('present', DQ.Art.present()) + `<b>${wait}</b>` : '<canvas></canvas>';
        if (!wait) DQ.flower(e.firstChild, s.daily, 38);
      });

      const fight = !boss || Object.keys(s.kills).length ? '' : boss.mode === 'wind' || boss.mode === 'dash' ? 'bossDodge' : boss.mode === 'tired' ? 'bossHit' : boss.mode === 'come' && boss.kind === 'mole' ? 'bossHush' : ''; // ilk qələbəyə qədər ipucu
      this.set('hint', fight + DQ.lang, e => { e.textContent = fight ? t(fight) : ''; e.hidden = !fight; });

      this.leaveDoor();
      if (this.tab && g.docked) { if (this.tab === 'shop') this.doll(dt); else this.paint(dt); }

      // Canlı rəqəmlər: siyahını yenidən qurmadan, düymələr itməsin deyə
      this.refresh -= dt;
      if (this.refresh <= 0 && g.docked) {
        this.refresh = 0.3;
        const sig = this.signature();
        if (sig !== this.sig) { this.dock(); this.render(); }
        else this.live();
      }
    }

    // Sifarişdəki filizlər: neçəsi var / neçəsi lazımdır
    wants(o, bag) {
      const s = this.app.game.s;
      return o.items.map(([id, n]) => {
        const have = Math.min(n, (s.store[id] || 0) + (bag && s.cargo[id] || 0));
        return `<span class="want${have >= n ? ' ok' : ''}">${itemIcon(id)}${have}/${n}</span>`;
      }).join('');
    }

    signature() {
      const g = this.app.game, s = g.s, o = s.order;
      return [this.tab, DQ.drillTier(s.lv), s.skin, g.sellable() > 0, s.lv, Object.keys(s.store).join(), Math.floor(s.play / 45), s.maxLayer, s.layer, s.quotaDone, s.up.furnace,
        this.tab === 'store' ? [...this.sel].map(id => g.spare(id) >= 10) + (o ? o.until : '') : this.tab === 'furnace' ? Object.keys(s.fire) + '/' + ORES.map(o => +(g.batches(o.id) > 0)).join('') + this.ready() : '',
        Object.keys(DQ.UPGRADES).map(id => +this.app.game.canBuy(id)).join('')].join('|');
    }

    live() {
      const g = this.app.game;
      document.querySelectorAll('#base [data-live]').forEach(e => {
        const [k, id] = e.dataset.live.split(':'), n = g.s.store[id] || 0;
        let v;
        if (k === 'n') v = '×' + DQ.fmt(n);
        else if (k === 'sel') v = DQ.money(this.picked().reduce((a, i) => a + g.spare(i) * g.price(i).each, 0));
        else if (k === 'ore') v = n < DQ.ORES_PER_INGOT ? n + '/' + DQ.ORES_PER_INGOT : '×' + DQ.fmt(n);
        else if (k === 'fire') v = DQ.fmt((g.s.fire[id] || 0) * DQ.ORES_PER_INGOT);
        else if (k === 'market') v = String(Math.ceil(g.marketLeft));
        else if (k === 'all') v = DQ.money(g.sellable());
        else if (k === 'state') v = this.smeltState();
        if (e.textContent !== v) e.textContent = v;
      });
    }

    picked() { const g = this.app.game; return [...this.sel].filter(id => g.spare(id) && !g.s.keep[id]); } // seçilən və satıla bilən yeşiklər

    smeltState() {
      const g = this.app.game;
      if (g.smeltTarget()) return t('on') + ' · ' + clock(g.smeltLeft);
      // nə çatmır: ən çox olan filiz 4-dən azdırsa o, yoxsa kömür
      const st = g.s.store, n = o => st[o.id] || 0, best = this.metals().reduce((a, o) => n(o) > n(a) ? o : a);
      if (n(best) < DQ.ORES_PER_INGOT) return t('need', DQ.itemName(best.id), DQ.ORES_PER_INGOT, n(best));
      return st.coal ? t('feed') : t('need', DQ.itemName('coal'), 1, 0);
    }
    // Sobaya atılan filizlər: anbarda olanlar və bu qatda tapılanlar
    metals() { const g = this.app.game; return ORES.filter(o => o.smelt && (g.s.store[o.id] || g.world.layer.ores.some(q => q[0] === o.id))); }
    // Sobanın yanında hansı külçə qalaqlanır: əriyənin özü, yoxsa ən bahalısı
    ready() {
      const g = this.app.game, st = g.s.store, now = g.smeltTarget();
      return now && st[now + '_i'] ? now + '_i' : ORES.map(o => o.id + '_i').filter(id => st[id]).pop() || '';
    }

    dock() {
      const g = this.app.game;
      if (!g) return;
      const q = g.quotaList(), need = q.reduce((a, b) => a + b.need, 0), done = q.reduce((a, b) => a + b.done, 0);
      const canShop = Object.keys(DQ.UPGRADES).some(id => id !== 'furnace' && g.canBuy(id));
      const canGive = !g.s.quotaDone && q.some(x => x.have > 0 && x.done < x.need);
      const btn = (id, label, dot, more = '') =>
        `<button data-act="tab" data-id="${id}" class="tab${this.tab === id ? ' on' : ''}" aria-label="${label}" title="${label}">${icon(id)}${more}${dot ? '<i class="dot"></i>' : ''}</button>`;
      const pct = g.s.quotaDone ? 100 : Math.floor(done / need * 100);
      $('dock').innerHTML = '<nav>' + [
        btn('store', t('store'), g.sellable() > 0),
        btn('shop', t('shop'), canShop),
        btn('furnace', t('furnaceTab'), g.canBuy('furnace') && !g.s.up.furnace),
        `<button data-act="dive" class="tab dive" aria-label="${t('toDrill')}" title="${t('toDrill')}">${headIcon(DQ.drillTier(g.s.lv), g.s.skin)}</button>`,
        btn('quota', t('quota') + ' ' + pct + '%', canGive || g.s.quotaDone, `<u style="--p:${pct / 100}"></u>`),
        btn('expedition', t('expedition'), g.s.expedition.active),
        btn('town', t('town'), false),
      ].join('') + '</nav>';
      this.sig = this.signature();
      this.live();
    }

    render() {
      const el = $('sheet');
      if (!this.app.game || !this.tab) { el.innerHTML = ''; return; }
      const top = el.scrollTop, title = this.tab === 'furnace' ? 'furnaceTab' : this.tab;
      el.innerHTML = `<header>${icon(this.tab)}<h2>${t(title)}</h2>${this.tab === 'store' ? `<span class="tick">${icon('clock')}<b data-live="market"></b></span>` : ''}
        <button data-act="close" class="x" aria-label="${t('close')}">×</button></header>` + this['tab_' + this.tab]();
      el.scrollTop = top;
      this.live();
      if (this.tab === 'shop') this.doll(0); else this.paint(0);
    }

    // --- anbar: taxta rəflər ---
    tab_store() {
      const g = this.app.game, s = g.s;
      const ids = Object.keys(s.store).sort((a, b) => ITEMS[b].value - ITEMS[a].value);
      const cols = this.cols = ids.length > 6 && $('sheet').clientWidth > 380 && innerHeight > 460 ? 4 : 3, rows = Math.max(2, Math.ceil(ids.length / cols));
      this.shelf = ids;
      for (const id of this.sel) if (!s.store[id]) this.sel.delete(id); // satılan yeşik seçimdən çıxır
      const trend = id => { const d = Math.round((g.price(id).mult - 1) * 100); return `<i class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'}${Math.abs(d)}%</i>`; };
      const shelves = `<div class="scene shelves" style="height:${(Scenes.TOP + rows * Scenes.ROW) * 2}px;--c:${cols}"><canvas id="pic"></canvas>${ids.map(id =>
        `<button data-act="crate" data-id="${id}" class="crate" aria-pressed="${this.sel.has(id)}" aria-label="${DQ.itemName(id)}">${g.ordered(id) ? icon('order', 'l') : ''}${s.keep[id] ? icon('lock', 'r') : ''}
          <span class="tag" data-live="n:${id}"></span></button>`).join('')}</div>`;
      if (!ids.length) return `<div class="shop">${shelves}<p class="note">${t('storeEmpty')}</p></div>`;
      const sel = [...this.sel], id = sel[0], can = this.picked();
      let info = `<p class="note">${t('pickBox')}</p>`;
      if (sel.length === 1 && ITEMS[id].potion) return `<div class="shop">${shelves}<div class="foot"><div class="deal">${itemIcon(id)}<div class="grow"><b>${DQ.itemName(id)}</b>
          <small>${t('potion_' + ITEMS[id].potion + '_desc')}</small></div></div><button data-act="drink" data-id="${id}" class="wide">${t('drink')} ×${s.store[id]}</button></div></div>`;
      if (sel.length === 1) {
        const each = g.price(id).each, need = g.ordered(id), keep = !!s.keep[id];
        info = `${itemIcon(id)}<div class="grow"><b>${DQ.itemName(id)}</b>
          <small>${each < 10 ? '$' + each.toFixed(1) : DQ.money(each)} ${trend(id)}${need ? ` <span class="held" title="${t('order')}">${icon('order')}${need}</span>` : ''}</small></div>
          ${g.spare(id) >= 10 && !keep ? `<button data-act="sell10" data-id="${id}" class="hold">×10 <b>${DQ.money(each * 10)}</b></button>` : ''}
          <button data-act="keep" data-id="${id}" class="hold${keep ? ' on' : ''}" aria-pressed="${keep}" aria-label="${t(keep ? 'keepOn' : 'keepOff')}" title="${t(keep ? 'keepOn' : 'keepOff')}">${icon(keep ? 'lock' : 'open')}</button>`;
      } else if (sel.length) info = `<div class="grow picks">${sel.map(k => itemIcon(k)).join('')}<b>${t('picked', sel.length)}</b></div><button data-act="clear" class="hold" aria-label="${t('clear')}" title="${t('clear')}">×</button>`;
      return `<div class="shop">${shelves}<div class="foot"><div class="deal">${info}</div>
        <div class="duo"><button data-act="sellall" class="wide${sel.length ? ' flat' : ''}" ${g.sellable() ? '' : 'disabled'}><span>${t('sellAll')}</span><b class="n" data-live="all"></b></button>
          ${sel.length ? `<button data-act="sellsel" class="wide" ${can.length ? '' : 'disabled'}><span>${t('sellPicked')}</span><b class="n" data-live="sel"></b></button>` : ''}</div></div></div>`;
    }
    pic_store(w, h) {
      const st = this.app.game.s.store;
      Scenes.store(w, h, { t: this.clock, boxes: this.shelf.map((id, i) => ({ id, n: st[id] || 0, x: Math.round((i % this.cols + 0.5) * w / this.cols), row: Math.floor(i / this.cols), on: this.sel.has(id) })) });
    }
    coins(ids) { // satılan yeşiklərdən pul sıçrayır
      if (this.tab !== 'store') return;
      const w = $('pic').width / 2;
      for (const id of ids) {
        const i = this.shelf.indexOf(id);
        for (let k = 0; i >= 0 && k < 5; k++) this.bits.push({ k: 'coin', t: -k * 0.03, x: (i % this.cols + 0.5) * w / this.cols + (Math.random() - 0.5) * 20, y: Scenes.TOP + Math.floor(i / this.cols) * Scenes.ROW + 18, vx: (Math.random() - 0.5) * 60, vy: -70 - Math.random() * 50 });
      }
    }

    // Bütün səhnələrin kətanı eynidir: #pic
    paint(dt) {
      const c = $('pic');
      if (!c) return;
      this.clock += dt; this.ping -= dt;
      if (this.pour) this.pouring(dt);
      Scenes.paint(c, (w, h) => {
        this['pic_' + this.tab](w, h, dt);
        this.bits = this.bits.filter(b => Scenes.bit(b, dt, w, h, this.app.game.s.up.furnace));
      });
      if (this.trip && this.trip.t >= 1) this.leave(this.trip.to);
    }

    // Təkmilləşdirmənin göstəricisi: indi → sonra
    upgradeFx(id) {
      const g = this.app.game, lv = g.s.up[id], u = DQ.UPGRADES[id], full = u.max && lv >= u.max;
      const f = {
        power: x => '×' + (x.power < 10 ? x.power.toFixed(1) : DQ.fmt(x.power)), tank: x => x.fuel, cargo: x => x.cargo,
        engine: x => (x.speed / DQ.CPM).toFixed(1), size: x => (x.radius * 2 / DQ.CPM).toFixed(1), magnet: x => (x.magnet / DQ.CPM).toFixed(1),
        light: x => (x.light / DQ.CPM).toFixed(1), armor: x => x.hull, furnace: x => Math.round(x.smelt * 60),
        sonar: x => x.sonar ? x.sonar + 'm' : '—', thermal: x => Math.round(x.heat * 100) + '%',
        recycler: x => Math.round((1 - x.fuelUse) * 100) + '%', drone: x => x.cargo, blast: x => (x.blast * 2 / DQ.CPM).toFixed(1),
      }[id];
      const next = full ? '' : `<i>→</i><strong>${f(DQ.stats(Object.assign({}, g.s.up, { [id]: lv + 1 }), g.s.lv, g.s.prestige))}</strong>`;
      return f(g.st) + next;
    }
    // Seçilən təkmilləşdirmə: adı, indi → sonra və bir düymə
    upgradeBox(id) {
      const g = this.app.game, lv = g.s.up[id], u = DQ.UPGRADES[id], full = u.max && lv >= u.max;
      return `<div class="pick">${icon(id)}<div class="grow"><b>${t('up_' + id)}</b><small>${t('up_' + id + '_d')}</small></div><div class="fx n">${this.upgradeFx(id)}</div></div>
        <button class="wide buy" data-act="buy" data-id="${id}" ${full || !g.canBuy(id) ? 'disabled' : ''}>${full ? t('max')
          : `<span>${t(id === 'furnace' && !lv ? 'build' : 'upgrade')}</span><b class="n">${DQ.money(DQ.upgradeCost(id, lv))}</b>`}</button>`;
    }

    tab_shop() {
      const g = this.app.game, s = g.s;
      const slot = id => {
        const lv = s.up[id], u = DQ.UPGRADES[id], full = u.max && lv >= u.max;
        return `<button data-act="pick" data-id="${id}" class="slot${id === this.pick ? ' on' : ''}${g.canBuy(id) ? ' can' : ''}" aria-pressed="${id === this.pick}" aria-label="${t('up_' + id)}, ${lv}">
          ${icon(id)}<i>${lv}</i><span>${full ? t('max') : DQ.money(DQ.upgradeCost(id, lv))}</span></button>`;
      };
      return `<div class="shop"><div class="rig"><div class="side">${LEFT.map(slot).join('')}</div><div class="bench"><canvas id="doll"></canvas></div><div class="side">${RIGHT.map(slot).join('')}</div></div>
        <div>${this.upgradeBox(this.pick)}${this.fieldKit()}</div><div class="all">${this.heads()}${this.journal()}</div></div>`;
    }

    // Kəşfiyyat dəsti: birinci toxunuş seçib izah edir, ikincisi alır. İzahın yeri həmişə var ki, ikonlar barmağın altından sürüşməsin
    kitCan(id) { const g = this.app.game; return id === 'ammo' ? g.s.money >= DQ.BOMB.price : g.canBuy(id); }
    fieldKit() {
      const g = this.app.game, s = g.s, bomb = DQ.Art.img('tooldynamite', DQ.Art.tool('dynamite')), id = this.kit, have = s.tools.dynamite;
      const full = k => !!DQ.UPGRADES[k].max && s.up[k] >= DQ.UPGRADES[k].max, on = k => (id === k ? ' on' : '') + (id === k && this.armed ? ' arm' : '') + (this.kitNew === k ? ' new' : '') + (this.kitCan(k) ? ' can' : '');
      const slot = k => `<button data-act="kit" data-id="${k}" class="slot${on(k)}" aria-pressed="${id === k}" aria-label="${t('up_' + k)}, ${s.up[k]}. ${full(k) ? t('max') : DQ.money(DQ.upgradeCost(k, s.up[k]))}">
          ${icon(k)}<i>${s.up[k]}</i><span>${id === k && this.armed ? t('kitAgain') : full(k) ? t('max') : DQ.money(DQ.upgradeCost(k, s.up[k]))}</span></button>`;
      const max = id && id !== 'ammo' && full(id), cost = !id || max ? '' : DQ.money(id === 'ammo' ? DQ.BOMB.price : DQ.upgradeCost(id, s.up[id]));
      const info = !id ? `<p class="note">${t('kitHint')}</p>` : `${id === 'ammo' ? bomb : icon(id)}<div class="grow"><b>${id === 'ammo' ? t('dynamite') : t('up_' + id)}</b><small>${id === 'ammo' ? t('tip_dynamite') : t('up_' + id + '_d')}</small></div>
          <div class="cost"><span class="fx n">${id === 'ammo' ? `${have}<i>→</i><strong>${have + DQ.BOMB.pack}</strong>` : this.upgradeFx(id)}</span><b class="${this.kitCan(id) ? '' : 'down'}">${max ? t('max') : cost}</b></div>`;
      return `<h3>${t('fieldKit')}</h3><div class="kit-info" role="status">${info}</div><div class="field-kit">${FIELD_KIT.map(slot).join('')}</div>
        <button class="ammo${on('ammo')}" data-act="kit" data-id="ammo" aria-pressed="${id === 'ammo'}">${bomb}<span>${id === 'ammo' && this.armed ? t('kitAgain') : t('buyDynamite')}</span><i>×${have}</i></button>`;
    }
    tapKit(id) {
      const g = this.app.game, el = $('sheet'), find = () => el.querySelector(`[data-act="kit"][data-id="${id}"]`), y = find().offsetTop - el.scrollTop, held = document.activeElement === find();
      const can = this.kitCan(id);
      if (this.kit === id && this.armed && can) {
        if (id === 'ammo') { g.buyDynamite(); this.app.sound.event({ type: 'bought' }); } else g.buy(id);
        this.kitNew = id; this.armed = false; this.flash = 1;
      } else {
        if (this.kit === id && !can) this.toast(t(id !== 'ammo' && DQ.UPGRADES[id].max && g.s.up[id] >= DQ.UPGRADES[id].max ? 'max' : 'kitPoor'), 'warn');
        this.kit = id; this.armed = can;
      }
      this.dock(); this.render(); this.kitNew = '';
      el.scrollTop = find().offsetTop - y; // ikinci toxunuş eyni ikona düşsün
      if (held) find().focus({ preventScroll: true });
      this.app.save();
    }

    journal() {
      const s = this.app.game.s, sites = ['geode', 'fossil', 'outpost', 'shaft', 'meteor'];
      const known = ORES.filter(o => s.known[o.id]).length, found = sites.filter(id => s.sites[id]).length;
      return `<h3>${icon('journal')} ${t('journal')}</h3><p class="note">${t('journalHint', known, ORES.length, found, sites.length)}</p>
        <div class="journal">${ORES.map(o => `<div class="entry${s.known[o.id] ? '' : ' unknown'}">${s.known[o.id] ? itemIcon(o.id) : icon('lock')}<span>${s.known[o.id] ? DQ.itemName(o.id) : t('undiscovered')}</span></div>`).join('')}</div>
        <div class="journal sites">${sites.map(id => `<div class="entry${s.sites[id] ? '' : ' unknown'}">${s.sites[id] ? icon('journal') : icon('lock')}<span>${s.sites[id] ? t('site_' + id) : t('undiscovered')}</span></div>`).join('')}</div>`;
    }

    // Qazıcının 6 başlığı: açılanlar rəngli, qalanları kölgə, altında lazım olan səviyyə
    heads() {
      const s = this.app.game.s, L = DQ.DRILL_LV, tier = DQ.drillTier(s.lv);
      const xp = (a, b) => { let n = 0; for (let i = a; i < b; i++) n += DQ.xpNeed(i); return n; };
      const next = L[tier + 1], part = next ? (xp(L[tier], s.lv) + s.xp) / xp(L[tier], next) : 1;
      return `<h3>${t('heads')}</h3><p class="note">${t('headsHint')}</p><div class="heads">${L.map((lv, i) =>
        `<div class="${i === tier ? 'now' : i > tier ? 'off' : ''}" title="${t('tier' + i)}">${headIcon(i)}<b>${lv}</b></div>`).join('')}</div>
        <div class="bar big"><div class="fill xp" style="transform:scaleX(${part.toFixed(3)})"></div></div>${this.skins()}`;
    }

    // Xəzinədən çıxan gövdə rəngləri; tapılmayanlar bağlıdır
    skins() {
      const s = this.app.game.s, own = DQ.Drill.LOOKS[DQ.drillTier(s.lv)];
      return `<h3>${t('skins')}</h3><p class="note">${t('skinsHint')}</p><div class="skins">${['', ...Object.keys(DQ.SKINS)].map((id, i) => {
        const c = DQ.SKINS[id] || own, has = !id || s.skins.includes(id), on = s.skin === id;
        return `<button data-act="skin" data-id="${id}" class="${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${t('skins')} ${i + 1}" ${has ? `style="--a:${c.hullL};--b:${c.hull};--c:${c.hullD}"` : 'disabled'}>${has ? '' : icon('lock')}</button>`;
      }).join('')}</div>`;
    }

    // Böyük qazıcı: seçilən ikondan hissəyə xətt gedir, alınandan sonrakı görünüş yanıb-sönür
    doll(dt) {
      const c = $('doll');
      if (!c || !c.clientWidth) return;
      const w = c.clientWidth >> 1, h = c.clientHeight >> 1, g = c.getContext('2d'), s = this.app.game.s, id = this.pick;
      if (c.width !== w * 2 || c.height !== h * 2) { c.width = w * 2; c.height = h * 2; }
      g.setTransform(2, 0, 0, 2, 0, 0); // qazıcı incə, xətlər iri piksellə
      this.clock += dt; this.flash = Math.max(0, this.flash - dt * 2);
      const u = DQ.UPGRADES[id], more = this.clock % 1.2 > 0.5 && !(u.max && s.up[id] >= u.max);
      const up = more ? Object.assign({}, s.up, { [id]: s.up[id] + 1 }) : s.up, cx = w >> 1, cy = (h >> 1) - 2;
      const R = Math.min(6.2 + 0.35 * up.size, w / 11.4), k = R * 4;
      const spr = DQ.Drill.sprite({ tier: DQ.drillTier(s.lv), skin: s.skin, R, face: Math.PI / 2, spin: this.clock * 0.5, open: 1, heat: 0, grow: 1, thrust: id === 'engine', dead: false, time: this.clock, up }, 8);
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, w, h); g.drawImage(Scenes.bench(w, h), 0, 0, w, h);
      g.drawImage(spr, cx - spr.width / 4, cy - spr.height / 4, spr.width / 2, spr.height / 2);

      if (id === 'size') { // enini göstərən ölçü xətti
        const q = Math.round(k * 1.34), y = Math.round(cy + k * 1.34) + 5;
        g.fillStyle = '#f7b63c'; g.fillRect(cx - q, y, q * 2, 1); g.fillRect(cx - q, y - 2, 1, 5); g.fillRect(cx + q - 1, y - 2, 1, 5);
      }
      const left = LEFT.includes(id), side = left ? LEFT : RIGHT, i = side.indexOf(id);
      if (i < 0) return;
      const x0 = left ? 0 : w - 1, y0 = Math.round((i + 0.5) / 4 * h), x1 = Math.round(cx + SPOT[id][0] * k), y1 = Math.round(cy + SPOT[id][1] * k);
      const bend = left ? 7 : w - 8, n = Math.max(Math.abs(x1 - bend), Math.abs(y1 - y0), 1);
      const dot = (x, y, z, col) => { g.fillStyle = col; g.fillRect(x - (z >> 1), y - (z >> 1), z, z); };
      for (const [z, col] of [[3, '#1a100c'], [1, '#ffd25a']]) {
        for (let x = x0; x !== bend; x += left ? 1 : -1) dot(x, y0, z, col);
        for (let j = 0; j <= n; j++) dot(Math.round(bend + (x1 - bend) * j / n), Math.round(y0 + (y1 - y0) * j / n), z, col);
      }
      const z = this.clock % 0.8 < 0.4 ? 7 : 5;
      dot(x1, y1, z + 2, '#1a100c'); dot(x1, y1, z, '#ffd25a'); dot(x1, y1, z - 4, '#fff6df');
      if (this.flash > 0) {
        g.globalAlpha = this.flash; g.strokeStyle = '#fff0b8'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, k * (1.2 + (1 - this.flash) * 0.9), 0, 7); g.stroke(); g.globalAlpha = 1;
      }
    }

    // --- soba: filizə toxun, yuxarıdan düşsün ---
    tab_furnace() {
      const g = this.app.game, s = g.s, now = g.smeltTarget() || ORES.map(o => o.id).filter(id => ITEMS[id + '_i'] && s.store[id]).pop() || 'copper', out = this.ready();
      const scene = `<div class="scene forge"><canvas id="pic"></canvas>${s.up.furnace && out ? `<span class="tag">${itemIcon(out)}<b data-live="n:${out}"></b></span>` : ''}</div>`;
      const recipe = `<div class="recipe">${itemIcon(now)}<b>4</b><i>+</i>${itemIcon('coal')}<b>1</b><i>→</i>${itemIcon(now + '_i')}<b class="up">×${DQ.INGOT_BONUS}</b></div>`;
      if (!s.up.furnace) return `<div class="shop"><div>${scene}</div><div>${recipe}${this.upgradeBox('furnace')}<p class="note">${t('smeltInfo')}</p></div></div>`;
      const ores = this.metals(), can = ores.some(o => g.batches(o.id)), inside = Object.keys(s.fire);
      return `<div class="shop"><div>${scene}
        <div class="split state"><span data-live="state"${can || inside.length ? '' : ' class="why"'}></span><span class="tick">${itemIcon('coal')}<b data-live="n:coal"></b></span></div>
        <div class="feed">${ores.map(o => `<button data-act="throw" data-id="${o.id}" aria-label="${DQ.itemName(o.id)}" ${g.batches(o.id) ? '' : 'disabled'}>${itemIcon(o.id)}<b data-live="ore:${o.id}"></b>${g.ordered(o.id) ? icon('order') : ''}</button>`).join('')}</div>
        <button class="wide" data-act="throwall" ${can ? '' : 'disabled'}>${t('throwAll')}</button>
        ${inside.length ? `<div class="inside"><span>${t('inside')}</span>${inside.map(id => `<button data-act="unload" data-id="${id}" title="${t('takeBack')}" aria-label="${t('takeBack')}: ${DQ.itemName(id)}">${itemIcon(id)}<b data-live="fire:${id}"></b><i>${inside.length > 2 ? '×' : t('takeBack')}</i></button>`).join('')}</div>` : ''}</div>
        <div>${recipe}${this.upgradeBox('furnace')}<p class="note">${t('feedHint')} ${t('smeltInfo')}</p></div></div>`;
    }
    pic_furnace(w, h) {
      const g = this.app.game, f = g.s.fire, on = !!g.smeltTarget(), out = this.ready(), ids = Object.keys(f);
      const all = ids.reduce((a, k) => a + f[k], 0), load = ids.flatMap(k => Array(Math.ceil(f[k] * Math.min(1, 13 / all))).fill(k)).slice(0, 13);
      Scenes.forge(w, h, { lv: g.s.up.furnace, on, t: this.clock, heat: !on ? 0 : g.st.smelt > 4 ? 0.9 + 0.1 * Math.sin(this.clock * 8) : g.smeltT, load, out: out && { id: out, n: g.s.store[out] } });
    }
    toss(id, n) {
      n = this.app.game.load(id, n);
      if (n) { this.drop(id, n); this.refresh = Math.min(this.refresh, 0.05); this.live(); }
      return n;
    }
    drop(id, n) {
      const a = this.bits.length;
      for (let i = 0; i < Math.min(8, n * 2) && a + i < 50; i++) this.bits.push({ k: 'ore', id: i % 4 === 3 ? 'coal' : id, t: -(a + i) * 0.03, dx: Math.random() * 22 - 11 });
      this.app.sound.event({ type: 'throw' });
    }
    pouring(dt) {
      const p = this.pour;
      p.t -= dt;
      if (p.t > 0) return;
      p.t = 0.09; p.n++;
      if (!this.toss(p.id, Math.ceil(Math.pow(1.1, p.n)))) { this.pour = null; this.app.save(); }
    }

    // --- kvota: şaxta xəritəsi ---
    tab_quota() {
      const g = this.app.game, s = g.s, list = g.quotaList(), top = s.maxLayer;
      const can = !s.quotaDone && list.some(q => q.have > 0 && q.done < q.need);
      const part = list.reduce((a, q) => a + q.done, 0) / list.reduce((a, q) => a + q.need, 0);
      let rows = '';
      for (let i = 0; i <= Math.max(3, top + 2); i++) {
        const here = i === s.layer, next = i === top + 1, name = `<b>${i + 1}. ${DQ.layerName(i)}</b>`;
        rows += `<div class="lay${here ? ' here' : next ? ' next' : i > top ? ' far' : ''}" data-i="${i}"><div class="grow">${name}${here ? `<em>${t('here')}</em>` : ''}${next && !s.quotaDone ? `<div class="asks">${list.map(q => {
          const give = Math.min(q.have, q.need - q.done);
          return `<span class="${q.done >= q.need ? 'ok' : ''}" title="${DQ.itemName(q.id)}">${itemIcon(q.id)}${q.done}/${q.need}${give > 0 ? `<i class="up">+${give}</i>` : ''}</span>`;
        }).join('')}</div>` : ''}</div>${i <= top ? `<button class="go flat" data-act="travel" data-id="${i}">${t(here ? 'renew' : 'travel')}</button>` : icon(next && s.quotaDone ? 'open' : 'lock')}</div>`;
      }

      return `<div class="shop"><div class="scene map"><canvas id="pic"></canvas>${rows}</div>
        <div class="foot"><p class="note">${t(s.quotaDone ? 'quotaOk' : 'quotaInfo')} ${t('renewInfo')}</p>${s.quotaDone ? `<button class="wide" data-act="travel" data-id="${top + 1}">${t('descend')}</button>`
          : `<div class="give"><div class="grow"><b>${Math.floor(part * 100)}%</b><div class="bar big"><div class="fill" style="transform:scaleX(${part.toFixed(3)})"></div></div></div><button class="wide" data-act="deliver" ${can ? '' : 'disabled'}>${t('deliver')}</button></div>`}</div></div>`;
    }

    tab_expedition() {
      const e = this.app.game.s.expedition, g = this.app.game;
      const marks = [5, 4, 3, 2, 1].map(n => `<b class="${e.active && n <= e.multiplier ? 'on' : ''}">×${n}</b>`).join('');
      const perks = e.powers.length ? `<div class="perks" aria-label="${t('expeditionPowers')}">${e.powers.map(id => `<div class="on" title="${t('expPower_' + id)}">${icon(id)}</div>`).join('')}</div>` : '';
      return `<div class="shop"><div><div class="scene trek"><canvas id="pic"></canvas><div class="marks" aria-label="${t('expeditionPay')}: ×${e.multiplier}">${marks}</div>
        ${e.active ? `<span class="tag" title="${t('expeditionDepth')}">▼ ${e.depth}</span>` : ''}</div></div>
        <div>${perks}<p class="note">${t(e.active ? 'expeditionActive' : 'expeditionInfo')}</p>
        <button class="wide" data-act="${e.active ? 'returnExpedition' : 'startExpedition'}" ${g.docked ? '' : 'disabled'}>${t(e.active ? 'returnExpedition' : 'startExpedition')}</button></div></div>`;
    }
    pic_expedition(w, h) {
      const s = this.app.game.s, e = s.expedition;
      Scenes.trek(w, h, { t: this.clock, on: e.active, depth: e.depth, drill: { tier: DQ.drillTier(s.lv), skin: s.skin, up: s.up } });
    }

    tab_town() {
      const g = this.app.game, s = g.s, n = s.town.houses, cost = (n + 1) * 400, SKILL = ['power', 'cargo', 'armor', 'fuel', 'magnet'], ore = { copper: 20, iron: 10 };
      const perks = SKILL.map((id, i) => `<div class="${i < n ? 'on' : i === n ? 'next' : ''}" title="${t('skill_' + id)}" aria-label="${t('skill_' + id)}">${DQ.Art.img('folk' + i, DQ.Art.folk(i, 0))}${icon(id === 'fuel' ? 'tank' : id)}</div>`).join(''); // hər sakin öz bacarığını gətirir
      const asks = Object.keys(ore).map(id => `<span class="${(s.store[id] || 0) >= ore[id] ? 'ok' : ''}">${itemIcon(id)}${Math.min(ore[id], s.store[id] || 0)}/${ore[id]}</span>`).join('');
      const can = g.docked && s.money >= cost && Object.keys(ore).every(id => (s.store[id] || 0) >= ore[id]);
      return `<div class="shop"><div><div class="scene hamlet"><canvas id="pic"></canvas></div></div>
        <div><div class="perks">${perks}</div>
        ${n < 5 ? `<div class="split needs"><span>${t('skill_' + SKILL[n])}</span><div class="asks">${asks}</div></div>
        <button class="wide buy" data-act="buildHouse" ${can ? '' : 'disabled'}><span>${t('buildHouse')}</span><b class="n">${DQ.money(cost)}</b></button>` : `<p class="note">${t('townMax')}</p>`}
        ${n ? '' : `<p class="note">${t('townInfo')}</p>`}</div></div>`;
    }
    pic_town(w, h) { Scenes.town(w, h, { t: this.clock, n: this.app.game.s.town.houses }); }

    pic_quota(w, h, dt) {
      const s = this.app.game.s, trip = this.trip, half = v => Math.round(v / 2);
      const rows = [...document.querySelectorAll('.lay')].map(e => {
        const i = +e.dataset.i, open = i <= s.maxLayer || (i === s.maxLayer + 1 && s.quotaDone), y = half(e.offsetTop);
        return { i, y, h: half(e.offsetTop + e.offsetHeight) - y, open, dim: i === s.layer ? 0.85 : open ? 0.6 : i === s.maxLayer + 1 ? 0.45 : 0.25 };
      });
      const mid = i => { const r = rows.find(q => q.i === i); return r ? r.y + r.h / 2 : -20; };
      const shut = rows.find(r => !r.open), from = mid(s.layer);
      let y = from + Math.sin(this.clock * 1.6) * 3, face = Math.PI / 2;
      if (trip) {
        trip.t += dt / 0.9;
        const k = Math.min(1, trip.t), to = mid(trip.to);
        y = from + (to - from) * k * k * (3 - 2 * k);
        if (to < from) face = -Math.PI / 2;
      }
      Scenes.map(w, h, { rows, seal: shut ? shut.y : null, t: this.clock, drill: { y, face, go: !!trip, tier: DQ.drillTier(s.lv), skin: s.skin, up: s.up } });
    }
    // Əvvəl xəritədə lift gedir, sonra qat dəyişir
    travel(i) {
      if (this.trip) return;
      if (i === this.app.game.s.layer || DQ.calm()) return this.leave(i);
      this.trip = { to: i, t: 0 };
      this.app.sound.event({ type: 'lift' });
    }
    leave(i) { this.app.game.goLayer(i); this.open(null); this.app.save(); }

    // Ayarlar yenidən çəkilir; sürüşdürülən yer və seçili düymə itməsin
    panel() {
      const inMenu = !!this.app.menu.page, box = $(inMenu ? 'menu' : 'modal'), scroll = () => inMenu ? box : box.querySelector('.card') || box;
      const f = document.activeElement, d = f && f.dataset || {}, y = scroll().scrollTop;
      if (inMenu) this.app.menu.render(); else this.modal();
      scroll().scrollTop = y;
      const same = d.act && [...box.querySelectorAll('[data-act]')].find(b => b.dataset.act === d.act && b.dataset.id === d.id);
      if (same) same.focus({ preventScroll: true });
    }
    // Səs pultunun canlı göstəricisi
    scope() {
      const c = $('scope'), a = this.app.sound.scope;
      if (!c || !a || DQ.calm()) return;
      const g = c.getContext('2d'), W = c.width, H = c.height, d = this.bins || (this.bins = new Uint8Array(a.frequencyBinCount));
      a.getByteFrequencyData(d); g.clearRect(0, 0, W, H);
      for (let x = 0, i = 0; x < W; x += 4, i++) {
        const n = W / 4, lo = Math.floor(Math.pow(150, i / n)), hi = Math.max(lo + 1, Math.floor(Math.pow(150, (i + 1) / n)));
        let v = 0; for (let k = lo; k < hi; k++) v = Math.max(v, d[k]);
        for (let y = 0, k = Math.round(v / 255 * H / 3); y < k; y++) { g.fillStyle = y * 3 > H * 0.75 ? '#ff6a4a' : y * 3 > H * 0.5 ? '#ffc66e' : '#8fd05a'; g.fillRect(x, H - 2 - y * 3, 3, 2); }
      }
    }
    modal() {
      const m = $('modal'), on = this.app.paused && !this.app.menu.page;
      m.hidden = !on;
      if (on && this.app.window === 'gift') {
        m.innerHTML = this.giftCard();
        DQ.flower($('flower'), this.app.game.s.daily, 58);
        return;
      }
      m.innerHTML = on ? `<div class="card settings-card" role="dialog" aria-label="${t('settings')}"><h2>${t('settings')}</h2>
        ${this.settingsRows()}
        ${!this.app.game.docked ? `<button id="returnhome" class="return-home" data-act="returnHome">${icon('home')}<span>${t('rescue')}</span></button>` : ''}
        <button class="wide" data-act="resume">${t('resume')}</button>
        <button class="wide flat" data-act="mainmenu">${t('mainMenu')}</button></div>` : '';
    }

    // Giriş hədiyyələri: 7 günlük taxta, altında günün tapşırığı
    giftCard() {
      const g = this.app.game, s = g.s, { Art } = DQ, ready = g.giftsReady(), d = s.daily, goal = d.id === 'sell' ? DQ.money : String;
      const day = (_, i) => {
        const q = g.giftOf(i), last = i === DQ.GIFTS.length - 1, got = s.gift.got.includes(i), can = ready.includes(i), id = q.potion && DQ.POTIONS[q.potion].id;
        const pic = last ? Art.img('present', Art.present()) : q.money ? Art.img('coins' + (i > 2 ? 1 : 0), Art.coins(i > 2 ? 1 : 0)) : q.dynamite ? Art.img('tooldynamite', Art.tool('dynamite')) : Art.img(id, Art.potion(q.potion), 'pot');
        const what = [q.money && DQ.money(q.money), q.dynamite && `${t('dynamite')} ×${q.dynamite}`, id && DQ.itemName(id), q.skins.length && t('c_skin')].filter(Boolean).join(', ');
        const tag = last ? '' : q.money ? DQ.money(q.money) : q.dynamite ? '×' + q.dynamite : '×1';
        return `<button data-act="gift" data-id="${i}" class="day${last ? ' last' : ''}${got ? ' got' : can ? ' ready' : ''}${this.took.includes(i) ? ' new' : ''}" ${can ? '' : 'disabled'} aria-label="${t('giftDay', i + 1)}: ${what}${got ? ' ✓' : ''}" title="${what}">
          <small>${i + 1}</small>${pic}${last ? `<span>${DQ.money(q.money)}<br>+ ${itemIcon(id)}${q.skins.length ? headIcon(DQ.drillTier(s.lv), q.skins[0]) : ''}</span>` : `<b>${tag}</b>`}</button>`;
      };
      const pay = DQ.money(g.dailyPay(d.complete ? d.streak : d.streak + 1));
      return `<div class="card gift-card" role="dialog" aria-label="${t('gifts')}"><header><h2>${t('gifts')}</h2><button class="x" data-act="resume" aria-label="${t('close')}">×</button></header>
        <div class="week">${DQ.GIFTS.map(day).join('')}</div>
        ${ready.length ? `<button class="wide" data-act="gift">${ready.length > 1 ? t('giftAll', ready.length) : t('giftTake')}</button>` : `<button class="wide flat" data-act="resume">${t('resume')}</button>`}
        <p class="note">${ready.length ? t('giftNote') : t('giftNext')}</p>
        <div class="quest${d.complete ? ' done' : ''}"><canvas id="flower"></canvas><div class="grow"><small>${t('dailyTask')}</small><b>${t('daily_' + d.id)}</b>
          <div class="bar"><div class="fill" style="transform:scaleX(${d.progress / d.goal})"></div></div></div><span><b>+${pay}</b><small>${d.complete ? '✓' : goal(d.progress) + '/' + goal(d.goal)}</small></span></div></div>`;
    }

    // Menyuda siyahılar ayrıca səhifədə açılır, oyunda isə adi seçimdir
    settingsRows(inMenu) {
      const s = this.app.set;
      const name = (i, key) => `<span class="name">${icon(i)}${t(key)}</span>`;
      const range = (key, v, label, lo = 0) => `<input type="range" name="${key}" min="${lo}" max="${lo ? -lo : 100}" value="${v}" style="${span(v, lo)}" aria-label="${label}">`;
      const slider = (i, key) => { const v = Math.round(s[key] * 100); return `<label class="vol">${name(i, key)}${range(key, v, t(key))}<output>${shown(v, 0)}</output></label>`; };
      const eq = key => `<label class="vol"><span class="name">${t(key)}</span>${range(key, s[key], t(key), -12)}<output>${shown(s[key], -12)}</output></label>`;
      const FACE = { drill: () => headIcon(DQ.drillTier(this.app.game.s.lv), this.app.game.s.skin), fx: () => icon('chest'), boss: () => DQ.Art.img('faceworm', DQ.bossFace('worm')), nature: () => icon('bird'), alert: () => icon('bell') };
      const fader = id => { const v = Math.round(s.mix[id] * 100); return `<div class="fader"><output>${shown(v, 0)}</output><div>${range('mix.' + id, v, t('ch_' + id))}</div>${FACE[id]()}<small>${t('ch_' + id)}</small></div>`; };
      const flip = (i, id, key) => `<label>${name(i, key)}<button type="button" data-act="flip" data-id="${id}" class="switch${s[id] ? ' on' : ''}" role="switch" aria-checked="${s[id]}" aria-label="${t(key)}"><i></i></button></label>`;
      const pick = (i, key, list, now, label) => `<label>${name(i, key)}${inMenu ? `<button class="pickl" type="button" data-go="${key}s">${label(now)}</button>`
        : `<select name="${key}">${list.map(v => `<option value="${v}"${v === now ? ' selected' : ''}>${label(v)}</option>`).join('')}</select>`}</label>`;
      const tabs = [['sound', 'soundTab', 'sound'], ['game', 'gameTab', 'game'], ['promo', 'promo', 'ticket']];
      const active = this.settingsSection || 'sound';
      const nav = `<nav class="settings-tabs" aria-label="${t('settings')}">${tabs.map(([id, key, i]) => `<button type="button" data-act="settingsSection" data-id="${id}" class="${active === id ? 'on' : ''}" aria-pressed="${active === id}">${icon(i)}<span>${t(key)}</span></button>`).join('')}</nav>`;
      let content;
      if (active === 'game') {
        content = `${pick('globe', 'lang', DQ.LANGS, DQ.lang, v => DQ.LANG_NAMES[v])}
          <div class="split"><span>${t('dayTime')}</span><em>${t('d_' + s.day)}</em></div>
          <div class="seg">${DAYS.map(d => `<button data-act="day" data-id="${d}" class="${s.day === d ? 'on' : ''}" aria-pressed="${s.day === d}" aria-label="${t('d_' + d)}" title="${t('d_' + d)}">${icon('d_' + d)}</button>`).join('')}</div>
          ${navigator.vibrate ? flip('vibro', 'vibro', 'vibro') : ''}${flip('shake', 'shake', 'shake')}${flip('calm', 'calm', 'lessMotion')}
          <button type="button" class="more" data-act="guide">${icon('hand')}<span>${t('guideAgain')}</span></button>
          <p class="note">${t('help')}</p>`;
      } else if (active === 'promo') {
        content = `<form class="promo"><label for="promo">${t('promo')}</label>
          <div><input id="promo" name="promo" type="text" placeholder="${t('promoHint')}" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
          <button>${t('promoGo')}</button></div><p id="promobad" role="alert"></p></form>`;
      } else {
        content = `${slider('sound', 'master')}${slider('music', 'music')}${slider('shop', 'sfx')}${pick('music', 'song', DQ.SONG_LIST, s.song, v => t('song_' + v))}
          <button type="button" class="more" data-act="mixer" aria-expanded="${!!this.mixer}">${icon('mixer')}<span>${t('mixer')}</span><i></i></button>`;
        if (this.mixer) content += `<div class="desk">${DQ.calm() ? '' : '<canvas id="scope" width="256" height="30" aria-hidden="true"></canvas>'}<div class="faders">${DQ.CHANNELS.map(fader).join('')}</div></div>
          ${eq('bass')}${eq('treble')}${flip('d_night', 'night', 'nightMode')}<p class="note">${t('nightHint')}</p>
          <button type="button" class="wide flat" data-act="soundreset">${t('soundReset')}</button>`;
      }
      return `${nav}<div class="settings-content">${content}</div>`;
    }

    toast(msg, kind) {
      const box = $('toasts'), d = document.createElement('div');
      d.className = 'toast ' + (kind || ''); d.textContent = msg;
      box.appendChild(d);
      while (box.children.length > 3) box.firstChild.remove();
      setTimeout(() => d.remove(), 3200);
    }
    banner(a, b) {
      const e = $('banner');
      e.innerHTML = '<small></small><b></b>';
      e.firstChild.textContent = a; e.lastChild.textContent = b;
      e.classList.remove('play'); void e.offsetWidth; e.classList.add('play');
    }

    event(e) {
      const g = this.app.game;
      if (e.type === 'full') this.toast(t('e_full'), 'warn');
      else if (e.type === 'lowfuel') this.toast(t('e_low'), 'warn');
      else if (e.type === 'sealed') this.toast(t('e_sealed'), 'warn');
      else if (e.type === 'dock' && e.a) this.toast(t('e_dock', e.a));
      else if (e.type === 'sold') this.toast(t('e_sold', DQ.money(e.a)), 'good');
      else if (e.type === 'delivered') this.toast(t('e_delivered', e.a));
      else if (e.type === 'quota') this.toast(t('e_quota'), 'good');
      else if (e.type === 'won') this.toast(t('e_won'), 'good');
      else if (e.type === 'prestige') this.toast(t('e_prestige', e.a), 'good');
      else if (e.type === 'home' && e.a === 'dead') this.toast(t('e_dead'), 'warn');
      else if (e.type === 'home' && e.a === 'rescue') this.toast(t('e_rescue', e.b), 'warn');
      else if (e.type === 'level' && DQ.drillTier(e.a) > DQ.drillTier(e.a - 1) && ![10, 20, 30].includes(e.a)) this.banner(t('e_evolve', e.a), t('tier' + DQ.drillTier(e.a)));
      else if (e.type === 'order') this.toast(t('e_order', DQ.guestName(e.a)));
      else if (e.type === 'orderdone') this.toast(t('e_orderdone', DQ.money(e.a)), 'good');
      else if (e.type === 'orderlate') this.toast(t('e_orderlate', DQ.guestName(e.a)), 'warn');
      else if (e.type === 'potionused') this.toast(t('potion_used', t('potion_' + e.a)), 'good');
      else if (e.type === 'potiondrop') this.toast(t('potion_found', t('potion_' + e.a)), 'good');
      else if (e.type === 'sonar') this.toast(t('e_sonar', e.a), 'good');
      else if (e.type === 'site') this.toast(t('e_site', t('site_' + e.a)), 'good');
      else if (e.type === 'event') {
        if (e.a === 'tremor') this.app.view.shake = 5;
        this.toast(t('e_event_' + e.a), 'good');
      }
      else if (e.type === 'expeditionstart') this.toast(t('e_expeditionstart'), 'good');
      else if (e.type === 'expeditionreturn') this.toast(t('e_expeditionreturn', DQ.money(e.a)), 'good');
      else if (e.type === 'expeditionlost') this.toast(t('e_expeditionlost'), 'warn');
      else if (e.type === 'hose' && e.a < 0) this.toast(t('e_hoselost'), 'warn');
      else if (e.type === 'monsterlava') this.toast(t('e_monsterlava'), 'good');
      else if (e.type === 'monstergone') this.toast(t('e_monstergone'), 'good');
      else if (e.type === 'resident') this.toast(t('e_resident', e.a), 'good');
      else if (e.type === 'chest' && e.d !== 'rare') this.banner(t('chest'), e.a === 'money' ? '+' + DQ.money(e.b) : e.a === 'potion' ? t('c_potion', DQ.itemName(e.b)) : t('c_' + e.a, e.b));
      else if (e.type === 'gift' && e.b) this.toast(t('giftAuto', [e.a.money && DQ.money(e.a.money), e.a.dynamite && t('dynamite') + ' ×' + e.a.dynamite, ...e.a.potions.map(DQ.itemName), e.a.skin && t('c_skin')].filter(Boolean).join(', ')), 'good');
      else if (e.type === 'promo') { this.banner('+$' + e.a, e.b); this.app.save(); }
      else if (e.type === 'smelted' && this.tab === 'furnace' && this.ping <= 0) {
        this.ping = 0.25;
        this.bits.push({ k: 'ingot', id: e.b, t: 0 });
        this.app.sound.event({ type: 'ingot' });
      }
      if (['dock', 'home', 'layer'].includes(e.type) && g.docked) { this.dock(); this.render(); }
    }
  }
  DQ.UI = UI;
})(globalThis.DQ = globalThis.DQ || {});
