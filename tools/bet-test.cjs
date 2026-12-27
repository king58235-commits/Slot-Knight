// 下注三章版規則測試：node tools/bet-test.cjs
const G = require('../src/bet/engine.js'), A = require('assert'); let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const S0 = (o = {}) => { const S = G.newRun(1); Object.assign(S, o); G.startFight(S, o.key || 'slime', o.trait); return S; };
/* rows：三列、每列五個字；. = 空格 */
const K = { s: 'sword', d: 'dagger', b: 'bomb', k: 'skull', i: 'diamond', h: 'shield', e: 'heart', w: 'wild', x: 'slime' };
const put = (S, rows, o = {}) => { let u = 1e6; S.B.cells = Array.from({ length: 15 }, (_, i) => { const c = rows[i % 3][Math.floor(i / 3)]; return c === '.' ? null : { u: u++, id: K[c] }; }); Object.assign(S.B, { phase: 'choose', bet: 10, intent: { atk: 1 } }, o); return S; };
const E = '.....', L = (rows, S = S0(), o) => G.lines(put(S, rows, o), S.B.cells).map(l => l.id[0] + l.len).sort().join(), D = (S, rows, o) => G.resolve(put(S, rows, o));
t('橫線、斜線、空格切斷、百搭、黏液不算', () => {
  A.equal(L(['sss..', E, E]), 's3'); A.equal(L(['ss.ss', E, E]), ''); A.equal(L(['s....', '.s...', '..s..']), 's3'); A.equal(L(['..s..', '.s...', 's....']), 's3');
  A.equal(L(['swsws', E, E]), 's5'); A.equal(L(['www..', E, E]), ''); A.equal(L(['sswhh', E, E]).length, 2); A.equal(L(['s....', 's....', 's....']), ''); A.equal(L(['xxx..', E, E]), '');
});
t('賠率：帶越多越低；武器每站 +8%，盾和紅心只長三成', () => {
  const S = S0(); S.pool = []; G.add(S, { sword: 4, heart: 4 }); A.equal(G.odds(S, 'sword', 3), 1.5); A.equal(G.odds(S, 'sword', 5), 25); let p = 1e9; for (let k = 1; k < 30; k++) { const o = G.odds(S, 'sword', 5, k); A(o <= p && o >= .5); p = o; }
  const h = G.odds(S, 'heart', 5); S.step = 10; A.equal(G.odds(S, 'sword', 5), 45); A.equal(G.odds(S, 'heart', 5), Math.round(h / .75 / 25 * 18.75 * 1.24 * 2) / 2);
});
t('傷害＝押 × 賠率 × 加注 × 殘血 × 破綻，再扣護甲', () => {
  const S = S0(); S.pool = []; G.add(S, { sword: 4 }); const R = ['ssss.', E, E]; A.equal(D(S, R).dmg, 60); A.equal(D(S, R, { raises: 2 }).dmg, 120); A.equal(D(S, R, { raises: 0, intent: { atk: 1, weak: 1 } }).dmg, 120); A.equal(D(S, R, { intent: { atk: 1, guard: 1 } }).dmg, 30);
  S.hp = 21; A.equal(D(S, R).dmg, 90); S.hp = 22; A.equal(D(S, R).dmg, 60); A.equal(D(S, R, { armor: 14 }).net, 46);
});
t('骷髏反噬：每條線扣押的血的一半，押越大越痛，不會致死', () => { let S = S0(); const R = ['kkk..', E, 'kkkk.']; A.equal(D(S, R).hurt, 10); A.equal(D(S, R, { bet: 5 }).hurt, 6); A.equal(D(S, ['sss..', E, E]).hurt, 0); S = put(S0({ hp: 4 }), R, { bet: 20, intent: { atk: 0 } }); S.B.max = S.B.hp = 1e5; G.strike(S); A.equal(S.hp, 1); });
t('擦傷：沒連線的武器固定點數，不看押多少，各章 1／2／3 點', () => { const S = S0(), R = ['s.d.b', '.h.e.', 'k...w']; A.equal(D(S, R).dmg, 4); A.equal(D(S, R, { bet: 2 }).dmg, 4); A.equal(D(S, R, { z: 2 }).dmg, 12); A.equal(D(S, R).block, 0); });
t('下注與加注：扣血、上限、不能押到死、最後一滴免費', () => {
  let S = S0({ hp: 10 }); A.equal(G.bet(S, 10), false); A.equal(G.bet(S, 9), true); A.equal(S.hp, 1); A.equal(S.B.all, true); A.equal(G.canRaise(S), false);
  S = S0(); G.bet(S, 5); for (let i = 0; i < 3; i++) A.equal(G.raise(S, [1, 1, 0, 0, 0]), true); A.equal(G.raise(S, [1, 1, 0, 0, 0]), false); A.equal(S.hp, 50); A.equal(S.B.spent, 20);
  S = S0(); G.bet(S, 5); A.equal(G.raise(S, [1, 1, 1, 1, 1]), false); A.equal(S.hp, 65); S = S0({ hp: 1 }); A.equal(G.bet(S, 0), true); A.equal(S.hp, 1); A.equal(S.B.bet, 2); A.equal(G.canRaise(S), false);
});
t('敵人特性：貪喝、黏液、聖歌、咬住、吸血、彈回、石化、搶快、越拖越兇', () => {
  let S = put(S0(), ['s....', E, E], { paid: 10, hp: 20, intent: { atk: 0, sip: 1 } }); G.strike(S); A.equal(S.B.hp, 29);
  S = put(S0(), [E, E, E], { intent: { atk: 0, goo: 2 } }); const b = S.B.bag.length; G.strike(S); A.equal(S.B.bag.length, b + 2); A.equal(S.pool.length, b);
  S = put(S0(), [E, E, E], { paid: 5, bet: 5, raises: 1, intent: { atk: 3, cap: 1, grab: 2 } }); A.equal(G.canRaise(S), false); A.equal(G.foeAtk(S), 5);
  S = put(S0(), [E, E, E], { hp: 20, intent: { atk: 6, drain: 1 } }); G.strike(S); A.equal(S.B.hp, 26); A.equal(S.hp, 64);
  S = put(S0({ key: 'knight' }), ['ssss.', E, E], { intent: { atk: 0, reflect: .15 } }); S.B.hp = 999; G.strike(S); A(S.hp < 70 && S.hp >= 58);
  S = S0({ trait: 'quick' }); A.equal(G.maxRaise(S), 2); S = S0(); S.B.jam = 0; G.bet(S, 2); A(S.B.cells.slice(0, 3).every(c => !c)); A.equal(G.raise(S, [0, 1, 1, 1, 1]), false);
  S = S0(); for (let i = 0; i < 4; i++) { S.hp = 70; put(S, [E, E, E]); S.B.max = S.B.hp = 999; G.strike(S); } A.equal(S.B.turn, 5); A(S.B.intent.over);
});
t('血分段：一次最多打掉一段、打破拿回四成、頭目每破一段更兇、最後一段才會死', () => {
  const R = ['sssss', E, E]; let S = S0({ key: 'boss' }), B = S.B, seen = []; A.deepEqual(B.gates, [348, 172]); A.equal(B.calmFor, G.CFG.tired + 2);
  for (const [hp, left] of [[348, 2], [172, 1], [0, 0]]) { S.hp = 40; S.maxHp = 100; put(S, R, { bet: 10, paid: 10, spent: 20, armor: 0, intent: { atk: 0 } }); S.power = 99; const r = G.resolve(S); A.equal(r.kill, !left); A.equal(r.stop, !!left); const o = G.strike(S); S.power = 0; A.equal(B.hp, hp); const g = o.log.find(e => e.t === 'gate'); if (left) { A.equal(g.left, left); A.equal(g.got, 8); A.equal(S.hp, 48); A.equal(o.end, ''); seen.push(o.log.find(e => e.t === 'angry').text); A.equal(B.broke, 3 - left); } else { A.equal(g, undefined); A.equal(o.end, 'win'); } }
  A.deepEqual(seen, G.ENEMY.boss.rage.t); S = S0({ key: 'boss' }); S.B.turn = 0; S.B.broke = 2; S.B.gates = [172]; put(S, [E, E, E], { intent: { atk: 0 } }); G.strike(S); A.equal(S.B.intent.atk, G.ENEMY.boss.moves[0].atk + 16);
  A.equal(S0({ trait: 'mad' }).B.gates.length, 0); A.equal(S0({ trait: 'mad', step: 12 }).B.gates.length, 1); A.equal(S0({ step: 8 }).B.gates.length, 0); A.equal(S0({ step: 16 }).B.gates.length, 1);
  S = S0({ step: 16 }); put(S, [E, E, E], { hp: S.B.gates[0] + 5, mirror: true, intent: { atk: 50 } }); const g = S.B.gates[0]; G.strike(S); A.equal(S.B.hp, g); A.equal(S.B.gates.length, 0);
});
t('拆成一下一下：每條線各一下、由小到大、加起來等於總傷害、護甲從前面扣', () => {
  let S = S0(); S.pool = []; G.add(S, { sword: 4, dagger: 4 }); const R = ['sss.b', 'dddd.', E], h = (o, rel = [], rows = R) => { S.relics = rel; put(S, rows, { armor: 0, ...o }); S.B.hp = S.B.max = 1e6; S.hp = 60; const q = G.strike(S), r = { ...q.r, hits: q.hits }; A.equal(r.hits.reduce((a, x) => a + x.v, 0), r.net); A(r.hits.every(x => x.v >= 0)); return r.hits; };
  A.deepEqual(h().map(x => x.v), [1, 15, 60]); A.deepEqual(h({ armor: 10 }).map(x => x.v), [0, 6, 60]); A.deepEqual(h({ intent: { atk: 0, weak: 1 } }).map(x => x.v), [2, 30, 120]); A.deepEqual(h({}, [], [E, E, E]), []);
  A.equal(h({}, ['edge'], ['hhh..', 'sss..', E]).length, 2); A.equal(h({}, ['ember'], ['eee..', 'sss..', E]).length, 2); A.equal(h({}, [], ['eee..', 'sss..', E]).length, 1);
  for (let k = 0; k < 2000; k++) { const S = G.newRun(k), rl = Object.keys(G.RELIC); S.relics = [rl[k % rl.length], rl[k * 7 % rl.length]]; G.add(S, { sword: k % 9, dagger: 4, wild: 2 }); S.step = 16; G.startFight(S, 'slime', k % 2 ? 'hard' : ''); G.bet(S, 10); if (k % 3) G.raise(S, [1, 0, 0, 0, 0]); const o = G.strike(S), r = { ...o.r, hits: o.hits }; A.equal(r.hits.reduce((a, x) => a + x.v, 0), r.net); const v = r.hits.filter(x => x.id && x.v).map(x => x.v); A(r.hits.every(x => x.v >= 0)); if (!(k % 2)) A(v.every((x, i) => !i || x >= v[i - 1] - 1)); }
});
t('勇者的規則：斜的不算、三連不算、紅心無效、加注兩倍', () => {
  const r = rule => ({ intent: { atk: 1, rule } }), G1 = ['s....', '.s...', '..s..']; A.equal(L(G1, S0(), r('nodiag')), ''); A.equal(L(['sss..', E, 'dddd.'], S0(), r('no3')), 'd4'); A.equal(L(['eee..', E, E], S0(), r('noheal')), ''); A.equal(G.raiseCost(put(S0(), G1, r('tax'))), 20);
});
t('寶物與魔王之力', () => {
  const S = S0(), R = ['ssss.', E, E], base = D(S, R).dmg, w = (rel, rows = R, o) => { S.relics = [rel]; const r = D(S, rows, { raises: 0, turn: 2, all: false, paid: 10, ...o }); S.relics = []; return r; };
  A.equal(w('first', R, { turn: 1 }).dmg, base * 1.5); A.equal(w('greed', R, { all: true }).dmg, base * 1.5); A.equal(w('blood', R, { raises: 2 }).dmg, base * 2.5); A.equal(w('whet', ['s....', E, E]).dmg, 2); A.equal(w('pair', ['s....', 's....', 's....']).lines.length, 1); A.equal(w('plate', ['h....', E, E]).block, 1); { const r = w('edge', ['hhh..', E, E]); A.equal(r.dmg, r.block); } A.equal(w('juggler', ['sss..', 'ddd..', 'bbb..']).all, 1.5);
  S.relics = ['drunk', 'fin']; put(S, R, { raises: 0, paid: 10 }); A.equal(G.raiseCost(S), 0); G.raise(S, [0, 0, 0, 0, 0]); A.equal(G.raiseCost(S), 7);
});
t('改變打法的寶物', () => {
  const S = S0(), R = ['sss..', E, E], w = (rel, rows = R, o) => { S.relics = rel ? [rel] : []; return D(S, rows, { raises: 0, turn: 2, all: false, paid: 10, kept: 0, last: 0, calm: false, jam: -1, ...o }); }, base = w('').odds, near = (a, b) => A(Math.abs(a - b) < 1e-9, `${a} ${b}`);
  near(w('hollow').odds, base * (1 + 12 * .1)); near(w('hollow', R, { jam: 4 }).odds, base * (1 + 9 * .1)); near(w('nail', R, { raises: 1, kept: 3 }).odds, base * 1.5 * 1.36); near(w('calm', R, { calm: true }).odds, base * 1.5); near(w('ladder', R, { last: 5 }).odds, base * 1.4); near(w('ladder', R, { last: 10 }).odds, base); near(w('ladder').odds, base);
  near(w('core').odds, base); near(w('core', [E, 'sss..', E]).odds, base * 2); near(w('feast', ['sssdb', 'he...', E]).odds, base * 1.4); near(w('feast', ['sssdx', 'he...', E]).odds, base); { const r = w('ember', ['eee..', E, E]); A(r.heal > 0); A.equal(r.dmg, r.heal); }
  S.relics = ['chain']; put(S, R, { raises: 0, paid: 10 }); A.equal(G.raiseCost(S), 0); G.raise(S, [1, 1, 1, 0, 0]); A.equal(S.B.kept, 3); A.equal(G.canRaise(S), false);
  { const S = S0(); S.B.hp = S.B.max = 999; G.bet(S, 5); G.strike(S); A.equal(S.B.calm, true); A.equal(S.B.last, 5); G.bet(S, 5); G.raise(S, [0, 0, 0, 0, 0]); G.strike(S); A.equal(S.B.calm, false); A.equal(S.B.kept, 0); }
  for (let k = 0; k < 300; k++) { const S = G.newRun(k), a = G.pickRelic(S, 3); A.equal(new Set(a).size, 3); A(a.some(r => G.RELIC[r].way)); }
});
t('結束回顧：血的帳對得起來、建議說的是真的', () => {
  for (let k = 0; k < 400; k++) { const S = G.newRun(k); S.items = []; G.startFight(S, 'goblin'); S.B.hp = S.B.max = 9999; let o; do { const b = [...G.bets(S), G.allIn(S)][k % 4]; if (!G.bet(S, S.hp <= 1 ? 0 : b)) G.bet(S, G.allIn(S)); if (k % 2) G.raise(S, [1, 0, 1, 0, 0]); o = G.strike(S); } while (!o.end); A.equal(S.hist.length, Math.min(3, S.B.turn)); const h = S.hist[S.hist.length - 1]; A.equal(h.hp, 0); A(h.over >= 1); A(G.advice(S).length > 5); A(S.stats.took >= 0);
    if (G.advice(S).includes('少付')) { A(h.paid - h.over >= G.bets(S)[0]); const d = o.log.find(e => e.t === 'attack').d, before = o.log[o.log.findIndex(e => e.t === 'attack') - 1]; A((before ? before.hp : 0) >= 0); A(h.over <= d); } }
  const S = put(S0(), [E, E, E], { paid: 20, bet: 10, raises: 1, intent: { atk: 12 } }); S.items = []; S.hp = 5; G.strike(S); A.equal(S.hist[0].over, 8); A(G.advice(S).includes('少付 <b>8</b>')); const T = G.load(G.save(Object.assign(G.newRun(3), { hist: undefined, stats: { hit: 3 } }))); A.equal(T.stats.took, 0); A.deepEqual(T.hist, []);
});
t('背包：每件道具都有效、用完消失、不能用時不會消耗', () => {
  const S = put(S0(), ['ss...', E, E], { paid: 10 }), use = id => { S.items = [id]; const o = G.use(S, 0); A.equal(S.items.length, o ? 0 : 1); return o; };
  A.equal(use('potion'), null); S.hp = 20; A.equal(use('potion').v, 25); A.equal(S.hp, 45); use('clock'); A.equal(G.raiseCost(S), 0); G.raise(S, [1, 1, 1, 1, 0]); A.equal(S.hp, 45); A.equal(G.raiseCost(S), 10);
  put(S, ['ss...', E, E]); A.equal(use('magnet').at, 6); A.equal(G.resolve(S).top, 3); use('stone'); A.equal(S.B.intent.weak, 1); A.equal(use('stone'), null); use('thorn'); A.equal(G.resolve(S).block, 12); S.B.hp = S.B.max = 999; S.B.intent.atk = 30; use('mirror'); const h = S.hp, e = S.B.hp, r = G.resolve(S); G.strike(S); A.equal(S.hp, h); A.equal(S.B.hp, e - r.net - 30);
  S.B = null; S.items = ['clock', 'potion']; S.hp = 5; A(G.cantUse(S, 0)); A.equal(G.cantUse(S, 1), '');
});
t('起手：三組都不重複、組合夠多、套用後合理', () => {
  const seen = new Set(); for (let k = 0; k < 3000; k++) { const S = G.newRun(k), a = G.starts(S); A.equal(new Set(a.map(x => x.core)).size, 3); A.equal(new Set(a.map(x => x.twist)).size, 3); for (const x of a) seen.add(x.core + x.twist); G.begin(S, a[k % 3]); A(S.items.length <= 3 && S.items.every(i => G.ITEM[i]) && S.hp === S.maxHp && S.pool.length >= 8 && S.relics.every(Boolean)); }
  A.equal(seen.size, Object.keys(G.CORE).length * Object.keys(G.TWIST).length);
});
t('事件：機率加起來是 1、不會致死、付不起就不能選', () => { for (const k in G.EVENT) for (let i = 0; i < 3; i++) { A(Math.abs(G.EVENT[k].opt[i].out.reduce((a, o) => a + o[0], 0) - 1) < 1e-9); for (let j = 0; j < 60; j++) { const S = G.newRun(j); S.hp = 1 + j % 20; const c = G.evHp(S, G.EVENT[k].opt[i].hp), h = S.hp, o = G.choose(S, k, i); A.equal(!!o, h > c); A(S.hp >= 1); } } });
t('獎勵卡的連線機率：和實際丟出來的一致、不影響這一局的亂數', () => {
  const S = S0(); S.pool = []; G.add(S, { sword: 5, shield: 3, heart: 3, wild: 1 }); const rs = S.rs, a = G.rate(S, 'sword'), any = G.rate(S, ''), b = G.rate(S, 'sword', { sword: 3 }); A.equal(S.rs, rs); A(b > a && any > a);
  S.B.bag = S.pool.slice(); S.B.jam = -1; S.B.intent = {}; let n = 0, m = 0; for (let i = 0; i < 6000; i++) { const r = G.resolve(S, G.roll(S, S.B.cells, [0, 0, 0, 0, 0])); n += r.lines.some(l => l.id === 'sword'); m += r.lines.length > 0; } A(Math.abs(n / 6000 - a) < .035, `${n / 6000} ${a}`); A(Math.abs(m / 6000 - any) < .035, `${m / 6000} ${any}`);
});
t('存檔讀回來一樣，壞掉的存檔不會讀', () => { const S = G.newRun(9); G.begin(S, G.starts(S)[0]); S.step = 9; const a = G.save(S), T = G.load(a); A.equal(G.save(T), a); A.deepEqual(G.doors(T), G.doors(S)); for (const b of ['', '{}', 'x', a.replace('"hp":', '"hp":-'), a.replace('sword', 'nope')]) A.equal(G.load(b), null); });
t('隨機走完整趟 1500 輪：留住的欄不動、不重複、預覽＝實際、血不會負、一定結束', () => {
  let wins = 0; for (let k = 0; k < 1500; k++) { const S = G.newRun(k); if (k % 3 === 0) S.maxHp = S.hp = 5000;   // 三分之一的局血很多、不全押，確保有走完三章
    G.begin(S, G.starts(S)[k % 3]); const ri = m => Math.floor(S.rng() * m);
    for (;;) { const ds = G.doors(S), d = ds[ri(ds.length)]; A(ds.every(d => d.type !== 'fight' || G.ENEMY[d.key]));
      if (d.type === 'fight') { G.startFight(S, d.key, d.trait); let o, c = 0;
        do { if (S.items.length && S.rng() < .3) G.use(S, ri(S.items.length)); const free = S.hp <= 1, b = free ? 0 : [...G.bets(S), G.allIn(S)][ri(k % 3 ? 4 : 3)]; if (!G.bet(S, b)) A(G.bet(S, G.allIn(S))); if (S.items.length && S.rng() < .3) G.use(S, ri(S.items.length));
          while (S.rng() < .6 && G.canRaise(S)) { const h = [0, 0, 0, 0, 0].map(() => S.rng() < .5), old = S.B.cells; if (!G.raise(S, h)) break; h.forEach((x, i) => x && A.deepEqual(old.slice(i * 3, i * 3 + 3), S.B.cells.slice(i * 3, i * 3 + 3))); }
          const on = S.B.cells.filter(Boolean); A.equal(S.B.cells.length, 15); A.equal(new Set(on.map(x => x.u)).size, on.length); A(S.hp >= 1); const pre = G.resolve(S); o = G.strike(S); A.deepEqual(o.r, pre); A(S.hp >= 0 && S.hp <= S.maxHp && Number.isInteger(S.hp) && Number.isInteger(S.B.hp)); } while (!o.end && ++c < 300); A(o.end); if (o.end === 'lose') break;
        if (S.step === 23) { wins++; break; } const w = G.reward(S); A.equal(w.packs.length, 3); if (w.relics.length) S.relics.push(w.relics[0]); if (w.boons.length) S.relics.push(w.boons[0]); G.add(S, G.PACK[w.packs[0]].add); if (!G.full(S)) S.items.push(w.item); }
      else if (d.type === 'event') { const o = G.choose(S, d.key, ri(3)); if (o && o.items.length && !G.full(S)) S.items.push(o.items[0]); if (o && o.relics.length) S.relics.push(o.relics[0]); } else if (d.type === 'shop') { const s = G.shop(S); A(s.packs.length === 2 && s.items.length === 3); }
      S.B = null; S.step++; A(G.load(G.save(S))); } } A(wins > 50);
});
console.log(`全部通過（${n} 項）`);
