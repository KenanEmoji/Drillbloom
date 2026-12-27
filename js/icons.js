// Piksel ikonlar. Hər hərf bir rəngdir; rənglər ikonun öz palitrasından, yoxsa ümumidən götürülür.
(function (DQ) {
  'use strict';
  const COMMON = { '#': '#f4e3c1', o: '#f7b63c', k: '#1a100c', w: '#fff6df' };

  // [palitra, sətirlər]
  const ICONS = DQ.ICONS = {
    // təkmilləşdirmələr: rəngi qazıcıdakı hissənin rəngi ilə eynidir
    power: [{ a: '#c3ced6', b: '#7d8b97' }, ['....kkkk....', '...kaaabk...', '...kaaabk...', '..kkkkkkkk..', '..kwaaaabk..', '...kkkaabk..', '...kwaabk...', '....kkabk...', '....kwabk...', '.....kkk....', '.....kak....', '......k.....']],
    tank: [{ a: '#6fae3e', b: '#457a28', c: '#ffd25a' }, ['...kkkkkk...', '..kwk..kkkk.', '..kkkkkkaak.', '.kwaaaaaabk.', '.kaaaacaabk.', '.kaaaccaabk.', '.kaaccccabk.', '.kaaccccabk.', '.kaaaccaabk.', '.kaaaaaaabk.', '.kbbbbbbbbk.', '..kkkkkkkk..']],
    cargo: [{ a: '#b07a48', b: '#7d5230', c: '#6fc9e0' }, ['....c..c....', '...cwccwc...', '..cccccccc..', 'kkkkkkkkkkkk', 'kwaaaaaaaabk', 'kakkkkkkkkbk', 'kaaaaaaaaabk', 'kakkkkkkkkbk', 'kaaaaaaaaabk', 'kbbbbbbbbbbk', '.kkkkkkkkkk.', '............']],
    engine: [{ a: '#9aa4ac', b: '#626b73', c: '#ff7a2a', w: '#ffe08a' }, ['...kkkkkk...', '..kaaaaabk..', '..kaaaaabk..', '.kaaaaaaabk.', '.kkkkkkkkkk.', '..cccwwccc..', '...cwwwwc...', '...ccwwcc...', '....cwwc....', '....ccwc....', '.....cc.....', '.....c......']],
    size: [{ a: '#f7b63c', b: '#a86c1a', c: '#c3ced6' }, ['............', '..k......k..', '.kak....kak.', 'kaakkkkkkaak', 'aaaaaaaaaaaa', 'kaakkkkkkaak', '.kak....kak.', '..k.cccc.k..', '...cwcccc...', '...cccccc...', '....cccc....', '.....cc.....']],
    magnet: [{ a: '#e2374a', b: '#a01f34' }, ['.kkkk..kkkk.', '.kwwk..kwwk.', '.kwwk..kwwk.', '.kaak..kabk.', '.kaak..kabk.', '.kaak..kabk.', '.kaak..kabk.', '.kaaakkaabk.', '.kaaaaaaabk.', '..kaaaaabk..', '...kbbbbk...', '....kkkk....']],
    light: [{ a: '#ffd95a', b: '#8a8084', c: '#f7b63c' }, ['....kkkk....', '.c.kaaaak.c.', '..kawaaaak..', '..kwaaaaak..', 'c.kwaaaaak.c', '..kaaaaaak..', '.c.kaaaak.c.', '....kaak....', '....kbbk....', '....kkkk....', '....kbbk....', '.....kk.....']],
    armor: [{ a: '#8fa3b3', b: '#5f7180', c: '#f7b63c', w: '#dbe6ee' }, ['.kkkkkkkkkk.', '.kwwaaaabbk.', '.kwaaaaabbk.', '.kwaaccabbk.', '.kwaccccbbk.', '.kwaaccabbk.', '.kwaaaaabbk.', '..kaaaabbk..', '..kaaaabbk..', '...kaabbk...', '....kabk....', '.....kk.....']],
    furnace: [{ a: '#b4584a', b: '#7a382f', c: '#ff7a2a', w: '#ffe08a' }, ['.......kkkk.', '.......kabk.', '..kkkkkkabk.', '.kaaaaaaaabk', 'kaaaaaaaaabk', 'kaakkkkkkabk', 'kakccwcckkbk', 'kakcwwwcckbk', 'kakcwwwcckbk', 'kakkkkkkkkbk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk']],
    blast: [{ a: '#2d2a38', b: '#4c4864', h: '#dfe6ff', c: '#d8c49a', y: '#ffd25a' }, ['.......kk.y.', '......kcck..', '.....kck.k..', '...kkkkk....', '..kabbaak...', '.kabhbaaak..', '.kabbbaaak..', '.kaabaaaak..', '.kaaaaaaak..', '..kaaaaak...', '...kkkkk....', '............']],
    sonar: [{ a: '#74d8eb', b: '#2c7184', c: '#f4ead5' }, ['.....k......', '...kkakk....', '..kaaaabk...', '.kaaaaaabk..', 'kaakkkkaabk.', 'ka..c..aabk.', 'kaakkkkaabk.', '.kaaaaaabk..', '..kaaaabk...', '...kkakk....', '.....k......', '............']],
    thermal: [{ a: '#ff9b62', b: '#ad4b3b', c: '#ffe0a4' }, ['....kkkk....', '..kkaaaakk..', '.kaaaaaaabk.', 'kaaaaaaaaaab', 'kaakkkkkkaab', 'kaakccckkaab', 'kaakccckkaab', 'kaakkkkkkaab', 'kaaaaaaaabk.', '.kaaaaaaabk.', '..kbbbbbbk..', '...kkkkkk...']],
    recycler: [{ a: '#b4df86', b: '#56804a', c: '#74d8eb' }, ['....kkkk....', '..kkaaaakk..', '.kaaaaaaabk.', 'kaakkkkaaaab', 'kaaaaaaaabk.', 'kaabkkkba...', 'kaabkckba...', 'kaabkkkba...', '.kaaaaaabk..', '..kkaaaakk..', '....kbbk....', '.....kk.....']],
    drone: [{ a: '#d8e6e2', b: '#6f918e', c: '#ffc66e' }, ['..kk....kk..', '.kaak..kaak.', 'kaaaakkkkaab', 'kaakaaaaabk.', '..kaacaaak..', '...kkkkkk...', '..kaaaaaak..', '.kaak..kaak.', 'kak.....kak.', 'ka.......ak.', '.k.......k..', '............']],
    // baza
    store: [{ a: '#d2664a', b: '#8d4a34', c: '#f7b63c' }, ['.....kk.....', '...kkaakk...', '.kkaaaaaakk.', 'kaaaaaaaaaak', 'kkkkkkkkkkkk', 'kbbbbbbbbbbk', 'kbkkkkkkkkbk', 'kbkccckcckbk', 'kbkcwckcwkbk', 'kbkkkkkkkkbk', 'kbkccckcckbk', 'kkkkkkkkkkkk']],
    shop: [{ a: '#c3ced6', b: '#7d8b97', c: '#b07a48' }, ['.kkkkkkkkk..', 'kwwwaaaabbk.', 'kwaaaaaabbbk', 'kaaaaaabbbk.', '.kkkkcckkk..', '....kcck....', '....kcck....', '....kcck....', '....kcck....', '....kcck....', '....kcck....', '....kkkk....']],
    quota: [{ b: '#b59c80', c: '#f7b63c', g: '#5fa83a' }, ['....kkkk....', '.kkkccccckk.', '.kwkkkkkkwk.', '.kwwwwwwwwk.', '.kwgwbbbbwk.', '.kwwwwwwwwk.', '.kwgwbbbbwk.', '.kwwwwwwwwk.', '.kwgwbbbwwk.', '.kwwwwwwwwk.', '.kkkkkkkkkk.', '............']],
    expedition: [{ a: '#e0452f', b: '#3f6fb0', c: '#e8ac34' }, ['....kkkk....', '..kkcccckk..', '.kccwwwwcck.', '.kcwwwwaack.', 'kcwwwwaaawck', 'kcwwwakaawck', 'kcwbbkbwwwck', 'kcwbbbwwwwck', '.kcbbwwwwck.', '.kccwwwwcck.', '..kkcccckk..', '....kkkk....']], // kompas
    town: [{ a: '#d6a65b', b: '#79513c', c: '#e4d7b8' }, ['....kkkk....', '...kaaaak...', '..kaaaaaak..', '.kaaaaaaaak.', 'kaaaaaaaaaak', 'kkkkkkkkkkkk', 'kbbk...kbbkk', 'kbbk...kbbkk', 'kbbk...kbbkk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk', '............']],
    order: [{ a: '#f2c9a0', b: '#2f86dc', c: '#1d5a9a', g: '#5fa83a' }, ['...kkkkk....', '..kooooook..', '.kkkkkkkkkk.', '...kaaaaak..', '...kakakak..', '...kaaaaak..', '..kkkkkkkkk.', '.kbbbbwwwwwk', 'kabbbbwgkkwk', 'kkbbbbwwwwwk', '.kcccckkkkk.', '.kkkkkk.....']],
    chest: [{ a: '#d99a3a', b: '#8d5a30', c: '#ffe27a' }, ['............', '..kkkkkkkk..', '.kaaaaaaaak.', 'kabbbbbbbbak', 'kabbbbbbbbak', 'kkkkkcckkkkk', 'kbbbkcckbbbk', 'kbbbbkkbbbbk', 'kabbbbbbbbak', 'kabbbbbbbbak', 'kkkkkkkkkkkk', '............']],
    journal: [{ a: '#f4ead5', b: '#9ab8ad', c: '#ffc66e' }, ['..kkkkkkkk..', '.kaaaaaaaak.', '.kaacaaaabk.', '.kaaaaaaaak.', '.kakkkkaabk.', '.kaaaaaaaak.', '.kaaaacaaak.', '.kaaaaaaaak.', '.kbbbbbbbk..', '..kkkkkkkk..', '............', '............']],
    // göstəricilər və ayarlar
    drill: [{}, ['...###...', '..#####..', '..o###o..', '...###...', '..o###o..', '...###...', '...o#o...', '....#....', '....#....']],
    fuel: [{ '#': '#f7b63c', o: '#fff0c0' }, ['....#....', '....#....', '...###...', '..#####..', '.#o#####.', '.#o#####.', '.#oo####.', '..#####..', '...###...']],
    load: [{ '#': '#b07a48', o: '#6fc9e0' }, ['.........', '...o.oo..', '..ooooooo', '#########', '#.......#', '#.#####.#', '#.......#', '#########', '.........']],
    hull: [{ '#': '#e2374a', o: '#ffb0b8' }, ['.........', '.##...##.', '#o##.####', '#o#######', '#########', '.#######.', '..#####..', '...###...', '....#....']],
    hand: [{ a: '#fff6df', b: '#d8b890', c: '#d8452f' }, ['....kk......', '...kaak.....', '...kaakk....', '...kaakakk..', '...kaakakakk', '.kkkaaaaakak', 'kaakaaaaaaak', 'kaaaaaaaaabk', '.kaaaaaaaabk', '..kaaaaaabk.', '...kcccccck.', '...kkkkkkkk.']],
    gear: [{}, ['...#.#...', '.#.###.#.', '..#####..', '.###.###.', '###...###', '.###.###.', '..#####..', '.#.###.#.', '...#.#...']],
    home: [{}, ['....#....', '...###...', '..#####..', '.#######.', '#########', '.##...##.', '.##.o.##.', '.##.o.##.', '.##.o.##.']],
    lock: [{}, ['...###...', '..#...#..', '..#...#..', '.#######.', '.###o###.', '.###o###.', '.#######.', '.#######.', '.........']],
    open: [{}, ['...###...', '..#...#..', '..#......', '.#######.', '.#.....#.', '.#.....#.', '.#.....#.', '.#######.', '.........']],
    clock: [{}, ['..#####..', '.#..o..#.', '#...o...#', '#...o...#', '#...ooo.#', '#.......#', '#.......#', '.#.....#.', '..#####..']],
    sound: [{}, ['....#....', '...##..o.', '#####...o', '#####.o.o', '#####.o.o', '#####.o.o', '#####...o', '...##..o.', '....#....']],
    music: [{}, ['...######', '...#....#', '...######', '...#....#', '...#....#', '...#....#', '.###..###', '####.####', '.##...##.']],
    vibro: [{}, ['..#####..', 'o.#...#.o', 'o.#...#.o', '..#...#..', 'o.#...#.o', 'o.#...#.o', '..#...#..', '..##o##..', '..#####..']],
    globe: [{}, ['..#####..', '.#.#.#.#.', '#..#.#..#', '#########', '#..#.#..#', '#########', '#..#.#..#', '.#.#.#.#.', '..#####..']],
    game: [{ a: '#e2374a', b: '#6fc9e0' }, ['............', '............', '..kkkkkkkk..', '.k########k.', 'k##k####a##k', 'k#kkk##a#a#k', 'k##k####b##k', 'k##########k', 'k###kkkk###k', 'k##k....k##k', '.kk......kk.', '............']],
    ticket: [{ a: '#c4513a' }, ['............', '............', 'kkkkkkkkkkkk', 'kooookoooook', 'koaaookoaaok', '.koookooook.', '.koookooook.', 'koaaookoaaok', 'kooookoooook', 'kkkkkkkkkkkk', '............', '............']],
    exit: [{ a: '#c98d58', b: '#7a4a2a', c: '#120b09' }, ['kkkkkkkk....', 'kaaaaaak....', 'kaccccak.o..', 'kaccccak.oo.', 'kaccoooooooo', 'kaccoooooooo', 'kaccccak.oo.', 'kaccccak.o..', 'kaccccak....', 'kaccccak....', 'kbccccbk....', 'kkkkkkkk....']],
    mixer: [{ a: '#8d7760' }, ['..a...a...a.', '..a...a...a.', '.ooo..a...a.', '.ooo..a...a.', '..a...a..ooo', '..a...a..ooo', '..a..ooo..a.', '..a..ooo..a.', '..a...a...a.', '..a...a...a.', '..a...a...a.', '............']],
    bird: [{ a: '#5fa8dc', b: '#2f6ea8', c: '#fff0dc', d: '#f7b63c' }, ['............', '......kkkk..', '.....kaaaak.', '.....kakaakd', 'k....kaaaakd', 'kkkkkaaaaak.', 'kbbaabbacck.', '.kbbbbbacck.', '..kbbbaccck.', '...kkcccck..', '.....kkkk...', '.....d.d....']],
    bell: [{ a: '#f7b63c', b: '#b8761e' }, ['.....kk.....', '....kaak....', '...kwaabk...', '..kwaaaabk..', '..kwaaaabk..', '..kwaaaabk..', '..kaaaaabk..', '.kwaaaaaabk.', 'kaaaaaaaaabk', 'kkkkkkkkkkkk', '....kbbk....', '.....kk.....']],
    shake: [{ a: '#6fc9e0', b: '#2c7184' }, ['............', '.kkkkkkkkkk.', 'okaaaaaaaako', '.kaaaaaaaak.', 'okaaaaaaaako', '.kaaaaaaaak.', 'okbbbbbbbbko', '.kkkkkkkkkk.', '....kkkk....', '..kkkkkkkk..', '............', '............']],
    calm: [{ a: '#7fb04a', b: '#4d7a34', c: '#d3ec9c' }, ['.........kk.', '.......kkck.', '.....kkaack.', '....kaaacak.', '...kaaacaak.', '..kaaacaabk.', '..kaacaabk..', '..kacaabbk..', '..kcabbkk...', '.kbkkkk.....', 'kbk.........', 'kk..........']],
    d_auto: [{}, ['...####.#', '..#....##', '.#....###', '.#.......', '.#..o..#.', '.......#.', '###....#.', '##....#..', '#.####...']],
    d_dawn: [{ o: '#ffc27a' }, ['....#....', '...###...', '.........', 'o..ooo..o', '..ooooo..', '.ooooooo.', '#########', '.........', '..#####..']],
    d_day: [{ o: '#ffdf6a' }, ['o...o...o', '.o.....o.', '...ooo...', '..ooooo..', 'o.ooooo.o', '..ooooo..', '...ooo...', '.o.....o.', 'o...o...o']],
    d_sunset: [{ o: '#ff8a4a' }, ['...###...', '....#....', '.........', 'o..ooo..o', '..ooooo..', '.ooooooo.', '#########', '.........', '..#####..']],
    d_night: [{ '#': '#cfe0ff', o: '#ffffff' }, ['...###...', '.###.....', '.##....o.', '###......', '###..o...', '###.....#', '.###...##', '..######.', '...####..']],
  };

  const cache = {};
  function url(key, w, h, draw) {
    if (!cache[key]) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d')); cache[key] = c.toDataURL();
    }
    return cache[key];
  }
  DQ.icon = function (name, cls) {
    const [pal, rows] = ICONS[name];
    const src = url(name, rows[0].length, rows.length, g => rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] !== '.') { g.fillStyle = pal[row[x]] || COMMON[row[x]]; g.fillRect(x, y, 1, 1); }
    }));
    return `<img class="px ${cls || ''}" src="${src}" alt="">`;
  };

  const rgb = (c, k) => `rgb(${c.map(v => Math.min(255, v * k) | 0).join(',')})`;
  const LUMP = ['....###.....', '..######....', '.########...', '.#########..', '###########.', '############', '.###########', '.##########.', '..########..', '...####.....'];
  // Filiz və külçə: rəngi config.js-dən gəlir
  DQ.itemIcon = function (id) {
    const it = DQ.ITEMS[id];
    if (it.potion) return DQ.Art.img(id, DQ.Art.potion(it.potion), 'item pot');
    return `<img class="px item" src="${url('item' + id, 12, 12, g => draw(g, id))}" alt="">`;
  };
  function draw(g, id) {
    const it = DQ.ITEMS[id], o = DQ.ORES[it.ore];
    if (it.ingot) {
      g.fillStyle = rgb(o.color, 0.5); g.fillRect(1, 4, 10, 6);
      g.fillStyle = rgb(o.color, 0.95); g.fillRect(2, 5, 8, 4);
      g.fillStyle = rgb(o.hi, 1); g.fillRect(3, 3, 7, 2); g.fillRect(2, 5, 1, 1);
      return;
    }
    LUMP.forEach((r, y) => { for (let x = 0; x < 12; x++) if (r[x] === '#') {
      const up = !LUMP[y - 1] || LUMP[y - 1][x] !== '#' || r[x - 1] !== '#', dn = !LUMP[y + 1] || LUMP[y + 1][x] !== '#' || r[x + 1] !== '#';
      g.fillStyle = up ? rgb(o.hi, 1) : dn ? rgb(o.color, 0.55) : rgb(o.color, (x * 3 + y * 5) % 7 < 2 ? 1.15 : 0.95);
      g.fillRect(x, y + 1, 1, 1);
    } });
  }
  const canvases = {};
  DQ.itemCanvas = function (id) { // eyni şəkil kətan kimi: müştərinin buludcuğu üçün
    if (!canvases[id]) { const c = canvases[id] = document.createElement('canvas'); c.width = c.height = 12; draw(c.getContext('2d'), id); }
    return canvases[id];
  };
  // Qazıcı başlığının kiçik şəkli
  DQ.headIcon = function (tier, skin) {
    const spr = DQ.Drill.sprite({ tier, skin, R: 4, face: Math.PI / 2, spin: 0.3, open: 1, heat: 0, grow: 1, thrust: false, dead: false, time: 0, up: {} }, 8);
    return `<img class="px head" src="${url('head' + tier + (skin || ''), spr.width, spr.height, g => g.drawImage(spr, 0, 0))}" alt="">`;
  };
})(globalThis.DQ = globalThis.DQ || {});
