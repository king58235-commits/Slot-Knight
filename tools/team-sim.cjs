// 組隊終局模擬：node tools/team-sim.cjs [場數]。TH＝盜賊怎麼換（never／always／big／smart／human）、GD=0 不守欄、CUT=3 盜賊管三欄、CUT=mix 每回合隨機、BET=small 每次押最小
// 試參數：CFG='bond=1;teamHp=150'  HP='boss=1200'
const G = require('../src/team/engine.js'), kv = (s, f) => (s || '').split(';').filter(Boolean).forEach(x => { const i = x.indexOf('='); f(x.slice(0, i), JSON.parse(x.slice(i + 1))); });
kv(process.env.CFG, (k, v) => G.CFG[k] = v); kv(process.env.HP, (k, v) => G.ENEMY[k].hp = v); if (process.env.ATK) G.ENEMY.boss.moves.forEach(m => m.atk = Math.round(m.atk * process.env.ATK));
const WEAPON = ['sword', 'dagger', 'bomb', 'skull', 'diamond'], n = +process.argv[2] || 400, C = (S, k) => G.count(S, k), arms = S => WEAPON.reduce((a, k) => a + C(S, k), 0);
/* 留欄的兩種直覺：最接近連線的那幾欄；或把已經中的線全留住，去賭第二種 */
const near = S => { const B = S.B, c = B.cells.map(x => x && x.id); let b = { v: 0, h: null }; for (const w of WIN) { if (w.some(i => Math.floor(i / 3) === B.jam)) continue; for (const k in G.SYM) { if (k === 'wild' || k === 'slime') continue; const m = w.filter(i => c[i] === k || c[i] === 'wild'), v = m.length + (WEAPON.includes(k) ? .5 : 0); if (m.length && v > b.v) b = { v, h: cols(m) }; } } return b.h; };
const WIN = G.LINES.flatMap(L => Array.from({ length: L.length - 2 }, (_, i) => L.slice(i, i + 3))), cols = a => { const h = [0, 0, 0, 0, 0]; a.forEach(i => h[Math.floor(i / 3)] = 1); return h; };
/* 這盤值多少血：傷害換算、少挨的打、回的血 */
const val = (S, r) => { const B = S.B, a = G.foeAtk(S), safe = B.mirror ? 0 : Math.max(0, a - r.block), u = G.bets(S)[1] / 5; return (Math.min(r.net, G.room(B)) + (r.kill ? 0 : r.back)) * .55 * 60 / Math.max(60, B.max) * (S.maxHp / 60) * 1.6 + (r.kill ? 14 * u + a : Math.min(r.block, a)) + Math.min(r.heal, S.maxHp - S.hp) - r.hurt - (!r.kill && S.hp + r.heal <= safe ? 40 * u : 0); };
const drink = (S, at) => { const i = S.items.indexOf('potion'); if (i >= 0 && S.hp < S.maxHp * at) G.use(S, i); };
/* WHO=knight 換女騎士。盜賊：TH=never 不換、always 每次換、big 能打倒或打破一段就換、smart 快死或精英頭目才這樣換（預設）、human 同 smart 但只找得到普通的換法 */
const TH = process.env.TH || 'smart'; let hr = 7; const rnd = () => (hr = hr * 16807 % 2147483647) / 2147483647;
function thief(S, st) {
  if (TH === 'never' || G.thiefNo(S)) return; const B = S.B, r0 = G.resolve(S), all = []; for (let i = 0; i < 15; i++) G.swapMap(S, i).forEach(o => o && o.up && o.a < o.b && all.push(o)); if (!all.length) return; all.sort((x, y) => y.v - x.v);
  const o = TH === 'human' ? all[Math.floor(rnd() * Math.min(12, all.length))] : all[0], dead = Math.max(0, G.foeAtk(S) - r0.block) >= S.hp && !r0.kill, big = o.r.kill && !r0.kill || o.r.stop && !r0.stop, hard = G.ENEMY[B.key].boss || B.trait || S.hp < S.maxHp * .5;
  if (TH === 'always' || big && (TH === 'big' || hard) || dead) { G.swap(S, o.a, o.b); st.thief = (st.thief || 0) + 1; st.lost = (st.lost || 0) + G.toll(S).length; }
}
function turn(S, st) {
  const B = S.B, use = id => { const i = S.items.indexOf(id); return i >= 0 && !G.cantUse(S, i) && G.use(S, i); }; drink(S, .35);
  if (G.foeAtk(S) >= S.hp * .3 || B.turn > 3) use('mirror') || use('thorn'); if (B.hp > B.max * .4 && !B.intent.weak && B.max > 90) use('stone');
  const [a, m, c] = G.bets(S), it = B.intent, full = S.grudge >= 100, b0 = process.env.BET === 'small' ? a : full && process.env.FULL === 'all' ? G.allIn(S) : it.weak || full ? c : it.guard ? a : S.hp > S.maxHp * .4 ? m : a; let b = b0; for (const x of [b0, c, m, a, 1]) if (x <= b0 && G.canBet(S, x)) { b = x; break; } G.bet(S, b); st.sure += B.sure; use('clock');
  for (let k = 0; k < 2 && G.canRaise(S); k++) {      // 加注：兩種留法各想像 12 次，划算才加
    const r = G.resolve(S), now = val(S, r), cost = G.raiseCost(S); let best = null;
    for (const h of [near(S), r.lines.length ? cols(r.lines.flatMap(l => l.at)) : null]) { if (!h || h.every((x, i) => x || i === B.jam)) continue; let e = 0; for (let j = 0; j < 12; j++) { const X = { ...S, hp: S.hp - cost, B: { ...B, raises: B.raises + 1, kept: G.kept(S, h), paid: B.paid + cost, spent: B.spent + cost } }; e += val(X, G.resolve(X, G.roll(S, B.cells, h, Math.random))); } e = e / 12 - cost; if (!best || e > best.e) best = { e, h }; }
    if (!best || best.e <= now) break; G.raise(S, best.h); st.up++;
  }
  if (!G.resolve(S).lines.length) use('magnet'); const r = G.resolve(S); st.turns++; st.miss += !r.lines.length; for (const k of r.moves) st.use[k] = (st.use[k] || 0) + 1; st.hole += S.B.cells.some(c => !c); thief(S, st); guard(S, st); { const q = G.resolve(S), x = q.lines.filter(l => G.cross(S, l)); st.pair += x.length > 0; st.bond += x.some(l => l.len > 3); st.five += q.top === 5; st.best = Math.max(st.best, q.net); } return G.strike(S);
}
/* 守欄：smart 能多打倒或多打破一段就守，不然最後一段才用掉；human 有好處時六成會順手守，隨便挑一欄亮著的；GD=0 不守 */
function guard(S, st) { if (process.env.GD === '0' || G.guardNo(S)) return; const r = G.resolve(S), a = G.postMap(S).filter(m => m && m.up).sort((x, y) => y.v - x.v); if (!a.length || r.kill) return; let m = a[0]; if (TH === 'human') { if (rnd() < .4) return; m = a[Math.floor(rnd() * a.length)]; } else if (!(m.r.kill || m.r.stop && !r.stop || !S.B.gates.length)) return; if (G.post(S, m.c)) st.post++; }
const st = { turns: 0, miss: 0, up: 0, sure: 0, use: {}, hole: 0, pair: 0, bond: 0, five: 0, best: 0, post: 0 }; let w = 0, hp = 0; const len = [], t0 = Date.now();
for (let i = 0; i < n; i++) { const S = G.newTeam(i * 7919 + 5); G.startFight(S, 'boss'); let o, t = 0; do { const c = process.env.CUT; if (c && (c === 'mix' ? S.rng() < .5 : S.cut !== +c)) G.shift(S); o = turn(S, st); t++; } while (!o.end && t < 60); len.push(t); if (o.end === 'win') { w++; hp += S.hp / S.maxHp; } }
const p = x => (x * 100).toFixed(0) + '%', T = st.turns; len.sort((a, b) => a - b);
console.log(`[${process.env.TH || 'smart'}${process.env.GD === '0' ? ' 不守' : ''}${process.env.CUT ? ' 欄' + process.env.CUT : ''}${process.env.BET || ''}] 勝 ${p(w / n)} 剩血 ${p(hp / (w || 1))}　回合 ${len[n >> 1]}（${len[Math.floor(n * .1)]}～${len[Math.floor(n * .9)]}）　每場：合體技 ${(st.bond / n).toFixed(1)} 聯手 ${((st.pair - st.bond) / n).toFixed(1)} 5連 ${(st.five / n).toFixed(1)} 換手 ${((st.thief || 0) / n).toFixed(1)} 守欄 ${(st.post / n).toFixed(1)}　沒中 ${p(st.miss / T)} 空格 ${p(st.hole / T)}　${((Date.now() - t0) / 1000).toFixed(0)}s`);
