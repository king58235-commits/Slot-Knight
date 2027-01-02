// 雙線招式版模擬：node tools/mix-sim.cjs [局數] [策略,策略] [起始編號]。不給策略就全跑
// 每種策略都照自己的打法挑起手和收藏，不合的收藏就不拿；戰鬥中的玩法全部相同。目標是各策略的通關率差距在 15 個百分點內
// 試參數：CFG='slope=1.2'  MV='counter.back=3;duo.more=0.6;shield.r=[1,1,1]'  HP='boss=600'　BET=small 每次押最小（檢查能不能慢慢磨贏）、BET=all 從頭全押到尾、BET=rand NORAISE=1 TH=never 隨便押不加注不用技能（第一章頭目目標約七成，通關一成以下）、BET=allin 像真人那樣全押（分段血沒藥水就不全押，會死的那下先喝）　FULL=all 不甘心滿了就全押、FULL=end 血不到六成又遇到破綻才全押　V=1 看每站
const G = require('../src/deep/engine.js'), kv = (s, f) => (s || '').split(';').filter(Boolean).forEach(x => { const i = x.indexOf('='); f(x.slice(0, i), JSON.parse(x.slice(i + 1))); });
if (process.env.FOE) G.WHO[process.env.WHO || 'thief'].foe = +process.env.FOE; kv(process.env.CFG, (k, v) => G.CFG[k] = v); kv(process.env.HP, (k, v) => G.ENEMY[k].hp = v); kv(process.env.MV, (k, v) => { const [a, b] = k.split('.'); (G.MOVE[a] || G.SYM[a])[b] = v; });
// 大地圖（預設；MAP=0 換回以前的二選一）：ROUTE＝smart 血多才打精英、缺血找營火（預設）、elite 精英越多越好、avoid 能躲就躲、rand 隨便走；CAMP＝smart 血低於 75% 就睡不然強化（預設）、sleep、forge；地圖參數 MP='eliteHp=1.3;eliteAtk=1.2;forge=0.3'
kv(process.env.MP, (k, v) => G.CFG.map[k] = v); const ROUTE = process.env.ROUTE || 'smart', CAMP = process.env.CAMP || 'smart';
/* 往前看完整章再選路：每種站值幾分，挑總分最高的那條 */
function walk(S, ds) {
  if (ROUTE === 'rand') return ds[Math.floor(S.rng() * ds.length)]; const m = S.map, hp = S.hp / S.maxHp, y0 = m.path.length, pt = (t, y) => t === 'e' ? ROUTE === 'elite' ? 20 : ROUTE === 'avoid' ? -20 : y > y0 || hp > .6 ? 3 : -4 : t === 'shop' ? S.gold + (y - y0) * 1.5 >= 4 ? 2.5 : 0 : t === 'rest' ? hp < .6 ? 3 : 1.5 : t === 'ev' ? 1.2 : 1;
  const go = (y, c) => pt(m.rows[y][c], y) + Math.max(0, ...((m.to[y] || {})[c] || []).map(t => go(y + 1, t)).concat(m.to[y] ? [] : 0)); return ds.slice().sort((a, b) => go(y0, b.c) - go(y0, a.c))[0];
}
// 首飾：預設每局隨機帶一件，GEM=ear／ring／coin／drop 固定帶那一件，GEM=none 什麼都不帶（也沒有附加），GEM=off 以前的附加規則。USE=bad 亂用：耳環隨便換一欄、戒指照平常押、硬幣亂猜；參數 GP='step=0.3;ear=2'
kv(process.env.GP, (k, v) => G.CFG.gem[k] = v); const GEM = { off: '' }[process.env.GEM] ?? (process.env.GEM || 'any'), GOOD = process.env.USE !== 'bad', ri = n => Math.floor(Math.random() * n);
const WEAPON = ['sword', 'dagger', 'bomb', 'skull', 'diamond'], n = +process.argv[2] || 300, only = process.argv[3], off = +process.argv[4] || 0;
const C = (S, k) => G.count(S, k), arms = S => WEAPON.reduce((a, k) => a + C(S, k), 0), main = S => WEAPON.slice().sort((a, b) => C(S, b) - C(S, a))[0], kinds = S => WEAPON.filter(k => C(S, k)).length;
/* start：起手偏好（主力）。want：這件收藏有多想要，0 以下不拿。trim：想丟的順序 */
const second = S => WEAPON.slice().sort((a, b) => C(S, b) - C(S, a))[1];
const STRAT = {
  mono:  { t: '只堆一種武器', start: ['sword', 'dagger', 'bomb', 'diamond', 'skull'], want: (S, k) => k === 'wild' ? 9 : k === main(S) ? 5 : 0, trim: ['heart', 'shield'] },
  usual: { t: '一般拿法（什麼都拿一點）', start: null, want: (S, k) => k === 'wild' ? 9 : k === main(S) && C(S, k) < 10 ? 5 : WEAPON.includes(k) ? 3 : 1, trim: ['heart', 'shield'] },
  duo:   { t: '兩種武器', start: ['mix', 'gem', 'dagger', 'bomb', 'diamond', 'skull'], want: (S, k) => k === 'wild' ? 9 : k === main(S) || k === second(S) ? 5 + (C(S, k) < C(S, main(S))) : 0, trim: ['heart', 'shield'] },
  guard: { t: '武器配盾', start: ['guard', 'sword', 'dagger', 'bomb'], want: (S, k) => k === 'wild' ? 9 : k === 'shield' ? (C(S, 'shield') < C(S, main(S)) * .8 ? 6 : 0) : k === main(S) ? 5 : 0, trim: ['heart'] },
  blood: { t: '骷髏配紅心', start: ['blood', 'skull'], want: (S, k) => k === 'wild' ? 9 : k === 'heart' ? (C(S, 'heart') < C(S, 'skull') * .8 ? 6 : 0) : k === 'skull' ? 5 : 0, trim: ['shield', 'sword'] },
};
/* 留欄的兩種直覺：最接近連線的那幾欄；或把已經中的線全留住，去賭第二種 */
const near = S => { const B = S.B, c = B.cells.map(x => x && x.id); let b = { v: 0, h: null }; for (const w of WIN) { if (w.some(i => Math.floor(i / 3) === B.jam)) continue; for (const k in G.SYM) { if (k === 'wild' || k === 'slime') continue; const m = w.filter(i => c[i] === k || c[i] === 'wild'), v = m.length + (WEAPON.includes(k) ? .5 : 0); if (m.length && v > b.v) b = { v, h: cols(m) }; } } return b.h; };
const WIN = G.LINES.flatMap(L => Array.from({ length: L.length - 2 }, (_, i) => L.slice(i, i + 3))), cols = a => { const h = [0, 0, 0, 0, 0]; a.forEach(i => h[Math.floor(i / 3)] = 1); return h; };
/* 這盤值多少血：傷害換算、少挨的打、回的血 */
const val = (S, r) => { const B = S.B, a = G.foeAtk(S), safe = B.mirror ? 0 : Math.max(0, a - r.block), u = G.bets(S)[1] / 5; return (Math.min(r.net, G.room(B)) + (r.kill ? 0 : r.back)) * .55 * 60 / Math.max(60, B.max) * (S.maxHp / 60) * 1.6 + (r.kill ? 14 * u + a : Math.min(r.block, a)) + Math.min(r.heal, S.maxHp - S.hp) - r.hurt - (!r.kill && S.hp + r.heal <= safe ? 40 * u : 0); };
const drink = (S, at) => { const i = S.items.indexOf('potion'); if (i >= 0 && S.hp < S.maxHp * at) G.use(S, i); };
/* WHO=knight 換女騎士。盜賊：TH=never 不換、always 每次換、big 能打倒或打破一段就換、smart 快死或精英頭目才這樣換（預設）、human 同 smart 但只找得到普通的換法 */
const TH = process.env.TH || 'smart'; let hr = 7; const rnd = () => (hr = hr * 16807 % 2147483647) / 2147483647;
/* 女騎士守欄：never 不守、always 有線就守、smart 能多打倒或多打破一段就守，不然留給精英、頭目、半血以下；human 有線時常常順手守，隨便挑一欄 */
function guard(S, st) {
  if (TH === 'never' || G.guardNo(S)) return; const B = S.B, r = G.resolve(S); if (r.kill) return; const hard = G.ENEMY[B.key].boss || B.trait || S.hp < S.maxHp * .5; if (TH === 'smart' && G.CFG.guardUse < 3) { const m = G.postMap(S).filter(x => x && x.up).sort((x, y) => y.v - x.v)[0]; if (m && (m.r.kill || m.r.stop && !r.stop || hard) && G.post(S, m.c)) st.posts = (st.posts || 0) + 1; return; }
  const sc = [0, 1, 2, 3, 4].map(c => c === B.jam ? -1 : [0, 1, 2].reduce((a, j) => { const i = c * 3 + j, x = B.cells[i]; return a + (!x ? 0 : x.id === 'wild' ? 2 : r.lines.some(l => l.at.includes(i) && G.SYM[l.id].t === 'dmg') ? 1.5 : WEAPON.includes(x.id) ? C(S, x.id) / 10 : 0); }, 0)); let b = sc.indexOf(Math.max(...sc));
  if (TH === 'human') { const a = [0, 1, 2, 3, 4].filter(c => c !== B.jam && [0, 1, 2].some(j => r.lines.some(l => l.at.includes(c * 3 + j)))); if (!a.length || rnd() < .4) return; b = a[Math.floor(rnd() * a.length)]; }
  if (sc[b] >= (TH === 'human' ? 0 : 1.5) && G.post(S, b)) st.posts = (st.posts || 0) + 1;
}
function thief(S, st) {
  if (TH === 'never' || G.thiefNo(S)) return; const B = S.B, r0 = G.resolve(S), all = []; for (let i = 0; i < 15; i++) G.swapMap(S, i).forEach(o => o && o.up && o.a < o.b && all.push(o)); if (!all.length) return; all.sort((x, y) => y.v - x.v);
  const o = TH === 'human' ? all[Math.floor(rnd() * Math.min(12, all.length))] : all[0], dead = Math.max(0, G.foeAtk(S) - r0.block) >= S.hp && !r0.kill, big = o.r.kill && !r0.kill || o.r.stop && !r0.stop, hard = G.ENEMY[B.key].boss || B.trait || S.hp < S.maxHp * .5;
  if (TH === 'always' || big && (TH === 'big' || hard) || dead) { G.swap(S, o.a, o.b); st.thief = (st.thief || 0) + 1; st.lost = (st.lost || 0) + G.toll(S).length; }
}
let seen = 0, hole = 0, zs = [0, 1, 2].map(() => [0, 0, 0, 0]);
/* 女祭司感化：TH 的意思和盜賊一樣 */
function pray(S, st) {
  if (TH === 'never' || G.blessNo(S)) return; const B = S.B, r0 = G.resolve(S), all = G.blessMap(S).filter(o => o && o.up).sort((x, y) => y.v - x.v); if (!all.length) return;
  const o = TH === 'human' ? all[Math.floor(rnd() * Math.max(2, Math.ceil(all.length / 3))) % all.length] : all[0], dead = Math.max(0, G.foeAtk(S) - r0.block) >= S.hp && !r0.kill, big = o.r.kill && !r0.kill || o.r.stop && !r0.stop, hard = G.ENEMY[B.key].boss || B.trait || S.hp < S.maxHp * .5;
  if (TH === 'always' || big && (TH === 'big' || hard) || dead) { G.bless(S, o.a); st.thief = (st.thief || 0) + 1; }
}
/* 戒指：上回合押多少，這回合就不押得更少（會被打死的時候除外）。小墜子：存得夠就押大一點 */
function gemBet(S, b, [a, m, c]) {
  const B = S.B, j = G.jar(S); if (!GOOD) return b; if (S.gem === 'ring' && B.turn > 1 && b < B.last && G.canBet(S, B.last) && S.hp - B.last > G.foeAtk(S) * .6) return B.last;
  if (S.gem === 'drop' && !B.intent.guard) { if (j >= c * .8 && G.canBet(S, c)) return Math.max(b, c); if (j >= m && G.canBet(S, m)) return Math.max(b, m); } return b;
}
const ahead = (S, h, X, k = 14) => { let e = 0; for (let j = 0; j < k; j++) e += val(X, G.resolve(X, G.roll(X, S.B.cells, h, Math.random))); return e / k; };      // 重丟想像幾次的平均
function gemPlay(S, st) {
  const B = S.B; if (!G.shedNo(S)) {
    const ok = [0, 1, 2, 3, 4].filter(c => c !== B.jam); if (!GOOD) { G.shed(S, ok[ri(ok.length)]); st.gem++; return; } const r = G.resolve(S); if (r.kill) return; let best = null;
    for (const c of ok) { let e = 0; for (let j = 0; j < 14; j++) e += val(S, G.resolve(S, G.shedCells(S, c, Math.random))) / 14; if (!best || e > best.e) best = { c, e }; }
    const hard = G.ENEMY[B.key].boss || B.trait || S.hp < S.maxHp * .5; if (best.e > val(S, r) + (hard ? .3 : 2)) { G.shed(S, best.c); st.gem++; }
  }
  if (!G.guessNo(S)) {
    if (!GOOD) return void G.guess(S, 3 + ri(2)); let top = [-1e9, 0];
    for (const g of [0, 3, 4]) { const X = { ...S, B: { ...B, guess: g } }, r = G.resolve(X); let v = val(X, r); if (G.canRaise(X)) { const cost = G.raiseCost(S), Y = { ...X, hp: S.hp - cost, B: { ...X.B, raises: B.raises + 1, paid: B.paid + cost, spent: B.spent + cost } }; for (const h of [near(S), r.lines.length ? cols(r.lines.flatMap(l => l.at)) : null]) if (h && !h.every((x, i) => x || i === B.jam)) v = Math.max(v, ahead(S, h, Y) - cost); } if (v > top[0]) top = [v, g]; }
    if (top[1]) { G.guess(S, top[1]); st.gem++; }
  }
}
function turn(S, st) {
  const B = S.B, use = id => { const i = S.items.indexOf(id); return i >= 0 && !G.cantUse(S, i) && G.use(S, i); }; drink(S, .35);
  if (G.foeAtk(S) >= S.hp * .3 || B.turn > 3) use('mirror') || use('thorn'); if (B.hp > B.max * .4 && !B.intent.weak && B.max > 90) use('stone');
  const [a, m, c] = G.bets(S), it = B.intent, full = S.grudge >= 100, b0 = process.env.BET === 'small' ? a : process.env.BET === 'rand' ? [a, m, c][Math.floor(Math.random() * 3)] : process.env.BET === 'all' || process.env.BET === 'allin' && (!B.gates.length || S.items.includes('potion')) ? G.allIn(S) : (full && process.env.FULL === 'all' || process.env.FULL === 'end' && it.weak && !B.gates.length && S.hp < S.maxHp * .6) ? G.allIn(S) : it.weak || full ? c : it.guard ? a : S.hp > S.maxHp * .4 ? m : a; let b = b0; for (const x of [b0, c, m, a, 1]) if (x <= b0 && G.canBet(S, x)) { b = x; break; } b = gemBet(S, b, [a, m, c]); G.bet(S, b); st.sure += B.sure; gemPlay(S, st); use('clock');
  for (let k = 0; k < (process.env.NORAISE ? 0 : 2) && G.canRaise(S); k++) {      // 加注：兩種留法各想像 12 次，划算才加
    const r = G.resolve(S), now = val(S, r), cost = G.raiseCost(S); let best = null;
    for (const h of [near(S), r.lines.length ? cols(r.lines.flatMap(l => l.at)) : null]) { if (!h || h.every((x, i) => x || i === B.jam)) continue; let e = 0; for (let j = 0; j < 12; j++) { const X = { ...S, hp: S.hp - cost, B: { ...B, raises: B.raises + 1, kept: G.kept(S, h), paid: B.paid + cost, spent: B.spent + cost } }; e += val(X, G.resolve(X, G.roll(S, B.cells, h, Math.random))); } e = e / 12 - cost; if (!best || e > best.e) best = { e, h }; }
    if (!best || best.e <= now) break; G.raise(S, best.h); st.up++;
  }
  if (!G.resolve(S).lines.length) use('magnet'); const r = G.resolve(S); st.turns++; st.miss += !r.lines.length; for (const k of r.moves) st.use[k] = (st.use[k] || 0) + 1; { const z = zs[S.B.z], h = S.B.cells.filter((c, i) => !c && Math.floor(i / 3) !== S.B.jam).length; z[0]++; z[1] += h > 0; z[2] += h; z[3] += !G.thiefNo(S); } thief(S, st); guard(S, st); pray(S, st); if (process.env.BET === 'allin') { const q = G.resolve(S); if (!q.kill && !q.stop && S.hp + q.heal <= G.foeAtk(S) - q.block) use('potion'); } return G.strike(S);
}
function run(seed, p, st) {
  const S = G.newRun(seed, process.env.WHO || 'thief', process.env.MAP !== '0', !!GEM); { const o = G.starts(S), at = x => { const i = (p.start || []).indexOf(x.core); return i < 0 ? 99 : i; }, c = p.start ? o.slice().sort((a, b) => at(a) - at(b))[0] : o[Math.floor(S.rng() * 3)]; if (GEM) G.wear(S, GEM === 'none' ? 'ring' : GEM === 'any' ? G.gems(S)[0] : GEM); G.begin(S, c); if (GEM === 'none') S.gem = 'x'; }
  const best = a => a.map(k => [p.want(S, k), k]).filter(x => x[0] > 0 && G.room2(S, x[1])).sort((x, y) => y[0] - x[0])[0], trim = () => { const k = p.trim.find(k => C(S, k) > (k === 'heart' ? 1 : 0)); if (k) G.removeSym(S, k); }, item = id => { if (!G.full(S)) S.items.push(id); };
  for (;;) {
    const ds = G.doors(S); let d = ds[Math.floor(S.rng() * ds.length)]; if (ds[0].type === 'shop') d = S.gold >= 4 && S.hp > S.maxHp * .45 ? ds[0] : ds[1]; if (ds.some(x => x.elite) && S.hp < S.maxHp * .6) d = ds.find(x => !x.elite); if (S.map) { d = walk(S, ds); d = G.walk(S, d); st.ev += d.type === 'event'; if (d.ambush) { st.amb++; if (S.hp < S.maxHp * .4 && G.flee(S, d)) { G.advance(S); continue; } } const k = d.elite ? 'e' : d.key && d.type === 'fight' ? d.boss ? 'b' : 'n' : d.type; st.seen[k] = (st.seen[k] || 0) + 1; } drink(S, .45);
    let shopNow = d.type === 'shop'; if (d.type === 'event') { const i = process.env.EVOPT ? +process.env.EVOPT : Math.floor(S.rng() * 3), o = G.choose(S, d.key, i) || G.choose(S, d.key, 2) || G.choose(S, d.key, 0); st.opt[d.key + i] = (st.opt[d.key + i] || 0) + 1; if (o.relics.length) S.relics.push(o.relics[0]); if (o.items.length) item(o.items[0]); if (o.get.remove) trim(); if (o.get.forge) G.forge(S, main(S)); if (o.get.copy) G.add(S, { [(best(Object.keys(G.PACK).filter(k => C(S, k))) || [0, main(S)])[1]]: 1 }); if (o.get.shop) shopNow = true; if (o.fight) { st.evf++; d = o.fight; } }
    if (d.type === 'chest') { const r = G.pickRelic(S, 1)[0]; if (r) S.relics.push(r); }
    if (d.type === 'fight') {
      G.startFight(S, d.key, d.trait, d.prize); let o, t = 0; do { o = turn(S, st); t++; } while (!o.end && t < 80);
      const f = st.f[S.step] ||= [0, 0, 0, 0]; f[0]++; f[1] += t; f[2] += o.end === 'win'; if (o.end !== 'win') { st.die[S.B.key] = (st.die[S.B.key] || 0) + 1; return 0; } f[3] += S.hp / S.maxHp;
      if (S.step === G.PLAN.length - 1) { st.end.push([S.pool.length, kinds(S)]); return 1; }
      const w = G.reward(S); if (w.relics.length) S.relics.push(w.relics[0]); if (w.boons.length) S.relics.push(w.boons[0]); const k = best(w.packs); if (!G.full(S) && (!k || S.rng() < .35)) item(w.item); else if (k) G.add(S, G.packAdd(S, k[1]));
    }
    else if (shopNow) { const s = G.shop(S), P = G.CFG.price; if (S.gold >= P.relic && s.relic) { S.gold -= P.relic; S.relics.push(s.relic.id); } const k = best(s.packs.map(x => x.id)); if (k && S.gold >= P.pack) { S.gold -= P.pack; G.add(S, G.packAdd(S, k[1])); } for (const x of s.items) if (S.gold >= P.item && !G.full(S)) { S.gold -= P.item; item(x.id); } }
    else if (S.map && d.type === 'rest') { if (CAMP === 'sleep' || CAMP === 'smart' && S.hp < S.maxHp * .75) S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * G.CFG.campHeal)); else G.forge(S, main(S)); }
    else if (d.type === 'rest') if (S.hp < S.maxHp * .75) S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * G.CFG.campHeal)); else trim();
    G.advance(S);
  }
}
let all = 0, cnt = 0; const pc = x => (x * 100).toFixed(0) + '%';
for (const key of only ? only.split(',') : Object.keys(STRAT)) {
  const st = { turns: 0, miss: 0, up: 0, sure: 0, f: [], die: {}, use: {}, end: [], seen: {}, gem: 0, ev: 0, amb: 0, evf: 0, opt: {} }; let w = 0; for (let i = 0; i < n; i++) w += run((i + off) * 7919 + 5, STRAT[key], st);
  const f = i => st.f[i] || [0, 0, 0, 0], fights = st.f.reduce((a, x) => a + (x ? x[0] : 0), 0), avg = k => (st.end.reduce((a, x) => a + x[k], 0) / (st.end.length || 1)).toFixed(0);
  console.log(`[${TH}] 換手 ${((st.thief || 0) / n).toFixed(1)} 次 守欄 ${((st.posts || 0) / n).toFixed(1)} 次 失去 ${((st.lost || 0) / n).toFixed(1)} 件　${key.padEnd(6)} 通關 ${pc(w / n).padStart(4)}  頭目 ${[7, 15, 23].map(i => pc(f(i)[2] / n)).join('/')}  沒中 ${pc(st.miss / st.turns)}  每場 ${(st.turns / fights).toFixed(1)} 回  每回合加注 ${(st.up / st.turns).toFixed(2)}  必中 ${pc(st.sure / st.turns)}  招式 ${Object.keys(G.MOVE).map(k => `${G.MOVE[k].name} ${pc((st.use[k] || 0) / st.turns)}`).join(' ')}  通關時 ${avg(0)} 件  ${STRAT[key].t}${GEM ? `　首飾每局用 ${(st.gem / n).toFixed(1)} 次` : ''}${process.env.MAP !== '0' ? `　每局走過 ${Object.entries({ n: '戰鬥', e: '精英', event: '事件', shop: '商店', rest: '營火' }).map(([k, t]) => t + ((st.seen[k] || 0) / n).toFixed(1)).join(' ')} 埋伏${(st.amb / n).toFixed(1)} 事件打起來${(st.evf / n).toFixed(1)}` : ''}`); all += w; cnt += n;
  if (process.env.V) console.log('   ' + st.f.map((x, i) => x && `${i}:${pc(x[2] / x[0])} ${(x[1] / x[0]).toFixed(1)}回 剩${pc(x[3] / (x[2] || 1))}`).filter(Boolean).join(' | '));
}
console.log('　　有空格的回合 ' + zs.map(z => pc(z[1] / (z[0] || 1))).join('/') + '　平均空格 ' + zs.map(z => (z[2] / (z[0] || 1)).toFixed(1)).join('/') + '　能換的回合 ' + zs.map(z => pc(z[3] / (z[0] || 1))).join('/'));
console.log(`平均通關 ${pc(all / cnt)}（${cnt} 局）`);
