// Bütün səslər WebAudio ilə yerindəcə yaradılır, fayl yoxdur.
(function (DQ) {
  'use strict';

  class Sound {
    constructor() { this.ctx = null; this.sfx = 0.7; this.music = 0.4; this.combo = 0; this.comboT = 0; this.energy = 0; this.nature = 2; }

    // Brauzer səsə yalnız ilk toxunuşdan sonra icazə verir
    unlock() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = this.ctx = new AC();
      this.out = c.createGain(); this.out.connect(c.destination);
      this.mus = c.createGain(); this.mus.connect(c.destination);

      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      this.score = new DQ.Music(c, this.mus);
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      this.band = c.createBiquadFilter(); this.band.type = 'bandpass'; this.band.frequency.value = 500; this.band.Q.value = 0.8;
      this.digGain = c.createGain(); this.digGain.gain.value = 0;
      src.connect(this.band).connect(this.digGain).connect(this.out); src.start();

      this.eng = c.createOscillator(); this.eng.type = 'triangle'; this.eng.frequency.value = 48;
      this.engGain = c.createGain(); this.engGain.gain.value = 0;
      this.eng.connect(this.engGain).connect(this.out); this.eng.start();
      this.volumes();
    }

    volumes() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.out.gain.setTargetAtTime(this.sfx, t, 0.03);
      this.mus.gain.setTargetAtTime(this.music * 0.5, t, 0.1);
    }

    pause(on) { if (this.ctx) { if (on) this.ctx.suspend(); else this.ctx.resume(); } }

    tone(f, dur, type, vol, slide, delay) {
      if (!this.ctx) return;
      const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
    }
    hiss(dur, freq, vol) {
      if (!this.ctx) return;
      const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur);
    }

    // Açıq çalan mahnı; keçid zamanı və musiqi bağlı olanda null
    get playing() { const m = this.score; return m && this.music > 0 && m.id === m.want ? m.id : null; }

    // now: { song: seçilmiş mahnı və ya 'auto', menu, day }
    frame(game, dt, active, now) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime, hard = Math.min(9, game.digHard);
      const speed = Math.hypot(game.vx, game.vy);
      this.digGain.gain.setTargetAtTime(active ? game.dig * (0.1 + hard * 0.012) : 0, t, 0.04);
      this.band.frequency.setTargetAtTime(340 + hard * 210, t, 0.05);
      this.engGain.gain.setTargetAtTime(active && game.s.fuel > 0 ? 0.03 + Math.min(0.05, speed * 0.0018) : 0, t, 0.08);
      this.eng.frequency.setTargetAtTime(44 + speed * 0.9 + game.dig * 14, t, 0.08);
      this.comboT -= dt; if (this.comboT < 0) this.combo = 0;
      if (active) this.ambient(game, dt, now.day);

      const s = game.s, m = this.score, dig = active ? game.dig : 0;
      this.energy += (dig - this.energy) * Math.min(1, dt * (dig > this.energy ? 2 : 0.5)); // tez qızışır, yavaş sakitləşir
      m.want = now.song !== 'auto' ? now.song : now.menu ? 'menu' : s.song || DQ.nextSong(s.layer);
      if (this.music <= 0) return;
      m.mix({
        menu: !active, home: game.docked, energy: this.energy, water: active && game.inWater, boost: active && s.boost,
        danger: active && !game.docked && (s.fuel < game.st.fuel * 0.15 || s.hull < game.st.hull * 0.4),
      });
      m.tick(t);
    }

    // Ətrafın öz səsi: evdə gündüz quş, gecə cırcırama; şaxtada damcı, isti qatda gurultu
    ambient(game, dt, day) {
      this.nature -= dt;
      if (this.nature > 0) return;
      const r = Math.random;
      if (game.docked && (day < 0.2 || day > 0.8)) {
        for (let i = 0; i < 4; i++) this.tone(4100, 0.035, 'sine', 0.02, 0, i * 0.055);
        this.nature = 0.9 + r() * 1.6;
      } else if (game.docked) {
        const f = 2100 + r() * 1300, n = 2 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) this.tone(f * (1 + r() * 0.25), 0.09, 'sine', 0.025, i % 2 ? 0.75 : 1.3, i * 0.13);
        this.nature = 2.5 + r() * 5;
      } else if (game.s.layer > 2 && r() < 0.5) {
        this.hiss(0.95, 85, 0.3); this.nature = 3 + r() * 5;
      } else {
        const f = 800 + r() * 700;
        [0.04, 0.018, 0.008].forEach((v, i) => this.tone(f, 0.08, 'sine', v, 1.7, i * 0.17)); // damcı və əks-sədası
        this.nature = 2.5 + r() * 6;
      }
    }

    // Çalan mahnının tonunda ardıcıl səslər: pillələr, uzunluq, dalğa, səs, aralıq, gecikmə, oktava
    run(degs, dur, type, vol, gap, delay = 0, oct = 1) { degs.forEach((d, i) => this.tone(this.score.hz(d, oct), dur, type, vol, 0, delay + i * gap)); }

    event(e) {
      if (!this.ctx) return;
      switch (e.type) {
        case 'pickup': { // ardıcıl yığanda səslər mahnının qammasında yuxarı qalxır
          this.combo = Math.min(20, this.combo + 1); this.comboT = 0.5;
          if (this.combo % 2) this.tone(this.score.penta((this.combo >> 1) + (e.b > 5 ? 2 : 0)), 0.07, 'square', 0.035);
          break;
        }
        case 'level':
          if (DQ.drillTier(e.a) > DQ.drillTier(e.a - 1)) { // təkamül: metal şaqqıltısı və yüksələn akkord
            this.hiss(0.5, 2600, 0.25); this.tone(140, 0.5, 'sawtooth', 0.1, 4);
            this.run([0, 4, 7, 9, 11, 14], 0.4, 'square', 0.06, 0.08, 0.15, 0);
            break;
          }
          this.run([0, 2, 4, 7], 0.22, 'square', 0.07, 0.07); break;
        case 'unlock': this.hiss(0.35, 1900, 0.3); this.run([0, 4, 7, 11, 14], 0.3, 'triangle', 0.11, 0.08, 0.05, 1); break;
        case 'sold': this.run([0, 2, 4, 7, 9], 0.12, 'triangle', 0.12, 0.045); break;
        case 'bought': this.tone(220, 0.16, 'sawtooth', 0.07, 2.6); this.run([7], 0.2, 'triangle', 0.1, 0, 0.1); break;
        case 'quota': case 'won': this.run([0, 2, 4, 7, 9, 11], 0.4, 'triangle', 0.12, 0.1, 0, 0); break;
        case 'prestige': this.run([0, 4, 7, 11, 14, 19], 0.36, 'triangle', 0.13, 0.09, 0, 1); break;
        case 'promo': this.run([0, 2, 4, 7, 9, 11, 14], 0.3, 'square', 0.06, 0.07); break;
        case 'rocket': this.tone(500, 0.5, 'sine', 0.05, 3.2); break;
        case 'firework': this.hiss(0.8, 420, 0.4); this.tone(110, 0.35, 'triangle', 0.2, 0.4); this.hiss(0.5, 5200, 0.06); break;
        case 'order': this.run([4, 7], 0.2, 'triangle', 0.1, 0.14); break;
        case 'orderwarning': this.tone(880, 0.16, 'square', 0.09); this.tone(660, 0.2, 'square', 0.09, 0, 0.2); break;
        case 'orderdone': this.run([0, 2, 4, 7, 9], 0.16, 'triangle', 0.12, 0.06); break;
        case 'orderlate': this.tone(300, 0.25, 'triangle', 0.08, 0.6); break;
        case 'lavaclose': this.tone(520, 0.16, 'square', 0.1, 0.65); this.tone(360, 0.2, 'square', 0.09, 0.65, 0.2); break;
        case 'chest':
          if (e.d === 'rare') { this.hiss(0.45, 1600, 0.35); this.run([0, 4, 7, 11, 14, 19], 0.42, 'triangle', 0.1, 0.08, 0.08, 1); }
          else if (e.d === 'uncommon') { this.hiss(0.3, 1200, 0.25); this.run([0, 3, 7, 10], 0.3, 'square', 0.07, 0.08); }
          else { this.hiss(0.25, 900, 0.2); this.run([0, 2, 4, 6, 8, 11], 0.35, 'square', 0.05, 0.07, 0.1); }
          break;
        case 'sonar': this.tone(620, 0.32, 'sine', 0.06, 2.4); this.tone(930, 0.2, 'triangle', 0.035, 1.4, 0.08); break;
        case 'site': this.run([0, 4, 7, 11], 0.26, 'triangle', 0.08, 0.07); break;
        case 'event':
          if (e.a === 'tremor') { this.hiss(0.7, 120, 0.35); this.tone(72, 0.8, 'sawtooth', 0.12, 0.55); }
          else this.run([0, 3, 5, 7], 0.22, 'sine', 0.07, 0.08);
          break;
        case 'throw': this.tone(150 + Math.random() * 60, 0.09, 'triangle', 0.12, 0.5, 0.2); this.hiss(0.25, 900, 0.06); break;
        case 'blast': { const k = Math.min(1.6, (e.c || 6) / 9); this.hiss(0.7 + k * 0.4, 150, 0.4 + k * 0.25); this.hiss(0.25, 2400, 0.2); this.tone(95 - k * 20, 0.6 + k * 0.3, 'sawtooth', 0.16 + k * 0.06, 0.3); break; }
        case 'bomb': this.hiss(0.3, 3600, 0.1); this.tone(300, 0.16, 'triangle', 0.08, 0.5); break;
        case 'thud': this.tone(95, 0.12, 'triangle', 0.2, 0.5); break;
        case 'fuse': if (e.a > 0) this.tone(e.a <= 2 ? 1320 : 880, 0.07, 'square', 0.05); break; // son iki saniyə daha nazik
        case 'hose': if (e.a > 0) { this.hiss(0.6, 620, 0.2); this.tone(180, 0.2, 'triangle', 0.08, 1.8); } else this.tone(240, 0.16, 'triangle', 0.08, 0.5); break;
        case 'step': this.hiss(0.05, 700 + Math.random() * 300, 0.09); break;
        case 'undock': this.tone(130, 0.14, 'square', 0.06, 0.6); this.hiss(0.3, 420, 0.16); break;
        case 'monsterwake': this.tone(58, 1.1, 'sawtooth', 0.2, 0.45); this.tone(61, 1.1, 'sawtooth', 0.12, 0.5); this.hiss(0.9, 220, 0.4); break;
        case 'monsterhit': this.tone(90, 0.3, 'square', 0.16, 0.4); this.hiss(0.35, 900, 0.3); break;
        case 'monsterlava': this.hiss(0.9, 1800, 0.3); this.tone(420, 0.9, 'sawtooth', 0.12, 0.12); break;
        case 'bosswind': this.tone(150, 0.5, 'sawtooth', 0.1, 2.4); this.tone(1100, 0.08, 'square', 0.05); this.tone(1100, 0.08, 'square', 0.05, 0, 0.16); break;
        case 'bossdash': this.hiss(0.45, 420, 0.32); this.tone(210, 0.4, 'sawtooth', 0.1, 0.3); break;
        case 'bosstired': this.tone(240, 0.5, 'triangle', 0.09, 0.45); this.tone(1240, 0.14, 'sine', 0.05, 1.3, 0.1); break;
        case 'bosshit': if (e.d) { this.hiss(0.08, 2600, 0.12); this.tone(300 + Math.random() * 120, 0.1, 'square', 0.07, 0.6); } else this.tone(1500 + Math.random() * 500, 0.05, 'square', 0.03, 0.6); break;
        case 'bossroar': this.tone(96, 0.9, 'sawtooth', 0.2, 0.5); this.tone(103, 0.9, 'sawtooth', 0.12, 0.55); this.hiss(0.6, 380, 0.3); break;
        case 'bossgulp': this.tone(180, 0.2, 'sine', 0.16, 0.45); break;
        case 'bossdying': this.tone(170, 1.6, 'sawtooth', 0.15, 0.22); for (let i = 0; i < 6; i++) this.tone(120 + i * 14, 0.16, 'square', 0.08, 0.4, i * 0.26); this.hiss(1.5, 300, 0.24); break;
        case 'bossdown': this.hiss(1, 170, 0.6); this.tone(80, 0.8, 'sawtooth', 0.2, 0.3); this.run([0, 4, 7, 11, 14, 19], 0.45, 'triangle', 0.13, 0.1, 0.15, 1); break;
        case 'spit': if (e.a === 'wolf') { this.hiss(0.3, 4200, 0.16); this.tone(1300, 0.2, 'triangle', 0.06, 0.5); } else if (e.a === 'beetle') this.hiss(0.5, 700, 0.3); else this.tone(620, 0.35, 'sawtooth', 0.07, 0.3); break;
        case 'shothit': this.hiss(0.2, 1500, 0.22); this.tone(180, 0.16, 'square', 0.1, 0.5); break;
        case 'monstergone': this.tone(90, 0.8, 'sawtooth', 0.06, 0.5); break;
        case 'rareore': this.hiss(0.3, 5200, 0.08); this.run([0, 4, 7, 11, 14], 0.35, 'triangle', 0.1, 0.07, 0, 2); break;
        case 'multiplier': this.run([0, 4, 7], 0.18, 'square', 0.06, 0.06); break;
        case 'expeditionpower': this.run([0, 7, 12], 0.26, 'triangle', 0.1, 0.08); break;
        case 'daily': this.run([0, 2, 4, 7, 9, 12, 14], 0.28, 'triangle', 0.09, 0.08, 0.5); break;
        case 'resident': for (let i = 0; i < 6; i++) this.tone(260 + (i % 2) * 60, 0.05, 'square', 0.06, 0.6, i * 0.35); break; // çəkic
        case 'ingot': this.tone(this.score.hz(4 + Math.floor(Math.random() * 3), 2), 0.18, 'sine', 0.06); break;
        case 'lift': this.tone(150, 0.8, 'triangle', 0.09, 0.6); this.hiss(0.7, 480, 0.06); break;
        case 'landed': this.tone(170, 0.12, 'triangle', 0.1, 0.6); this.hiss(0.22, 1500, 0.06); break;
        case 'delivered': this.tone(520, 0.12, 'triangle', 0.1, 1.4); break;
        case 'dock': if (e.a) this.hiss(0.35, 700, 0.18); this.tone(84, 0.95, 'triangle', 0.1, 1.9); this.hiss(0.9, 420, 0.06); break;
        case 'lowfuel': this.tone(740, 0.14, 'square', 0.06); this.tone(740, 0.14, 'square', 0.06, 0, 0.22); break;
        case 'full': this.tone(200, 0.16, 'square', 0.06, 0.7); break;
        case 'sealed': this.tone(120, 0.25, 'square', 0.08, 0.6); break;
        case 'spark': if (Math.random() < 0.3) this.tone(1500 + Math.random() * 900, 0.05, 'square', 0.02, 0.6); break;
        case 'steam': if (Math.random() < 0.25) this.hiss(0.25, 3200, 0.05); break;
        case 'boom': this.hiss(0.9, 180, 0.7); this.tone(90, 0.7, 'sawtooth', 0.25, 0.3); break;
        case 'layer': this.tone(70, 1.2, 'sawtooth', 0.12, 2.2); break;
        case 'click': this.tone(330, 0.05, 'triangle', 0.08); break;
      }
    }
  }
  DQ.Sound = Sound;
})(globalThis.DQ = globalThis.DQ || {});
