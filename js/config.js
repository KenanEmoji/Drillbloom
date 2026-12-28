// Bütün balans rəqəmləri buradadır: materiallar, filizlər, qatlar, təkmilləşdirmələr.
(function (DQ) {
  'use strict';

  DQ.W = 280;        // dünyanın eni (xana)
  DQ.SURF = 70;      // yer səthinin sətri
  DQ.CPM = 6;        // 1 metr = 6 xana
  DQ.HOME_X = 140;
  DQ.FLOOR = 10;     // dibdəki bağlı layın qalınlığı

  const M = DQ.M = {
    AIR: 0, DIRT: 1, STONE: 2, HARD: 3, SAND: 4, WATER: 5, LAVA: 6,
    OBSIDIAN: 7, BEDROCK: 8, SEAL: 9, GRASS: 10, ORE: 16,
  };

  // value: 1 vahidin qiyməti, smelt: külçəyə çevrilir
  DQ.ORES = [
    { id: 'coal',     value: 2,   xp: 1,   hard: 1.2, smelt: false, color: [58, 60, 70],    hi: [112, 118, 134] },
    { id: 'copper',   value: 5,   xp: 2,   hard: 1.4, smelt: true,  color: [214, 112, 58],  hi: [255, 176, 120] },
    { id: 'iron',     value: 12,  xp: 4,   hard: 1.6, smelt: true,  color: [186, 170, 160], hi: [236, 226, 214] },
    { id: 'silver',   value: 28,  xp: 8,   hard: 1.6, smelt: true,  color: [170, 196, 214], hi: [240, 250, 255] },
    { id: 'gold',     value: 60,  xp: 14,  hard: 1.6, smelt: true,  color: [240, 184, 40],  hi: [255, 238, 140] },
    { id: 'sapphire', value: 105, xp: 22,  hard: 1.9, smelt: false, color: [52, 112, 236],  hi: [160, 206, 255] },
    { id: 'ruby',     value: 165, xp: 32,  hard: 1.9, smelt: false, color: [222, 40, 78],   hi: [255, 160, 176] },
    { id: 'titanium', value: 240, xp: 45,  hard: 2.1, smelt: true,  color: [120, 214, 190], hi: [214, 255, 242] },
    { id: 'diamond',  value: 420, xp: 70,  hard: 2.3, smelt: false, color: [150, 236, 255], hi: [255, 255, 255] },
    { id: 'plasma',   value: 730, xp: 110, hard: 2.6, smelt: false, color: [226, 86, 255],  hi: [255, 206, 255], glow: true },
    { id: 'tin',      value: 7,   xp: 3,   hard: 1.3, smelt: true,  color: [142, 169, 178], hi: [218, 241, 238] },
    { id: 'amber',    value: 24,  xp: 6,   hard: 1.5, smelt: false, color: [194, 112, 42],  hi: [255, 203, 108], glow: true },
    { id: 'cobalt',   value: 95,  xp: 19,  hard: 2.0, smelt: true,  color: [48, 94, 194],   hi: [143, 191, 255] },
    { id: 'amethyst', value: 180, xp: 30,  hard: 2.2, smelt: false, color: [137, 72, 196],  hi: [224, 171, 255], glow: true },
    { id: 'meteorite',value: 360, xp: 52,  hard: 2.5, smelt: true,  color: [83, 91, 112],   hi: [187, 217, 255] },
  ];
  DQ.ORE_INDEX = {};
  DQ.ORES.forEach((o, i) => { DQ.ORE_INDEX[o.id] = i; });

  DQ.ORE_YIELD = 0.4;  // qırılan filiz xanalarının neçəsindən parça düşür: çanta tez dolmasın
  DQ.ORES_PER_INGOT = 4;
  DQ.INGOT_BONUS = 2.2;

  // Anbardakı hər şey: filizlər + "<filiz>_i" külçələri
  DQ.ITEMS = {};
  DQ.ORES.forEach((o, i) => {
    DQ.ITEMS[o.id] = { id: o.id, ore: i, ingot: false, value: o.value };
    if (o.smelt) {
      DQ.ITEMS[o.id + '_i'] = {
        id: o.id + '_i', ore: i, ingot: true,
        value: Math.round(o.value * DQ.ORES_PER_INGOT * DQ.INGOT_BONUS),
      };
    }
  });
  DQ.POTIONS = {
    fuel: { value: 1, color: [247, 182, 60] },
    hull: { value: 1, color: [226, 55, 74] },
    speed: { value: 1, color: [99, 202, 255] },
    cargo: { value: 1, color: [141, 107, 214] },
    magnet: { value: 1, color: [255, 115, 185] },
    cooling: { value: 1, color: [82, 214, 231] },
    calm: { value: 1, color: [126, 201, 145] },
    patience: { value: 1, color: [242, 170, 102] },
    glow: { value: 1, color: [255, 220, 92] },
    reserve: { value: 1, color: [201, 230, 160] },
  };
  Object.entries(DQ.POTIONS).forEach(([key, potion], i) => {
    const id = 'potion_' + key;
    potion.id = id;
    DQ.ITEMS[id] = { id, ore: i % DQ.ORES.length, ingot: false, value: potion.value, potion: key };
  });

  const solid = DQ.SOLID = new Uint8Array(64);
  const mobile = DQ.MOBILE = new Uint8Array(64);
  const hard = DQ.HARDNESS = new Float32Array(64);
  [M.DIRT, M.STONE, M.HARD, M.SAND, M.OBSIDIAN, M.BEDROCK, M.SEAL, M.GRASS].forEach(m => { solid[m] = 1; });
  [M.SAND, M.WATER, M.LAVA].forEach(m => { mobile[m] = 1; });
  hard[M.GRASS] = 0.6; hard[M.DIRT] = 1; hard[M.SAND] = 0.5; hard[M.STONE] = 3.4;
  hard[M.HARD] = 8; hard[M.OBSIDIAN] = 6; hard[M.SEAL] = 3; hard[M.BEDROCK] = Infinity;
  DQ.ORES.forEach((o, i) => { solid[M.ORE + i] = 1; hard[M.ORE + i] = o.hard; });

  // ores: [id, çəki, hansı dərinlikdən (0..1)]
  DQ.LAYERS = [
    {
      key: 'soil', hard: 1, meters: 80, veins: 1.25, water: 8, lava: 0, sand: 3, caves: 0.80,
      dirt: [140, 83, 56], stone: [80, 102, 120], rock: [48, 65, 84], tunnel: [22, 30, 39],
      skyTop: [50, 79, 112], skyBottom: [233, 159, 108], hill: [92, 72, 97], open: true,
      ores: [['coal', 10, 0], ['copper', 7, 0.05], ['tin', 5, 0], ['amber', 1.5, 0.15], ['iron', 2.5, 0.45]],
      quota: [['coal', 200], ['copper', 170]],
    },
    {
      key: 'sand', hard: 2.2, meters: 100, veins: 1.2, water: 7, lava: 3, sand: 26, caves: 0.80,
      dirt: [194, 141, 74], stone: [134, 99, 63], rock: [91, 61, 49], tunnel: [44, 31, 27],
      skyTop: [20, 29, 45], skyBottom: [108, 69, 49], hill: [52, 38, 38],
      ores: [['coal', 5, 0], ['copper', 6, 0], ['tin', 4, 0], ['amber', 3, 0.05], ['iron', 7, 0.05], ['silver', 3, 0.4]],
      quota: [['iron', 135], ['copper_i', 20]],
    },
    {
      key: 'ice', hard: 6.5, meters: 115, veins: 1.2, water: 32, lava: 3, sand: 5, caves: 0.77,
      dirt: [79, 131, 160], stone: [54, 91, 122], rock: [32, 63, 91], tunnel: [18, 34, 48],
      skyTop: [12, 27, 47], skyBottom: [48, 100, 133], hill: [30, 58, 82],
      ores: [['coal', 4, 0], ['iron', 4, 0], ['silver', 7, 0], ['cobalt', 3, 0.1], ['gold', 4, 0.25], ['sapphire', 2.4, 0.45], ['amethyst', 2, 0.5]],
      quota: [['silver_i', 35], ['sapphire', 70]],
    },
    {
      key: 'magma', hard: 15, meters: 130, veins: 1.2, water: 6, lava: 35, sand: 5, caves: 0.78,
      dirt: [136, 62, 58], stone: [78, 47, 57], rock: [49, 31, 48], tunnel: [31, 18, 29],
      skyTop: [25, 10, 23], skyBottom: [139, 49, 32], hill: [68, 23, 34],
      ores: [['coal', 4, 0], ['silver', 3, 0], ['gold', 7, 0], ['cobalt', 3, 0], ['ruby', 4, 0.2], ['meteorite', 2.2, 0.3], ['titanium', 2.4, 0.5]],
      quota: [['gold_i', 95], ['ruby', 240]],
    },
    {
      key: 'core', hard: 34, meters: 150, veins: 1.3, water: 15, lava: 23, sand: 0, caves: 0.75,
      dirt: [89, 64, 143], stone: [58, 47, 112], rock: [35, 29, 82], tunnel: [20, 18, 43],
      skyTop: [11, 8, 31], skyBottom: [91, 48, 151], hill: [38, 24, 83],
      ores: [['coal', 4, 0], ['gold', 3, 0], ['titanium', 6, 0], ['amethyst', 2.5, 0.1], ['meteorite', 2, 0.2], ['diamond', 4, 0.2], ['plasma', 2.2, 0.5]],
      quota: [['titanium_i', 50], ['diamond', 125], ['plasma', 50]],
    },
  ];

  // 5-ci qatdan sonra sonsuz qatlar: sərtlik və kvota artır, damarlar zənginləşir
  DQ.getLayer = function (i) {
    if (i < DQ.LAYERS.length) return DQ.LAYERS[i];
    const k = i - DQ.LAYERS.length + 1;
    const look = DQ.LAYERS[1 + ((k - 1) % 4)];
    const grow = Math.pow(1.3, k);
    return Object.assign({}, look, {
      key: 'abyss', n: k, hard: 34 * Math.pow(1.45, k), meters: 150,
      veins: Math.min(2.2, 1.3 + k * 0.1), water: 16, lava: 26 + Math.min(k * 3, 22), sand: 6,
      ores: [['coal', 4, 0], ['cobalt', 3, 0], ['titanium', 5, 0], ['amethyst', 2, 0], ['meteorite', 2, 0.05], ['diamond', 6, 0], ['plasma', 3 + k * 0.5, 0.1]],
      quota: [
        ['titanium_i', Math.round(110 * grow)],
        ['diamond', Math.round(450 * grow)],
        ['plasma', Math.round(290 * grow)],
      ],
    });
  };
  DQ.layerOffset = function (i) {
    let m = 0;
    for (let k = 0; k < i; k++) m += DQ.getLayer(k).meters;
    return m;
  };

  // Bir addımda (1/60 san) yumşaq xananın qırılma ehtimalı. Kök güc artdıqca daşla torpağın fərqini saxlayır
  DQ.bite = (power, layerHard) => 0.27 * Math.pow(power / layerHard, 0.62);

  // Sifarişlər: müştəri filiz istəyir, bazardan baha alır, gözləmə vaxtı bitəndə gedir (saniyə)
  DQ.GUESTS = 18; // müştəri tipləri, görünüşləri js/guests.js-dədir
  DQ.ORDER = { pay: 1.6, time: 300, wait: 60, share: [0.4, 0.2] };
  // Giriş hədiyyələri, 7 gün. bag: ən dərin qatın neçə çanta filizinin pulu
  DQ.GIFTS = [{ bag: 0.3 }, { dynamite: 2 }, { potion: 1 }, { bag: 0.6 }, { dynamite: 3 }, { potion: 1 }, { bag: 1.5, potion: 1, skin: 1 }];
  DQ.BOOST = 2.5; // xəzinədən çıxan güc, evə qayıdana qədər

  // max: 0 = limitsiz
  DQ.UPGRADES = {
    power:   { base: 30,  grow: 1.62, max: 0 },
    tank:    { base: 35,  grow: 1.60, max: 20 },
    cargo:   { base: 40,  grow: 1.66, max: 20 },
    engine:  { base: 60,  grow: 1.95, max: 12 },
    size:    { base: 350, grow: 5.2,  max: 5 },
    magnet:  { base: 90,  grow: 2.6,  max: 6 },
    light:   { base: 70,  grow: 2.6,  max: 6 },
    armor:   { base: 120, grow: 2.3,  max: 10 },
    furnace: { base: 220, grow: 2.5,  max: 10 },
    sonar:   { base: 150, grow: 2.35, max: 8 },
    thermal: { base: 180, grow: 2.4, max: 8 },
    recycler:{ base: 210, grow: 2.45, max: 8 },
    drone:   { base: 260, grow: 2.55, max: 8 },
    blast:   { base: 140, grow: 2.1, max: 9 },
  };
  DQ.upgradeCost = function (id, lv) {
    const u = DQ.UPGRADES[id];
    return Math.round(u.base * Math.pow(u.grow, lv));
  };

  // Səviyyələrdən hesablanan bütün göstəricilər
  DQ.stats = function (up, drillLv, prestige = 0) {
    return {
      power: Math.pow(1.1, prestige) * Math.pow(1.22, up.power) * (1 + 0.05 * drillLv),
      fuel: 32 + 9 * up.tank,
      cargo: Math.round(50 * Math.pow(1.2, up.cargo) + 8 * up.drone),
      speed: 19 * (1 + 0.09 * up.engine),
      radius: 4.2 + 0.65 * up.size,
      magnet: 10 + 3.5 * up.magnet + 2 * up.drone,
      sonar: up.sonar ? 18 + 5 * up.sonar : 0,
      light: 24 + 4.5 * up.light,
      hull: 60 + 25 * up.armor,
      blast: 6 + (up.blast || 0), // bombanın partlayış radiusu, xana
      heat: 1 - Math.pow(0.86, up.armor) * Math.pow(0.86, up.thermal),
      fuelUse: Math.pow(0.92, up.recycler),
      smelt: up.furnace ? 0.5 * Math.pow(1.5, up.furnace - 1) : 0, // külçə / saniyə
    };
  };
  // Xəzinədən çıxan gövdə rəngləri (js/drill.js mərhələnin rənglərinin üstünə yazır)
  DQ.SKINS = {
    ruby: { hull: '#dc3350', hullD: '#7a1428', hullL: '#ff9096', trim: '#ffd25a', flame: ['#ff4a5a', '#ffd0c0'] },
    ocean: { hull: '#2f86dc', hullD: '#174a86', hullL: '#8cd0ff', trim: '#f2f6f8', flame: ['#3a9cff', '#d6f2ff'] },
    jade: { hull: '#3fae5a', hullD: '#1d6134', hullL: '#a8ee9c', trim: '#f7e08a', flame: ['#58d04a', '#e6ffb0'] },
    snow: { hull: '#e6edf2', hullD: '#93a3b0', hullL: '#ffffff', trim: '#e2374a', flame: ['#a8d8ff', '#ffffff'] },
    night: { hull: '#443c54', hullD: '#1e1828', hullL: '#8a80a4', trim: '#f7b63c', flame: ['#f7b63c', '#fff0b0'] },
    candy: { hull: '#f070c0', hullD: '#94306c', hullL: '#ffc0e6', trim: '#7fe3ea', flame: ['#ff7ad0', '#ffe0f4'] },
  };
  // Qazıcının görünüşü bu səviyyələrdə dəyişir
  DQ.DRILL_LV = [0, 5, 10, 15, 20, 30];
  DQ.drillTier = lv => { let t = 0; while (t + 1 < DQ.DRILL_LV.length && lv >= DQ.DRILL_LV[t + 1]) t++; return t; };

  // Gün dövrü: 0 = günəş doğur, 0.6 = batır, sonra gecə. Ayarlarda vaxtı sabitləmək olur
  DQ.DAY_SEC = 360;
  DQ.DAY_FIXED = { dawn: 0.07, day: 0.3, sunset: 0.512, night: 0.8 };
  DQ.dayTime = (mode, play) => (mode in DQ.DAY_FIXED ? DQ.DAY_FIXED[mode] : (0.47 + play / DQ.DAY_SEC) % 1);
  DQ.blendDay = (from, to, progress) => {
    const delta = (to - from + 1) % 1, p = Math.max(0, Math.min(1, progress));
    return (from + delta * p * p * (3 - 2 * p)) % 1;
  };

  // Hər yeni şaxtada mahnı dəyişir: qatın öz mahnısı (adı qatın açarı ilə eynidir), eyni qat təzələnəndə əlavələr
  const DEEP = ['abyss', 'magma', 'ice', 'core'];
  DQ.nextSong = function (layer, prev, same) {
    const over = layer - DQ.LAYERS.length, list = [over < 0 ? DQ.LAYERS[layer].key : DEEP[over % DEEP.length], 'forge', 'night'];
    const i = same ? list.indexOf(prev) + 1 : 0;
    return list[i % 3] === prev ? list[(i + 1) % 3] : list[i % 3];
  };

  // Promokodlar: böyük-kiçik hərf və boşluq fərq etmir. Yeni kod üçün bir sətir əlavə et
  DQ.PROMO = {
    'RamalınL1L5onurğası': { money: 999999, text: 'GAMEMODE ON' },
  };
  const promoKey = s => String(s).normalize('NFC').replace(/\s+/g, '').toLocaleLowerCase('az');
  DQ.findPromo = function (text) {
    const k = Object.keys(DQ.PROMO).find(c => promoKey(c) === promoKey(text));
    return k ? DQ.PROMO[k] : null;
  };

  DQ.xpNeed = lv => Math.round(60 * Math.pow(1.3, lv));
})(globalThis.DQ = globalThis.DQ || {});
