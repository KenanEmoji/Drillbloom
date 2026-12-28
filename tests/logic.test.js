// İşə sal: node --test tests/logic.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/config.js');
require('../js/world.js');
require('../js/game.js');
require('../js/field.js');
require('../js/boss.js');
require('../js/lang.js');
require('../js/i18n.js');
require('../js/icons.js');
require('../js/guide.js');
require('../js/audio.js');
require('../js/music.js');
const DQ = globalThis.DQ, { M, W, SURF } = DQ, X = DQ.HOME_X;

const count = (w, m) => w.c.reduce((n, v) => n + (v === m), 0);
const STILL = { x: 0, y: 0 }, DOWN = { x: 0, y: 1 }, UP = { x: 0, y: -1 };
const run = (g, sec, input = STILL) => { for (let i = 0; i < Math.round(sec * 60); i++) g.update(input); };
const board = g => { g.dive(); for (let i = 0; i < 600 && g.docked; i++) g.update(STILL); }; // orta düymə: qazıcıya minir
const choose = g => { for (const id of g.s.expedition.pending.slice(0, 2)) g.chooseExpeditionPower(id); };
function newGame(layer, over) {
  Math.random = DQ.rng(7);
  const s = DQ.newState();
  Object.assign(s, { layer: layer || 0, maxLayer: layer || 0, seed: 42 }, over);
  return new DQ.Game(s);
}
function carve(w, x0, y0, x1, y1, m) { for (let y = y0; y <= y1; y++) { w.live[y] = 1; for (let x = x0; x <= x1; x++) w.c[y * W + x] = m; } }

test('eyni toxum eyni dünyanı yaradır və yeni filizləri damarlaşdırır', () => {
  const landmarks = new Set();
  for (let i = 0; i < 7; i++) {
    for (let seed = 1; seed <= 11; seed++) {
      const a = DQ.World.generate(i, seed), b = DQ.World.generate(i, seed);
      assert.deepEqual(a.c, b.c);
      assert.deepEqual(a.landmarks, b.landmarks);
      for (const site of a.landmarks) landmarks.add(site.kind);
      if (seed === 5) for (const [id] of a.layer.ores) assert.ok(count(a, M.ORE + DQ.ORE_INDEX[id]) > 40, `qat ${i + 1}: ${id} azdır`);
    }
  }
  assert.deepEqual([...landmarks].sort(), ['fossil', 'geode', 'meteor', 'outpost', 'shaft']);
  for (const id of ['tin', 'amber', 'cobalt', 'amethyst', 'meteorite']) {
    assert.ok(DQ.ITEMS[id]);
    assert.ok(DQ.ORE_INDEX[id] >= 10);
  }
});

test('kvota filizləri hər qatda bir şaxtaya sığır', () => {
  for (let i = 0; i < 5; i++) {
    const w = DQ.World.generate(i, 11);
    for (const [id, need] of w.layer.quota) {
      const it = DQ.ITEMS[id], ore = DQ.ORES[it.ore].id;
      assert.ok(w.layer.ores.some(o => o[0] === ore) || DQ.LAYERS[i - 1].ores.some(o => o[0] === ore), `qat ${i + 1}: ${ore} heç yerdə yoxdur`);
      if (w.layer.ores.some(o => o[0] === ore)) assert.ok(count(w, M.ORE + it.ore) * DQ.ORE_YIELD >= need * (it.ingot ? 4 : 1), `qat ${i + 1}: ${ore} çatmır`);
    }
  }
});

test('su axanda itmir və çoxalmır, aşağı yığılır', () => {
  const w = DQ.World.generate(0, 3);
  carve(w, 20, 200, 180, 260, M.DIRT);
  carve(w, 60, 210, 140, 250, M.AIR);
  carve(w, 60, 210, 80, 225, M.WATER);
  const before = count(w, M.WATER);
  for (let i = 0; i < 900; i++) w.step(190, 265);
  assert.equal(count(w, M.WATER), before);
  let low = 0;
  for (let y = 244; y <= 250; y++) for (let x = 60; x <= 140; x++) low += w.c[y * W + x] === M.WATER;
  assert.ok(low > 300, 'su dibə yayılmayıb: ' + low);
});

test('su ilə lava obsidian yaradır', () => {
  const w = DQ.World.generate(1, 3);
  carve(w, 60, 210, 100, 250, M.DIRT);
  carve(w, 70, 220, 90, 240, M.AIR);
  carve(w, 70, 236, 90, 240, M.LAVA);
  carve(w, 70, 220, 90, 224, M.WATER);
  for (let i = 0; i < 400; i++) w.step(200, 255);
  assert.ok(count(w, M.OBSIDIAN) > 10);
});

test('yaddaş: dünya itkisiz yazılıb oxunur', () => {
  const g = newGame(3);
  board(g);
  for (let i = 0; i < 300; i++) g.update({ x: 0.2, y: 1 });
  const p = JSON.parse(JSON.stringify(g.world.pack()));
  assert.deepEqual(DQ.World.unpack(p).c, g.world.c);
  assert.ok(JSON.stringify(p).length < 400000, 'yaddaş çox böyükdür');
});

test('ekspedisiya dərinləşdikcə mükafatı artırır və hər qatda güc seçimi verir', () => {
  const g = newGame(0);
  assert.equal(g.startExpedition(), true);
  const firstSeed = g.world.seed;
  assert.equal(g.startExpedition(), false);
  assert.equal(g.s.expedition.multiplier, 1);
  assert.equal(g.s.expedition.pending.length, 3);
  const [first, second, third] = g.s.expedition.pending;
  assert.equal(g.chooseExpeditionPower(first), true);
  assert.deepEqual(g.s.expedition.pending, [second, third]);
  assert.equal(g.chooseExpeditionPower(second), true);
  assert.equal(g.chooseExpeditionPower(third), false); // 3 gücdən yalnız 2-si
  assert.deepEqual(g.s.expedition.powers, [first, second]);
  const fifth = g.world.layer.meters / 5 * DQ.CPM;
  for (let k = 0; k < 5; k++) { // qatın hər beşdə biri əmsalı bir pillə qaldırır
    g.docked = false; g.s.py = SURF + fifth * (k + 0.5); g.updateExpedition();
    assert.equal(g.s.expedition.multiplier, k + 1);
  }
  g.s.py = SURF + 20; g.updateExpedition();
  assert.equal(g.s.expedition.multiplier, 5, 'qayıdanda əmsal azalmır');
  g.s.maxLayer = 1; g.s.quotaDone = true;
  assert.equal(g.goLayer(1), true);
  assert.notEqual(g.world.seed, firstSeed);
  assert.equal(g.s.expedition.pending.length, 3);
  const power = g.s.expedition.pending[0];
  assert.equal(g.chooseExpeditionPower(power), true);
  assert.equal(g.chooseExpeditionPower(power), false);
  choose(g);
  assert.equal(g.s.expedition.pending.length, 0);
  g.docked = false; g.s.py = SURF + 20; g.updateExpedition();
  assert.equal(g.s.expedition.multiplier, 5);
});

test('ekspedisiya yükü yalnız təhlükəsiz qayıdışda götürür; ölümdə itir', () => {
  const g = newGame(0);
  g.startExpedition();
  g.chooseExpeditionPower('power');
  g.s.expedition.multiplier = 3;
  g.s.cargo = { copper: 10 };
  const money = g.s.money;
  const expectedBonus = Math.round(10 * g.price('copper').each * 2);
  g.docked = true;
  assert.equal(g.returnExpedition(), true);
  assert.equal(g.s.store.copper, 10);
  assert.equal(g.s.money, money + expectedBonus);
  assert.equal(g.s.expedition.active, false);

  g.startExpedition();
  g.chooseExpeditionPower('power');
  g.s.cargo = { copper: 7 };
  g.home('dead');
  assert.equal(g.s.store.copper, 10);
  assert.equal(g.s.cargo.copper, undefined);
  assert.equal(g.s.expedition.active, false);
});

test('qazıcı səthə çıxmır: insan lyukdan çıxır, gəzir və qayıdıb enir', () => {
  const g = newGame(0);
  assert.equal(g.docked, true);
  assert.equal(g.man.phase, 'walk');
  assert.ok(g.s.py > SURF, 'qazıcı yerin altında dayanır');
  board(g);
  assert.equal(g.docked, false);
  assert.equal(g.man, null);
  run(g, 3, DOWN);
  assert.ok(g.s.py > g.dockY + 5);
  let top = Infinity;
  for (let i = 0; i < 60 * 60 && !g.docked; i++) { g.update(UP); top = Math.min(top, g.s.py); }
  assert.ok(g.docked && top >= SURF, 'qazıcı səthin üstünə çıxdı: ' + top);
  assert.equal(g.man.phase, 'out');
  run(g, DQ.MAN.out + 0.1);
  assert.equal(g.man.phase, 'walk');
  const x = g.man.x, px = g.s.px;
  run(g, 1, { x: 1, y: 0 });
  assert.ok(g.man.x > x + 20, 'sağa getmir');
  run(g, 2, { x: -1, y: 0 });
  assert.ok(g.man.x < x - 10, 'sola getmir');
  assert.equal(g.s.px, px, 'gəzəndə qazıcı yerində qalır');
});

test('insan binanın önündə panelini açır, toxunulan yerə özü gedir', () => {
  const g = newGame(0);
  for (const [a, b, id] of DQ.DOORS) {
    g.walkTo((a + b) / 2);
    run(g, 5);
    assert.equal(g.man.near, id);
    assert.equal(g.goal, null);
  }
  g.walkTo(g.s.px);
  run(g, 5);
  assert.equal(g.docked, true, 'qazıcının yanına getmək hələ minmək deyil');
});

test('köhnə yaddaşda səthin üstündə qalan qazıcı lyukun altına qoyulur, beton binaların altına yox', () => {
  for (const x of [20, 72, 100, 130, 180]) for (const size of [0, 5]) {
    const s = DQ.newState();
    Object.assign(s, { px: x, py: SURF - 9 }); delete s.home; s.up.size = size;
    const g = new DQ.Game(s, DQ.World.generate(0, 5));
    assert.ok(g.docked);
    const R = g.st.radius;
    for (const [a, b] of DQ.PADS) assert.ok(g.s.px < a - R || g.s.px > b + R, 'beton: ' + x + ' → ' + g.s.px);
    board(g); run(g, 7, DOWN);
    assert.ok(g.s.py > g.dockY + 6, 'enə bilmir: ' + x);
  }
});

test('bomba yerə düşür, 5 saniyə sonra partlayır, gücləndirəndə dairəsi böyüyür', () => {
  const hole = lv => {
    const g = newGame(0);
    board(g);
    const x = 100, y = SURF + 60;
    carve(g.world, 60, y - 25, 140, y, M.AIR); carve(g.world, 60, y + 1, 140, y + 40, M.STONE);
    g.s.up.blast = lv; g.recalc();
    g.s.px = x; g.s.py = y - 18; g.face = 0;
    g.s.tools.dynamite = 1;
    assert.equal(g.useTool('dynamite'), true);
    assert.equal(g.useTool('dynamite'), false);
    assert.equal(g.s.tools.dynamite, 0);
    const stone = count(g.world, M.STONE);
    run(g, 2);
    const b = g.bombs[0];
    assert.ok(Math.abs(b.y - (y + 1)) < 0.1, 'yerə düşməyib: ' + b.y);
    assert.equal(count(g.world, M.STONE), stone, 'vaxtından əvvəl partladı');
    run(g, 2.9);
    assert.equal(g.bombs.length, 1);
    run(g, 0.2);
    assert.equal(g.bombs.length, 0);
    assert.equal(g.events.filter(e => e.type === 'fuse').length, 4);
    assert.equal(g.events.filter(e => e.type === 'blast').length, 1);
    return stone - count(g.world, M.STONE);
  };
  const [a, b, c] = [hole(0), hole(4), hole(9)];
  assert.ok(a > 30 && b > a * 1.8 && c > b * 1.6, [a, b, c].join(' '));
});

test('bomba yaxındakı qazıcını zədələyir, amma öldürmür; dibi və bağlı layı deşmir', () => {
  const g = newGame(0);
  g.docked = false; g.man = null; g.s.py = g.world.H - DQ.FLOOR - 8; g.s.up.blast = 9; g.recalc();
  const hard = count(g.world, M.BEDROCK) + count(g.world, M.SEAL);
  for (let i = 0; i < 12; i++) g.explode({ x: g.s.px, y: g.s.py, size: g.st.blast });
  assert.ok(g.s.hull > 0 && g.s.hull < g.st.hull);
  assert.equal(g.docked, false);
  assert.equal(count(g.world, M.BEDROCK) + count(g.world, M.SEAL), hard);
});

test('şlanq gölməçədən suyu itirmədən daşıyır, lava obsidian körpüyə dönür', () => {
  const g = newGame(1), y = SURF + 60;
  g.docked = false; g.man = null;
  carve(g.world, 30, y - 26, 170, y + 26, M.STONE);
  carve(g.world, 60, y - 6, 160, y + 4, M.AIR);
  carve(g.world, 60, y + 5, 80, y + 18, M.WATER);
  g.s.px = 95; g.s.py = y - 1; g.face = 0;
  const wet = count(g.world, M.WATER);
  assert.equal(g.useTool('pipe'), true);
  run(g, 3);
  assert.ok(g.hose);
  assert.equal(count(g.world, M.WATER) + g.drops.length, wet, 'su itdi və ya çoxaldı');
  let far = 0;
  for (let j = y - 6; j <= y + 4; j++) for (let x = 110; x <= 160; x++) far += g.world.c[j * W + x] === M.WATER;
  assert.ok(far > 20, 'su baxdığı tərəfə çatmır: ' + far);
  assert.equal(g.useTool('pipe'), true, 'ikinci basış şlanqı yığır');
  assert.equal(g.hose, null);

  carve(g.world, 110, y + 5, 160, y + 14, M.LAVA);
  g.useTool('pipe');
  run(g, 4);
  assert.ok(count(g.world, M.OBSIDIAN) > 15);

  carve(g.world, 1, SURF, W - 2, g.world.H - DQ.FLOOR - 1, M.STONE);
  g.hose = null; g.drops = [];
  assert.equal(g.useTool('pipe'), false, 'yaxında su yoxdursa işləmir');
});

test('qum yolu bağlayır, altı boşalanda tökülür', () => {
  const g = newGame(1), y = SURF + 60;
  carve(g.world, 60, y - 30, 140, y + 30, M.STONE);
  carve(g.world, 90, y - 10, 110, y + 10, M.AIR);
  carve(g.world, 90, y - 25, 110, y - 11, M.SAND);
  const sand = count(g.world, M.SAND);
  for (let i = 0; i < 400; i++) g.world.step(y - 40, y + 40);
  assert.equal(count(g.world, M.SAND), sand);
  assert.equal(g.world.c[(y + 9) * W + 100], M.SAND);
  g.s.px = 100; g.s.py = y - 14;
  assert.equal(g.blocked(100, y - 2, 0, 1), true);
});

test('qazma səsi hər qatın öz bossunu oyadır, səssizlik sakitləşdirir', () => {
  const kinds = [0, 1, 2, 3, 4].map(DQ.bossOf);
  assert.equal(new Set(kinds).size, 5, 'beş qat, beş fərqli boss');
  for (let l = 5; l < 14; l++) assert.ok(DQ.BOSSES[DQ.bossOf(l)], 'uçurumun da bossu var');
  for (const lang of Object.keys(DQ.STRINGS)) for (const k of Object.keys(DQ.BOSSES)) assert.ok(DQ.STRINGS[lang]['boss_' + k], lang + ' ' + k);

  const g = newGame(1);
  g.docked = false; g.man = null; g.s.py = SURF + 60;
  g.s.noise = 50; g.dig = 0;
  for (let i = 0; i < 120; i++) g.updateMonster(DQ.DT);
  assert.ok(g.s.noise < 47 && !g.s.monster);
  g.s.noise = 0;
  let sec = 0;
  while (!g.s.monster && sec < 600) { g.dig = 1; g.digHard = 4; g.updateMonster(0.1); sec += 0.1; }
  assert.ok(sec > 30 && sec < 120, 'oyanma vaxtı: ' + sec);
  assert.ok(g.events.some(e => e.type === 'monsterwake' && e.a === 'worm'));

  const first = newGame(0, { lv: DQ.BOSS.gate - 1 }); // yeni başlayanı köstəbək narahat etmir
  first.docked = false; first.man = null; first.s.py = SURF + 60; first.dig = 1; first.digHard = 9;
  for (let i = 0; i < 600; i++) first.updateMonster(0.5);
  assert.equal(first.s.monster, null);
  first.s.lv = DQ.BOSS.gate; first.dig = 1;
  for (let i = 0; i < 600 && !first.s.monster; i++) first.updateMonster(0.5);
  assert.equal(first.s.monster.kind, 'mole');
});

// Boss verilən qatda oyanıb, qazıcı boş yerdədir
function meet(layer, over) {
  const g = newGame(layer, Object.assign({ lv: 12 }, over));
  g.docked = false; g.man = null; g.s.py = SURF + 160; g.s.noise = DQ.BOSS.limit; g.dig = 1; g.s.fuel = 9999;
  carve(g.world, 6, SURF + 100, W - 7, SURF + 230, M.AIR);
  g.updateMonster(DQ.DT);
  assert.equal(g.s.monster.kind, DQ.bossOf(layer));
  return g;
}
const saw = (g, type) => g.events.some(e => e.type === type);

test('bosslar: nişan alır, atılır, yorulur; bir dişləmə öldürmür, qaçmaq olur', () => {
  for (let l = 0; l < 5; l++) {
    const g = meet(l);
    for (let i = 0; i < 60 * 25 && !saw(g, 'monsterhit'); i++) { g.dig = 1; g.updateMonster(DQ.DT); }
    assert.ok(saw(g, 'bosswind') && saw(g, 'monsterhit'), DQ.bossOf(l));
    assert.ok(g.s.hull < g.st.hull && g.s.hull > g.st.hull * 0.6, 'bir dişləmə öldürmür');
    const hull = g.s.hull; g.hurtHull(0.5, g.s.px + 1, g.s.py, 0);
    assert.equal(g.s.hull, hull, 'zərbədən dərhal sonra toxunulmazdır');
  }
  const g = meet(1), m = g.s.monster;
  g.hurtHull = () => false;
  for (let i = 0; i < 60 * 15 && m.mode !== 'tired'; i++) g.updateMonster(DQ.DT);
  assert.ok(saw(g, 'bossdash') && m.mode === 'tired');
  g.s.px = 30; g.s.py = SURF + 110; m.x = 180; m.y = SURF + 700; m.mode = 'come'; m.t = DQ.BOSS.chase + 1; // vaxt bitib
  g.updateMonster(DQ.DT);
  assert.equal(g.s.monster, null);
  assert.ok(saw(g, 'monstergone') && g.s.quiet > 0);
});

test('bossa hasar: quyruğu qazmaq, dinamit və udulan dinamit; ikinci fazada qəzəblənir', () => {
  const drill = (weak, mode) => {
    const g = meet(2), m = g.s.monster; g.trail = [];
    m.x = 100; m.y = SURF + 160; m.a = m.b = 0; m.mode = mode; m.left = 9; g.s.surge = 0;
    const q = g.weakSpot(m); g.s.px = weak ? q.x : m.x; g.s.py = m.y; g.hurtHull = () => false;
    for (let i = 0; i < 30; i++) { g.vx = 5; g.s.px = weak ? g.weakSpot(m).x : m.x; g.updateMonster(DQ.DT); }
    return m.max - m.hp;
  };
  const tail = drill(true, 'tired'), body = drill(false, 'tired');
  assert.ok(tail > 0 && body > 0 && tail > body * 3, 'quyruq ' + tail + ', bədən ' + body);

  const bomb = gulp => { const g = meet(1), m = g.s.monster; g.blastBoss({ x: m.x, y: m.y, size: 6, lv: 0, gulp }); assert.equal(m.mode, 'tired'); return (m.max - m.hp) / m.max; };
  assert.ok(Math.abs(bomb(false) - 0.13) < 1e-9 && Math.abs(bomb(true) - 0.208) < 1e-9);
  const far = meet(1); far.blastBoss({ x: far.s.monster.x + 60, y: far.s.monster.y - 60, size: 6, lv: 0 });
  assert.equal(far.s.monster.hp, far.s.monster.max);

  const g = meet(2), m = g.s.monster;
  g.hitBoss(m.max * 0.4, m.x, m.y, true);
  assert.equal(m.mode, 'flee'); assert.equal(m.rage, 1); assert.ok(saw(g, 'bossroar') && g.shots.length >= 5);
});

test('lava bossu yandırır, amma maqma və nüvə canlısı lavadan qorxmur', () => {
  for (const [l, burns] of [[1, true], [2, true], [3, false], [4, false]]) {
    const g = meet(l), m = g.s.monster;
    m.mode = 'tired'; m.left = 5;
    g.world.c[Math.floor(m.y) * W + Math.floor(m.x)] = M.LAVA;
    g.updateMonster(DQ.DT);
    assert.equal(saw(g, 'monsterlava'), burns, m.kind);
    assert.equal(m.hp < m.max, burns);
  }
});

test('kor köstəbək yalnız səsi eşidir', () => {
  const g = meet(0), m = g.s.monster;
  for (let i = 0; i < 60; i++) { g.dig = 1; g.updateMonster(DQ.DT); }
  const ear = Object.assign({}, m.ear);
  g.dig = 0; g.vx = g.vy = 0; g.s.px += 40; // səssizcə yerini dəyişib
  for (let i = 0; i < 60; i++) g.updateMonster(DQ.DT);
  assert.deepEqual(m.ear, ear, 'köhnə yeri xatırlayır');
  assert.ok(m.deaf > 0.9);
  g.dig = 1; g.updateMonster(DQ.DT);
  assert.equal(m.ear.x, g.s.px);
});

test('qələbə: pul, filiz, iksir; ilk dəfə daha çox, sonra bir müddət sakitlik', () => {
  const g = meet(3), m = g.s.monster, money = g.s.money;
  const win = () => { const m = g.s.monster, was = g.s.money; g.hitBoss(m.hp + 1, m.x, m.y, true); assert.equal(m.mode, 'die'); for (let i = 0; i < 150; i++) g.updateMonster(DQ.DT); return g.s.money - was; };
  const first = win();
  assert.ok(first > 0 && g.s.money > money);
  assert.equal(g.s.monster, null); assert.equal(g.s.kills[m.kind], 1);
  assert.ok(g.bits.length >= 12, 'filizlər tökülür');
  assert.ok(saw(g, 'bossdown') && g.s.quiet > 100);
  g.dig = 1; g.digHard = 5; g.updateMonster(DQ.DT);
  assert.equal(g.s.noise, 0, 'sakitlikdə səs yığılmır');
  g.s.quiet = 0; g.s.noise = DQ.BOSS.limit; g.updateMonster(DQ.DT);
  const again = win();
  assert.ok(again < first && again > first * 0.4);
});

test('köhnə yaddaşdakı soxulcan oyunu pozmur, yarımçıq döyüşdən sonra oyun sakit açılır', () => {
  const old = newGame(1, { monster: { x: 90, y: SURF + 90, vx: 0, vy: 0, t: 3 }, noise: 100 }); // boss sistemindən əvvəlki quruluş
  old.docked = false; old.man = null; old.s.py = SURF + 100;
  run(old, 2);
  assert.ok(!old.s.monster || DQ.BOSSES[old.s.monster.kind]);
  assert.deepEqual(old.s.kills, {});

  const g = meet(1); g.hitBoss(g.s.monster.max * 0.5, 0, 0, true);
  const back = new DQ.Game(JSON.parse(JSON.stringify(g.s)));
  assert.equal(back.s.monster, null); assert.ok(back.s.noise < DQ.BOSS.limit);
  back.docked = false; back.man = null; run(back, 1);
  assert.ok(Number.isFinite(back.s.px) && Number.isFinite(back.s.py));
});

test('müştərilər: 18 tip təkrarsız növbə ilə gəlir, adları hər dildə var', () => {
  const g = newGame(0), seen = [];
  g.s.up.power = 1; g.s.known = { copper: 1, coal: 1 };
  for (let i = 0; i < DQ.GUESTS; i++) { g.s.order = null; g.s.nextOrder = 0; g.updateOrder(); seen.push(g.s.order.who); }
  assert.equal(new Set(seen).size, DQ.GUESTS);
  for (const lang of Object.keys(DQ.STRINGS)) for (const w of seen) assert.ok(DQ.STRINGS[lang]['guest' + w], lang + ' ' + w);
});

test('seçilənləri satmaq kilidə, iksirə və müştərinin payına toxunmur', () => {
  const g = newGame(0), s = g.s;
  s.store = { copper: 30, iron: 12, coal: 9 }; s.keep = { iron: true };
  s.order = { items: [['copper', 24]], pay: 50, until: 1e9, who: 2 };
  const each = g.price('copper').each, sum = g.sellMany(['copper', 'iron']);
  assert.equal(sum, Math.max(1, Math.round(6 * each)));
  assert.deepEqual(s.store, { copper: 24, iron: 12, coal: 9 });
  assert.equal(s.money, sum);
});

test('qazıcıya yalnız orta düymə qaytarır, uzaqdan da tez', () => {
  const g = newGame(0);
  run(g, 3);
  g.walkTo(40); run(g, 4);
  assert.ok(g.docked && Math.abs(g.man.x - 40) < 2);
  g.walkTo(g.s.px); run(g, 4); // qazıcının üstündə durur
  for (const input of [DOWN, { x: 0.3, y: 1 }, { x: -0.3, y: 1 }, UP, STILL]) run(g, 3, input);
  assert.ok(g.docked && g.man.phase === 'walk', 'özbaşına qazıcıya mindi');
  g.walkTo(40); run(g, 4);
  g.dive();
  let n = 0;
  while (g.docked && n < 600) { g.update({ x: 0, y: 0 }); n++; }
  assert.ok(n < 60 * 2.4, 'qayıdış ' + (n / 60).toFixed(2) + ' san');
});

test('köhnə yaddaşdakı lent və buruq silinir, pulu qaytarılır', () => {
  const s = DQ.newState();
  s.money = 100;
  s.machines = [{ type: 'conveyor', layer: 0, x: 70, y: SURF + 40, t: 0 }, { type: 'drill', layer: 2, x: 120, y: SURF + 50, t: 0 }];
  const g = new DQ.Game(s, DQ.World.generate(0, 9));
  assert.equal(g.s.money, 1800);
  assert.equal(g.s.machines, undefined);
  run(g, 1);
  assert.equal(new DQ.Game(JSON.parse(JSON.stringify(g.s)), g.world).s.money, 1800, 'pul bir dəfə qaytarılır');
});

test('lift insanı kəsilmədən qaldırır: qazıcı, baxış nöqtəsi və platforma sıçramır', () => {
  const g = newGame(0);
  board(g); run(g, 3, DOWN);
  let was = null;
  const step = input => {
    g.update(input);
    const now = [g.focus.x, g.focus.y, g.pose.x, g.pose.y, g.lift * 17];
    if (was) now.forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 1.3, `sıçrayış ${i}: ${was[i]} → ${v}`));
    was = now;
  };
  for (let i = 0; i < 60 * 60 && !(g.man && g.man.phase === 'walk'); i++) step(UP);
  assert.equal(g.man.phase, 'walk');
  assert.equal(g.lift, 1);
  assert.ok(Math.abs(g.man.x - g.s.px) < 0.01, 'insan platformanın üstündədir');
  g.dive();
  for (let i = 0; i < 60 * 5 && g.docked; i++) step(DOWN);
  assert.equal(g.docked, false);
});

test('qəsəbə evi filizlə və pulla tikilir, sakin bacarıq açır', () => {
  const g = newGame(0);
  g.s.money = 2000; g.s.store.copper = 20; g.s.store.iron = 10;
  assert.equal(g.buildHouse(), true);
  assert.equal(g.s.town.houses, 1);
  assert.ok(g.s.town.skills.includes('power'));
  assert.ok(g.st.power > DQ.stats(g.s.up, g.s.lv).power);
  assert.equal(g.buildHouse(), false, 'filiz qalmayıb');
});

test('gündəlik seriyanın yeddinci günü dörd qat mükafat və iksir verir', () => {
  const g = newGame(0);
  let last = 0;
  for (let k = 0; k < 7; k++) {
    const day = new Date(Date.UTC(2026, 5, 1 + k)).toISOString().slice(0, 10);
    g.syncDaily(day);
    last = g.dailyProgress(g.s.daily.id, 1e6, day);
  }
  assert.equal(g.s.daily.streak, 7);
  assert.equal(last, (200 + 7 * 20) * 4);
  assert.ok(Object.keys(g.s.store).some(id => DQ.ITEMS[id].potion));
});

test('hər üçüncü uçurum yeni prestij ulduzu verir', () => {
  const n = DQ.LAYERS.length, g = newGame(n - 1);
  const got = [];
  for (let i = n; i < n + 7; i++) { g.s.quotaDone = true; g.goLayer(i); got.push(g.s.prestige); }
  assert.deepEqual(got, [1, 1, 1, 2, 2, 2, 3]);
});

test('yanacaq bitəndə də yuxarı qazıb çıxmaq olur', () => {
  const g = newGame(0);
  carve(g.world, 60, SURF + 30, 140, SURF + 120, M.STONE);
  g.s.py = SURF + 80; g.s.fuel = 0;
  let t = 0;
  while (!g.docked && t < 60 * 240) { g.update({ x: 0, y: -1 }); t++; }
  assert.ok(g.docked, 'ilişib qaldı');
});

test('obsidianın içində də ilişmir, zəif qazma ilə son qatda da', () => {
  const g = newGame(4);
  const x = g.s.px | 0, y = SURF + 40;
  carve(g.world, x - 9, y - 9, x + 9, y + 9, M.OBSIDIAN);
  g.s.py = y; g.s.fuel = 0;
  let t = 0;
  while (g.s.py > y - 12 && t < 60 * 180) { g.update({ x: 0, y: -1 }); t++; }
  assert.ok(g.s.py <= y - 12, 'obsidiandan çıxa bilmədi');
});

test('filiz toplanır, yük həddini aşmır, evdə boşalır və satılır', () => {
  const g = newGame(0);
  board(g);
  carve(g.world, X - 20, SURF + 4, X + 20, SURF + 40, M.ORE);
  for (let i = 0; i < 60 * 12; i++) { g.update({ x: 0, y: 1 }); assert.ok(g.cargoCount <= g.st.cargo); }
  assert.equal(g.cargoCount, g.st.cargo);
  g.home('rescue');
  assert.equal(g.s.store.coal, 25);
  assert.ok(g.sellAll() > 0);
  assert.equal(g.s.store.coal, undefined);
  assert.ok(g.s.lv > 0);
});

test('yanacaq iksiri anbardan birini götürüb çəni tam doldurur', () => {
  const g = newGame(0);
  g.s.store.potion_fuel = 2;
  g.s.fuel = 1;
  assert.equal(g.drink('potion_fuel'), true);
  assert.equal(g.s.fuel, g.st.fuel);
  assert.equal(g.s.store.potion_fuel, 1);
  assert.equal(g.sell('potion_fuel'), 0);
  assert.equal(g.sellable(), 0);
  assert.equal(g.sellAll(), 0);
  assert.equal(g.s.store.potion_fuel, 1);
  assert.equal(g.drink('potion_fuel'), true);
  assert.equal(g.s.store.potion_fuel, undefined);
  assert.equal(g.drink('potion_fuel'), false);
});

test('möhkəmlik iksiri gövdəni yarıya qaytarır, artıq çoxdursa azaltmır', () => {
  const g = newGame(0);
  g.s.store.potion_hull = 2;
  g.s.hull = 1;
  assert.equal(g.drink('potion_hull'), true);
  assert.equal(g.s.hull, g.st.hull / 2);
  g.s.hull = g.st.hull * 0.8;
  assert.equal(g.drink('potion_hull'), true);
  assert.equal(g.s.hull, g.st.hull * 0.8);
  assert.equal(g.s.store.potion_hull, undefined);
});

test('sürət iksiri 30 saniyəlik effekti aktivləşdirir və vaxtla bitir', () => {
  const g = newGame(0);
  g.s.store.potion_speed = 1;
  assert.equal(g.drink('potion_speed'), true);
  assert.equal(g.s.effects.speed, 30);
  g.update({ x: 0, y: 0 });
  assert.ok(g.s.effects.speed < 30 && g.s.effects.speed > 29.9);
  g.s.effects.speed = 0.001;
  g.update({ x: 0, y: 0 });
  assert.equal(g.s.effects.speed, 0);
});

test('yük iksiri tutumu 5 artırır və 60 saniyəlik effekti saxlayır', () => {
  const g = newGame(0);
  g.s.store.potion_cargo = 1;
  g.st.cargo = 1;
  assert.equal(g.drink('potion_cargo'), true);
  assert.equal(g.s.effects.cargo, 60);
  g.bits = Array.from({ length: 6 }, () => ({
    age: 1, x: g.s.px, y: g.s.py, vx: 0, vy: 0, ore: 0, rest: false,
  }));
  g.updateBits();
  assert.equal(g.cargoCount, 6);
});

test('maqnit iksiri uzaqdakı filizi 30 saniyə qazıcıya çəkir', () => {
  const g = newGame(0);
  g.s.store.potion_magnet = 1;
  g.st.magnet = 1;
  assert.equal(g.drink('potion_magnet'), true);
  assert.equal(g.s.effects.magnet, 30);
  const ore = { age: 1, x: g.s.px + 15, y: g.s.py, vx: 0, vy: 0, ore: 0, rest: false };
  const start = ore.x;
  g.bits.push(ore);
  g.updateBits();
  assert.ok(ore.x < start);
});

test('soyutma iksiri 45 saniyə lava zərərini yarıya endirir', () => {
  const g = newGame(3);
  g.s.store.potion_cooling = 1;
  assert.equal(g.drink('potion_cooling'), true);
  assert.equal(g.s.effects.cooling, 45);
  carve(g.world, X - 25, SURF + 20, X + 25, SURF + 70, M.LAVA);
  g.s.py = SURF + 40; g.docked = false;
  const before = g.s.hull;
  g.update(STILL);
  const damage = before - g.s.hull;
  const fullDamage = (1 / 60) * 26 * (1 - g.st.heat) * Math.min(1, g.inLava / 8);
  assert.ok(damage > 0);
  assert.ok(Math.abs(damage - fullDamage * 0.5) < 1e-6);
});

test('sakitlik iksiri 30 saniyə su və lava axın addımlarını azaldır', () => {
  const g = newGame(0);
  g.s.store.potion_calm = 1;
  assert.equal(g.drink('potion_calm'), true);
  assert.equal(g.s.effects.calm, 30);
  const y = 250, x = 100, i = y * W + x;
  g.world.c.fill(M.AIR, y * W, (y + 2) * W);
  g.world.c[i] = M.WATER;
  g.world.live[y] = 1;
  g.world.tick = 1;
  g.s.py = y; g.docked = false;
  g.update(STILL);
  assert.equal(g.world.c[i], M.WATER);
  g.update(STILL);
  assert.equal(g.world.c[i + W], M.WATER);
});

test('gözləmə iksiri sifarişə 60 saniyə əlavə edir və sifariş olmayanda saxlanır', () => {
  const g = newGame(0);
  g.s.store.potion_patience = 1;
  assert.equal(g.drink('potion_patience'), false);
  assert.equal(g.s.store.potion_patience, 1);
  g.s.order = { items: [], pay: 10, until: g.s.play + 5, warned: false };
  assert.equal(g.drink('potion_patience'), true);
  assert.equal(g.s.order.until, g.s.play + 65);
  assert.equal(g.s.store.potion_patience, undefined);
});

test('parıltı iksiri 60 saniyəlik xəzinə və nadir filiz görünüşünü aktivləşdirir', () => {
  const g = newGame(0);
  g.s.store.potion_glow = 1;
  assert.equal(g.drink('potion_glow'), true);
  assert.equal(g.s.effects.glow, 60);
  const index = 100 * W + 100;
  g.world.c[index] = M.ORE + DQ.ORE_INDEX.amber;
  g.world.seen[index] = 0;
  assert.equal(g.isRareRevealed(index), true);
  g.world.c[index] = M.ORE + DQ.ORE_INDEX.copper;
  assert.equal(g.isRareRevealed(index), false);
  g.s.effects.glow = 0;
  g.world.c[index] = M.ORE + DQ.ORE_INDEX.amber;
  assert.equal(g.isRareRevealed(index), false);
});

test('ehtiyat iksiri bir ölümü qoruyur, sonra birdəfəlik təsir bitir', () => {
  const g = newGame(0);
  g.s.store.potion_reserve = 1;
  assert.equal(g.drink('potion_reserve'), true);
  assert.equal(g.s.reserve, true);
  g.s.cargo = { copper: 10 };
  g.home('dead');
  assert.equal(g.s.store.copper, 10);
  assert.equal(g.s.reserve, false);
  g.s.cargo = { copper: 5 };
  g.home('dead');
  assert.equal(g.s.store.copper, 10);
  assert.equal(g.s.cargo.copper, undefined);
});

test('ehtiyat iksiri ekspedisiyada yükü qoruyub seferi bitirir', () => {
  const g = newGame(0);
  g.startExpedition();
  g.chooseExpeditionPower('power');
  g.s.store.potion_reserve = 1;
  assert.equal(g.drink('potion_reserve'), true);
  g.s.cargo = { copper: 10 };
  g.home('dead');
  assert.equal(g.s.store.copper, 10);
  assert.equal(g.s.cargo.copper, undefined);
  assert.equal(g.s.reserve, false);
  assert.equal(g.s.expedition.active, false);
});

test('iksirlər sandıqdan və nadir satış bonusu kimi düşür', () => {
  const g = newGame(0), c = g.world.chests[0], original = Math.random;
  Math.random = () => 0;
  try { g.loot(c); } finally { Math.random = original; }
  assert.equal(g.s.store.potion_fuel, 1);
  assert.ok(g.events.some(e => e.type === 'chest' && e.a === 'potion' && e.b === 'potion_fuel'));

  g.s.store.coal = 2;
  Math.random = () => 0;
  try { assert.ok(g.sell('coal') > 0); } finally { Math.random = original; }
  assert.equal(g.s.store.potion_fuel, 2);
  assert.ok(g.events.some(e => e.type === 'potiondrop' && e.a === 'fuel'));
});

test('soba: 4 filiz + 1 kömür = 1 külçə, böyük dt ilə də', () => {
  const g = newGame(0);
  g.s.up.furnace = 1; g.recalc();
  g.s.store = { copper: 41, coal: 6 };
  assert.equal(g.furnace(7200), 0, 'atılmayan filiz əriməsin');
  assert.equal(g.load('copper'), 6);
  assert.deepEqual(g.s.store, { copper: 17 });
  assert.equal(g.furnace(7200), 6);
  assert.deepEqual(g.s.store, { copper: 17, copper_i: 6 });
  assert.deepEqual(g.s.fire, {});
  assert.equal(g.load('copper'), 0, 'kömürsüz atmaq olmaz');
});

test('soba: atılan filiz satılmır, geri götürüləndə itmir, bahalısı birinci əriyir', () => {
  const g = newGame(0);
  g.s.store = { copper: 40, coal: 30 };
  assert.equal(g.load('copper', 1), 0, 'soba tikilməyib');
  g.s.up.furnace = 1; g.recalc();
  assert.equal(g.load('coal'), 0, 'kömür özü ərimir');
  g.s.store = { copper: 40, iron: 9, ruby: 8, coal: 11 };
  assert.deepEqual(g.loadAll(), { iron: 2, copper: 9 });
  assert.deepEqual(g.s.store, { copper: 4, iron: 1, ruby: 8 });
  g.sellAll();
  assert.deepEqual(g.s.fire, { iron: 2, copper: 9 });
  assert.equal(Math.round(g.smeltLeft), Math.round(11 / g.st.smelt));
  assert.equal(g.furnace(2 / g.st.smelt + 0.01), 2);
  assert.equal(g.s.store.iron_i, 2);
  assert.equal(g.unload('copper'), 9);
  assert.equal(g.s.store.copper, 36); assert.equal(g.s.store.coal, 9);
  assert.equal(g.furnace(100), 0);
});

test('kəşfiyyat dəsti sonar, istilik sipəri, yanacaq qənaəti və dronu gücləndirir', () => {
  const g = newGame(2), base = DQ.stats(g.s.up, g.s.lv);
  const upgraded = Object.assign({}, g.s.up, { sonar: 1, thermal: 1, recycler: 1, drone: 1 });
  const next = DQ.stats(upgraded, g.s.lv);
  assert.ok(next.sonar > 0);
  assert.ok(next.heat > base.heat);
  assert.ok(next.fuelUse < base.fuelUse);
  assert.ok(next.cargo > base.cargo);
  assert.ok(next.magnet > base.magnet);

  g.s.up.sonar = 1; g.recalc();
  const x = Math.floor(g.s.px + 10), y = Math.floor(SURF + 90), i = y * W + x;
  g.world.c[i] = M.ORE + DQ.ORE_INDEX.amethyst; g.world.seen[i] = 0;
  g.s.py = y;
  assert.ok(g.scanSonar() > 0);
  assert.equal(g.world.seen[i], 255);
});

test('kəşf yerləri gündəliyə bir dəfə düşür, dünya yaddaşında qalır', () => {
  const g = newGame(2), site = { kind: 'geode', x: g.s.px, y: g.s.py };
  g.world.landmarks = [site];
  const before = g.s.xp;
  g.updateLandmarks();
  const after = g.s.xp;
  g.updateLandmarks();
  assert.equal(g.s.sites.geode, true);
  assert.ok(after > before);
  assert.equal(g.s.xp, after);
  assert.deepEqual(DQ.World.unpack(JSON.parse(JSON.stringify(g.world.pack()))).landmarks, [site]);
});

test('kristal çiçəklənməsi və yeraltı titrəyişlər vaxtlı, faydalı hadisələrdir', () => {
  const g = newGame(2);
  g.docked = false;
  g.eventTimer = 0;
  g.updateEvent(DQ.DT);
  assert.ok(['bloom', 'tremor'].includes(g.event));
  assert.equal(g.eventLeft, 20);
  assert.ok(g.events.some(e => e.type === 'event' && e.a === g.event));
  g.updateEvent(21);
  assert.equal(g.event, '');
});

test('kvota layı açır, dibi deşəndə növbəti qat başlayır', () => {
  const g = newGame(0);
  assert.equal(g.goLayer(1), false);
  g.s.store = { coal: 500, copper: 500 };
  g.deliver();
  assert.ok(g.s.quotaDone);
  assert.equal(g.s.store.coal, 500 - DQ.LAYERS[0].quota[0][1]);
  assert.ok(count(g.world, M.SEAL) > 0);
  g.s.py = g.world.H - 16; g.s.fuel = 999;
  for (let i = 0; i < 60 * 60 && g.s.layer === 0; i++) g.update({ x: 0, y: 1 });
  assert.equal(g.s.layer, 1);
  assert.equal(g.s.maxLayer, 1);
  assert.equal(g.s.quotaDone, false);
  assert.ok(g.docked);
});

test('ən dərin qata çatmaq səviyyəni və təkmilləşdirmələri sıfırlayıb daimi prestij gücü verir', () => {
  const g = newGame(4, { layer: 4, maxLayer: 4, quotaDone: true, lv: 30, xp: 12, money: 9876, store: { diamond: 42 } });
  Object.assign(g.s.up, { power: 3, tank: 2, furnace: 1 });
  g.recalc();
  assert.ok(g.goLayer(DQ.LAYERS.length));
  assert.equal(g.s.prestige, 1);
  assert.equal(g.s.lv, 0);
  assert.equal(g.s.xp, 0);
  assert.ok(Object.values(g.s.up).every(level => level === 0));
  assert.equal(g.s.money, 9876);
  assert.deepEqual(g.s.store, { diamond: 42 });
  assert.equal(g.s.layer, DQ.LAYERS.length);
  assert.equal(g.s.maxLayer, DQ.LAYERS.length);
  assert.equal(g.st.power, 1.1);
  assert.equal(JSON.parse(JSON.stringify(g.s)).prestige, 1);
  assert.ok(g.events.some(e => e.type === 'prestige' && e.a === 1));
  assert.ok(Math.abs(DQ.stats(Object.fromEntries(Object.keys(DQ.UPGRADES).map(id => [id, 0])), 0, 2).power - 1.21) < 1e-10);
});

test('bağlı lay kvotasız deşilmir', () => {
  const g = newGame(0);
  g.s.py = g.world.H - 16; g.s.up.power = 40; g.recalc(); g.s.fuel = 999;
  for (let i = 0; i < 600; i++) g.update({ x: 0, y: 1 });
  assert.equal(g.s.layer, 0);
  assert.ok(g.events.some(e => e.type === 'sealed'));
});

test('lava gövdəni əridir, yük itir, oyunçu evdə oyanır', () => {
  const g = newGame(3);
  carve(g.world, X - 20, SURF + 20, X + 20, SURF + 60, M.LAVA);
  g.s.py = SURF + 40; g.docked = false; g.s.cargo = { gold: 10 };
  for (let i = 0; i < 60 * 20 && !g.docked; i++) g.update(STILL);
  assert.ok(g.docked);
  assert.equal(g.s.store.gold || 0, 0);
  assert.equal(g.s.hull, g.st.hull);
});

test('lava yaxınlaşanda xəbərdarlıq səsi üçün bir dəfəlik hadisə yaranır', () => {
  const g = newGame(1);
  g.s.px = 100; g.s.py = SURF + 40;
  const x = 108, y = g.s.py | 0;
  g.world.c[y * W + x] = M.LAVA;
  g.scanFluids();
  g.scanFluids();
  assert.equal(g.inLava, 0);
  assert.equal(g.events.filter(e => e.type === 'lavaclose').length, 1);
  g.world.c[y * W + x] = M.AIR;
  g.scanFluids();
  g.world.c[y * W + x] = M.LAVA;
  g.scanFluids();
  assert.equal(g.events.filter(e => e.type === 'lavaclose').length, 2);
});

test('qazıcının görünüşü 5, 10, 15, 20 və 30-cu səviyyədə dəyişir', () => {
  const change = [];
  for (let lv = 1; lv <= 60; lv++) if (DQ.drillTier(lv) !== DQ.drillTier(lv - 1)) change.push(lv);
  assert.deepEqual(change, [5, 10, 15, 20, 30]);
  for (let i = 0; i < DQ.DRILL_LV.length; i++) assert.ok(DQ.STRINGS.az['tier' + i]);
});

test('10, 20 və 30-cu səviyyələrdə ayrıca yeni hissə açılışı yaranır', () => {
  const g = newGame(0);
  for (const level of [10, 20, 30]) {
    g.s.lv = level - 1; g.s.xp = 0; g.events.length = 0; g.recalc();
    g.addXp(DQ.xpNeed(level - 1));
    assert.ok(g.events.some(e => e.type === 'unlock' && e.a === level));
  }
});

test('daş torpaqdan ən azı 2.5 dəfə yavaş qazılır, güc artandan sonra da', () => {
  const speed = (m, over, up) => {
    const g = newGame(over.layer || 0, over);
    Object.assign(g.s.up, up); g.recalc();
    carve(g.world, X - 40, SURF + 4, X + 40, g.world.H - 12, m);
    const y0 = g.s.py = SURF + 12;
    for (let i = 0; i < 60 * 4; i++) { g.s.fuel = 99; g.update({ x: 0, y: 1 }); }
    return g.s.py - y0;
  };
  for (const [over, up] of [[{ lv: 6 }, { power: 1 }], [{ lv: 14, layer: 1 }, { power: 7, engine: 3 }], [{ lv: 21, layer: 2 }, { power: 12, engine: 7 }]]) {
    const dirt = speed(M.DIRT, over, up), stone = speed(M.STONE, over, up), hard = speed(M.HARD, over, up);
    assert.ok(dirt > stone * 2.5 && stone > hard * 1.5 && hard > 3, [dirt, stone, hard].map(v => v.toFixed(1)).join(' / '));
  }
});

test('qırılan filizin 40 faizi çantaya düşür', () => {
  const g = newGame(0);
  for (let k = 0; k < 100; k++) g.breakCell(100, 100, 100 * W + 100, M.ORE, 0, 1);
  assert.ok(Math.abs(g.bits.length - 100 * DQ.ORE_YIELD) <= 1, String(g.bits.length));
});

test('azaldılmış kvotanı artıq ödəmiş köhnə yaddaş ilişib qalmır', () => {
  const g = newGame(0, { quota: { coal: 279, copper: 219 } });
  assert.ok(g.s.quotaDone);
  assert.ok(count(g.world, M.SEAL) > 0);
  assert.equal(newGame(0, { quota: { coal: 279 } }).s.quotaDone, false);
});

test('sifariş: gəlir, "hamısını sat" ona toxunmur, ödənir və ya vaxtı keçir', () => {
  const g = newGame(0, { known: { coal: 1, copper: 1 } });
  g.update(STILL);
  assert.equal(g.s.order, null, 'ilk təkmilləşdirmədən əvvəl müştəri gəlməsin');
  g.s.up.power = 1; g.update(STILL);
  const o = g.s.order;
  assert.ok(o && o.items.every(([id, n]) => g.s.known[id] && n >= 3));
  const market = o.items.reduce((a, [id, n]) => a + n * DQ.ITEMS[id].value, 0);
  assert.equal(o.pay, Math.round(market * DQ.ORDER.pay));
  assert.equal(g.fillOrder(), 0);
  for (const [id, n] of o.items) g.s.store[id] = n + 5;
  g.sellAll();
  for (const [id, n] of o.items) assert.equal(g.s.store[id], n);
  const before = g.s.money;
  assert.equal(g.fillOrder(), o.pay);
  assert.equal(g.s.money, before + o.pay);
  assert.deepEqual(g.s.store, {});
  g.update(STILL);
  assert.equal(g.s.order, null, 'növbəti müştəri dərhal gəlməsin');
  g.s.play = g.s.nextOrder; g.update(STILL);
  assert.ok(g.s.order);
  g.s.play = g.s.order.until; g.update(STILL);
  assert.equal(g.s.order, null);
  assert.ok(g.events.some(e => e.type === 'orderlate'));
});

test('sifariş son 30 saniyədə bir dəfə həyəcan verir', () => {
  const g = newGame(0);
  g.s.order = { items: [['coal', 1]], pay: 1, until: 100, warned: false };
  g.s.play = 69.98;
  g.updateOrder();
  assert.equal(g.events.filter(e => e.type === 'orderwarning').length, 0);
  g.s.play = 70;
  g.updateOrder();
  g.updateOrder();
  assert.equal(g.events.filter(e => e.type === 'orderwarning').length, 1);
  assert.equal(g.s.order.warned, true);
});

test('sifariş sobanı bağlamır: filizi hara verəcəyini oyunçu seçir', () => {
  const g = newGame(1);
  g.s.up.furnace = 7; g.recalc();
  g.s.order = { items: [['copper', 476], ['coal', 200]], pay: 1, until: 1e9 };
  g.s.store = { coal: 93, copper: 32, copper_i: 17 };
  assert.equal(g.batches('copper'), 8);
  assert.equal(g.load('copper', 3), 3);
  assert.equal(g.furnace(60), 3);
  assert.equal(g.s.store.copper_i, 20);
  g.sellAll(); // satış isə sifarişin filizinə yenə toxunmur
  assert.equal(g.s.store.copper, 20); assert.equal(g.s.store.coal, 90);
  assert.deepEqual(g.loadAll(), { copper: 5 });
});

test('gündəlik tapşırıq saxlanır, tamamlanma bonus verir və ardıcıl günlər seriyanı artırır', () => {
  const g = newGame(0), day = '2025-01-01';
  g.s.daily = { day: '', id: '', progress: 0, goal: 0, streak: 0, lastDone: '', complete: false };
  g.syncDaily(day);
  const task = g.s.daily;
  assert.ok(['mine', 'sell', 'chest'].includes(task.id));
  assert.equal(g.dailyProgress(task.id, task.goal - 1, day), 0);
  const reward = g.dailyProgress(task.id, 1, day);
  assert.ok(reward > 0);
  assert.equal(task.complete, true);
  assert.equal(task.streak, 1);
  assert.equal(JSON.parse(JSON.stringify(g.s)).daily.lastDone, day);
  assert.ok(g.events.some(e => e.type === 'daily' && e.a === reward));

  g.syncDaily('2025-01-02');
  assert.equal(g.s.daily.streak, 1);
  g.dailyProgress(g.s.daily.id, g.s.daily.goal, '2025-01-02');
  assert.equal(g.s.daily.streak, 2);
  g.syncDaily('2025-01-04');
  assert.equal(g.s.daily.streak, 0);
});

test('xəzinə: 3-5 sandıq və kəşfiyyat bonusları bir dəfə açılır, yaddaşda qalır', () => {
  for (let i = 0; i < 6; i++) for (let seed = 1; seed < 12; seed++) {
    const w = DQ.World.generate(i, seed);
    assert.ok(w.chests.length >= 3 && w.chests.length <= 5);
    for (const c of w.chests) assert.ok(c.x > 20 && c.x < W - 20 && c.y > SURF + 60 && c.y < w.H - 30, JSON.stringify(c));
  }
  const kinds = new Set();
  for (let k = 0; k < 60; k++) {
    const g = newGame(0), c = g.world.chests[0];
    g.s.daily.complete = true;
    Math.random = DQ.rng(k + 1);
    g.docked = false; g.s.px = c.x; g.s.py = c.y - 6;
    for (let i = 0; i < 30; i++) g.update({ x: 0, y: 1 });
    const e = g.events.filter(q => q.type === 'chest');
    assert.equal(e.length, 1);
    kinds.add(e[0].a);
    assert.equal(e[0].d, e[0].a === 'skin' || e[0].a === 'potion' ? 'rare' : e[0].a === 'boost' ? 'uncommon' : 'common');
    if (e[0].a === 'money') assert.ok(g.s.money === e[0].b && e[0].b > 20);
    if (e[0].a === 'potion') assert.ok(DQ.ITEMS[e[0].b].potion && g.s.store[e[0].b] > 0);
    if (e[0].a === 'skin') assert.ok(DQ.SKINS[g.s.skin] && g.s.skins.includes(g.s.skin));
    if (e[0].a === 'boost') { assert.ok(g.s.boost); g.home('rescue'); assert.equal(g.s.boost, false); }
    if (e[0].a === 'survey') assert.ok(g.s.survey > 0);
    if (e[0].a === 'shield') assert.ok(g.s.shield > 0);
    if (e[0].a === 'surge') assert.ok(g.s.surge > 0);
    const again = DQ.World.unpack(JSON.parse(JSON.stringify(g.world.pack())));
    assert.deepEqual(again.chests, g.world.chests);
    assert.ok(again.chests[0].got);
  }
  kinds.delete('potion');
  assert.deepEqual([...kinds].sort(), ['boost', 'money', 'shield', 'skin', 'surge', 'survey']);
});

// Xəritə 200 xana enində və dayaz olanda yazılmış yaddaşı qurur
function narrow(world, h0) {
  const w0 = 200, dx = (W - w0) / 2, bottom = h0 - DQ.FLOOR, runs = [], fog = [];
  const cell = (x, y) => y >= SURF && (x < 5 || x >= w0 - 5) ? M.BEDROCK : y >= bottom ? M.SEAL : world.c[y * W + x + dx];
  for (let i = 0; i < w0 * h0; i++) runs.push(cell(i % w0, Math.floor(i / w0)), 1);
  for (let y = 0; y < Math.ceil(h0 / 4); y++) for (let x = 0; x < w0 / 4; x++) fog.push(x === 20 && y === 40 ? 77 : 0);
  const b64 = a => Buffer.from(a).toString('base64');
  return { layer: world.layerIndex, seed: world.seed, c: b64(runs), fog: b64(fog), chests: [{ x: 60, y: SURF + 100, got: true }], landmarks: [{ kind: 'fossil', x: 50, y: SURF + 120 }] };
}
test('köhnə dar xəritənin yaddaşı itmir: qazılmış şaxta ortada qalır, yanları və altı böyüyür', () => {
  const h0 = SURF + 70 * DQ.CPM + DQ.FLOOR, dx = (W - 200) / 2, src = DQ.World.generate(0, 21);
  carve(src, dx + 90, SURF, dx + 96, SURF + 200, M.AIR); carve(src, dx + 20, SURF + 200, dx + 96, SURF + 206, M.AIR);
  const p = JSON.parse(JSON.stringify(narrow(src, h0))), w = DQ.World.unpack(p);
  assert.equal(w.c.length, W * w.H);
  assert.ok(w.H > h0 && W > 200);
  for (let y = 0; y < h0 - DQ.FLOOR; y++) for (let x = 8; x < 192; x++) if (src.c[y * W + x + dx] !== M.BEDROCK) assert.equal(w.c[y * W + x + dx], src.c[y * W + x + dx], 'xana dəyişib: ' + x + ',' + y);
  for (const y of [SURF + 60, SURF + 300]) for (const x of [dx + 2, W - dx - 3]) assert.notEqual(w.c[y * W + x], M.BEDROCK, 'köhnə divar yolu kəsir');
  for (let x = 20; x < W - 20; x++) assert.notEqual(w.c[(h0 - 5) * W + x], M.SEAL, 'köhnə dib qalıb');
  assert.ok(w.c.includes(M.SEAL), 'açıq dib yeni yerində də açıqdır');
  assert.equal(w.seen[(40 * 4) * W + 20 * 4 + dx], 77, 'kəşf olunmuş yerlər sürüşməyib');
  assert.deepEqual(w.chests[0], { x: 60 + dx, y: SURF + 100, got: true });
  assert.deepEqual(w.landmarks[0], { kind: 'fossil', x: 50 + dx, y: SURF + 120 });
  for (const c of w.chests.slice(1)) assert.ok(c.x < dx || c.x > W - dx || c.y > h0 - DQ.FLOOR, 'təzə sandıq köhnə torpaqdadır');

  const s = Object.assign(DQ.newState(), { px: 93, py: SURF + 150, home: false, seed: 21 }), g = new DQ.Game(s, w);
  assert.equal(g.s.px, 93 + dx);
  assert.equal(w.get(Math.floor(g.s.px), Math.floor(g.s.py)), M.AIR, 'qazıcı öz tunelindədir');
  const again = DQ.World.unpack(JSON.parse(JSON.stringify(w.pack()))); // yeni yazılan yaddaş ikinci dəfə sürüşmür
  assert.deepEqual(again.c, w.c);
  assert.equal(new DQ.Game(JSON.parse(JSON.stringify(g.s)), again).s.px, g.s.px);
  assert.throws(() => DQ.World.unpack(Object.assign({}, p, { c: Buffer.from([1, 200, 1, 7]).toString('base64') })), /size mismatch/);
});

test('sandıqsız köhnə yaddaş açılır, altı qazılan sandıq düşür', () => {
  const w = DQ.World.generate(0, 9), p = JSON.parse(JSON.stringify(w.pack()));
  delete p.chests;
  const old = DQ.World.unpack(p);
  assert.deepEqual(old.chests, w.chests);
  const g = new DQ.Game(DQ.newState(), old), c = old.chests[0], y = c.y;
  carve(old, c.x - 6, y, c.x + 6, y + 9, M.AIR); carve(old, c.x - 6, y + 10, c.x + 6, y + 12, M.STONE);
  for (let i = 0; i < 90; i++) g.update(STILL);
  assert.equal(c.y, y + 10);
});

test('promokod pul verir, səhv kod heç nə vermir', () => {
  const g = newGame(0);
  assert.equal(g.promo('RamalinL1L5'), false);
  assert.equal(g.promo(''), false);
  assert.equal(g.promo('constructor'), false);
  assert.equal(g.s.money, 0);
  assert.equal(g.promo('RamalınL1L5onurğası'), true);
  assert.equal(g.s.money, 999999);
  assert.ok(g.events.some(e => e.type === 'promo' && e.b === 'GAMEMODE ON'));
  assert.equal(g.promo('  ramalınl1l5onurğası '), true);
});

test('bütün dillərdə eyni açarlar və eyni {0} yerləri var', () => {
  const az = DQ.STRINGS.az;
  assert.ok(DQ.LANGS.length >= 8);
  for (const l of DQ.LANGS) {
    const s = DQ.STRINGS[l];
    assert.ok(DQ.LANG_NAMES[l], l);
    assert.deepEqual(Object.keys(s).sort(), Object.keys(az).sort(), l);
    for (const k of Object.keys(az)) {
      assert.ok(s[k].trim(), l + '.' + k);
      assert.equal(s[k].includes('{0}'), az[k].includes('{0}'), l + '.' + k);
    }
  }
  assert.equal(DQ.guessLang(['tr-TR', 'en']), 'tr');
  assert.equal(DQ.guessLang(['ja', 'zz']), 'en');
  assert.equal(DQ.guessLang(undefined), 'en');
});

test('hər iksirin adı və qısa təsviri bütün dillərdə var', () => {
  for (const [lang, words] of Object.entries(DQ.STRINGS)) for (const key of Object.keys(DQ.POTIONS)) {
    assert.ok(words['potion_' + key], `${lang}: potion_${key}`);
    assert.ok(words['potion_' + key + '_desc'], `${lang}: potion_${key}_desc`);
  }
});

test('gün dövrü dolanır, ayarlarda sabitlənən vaxt dəyişmir', () => {
  for (let p = 0; p < 3 * DQ.DAY_SEC; p += 7) { const t = DQ.dayTime('auto', p); assert.ok(t >= 0 && t < 1); }
  assert.ok(Math.abs(DQ.dayTime('auto', 10) - DQ.dayTime('auto', 10 + DQ.DAY_SEC)) < 1e-9);
  for (const m of ['dawn', 'day', 'sunset', 'night']) assert.equal(DQ.dayTime(m, 5), DQ.dayTime(m, 500));
});

test('günəş vaxt seçimləri arasında dövrəvi və hamar hərəkət edir', () => {
  assert.equal(DQ.blendDay(0.9, 0.1, 0), 0.9);
  assert.ok(Math.abs(DQ.blendDay(0.9, 0.1, 0.5)) < 1e-9);
  assert.ok(Math.abs(DQ.blendDay(0.9, 0.1, 1) - 0.1) < 1e-9);
});

test('menyu düyməsinin üslubu filiz ikonlarına toxunmur', () => {
  // itemIcon-un sinfi də .item-dir: çılpaq .item qaydası ona boşluq verib ikonu gizlədirdi
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../css/style.css'), 'utf8');
  for (const m of css.matchAll(/(?:^|[,}])\s*\.item\s*[:,{]/gm)) assert.fail('çılpaq .item qaydası: ' + m[0].trim());
});

test('mahnıların taktları tamdır və melodiya akkorda uyğundur', () => {
  assert.ok(Object.keys(DQ.SONGS).length >= 9);
  for (const [id, s] of Object.entries(DQ.SONGS)) {
    const bar = s.bar || 16;
    for (const k of ['arp', 'bass', 'k', 's', 'h', 'r']) if (s[k]) assert.equal(s[k].length, bar, id + '.' + k);
    assert.ok(DQ.MODES[s.mode], id); assert.match(s.form, /^[aAbB]+$/);
    let strong = 0, fits = 0;
    for (const p of 'AB') {
      const bars = s[p].lead.split(' ');
      assert.equal(bars.length, 8, id + p); assert.equal(s[p].chords.length, 8, id + p);
      bars.forEach((b, i) => {
        assert.match(b, /^[0-9a-e.-]+$/); assert.equal(b.length, bar, `${id}.${p} takt ${i + 1}`);
        for (const k of bar === 12 ? [0, 4, 8] : [0, 8]) if (/[0-9a-e]/.test(b[k])) {
          strong++;
          if ([0, 2, 4, s.seventh ? 6 : 0].includes((parseInt(b[k], 16) - s[p].chords[i] + 21) % 7)) fits++;
        }
      });
    }
    assert.ok(fits / strong >= 0.75, `${id}: ${fits}/${strong}`);
  }
});

test('hər yeni şaxtada mahnı dəyişir və hamısının 8 dildə adı var', () => {
  for (const id of DQ.SONG_LIST) for (const l of DQ.LANGS) assert.ok(DQ.STRINGS[l]['song_' + id], l + '.' + id);
  const g = newGame(0, { money: 0 }), heard = new Set();
  let prev = DQ.nextSong(0);
  assert.equal(prev, 'soil');
  for (let layer = 0; layer < 10; layer++) for (let k = 0; k < (layer % 3) + 1; k++) {
    if (layer > g.s.maxLayer) g.s.quotaDone = true;
    if (!layer && !k) continue;
    assert.ok(g.goLayer(layer));
    assert.ok(DQ.SONGS[g.s.song], g.s.song);
    assert.notEqual(g.s.song, prev, `qat ${layer}, şaxta ${k}`);
    if (!k && layer < DQ.LAYERS.length) assert.equal(g.s.song, DQ.LAYERS[layer].key);
    heard.add(prev = g.s.song);
  }
  assert.ok(heard.size >= 7);
});

test('hər qat hekayəsini bütün səkkiz dildə göstərmək üçün tərcümə var', () => {
  for (const layer of DQ.LAYERS) for (const lang of DQ.LANGS) {
    assert.ok(DQ.STRINGS[lang]['story_' + layer.key], lang + '.' + layer.key);
  }
  for (const lang of DQ.LANGS) assert.ok(DQ.STRINGS[lang].story_abyss, lang + '.abyss');
});

test('ikonların sətirləri bərabərdir və hər təkmilləşdirmənin ikonu var', () => {
  for (const [name, [pal, rows]] of Object.entries(DQ.ICONS)) for (const r of rows) {
    assert.equal(r.length, rows.length, name + ': ' + r);
    for (const ch of r) assert.ok('.#okw'.includes(ch) || pal[ch], name + ' rəng: ' + ch);
  }
  for (const id of Object.keys(DQ.UPGRADES)) assert.ok(DQ.ICONS[id], id);
});

test('səs ayarları: köhnə yaddaş qalır, çatmayan və xarab dəyər ilkin olur', () => {
  const old = DQ.fixSound({ sfx: 0.25, music: 0, lang: 'az', vibro: false }); // əvvəlki versiyanın yaddaşı
  assert.deepEqual([old.sfx, old.music, old.lang, old.vibro], [0.25, 0, 'az', false]);
  assert.deepEqual([old.master, old.bass, old.treble, old.night], [1, 0, 0, false]);
  assert.deepEqual(old.mix, { drill: 1, fx: 1, boss: 1, nature: 1, alert: 1 });

  const bad = DQ.fixSound({ master: 9, sfx: 'x', music: NaN, bass: -99, treble: null, night: 'yes', mix: { boss: 0.3, fx: -2, drill: 'a', other: 5 } });
  assert.deepEqual([bad.master, bad.sfx, bad.music, bad.bass, bad.treble, bad.night], [1, DQ.SOUND.sfx, DQ.SOUND.music, -12, 0, false]);
  assert.deepEqual(bad.mix, { drill: 1, fx: 0, boss: 0.3, nature: 1, alert: 1 });
});

test('səs kanalları: hər hadisə mövcud kanala gedir və hər kanalın adı bütün dillərdə var', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/audio.js'), 'utf8');
  const heard = new Set([...src.matchAll(/case '(\w+)'/g)].map(m => m[1]));
  for (const [e, ch] of Object.entries(DQ.SOUND_ROUTE)) { assert.ok(DQ.CHANNELS.includes(ch), ch); assert.ok(heard.has(e), e + ' adlı səs yoxdur'); }
  for (const lang of DQ.LANGS) for (const ch of DQ.CHANNELS) assert.ok(DQ.STRINGS[lang]['ch_' + ch], lang + ' ' + ch);
});

// --- giriş hədiyyələri ---
const dayN = n => new Date(Date.UTC(2030, 0, n)).toISOString().slice(0, 10);
const giftGame = over => { const g = newGame(0, over); g.s.gift = { day: '', n: 0, got: [], week: 0 }; g.events.length = 0; return g; };

test('giriş hədiyyəsi yalnız basanda alınır, almayanda yığılır', () => {
  const g = giftGame();
  g.syncGift(dayN(1)); g.syncGift(dayN(1));
  assert.deepEqual(g.giftsReady(), [0], 'gündə bir hədiyyə');
  assert.equal(g.s.money, 0, 'özü alınmır');
  g.syncGift(dayN(2)); g.syncGift(dayN(5)); // arada girməsə də həftə davam edir
  assert.deepEqual(g.giftsReady(), [0, 1, 2]);
  const bombs = g.s.tools.dynamite;
  assert.ok(g.takeGifts([1]));
  assert.equal(g.s.tools.dynamite, bombs + DQ.GIFTS[1].dynamite);
  assert.deepEqual(g.giftsReady(), [0, 2]);
  assert.equal(g.takeGifts([1]), null, 'eyni gün iki dəfə alınmır');
  assert.equal(g.takeGifts([5]), null, 'gələcək gün alınmır');
  const pay = g.giftOf(0).money;
  assert.ok(pay >= DQ.upgradeCost('power', 0), 'ilk hədiyyə ilk hissəyə çatır');
  g.takeGifts();
  assert.equal(g.s.money, pay);
  assert.deepEqual(g.giftsReady(), []);
  assert.ok(Object.keys(g.s.store).some(id => DQ.ITEMS[id].potion));
});

test('həftə dolanda alınmayan hədiyyələr özü alınır və yeni həftə başlayır', () => {
  const g = giftGame({ skins: ['ruby'] });
  for (let n = 1; n <= 7; n++) g.syncGift(dayN(n));
  assert.equal(g.giftsReady().length, 7);
  g.takeGifts([0]);
  const money = g.s.money, bombs = g.s.tools.dynamite, rest = g.giftOf(3).money + g.giftOf(6).money;
  assert.equal(g.s.gift.week, 0, 'yeddinci gün hələ özü alınmır');
  g.events.length = 0;
  g.syncGift(dayN(8));
  assert.equal(g.s.money, money + rest);
  assert.equal(g.s.tools.dynamite, bombs + 5);
  assert.equal(g.s.skins.length, 2);
  assert.equal(g.s.skin, '', 'özü alınan rəng qazıcının görünüşünü dəyişmir');
  const e = g.events.filter(q => q.type === 'gift');
  assert.equal(e.length, 1); assert.equal(e[0].b, true); assert.deepEqual(e[0].a.days, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([g.s.gift.week, g.s.gift.n, g.s.gift.got.length], [1, 1, 0]);
  assert.deepEqual(g.giftsReady(), [0]);
  // hamısı vaxtında alınıbsa, yeni həftədə artıq heç nə verilmir
  g.takeGifts(); for (let n = 9; n <= 14; n++) { g.syncGift(dayN(n)); g.takeGifts(); }
  const all = g.s.money; g.syncGift(dayN(15));
  assert.equal(g.s.money, all); assert.equal(g.s.gift.week, 2);
});

test('saat geri çəkiləndə hədiyyə verilmir, amma sonrakı gün yenə gəlir', () => {
  const g = giftGame();
  g.syncGift(dayN(20)); g.syncGift(dayN(3));
  assert.equal(g.s.gift.n, 1);
  g.syncGift(dayN(4));
  assert.equal(g.s.gift.n, 2);
});

test('hədiyyənin pulu qatla böyüyür, rənglər bitəndə yerinə pul gəlir', () => {
  const a = giftGame(), b = giftGame({ maxLayer: 4 });
  assert.ok(b.giftOf(0).money > a.giftOf(0).money * 10);
  const c = giftGame({ skins: Object.keys(DQ.SKINS) });
  assert.ok(c.giftOf(6).money > a.giftOf(6).money);
  c.s.gift.n = 7; c.takeGifts([6]);
  assert.equal(c.s.skins.length, Object.keys(DQ.SKINS).length);
});

// --- öyrədici ---
test('köhnə yaddaş: oynamağı bilənə dərs təzədən başlamır, irəliləyiş qalır', () => {
  const old = DQ.newState();
  Object.assign(old, { tut: 5, rode: true, money: 777 }); delete old.gift;
  const g = new DQ.Game(old);
  assert.equal(g.s.guide, -1); assert.equal(g.s.money, 777); assert.equal(g.s.tut, undefined);
  assert.equal(g.giftsReady().length, 1);
  const ui = { tab: null, pick: 'power', gift: false };
  assert.equal(DQ.guideNow(g, ui), null);
  assert.equal(DQ.tipNow(g, ui).id, 'gift', 'köhnə oyunçuya yalnız yeni hədiyyə deyilir');
  g.s.tips.gift = 1; g.s.quotaDone = true;
  assert.equal(DQ.tipNow(g, ui), null);
  assert.equal(new DQ.Game(JSON.parse(JSON.stringify(g.s))).s.guide, -1);
  assert.equal(new DQ.Game(Object.assign(DQ.newState(), { tut: 2 })).s.guide, 0);
});

test('öyrədici: hər addım oyunçunun öz işi ilə bitir', () => {
  const g = newGame(0), ui = { tab: null, pick: 'power', gift: false }, id = () => DQ.GUIDE[g.s.guide], text = () => (DQ.guideNow(g, ui) || {}).text;
  g.s.gift = { day: dayN(1), n: 1, got: [], week: 0 };
  assert.equal(DQ.guideStep(g, ui), 0); assert.equal(text(), 'g_dive');
  board(g); DQ.guideStep(g, ui); assert.equal(id(), 'dig');
  for (let i = 0; i < 600 && g.depth <= 3; i++) g.update(DOWN);
  g.s.cargo = {}; DQ.guideStep(g, ui); assert.equal(id(), 'ore');
  g.s.cargo = { copper: 12 }; DQ.guideStep(g, ui); assert.equal(text(), 'g_home');
  g.s.cargo = {}; DQ.guideStep(g, ui); assert.equal(id(), 'ore', 'yük itibsə yenə filiz yığmaq lazımdır');
  g.s.cargo = { copper: 12 }; DQ.guideStep(g, ui);
  g.home('dock'); g.s.store.copper = 12; DQ.guideStep(g, ui); assert.equal(text(), 'g_sell');
  ui.tab = 'store'; assert.equal(text(), 'g_sell2');
  g.sellAll(); DQ.guideStep(g, ui); assert.equal(id(), 'sell', 'satış xəbəri hələ çatmayıb, dərs geri qayıtmır');
  DQ.guideStep(g, ui, 'sold'); g.events.length = 0; assert.equal(id(), 'gift');
  ui.tab = null; assert.equal(text(), 'g_gift'); ui.gift = true; assert.equal(text(), 'g_gift2');
  g.takeGifts([0]); DQ.guideStep(g, ui, 'gift'); assert.equal(id(), 'shop');
  assert.equal(DQ.guideNow(g, ui), null, 'hədiyyə pəncərəsi açıqdır, növbəti addım gözləyir');
  ui.gift = false; assert.equal(text(), 'g_shop');
  const money = g.s.money; g.s.money = 0; assert.equal(text(), 'g_poor'); g.s.money = money;
  assert.ok(g.buy('power')); DQ.guideStep(g, ui, 'bought'); assert.equal(text(), 'g_quota');
  ui.tab = 'quota'; DQ.guideStep(g, ui); assert.equal(id(), 'end'); assert.equal(text(), 'g_end');
});

test('ipucları bir dəfə və öz yerində çıxır, mətnləri 8 dildə var', () => {
  const g = newGame(0, { guide: -1 }), ui = { tab: 'furnace', pick: 'power', gift: false };
  assert.equal(DQ.tipNow(g, ui).id, 'furnace');
  g.s.tips.furnace = 1; assert.equal(DQ.tipNow(g, ui), null);
  board(g); ui.tab = null; g.s.fuel = 2;
  assert.equal(DQ.tipNow(g, ui).id, 'fuel');
  g.s.guide = 1; assert.equal(DQ.tipNow(g, ui), null, 'dərs gedəndə yalnız təhlükə sözə qarışır');
  g.lavaDist = g.st.radius + 1; assert.equal(DQ.tipNow(g, ui).id, 'lava');
  for (const lang of DQ.LANGS) for (const q of DQ.TIPS) assert.ok(DQ.STRINGS[lang]['tip_' + q.id], lang + ' ' + q.id);
});
