/* 正式版單人的規則：女騎士和盜賊。純邏輯，瀏覽器與 Node 共用。
   女騎士＝一場戰鬥可以守住一欄一次，穿過它的線這回合和下回合都加倍；不守的話和舊版（src/mix）逐回合一致。盜賊＝一場戰鬥可以交換任意兩格一次，出招後最長的那條線休息 2 回合再回來 */
const G = (() => {
  /* ===== 可調參數：[a, b, c] 都是第一／二／三章 ===== */
  const CFG = {
    C: 5, R: 3, maxHp: 70,
    guard: 2, guardUse: 1,            // 女騎士守欄：穿過那一欄的線賠率乘多少（當下就算，留到下回合再算一次）；一場戰鬥能守幾次
    thiefBack: 2,                      // 盜賊：換手後，用過的那條線休息幾回合（不會永久消失）
    blessUse: 1,                       // 女祭司感化：一場戰鬥能用幾次
    thiefUse: 1,                       // 一場戰鬥能換幾次。不限次數就會每場一直換，沒有時機可言
    thiefMin: 15,                      // 盜賊：休息時袋裡至少留這麼多件，不然盤面會有空格；不夠就少休息幾件
    bets: [[2, 5, 10], [3, 7, 14], [4, 10, 20]],   // 另外永遠有「全押」：押到剩 1 滴。只剩 1 滴時免費丟一把，算押最小
    pay: { 3: 2.2, 4: 4, 5: 7 },      // 連線的基本賠率
    normal: 4, slope: 1.5,              // 同一種帶 normal 件時賠率不變；件數比 = (normal/件數)^slope
    steep: { 3: 1, 4: 1.3, 5: 1.6 },    // 同一種帶超過 normal 件時，連線越長賠率降得越快（件數比再乘幾次方）。不然堆一種就能一直刷 5 連
    minRate: 0.02, maxRate: 1.25,      // 件數很少時，賠率最多加到幾倍
    cap: 60,                           // 單把上限：傷害最多是押的血 × cap，碰到叫「滿檔」
    lineCut: 0.5,                      // 同一類（傷害、格擋、回血）的線，最大的算全額，第二條起乘這個
    over: 0.25,                        // 全押時，超過最大固定押法的部分只算這麼多
    grow: 0.08, soft: 0.3,             // 每走一站，武器賠率 +8%；盾和紅心只長三成（不然後面一條紅心就補滿）
    chip: [1, 2, 3], chipBet: 0,       // 擦傷：沒連線的武器每件打幾點，各章固定 ＋ 押的血 × chipBet（現在不跟押的血變重，不然不用連線也能贏）。固定值也不能太高，不然每次押最小慢慢磨反而最好；盾、紅心不算
    shell: 0.8,                        // 龜殼：敵人的攻擊乘多少，改了要連寶物說明一起改
    foeAtk: [1.7, 1.15, 1],           // 所有敵人（含頭目）的攻擊，各章再乘這個
    raise: 0.5, maxRaise: 3,          // 每次加注：再付一次同樣的血、重丟、整盤倍率 +50%
    danger: 0.3, dangerMul: 1.5,      // 生命在三成以下：賠率 ×1.5。全押看押之前的血，不然每次全押都會觸發
    refund: 0.4, spill: 0.25, spillMax: [10, 12, 14],   // 打倒敵人：拿回這場押掉的四成（全押時，超過最大固定押法的部分不退，sunk）；打超過的傷害四分之一變成血（有上限）
    rest: [8, 18, 30],               // 每場打完的休息
    tired: 4, tiredAtk: [2, 3, 4],    // 超過 4 回合（血每多一段多給 1 回合），敵人每回合攻擊再加這麼多（押最小慢慢磨會被打死）
    hpGrow: [0.3, 0.03], atkGrow: [0.2, 0.006], // 一般敵人的血、攻擊 × (1 + lv×前 + lv²×後)
    gateN: [[], [], [0.5]], gateE: [[], [0.5], [0.5]],   // 血分段（一般、精英；頭目寫在 ENEMY 的 gate）：一次最多打掉一段，打破一段先拿回押掉的四成
    foeHp: [1, 1.15, 1.2],            // 所有敵人（含頭目）的血，各章再乘這個，之後還要乘角色的 foe
    hpZ: [1, 1, 0.75],                // 一般敵人的血，各章再乘這個（第三章分兩段，總量就少一點）
    eliteHp: 1, armor: [6, 14, 26],     // 精英的血（難在分段和特性，不加量）；硬皮的護甲
    clearMax: 15,                     // 打贏章節頭目：生命上限 +15，血補滿
    start: { sword: 3, shield: 3, heart: 3, wild: 1 },
    slots: 3, minPool: 8,             // 背包格數；收藏下限
    gold: { n: 1, e: 3, b: 5 }, price: { pack: 2, item: 2, relic: 5, heal: 2, remove: 2 },
    campHeal: 0.45, shopHeal: 0.35, again: 5,   // 營火、商店回血比例；花幾滴血重抽三選一
    most: 10, mostWild: 3, wildRate: 0.8, ownPack: 1,   // 同一種最多帶幾件、幸運草最多幾片；收藏三選一時，幸運草只有這個機率留在候選裡。不設限後期每把都中；8 件 2 片又太難中。ownPack：保證至少一張是她帶最多的武器
    addMul: true,                     // 整盤倍率用加的（+50% 和 +40% = ×1.9），不用乘的。乘的會疊到十幾倍，後期一下就是敵人總血量的好幾倍
    kindNeed: 3, kindAdd: 0.2,        // 武器種類：同一種武器有 kindNeed 件才算一種，從第二種起每種讓整盤倍率 +kindAdd（看盾裡帶的，不看盤面；幸運草、盾、紅心不算）
    grudge: 34, grudgeLine: 12,       // 不甘心：每丟一次沒中（重丟也算）加 grudge；有連線但沒發動招式加 grudgeLine（後期幾乎每把都有線，只算沒中會永遠滿不了）。滿 100 之後下一次下注必中大的，跨戰鬥累積
    evCost: [1, 1.3, 1.6],            // 事件的扣血、回血倍率
    /* 大地圖：shapes 一章的骨架（每站幾格，見 frame）、trim 最多拿掉幾條線（每張隨機拿掉 1 到 trim 條，越多分岔越少）、rate 各種站點的比例、noElite、noShop 每章前幾站不會有精英、商店（第一章一開始沒錢，逛了也買不起）；
       eliteHp、eliteAtk 精英的血和攻擊再乘多少（路線可以自己挑，精英要更痛才有取捨）；forge 營火強化一次，那種收藏的賠率加多少；
       odd 走進未知站，遇到埋伏、精英埋伏、寶物、商人的機率（%），其他都是事件；這次沒遇到的，下次機率多 pity 倍，遇到就歸零；flee 從埋伏、精英埋伏逃走要付多少血 */
    map: { shapes: [[1, 2, 3, 2, 3, 2, 3, 1], [1, 3, 2, 3, 2, 3, 2, 1], [1, 2, 2, 3, 2, 3, 2, 1]], trim: 3, rate: { n: 34, ev: 38, e: 16, shop: 10, rest: 6 }, noElite: [2, 1, 1], noShop: [3, 1, 1], odd: { n: 12, e: 4, chest: 5, shop: 5 }, pity: 0.3, flee: [8, 12], eliteHp: 1.5, eliteAtk: 1.1, forge: 0.25 },
    /* 首飾（試玩，網址加 ?gem）：jar 小墜子最多存幾成血、step 戒指每接上一次加多少倍率、coin 硬幣猜中 3 連／4 連以上加多少、miss 猜錯扣多少、ear 耳環一場能用幾次 */
    gem: { jar: 0.3, step: 0.25, coin: { 3: 0.3, 4: 1 }, miss: 0.5, ear: 1 },
  };
  /* t：效果。r：各連線長度的個別倍率（3／4／5 連） */
  const SYM = {
    sword:   { name: '劍',     t: 'dmg',   r: [1, 1, 1],       desc: '造成傷害。' },
    dagger:  { name: '飛刀',   t: 'dmg',   r: [1.3, 1.15, 0.95],   desc: '造成傷害。3 連和 4 連賠得比較多。' },
    bomb:    { name: '炸彈',   t: 'dmg',   r: [0.8, 1.8, 2.2],     desc: '造成傷害。3 連賠得少，4 連以上賠得多。' },
    skull:   { name: '骷髏',   t: 'dmg',   r: [1.7, 1.7, 1.7], hurt: .5, desc: '賠率 1.7 倍，但每條線會反噬，扣她押的血的一半（不會致死）。' },
    diamond: { name: '鑽石',   t: 'dmg',   r: [1.5, 2, 2.4],   desc: '造成傷害。比較難湊，但賠得多。' },
    shield:  { name: '盾',     t: 'block', r: [.6, .6, .6],       desc: '得到格擋，只擋這回合。' },
    heart:   { name: '紅心',   t: 'heal',  r: [0.75, 0.75, 0.75], desc: '回復生命。' },
    wild:    { name: '幸運草', t: 'wild',  r: [1, 1, 1],       desc: '百搭：可以當成同一條線上的任何東西。最多帶 3 片。' },
    holy:    { name: '聖光封印', t: 'junk', r: [0, 0, 0],      desc: '這回合被聖光封住的格子，什麼都湊不了。' },
    slime:   { name: '黏液',   t: 'junk',  r: [0, 0, 0],       desc: '沒用的東西，只會佔位子。打完就消失。' },
  };
  /* 招式：盤面上同時有兩種線就觸發，三招都一直有效，可以一起觸發。need：要哪兩種線（dmg = 任何武器） */
  const MOVE = {
    counter: { name: '反擊', need: ['dmg', 'shield'],  back: 3,   desc: () => `武器線＋盾線。擋下多少傷害，就 ${MOVE.counter.back} 倍打回去。` },
    duo:     { name: '追擊', need: ['dmg', 'dmg'],     more: 2, desc: () => `兩種不同的武器線。再補一擊，威力是較弱那種的 ${MOVE.duo.more} 倍。` },
    drain:   { name: '吸血', need: ['skull', 'heart'], suck: .15, desc: () => `骷髏線＋紅心線。骷髏不反噬，造成的傷害有 ${Math.round(MOVE.drain.suck * 100)}% 變成血。` },
  };
  /* 每招的兩個條件各湊到了哪種線（沒有就是空字串）。畫面用它顯示還差什麼 */
  function need(ls) {
    const ids = [...new Set(ls.map(l => l.id))], arms = ids.filter(k => SYM[k].t === 'dmg'), at = k => ids.includes(k) ? k : '';
    return { counter: [arms[0] || '', at('shield')], duo: [arms[0] || '', arms[1] || ''], drain: [at('skull'), at('heart')] };
  }
  /* 追擊看較弱的那種武器線：各種武器的賠率分開加總，取第二高的 */
  const weaker = ls => { const t = {}; for (const l of ls) if (SYM[l.id].t === 'dmg') t[l.id] = (t[l.id] || 0) + l.odds; return Object.values(t).sort((a, b) => b - a)[1] || 0; };
  const active = ls => { const n = need(ls); return Object.keys(MOVE).filter(k => n[k].every(Boolean)); };
  /* 背包道具：不花回合。at：bet 下注前、roll 看到盤面後、any 隨時（包含路上） */
  const ITEM = {
    potion: { name: '魔女藥水', ic: 'poison',  at: 'any',  desc: '回復 35% 生命。路上也能喝。' },
    clock:  { name: '沙漏',     ic: 'battery', at: 'both', desc: '下一次加注不用付血。' },
    stone:  { name: '石化粉',   ic: 'stone',   at: 'both', desc: '敵人這回合露出破綻，受到的傷害 ×2。' },
    magnet: { name: '磁鐵',     ic: 'magnet',  at: 'roll', desc: '把盤面上最有利的一格變成幸運草。' },
    mirror: { name: '鏡子',     ic: 'mirror',  at: 'both', desc: '這回合敵人的攻擊全部彈回去。' },
    thorn:  { name: '荊棘披風', ic: 'thorn',   at: 'both', desc: v => `這回合得到 ${v} 格擋。`, v: [12, 18, 26] },
  };
  /* 首飾：開局選一件，整趟有效，會改變這一局怎麼押血 */
  const GEM = {
    ear:  { name: '羽毛耳環', ic: 'g_ear',  tip: '換掉最沒用的那一欄。', desc: () => `每場戰鬥${CFG.gem.ear === 1 ? '一次' : ` ${CFG.gem.ear} 次`}，把一欄換成別種東西，不用付血。換掉的休息 ${CFG.thiefBack} 回合。` },
    ring: { name: '戒指',     ic: 'g_ring', tip: '別讓押的血變少，越打越強。', desc: () => `押的血不比上回合少，整盤倍率就 +${Math.round(CFG.gem.step * 100)}%，可以一直加。押少了就歸零，押最小不算。` },
    coin: { name: '舊硬幣',   ic: 'g_coin', tip: '見好就收，還是拚 4 連？', desc: () => `丟完第一次，可以猜最長會中幾連。猜中「剛好 3 連」倍率 +${Math.round(CFG.gem.coin[3] * 100)}%，「4 連以上」+${Math.round(CFG.gem.coin[4] * 100)}%；猜錯 −${Math.round(CFG.gem.miss * 100)}%。` },
    drop: { name: '小墜子',   ic: 'g_drop', tip: '紅心不怕補過頭。', desc: () => `戰鬥中補過頭的血會存起來，最多存血量上限的${'零一二三四五六七八九十'[Math.round(CFG.gem.jar * 10)]}成。押血時先用存的。` },
  };
  const itemDesc = (id, z = 0) => typeof ITEM[id].desc === 'function' ? ITEM[id].desc(ITEM[id].v[z]) : ITEM[id].desc;
  const RELIC = {
    oil:     { ch: '油', name: '聖油壺',     desc: '每場戰鬥第一次加注不用付血。' },
    fin:     { ch: '冷', name: '冰戒指',     desc: '加注只要付七成的血。' },
    blood:   { ch: '契', name: '血契',       desc: '每次加注的賠率多 +25%。' },
    medal:   { ch: '章', name: '優等生獎章', desc: '5 連的賠率 ×1.5。' },
    fang:    { ch: '牙', name: '毒牙',       desc: '3 連的賠率 ×1.5。' },
    juggler: { ch: '雜', name: '小丑帽',     desc: '同時中 3 條線以上，整盤倍率 +50%。' },
    whet:    { ch: '磨', name: '磨刀石',     desc: '擦傷的傷害變 2 倍。' },
    plate:   { ch: '甲', name: '鐵板',       desc: '沒連線的盾，每件也能擋一點。' },
    shell:   { ch: '殼', name: '龜殼',       desc: '敵人的攻擊減少兩成。' },
    piggy:   { ch: '豬', name: '存錢筒',     desc: '每場勝利多拿 1 金幣。' },
    vamp:    { ch: '血', name: '血酒杯',     desc: '湊出 4 連以上，拿回這回合押的血的一半。' },
    /* way = 會改變打法的寶物。三選一時保證至少出現一個 */
    chain:   { ch: '鎖', name: '鐵鎖鏈',     way: 1, desc: '每回合第一次加注不用付血，但每回合最多加注一次。' },
    hollow:  { ch: '空', name: '空酒瓶',     way: 1, desc: '盤面上每有一個空格，整盤倍率 +10%。收藏越少越強，被封住的格子也算。' },
    ember:   { ch: '燃', name: '燃燒的心',   way: 1, desc: '紅心連線時，也造成同樣的傷害。' },
    nail:    { ch: '釘', name: '長釘',       way: 1, desc: '加注時，每留住一欄，這回合整盤倍率 +12%。' },
    calm:    { ch: '靜', name: '深呼吸',     way: 1, desc: '這回合沒加注就出招，下回合整盤倍率 +50%。' },
    ladder:  { ch: '升', name: '貪杯',       way: 1, desc: '押的血比上一回合多，整盤倍率 +40%。' },
    core:    { ch: '中', name: '準心',       way: 1, desc: '連線經過盤面正中央，那條線賠率 ×2。' },
    feast:   { ch: '宴', name: '大雜燴',     way: 1, desc: '盤面上有 5 種以上的圖案，整盤倍率 +40%。' },
    /* boon = 打贏章節頭目才會出現的魔王之力 */
    pair:    { ch: '直', name: '頂天立地',   boon: 1, desc: '同一欄上下三個一樣，也算 3 連。' },
    drunk:   { ch: '醉', name: '海量',       boon: 1, desc: '每回合第一次加注不用付血。' },
    echo:    { ch: '迴', name: '安慰獎',     boon: 1, desc: '沒連線時，拿回這回合押的血的一半。' },
    edge:    { ch: '刺', name: '盾擊',       boon: 1, desc: '得到多少格擋，就同時造成多少傷害。' },
    greed:   { ch: '貪', name: '孤注一擲',   boon: 1, desc: '全押的時候，整盤倍率 +50%，而且打倒敵人照樣退血。' },
    first:   { ch: '先', name: '先聲奪人',   boon: 1, desc: '每場戰鬥的第一回合，整盤倍率 +50%。' },
  };
  const WAY = { hollow: .1, nail: .12, calm: 1.5, ladder: 1.4, core: 2, feast: 1.4, kinds: 5 };      // 上面那些寶物的數值，改了要連說明一起改
  /* gate：血分段的位置（佔總血量的比例），每打破一段攻擊加 rage.atk。weak 破綻：傷害 ×2；guard 防備：傷害減半；sip：沒中的話，牠喝掉押的血；goo：塞黏液進盾裡；
     cap：這回合最多加注幾次；grab：每加注一次攻擊加多少；drain：打掉多少血牠就回多少；
     holy：這回合用聖光封住幾格（下注前就看得到，只有一回合；不甘心滿了會衝破）；reflect：受到的傷害彈回來的比例；jam：封住最左或最右一欄；rule：換一條規則 */
  const ENEMY = {
    slime:    { name: '黏液怪',     hp: 34, moves: [{ atk: 4 }, { atk: 3, weak: 1 }, { atk: 5, goo: 2 }, { atk: 5, guard: 1 }], note: '會把黏液塞進盾裡' },
    goblin:   { name: '小偷哥布林', hp: 44, moves: [{ atk: 4, sip: 1 }, { atk: 7 }, { atk: 3, weak: 1 }, { atk: 5, guard: 1, sip: 1 }], note: '沒中的血會被牠喝掉' },
    griffin:  { name: '教會獅鷲',   hp: 44, moves: [{ atk: 5, cap: 1 }, { atk: 7, holy: 4 }, { atk: 4, weak: 1, cap: 1 }], note: '會唱聖歌限制加注，也會用聖光封住格子' },
    mimic:    { name: '寶箱怪',     hp: 46, gold: 1, moves: [{ atk: 3, grab: 2 }, { atk: 6, guard: 1 }, { atk: 3, weak: 1, grab: 3 }], note: '越加注咬越痛，但會多掉 1 金幣' },
    bats:     { name: '蝙蝠群',     hp: 40, moves: [{ atk: 6, drain: 1 }, { atk: 4, weak: 1 }, { atk: 8, drain: 1 }], note: '打中就會吸血，擋住就沒事' },
    knight:   { name: '鏡騎士學長', boss: 1, hp: 100, gate: [0.5], moves: [{ atk: 6 }, { atk: 6, reflect: 0.15 }, { atk: 12 }, { atk: 5, weak: 1 }], rage: { t: '學長擦亮了鏡盾', atk: 2 }, note: '會把一部分傷害彈回來' },
    gargoyle: { name: '石像鬼',     boss: 1, hp: 210, gate: [0.5], moves: [{ atk: 10, jam: 1 }, { atk: 13, guard: 1 }, { atk: 20 }, { atk: 9, weak: 1, jam: 1 }], rage: { t: '石像鬼睜開了眼', atk: 4 }, note: '會把最旁邊的一欄石化' },
    boss:     { name: '初代勇者',   boss: 1, hp: 520, gate: [0.67, 0.33], moves: [{ atk: 17, holy: 5 }, { atk: 21, rule: 1 }, { atk: 13, weak: 1 }, { atk: 34, rule: 1 }, { atk: 18, guard: 1 }], rage: { t: ['勇者認真了', '勇者拔出了聖劍'], atk: 8 }, note: '封印是他設的，每回合都能改規則' },
  };
  const TRAIT = {
    hard:  { name: '硬皮的', desc: '每回合都有護甲，先扣掉才會受傷。' },
    mad:   { name: '暴躁的', desc: '每回合攻擊越來越高。' },
    quick: { name: '搶快的', desc: '每回合少一次加注。' },
  };
  const RULE = {
    nodiag: { name: '斜的不算', desc: '這回合只有橫線算數。' },
    no3:    { name: '三連不算', desc: '這回合要 4 連以上才算。' },
    tax:    { name: '加注要奉獻', desc: '這回合加注要付兩倍的血。' },
    noheal: { name: '聖光無情', desc: '這回合紅心沒有效果。' },
  };
  /* 路線：每章 8 站，最後一站是頭目 */
  const P = (z, ...a) => a.map(([lv, ...d]) => ({ d, lv, z }));
  const PLAN = [
    ...P(0, [0, 'first'], [0, 'ev', 'ev'], [1, 'n', 'n'], [1, 'shop', 'rest'], [2, 'n', 'e'], [3, 'n', 'ev'], [3, 'shop', 'rest'], [4, 'b:knight']),
    ...P(1, [5, 'n', 'n'], [5, 'ev', 'ev'], [6, 'n', 'e'], [6, 'shop', 'rest'], [7, 'n', 'ev'], [8, 'n', 'e'], [8, 'shop', 'rest'], [9, 'b:gargoyle']),
    ...P(2, [10, 'n', 'n'], [11, 'n', 'ev'], [11, 'shop', 'rest'], [12, 'n', 'e'], [12, 'ev', 'ev'], [13, 'n', 'e'], [13, 'shop', 'rest'], [14, 'b:boss']),
  ];
  const ZONE = ['往聖都的路', '教會禁書庫', '聖都大聖堂'];
  const zone = S => PLAN[S.step].z, level = S => PLAN[S.step].lv;
  const place = step => { const z = PLAN[step].z, a = PLAN.findIndex(p => p.z === z); return { z, i: step - a, a, n: PLAN.filter(p => p.z === z).length }; };

  /* 戰利品：一次拿一整組 */
  const PACK = {
    sword:  { name: '一捆舊劍', add: { sword: 2 } }, dagger: { name: '飛刀袋', add: { dagger: 3 } }, bomb: { name: '炸彈箱', add: { bomb: 3 } },
    skull:  { name: '骷髏堆', add: { skull: 2 } }, diamond: { name: '鑽石', add: { diamond: 2 } }, wild: { name: '幸運草', add: { wild: 1 } },
    shield: { name: '備用的盾', add: { shield: 2 } }, heart: { name: '紅心', add: { heart: 2 } },
  };
  /* 起手 = 一種主力 × 一種附加，隨機配三組（主力、附加都不重複） */
  const CORE = {
    sword:   { name: '一捆舊劍', add: { sword: 4 } },
    dagger:  { name: '飛刀袋', add: { dagger: 5 } },
    bomb:    { name: '炸彈箱', add: { bomb: 6 } },
    skull:   { name: '骷髏堆', add: { skull: 5 } },
    diamond: { name: '鑽石', add: { diamond: 4 } },
    mix:     { name: '雙刀流', add: { sword: 2, dagger: 4 } },
    guard:   { name: '老兵的裝備', add: { shield: 2, sword: 3 } },
    blood:   { name: '以血養血', add: { heart: 2, skull: 3 } },
    gem:     { name: '劍上鑲鑽', add: { sword: 2, diamond: 3 } },
  };
  const TWIST = {
    wild:   { name: '幸運草', add: { wild: 1 }, max: -8, desc: '百搭，什麼線都能湊。但生命上限 −8。' },
    drug:   { name: '多兩瓶藥水', items: ['potion', 'potion'], desc: '背包裡再放兩瓶藥水。' },
    kit:    { name: '兩件道具', items: ['?', '?'], desc: '背包裡再放兩件隨機道具。' },
    rich:   { name: '私房錢', gold: 6, desc: '帶著 6 金幣出門。' },
    tough:  { name: '吃飽再走', max: 15, desc: '生命上限 +15。' },
    pact:   { name: '魔王的訂金', relic: 1, max: -5, desc: '先拿一個隨機寶物，但生命上限 −5。' },
    light:  { name: '輕裝上路', drop: { shield: 2, heart: 1 }, desc: '丟掉 2 面盾和 1 顆紅心，武器更容易連線。' },
    early:  { name: '早起練習', power: 0.15, desc: '全部賠率 +15%，整趟有效。' },
  };
  /* 事件：每個選項先付血 hp，再照機率 [機率, 得到什麼, 說明文字]。get：gold、hp、max、add、item、relic、remove、copy */
  const EVENT = {
    chest:    { name: '生鏽的寶箱', desc: '鎖早就鏽死了，只能硬撬。', opt: [
      { t: '從縫裡掏', hp: 0, out: [[1, { gold: 1 }, '她用劍尖勾出 1 金幣。']] },
      { t: '用力撬開', hp: 5, out: [[1, { item: 1 }, '蓋子彈開了，裡面有東西！']] },
      { t: '一腳踹爛', hp: 10, out: [[0.6, { relic: 1 }, '整個箱子裂成兩半，寶物滾了出來。'], [0.4, { hp: -6 }, '箱子咬了她一口，然後跑了。']] }] },
    bridge:   { name: '斷掉的吊橋', z: [0], desc: '橋斷了一半，助跑跳過去吧。', opt: [
      { t: '慢慢爬過去', hp: 0, out: [[1, { hp: 8 }, '爬得很慢，但在對岸好好休息了一下。']] },
      { t: '助跑起跳', hp: 0, out: [[0.7, { gold: 3 }, '穩穩落地，還在對岸撿到 3 金幣。'], [0.3, { hp: -14 }, '沒抓穩。她花了很久才爬上來。']] },
      { t: '跳上高台', hp: 6, out: [[0.5, { relic: 1 }, '這一跳直接上了沒人到過的高台。'], [0.5, { hp: -10 }, '差一點點。真的只差一點點。']] }] },
    traveler: { name: '受傷的旅人', desc: '他被教會的獵犬圍住了。', opt: [
      { t: '分他一點麵包', hp: 0, out: [[1, { hp: 14 }, '他煮了一鍋熱湯，兩個人一起喝。']] },
      { t: '擋在他前面', hp: 12, out: [[1, { max: 12 }, '原來他是藥師，送了她一瓶珍藏的藥。']] },
      { t: '衝進獵犬群', hp: 4, out: [[0.65, { item: 1, gold: 1 }, '獵犬全跑了！旅人把包包打開讓她挑。'], [0.35, { hp: -8 }, '獵犬跑了，旅人也跑了。']] }] },
    statue:   { name: '挑剔的石像', desc: '石像張開手，上面刻著：「放下，或拿走。」', opt: [
      { t: '交出一件收藏', hp: 0, out: [[1, { remove: 1 }, '石像伸出手，要幫忙帶走一樣東西。']] },
      { t: '滴血在它手上', hp: 8, out: [[1, { copy: 1 }, '石像握緊拳頭，再打開時變成兩個。']] },
      { t: '跟它猜拳', hp: 5, out: [[0.5, { add: { wild: 1 } }, '贏了！它不甘願地交出一片幸運草。'], [0.5, { add: { skull: 1 } }, '輸了。它塞給她一顆骷髏頭。']] }] },
    /* 以下只在大地圖出現（map）。pic：用哪張圖；gold：選這項要付幾金幣。get 多了 fight（打起來，見 brawl）、shop（當場開店）、forge（強化一種收藏）、goo（下一場開打時多幾坨黏液）、grudge（不甘心） */
    camp:     { map: 1, pic: 'rest', name: '沒人的營火', desc: '火還在燒，睡袋也是溫的，人卻不在。', opt: [
      { t: '躺下來睡', hp: 0, out: [[0.65, { hp: 20 }, '一直睡到天亮，都沒有人回來。'], [0.35, { fight: {} }, '睡到一半，有東西在舔她的臉。']] },
      { t: '翻旁邊的背包', hp: 0, out: [[0.6, { item: 1 }, '裡面還有幾樣能用的東西。'], [0.4, { fight: { elite: 1 } }, '背包動了一下。有東西把這裡當成窩。']] },
      { t: '借火磨刀', hp: 6, out: [[1, { forge: 1 }, '磨了一整晚，手都起水泡了。']] }] },
    thief2:   { map: 1, pic: 'goblin', name: '背大袋子的哥布林', desc: '牠撞見她，袋子掉在地上，叮叮噹噹的。', opt: [
      { t: '跟牠買', hp: 0, gold: 3, out: [[1, { relic: 1 }, '牠數了三遍金幣，才把袋口打開。']] },
      { t: '搶過來', hp: 0, out: [[1, { fight: { key: 'goblin', relic: 1 } }, '牠把袋子藏到背後，拔出小刀。']] },
      { t: '裝作沒看到', hp: 0, out: [[1, { gold: 1 }, '牠鬆了一口氣，走之前丟了 1 金幣給她。']] }] },
    roost:    { map: 1, pic: 'bats', name: '睡著的蝙蝠', desc: '洞頂掛滿蝙蝠，地上有金幣在發亮。', opt: [
      { t: '撿兩枚就走', hp: 0, out: [[1, { gold: 2 }, '她踮著腳走出去，一隻都沒醒。']] },
      { t: '多撿幾枚', hp: 0, out: [[0.6, { gold: 5 }, '口袋塞滿了，蝙蝠還在睡。'], [0.4, { fight: { key: 'bats', gold: 2 } }, '金幣掉了一枚，整個洞頂都醒了。']] },
      { t: '連角落的盒子也拿', hp: 0, out: [[0.5, { relic: 1 }, '盒子到手。她一路跑到洞外才敢喘氣。'], [0.5, { fight: { key: 'bats', elite: 1 } }, '盒蓋嘎吱一聲，最大的那隻睜開了眼睛。']] }] },
    toll:     { map: 1, pic: 'gargoyle', name: '擋路的石像', desc: '石像坐在路中間，手心朝上。', opt: [
      { t: '放 2 金幣', hp: 0, gold: 2, out: [[1, { max: 8 }, '石像拍拍她的頭，讓開了。她覺得自己變壯了一點。']] },
      { t: '用力推', hp: 7, out: [[1, { forge: 1 }, '石像沒動，武器倒是磨利了。']] },
      { t: '敲敲看', hp: 0, out: [[1, { fight: { elite: 1, gold: 2 } }, '裡面是空的，有東西跳了出來。']] }] },
    pond:     { map: 1, pic: 'slime', name: '黏液池', desc: '池底有東西在發光，可是整池都是黏液。', opt: [
      { t: '伸手撈', hp: 0, out: [[1, { relic: 1, goo: 5 }, '撈到了！只是整隻手黏答答的。']] },
      { t: '用樹枝勾', hp: 0, out: [[0.6, { item: 1 }, '勾了半天，終於勾上來了。'], [0.4, { goo: 3 }, '樹枝斷了，還濺了一身。']] },
      { t: '等它曬乾', hp: 0, out: [[1, { hp: 10 }, '曬了一下午，池子沒乾，她倒是睡飽了。']] }] },
    nest:     { map: 1, pic: 'griffin', name: '獅鷲的巢', desc: '大獅鷲不在，巢裡鋪滿亮晶晶的東西。', opt: [
      { t: '拿走鑽石', hp: 0, out: [[0.65, { add: { diamond: 2 } }, '兩顆都帶走了，巢裡還剩很多。'], [0.35, { fight: { key: 'griffin', gold: 2 } }, '頭上有影子。大獅鷲回來了。']] },
      { t: '幫忙顧蛋', hp: 8, out: [[1, { max: 10 }, '顧了一整天。大獅鷲回來，分了她半條魚。']] },
      { t: '靠著巢睡一下', hp: 0, out: [[1, { hp: 10 }, '羽毛很軟，她睡到流口水。']] }] },
    wagon:    { map: 1, pic: 'shop', name: '翻倒的馬車', desc: '商人躲在車底，怪物圍著車子打轉。', opt: [
      { t: '趕走怪物', hp: 0, out: [[1, { fight: { gold: 4 } }, '「左邊那隻最兇！」商人在車底喊。']] },
      { t: '引開怪物，再推車', hp: 8, out: [[1, { shop: 1 }, '車子推起來了，商人當場開店。']] },
      { t: '趁亂拿東西', hp: 0, out: [[0.55, { item: 1 }, '沒人發現。應該啦。'], [0.45, { hp: -10 }, '怪物和商人同時看了過來。']] }] },
    twins:    { map: 1, pic: 'mimic', name: '兩個寶箱', desc: '兩個箱子一模一樣，其中一個在呼吸。', opt: [
      { t: '開左邊', hp: 0, out: [[0.5, { relic: 1 }, '是真的！右邊那個看起來有點失望。'], [0.5, { fight: { key: 'mimic', elite: 1 } }, '會呼吸的就是左邊這個。']] },
      { t: '滴幾滴血試試', hp: 8, out: [[0.8, { relic: 1 }, '右邊那個舔了舔嘴巴，她開了左邊。'], [0.2, { fight: { key: 'mimic', gold: 2 } }, '兩個都舔了舔嘴巴。']] },
      { t: '都不開', hp: 0, out: [[1, { gold: 1 }, '箱子旁邊掉了 1 金幣，她撿了就走。']] }] },
    deal:     { map: 1, pic: 'lord', name: '魔王的提議', desc: '「本王快餓扁了。餵飽一點，下一場幫妳出氣。」', opt: [
      { t: '餵到飽', hp: 12, out: [[1, { grudge: 100 }, '「這樣才對。下一把看本王的。」']] },
      { t: '只餵一口', hp: 4, out: [[1, { grudge: 40 }, '「就這樣？……算了，先記著。」']] },
      { t: '叫他忍一忍', hp: 0, out: [[1, { hp: 8 }, '他唸到自己睡著了。她難得睡了個好覺。']] }] },
  };

  /* ===== 盤面：格子編號 = 欄 × 3 + 列 ===== */
  const N = CFG.C * CFG.R, ROWS = [], DIAG = [], VERT = [];
  for (let r = 0; r < CFG.R; r++) ROWS.push([0, 1, 2, 3, 4].map(c => c * CFG.R + r));
  for (let c = 0; c + 2 < CFG.C; c++) { DIAG.push([0, 1, 2].map(k => (c + k) * 3 + k)); DIAG.push([0, 1, 2].map(k => (c + k) * 3 + 2 - k)); }
  for (let c = 0; c < CFG.C; c++) VERT.push([0, 1, 2].map(k => c * 3 + k));
  const LINES = [...ROWS, ...DIAG];

  const mulberry = S => () => { const a = S.rs = (S.rs | 0) + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (rng, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let uid = 1;
  const mk = id => ({ u: uid++, id }), has = (S, r) => S.relics.includes(r);
  const most = k => k === 'wild' ? CFG.mostWild : CFG.most, room2 = (S, k) => Math.max(0, most(k) - count(S, k));
  /* 一組收藏實際拿得到幾件（超過上限的不算）；add 只會加到上限 */
  const gain = (S, o) => { const g = {}; for (const k in o) { const n = Math.min(o[k], room2(S, k)); if (n) g[k] = n; } return g; };
  const add = (S, o) => { const g = gain(S, o); for (const k in g) for (let i = 0; i < g[k]; i++) S.pool.push(mk(k)); return g; };
  const count = (S, id) => S.pool.filter(c => c.id === id).length;

  const ZERO = { hit: 0, odds: 0, bet: 0, up: 0, took: 0, back: 0, all: 0, jack: 0, turns: 0, kills: 0, used: 0 };      // up 加注花的（已含在 bet）、took 被打掉的、back 贏回和補回的
  /* ===== 角色：start 起始收藏、foe 敵人的血再乘多少、extra 每組收藏多拿幾件（幸運草不算）===== */
  const WHO = {
    thief:  { name: '盜賊', start: { sword: 3, dagger: 3, shield: 3, heart: 3, wild: 2 }, foe: 1.2, extra: 1 },
    knight: { name: '女騎士', start: CFG.start, foe: 1, extra: 0 },
    priest: { name: '女祭司', start: { sword: 3, dagger: 3, shield: 3, heart: 3, wild: 1 }, foe: 1.25, extra: 1 },     // 目前只在首飾試玩版出現
  };
  const packAdd = (S, id) => { const a = { ...PACK[id].add }; for (const k in a) if (k !== 'wild') a[k] += WHO[S.who].extra; return a; };
  function newRun(seed, who = 'knight', map = false, gem = false) {
    const S = { who, rs: seed | 0, hp: CFG.maxHp, maxHp: CFG.maxHp, pool: [], relics: [], items: ['potion'], gold: 0, power: 0, grudge: 0, swaps: 0, posts: 0, step: 0, removed: 0, met: {}, lastN: ['slime'], lastT: '', seenEv: [], hist: [], B: null, stats: { ...ZERO } };
    S.rng = mulberry(S); add(S, WHO[who].start); if (gem) { S.gem = ''; S.jar = 0; } if (map) { S.forge = {}; S.miss = {}; S.goo = 0; chart(S); } return S;
  }
  /* 存檔只在站與站之間，不含戰鬥。讀不懂的一律回傳 null */
  const SAVE = 'deep1', save = S => JSON.stringify({ v: SAVE, ...S, rng: undefined, B: undefined, pool: S.pool.map(c => c.id) });
  function load(txt) {
    try {
      const { v, ...d } = JSON.parse(txt);
      if (v !== SAVE && v !== 'mix5' || ![d.rs, d.hp, d.maxHp, d.gold, d.step, d.removed, d.power, d.grudge].every(Number.isFinite) || !PLAN[d.step] || d.hp <= 0 || d.pool.length < 3 || !d.pool.every(k => SYM[k]) || !d.relics.every(k => RELIC[k]) || !d.items.every(k => ITEM[k]) || d.map && !mapOk(d) || d.gem !== undefined && !(GEM[d.gem] && Number.isInteger(d.jar) && d.jar >= 0)) return null;
      const S = { ...d, swaps: d.swaps || 0, posts: d.posts || 0, who: WHO[d.who] ? d.who : 'knight', hist: d.hist || [], stats: { ...ZERO, ...d.stats }, B: null, pool: d.pool.map(mk) }; S.rng = mulberry(S); return S;
    } catch (e) { return null; }
  }
  /* 起手三選一 */
  function starts(S) { const a = shuffle(S.rng, Object.keys(CORE)); if (S.gem !== undefined) return a.slice(0, 3).map(core => ({ core })); const b = shuffle(S.rng, Object.keys(TWIST)); return [0, 1, 2].map(i => ({ core: a[i], twist: b[i] })); }
  /* 首飾版：先選首飾（gems、wear），再選武器（starts、begin，沒有附加） */
  const gems = S => shuffle(S.rng, Object.keys(GEM)).slice(0, 3), wear = (S, id) => !!GEM[id] && S.gem !== undefined && !!(S.gem = id);
  function begin(S, { core, twist }) {
    if (S.gem !== undefined) return void add(S, CORE[core].add);
    const t = TWIST[twist]; add(S, CORE[core].add); if (t.add) add(S, t.add);
    for (const k in t.drop || {}) for (let i = 0; i < t.drop[k]; i++) S.pool.splice(S.pool.findIndex(c => c.id === k), 1);
    if (t.items) S.items.push(...t.items.map(k => k === '?' ? pickItem(S, 1)[0] : k)); if (t.gold) S.gold += t.gold; if (t.power) S.power += t.power; if (t.max) { S.maxHp += t.max; S.hp += t.max; } if (t.relic) S.relics.push(pickRelic(S, 1)[0]);
  }
  const half = x => x < 3 ? Math.max(.1, Math.round(x * 10) / 10) : Math.round(x * 2) / 2;      // 小賠率取到 0.1，堆很多件時才真的會變低
  const power = (S, id = 'sword') => (1 + CFG.grow * S.step * (SYM[id].t === 'dmg' ? 1 : CFG.soft)) * (1 + S.power);
  /* 賠率：帶越多件越低；走越遠越高 */
  function odds(S, id, len, n = count(S, id)) {
    const f = Math.min(CFG.maxRate, Math.max(CFG.minRate, (CFG.normal / Math.max(1, n)) ** (CFG.slope * (n > CFG.normal ? CFG.steep[len] : 1))));
    return half(CFG.pay[len] * SYM[id].r[len - 3] * f * power(S, id) * (1 + CFG.map.forge * (S.forge && S.forge[id] || 0)) * (len === 5 && has(S, 'medal') || len === 3 && has(S, 'fang') ? 1.5 : 1));
  }

  /* 每押 1 滴，丟一次平均換到幾點（機率和賠率合起來）。id 空白 = 所有圖案加總。先直接算每一種排法的機率，再抽樣扣掉「第二條線起只算一半」的部分，數字才不會跳。
     給獎勵卡顯示用，不含整盤倍率、招式和擦傷 */
  function mean(S, id, extra = {}) {
    const c = k => S.pool.reduce((a, x) => a + (x.id === k), 0) + (extra[k] || 0), T = { ...S, B: null }, w = c('wild'), all = Math.max(N, S.pool.length + Object.values(extra).reduce((a, b) => a + b, 0));
    const ids = id ? [id] : Object.keys(SYM).filter(k => k !== 'wild' && SYM[k].t !== 'junk' && c(k)); let sum = 0;
    for (const k of ids) { const n = c(k), pay = [3, 4, 5].map(l => odds(T, k, l, n));
      for (const L of has(S, 'pair') ? [...LINES, ...VERT] : LINES) {
        const go = (p, a, b, seen, run, real, from, best) => {      // a、b：剩幾件這種、剩幾片幸運草；run：目前連幾個；from：從第幾格開始連
          const end = () => run >= 3 && real ? Math.max(best, pay[run - 3] * (has(S, 'core') && L.slice(from, seen).includes(7) ? WAY.core : 1)) : best;
          if (!p) return; if (seen === L.length) { sum += p * end(); return; } const left = all - seen, rest = left - a - b;
          if (a > 0) go(p * a / left, a - 1, b, seen + 1, run + 1, true, run ? from : seen, best); if (b > 0) go(p * b / left, a, b - 1, seen + 1, run + 1, real, run ? from : seen, best); if (rest > 0) go(p * rest / left, a, b, seen + 1, 0, false, seen + 1, end()); };
        go(1, n, w, 0, 0, false, 0, 0); } }
    const bag = [...S.pool.map(x => x.id), ...Object.entries(extra).flatMap(([k, n]) => Array(n).fill(k))].map(k => ({ id: k })), rng = mulberry({ rs: 1 }), tries = 1500; while (bag.length < N) bag.push(null); T.pool = bag.filter(Boolean); let cut = 0;
    for (let t = 0; t < tries; t++) { for (let i = 0; i < N; i++) { const j = i + Math.floor(rng() * (bag.length - i)); [bag[i], bag[j]] = [bag[j], bag[i]]; } for (const l of share(lines(T, bag.slice(0, N)).filter(l => !id || l.id === id))) cut += l.odds - l.pay; }
    return Math.max(0, sum - cut / tries);
  }

  /* 丟一次（不加注）至少中一條 id 的機率；id 空白 = 中任何一條。extra：假設多帶這些東西。給獎勵卡顯示用，不動到 S 的亂數 */
  function rate(S, id, extra = {}, tries = 3000) {
    const bag = S.pool.map(c => c.id), rng = mulberry({ rs: 1 }), all = has(S, 'pair') ? [...LINES, ...VERT] : LINES; for (const k in extra) for (let i = 0; i < extra[k]; i++) bag.push(k);
    while (bag.length < N) bag.push(''); const ids = id ? [id] : [...new Set(bag)].filter(k => k && k !== 'wild' && k !== 'slime'); let hit = 0;
    const on = (L, k) => { let len = 0, real = 0; for (const i of L) { const b = bag[i]; if (b === k || b === 'wild') { len++; if (b === k) real = 1; if (len >= 3 && real) return true; } else len = real = 0; } return false; };
    for (let t = 0; t < tries; t++) { for (let i = 0; i < N; i++) { const j = i + Math.floor(rng() * (bag.length - i)), b = bag[i]; bag[i] = bag[j]; bag[j] = b; } if (ids.some(k => all.some(L => on(L, k)))) hit++; }
    return hit / tries;
  }

  /* ===== 路線 ===== */
  function doors(S) {
    const z = zone(S), cols = S.map && exits(S), plan = cols ? cols.map(c => S.map.rows[S.map.path.length][c]) : PLAN[S.step].d, okEv = Object.keys(EVENT).filter(k => !EVENT[k].map && (!EVENT[k].z || EVENT[k].z.includes(z)));
    const evs = shuffle(S.rng, okEv).sort((a, b) => S.seenEv.lastIndexOf(b) - S.seenEv.lastIndexOf(a)), normals = shuffle(S.rng, Object.keys(ENEMY).filter(k => !ENEMY[k].boss && !S.lastN.includes(k)));
    return plan.map((p, i) => ({ ...(cols && { c: cols[i] }), ...(p === 'first' ? { type: 'fight', key: 'slime' } : p === 'n' ? { type: 'fight', key: normals.pop() } : p === 'e' ? { type: 'fight', elite: true, key: normals.pop(), trait: shuffle(S.rng, Object.keys(TRAIT).filter(k => k !== S.lastT))[0] } : p[0] === 'b' ? { type: 'fight', boss: true, key: p.slice(2) } : p === 'ev' ? { type: 'event', key: S.map ? '' : evs.pop() } : { type: p }) }));
  }

  /* ===== 大地圖：一章一張，S.map = { rows: 每站有哪些欄、是什麼站, to: 每格能走到下一站的哪幾欄, path: 走過的欄 }。
     站點的種類開局就看得到；是哪隻敵人、哪個事件，走到前一站才揭曉（doors）。最後一站是頭目 ===== */
  const exits = S => { const { rows, to, path } = S.map, y = path.length; return y ? to[y - 1][path[y - 1]] : Object.keys(rows[0]).map(Number); };
  /* 骨架：shape 是每一站有幾格（1～3），同一站上下對稱排開，位置用半排算（1 格在 2，2 格在 1、3，3 格在 0、2、4），線只連到斜上、斜下或正前方最近的格子，所以排出來是整齊的菱格。
     再隨機拿掉幾條線讓每張不一樣，但要守住：岔路之後最多單走一站就要再能選（lonely），每一格都走得進去 */
  const LANE = { 1: [2], 2: [1, 3], 3: [0, 2, 4] };
  /* 有沒有連續兩站都沒得選。頭目前一站本來就只通到頭目，不算 */
  const lonely = (to, H) => to.slice(0, H - 2).some((r, y) => Object.values(r).some(l => l.length === 1 && to[y + 1][l[0]].length === 1));
  function frame(rng, shape) {
    const H = shape.length - 1, to = shape.slice(0, H).map((n, y) => { const next = LANE[shape[y + 1]], r = {}; for (const c of LANE[n]) r[c] = n === 1 || next.length === 1 ? next.slice() : next.filter(t => Math.abs(t - c) <= 1);
      if (n === shape[y + 1] && n > 1) for (let i = 0; i + 1 < n; i++) { const [p, q] = [next[i], next[i + 1]]; if (rng() < .5) r[p].push(q); else r[q].unshift(p); } return r; });      // 前後一樣多格：直走，加上每兩排之間一條斜線
    const cut = shuffle(rng, to.flatMap((r, y) => y && y < H - 1 ? Object.entries(r).flatMap(([c, l]) => l.length > 1 ? l.map(t => [y, c, t]) : []) : [])); let left = 1 + Math.floor(rng() * CFG.map.trim);
    for (const [y, c, t] of cut) { const l = to[y][c]; if (!left) break; if (l.length < 2 || Object.values(to[y]).filter(x => x.includes(t)).length < 2) continue; to[y][c] = l.filter(x => x !== t); if (lonely(to, H)) to[y][c] = l; else left--; }
    return lonely(to, H) ? null : to;
  }
  function draw(rng, z, n, boss) {
    const M = CFG.map, H = n - 1, shape = M.shapes[Math.floor(rng() * M.shapes.length)], to = frame(rng, shape); if (!to) return null; const rows = shape.map(k => Object.fromEntries(LANE[k].map(c => [c, ''])));
    rows[0][2] = z ? 'n' : 'first'; rows[H][2] = 'b:' + boss; const last = LANE[shape[H - 1]], side = shuffle(rng, ['shop', last.length > 2 ? 'ev' : 'rest']); if (last.length > 2) { rows[H - 1][2] = 'rest'; rows[H - 1][0] = side[0]; rows[H - 1][4] = side[1]; } else last.forEach((c, i) => { rows[H - 1][c] = side[i]; });
    /* 放站點：同一格分出去的路要不同種；精英、商店、營火不連續；頭目前一站是營火和商店（三格時多一個未知），所以再前一站不放這兩種 */
    for (let y = 1; y < H - 1; y++) for (const c of LANE[shape[y]]) {
      const from = Object.keys(to[y - 1]).filter(a => to[y - 1][a].includes(c)), bad = new Set(from.flatMap(a => to[y - 1][a].filter(b => b !== c).map(b => rows[y][b]))); for (const a of from) if (['e', 'shop', 'rest'].includes(rows[y - 1][a])) bad.add(rows[y - 1][a]);
      if (y < M.noElite[z]) bad.add('e'); if (y < M.noShop[z]) bad.add('shop'); if (y === H - 2) { bad.add('rest'); bad.add('shop'); } const o = Object.keys(M.rate).filter(t => !bad.has(t)); if (!o.length) return null; let x = rng() * o.reduce((a, t) => a + M.rate[t], 0); rows[y][c] = o.find(t => (x -= M.rate[t]) < 0) || o[0]; }
    return { rows, to, path: [] };
  }
  /* 從某一站走到頭目，最少和最多會遇到幾個這種站 */
  function span(m, type, y, c) { const me = type.includes(m.rows[y][c]) ? 1 : 0, next = (m.to[y] || {})[c]; if (!next) return [me, me]; const a = next.map(t => span(m, type, y + 1, t)); return [me + Math.min(...a.map(v => v[0])), me + Math.max(...a.map(v => v[1]))]; }
  /* 畫到合格為止：精英可以全躲、也可以打到兩個；商店至少兩間（第一章一間）；未知站走得到兩個以上；每條路至少三場戰鬥（含頭目），不會整路都在打 */
  function chart(S) {
    const at = place(S.step), boss = PLAN[at.a + at.n - 1].d[0].slice(2); let m;
    for (let t = 0; t < 999; t++) { m = draw(S.rng, at.z, at.n, boss) || m; if (!m) continue; const all = Object.values(m.rows).flatMap(r => Object.values(r)), by = k => Object.keys(m.rows[0]).map(c => span(m, k, 0, +c)), e = by(['e']), f = by(['first', 'n', 'e', 'b:' + boss]), q = by(['ev']);
      if (Math.min(...e.map(v => v[0])) === 0 && Math.max(...e.map(v => v[1])) >= 2 && all.filter(k => k === 'shop').length >= (at.z ? 2 : 1) && Math.min(...f.map(v => v[0])) >= 3 && Math.max(...f.map(v => v[1])) <= 6 && Math.max(...q.map(v => v[1])) >= 2) break; }
    return S.map = m;
  }
  /* 存檔裡的地圖要和站數對得上，走過的每一步都要有路 */
  function mapOk(d) { const old = d.map.rows[d.map.rows.length - 1]; if (old[1]) { const x2 = o => Object.fromEntries(Object.entries(o).map(([c, v]) => [c * 2, Array.isArray(v) ? v.map(t => t * 2) : v])); d.map = { rows: d.map.rows.map(x2), to: d.map.to.map(x2), path: d.map.path.map(c => c * 2) }; }      // 第二、三版試玩的地圖只有 0～2 排，換成半排的算法接著玩
    const { rows, to, path } = d.map, at = place(d.step); return !!d.forge && Object.entries(d.forge).every(([k, v]) => SYM[k] && Number.isInteger(v) && v > 0) && rows.length === at.n && to.length === at.n - 1 && path.length === at.i && path.every((c, y) => rows[y][c] && (!y || to[y - 1][path[y - 1]].includes(c))) && rows.every(r => Object.values(r).every(t => ['first', 'n', 'e', 'ev', 'shop', 'rest'].includes(t) || ENEMY[t.slice(2)])) && to.every((r, y) => Object.values(r).every(l => l.length && l.every(c => rows[y + 1][c]))); }
  /* 走進選好的站；打完這站往下走，換章就換一張新地圖 */
  const walk = (S, d) => { if (!S.map) return d; S.map.path.push(d.c); return d.type === 'event' ? mystery(S) : d; };
  /* 未知站：走進去才決定。多半是事件，也可能是埋伏、沒人看守的寶物、路過的商人。太前面的站不會有精英和商店（同 draw） */
  function mystery(S) {
    const M = CFG.map, z = zone(S), y = S.map.path.length - 1, miss = S.miss ||= {}, off = { e: y < M.noElite[z], shop: y < M.noShop[z] }; let x = S.rng() * 100, got = '';
    for (const k in M.odd) { if (off[k]) continue; const w = M.odd[k] * (1 + M.pity * (miss[k] || 0)); if (!got && x < w) got = k; x -= w; } for (const k in M.odd) if (!off[k]) miss[k] = got === k ? 0 : (miss[k] || 0) + 1;
    if (got === 'n' || got === 'e') return { ...brawl(S, { elite: got === 'e', gold: 2 }), ambush: 1 }; if (got) return { type: got };
    const ok = Object.keys(EVENT).filter(k => !EVENT[k].z || EVENT[k].z.includes(z)), last = k => S.seenEv.lastIndexOf(k); return { type: 'event', key: shuffle(S.rng, ok).sort((a, b) => last(a) - last(b))[0] };      // 沒遇過的先出，都遇過就挑最久以前的
  }
  /* 地圖外的戰鬥（埋伏、事件打起來）：f = { key 哪種敵人（沒寫就隨機）, elite, gold 和 relic 打贏多拿什麼 } */
  const brawl = (S, f) => ({ type: 'fight', key: f.key || shuffle(S.rng, Object.keys(ENEMY).filter(k => !ENEMY[k].boss && !S.lastN.includes(k)))[0], ...(f.elite && { elite: true, trait: shuffle(S.rng, Object.keys(TRAIT).filter(k => k !== S.lastT))[0] }), prize: { gold: f.gold || 0, relic: f.relic || 0 } });
  const fleeCost = (S, d) => evHp(S, CFG.map.flee[d.elite ? 1 : 0]), flee = (S, d) => { const c = fleeCost(S, d); if (S.hp <= c) return false; S.hp -= c; return true; };
  /* 二選一時代的存檔沒有地圖：補一張，假設她一路走到現在這一站 */
  function adopt(S) { if (S.map) return S; S.forge = {}; S.miss = {}; S.goo = 0; chart(S); for (let i = place(S.step).i; i > 0; i--) { const a = exits(S); S.map.path.push(a[Math.floor(S.rng() * a.length)]); } return S; }
  function advance(S) { S.B = null; S.step++; if (S.map && PLAN[S.step] && !place(S.step).i) chart(S); }
  /* 營火：強化一種收藏，這一趟的賠率都變高 */
  const forge = (S, id) => { S.forge[id] = (S.forge[id] || 0) + 1; };

  /* ===== 戰鬥 ===== */
  function startFight(S, key = 'slime', trait = '', prize = null) {
    const d = ENEMY[key], lv = level(S), hp = Math.round(d.hp * (d.boss ? 1 : (1 + lv * CFG.hpGrow[0] + lv * lv * CFG.hpGrow[1]) * CFG.hpZ[zone(S)]) * CFG.foeHp[zone(S)] * WHO[S.who].foe * (trait ? CFG.eliteHp * (S.map ? CFG.map.eliteHp : 1) : 1));
    S.met[key] = (S.met[key] || 0) + 1; if (trait) S.lastT = trait; if (!d.boss) S.lastN = [...S.lastN, key].slice(-2);
    S.B = { key, trait, z: zone(S), name: (trait ? TRAIT[trait].name : '') + d.name, hp, max: hp, gates: (d.gate || CFG[trait ? 'gateE' : 'gateN'][zone(S)]).map(g => Math.round(hp * g)), broke: 0, calmFor: 0, armor: 0, turn: 0, bag: S.pool.slice(), away: [], swaps: 0, blesses: 0, bless: null, keep: -1, post: -1, posts: 0, cells: Array(N).fill(null), phase: 'bet', bet: 0, all: false, paid: 0, spent: 0, sunk: 0, raises: 0, jam: -1, freeUp: false, oil: has(S, 'oil'), mirror: false, guard: 0, lastRule: '', intent: null, kept: 0, last: 0, calm: false, dip: 0, chain: 0, guess: 0, sheds: 0 };
    if (prize) S.B.prize = prize; for (; S.goo > 0; S.goo--) S.B.bag.push(mk('slime'));
    S.B.calmFor = CFG.tired + S.B.gates.length; nextTurn(S); return S.B;
  }
  function nextTurn(S) {
    const B = S.B, d = ENEMY[B.key], it = { ...d.moves[B.turn % d.moves.length] }, lv = level(S), up = 1 + lv * CFG.atkGrow[0] + lv * lv * CFG.atkGrow[1]; B.last = B.turn ? B.bet : 0; B.calm = B.turn > 0 && !B.raises; B.turn++; S.stats.turns++; B.away = B.away.filter(x => x.t >= B.turn || !B.bag.push(x.c));
    const over = Math.max(0, B.turn - B.calmFor) * CFG.tiredAtk[B.z];
    it.atk = Math.round(it.atk * CFG.foeAtk[B.z] * (d.boss ? 1 : up) * (S.map && B.trait ? CFG.map.eliteAtk : 1)) + over + (d.rage ? d.rage.atk * B.broke : 0) + (B.trait === 'mad' ? (B.turn - 1) * CFG.tiredAtk[B.z] : 0); it.over = over > 0;
    if (it.grab) it.grab = Math.round(it.grab * up);
    if (has(S, 'shell')) { it.atk = Math.ceil(it.atk * CFG.shell); if (it.grab) it.grab = Math.ceil(it.grab * CFG.shell); }
    if (it.rule) { const rs = Object.keys(RULE).filter(r => r !== B.lastRule); it.rule = B.lastRule = rs[Math.floor(S.rng() * rs.length)]; }
    B.jam = it.jam ? (S.rng() < .5 ? 0 : 4) : -1; B.armor = B.trait === 'hard' ? CFG.armor[B.z] : 0;
    B.seal = {}; if (it.holy) for (const i of shuffle(S.rng, Array.from({ length: N }, (_, i) => i).filter(i => Math.floor(i / 3) !== B.jam)).slice(0, it.holy)) B.seal[i] = mk('holy');
    B.intent = it; B.bet = B.paid = B.raises = B.guard = B.kept = B.dip = B.guess = 0; B.all = B.freeUp = B.mirror = false; B.swap = null; B.bless = null; B.keep = B.post === B.jam ? -1 : B.post; B.post = -1; B.phase = 'bet';
  }
  /* 血分段：打到段落就停住，多的傷害不算。回傳這一下有沒有打破一段 */
  const room = B => B.hp - (B.gates[0] || 0);
  function wound(B, v) { const stop = B.gates.length > 0 && v >= room(B); B.hp = stop ? B.gates.shift() : Math.max(0, B.hp - v); B.broke += stop; return stop; }
  const foeAtk = S => S.B.intent.atk + (S.B.intent.grab || 0) * S.B.raises;

  /* 可以押多少：最少要留 1 滴。只剩 1 滴時免費丟一把 */
  const bets = S => CFG.bets[S.B ? S.B.z : zone(S)];
  /* 小墜子存的血（jar）押的時候先用。fund：能拿來押的血，包含存的 */
  const jar = S => S.gem === 'drop' ? S.jar : 0, jarMax = S => Math.round(S.maxHp * CFG.gem.jar), fund = S => S.hp + jar(S);
  function spend(S, n) { const j = Math.min(jar(S), n); if (j) S.jar -= j; S.hp -= n - j; S.B.dip += j; }
  const canBet = (S, n) => n > 0 && fund(S) > n, allIn = S => fund(S) - 1;
  function roll(S, cells, hold, rng = S.rng) {
    const J = S.B.jam, seal = S.B.seal || {}, used = new Set(), open = []; cells.forEach((c, i) => { const col = Math.floor(i / 3); if (col === J) return; if (seal[i]) return; if (hold[col]) { if (c) used.add(c.u); } else open.push(i); });
    const av = shuffle(rng, S.B.bag.filter(c => !used.has(c.u))).slice(0, open.length); while (av.length < open.length) av.push(null); shuffle(rng, av);
    const out = cells.map((c, i) => seal[i] || (Math.floor(i / 3) === J ? null : c)); open.forEach((i, k) => out[i] = av[k]); return out;
  }
  /* 必中大的：排出一招（兩種線），武器夠 4 件就給 4 連；湊不出兩種線時只給武器 4 連。都排不出來就回傳 null */
  function sure(S) {
    if (S.B.keep >= 0) { for (let t = 0; t < 3000; t++) { const c = roll(S, S.B.cells, stay(S)), ls = lines(S, c); if (active(ls).length && ls.some(l => l.len >= 4 && SYM[l.id].t === 'dmg')) return c; } S.B.keep = -1; }      // 守住的欄不動，重丟到有為止；真的湊不出來才放掉
    const B = S.B, rule = B.intent.rule, J = B.jam, by = {}; for (const c of S.B.bag) if (c.id !== 'slime') (by[c.id] ||= []).push(c);
    const free = [0, 1, 2, 3, 4].filter(c => c !== J), have = (k, n) => by[k] && by[k].length >= n && !(rule === 'noheal' && k === 'heart'), ks = Object.keys(by).filter(k => k !== 'wild'), arm = ks.filter(k => SYM[k].t === 'dmg'), plans = [], w = k => have(k, 4) ? 4 : 3, val = (k, n) => odds(S, k, n);
    /* 每種排法估一個分數，挑最好的：武器盡量 4 連，再配第二種線 */
    if (rule !== 'no3') for (const a of arm) { if (!have(a, 3)) continue; const n = w(a), v = val(a, n); if (have('shield', 3)) plans.push([v + val('shield', 3), [a, n], ['shield', 3]]); if (a === 'skull' && have('heart', 3)) plans.push([v + val('heart', 3), [a, n], ['heart', 3]]); for (const b of arm) if (b !== a && have(b, 3)) plans.push([v + val(b, 3) + Math.min(v, val(b, 3)) * MOVE.duo.more, [a, n], [b, 3]]); }
    if (!plans.length) for (const k of arm.length ? arm : ks) if (have(k, 4)) plans.push([val(k, 4), [k, 4]]);
    if (!plans.length) return null; const plan = plans.sort((x, y) => y[0] - x[0])[0].slice(1), rows = shuffle(S.rng, [0, 1, 2]), out = Array(N).fill(null), used = new Set();
    plan.forEach(([k, n], i) => { const at = Math.floor(S.rng() * (free.length - n + 1)); by[k].slice(0, n).forEach((c, j) => { out[free[at + j] * 3 + rows[i]] = c; used.add(c.u); }); });
    const open = free.flatMap(c => [0, 1, 2].map(r => c * 3 + r)).filter(i => !out[i]), rest = shuffle(S.rng, B.bag.filter(c => !used.has(c.u))).slice(0, open.length); while (rest.length < open.length) rest.push(null); shuffle(S.rng, rest); open.forEach((i, k) => out[i] = rest[k]); return out;
  }
  /* 沒發動招式就累積不甘心，完全沒中加得更多。回傳這次加了多少 */
  function sulk(S) { const B = S.B, g0 = S.grudge; const ls = lines(S, B.cells); if (!active(ls).length) S.grudge = Math.min(100, S.grudge + (ls.length ? CFG.grudgeLine : CFG.grudge)); return B.sulk = S.grudge - g0; }
  /* 戒指：這回合押 n 滴的話，會接到第幾次 */
  const gemRing = (S, n) => { const B = S.B; return S.gem === 'ring' && B.last && n >= B.last && n > bets(S)[0] ? (B.chain || 0) + 1 : 0; };
  function bet(S, n) {                                              // n = 押幾滴；只剩 1 滴時 n 傳 0
    const B = S.B; if (B.phase !== 'bet') return false;
    B.chain = gemRing(S, n); if (fund(S) <= 1) B.bet = bets(S)[0];
    else { if (!canBet(S, n)) return false; B.all = n === allIn(S); if (B.all) S.stats.all++; B.bet = n; spend(S, n); B.paid = n; B.spent += n; if (!has(S, 'greed')) B.sunk += Math.max(0, n - bets(S)[2]); S.stats.bet += n; }
    const big = S.grudge >= 100 ? sure(S) : null; B.sure = !!big; B.phase = 'choose'; if (big) { B.seal = {}; B.cells = big; S.grudge = 0; B.sulk = 0; } else { B.cells = roll(S, B.cells, stay(S)); sulk(S); } return true;
  }
  const raiseMul = (S, n) => 1 + (CFG.raise + (has(S, 'blood') ? .25 : 0)) * n;
  const maxRaise = S => Math.max(0, Math.min(S.B.intent.cap || 9, has(S, 'chain') ? 1 : 9, CFG.maxRaise - (S.B.trait === 'quick' ? 1 : 0)));
  const freeFirst = S => (has(S, 'drunk') || has(S, 'chain')) && !S.B.raises, kept = (S, hold) => hold.filter((h, i) => h && i !== S.B.jam).length;
  function raiseCost(S) { const B = S.B; if (B.freeUp || B.oil || freeFirst(S)) return 0; return Math.ceil(B.bet * (has(S, 'fin') ? .7 : 1) * (B.intent.rule === 'tax' ? 2 : 1)); }
  const canRaise = S => { const c = raiseCost(S); return S.B.phase === 'choose' && S.B.raises < maxRaise(S) && (!c || S.B.paid > 0 && fund(S) > c); };
  function pay(S) { const B = S.B, c = raiseCost(S); if (!c) { if (freeFirst(S)) ; else if (B.freeUp) B.freeUp = false; else B.oil = false; } spend(S, c); B.paid += c; B.spent += c; S.stats.bet += c; S.stats.up += c; B.raises++; return c; }
  function raise(S, hold) { const B = S.B; if (!canRaise(S) || hold.every((h, i) => h || i === B.jam)) return false; pay(S); if (B.keep >= 0 && !hold[B.keep]) B.keep = -1; B.kept = kept(S, hold); B.cells = roll(S, B.cells, hold); B.sure = false; if (B.swap) B.swap.lock = true; if (B.bless) B.bless.lock = true; sulk(S); return true; }

  /* ===== 結算（預覽也用這個） ===== */
  function lines(S, cells) {
    const out = [], n = {}, rule = S.B && S.B.intent ? S.B.intent.rule : ''; for (const c of S.pool) n[c.id] = (n[c.id] || 0) + 1;
    const all = [...ROWS, ...(rule === 'nodiag' ? [] : DIAG), ...(has(S, 'pair') ? VERT : [])];
    for (const L of all) {
      let best = null; const ids = L.map(i => cells[i] && cells[i].id);
      for (const id of new Set(ids)) { if (!id || id === 'wild' || SYM[id].t === 'junk' || rule === 'noheal' && id === 'heart') continue;
        for (let i = 0; i < L.length;) { let j = i, real = 0; while (j < L.length && (ids[j] === id || ids[j] === 'wild')) { real += ids[j] === id; j++; }
          if (j - i >= (rule === 'no3' ? 4 : 3) && real) { const at = L.slice(i, j), o = odds(S, id, j - i, n[id]) * (has(S, 'core') && at.includes(7) ? WAY.core : 1) * (S.B && at.some(i => safe(S.B, Math.floor(i / 3))) ? CFG.guard : 1); if (!best || o > best.odds) best = { id, len: j - i, odds: o, at }; } i = Math.max(j, i + 1); } }
      if (best) out.push(best);
    }
    return out;
  }
  /* 帶了幾種武器、換成多少倍率 */
  const kinds = (S, o = {}) => Object.keys(SYM).filter(k => SYM[k].t === 'dmg' && count(S, k) + (o[k] || 0) >= CFG.kindNeed).length, kindMul = n => 1 + CFG.kindAdd * Math.max(0, n - 1);
  /* 首飾給的倍率。硬幣：猜 3 要剛好 3 連，猜 4 是 4 連以上 */
  const guessed = (S, ls) => { const top = Math.max(0, ...ls.map(l => l.len)); return S.B.guess === 3 ? top === 3 : top >= 4; };
  const gemMul = (S, ls) => { const B = S.B; return S.gem === 'ring' ? [['戒指', 1 + (B.chain || 0) * CFG.gem.step]] : S.gem === 'coin' && B.guess ? [guessed(S, ls) ? ['猜中', 1 + CFG.gem.coin[B.guess]] : ['猜錯', 1 - CFG.gem.miss]] : []; };
  /* 整盤倍率：[名稱, 倍率] */
  const mults = (S, ls, cells) => { const B = S.B, gap = has(S, 'hollow') ? cells.filter((c, i) => (!c || c.id === 'holy') && Math.floor(i / 3) !== B.jam).length : 0; return [...gemMul(S, ls), ['武器種類', kindMul(kinds(S))], ['加注', raiseMul(S, B.raises)], ['殘血', S.hp + (B.all ? B.paid - B.dip : 0) <= S.maxHp * CFG.danger ? CFG.dangerMul : 1], ['孤注一擲', B.all && has(S, 'greed') ? 1.5 : 1], ['先聲奪人', B.turn === 1 && has(S, 'first') ? 1.5 : 1], ['小丑帽', ls.length >= 3 && has(S, 'juggler') ? 1.5 : 1], ['空酒瓶', 1 + gap * WAY.hollow], ['長釘', has(S, 'nail') ? 1 + (B.kept || 0) * WAY.nail : 1], ['深呼吸', has(S, 'calm') && B.calm ? WAY.calm : 1], ['貪杯', has(S, 'ladder') && B.last && B.bet > B.last ? WAY.ladder : 1], ['大雜燴', has(S, 'feast') && new Set(cells.filter(c => c && SYM[c.id].t !== 'junk').map(c => c.id)).size >= WAY.kinds ? WAY.feast : 1]].filter(m => m[1] !== 1); };
  /* 押的血實際算多少：超過最大固定押法的部分打折 */
  const worthBet = S => { const t = bets(S)[2], b = S.B.bet; return b > t ? t + (b - t) * CFG.over : b; };
  /* 每條線實際算多少（l.pay）：同一類最大的全額，其他乘 lineCut */
  const share = ls => { const seen = {}; for (const l of ls.slice().sort((x, y) => y.odds - x.odds)) { const t = SYM[l.id].t; l.pay = l.odds * (seen[t] ? CFG.lineCut : 1); seen[t] = 1; } return ls; };
  function resolve(S, cells = S.B.cells) {
    const B = S.B, ls = share(lines(S, cells)), eff = worthBet(S), m = mults(S, ls, cells), all = CFG.addMul ? 1 + m.reduce((a, x) => a + x[1] - 1, 0) : m.reduce((a, x) => a * x[1], 1), k = eff * all, foe = B.intent.weak ? 2 : B.intent.guard ? .5 : 1, sum = { dmg: 0, block: 0, heal: 0 }, mv = active(ls), on2 = k => mv.includes(k); let hurt = 0, top = 0;
    for (const l of ls) { sum[SYM[l.id].t] += l.pay; hurt += Math.ceil(B.bet * (SYM[l.id].hurt || 0)); top = Math.max(top, l.len); }
    const on = new Set(ls.flatMap(l => l.at)), off = t => [...cells.keys()].filter(i => cells[i] && !on.has(i) && SYM[cells[i].id].t === t), loose = off('dmg'), each = (CFG.chip[B.z] + Math.floor(Math.min(B.bet, bets(S)[2]) * CFG.chipBet)) * (has(S, 'whet') ? 2 : 1), chip = loose.length * each;
    const block = Math.round(sum.block * k) + B.guard + (has(S, 'plate') ? off('block').length * CFG.chip[B.z] : 0), more = on2('duo') ? weaker(ls) * k * MOVE.duo.more : 0, raw = Math.round((sum.dmg * k + more + chip + (has(S, 'edge') ? block : 0) + (has(S, 'ember') ? sum.heal * k : 0)) * foe), dmg = Math.min(raw, Math.round(eff * CFG.cap)), net = Math.max(0, dmg - B.armor);
    const back = on2('counter') && !B.mirror ? Math.round(Math.min(block, foeAtk(S)) * MOVE.counter.back) : 0, suck = on2('drain') ? Math.round(Math.min(net, room(B)) * MOVE.drain.suck) : 0; if (on2('drain')) hurt = 0;
    return { lines: ls, moves: mv, eff, raw, full: raw > dmg, more: Math.round(more * foe), back, suck, m, sum, loose, each, chip, top, hurt, all, odds: (sum.dmg + sum.block + sum.heal) * all, dmg, net, kill: !B.gates.length && net >= B.hp, stop: B.gates.length > 0 && net >= room(B), block, heal: Math.round(sum.heal * k) + suck };
  }

  /* 把總傷害拆成一下一下，給演出用：每條線各一下，由小到大，加起來剛好等於 r.net。擦傷排最前面，護甲從前面開始扣 */
  function hits(S, r) {
    const B = S.B, k = r.eff * r.all, foe = B.intent.weak ? 2 : B.intent.guard ? .5 : 1, a = r.lines.filter(l => SYM[l.id].t === 'dmg' || SYM[l.id].t === 'heal' && has(S, 'ember')).map(l => ({ id: l.id, len: l.len, at: l.at, raw: l.pay * k * foe }));
    if (r.block && has(S, 'edge')) a.push({ id: 'shield', len: 3, at: [], raw: r.block * foe }); a.sort((x, y) => x.raw - y.raw); if (r.more) { const l = r.lines.filter(l => SYM[l.id].t === 'dmg').sort((x, y) => y.odds - x.odds); a.push({ id: l[0].id, len: 4, at: [...new Set(l.flatMap(x => x.at))], raw: weaker(r.lines) * k * MOVE.duo.more * foe }); }      // 追擊放最後，當作收尾的重擊
    if (r.chip) a.unshift({ id: '', len: 0, at: r.loose, raw: r.chip * foe });
    if (r.full) { const q = r.dmg / a.reduce((x, h) => x + h.raw, 0); for (const h of a) h.raw *= q; }      // 滿檔時每一下等比例縮小
    let sum = 0, done = 0, arm = r.dmg - r.net; return a.map((h, i) => { sum += h.raw; let v = (i === a.length - 1 ? r.dmg : Math.min(r.dmg, Math.round(sum))) - done; done += v; const c = Math.min(arm, v); arm -= c; return { id: h.id, len: h.len, at: h.at, v: v - c }; });
  }
  /* 出招，順便記下最近三回合，給結束畫面回顧 */
  function strike(S) {
    const B = S.B; if (B.phase !== 'choose') return null; const { turn, bet, raises, paid, all, name } = B, hs = hits(S, resolve(S)), at = toll(S), us = at.map(i => B.cells[i].u), used = !!B.swap, blessed = !!B.bless, guarded = B.post >= 0, o = act(S), sum = (t, k = 'v') => o.log.reduce((a, e) => a + (e.t === t ? e[k] || 0 : 0), 0), i = o.log.findIndex(e => e.t === 'attack'), st = S.stats;
    const h = { turn, name, bet, raises, paid, all, top: o.r.top, dmg: o.r.net, block: o.r.block, heal: o.r.heal, back: o.log.reduce((a, e) => a + (e.t === 'back' && !e.foe ? e.v : 0), 0) + sum('gate', 'got'), lost: sum('attack', 'd') + sum('hurt') + sum('reflect'), hp: S.hp, over: o.end === 'lose' ? o.log[i].d - (i ? o.log[i - 1].hp : S.hp0) + 1 : 0 };
    st.took += h.lost - Math.max(0, h.over - 1); st.back += Math.min(h.heal, S.maxHp) + h.back + sum('win', 'got'); S.hist = [...S.hist, h].slice(-3); delete S.hp0; o.hits = hs; if (used) B.swaps++, S.swaps++; if (blessed) S.blesses = (S.blesses || 0) + 1, B.blesses++; if (guarded) B.posts++, S.posts++; o.robAt = at; o.robbed = o.end === 'lose' ? [] : rob(S, us, turn); return o;
  }
  /* ===== 女騎士的守欄：出招前選一欄（post），穿過它的線當下就 ×guard；下回合第一次丟不會動（keep），再 ×guard 一次，那回合重丟它就失效 ===== */
  const safe = (B, c) => c === B.post || c === B.keep;
  const stay = S => [0, 1, 2, 3, 4].map(i => i === S.B.keep ? 1 : 0);
  function guardNo(S) { const B = S.B; if (!B || S.who !== 'knight') return '這個角色不會'; if (B.phase !== 'choose') return '丟出盤面後才能守'; return B.posts >= CFG.guardUse ? '這場守過了' : ''; }
  /* 守每一欄各會變成什麼：up 表示比不守好 */
  function postMap(S) { const B = S.B, p0 = B.post; if (guardNo(S)) return [0, 1, 2, 3, 4].map(() => null); B.post = -1; const v0 = worth(S, resolve(S)), m = [0, 1, 2, 3, 4].map(c => { if (c === B.jam) return null; B.post = c; const r = resolve(S), v = worth(S, r); return { c, r, v, up: v > v0 + .5 }; }); B.post = p0; return m; }
  function post(S, col) { const B = S.B; if (guardNo(S) || !(col >= 0 && col < 5) || col === B.jam) return false; B.post = B.post === col ? -1 : col; return true; }
  /* ===== 首飾：耳環換一欄、硬幣猜幾連 ===== */
  function shedNo(S) { const B = S.B; if (!B || S.gem !== 'ear') return '沒有帶'; if (B.phase !== 'choose') return '丟出盤面後才能換'; return B.sheds >= CFG.gem.ear ? '這場換過了' : ''; }
  /* 換完的盤面：那一欄一定變成別種東西，從收藏裡挑三件變出來（只有這回合，不占收藏）。照一般重丟的話，收藏少的時候會換回同樣的東西 */
  function shedCells(S, col, rng = S.rng) {
    const B = S.B, out = B.cells.slice(), old = new Set([0, 1, 2].map(r => B.cells[col * 3 + r]).filter(Boolean).map(c => c.id)), some = S.pool.filter(c => !old.has(c.id)), from = shuffle(rng, some.length ? some.slice() : S.pool.slice());
    for (let r = 0; r < 3; r++) if (!(B.seal && B.seal[col * 3 + r])) out[col * 3 + r] = mk(from[r % from.length].id); return out;
  }
  /* 換掉的那一欄休息幾回合；收藏太少時少休息幾件，不然盤面會有空格 */
  function shed(S, col) {
    const B = S.B; if (shedNo(S) || !(col >= 0 && col < 5) || col === B.jam) return null; const cells = shedCells(S, col), own = new Set(S.pool.map(c => c.u)), us = [0, 1, 2].map(r => B.cells[col * 3 + r]).filter(c => c && own.has(c.u)).map(c => c.u).slice(0, Math.max(0, S.pool.length - B.away.length - CFG.thiefMin));
    const got = rob(S, us, B.turn); B.sheds++; B.sulk = 0; if (B.keep === col) B.keep = -1; if (B.swap) B.swap.lock = true; if (B.bless) B.bless.lock = true; B.cells = cells; B.sure = false; return got;
  }
  function guessNo(S) { const B = S.B; if (!B || S.gem !== 'coin') return '沒有帶'; if (B.phase !== 'choose') return '丟完第一次才能猜'; return B.raises ? '重丟之後不能改' : ''; }
  function guess(S, n) { const B = S.B; if (guessNo(S) || !CFG.gem.coin[n]) return false; B.guess = B.guess === n ? 0 : n; return true; }
  /* ===== 女祭司的感化：點一格，上下左右都變成跟它一樣，只有這回合。幸運草、封住和石化的格子不會變 ===== */
  function blessNo(S) { const B = S.B; if (!B || S.who !== 'priest') return '這個角色不會'; if (B.phase !== 'choose') return '丟出盤面後才能感化'; if (B.bless) return B.bless.lock ? '這回合感化過了' : ''; return B.blesses >= CFG.blessUse ? '這場感化過了' : ''; }
  const canBless = (S, i) => canSwapCell(S, i) && S.B.cells[i].id !== 'wild' && SYM[S.B.cells[i].id].t !== 'junk';
  /* 會被影響的格子 */
  const around = (S, i) => { const c = Math.floor(i / 3), r = i % 3; return [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].filter(([x, y]) => x >= 0 && x < 5 && y >= 0 && y < 3).map(([x, y]) => x * 3 + y).filter(k => canSwapCell(S, k) && !['wild', S.B.cells[i].id].includes(S.B.cells[k].id)); };
  const blessed = (S, i) => { const at = around(S, i), id = S.B.cells[i].id; return S.B.cells.map((c, k) => at.includes(k) ? { ...c, id } : c); };
  function bless(S, i) { const B = S.B; if (blessNo(S) || B.bless || !(i >= 0 && i < N) || !canBless(S, i) || !around(S, i).length) return false; B.bless = { i, at: around(S, i), old: B.cells }; B.cells = blessed(S, i); return true; }
  function unbless(S) { const B = S.B; if (!B || B.phase !== 'choose' || !B.bless || B.bless.lock) return false; B.cells = B.bless.old; B.bless = null; return true; }
  /* 每一格點下去的結果，格式和 swapMap 一樣 */
  function blessMap(S) { const v0 = worth(S, resolve(S)); return S.B.cells.map((c, i) => { if (!c || !canBless(S, i) || !around(S, i).length) return null; const r = resolve(S, blessed(S, i)), v = worth(S, r); return { a: i, at: around(S, i), r, v, up: v > v0 * 1.02 + .01 }; }); }
  /* ===== 盜賊的換手 ===== */
  const canSwapCell = (S, i) => { const c = S.B.cells[i]; return !!c && c.id !== 'holy' && Math.floor(i / 3) !== S.B.jam; };
  /* 不能換的話回傳原因，可以換回傳空字串 */
  function thiefNo(S) { const B = S.B; if (!B || S.who !== 'thief') return '這個角色不會'; if (B.phase !== 'choose') return '丟出盤面後才能換'; if (B.swap) return B.swap.lock ? '這回合換過了' : ''; if (B.swaps >= CFG.thiefUse) return '這場換過了'; return ''; }
  const swapped = (cells, a, b) => { const t = cells.slice(); t[a] = cells[b]; t[b] = cells[a]; return t; };
  function swap(S, a, b) { const B = S.B; if (thiefNo(S) || B.swap || a === b || !canSwapCell(S, a) || !canSwapCell(S, b) || B.cells[a].id === B.cells[b].id) return false; B.cells = swapped(B.cells, a, b); B.swap = { a, b }; return true; }
  /* 還沒加注重丟之前可以反悔 */
  function unswap(S) { const B = S.B; if (!B || B.phase !== 'choose' || !B.swap || B.swap.lock) return false; B.cells = swapped(B.cells, B.swap.a, B.swap.b); B.swap = null; return true; }
  /* 要休息的格子：最長的那條線，一樣長就選賠率高的；沒有連線就是交換的兩格。敵人塞進來的黏液不算 */
  function toll(S, cells = S.B.cells, sw = S.B.swap) { if (!sw) return []; const l = lines(S, cells).sort((x, y) => y.len - x.len || y.odds - x.odds)[0], own = new Set(S.pool.map(c => c.u)); return (l ? l.at : [sw.a, sw.b]).filter(i => cells[i] && own.has(cells[i].u)).slice(0, Math.max(0, S.pool.length - S.B.away.length - CFG.thiefMin)); }
  const worth = (S, r) => Math.min(r.net + r.back, S.B.hp) + Math.min(r.block, foeAtk(S)) * .9 + Math.min(r.heal, S.maxHp - S.hp) * .7 + (r.kill ? 1e4 : 0) + (r.stop ? 300 : 0);
  /* 從 a 出發，跟每一格交換後的結果；不給 a 就回傳每一格「最好能換成多少」 */
  function swapMap(S, a) { const B = S.B, v0 = worth(S, resolve(S)), out = Array(N).fill(null), one = (i, j) => { if (i === j || !canSwapCell(S, i) || !canSwapCell(S, j) || B.cells[i].id === B.cells[j].id) return null; const r = resolve(S, swapped(B.cells, i, j)); return { a: i, b: j, r, v: worth(S, r), up: worth(S, r) > v0 * 1.02 + .01 }; };
    if (a >= 0) { for (let j = 0; j < N; j++) out[j] = one(a, j); return out; }
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const o = one(i, j); if (o) for (const k of [i, j]) if (!out[k] || o.v > out[k].v) out[k] = o; } return out; }
  function rob(S, us, turn) { const B = S.B, got = []; for (const u of us) { const c = S.pool.find(c => c.u === u), j = B.bag.findIndex(c => c.u === u); if (!c || j < 0) continue; got.push(c.id); B.bag.splice(j, 1); B.away.push({ c, t: turn + CFG.thiefBack }); } return got; }
  /* 輸了之後給一句建議：只講從紀錄看得出來的事 */
  function advice(S) {
    const h = S.hist[S.hist.length - 1], a = S.hist, sum = k => a.reduce((x, y) => x + y[k], 0), up = a.reduce((x, y) => x + Math.max(0, y.paid - y.bet), 0); if (!h) return '';
    if (S.items.includes('mirror')) return '背包裡的<b>鏡子</b>沒用到。它可以把最後那一擊整個彈回去。';
    if (S.items.includes('potion')) return '背包裡還有<b>魔女藥水</b>。喝藥水不花回合，血少的時候先喝再押。';
    if (!h.block && !h.heal && !h.back && h.paid - h.over >= CFG.bets[S.B.z][0]) return `最後一回合只要少付 <b>${h.over}</b> 滴血，就能撐過那一下。`;
    if (h.turn > S.B.calmFor + 1) return `這場拖到第 <b>${h.turn}</b> 回合。超過 ${S.B.calmFor} 回合敵人會越打越痛，要趁牠露出破綻時押大。`;
    if (up > sum('lost')) return `最後 ${a.length} 回合光是加注就花了 <b>${up}</b> 滴血，比被打掉的還多。`;
    return sum('block') ? '盾有擋到，但血還是不夠。血少時先押小的，等牠露出破綻再押大。' : `最後 ${a.length} 回合都沒有湊到盾。多留意牠「即將攻擊」的數字，血少時先求擋住。`;
  }
  function act(S) {
    const B = S.B; S.hp0 = S.hp;
    const r = resolve(S), it = B.intent, atk = foeAtk(S), log = [], push = (t, o = {}) => log.push({ t, ...o, hp: S.hp, ehp: B.hp }), st = S.stats, heal = v => { const h = S.hp; S.hp = Math.min(S.maxHp, S.hp + v); if (S.gem === 'drop') S.jar = Math.min(Math.max(S.jar, jarMax(S)), S.jar + h + v - S.hp); return S.hp - h; };
    const win = over => { const back = Math.floor((B.spent - B.sunk) * CFG.refund), sp = Math.min(CFG.spillMax[B.z], Math.floor(over * CFG.spill)), got = heal(back + sp); B.phase = 'won'; st.kills++; push('win', { back, spill: sp, got }); return { r, log, end: 'win' }; };
    B.phase = 'busy'; st.hit = Math.max(st.hit, r.net); st.odds = Math.max(st.odds, r.odds); st.jack += r.lines.filter(l => l.len === 5).length;
    if (!r.lines.length) { push('miss'); if (has(S, 'echo') && B.paid) { const v = heal(Math.floor(B.paid / 2)); if (v) push('back', { v }); } }
    if (r.top >= 4 && has(S, 'vamp') && B.paid) { const v = heal(Math.floor(B.paid / 2)); if (v) push('back', { v }); }
    if (r.hurt) { S.hp = Math.max(1, S.hp - r.hurt); push('hurt', { v: r.hurt }); }
    if (r.heal) { heal(r.heal); push('heal', { v: r.heal }); }
    if (r.block) push('block', { v: r.block });
    const b0 = B.broke; if (r.dmg) { const over = Math.max(0, r.net - B.hp); wound(B, r.net); push('hit', { v: r.net, armor: r.dmg - r.net }); if (!B.hp) return win(over); }
    if (it.reflect && r.net) { const v = Math.min(S.hp - 1, Math.round(r.net * it.reflect), 12); if (v > 0) { S.hp -= v; push('reflect', { v }); } }
    if (it.sip && !r.lines.length && B.paid) { const v = Math.min(B.paid, B.max - B.hp); B.hp += v; if (v) push('sip', { v }); }
    if (it.goo) { for (let i = 0; i < it.goo; i++) B.bag.push(mk('slime')); push('goo', { v: it.goo }); }
    const gate = () => { const got = heal(Math.floor((B.spent - B.sunk) * CFG.refund)); B.spent = B.sunk = 0; push('gate', { got, left: B.gates.length + 1 }); };
    if (B.broke > b0) gate();
    if (B.mirror) { wound(B, atk); push('mirror', { v: atk }); if (!B.hp) return win(0); }
    else if (atk) {
      const b = Math.min(r.block, atk), d = atk - b; S.hp = Math.max(0, S.hp - d); push('attack', { b, d }); if (!S.hp) { B.phase = 'lost'; push('lose'); return { r, log, end: 'lose' }; }
      if (it.drain && d) { const v = Math.min(d, B.max - B.hp); B.hp += v; if (v) push('sip', { v, drain: 1 }); }
      if (r.back) { const b1 = B.broke, over = Math.max(0, r.back - B.hp); wound(B, r.back); push('back', { v: r.back, foe: 1 }); if (!B.hp) return win(over); if (B.broke > b1) gate(); }      // 反擊：先擋下來，再打回去
    }
    const rg = ENEMY[B.key].rage; if (rg && B.broke > b0) push('angry', { text: [].concat(rg.t)[b0] || [].concat(rg.t)[0] });
    nextTurn(S); push('turn'); return { r, log, end: '' };
  }

  /* ===== 背包 ===== */
  const full = S => S.items.length >= CFG.slots;
  /* 現在不能用的話回傳原因，可以用回傳空字串 */
  function cantUse(S, i) {
    const id = S.items[i], B = S.B, fight = B && (B.phase === 'bet' || B.phase === 'choose'); if (!id) return '空的';
    if (id === 'potion') return S.hp >= S.maxHp ? '血是滿的' : B && (B.phase === 'busy' || B.phase === 'lost') ? '現在不能用' : '';
    if (!fight) return '戰鬥中才能用'; if (id === 'magnet' && B.phase !== 'choose') return '丟出來之後才能用';
    if (id === 'clock') return B.freeUp ? '已經用了' : B.phase === 'choose' && B.raises >= maxRaise(S) ? '這回合不能再加注' : !maxRaise(S) ? '這回合不能加注' : '';
    if (id === 'stone') return B.intent.weak ? '牠已經露出破綻了' : ''; if (id === 'mirror') return B.mirror ? '已經用了' : ''; return '';
  }
  function use(S, i) {
    if (cantUse(S, i)) return null; const id = S.items[i], B = S.B, o = { id }; S.items.splice(i, 1); S.stats.used++;
    if (id === 'potion') { const h = S.hp; S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * .35)); o.v = S.hp - h; }
    if (id === 'clock') B.freeUp = true; if (id === 'mirror') B.mirror = true; if (id === 'thorn') B.guard += o.v = ITEM.thorn.v[B.z];
    if (id === 'stone') { B.intent.weak = 1; delete B.intent.guard; }
    if (id === 'magnet') { const w = mk('wild'); let best = -1; B.cells.forEach((c, k) => { if (Math.floor(k / 3) === B.jam || c && c.id === 'wild') return; const t = B.cells.slice(); t[k] = w; const r = resolve(S, t), v = r.net + r.block * .7 + r.heal * .7; if (v > best) { best = v; o.at = k; } }); B.cells = B.cells.slice(); B.cells[o.at] = w; delete B.seal[o.at]; }
    return o;
  }
  const drop = (S, i) => S.items.splice(i, 1);

  /* ===== 戰後、商店、事件 ===== */
  const packs = (S, n = 3) => { const a = shuffle(S.rng, Object.keys(PACK)).filter(k => room2(S, k) && (k !== 'wild' || S.rng() < CFG.wildRate)).slice(0, n), own = CFG.ownPack && Object.keys(PACK).filter(k => SYM[k].t === 'dmg' && room2(S, k) && count(S, k) >= 2).sort((a, b) => count(S, b) - count(S, a)).slice(0, 2); if (own && own.length && !own.some(k => a.includes(k))) a[Math.floor(S.rng() * a.length)] = own[0]; return a; };
  const pickItem = (S, n) => { const a = shuffle(S.rng, Object.keys(ITEM)); return S.rng() < .35 && !a.slice(0, n).includes('potion') ? ['potion', ...a.slice(0, n - 1)] : a.slice(0, n); };   // 藥水多一點機會
  const pickRelic = (S, n) => { const a = shuffle(S.rng, Object.keys(RELIC).filter(r => !RELIC[r].boon && !has(S, r))), o = a.slice(0, n), w = a.find(r => RELIC[r].way); if (n > 1 && w && !o.some(r => RELIC[r].way)) o[Math.floor(S.rng() * o.length)] = w; return o; }, pickBoon = (S, n) => shuffle(S.rng, Object.keys(RELIC).filter(r => RELIC[r].boon && !has(S, r))).slice(0, n);
  /* 打贏：休息、金幣、三組收藏＋一件道具選一。精英另外選寶物；頭目補滿血、加上限、選魔王之力 */
  function reward(S) {
    const B = S.B, d = ENEMY[B.key], gold = (d.boss ? CFG.gold.b : B.trait ? CFG.gold.e : CFG.gold.n) + (d.gold || 0) + (has(S, 'piggy') ? 1 : 0) + (B.prize ? B.prize.gold : 0), h0 = S.hp; S.gold += gold;
    if (d.boss) { S.maxHp += CFG.clearMax; S.hp = S.maxHp; } else S.hp = Math.min(S.maxHp, S.hp + CFG.rest[B.z]);
    return { gold, heal: S.hp - h0, relics: B.trait || B.prize && B.prize.relic ? pickRelic(S, 3) : [], boons: d.boss ? pickBoon(S, 3) : [], ...offer(S) };
  }
  const offer = S => ({ packs: packs(S), item: pickItem(S, 1)[0] });
  const canAgain = S => S.hp > CFG.again;
  const removePrice = S => CFG.price.remove + S.removed, canRemove = S => S.pool.length > CFG.minPool;
  function removeSym(S, id) { if (!canRemove(S)) return false; const i = S.pool.findIndex(c => c.id === id); if (i < 0) return false; S.pool.splice(i, 1); return true; }
  const shop = S => ({ packs: packs(S, 2).map(id => ({ id })), items: pickItem(S, 3).map(id => ({ id })), relic: pickRelic(S, 1).map(id => ({ id }))[0], healed: false, removed: false });
  const evHp = (S, n) => Math.round(n * CFG.evCost[zone(S)]);
  /* 事件：付血或付金幣、照機率開獎，直接套用數字類的結果；要挑東西的（item、relic、remove、copy、forge）、打起來的（fight）、逛商店的（shop）回傳給畫面處理 */
  function choose(S, key, i) {
    const o = EVENT[key].opt[i], cost = evHp(S, o.hp); if (S.hp <= cost || S.gold < (o.gold || 0)) return null; S.hp -= cost; S.gold -= o.gold || 0; S.seenEv.push(key);
    let x = S.rng(), k = 0; while (k < o.out.length - 1 && x >= o.out[k][0]) x -= o.out[k++][0]; let [, g, t] = o.out[k]; const h0 = S.hp;
    if (g.add && !Object.keys(gain(S, g.add)).length) [g, t] = EVENT[key].map ? [{ gold: 2 }, '同樣的東西已經帶滿了，她改拿了 2 金幣。'] : g.add.wild ? [{ gold: 3 }, '贏了！可是幸運草已經帶滿了，它改塞了 3 金幣過來。'] : [{}, '輸了。它想塞東西過來，但盾裡已經裝滿同一種了。'];
    if (g.max) { S.maxHp += g.max; S.hp += g.max; } if (g.hp) S.hp = Math.max(1, Math.min(S.maxHp, S.hp + evHp(S, g.hp))); if (g.gold) S.gold += g.gold; if (g.add) add(S, g.add); if (g.goo) S.goo = (S.goo || 0) + g.goo; if (g.grudge) S.grudge = Math.min(100, S.grudge + g.grudge);
    const relics = g.relic ? pickRelic(S, 3) : [];
    return { get: g, t, k, cost, dhp: S.hp - h0, good: k === 0, relics, items: g.item ? pickItem(S, 3) : [], ...(g.fight && { fight: brawl(S, g.fight) }) };
  }

  /* 停輪時的懸念：已經停好的欄位 done，下一個停的是 c。回傳湊出更長連線的機率 */
  function reach(S, cells, done, c, tries = 240) {
    const used = new Set(), J = S.B.jam, show = cells.map((x, i) => done[Math.floor(i / 3)] ? x : null); show.forEach(x => x && used.add(x.u));
    const left = S.B.bag.filter(x => !used.has(x.u)), seal = S.B.seal || {}, slots = cells.filter((x, i) => !done[Math.floor(i / 3)] && Math.floor(i / 3) !== J && !seal[i]).length, had = lines(S, show), old = active(had), base = Math.max(0, ...had.map(l => l.len)), by = {}, mv = {};
    for (let t = 0; t < tries; t++) { const b = show.slice(), bag = left.slice(); let room = slots;
      for (let r = 0; r < 3; r++) { if (seal[c * 3 + r]) continue; const i = Math.floor(Math.random() * Math.max(room, bag.length)); room--; if (i < bag.length) b[c * 3 + r] = bag.splice(i, 1)[0]; }
      const ls = lines(S, b); for (const k of active(ls)) if (!old.includes(k)) mv[k] = (mv[k] || 0) + 1; const l = ls.filter(l => l.len > base && l.at.some(i => Math.floor(i / 3) === c)).sort((x, y) => y.len - x.len)[0]; if (l) { (by[l.len] ||= { n: 0, id: l.id }).n++; } }
    const top = Math.max(0, ...Object.keys(by).map(Number)), m = Object.keys(mv).sort((x, y) => mv[y] - mv[x])[0], move = m ? { id: m, p: mv[m] / tries } : null; if (!top) return move && { len: 0, id: '', p: 0, any: 0, move };
    let n = 0; for (const k in by) n += by[k].n; return { len: top, id: by[top].id, p: by[top].n / tries, any: n / tries, move };
  }

  return { blessNo, bless, unbless, blessMap, canBless, GEM, gems, wear, jar, jarMax, fund, gemRing, shedNo, shed, shedCells, guessNo, guess, WHO, guardNo, post, postMap, stay, packAdd, thiefNo, canSwapCell, swap, unswap, toll, swapMap, MOVE, need, active, weaker, mults, sure, gain, most, room2, kinds, kindMul, CFG, SYM, ITEM, RELIC, ENEMY, TRAIT, RULE, PLAN, ZONE, PACK, CORE, TWIST, EVENT, LINES, N, itemDesc, place, zone, level, power, has, newRun, save, load, starts, begin, add, count, odds, mean, rate, doors, exits, draw, span, chart, walk, adopt, mystery, brawl, flee, fleeCost, advance, forge, startFight, foeAtk, room, bets, canBet, allIn, bet, maxRaise, raiseMul, raiseCost, canRaise, raise, kept, WAY, advice, roll, lines, resolve, strike, full, cantUse, use, drop, reward, offer, canAgain, removePrice, canRemove, removeSym, shop, pickItem, pickRelic, evHp, choose, reach };
})();
if (typeof module !== 'undefined') module.exports = G;
