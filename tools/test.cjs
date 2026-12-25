// 規則測試：node tools/test.cjs
const E = require('../src/engine.js'), A = require('assert');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const g = id => ({ u: 1e6 + n * 100 + Math.random(), id });
function put(ids, o = {}) { const S = E.newRun(1); S.relics = o.relics || []; E.startBattle(S, o.key || 'slime'); E.pull(S); const B = S.battle; B.jam = o.jam ?? -1; B.intent = { ...(o.intent || { atk: 5 }) }; B.over = o.over || 0; B.cells = ids.map(g); return S; }
const res = (ids, o) => { const S = put(ids, o); return E.resolve(S, S.battle.cells); };

t('連線倍率 1／1.5／2／3／5', () => {
  A.equal(res(['sword', 'shield', 'sword', 'shield', 'heart']).dmg, 8);
  A.equal(res(['sword', 'sword', 'shield', 'coin', 'heart']).dmg, 12);
  A.equal(res(['sword', 'sword', 'sword', 'coin', 'heart']).dmg, 24);
  A.equal(res(['sword', 'sword', 'sword', 'sword', 'heart']).dmg, 48);
  A.equal(res(['sword', 'sword', 'sword', 'sword', 'sword']).dmg, 100);
});
t('鏡子接續左邊、連續鏡子、第 1 格無效', () => {
  A.equal(res(['sword', 'mirror', 'mirror', 'coin', 'heart']).dmg, 24);
  const r = res(['mirror', 'sword', 'shield', 'coin', 'heart']); A.equal(r.dmg, 4);
});
t('幸運草 選最有利的', () => { A.equal(res(['sword', 'wild', 'sword', 'coin', 'heart']).dmg, 24); A.equal(res(['wild', 'wild', 'wild', 'wild', 'wild']).dmg, 175); });
t('鑽石讓左右加倍、炸彈加成相鄰攻擊', () => { A.equal(res(['sword', 'diamond', 'shield', 'coin', 'heart']).dmg, 8); A.equal(res(['sword', 'diamond', 'shield', 'coin', 'heart']).block, 8); A.equal(res(['sword', 'bomb', 'shield', 'coin', 'heart']).dmg, 12); });
t('飛刀看全盤、磁鐵看金幣', () => { A.equal(res(['dagger', 'shield', 'dagger', 'heart', 'dagger']).dmg, 21); A.equal(res(['magnet', 'coin', 'shield', 'coin', 'heart']).dmg, 10); });
t('石化的格子不算，也會切斷連線', () => A.equal(res(['sword', 'sword', 'sword', 'coin', 'heart'], { jam: 1 }).dmg, 8));
t('最終戰的規則', () => {
  A.equal(res(['sword', 'sword', 'shield', 'coin', 'heart'], { intent: { rule: 'nopair' } }).dmg, 8);
  A.equal(res(['coin', 'shield', 'heart', 'shield', 'heart'], { intent: { rule: 'coin' } }).dmg, 10);
  A.equal(res(['shield', 'coin', 'heart', 'coin', 'heart'], { intent: { rule: 'noblock' } }).block, 2);
});
t('道具：雜耍、血契、獎章', () => {
  A.equal(res(['sword', 'shield', 'coin', 'heart', 'dagger'], { relics: ['juggler'] }).dmg, 14);
  A.equal(res(['sword', 'shield', 'coin', 'shield', 'heart'], { relics: ['blood'], over: 2 }).dmg, 6);
  A.equal(res(['sword', 'sword', 'sword', 'coin', 'heart'], { relics: ['medal'] }).dmg, 30);
});
t('打斷會取消整招；沒達標就照打', () => {
  let S = put(['sword', 'sword', 'sword', 'coin', 'shield'], { intent: { atk: 9, slime: 1, brk: 20 } }), h = S.hp, b = S.battle.bag.length; E.settle(S); A.equal(S.hp, h); A.equal(S.battle.bag.length, b);
  S = put(['sword', 'coin', 'heart', 'coin', 'shield'], { intent: { atk: 9, slime: 1, brk: 20 } }); E.settle(S); A.equal(S.hp, 50 - 5); A.equal(S.battle.bag.length, b + 1);
});
t('餵血：要明確同意、代價遞增、不能自殺', () => {
  const S = put(['sword', 'coin', 'heart', 'coin', 'shield']); S.battle.free = 0; const h = [1, 0, 0, 0, 0].map(Boolean);
  A.equal(E.respin(S, h), null); A.equal(E.respin(S, h, true).paid, 2); A.equal(E.respin(S, h, true).paid, 4); A.equal(S.hp, 44); S.hp = 6; A.equal(E.respin(S, h, true), null);
});
const ev = (key, ids) => { const S = E.newRun(1); E.startEvent(S, key); E.pull(S); S.battle.cells = ids.map(g); return S; };
const tier = (key, ids) => { const S = ev(key, ids); return E.evScore(S, S.battle.cells).tier; };
t('事件判定：寶箱、吊橋、旅人、石像', () => {
  A.equal(tier('chest', ['sword', 'coin', 'dagger', 'heart', 'shield']), 0); A.equal(tier('chest', ['sword', 'skull', 'bomb', 'wild', 'mirror']), 3); A.equal(tier('chest', ['poison', 'mirror', 'mirror', 'coin', 'heart']), 1);
  A.equal(tier('bridge', ['sword', 'coin', 'sword', 'coin', 'sword']), 0); A.equal(tier('bridge', ['coin', 'coin', 'wild', 'heart', 'sword']), 2); A.equal(tier('bridge', ['slime', 'slime', 'slime', 'diamond', 'diamond']), 0);
  A.equal(tier('traveler', ['shield', 'heart', 'thorn', 'sword', 'wild']), 2); A.equal(tier('traveler', ['sword', 'sword', 'sword', 'heart', 'shield']), 0);
  A.equal(tier('statue', ['sword', 'shield', 'coin', 'heart', 'heart']), 2); A.equal(tier('statue', ['sword', 'shield', 'coin', 'heart', 'wild']), 3); A.equal(tier('statue', ['sword', 'sword', 'shield', 'shield', 'sword']), 0);
});
t('事件不會致死、金幣不會變負、獎勵只給一級', () => {
  let S = ev('bridge', ['sword', 'coin', 'sword', 'coin', 'heart']); S.hp = 4; E.finishEvent(S); A.equal(S.hp, 1); A.equal(E.finishEvent(S), null);
  S = ev('statue', ['sword', 'sword', 'sword', 'sword', 'sword']); S.gold = 3; E.finishEvent(S); A.equal(S.gold, 0);
  S = ev('traveler', ['shield', 'shield', 'shield', 'shield', 'shield']); S.hp = 30; E.finishEvent(S); A.equal(S.maxHp, 58); A.equal(S.hp, 48);
  S = ev('chest', ['sword', 'sword', 'sword', 'sword', 'sword']); const o = E.finishEvent(S); A.equal(S.gold, 10); A.equal(o.relics.length, 3);
});
t('同一局先遇到的事件不重複', () => { for (let k = 0; k < 200; k++) { const S = E.newRun(k); S.step = 1; const a = E.doors(S); A.notEqual(a[0].key, a[1].key); E.startEvent(S, a[0].key); S.step = 5; A.notEqual(E.doors(S)[1].key, a[0].key); } });
t('三章路線：每章 8 站、頭目收尾、精英帶特性、同一站不重複', () => {
  A.equal(E.PLAN.length, 24); A.deepEqual([7, 15, 23].map(i => E.PLAN[i].d[0]), ['b:knight', 'b:gargoyle', 'b:boss']); A.deepEqual(E.place(15), { z: 1, i: 7, a: 8, n: 8 });
  for (let k = 0; k < 300; k++) { const S = E.newRun(k); for (S.step = 0; S.step < 24; S.step++) { const ds = E.doors(S); ds.forEach(d => { if (d.type === 'fight') A(E.ENEMY[d.key]); if (d.type === 'event') A(E.EVENT[d.key]); if (d.elite) A(E.TRAIT[d.trait]); if (d.key === 'bridge') A.equal(E.PLAN[S.step].z, 0); }); if (ds[1] && ds[0].key) A.notEqual(ds[0].key, ds[1].key); const d = ds[k % ds.length]; if (d.type === 'event') S.seenEv.push(d.key); if (d.type === 'fight') E.startBattle(S, d.key, d.trait); } }
});
t('精英特性、頭目半血、拖太久', () => {
  const st = (key, tr) => { const S = E.newRun(1); E.startBattle(S, key, tr); return S; };
  A(st('slime', 'hard').battle.enemy.block > 0); A.equal(st('slime', 'quick').battle.free, 1); A(st('slime', 'mad').battle.enemy.hp > st('slime').battle.enemy.hp);
  let S = put(['sword', 'sword', 'sword', 'sword', 'heart'], { key: 'knight', intent: { atk: 1 } }); S.battle.enemy.hp = 100; let o = E.settle(S); A(o.log.some(e => e.t === 'angry' && e.text)); A.equal(S.battle.intent.reflect, 1);
  S = put(['heart', 'coin', 'heart', 'coin', 'heart'], { intent: { atk: 0 } }); S.battle.turn = 10; E.settle(S); A.equal(S.battle.enemy.str, 1);
});
t('魔王之力', () => {
  A.equal(res(['sword', 'sword', 'shield', 'coin', 'heart'], { relics: ['pair'] }).dmg, 20);
  A.equal(res(['sword', 'sword', 'sword', 'shield', 'heart'], { relics: ['echo'] }).block, 8); A.equal(res(['sword', 'sword', 'sword', 'shield', 'heart'], { relics: ['echo'] }).dmg, 24);
  A.equal(res(['shield', 'coin', 'heart', 'coin', 'heart'], { relics: ['edge'] }).dmg, 4);
  A.equal(res(['sword', 'shield', 'coin', 'shield', 'heart'], { relics: ['first'] }).dmg, 8);
  let S = put(['sword', 'coin', 'heart', 'coin', 'shield'], { relics: ['greed'] }); S.gold = 1000; A.equal(E.resolve(S, S.battle.cells).dmg, 7);
  S = put(['sword', 'coin', 'heart', 'coin', 'shield'], { relics: ['drunk'], over: 5 }); A.equal(E.overCost(S), 3);
  for (let k = 0; k < 200; k++) { S = E.newRun(k); S.gold = 999; A(E.shop(S).relics.every(r => !E.RELIC[r.id].boon)); S.hp = 1; const c = E.clear(S); A.equal(c.boons.length, 3); A(c.boons.every(b => E.RELIC[b].boon)); A.equal(S.hp, 55); }
});
t('存檔讀回來完全一樣，之後的亂數也接得上；壞檔不會當掉', () => {
  const S = E.newRun(9); S.step = 11; S.hp = 23; S.relics = ['oil', 'edge']; E.addSym(S, 'bomb'); E.doors(S); const L = E.load(E.save(S));
  A.deepEqual(L.pool.map(c => c.id), S.pool.map(c => c.id)); for (const k of ['hp', 'maxHp', 'gold', 'step', 'relics', 'seenEv', 'lastN', 'stats', 'met', 'rs']) A.deepEqual(L[k], S[k]);
  A.deepEqual(E.doors(L), E.doors(S)); A.equal(L.rng(), S.rng()); A.equal(new Set(L.pool.map(c => c.u)).size, L.pool.length);
  for (const bad of ['', '{}', 'null', '[]', '{"v":0}', E.save(S).replace('bomb', 'xx'), E.save(S).replace('"step":11', '"step":99')]) A.equal(E.load(bad), null);
});
t('隨機 3000 場：盤面不重複、預覽＝實際、數值不壞、一定會結束', () => {
  for (let k = 0; k < 3000; k++) {
    const S = E.newRun(k + 5), keys = Object.keys(E.ENEMY); S.step = k % E.PLAN.length; for (let i = 0; i < k % 12; i++) E.addSym(S, Object.keys(E.SYM)[Math.floor(S.rng() * 14)]);
    S.relics = Object.keys(E.RELIC).filter(() => S.rng() < .3); const key = keys[k % keys.length], tr = [''].concat(Object.keys(E.TRAIT)); E.startBattle(S, key, E.ENEMY[key].tier === 'n' ? tr[k % 4] : ''); const before = S.pool.length; let out, tn = 0;
    do {
      E.pull(S); for (let r = 0; r < 3; r++) E.respin(S, [0, 0, 0, 0, 0].map(() => S.rng() < .5), S.rng() < .3);
      const B = S.battle, on = B.cells.filter((c, i) => c && i !== B.jam); A.equal(on.length, B.jam >= 0 ? 4 : 5); A.equal(new Set(on.map(c => c.u)).size, on.length); on.forEach(c => A(B.bag.includes(c)));
      const pre = E.resolve(S, B.cells); out = E.settle(S); A.deepEqual(out.r, pre);
      for (const ev of out.log) for (const v of Object.values(ev.s)) A(Number.isFinite(v) && v >= 0);
    } while (!out.end && ++tn < 200);
    A(out.end, 'battle did not end'); A.equal(S.pool.length, before);
  }
});
console.log(`全部通過（${n} 項）`);
