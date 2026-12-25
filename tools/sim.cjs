// 平衡模擬：node tools/sim.cjs [局數] [smart|casual|mash] [起始編號]（分開指定模式和編號可以同時跑）
// smart = 會算期望值的玩家；casual = 只會鎖「目前最多的攻擊／防禦符號」的玩家；mash = 不鎖不選，拉了就打
const E = require('../src/engine.js');
const N = +process.argv[2] || 300;
const inc = S => { const i = S.battle.intent; return (i.atk || 0) * (i.n || 1); };

function value(S, r) {
  const B = S.battle, e = B.enemy, it = B.intent;
  if (r.dmg >= e.hp + e.block) return e.hp + e.block + inc(S) * 1.3 + 8 + r.gold * 0.6 + Math.min(r.heal, S.maxHp - S.hp);
  const broke = it.brk && r.dmg >= it.brk;
  let v = Math.min(r.dmg, e.hp + e.block) + r.poison * 2.6 + r.gold * 0.6 + Math.min(r.heal, S.maxHp - S.hp) + r.respin * 2 - r.self * 1.2;
  const need = broke ? 0 : Math.max(0, inc(S) - B.block);
  const got = Math.min(need, r.block);
  v += got * (S.hp < 20 ? 2 : 1.3) + (need ? r.thorn * (it.n || 1) * 0.9 : 0);
  if (broke) v += 5 + (it.slime || it.steal || it.jam ? 4 : 0) + (it.str || 0) * 4;
  if (!broke && S.hp <= need - got) v -= 100;
  if (it.reflect) v -= Math.max(0, r.runDmg / 2 - r.block) * 1.2;
  return v;
}
const clone = S => ({ ...S, battle: { ...S.battle, cells: S.battle.cells.slice(), intent: S.battle.intent } });
function playTurn(S, mode) {
  E.pull(S);
  if (mode === 'mash') return E.settle(S);
  for (let g = 0; g < 9; g++) {
    const B = S.battle, over = B.free <= 0;
    if (over && (mode !== 'smart' || !E.canOver(S))) break;
    let held;
    if (mode === 'casual') {
      const ids = B.cells.map(c => c && c.id), cnt = {};
      ids.forEach(x => { if (x && x !== 'slime') cnt[x] = (cnt[x] || 0) + 1; });
      const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      held = ids.map(x => x === top || x === 'wild' || x === 'diamond');
      if (held.every(Boolean)) break;
    } else {
      const cur = value(S, E.resolve(S, B.cells)); let best = null;
      if (E.resolve(S, B.cells).dmg >= B.enemy.hp + B.enemy.block) break;
      for (let m = 0; m < 31; m++) {
        const h = [0, 1, 2, 3, 4].map(i => !!(m >> i & 1)); if (B.jam >= 0 && h[B.jam]) continue;
        let t = 0; const K = 14;
        for (let k = 0; k < K; k++) { const C = clone(S); C.stats = { ...S.stats }; C.battle.free = 1; C.tutorial = false; E.respin(C, h); t += value(C, E.resolve(C, C.battle.cells)); }
        t /= K; if (!best || t > best.t) best = { t, h };
      }
      if (best.t <= cur + (over ? E.overCost(S) * 2 : 0.5)) break;
      held = best.h;
    }
    if (!E.respin(S, held, over)) break;
  }
  return E.settle(S);
}
const pref = { smart: ['wild', 'diamond', 'bomb', 'skull', 'dagger', 'poison', 'mirror', 'sword', 'thorn'] };
// 事件：smart／casual 會估算要鎖哪幾格，mash 拉一次就交
function playEvent(S, key, mode, st) {
  E.startEvent(S, key); E.pull(S); const val = C => { const x = E.evScore(C, C.battle.cells); return x.tier * 10 + x.v; };
  if (mode !== 'mash') while (S.battle.free > 0) {
    let best = { t: val(S) + 0.01, h: null };
    for (let m = 0; m < 31; m++) { const h = [0, 1, 2, 3, 4].map(i => !!(m >> i & 1)); let t = 0; for (let k = 0; k < 8; k++) { const C = clone(S); C.tutorial = false; E.respin(C, h); t += val(C); } if (t / 8 > best.t) best = { t: t / 8, h }; }
    if (!best.h) break; E.respin(S, best.h);
  }
  const o = E.finishEvent(S), k = (st.ev ||= {})[key] ||= [0, 0, 0, 0]; k[o.tier]++;
  if (o.syms.length) E.addSym(S, o.syms[0]); if (o.relics.length) S.relics.push(o.relics[0]);
  if (o.get.remove) E.removeSym(S, 'coin') || E.removeSym(S, 'heart'); if (o.get.copy) E.addSym(S, 'sword');
}
function run(seed, mode, st) {
  const S = E.newRun(seed); const rnd = a => a[Math.floor(S.rng() * a.length)];
  while (S.step < E.PLAN.length) {
    const ds = E.doors(S); let d = rnd(ds);
    if (mode === 'smart') { if (ds.some(x => x.type === 'shop')) d = ds.find(x => x.type === (S.hp < 28 ? 'rest' : 'shop')); else if (ds.some(x => x.elite)) d = ds.find(x => !!x.elite === S.hp > 32); }
    if (d.type === 'fight') {
      const hp0 = S.hp; E.startBattle(S, d.key, d.trait); let out, t = 0;
      do { out = playTurn(S, mode); t++; } while (!out.end && t < 60);
      const k = st.en[d.boss ? '王 ' + E.ENEMY[d.key].name : `${E.PLAN[S.step].z + 1}章 ${d.elite ? '精英' : '一般'}`] ||= { n: 0, t: 0, loss: 0, dead: 0, mx: 0 }; st.f++; k.mx = Math.max(k.mx, t); k.n++; k.t += t; k.loss += hp0 - S.hp; if (out.end !== 'win') k.dead++;
      if (out.end !== 'win') { st.die[S.step] = (st.die[S.step] || 0) + 1; return { S, win: false }; }
      if (S.step === E.PLAN.length - 1) return { S, win: true };
      if (d.boss) { const c = E.clear(S); S.relics.push(rnd(c.boons)); S.step++; continue; }
      const w = E.reward(S); let pick = rnd(w.syms);
      if (mode === 'smart' && S.rng() < 0.6) pick = pref.smart.find(x => w.syms.includes(x)) || pick;
      E.addSym(S, pick); if (w.relics.length) S.relics.push(rnd(w.relics));
    } else if (d.type === 'event') { playEvent(S, d.key, mode, st);
    } else if (d.type === 'rest') {
      if (S.hp < S.maxHp * 0.7) S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * E.CFG.restHeal)); else E.removeSym(S, 'coin') || E.removeSym(S, 'heart');
    } else {
      const sh = E.shop(S);
      for (const r of sh.relics) if (S.gold >= r.price) { S.gold -= r.price; S.relics.push(r.id); }
      if (S.gold >= E.removePrice(S) && E.removeSym(S, mode === 'smart' ? 'coin' : 'sword')) { S.gold -= E.removePrice(S); S.removed++; }
      for (const y of sh.syms) if (S.gold >= y.price && E.SYM[y.id].rar > 1) { S.gold -= y.price; E.addSym(S, y.id); }
    }
    S.step++;
  }
  return { S, win: true };
}
for (const mode of process.argv[3] ? [process.argv[3]] : ['smart', 'casual', 'mash']) {
  const n = mode === 'smart' ? N : N * 5, st = { en: {}, die: {}, f: 0 }, by = {}; let wins = 0, turns = 0, overs = 0, brk = 0, run5 = 0, mx = 0;
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const { S, win } = run((i + (+process.argv[4] || 0)) * 7919 + 13, mode, st); st.pool = (st.pool || 0) + S.pool.length; st.rel = (st.rel || 0) + S.relics.length; st.gold = (st.gold || 0) + S.gold; wins += win; turns += S.stats.turns; overs += S.stats.overs; brk += S.stats.breaks; run5 += S.stats.bestRun === 5; mx = Math.max(mx, S.stats.maxHit);
    for (const k of new Set([...S.pool.map(c => c.id), ...S.relics.map(r => '*' + r)])) { const b = by[k] ||= [0, 0]; b[0]++; b[1] += win; }
  }
  console.log(`\n== ${mode}  勝率 ${(wins / n * 100).toFixed(1)}%  平均回合 ${(turns / n).toFixed(1)}  過載/局 ${(overs / n).toFixed(1)}  打斷/局 ${(brk / n).toFixed(1)}  出過5連 ${(run5 / n * 100).toFixed(0)}%  最高單次 ${mx}  (${n} 局 ${Date.now() - t0}ms)`);
  console.log(`每局戰鬥 ${(st.f / n).toFixed(1)} 場，結束時收藏 ${(st.pool / n).toFixed(1)}、道具 ${(st.rel / n).toFixed(1)}、金幣 ${(st.gold / n).toFixed(0)}`);
  console.log('死在第幾站（從 0 算）', JSON.stringify(st.die));
  for (const k in st.en) { const x = st.en[k]; console.log(`  ${k.padEnd(8, '　')} 場次 ${x.n}  回合 ${(x.t / x.n).toFixed(1)}（最長 ${x.mx}）  平均扣血 ${(x.loss / x.n).toFixed(1)}  致死率 ${(x.dead / x.n * 100).toFixed(1)}%`); }
  for (const k in st.ev) { const a = st.ev[k], t = a.reduce((x, y) => x + y); console.log(`  [事件] ${E.EVENT[k].name}  失敗 ${(a[0] / t * 100).toFixed(0)}%  一級 ${(a[1] / t * 100).toFixed(0)}%  二級 ${(a[2] / t * 100).toFixed(0)}%  三級 ${(a[3] / t * 100).toFixed(0)}%`); }
  if (mode === 'smart') console.log('  持有時勝率：' + Object.entries(by).filter(x => x[1][0] > n * 0.04).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([k, [a, b]]) => `${k[0] === '*' ? E.RELIC[k.slice(1)].name : E.SYM[k].name} ${(b / a * 100).toFixed(0)}%`).join('、'));
}
