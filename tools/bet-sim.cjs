// 下注三章版模擬：node tools/bet-sim.cjs [局數] [玩法] [起始編號]。玩法：casual 一般、smart 會算、small 押最小不加注、grind 押最小狂加注、all 每次全押；不給就全跑（smart 最慢）
// 測寶物：R=chain（開局就帶著）　試參數：CFG='grow=0.12;hpGrow=[0.2,0.02]'  HP='knight=200;boss=1800'
const G = require('../src/bet/engine.js'), kv = (s, f) => (s || '').split(';').filter(Boolean).forEach(x => { const i = x.indexOf('='); f(x.slice(0, i), JSON.parse(x.slice(i + 1))); });
kv(process.env.CFG, (k, v) => G.CFG[k] = v); kv(process.env.HP, (k, v) => G.ENEMY[k].hp = v);
const n = +process.argv[2] || 300, only = process.argv[3], off = +process.argv[4] || 0, WEAPON = ['sword', 'dagger', 'bomb', 'skull', 'diamond'];
const val = (S, r) => { const B = S.B, kill = r.net >= B.hp, a = G.foeAtk(S), safe = B.mirror ? 0 : Math.max(0, a - r.block), u = G.bets(S)[1] / 5; return Math.min(r.net, B.hp) * .55 * 60 / (B.max < 60 ? 60 : B.max) * (S.maxHp / 60) * 1.6 + (kill ? 14 * u + a + Math.min(S.maxHp - S.hp, B.spent * .5 + (r.net - B.hp) * .5) : Math.min(r.block, a)) + Math.min(r.heal, S.maxHp - S.hp) - r.hurt - (!kill && S.hp + r.heal <= safe ? 40 * u : 0); };
/* 一般玩家：看哪三格最接近連線就留那幾欄 */
const near = S => { const c = S.B.cells; let b = { n: 0, h: [0, 0, 0, 0, 0] }; for (const L of G.LINES) for (let s = 0; s + 3 <= L.length; s++) { const w = L.slice(s, s + 3); for (const id in G.SYM) { if (id === 'wild' || id === 'slime') continue; const m = w.filter(i => c[i] && (c[i].id === id || c[i].id === 'wild')), v = m.length + (G.SYM[id].t === 'dmg' ? .5 : 0); if (m.length && v > b.n) { const h = [0, 0, 0, 0, 0]; m.forEach(i => h[Math.floor(i / 3)] = 1); b = { n: v, h }; } } } return b.h; };
const bySize = S => { const [a, b, c] = G.bets(S), it = S.B.intent; return it.weak ? c : it.guard ? a : S.hp > S.maxHp * .4 ? b : a; };
const PLAY = { casual: { bet: bySize, cap: 2 }, smart: { bet: S => { const [a, b, c] = G.bets(S), it = S.B.intent; return it.weak ? c : it.guard ? a : S.hp > S.maxHp * .5 ? c : b; }, smart: 1 }, small: { bet: S => G.bets(S)[0], cap: 0 }, grind: { bet: S => G.bets(S)[0], cap: 3 }, all: { bet: G.allIn, cap: 2 } };
function drink(S, at) { const i = S.items.indexOf('potion'); if (i >= 0 && S.hp < S.maxHp * at) G.use(S, i); }
function turn(S, p, st) {
  const B = S.B, use = id => { const i = S.items.indexOf(id); return i >= 0 && !G.cantUse(S, i) && G.use(S, i); }; drink(S, .35);
  if (G.foeAtk(S) >= S.hp * .3 || B.turn > 3) use('mirror') || use('thorn'); if ((B.hp > B.max * .4) && !B.intent.weak && B.max > 90) use('stone');
  let b = p.bet(S); for (const x of [b, ...G.bets(S).slice().reverse(), 1]) if (x <= b && G.canBet(S, x)) { b = x; break; } G.bet(S, b); use('clock');
  if (p.smart) while (G.canRaise(S)) {
    const cur = val(S, G.resolve(S)), cost = G.raiseCost(S); let best = null;
    for (let m = 0; m < 31; m++) { const h = [0, 1, 2, 3, 4].map(i => m >> i & 1); if (h.every((x, i) => x || i === B.jam)) continue; let e = 0; for (let k = 0; k < 10; k++) { const C = { ...S, B: { ...B, raises: B.raises + 1, kept: G.kept(S, h), paid: B.paid + cost, spent: B.spent + cost }, hp: S.hp - cost }; e += val(C, G.resolve(C, G.roll(S, B.cells, h, Math.random))); } e /= 10; if (!best || e > best.e) best = { e, h }; }
    if (best.e - cost <= cur) break; G.raise(S, best.h);
  } else { let k = 0; while (k < p.cap && G.canRaise(S) && !G.resolve(S).lines.some(l => G.SYM[l.id].t === 'dmg')) { const h = near(S); if (h.every((x, i) => x || i === B.jam)) break; if (!G.raise(S, h)) break; k++; } }
  if (!G.resolve(S).lines.length) use('magnet'); st.turns++; st.miss += !G.resolve(S).lines.length; return G.strike(S);
}
/* 一般人的取捨：武器集中在兩種，偶爾拿別的；缺道具時拿道具 */
const main = S => WEAPON.slice().sort((a, b) => G.count(S, b) - G.count(S, a))[0];
const takePack = (S, a) => { const m = main(S), k = a.find(x => x === 'wild') || a.find(x => x === m && G.count(S, m) < 10) || a.find(x => WEAPON.includes(x)) || a[0]; G.add(S, G.PACK[k].add); };
const takeItem = (S, id) => { if (!G.full(S)) S.items.push(id); };
const trim = S => { const w = main(S), k = ['heart', 'shield', ...WEAPON].filter(x => x !== w && G.count(S, x)).sort((a, b) => G.count(S, a) - G.count(S, b))[0]; if (k) G.removeSym(S, k); };
function run(seed, p, st) {
  const S = G.newRun(seed); { const o = G.starts(S), c = o[Math.floor(S.rng() * 3)]; G.begin(S, c); st.pick = c; if (process.env.R && !S.relics.includes(process.env.R)) S.relics.push(process.env.R); }
  for (;;) {
    const ds = G.doors(S); let d = ds[Math.floor(S.rng() * ds.length)]; if (ds[0].type === 'shop') d = S.gold >= 4 && S.hp > S.maxHp * .45 ? ds[0] : ds[1]; if (ds.some(x => x.elite) && S.hp < S.maxHp * .6) d = ds.find(x => !x.elite); drink(S, .45);
    if (d.type === 'fight') {
      G.startFight(S, d.key, d.trait); let o, h0 = S.hp, t = 0; do { o = turn(S, p, st); t++; } while (!o.end && t < 80);
      const f = st.f[S.step] ||= [0, 0, 0, 0]; f[0]++; f[1] += t; f[2] += o.end === 'win'; if (o.end !== 'win') { st.die[S.B.key + (d.trait ? '精' : '')] = (st.die[S.B.key + (d.trait ? '精' : '')] || 0) + 1; return false; } f[3] += S.hp / S.maxHp;
      if (S.step === G.PLAN.length - 1) return true; const w = G.reward(S); if (w.relics.length) S.relics.push(w.relics[0]); if (w.boons.length) S.relics.push(w.boons[0]); if (!G.full(S) && S.rng() < .35) takeItem(S, w.item); else takePack(S, w.packs);
    } else if (d.type === 'event') { const i = Math.floor(S.rng() * 3), o = G.choose(S, d.key, i) || G.choose(S, d.key, 0); if (o.relics.length) S.relics.push(o.relics[0]); if (o.items.length) takeItem(S, o.items[0]); if (o.get.remove) trim(S); if (o.get.copy) G.add(S, { [main(S)]: 1 }); }
    else if (d.type === 'shop') { const s = G.shop(S), P = G.CFG.price; if (S.gold >= P.relic && s.relic) { S.gold -= P.relic; S.relics.push(s.relic.id); } for (const x of s.items) if (S.gold >= P.item && !G.full(S)) { S.gold -= P.item; takeItem(S, x.id); } if (S.gold >= P.pack) { S.gold -= P.pack; takePack(S, s.packs.map(x => x.id)); } }
    else if (S.hp < S.maxHp * .75) S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * G.CFG.campHeal)); else trim(S);
    S.B = null; S.step++;
  }
}
for (const k of only ? only.split(',') : Object.keys(PLAY)) {
  const st = { turns: 0, miss: 0, f: [], die: {} }, by = {}; let w = 0; for (let i = 0; i < n; i++) { const r = run((i + off) * 7919 + 5, PLAY[k], st); w += r; for (const x of [st.pick.core, '+' + st.pick.twist]) { const b = by[x] ||= [0, 0]; b[0]++; b[1] += r; } }
  const pc = x => (x * 100).toFixed(0) + '%', f = i => st.f[i] || [0, 0, 0, 0], ch = [7, 15, 23].map(i => pc(f(i)[2] / n));
  console.log(`${k.padEnd(7)} 通關 ${pc(w / n)}  打贏頭目 ${ch.join(' / ')}  一輪 ${(st.turns / n).toFixed(0)} 回合  沒中 ${pc(st.miss / st.turns)}`);
  if (process.env.V) { console.log('   每站[勝率 回合 剩血] ' + st.f.map((x, i) => x && `${i}:${pc(x[2] / x[0])} ${(x[1] / x[0]).toFixed(1)} ${pc(x[3] / (x[2] || 1))}`).filter(Boolean).join(' | ')); console.log('   死在 ' + Object.entries(st.die).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join('、')); console.log('   起手 ' + Object.entries(by).map(([a, b]) => `${a} ${pc(b[1] / b[0])}`).join('  ')); }
}
