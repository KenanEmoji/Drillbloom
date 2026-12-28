// Oyunu özü oynayan bot: balans və ilişmə yoxlaması üçün.
// İşə sal: node tests/bot.js [qat sayı] [toxum]
'use strict';
require('../js/config.js');
require('../js/world.js');
require('../js/game.js');
require('../js/field.js');
require('../js/boss.js');
const DQ = globalThis.DQ, { M, W, SURF } = DQ;

function seedRandom(seed) { Math.random = DQ.rng(seed); }

const PRIORITY = { power: 1, cargo: 1, tank: 1, engine: 0.8, size: 0.7, magnet: 0.4, light: 0.35, armor: 0.5, furnace: 1.1 };

const stat = { orders: 0, late: 0, chests: 0, orderPay: 0, chestPay: 0 };
function shop(g) {
  const s = g.s;
  g.deliver();
  if (g.fillOrder()) stat.orders++;
  // kvotaya lazım olanı satmır
  s.keep = {};
  if (!s.quotaDone) for (const q of g.quotaList()) if (q.done < q.need) {
    s.keep[q.id] = true;
    if (q.id.endsWith('_i')) {
      const raw = q.id.slice(0, -2);
      s.keep[raw] = true; s.keep.coal = true;
      g.load(raw, q.need - q.done - q.have - (s.fire[raw] || 0));
    }
  }
  if (process.env.ERIT) g.loadAll(); // ERIT=1: hər şeyi əridib satan oyunçu
  if (s.up.furnace) s.keep.coal = (s.store.coal || 0) < 200;
  g.sellAll();
  for (let guard = 0; guard < 200; guard++) {
    let best = null, score = 0;
    for (const id in DQ.UPGRADES) {
      if (id === 'armor' && s.layer < 2) continue;
      if (!g.canBuy(id)) continue;
      const v = PRIORITY[id] / DQ.upgradeCost(id, s.up[id]);
      if (v > score) { score = v; best = id; }
    }
    if (!best) break;
    g.buy(best);
  }
}

function findOre(g, avoid) {
  const { px, py } = g.s, c = g.world.c;
  const need = new Set(g.s.quotaDone ? [] : g.quotaList().filter(q => q.done + q.have < q.need).map(q => q.id.replace('_i', '')));
  let best = null, score = -Infinity;
  const R = 60;
  for (const b of g.world.chests) if (!b.got && Math.hypot(b.x - px, b.y - 3 - py) < g.st.light * 1.3) return { x: b.x, y: b.y - 3 };
  for (let y = Math.max(SURF, Math.floor(py - R)); y < Math.min(g.world.H - DQ.FLOOR, py + R); y += 2) {
    for (let x = Math.max(8, Math.floor(px - R)); x < Math.min(W - 8, px + R); x += 2) {
      const m = c[y * W + x];
      if (m < M.ORE || avoid.has((y >> 3) * 1000 + (x >> 3))) continue;
      const o = DQ.ORES[m - M.ORE];
      const v = (need.has(o.id) ? 3 : 1) * Math.pow(o.value, 0.6) / (8 + Math.hypot(x - px, y - py));
      if (v > score) { score = v; best = { x: x + 0.5, y: y + 0.5 }; }
    }
  }
  return best;
}

function run(layers, seed, log) {
  seedRandom(seed);
  for (const k in stat) stat[k] = 0;
  const g = new DQ.Game();
  const out = [];
  let mode = 'home', wait = 0, target = null, retarget = 0, avoid = new Set(), trips = 0, tripT = 0;
  let layerStart = 0, best = 0, stuck = 0, lx = 0, ly = 0, rescues = 0, deaths = 0, maxTrip = 0;
  while (g.s.maxLayer < layers && g.s.play < 6 * 3600) {
    const s = g.s;
    let ix = 0, iy = 0;
    if (mode === 'home') {
      wait += DQ.DT;
      if (wait > 5) {
        shop(g);
        if (s.quotaDone) {
          out.push({ layer: s.layer + 1, min: +((s.play - layerStart) / 60).toFixed(1), trips, lv: s.lv, up: Object.values(s.up).join('/'), rescues, deaths });
          if (log) console.log(JSON.stringify(out[out.length - 1]));
          layerStart = s.play; trips = 0; rescues = 0; deaths = 0;
          g.goLayer(s.layer + 1);
        }
        mode = 'dig'; wait = 0; target = null; avoid = new Set(); tripT = 0;
        // hər səfərdə başqa yerdən enir
        target = { x: DQ.HOME_X - 70 + Math.random() * 140, y: SURF + 20 + Math.random() * 60 };
        if (trips < 2) target = { x: DQ.HOME_X, y: SURF + 14 };
        retarget = 2;
        trips++;
      }
    } else {
      tripT += DQ.DT;
      const home = Math.hypot(s.px - DQ.HOME_X, s.py - SURF) / (g.st.speed * 0.8);
      if (g.cargoCount >= g.st.cargo * 0.97 || s.fuel < home * 1.35 + 3 || s.hull < g.st.hull * 0.45) mode = 'back';
      if (mode === 'back') {
        ix = DQ.HOME_X - s.px; iy = SURF - 10 - s.py;
        if (g.docked) { mode = 'home'; maxTrip = Math.max(maxTrip, tripT); }
      } else {
        retarget -= DQ.DT;
        if (!target || retarget <= 0 || Math.hypot(target.x - s.px, target.y - s.py) < 2.5) {
          target = findOre(g, avoid) || { x: s.px + (Math.random() - 0.5) * 60, y: s.py + 50 };
          target.x = Math.max(14, Math.min(W - 14, target.x));
          retarget = 1.5;
        }
        ix = target.x - s.px; iy = target.y - s.py;
        if (g.docked) { ix = iy = 0; if (!g.goal) g.dive(); } // orta düymə: insan qazıcıya minir
      }
      // ilişmə yoxlaması
      stuck += DQ.DT;
      if (stuck > 6) {
        if (Math.hypot(s.px - lx, s.py - ly) < 3) {
          if (target) avoid.add((Math.floor(target.y) >> 3) * 1000 + (Math.floor(target.x) >> 3));
          target = null;
          if (mode === 'back') { g.home('rescue'); rescues++; mode = 'home'; }
        }
        stuck = 0; lx = s.px; ly = s.py;
      }
    }
    const n = Math.hypot(ix, iy) || 1;
    g.update({ x: ix / n, y: iy / n });
    for (const e of g.events) if (e.type === 'home' && e.a === 'dead') { deaths++; mode = 'home'; wait = 0; }
    for (const e of g.events) {
      if (e.type === 'orderlate') stat.late++; else if (e.type === 'orderdone') stat.orderPay += e.a;
      else if (e.type === 'chest') { stat.chests++; if (e.a === 'money') stat.chestPay += e.b; }
    }
    g.events.length = 0;
    if (!isFinite(s.px + s.py + s.money + s.fuel)) throw new Error('NaN state');
    best = Math.max(best, s.money);
  }
  return { out, state: g.s, maxTrip, stat };
}

module.exports = { run };
if (require.main === module) {
  const t = Date.now();
  const r = run(+process.argv[2] || 5, +process.argv[3] || 1, true);
  console.log('oyun vaxti (deq):', (r.state.play / 60).toFixed(1), ' en uzun sefer (san):', r.maxTrip.toFixed(0), '\nsifaris:', r.stat.orders, 'verildi,', r.stat.late, 'gecikdi. sandiq:', r.stat.chests,
    ' gelirin payi: sifaris', (100 * r.stat.orderPay / r.state.stats.earned).toFixed(0) + '%, sandiq', (100 * r.stat.chestPay / r.state.stats.earned).toFixed(0) + '%', ' real (san):', (Date.now() - t) / 1000);
}
