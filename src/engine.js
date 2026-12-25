/* 《盾裡住著魔王》規則引擎：純邏輯，不碰畫面與聲音。瀏覽器與 Node（tools/sim.cjs）共用。 */
const E = (() => {
  /* ===== 可調參數：平衡都改這裡 ===== */
  const CFG = {
    maxHp: 50,
    startGold: 10,
    startPool: { sword: 5, shield: 4, coin: 2, heart: 1 },
    freeRespin: 2,                    // 每回合免費重丟次數
    overBase: 2,                      // 餵血代價：第 n 次 = overBase * n
    run: [0, 1, 1.5, 2, 3, 5],        // 相鄰同符號 n 連的倍率
    minPool: 8,                       // 盾裡收藏的下限（不能再移除）
    hpBase: 1.35, hpGrow: [0.15, 0.024], // 一般敵人血量倍率 = hpBase + lv × 前者 + lv² × 後者
    tired: 10,                        // 超過這個回合數，敵人每回合攻擊力 +1（避免無限拖下去）
    atkMul: 0.85,                     // 一般敵人單下攻擊的整體倍率（至少 2）
    atkPerStep: 0.35,                 // 敵人攻擊每級成長
    skipGold: 8,
    price: { 1: 12, 2: 18, 3: 26 },
    relicPrice: 38,
    removePrice: 14, removeStep: 8,
    healPrice: 12, healAmount: 14,
    restHeal: 0.4,
    eliteHp: 1.3, eliteAtk: 0,        // 精英 = 一般敵人的強化版
    clearHeal: 1, clearMax: 5,        // 打贏章節頭目：回復比例、生命上限
  };

  /* kind: atk 攻擊 / def 防禦 / res 資源 / sup 輔助 / risk 風險 / junk 廢符號；rar 0 = 不會出現在獎勵 */
  const SYM = {
    sword:   { name: '劍',     kind: 'atk',  rar: 1, v: 4,  desc: '造成 4 傷害。' },
    shield:  { name: '盾',     kind: 'def',  rar: 1, v: 4,  desc: '獲得 4 格擋。' },
    coin:    { name: '金幣',   kind: 'res',  rar: 1, v: 2,  desc: '獲得 2 金幣。' },
    heart:   { name: '紅心',   kind: 'res',  rar: 1, v: 2,  desc: '回復 2 生命。' },
    dagger:  { name: '飛刀',   kind: 'atk',  rar: 1, v: 3,  desc: '造成 3 傷害。盤面上每有另一把飛刀，傷害 +2（不必相鄰）。' },
    thorn:   { name: '荊棘', kind: 'def',  rar: 1, v: 3,  desc: '獲得 3 格擋。本回合敵人每打她一下，反彈 2 傷害。' },
    poison:  { name: '毒瓶',   kind: 'atk',  rar: 2, v: 2,  desc: '敵人中毒 +2。中毒每回合扣等量的血，然後減 1。' },
    bomb:    { name: '炸彈',   kind: 'atk',  rar: 2, v: 5,  desc: '造成 5 傷害。相鄰的攻擊收藏基礎傷害 +3（炸彈彼此也算）。' },
    battery: { name: '沙漏',   kind: 'sup',  rar: 2, v: 1,  desc: '下回合免費重丟 +1。' },
    mirror:  { name: '鏡子',   kind: 'sup',  rar: 2, v: 0,  desc: '變成左邊那一格的東西，可以接成連線。放在第 1 格沒有作用。' },
    magnet:  { name: '磁鐵',   kind: 'sup',  rar: 2, v: 5,  desc: '盤面上每枚金幣造成 5 傷害。' },
    skull:   { name: '骷髏',   kind: 'risk', rar: 2, v: 10, desc: '造成 10 傷害，她扣 2 血（不會致死）。' },
    diamond: { name: '鑽石',   kind: 'sup',  rar: 3, v: 0,  desc: '左右兩格的效果變成 2 倍。' },
    wild:    { name: '幸運草', kind: 'sup',  rar: 3, v: 7,  desc: '百搭：自動當成最有利的東西。單獨出現時造成 7 傷害。' },
    slime:   { name: '黏液',   kind: 'junk', rar: 0, v: 0,  desc: '沒用的東西，只會佔位子。戰鬥結束後消失。' },
  };
  const ATTACK = new Set(['sword', 'dagger', 'bomb', 'skull', 'wild']);
  const NORUN = new Set(['slime', 'mirror', 'diamond']);

  const RELIC = {
    oil:     { ch: '油', name: '聖油壺',   desc: '每回合免費重丟 +1。' },
    fin:     { ch: '冷', name: '冰戒指',   desc: '餵血扣的生命減半。' },
    blood:   { ch: '契', name: '血契',     desc: '本回合每餵血一次，傷害 +30%。' },
    medal:   { ch: '章', name: '優等生獎章', desc: '3 連以上的倍率再 +0.5。' },
    juggler: { ch: '雜', name: '小丑帽', desc: '五格全都不同時，所有效果變 2 倍。' },
    whet:    { ch: '磨', name: '磨刀石',   desc: '劍和飛刀的基礎傷害 +2。' },
    plate:   { ch: '甲', name: '鐵板',     desc: '盾和荊棘的格擋 +2。' },
    shell:   { ch: '殼', name: '龜殼',     desc: '每回合開始時有 4 格擋。' },
    piggy:   { ch: '豬', name: '存錢筒',   desc: '每場勝利多拿 10 金幣。' },
    fang:    { ch: '牙', name: '毒牙',     desc: '每個毒瓶多上 1 層毒。' },
    vamp:    { ch: '血', name: '血酒杯',   desc: '湊出 4 連以上時回復 6 生命。' },
    /* boon = 打贏章節頭目才會出現的「魔王之力」，不進一般道具池 */
    pair:    { ch: '雙', name: '成雙',     boon: 1, desc: '2 連的倍率變成 ×2.5。' },
    echo:    { ch: '迴', name: '迴響',     boon: 1, desc: '湊出 3 連以上時，其他格子的效果變 2 倍。' },
    edge:    { ch: '刺', name: '盾擊',     boon: 1, desc: '盾和荊棘得到多少格擋，就同時造成多少傷害。' },
    drunk:   { ch: '醉', name: '海量',     boon: 1, desc: '餵血不再越來越貴，每次固定扣 3 生命。' },
    greed:   { ch: '貪', name: '守財',     boon: 1, desc: '身上每有 15 金幣，傷害 +10%（最多 +80%）。' },
    first:   { ch: '先', name: '先聲奪人', boon: 1, desc: '每場戰鬥的第一回合，所有效果變 2 倍。' },
  };

  /* 敵人的招式會提早一回合預告。brk = 本回合傷害達標就能打斷整招 */
  const ENEMY = {
    slime:    { name: '黏液怪', tier: 'n', hp: 42, moves: [{ atk: 5 }, { atk: 3, slime: 1, brk: 14 }, { atk: 8 }], note: '會把黏液塞進盾裡' },
    goblin:   { name: '小偷哥布林', tier: 'n', hp: 46, moves: [{ steal: 1, atk: 3, brk: 16 }, { atk: 4, n: 2 }, { atk: 10 }], note: '會偷走盾裡的收藏' },
    griffin:  { name: '教會獅鷲', tier: 'n', hp: 46, moves: [{ atk: 6, heat: 1 }, { str: 2, brk: 18 }, { atk: 9 }], note: '聖歌會減少重丟次數' },
    mimic:    { name: '寶箱怪', tier: 'n', hp: 40, gold: 10, moves: [{ block: 8, atk: 4 }, { atk: 13, brk: 20 }, { atk: 6, block: 6 }], note: '皮很厚，但錢很多' },
    bats:     { name: '蝙蝠群', tier: 'n', hp: 42, moves: [{ atk: 2, n: 3 }, { atk: 3, n: 3 }, { atk: 2, n: 4 }], note: '一回合打很多下' },
    /* 章節頭目（tier b）的數字是固定值，不隨站數成長。rage：血量剩一半時 str 加攻擊、add 併進之後每一招 */
    knight:   { name: '鏡騎士學長', tier: 'b', hp: 120, moves: [{ atk: 7, reflect: 1 }, { atk: 13, brk: 26 }, { block: 10, str: 2, brk: 22 }, { atk: 6, n: 2 }], rage: { t: '學長擦亮了鏡盾', str: 1, add: { reflect: 1 } }, note: '會把大連線彈回來' },
    gargoyle: { name: '石像鬼', tier: 'b', hp: 240, moves: [{ atk: 7, jam: 1, brk: 34 }, { atk: 15 }, { atk: 8, block: 16 }, { atk: 7, n: 2, jam: 1 }], rage: { t: '石像鬼睜開了眼', str: 2, add: { jam: 1 } }, note: '會把石板一格一格石化' },
    boss:     { name: '初代勇者', tier: 'b', hp: 660, moves: [{ atk: 12, rule: 1 }, { atk: 8, n: 2, rule: 1 }, { slime: 2, atk: 8, brk: 45 }, { atk: 26, brk: 60, rule: 1 }], rage: { t: '勇者認真了', str: 3 }, note: '封印是他設的，每回合都能改規則' },
  };
  /* 精英的特性：每隻強化版敵人帶一種 */
  const TRAIT = {
    hard:  { name: '硬皮的', desc: '每回合開始時有格擋。' },
    mad:   { name: '暴躁的', desc: '每回合攻擊力 +1。' },
    quick: { name: '搶快的', desc: '她每回合少一次免費重丟。' },
  };
  const RULE = {
    nopair: { name: '兩連不算', desc: '2 連沒有加倍。' },
    coin:   { name: '金幣變骷髏', desc: '金幣這回合都當成骷髏。' },
    tax:    { name: '重丟要奉獻', desc: '每次免費重丟要付 3 金幣；沒錢就扣 1 血。' },
    noblock:{ name: '盾認得舊主人', desc: '得到的格擋減半。' },
  };
  /* 路線：每章 8 站，最後一站是頭目。d = 這站的門，lv = 敵人強度，z = 第幾章（也是場景） */
  const P = (z, ...a) => a.map(([lv, ...d]) => ({ d, lv, z }));
  const PLAN = [
    ...P(0, [0, 'first'], [0, 'ev', 'ev'], [1, 'n', 'n'], [1, 'shop', 'rest'], [2, 'n', 'e'], [3, 'n', 'ev'], [3, 'shop', 'rest'], [4, 'b:knight']),
    ...P(1, [5, 'n', 'n'], [5, 'ev', 'ev'], [6, 'n', 'e'], [6, 'shop', 'rest'], [7, 'n', 'ev'], [8, 'n', 'e'], [8, 'shop', 'rest'], [9, 'b:gargoyle']),
    ...P(2, [10, 'n', 'n'], [11, 'n', 'ev'], [11, 'shop', 'rest'], [12, 'n', 'e'], [12, 'ev', 'ev'], [13, 'n', 'e'], [13, 'shop', 'rest'], [14, 'b:boss']),
  ];
  const ZONE = ['往聖都的路', '教會禁書庫', '聖都大聖堂'];
  const level = S => PLAN[S.step].lv;
  const grow = lv => CFG.hpBase + lv * CFG.hpGrow[0] + lv * lv * CFG.hpGrow[1];
  /* 這一站在章節裡的位置：z 第幾章、i 章內第幾站、n 這章幾站（都從 0 算） */
  const place = step => { const z = PLAN[step].z, a = PLAN.findIndex(p => p.z === z); return { z, i: step - a, a, n: PLAN.filter(p => p.z === z).length }; };

  /* 事件：用同樣的五格判定。m 算出這個盤面的分數，達到 tiers 的 n 就拿那一級（只拿最高級）。z = 只在這幾章出現。
     get：gold 金幣、hp 生命、max 生命上限、sym 選少見以上收藏、relic 選道具、remove 移除、copy 複製 */
  const EVENT = {
    chest:    { name: '生鏽的寶箱', unit: '件攻擊收藏', desc: '鎖早就鏽死了，只能硬撬。', bad: '箱子突然咬人',
      m: e => e.filter(x => x && (SYM[x].kind === 'atk' || x === 'skull' || x === 'wild')).length, wild: () => ['sword'],
      tiers: [{ n: 3, lab: '20 金幣', get: { gold: 20 }, t: '撬開了！裡面有 20 金幣。' }, { n: 4, lab: '選一件少見收藏', get: { sym: 1 }, t: '夾層裡還藏著東西。' }, { n: 5, lab: '選一個道具', get: { relic: 1 }, t: '整個箱子被她砸成兩半，寶物滾了出來。' }],
      fail: { lab: '生命 −6', get: { hp: -6 }, t: '箱子咬了她一口，然後跑了。' } },
    bridge:   { name: '斷掉的吊橋', z: [0], unit: '連', desc: '橋斷了一半，助跑跳過去吧。', bad: '摔下去再爬上來',
      m: e => { let b = 0; for (let i = 0; i < 5;) { let j = i + 1; if (e[i] && !NORUN.has(e[i])) { while (j < 5 && e[j] === e[i]) j++; b = Math.max(b, j - i); } i = j; } return b; }, wild: e => { const a = [...new Set(e.filter(x => x && x !== 'wild' && !NORUN.has(x)))]; return a.length ? a : ['sword']; },
      tiers: [{ n: 2, lab: '勉強過關，生命 −3', get: { hp: -3 }, t: '手抓到了對岸，膝蓋撞到了石頭。' }, { n: 3, lab: '漂亮落地，15 金幣', get: { gold: 15 }, t: '穩穩落地，還在對岸撿到 15 金幣。' }, { n: 4, lab: '跳上高台，選一個道具', get: { relic: 1 }, t: '這一跳直接上了沒人到過的高台。' }],
      fail: { lab: '生命 −10', get: { hp: -10 }, t: '沒抓穩。她花了很久才爬上來。' } },
    traveler: { name: '受傷的旅人', unit: '個防禦或紅心', desc: '他被教會的獵犬圍住了。擋在他前面吧。', bad: '他自己跑掉了',
      m: e => e.filter(x => x === 'shield' || x === 'thorn' || x === 'heart').length, wild: () => ['shield'],
      tiers: [{ n: 3, lab: '生命 +8', get: { hp: 8 }, t: '他分了一半的麵包給她。' }, { n: 4, lab: '生命 +18', get: { hp: 18 }, t: '他煮了一鍋熱湯請她喝。' }, { n: 5, lab: '生命上限 +8，並回復 18', get: { max: 8, hp: 18 }, t: '原來他是藥師，送了她一瓶珍藏的藥。' }],
      fail: { lab: '什麼都沒有', get: {}, t: '獵犬跑了，旅人也跑了。' } },
    statue:   { name: '挑剔的石像', unit: '種不同東西', desc: '石像張開手，上面刻著：「不要重複。」', bad: '石像收走供品',
      m: e => new Set(e.map((x, i) => x === 'wild' ? 'w' + i : x).filter(x => x && x !== 'slime')).size, wild: () => ['wild'],
      tiers: [{ n: 3, lab: '10 金幣', get: { gold: 10 }, t: '石像點點頭，掉出 10 金幣。' }, { n: 4, lab: '移除一件收藏', get: { remove: 1 }, t: '石像伸出手，要幫忙帶走一樣東西。' }, { n: 5, lab: '移除一件，再複製一件', get: { remove: 1, copy: 1 }, t: '石像笑了，兩隻手都伸了出來。' }],
      fail: { lab: '金幣 −10', get: { gold: -10 }, t: '石像嫌棄地搖頭，順手拿走金幣。' } },
  };

  /* ===== 工具 ===== */
  /* 亂數狀態放在 S.rs，存檔才接得回去 */
  const mulberry = S => () => { const a = S.rs = (S.rs | 0) + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (S, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(S.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const has = (S, r) => S.relics.includes(r);
  let uid = 1;
  const mk = id => ({ u: uid++, id });

  function newRun(seed, opt = {}) {
    const S = { rs: seed | 0, seed, hp: CFG.maxHp, maxHp: CFG.maxHp, gold: CFG.startGold, pool: [], relics: [], step: 0, removed: 0,
      tutorial: !!opt.tutorial, met: {}, lastN: ['slime'], seenEv: [], lastT: '', battle: null, stats: { bestRun: 0, maxHit: 0, turns: 0, overs: 0, breaks: 0, kills: 0 } };
    S.rng = mulberry(S);
    for (const k in CFG.startPool) for (let i = 0; i < CFG.startPool[k]; i++) S.pool.push(mk(k));
    return S;
  }
  /* 存檔只在站與站之間，所以不含戰鬥狀態。讀不懂的存檔一律回傳 null */
  const SAVE = 1;
  const save = S => JSON.stringify({ v: SAVE, ...S, rng: undefined, battle: undefined, pool: S.pool.map(c => c.id) });
  function load(txt) {
    try {
      const { v, ...d } = JSON.parse(txt), num = [d.rs, d.hp, d.maxHp, d.gold, d.step, d.removed];
      if (v !== SAVE || !num.every(Number.isFinite) || !PLAN[d.step] || d.hp <= 0 || d.pool.length < 5 || !d.pool.every(k => SYM[k]) || !d.relics.every(k => RELIC[k])) return null;
      const S = { ...d, battle: null, pool: d.pool.map(mk) }; S.rng = mulberry(S); return S;
    } catch (e) { return null; }
  }

  /* ===== 路線 ===== */
  function doors(S) {
    const { d: plan, z } = PLAN[S.step], okEv = Object.keys(EVENT).filter(k => !EVENT[k].z || EVENT[k].z.includes(z));
    /* 從最後面拿：沒遇過的優先，再來是最久沒遇到的 */
    const evs = shuffle(S, okEv).sort((a, b) => S.seenEv.lastIndexOf(b) - S.seenEv.lastIndexOf(a));
    const normals = shuffle(S, Object.keys(ENEMY).filter(k => ENEMY[k].tier === 'n' && !S.lastN.includes(k)));
    return plan.map(p => {
      if (p === 'first') return { type: 'fight', key: 'slime' };
      if (p === 'n') return { type: 'fight', key: normals.pop() };
      if (p === 'e') return { type: 'fight', elite: true, key: normals.pop(), trait: shuffle(S, Object.keys(TRAIT).filter(k => k !== S.lastT))[0] };
      if (p[0] === 'b') return { type: 'fight', boss: true, key: p.slice(2) };
      if (p === 'ev') return { type: 'event', key: evs.pop() };
      return { type: p };
    });
  }

  /* ===== 戰鬥 ===== */
  function startBattle(S, key, trait = '') {
    const d = ENEMY[key];
    const hp = Math.round(d.hp * (d.tier === 'b' ? 1 : grow(level(S))) * (trait ? CFG.eliteHp : 1));
    if (trait) S.lastT = trait;
    S.met[key] = (S.met[key] || 0) + 1;
    if (d.tier === 'n') S.lastN = [...S.lastN, key].slice(-2);
    S.battle = { key, trait, enemy: { name: (trait ? TRAIT[trait].name : '') + d.name, tier: trait ? 'e' : d.tier, hp, max: hp, block: 0, poison: 0, str: trait ? CFG.eliteAtk : 0, idx: 0, angry: false },
      bag: S.pool.slice(), stolen: [], cells: [null, null, null, null, null], jam: -1, jamNext: -1, turn: 0, phase: 'ready',
      free: 0, over: 0, bonusFree: 0, block: 0, thorns: 0, intent: null, lastRule: '', pulls: 0 };
    nextTurn(S);
    return S.battle;
  }

  function nextTurn(S) {
    const B = S.battle, e = B.enemy, d = ENEMY[B.key], lv = d.tier === 'b' ? 0 : level(S);
    B.turn++; S.stats.turns++;
    if (B.trait === 'mad' && B.turn > 1) e.str++;
    if (B.turn > CFG.tired) e.str++;
    if (B.trait === 'hard') e.block += 5 + lv;
    const m = { ...d.moves[e.idx++ % d.moves.length], ...(e.angry && d.rage ? d.rage.add : {}) };
    if (m.atk && d.tier === 'n') m.atk = Math.max(2, Math.round(m.atk * CFG.atkMul));
    if (m.atk) m.atk += Math.floor(lv * CFG.atkPerStep / (m.n || 1)) + Math.ceil(e.str / (m.n || 1));
    if (m.brk) m.brk = Math.round(m.brk * (d.tier === 'b' ? 1 : 0.2 + 0.75 * grow(lv)));
    if (m.jam) m.jamReel = Math.floor(S.rng() * 5);
    if (m.rule) { const rs = Object.keys(RULE).filter(r => r !== B.lastRule); m.rule = rs[Math.floor(S.rng() * rs.length)]; B.lastRule = m.rule; }
    B.intent = m;
    B.jam = B.jamNext; B.jamNext = -1;
    B.free = Math.max(0, CFG.freeRespin + (has(S, 'oil') ? 1 : 0) + B.bonusFree - (m.heat ? 1 : 0) - (B.trait === 'quick' ? 1 : 0));
    B.bonusFree = 0; B.over = 0; B.thorns = 0;
    B.block = has(S, 'shell') ? 4 : 0;
    B.phase = 'ready';
  }

  /* 從符號袋抽出不重複的符號填進指定格子（其他格子上的符號不在袋裡） */
  function fill(S, idx) {
    const B = S.battle;
    const used = new Set(B.cells.filter((c, i) => c && !idx.includes(i) && i !== B.jam).map(c => c.u));
    const av = shuffle(S, B.bag.filter(c => !used.has(c.u)));
    for (const i of idx) B.cells[i] = av.pop();
  }
  const rig = (S, ids) => { const av = S.battle.bag.slice(); return ids.map(id => av.splice(av.findIndex(c => c.id === id), 1)[0]); };

  function pull(S) {
    const B = S.battle; if (B.phase !== 'ready') return null;
    const idx = [0, 1, 2, 3, 4].filter(i => i !== B.jam);
    B.cells = [null, null, null, null, null];
    if (S.tutorial && S.step === 0 && B.turn === 1) B.cells = rig(S, ['sword', 'sword', 'coin', 'shield', 'sword']);
    else fill(S, idx);
    B.phase = 'choose'; B.pulls = 1;
    return idx;
  }
  const overCost = S => { const c = has(S, 'drunk') ? 3 : CFG.overBase * (S.battle.over + 1); return has(S, 'fin') ? Math.ceil(c / 2) : c; };
  const canOver = S => S.battle.phase === 'choose' && S.battle.free <= 0 && S.hp > overCost(S);

  /* held：布林陣列，true 的格子不動。over = true 才允許扣血重轉 */
  function respin(S, held, over = false) {
    const B = S.battle; if (B.phase !== 'choose') return null;
    const idx = [0, 1, 2, 3, 4].filter(i => !held[i] && i !== B.jam);
    if (!idx.length) return null;
    let paid = 0;
    if (B.free > 0) {
      B.free--;
      if (B.intent.rule === 'tax') { if (S.gold >= 3) S.gold -= 3; else if (S.hp > 1) S.hp -= 1; }
    } else { if (!over || !canOver(S)) return null; paid = overCost(S); S.hp -= paid; B.over++; S.stats.overs++; }
    B.pulls++;
    const lesson = S.tutorial && S.step === 0 && B.turn === 1 && B.pulls === 2 && held[0] && held[1] && !held[2];
    fill(S, idx);
    if (lesson && B.cells[2].id !== 'sword') {
      const used = new Set(B.cells.map(c => c.u));
      const s = B.bag.find(c => c.id === 'sword' && !used.has(c.u)); if (s) B.cells[2] = s;
    }
    return { idx, paid };
  }

  /* ===== 結算（純計算，畫面預覽也用這個） ===== */
  const worth = r => r.dmg + r.block * 0.7 + r.gold + r.heal + r.poison * 3 + r.thorn + r.respin * 3 - r.self;
  function resolve(S, cells) {
    const B = S.battle, rule = B.intent ? B.intent.rule : '';
    let ids = cells.map((c, i) => !c || i === B.jam ? null : (rule === 'coin' && c.id === 'coin' ? 'skull' : c.id));
    const w = ids.map((x, i) => x === 'wild' ? i : -1).filter(i => i >= 0);
    if (!w.length) return calc(S, ids, ids, rule);
    const cand = [...new Set(ids.filter(x => x && !NORUN.has(x) && x !== 'battery'))];
    if (!cand.includes('wild')) cand.push('wild');
    let best = null;
    const rec = (k, cur) => {
      if (k === w.length) { const r = calc(S, cur, ids, rule); if (!best || worth(r) > worth(best) + 1e-9) best = r; return; }
      for (const c of cand) { const n = cur.slice(); n[w[k]] = c; rec(k + 1, n); }
    };
    rec(0, ids);
    return best;
  }
  const runMult = (S, n) => n === 2 && has(S, 'pair') ? 2.5 : CFG.run[n] + (n >= 3 && has(S, 'medal') ? 0.5 : 0);
  function calc(S, ids, src, rule) {
    const eff = ids.slice();
    for (let i = 0; i < 5; i++) if (eff[i] === 'mirror' && i > 0 && eff[i - 1] && !NORUN.has(eff[i - 1])) eff[i] = eff[i - 1];
    const count = id => eff.filter(x => x === id).length;
    const allDiff = eff.every(x => x && x !== 'slime') && new Set(eff).size === 5;
    const jug = allDiff && has(S, 'juggler') ? 2 : 1;
    const rage = 1 + (has(S, 'blood') ? 0.3 * S.battle.over : 0) + (has(S, 'greed') ? Math.min(0.8, Math.floor(S.gold / 15) * 0.1) : 0);
    const all = jug * (has(S, 'first') && S.battle.turn === 1 ? 2 : 1), long = has(S, 'echo') && [0, 1, 2].some(i => eff[i] && !NORUN.has(eff[i]) && eff[i] === eff[i + 1] && eff[i] === eff[i + 2]);
    const R = { cells: [], groups: [], dmg: 0, block: 0, gold: 0, heal: 0, poison: 0, thorn: 0, respin: 0, self: 0, best: 0, runDmg: 0, jug: jug > 1 };
    for (let i = 0; i < 5;) {
      let j = i + 1; const id = eff[i];
      if (id && !NORUN.has(id)) while (j < 5 && eff[j] === id) j++;
      const len = j - i;
      let mult = runMult(S, len);
      if (len === 2 && rule === 'nopair') mult = 1;
      if (long && len < 3) mult *= 2;
      const g = { start: i, len, id, mult, cells: [], dmg: 0 };
      for (let k = i; k < j; k++) {
        const c = { i: k, id, src: src[k], m: mult, dmg: 0, block: 0, gold: 0, heal: 0, poison: 0, thorn: 0, respin: 0, self: 0 };
        if (id) {
          if (eff[k - 1] === 'diamond') c.m *= 2;
          if (eff[k + 1] === 'diamond') c.m *= 2;
          c.m *= all;
          let v = SYM[id].v;
          if (ATTACK.has(id)) v += 3 * ((eff[k - 1] === 'bomb') + (eff[k + 1] === 'bomb'));
          if (has(S, 'whet') && (id === 'sword' || id === 'dagger')) v += 2;
          if (has(S, 'plate') && (id === 'shield' || id === 'thorn')) v += 2;
          const q = Math.round(v * c.m), hit = Math.round(v * c.m * rage), blk = rule === 'noblock' ? Math.ceil(q / 2) : q;
          if (id === 'sword' || id === 'bomb' || id === 'wild') c.dmg = hit;
          else if (id === 'dagger') c.dmg = Math.round((v + 2 * (count('dagger') - 1)) * c.m * rage);
          else if (id === 'skull') { c.dmg = hit; c.self = 2; }
          else if (id === 'magnet') c.dmg = Math.round(v * count('coin') * c.m * rage);
          else if (id === 'shield') c.block = blk;
          else if (id === 'thorn') { c.block = blk; c.thorn = Math.round(2 * c.m); }
          else if (id === 'coin') c.gold = q;
          else if (id === 'heart') c.heal = q;
          else if (id === 'poison') c.poison = Math.round((v + (has(S, 'fang') ? 1 : 0)) * c.m);
          else if (id === 'battery') c.respin = Math.round(c.m);
          if (c.block && has(S, 'edge')) c.dmg = Math.round(c.block * rage);
        }
        for (const p of ['dmg', 'block', 'gold', 'heal', 'poison', 'thorn', 'respin', 'self']) R[p] += c[p];
        g.dmg += c.dmg; g.cells.push(c); R.cells.push(c);
      }
      if (id && !NORUN.has(id)) R.best = Math.max(R.best, len);
      if (len >= 3) R.runDmg += g.dmg;
      R.groups.push(g); i = j;
    }
    return R;
  }

  /* 只剩一格沒停／沒鎖時，算它能把連線推到多長、機率多少 */
  function reach(S, hole) {
    const B = S.battle; if (hole === B.jam) return null;
    const cells = B.cells.slice(); cells[hole] = null;
    const used = new Set(cells.filter((c, i) => c && i !== B.jam).map(c => c.u));
    const av = B.bag.filter(c => !used.has(c.u));
    const base = resolve(S, cells).best, by = {};
    for (const c of av) { const t = cells.slice(); t[hole] = c; const r = resolve(S, t); (by[r.best] ||= { n: 0, id: null }).n++; if (r.best > base) { const g = r.groups.find(g => g.len === r.best); by[r.best].id = g.id; } }
    const top = Math.max(...Object.keys(by).map(Number));
    if (top < 3 || top <= base) return null;
    return { len: top, id: by[top].id, p: by[top].n / av.length, n: by[top].n, of: av.length };
  }

  const snap = S => { const B = S.battle, e = B.enemy || { hp: 0, block: 0, poison: 0, str: 0 }; return { hp: S.hp, gold: S.gold, block: B.block, thorns: B.thorns, ehp: e.hp, eblock: e.block, epoison: e.poison, estr: e.str, brkDone: B.brkDone || 0 }; };
  function settle(S) {
    const B = S.battle; if (B.phase !== 'choose') return null;
    const e = B.enemy, it = B.intent, log = [];
    const push = (t, o = {}) => log.push({ t, ...o, s: snap(S) });
    const hitE = d => { const b = Math.min(e.block, d); e.block -= b; e.hp = Math.max(0, e.hp - (d - b)); };
    const r = resolve(S, B.cells);
    B.phase = 'busy'; B.brkDone = 0;
    S.stats.bestRun = Math.max(S.stats.bestRun, r.best); S.stats.maxHit = Math.max(S.stats.maxHit, r.dmg);
    if (r.jug) push('jug');
    for (const g of r.groups) {
      if (g.len >= 2) push('group', { g });
      for (const c of g.cells) {
        if (c.dmg) { hitE(c.dmg); B.brkDone += c.dmg; }
        B.block += c.block; B.thorns += c.thorn; S.gold += c.gold; S.hp = Math.min(S.maxHp, S.hp + c.heal);
        e.poison += c.poison; B.bonusFree += c.respin; if (c.self) S.hp = Math.max(1, S.hp - c.self);
        push('cell', { c, len: g.len });
      }
    }
    if (r.best >= 4 && has(S, 'vamp')) { S.hp = Math.min(S.maxHp, S.hp + 6); push('heal', { v: 6 }); }
    const win = () => { B.phase = 'won'; S.stats.kills++; push('win'); return { log, r, end: 'win' }; };
    const lose = () => { B.phase = 'lost'; push('lose'); return { log, r, end: 'lose' }; };
    const hurt = d => { const b = Math.min(B.block, d); B.block -= b; S.hp = Math.max(0, S.hp - (d - b)); return { d, b }; };
    if (e.hp <= 0) return win();
    if (it.reflect && r.runDmg) { const h = hurt(Math.round(r.runDmg / 2)); push('reflect', h); if (S.hp <= 0) return lose(); }
    if (e.poison > 0) { const p = e.poison; e.hp = Math.max(0, e.hp - p); e.poison--; push('poison', { v: p }); if (e.hp <= 0) return win(); }
    e.block = 0;
    if (it.brk && r.dmg >= it.brk) { S.stats.breaks++; push('break'); }
    else {
      push('act');
      if (it.block) { e.block += it.block; push('eblock', { v: it.block }); }
      if (it.str) { e.str += it.str; push('estr', { v: it.str }); }
      if (it.atk) for (let k = 0; k < (it.n || 1); k++) {
        const h = hurt(it.atk); push('attack', h);
        if (S.hp <= 0) return lose();
        if (B.thorns) { hitE(B.thorns); push('thorns', { v: B.thorns }); if (e.hp <= 0) return win(); }
      }
      if (it.slime) { for (let k = 0; k < it.slime; k++) B.bag.push(mk('slime')); push('slime', { v: it.slime }); }
      if (it.steal && B.bag.length > 7) {
        const c = B.bag.filter(c => c.id !== 'slime'); const x = c[Math.floor(S.rng() * c.length)];
        B.bag = B.bag.filter(y => y !== x); B.stolen.push(x); push('steal', { id: x.id });
      }
      if (it.jam) { B.jamNext = it.jamReel; push('jam', { reel: it.jamReel }); }
    }
    const rg = ENEMY[B.key].rage; if (rg && !e.angry && e.hp <= e.max / 2) { e.angry = true; e.str += rg.str; push('angry', { text: rg.t }); }
    nextTurn(S);
    push('turn');
    return { log, r, end: '' };
  }

  /* ===== 事件 ===== */
  function startEvent(S, key) {
    S.seenEv.push(key);
    S.battle = { ev: key, enemy: null, intent: {}, bag: S.pool.slice(), stolen: [], cells: [null, null, null, null, null], jam: -1, turn: 1, phase: 'ready',
      free: CFG.freeRespin + (has(S, 'oil') ? 1 : 0), over: 0, bonusFree: 0, block: 0, thorns: 0, pulls: 0 };
  }
  function evScore(S, cells) {
    const ev = EVENT[S.battle.ev], ids = cells.map(c => c && c.id), w = ids.map((x, i) => x === 'wild' ? i : -1).filter(i => i >= 0), cand = ev.wild(ids);
    let v = 0;
    const rec = (k, cur) => {
      if (k < w.length) { for (const c of cand) { const n = cur.slice(); n[w[k]] = c; rec(k + 1, n); } return; }
      const e = cur.slice(); for (let i = 1; i < 5; i++) if (e[i] === 'mirror' && e[i - 1] && !NORUN.has(e[i - 1]) && S.battle.ev !== 'statue') e[i] = e[i - 1];
      v = Math.max(v, ev.m(e));
    };
    rec(0, ids);
    return { v, tier: ev.tiers.filter(t => v >= t.n).length };
  }
  /* 只剩一格時，升級的機率 */
  function evReach(S, hole) {
    const B = S.battle, cells = B.cells.slice(); cells[hole] = null;
    const used = new Set(cells.filter(Boolean).map(c => c.u)), av = B.bag.filter(c => !used.has(c.u)), base = evScore(S, cells).tier, by = {};
    for (const c of av) { const t = cells.slice(); t[hole] = c; const k = evScore(S, t).tier; by[k] = (by[k] || 0) + 1; }
    const top = Math.max(...Object.keys(by).map(Number)); if (top <= base) return null;
    return { tier: top, p: by[top] / av.length };
  }
  function finishEvent(S) {
    const B = S.battle, ev = EVENT[B.ev]; if (B.phase !== 'choose') return null;
    const { v, tier } = evScore(S, B.cells), o = tier ? ev.tiers[tier - 1] : ev.fail, g = o.get; B.phase = 'done';
    if (g.max) S.maxHp += g.max;
    if (g.hp) S.hp = Math.max(1, Math.min(S.maxHp, S.hp + g.hp));        // 事件不會致死
    if (g.gold) S.gold = Math.max(0, S.gold + g.gold);
    const relics = g.relic ? pickRelic(S, 3) : [];                        // 道具拿光了就改給少見收藏
    return { v, tier, get: g, t: o.t, syms: g.sym || g.relic && !relics.length ? pickSym(S, 3, 2) : [], relics };
  }

  /* ===== 戰後、商店、休息 ===== */
  function pickSym(S, n, min = 1) {
    const ids = Object.keys(SYM).filter(k => SYM[k].rar), out = [];
    while (out.length < n) {
      const t = S.rng(), rar = Math.max(min, t < 0.45 ? 1 : t < 0.85 ? 2 : 3);
      const c = ids.filter(k => SYM[k].rar === rar && !out.includes(k)); if (c.length) out.push(c[Math.floor(S.rng() * c.length)]);
    }
    return out;
  }
  const pickRelic = (S, n) => shuffle(S, Object.keys(RELIC).filter(r => !RELIC[r].boon && !has(S, r))).slice(0, n);
  const pickBoon = (S, n) => shuffle(S, Object.keys(RELIC).filter(r => RELIC[r].boon && !has(S, r))).slice(0, n);
  function reward(S) {
    const B = S.battle, elite = !!B.trait;
    const gold = (elite ? 24 : 12) + level(S) + (ENEMY[B.key].gold || 0) + (has(S, 'piggy') ? 10 : 0);
    S.gold += gold;
    return { gold, syms: pickSym(S, 3), relics: elite ? pickRelic(S, 3) : [] };
  }
  /* 打贏章節頭目：回血、加上限、選一個魔王之力 */
  function clear(S) {
    const gold = 40 + (has(S, 'piggy') ? 10 : 0), hp0 = S.hp; S.gold += gold; S.maxHp += CFG.clearMax; S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * CFG.clearHeal));
    return { gold, heal: S.hp - hp0, boons: pickBoon(S, 3) };
  }
  const addSym = (S, id) => { S.pool.push(mk(id)); };
  const canRemove = S => S.pool.length > CFG.minPool;
  function removeSym(S, id) { if (!canRemove(S)) return false; const i = S.pool.findIndex(c => c.id === id); if (i < 0) return false; S.pool.splice(i, 1); return true; }
  const removePrice = S => CFG.removePrice + CFG.removeStep * S.removed;
  const shop = S => ({ syms: pickSym(S, 4).map(id => ({ id, price: CFG.price[SYM[id].rar] })), relics: pickRelic(S, 2).map(id => ({ id, price: CFG.relicPrice })), healed: false, removed: false });

  return { CFG, SYM, RELIC, ENEMY, TRAIT, RULE, PLAN, ZONE, EVENT, place, save, load, clear, runMult, startEvent, evScore, evReach, finishEvent, newRun, doors, startBattle, pull, respin, overCost, canOver, resolve, reach, settle, reward, addSym, removeSym, canRemove, removePrice, shop, has, snap };
})();
if (typeof module !== 'undefined') module.exports = E;
