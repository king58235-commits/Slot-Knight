/* 介面與演出。規則一律問引擎 E，這裡不算任何傷害。 */
(() => {
  const TEST = /[?&]test\b/.test(location.search);           // ?test：不出聲、不等待、不寫入設定
  const QUIET = TEST || /[?&]quiet\b/.test(location.search);  // ?quiet：不出聲、不寫入設定，但照常演出
  const $ = s => document.querySelector(s), { SYM, RELIC, ENEMY, TRAIT, RULE, EVENT } = E;
  const mem = {};                                                      // 測試模式的存檔只放在記憶體，不讀也不寫玩家的紀錄
  const saved = { get: () => QUIET ? mem.run : store.get('run'), set: v => { mem.run = v; store.set('run', v); } };
  const store = { get: k => { try { return localStorage.getItem('slot3_' + k); } catch (e) { return null; } }, set: (k, v) => { if (!QUIET) try { localStorage.setItem('slot3_' + k, v); } catch (e) {} } };
  const opt = { spd: +(store.get('spd') || 1), shake: store.get('shake') !== '0' };
  Snd.on = store.get('snd') !== '0';
  let S = null, held = [0, 0, 0, 0, 0].map(() => false), busy = false, skip = false, CH = 128, scene = 'title', seq = 0;

  const rate = () => TEST ? 1e6 : opt.spd * (skip ? 5 : 1);
  const wait = ms => new Promise(r => TEST ? queueMicrotask(r) : setTimeout(r, ms / rate()));
  const anim = (el, kf, o) => { if (TEST || !el) return null; return el.animate(kf, { ...o, duration: Math.max(1, o.duration / rate()) }); };

  /* ===== 骨架 ===== */
  /* 左 428px 固定給女騎士（不在 #shake 裡，畫面震動時她不動），右邊是敵人、五塊石板、小魔王、盾裡的收藏 */
  $('#stage').innerHTML = `<div id="shake"><div id="wall"></div>
    <div id="foe"><div id="fname"><h2></h2></div><div id="ehp"><div class="bar"><u></u><s></s><em></em></div><div class="bdg"></div></div><div id="body" class="idle"></div><div id="intent"></div><div id="note"></div></div>
    <div id="odds"><h3>相鄰同樣的</h3><table class="odds" id="od"></table></div>
    <div id="pre"></div>
    <div id="mach"><div id="reels">${[0, 1, 2, 3, 4].map(i => `<div class="reel" data-i="${i}"><div class="win"><div class="strip"></div></div></div>`).join('')}</div><div id="wires"></div>
      <div class="holds">${[0, 1, 2, 3, 4].map(i => `<button class="hold" data-i="${i}">${i + 1} 留著</button>`).join('')}</div></div>
    <div id="lord" data-f="n"><div class="lf">${ART.lord()}</div><i>魔王（你）</i><div id="lsay"></div></div>
    <div id="act"><button class="btn" id="bSpin"></button><button class="btn" id="bGo">出招 <kbd>Enter</kbd></button></div></div>
    <div id="pool"><h3>盾裡<span id="pn"></span></h3><div class="plist" id="pl"></div></div>
    <div id="kside"><div id="knight" class="idle" data-f="n"></div><div class="rl" id="rl"></div><div id="khud"><div id="ksay"></div><div id="coach"></div><div id="me"><div class="bdg"></div><div class="bar"><u></u><s></s><em></em></div></div></div></div>
    <div id="top"><b>盾裡住著魔王</b><div id="path"></div><div id="gold"></div><button class="tbtn" id="tSpd"></button><button class="tbtn" id="tShk">震動</button><button class="tbtn" id="tSnd">音效</button></div>
    <div id="ov"></div><div id="red"></div><div id="ban"></div><canvas id="fx" width="1280" height="720"></canvas><div id="tip"></div>`;
  const reels = [...document.querySelectorAll('.reel')], holds = [...document.querySelectorAll('.hold')], strip = i => reels[i].querySelector('.strip');
  let scale = 1;
  const fit = () => { scale = Math.min(innerWidth / 1280, innerHeight / 720); $('#stage').style.transform = `scale(${scale}) translate(-50%,-50%)`; };
  addEventListener('resize', fit); fit();

  /* ===== 粒子、震動、飛字 ===== */
  const cx = $('#fx').getContext('2d'); let P = [], raf = 0;
  function burst(x, y, n, col, sp = 9) { if (TEST) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (.4 + Math.random()); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, r: 4 + Math.random() * 8, l: 1, c: Array.isArray(col) ? col[i % col.length] : col }); } if (!raf) raf = requestAnimationFrame(tickFx); }
  let last = 0;
  function tickFx(t) {
    const k = Math.min(3, (t - (last || t)) / 16.7 || 1); last = t; cx.clearRect(0, 0, 1280, 720);
    P = P.filter(p => (p.l -= .035 * k) > 0);
    for (const p of P) { p.x += p.vx * k; p.y += p.vy * k; p.vy += .55 * k; const s = p.r * Math.min(1, p.l * 1.6); cx.fillStyle = '#1b1a30'; cx.fillRect(p.x - s / 2 - 2, p.y - s / 2 - 2, s + 4, s + 4); cx.fillStyle = p.c; cx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
    if (P.length) raf = requestAnimationFrame(tickFx); else { raf = 0; last = 0; }
  }
  function shake(a, d = 260) { if (!opt.shake || a < 1) return; const kf = [{ transform: 'none' }]; for (let i = 0; i < 7; i++) { const m = a * (1 - i / 7) * (i % 2 ? -1 : 1); kf.push({ transform: `translate(${m}px,${(Math.random() - .5) * a * (1 - i / 7)}px)` }); } kf.push({ transform: 'none' }); anim($('#shake'), kf, { duration: d }); }
  function fly(x, y, txt, col, size = 34) {
    if (TEST) return; const e = document.createElement('div'); e.className = 'fly'; e.textContent = txt; e.style.cssText = `left:${x}px;top:${y}px;color:${col};font-size:${size}px`; $('#stage').append(e);
    const a = e.animate([{ transform: 'translate(-50%,-50%) scale(1.7)' }, { transform: 'translate(-50%,-50%) scale(1)', offset: .15 }, { transform: 'translate(-50%,-90%) scale(1)', offset: .65 }, { transform: 'translate(-50%,-150%) scale(.9)', opacity: 0 }], { duration: 850 / Math.min(3, rate()) }); a.onfinish = () => e.remove();
  }
  async function banner(txt, ms = 620, col = 'var(--mus)') { const b = $('#ban'); b.textContent = txt; b.style.color = col; anim(b, [{ opacity: 1, transform: 'scale(2)' }, { opacity: 1, transform: 'scale(1)', offset: .18 }, { opacity: 1, transform: 'scale(1)', offset: .8 }, { opacity: 0, transform: 'scale(1)' }], { duration: ms }); await wait(ms * .7); }
  const CW = 132.2, cellX = i => 460 + 14 + i * CW + 61, CELLY = 378 + 103, FOE = { x: 800, y: 205 }, KN = { x: 222, y: 350 };

  /* ===== 女騎士的動作 ===== */
  $('#knight').innerHTML = ART.knight(); document.body.classList.toggle('pic', !!IMG.k_idle); for (const k in IMG) if (/^(u_|bg)/.test(k)) document.documentElement.style.setProperty('--' + k.replace('bg', 'pz'), `url(${IMG[k]})`);
  const isEv = () => !!(S && S.battle && S.battle.ev), PIC = !!IMG.k_idle;
  function face(f) { $('#knight').dataset.f = PIC ? f : { f: 'w', g: 'n', o: 'h', d: 'h' }[f] || f; }   // 換姿勢直接切：淡入淡出會讓兩張圖疊成兩面盾、四條腿
  /* 衣服破損：看畫面上的血量，挨打那一下才破；同一場裡補血也不會突然修好（keep） */
  const worn = (hp, keep) => { const c = $('#knight').classList; c.toggle('low', hp <= S.maxHp * .3 || !!keep && c.contains('low')); };
  const calm = () => { const B = S.battle, c = B && B.phase === 'choose'; face(c && (isEv() ? E.evScore(S, B.cells).tier > 1 : E.resolve(S, B.cells).best >= 3) ? 'f' : B && B.over > 0 ? 'o' : $('#knight').classList.contains('low') ? 'l' : 'n'); };
  function shoot(id, d = 20) {                                   // 符號從她的盾牌飛向敵人，約 135ms 到
    if (TEST) return; const e = document.createElement('div'), z = 74 + Math.min(1, d / 45) * 60, y = KN.y - 40; e.className = 'shot'; e.innerHTML = ART.icon(id); e.style.cssText = `width:${z}px;height:${z}px;left:${-z / 2}px;top:${-z / 2}px`; $('#stage').append(e);
    const a = e.animate([{ transform: `translate(380px,${y}px) scale(.5) rotate(-60deg)`, opacity: .4 }, { transform: `translate(${FOE.x}px,${FOE.y}px) scale(1) rotate(30deg)`, opacity: 1, offset: .75 }, { transform: `translate(${FOE.x + 26}px,${FOE.y}px) scale(1.25) rotate(40deg)`, opacity: 0 }], { duration: 180 / rate(), easing: 'ease-in' }); a.onfinish = () => e.remove();
  }
  function kHurt(n) { face('h'); const b = $('#knight'); b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 80); burst(KN.x, KN.y, 6 + Math.min(12, n), ['#ff5a4a', '#fff'], 8); }

  /* ===== 對話：她在左欄，魔王在石板右邊 ===== */
  let sayT = 0, lastSay = null;
  function hush() { clearTimeout(sayT); $('#ksay').innerHTML = ''; $('#lsay').textContent = ''; }
  function say(set, lord, ms = 3600) {
    if (!set) return; const c = set.length > 1 ? set.filter(x => x !== lastSay) : set, [k, m] = lastSay = c[Math.floor(Math.random() * c.length)];
    hush(); $('#ksay').innerHTML = k ? `<p>${k}</p>` : ''; $('#lsay').textContent = m; if (lord) mood(lord);
    if (m) anim($('#lsay'), [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160 });
    sayT = setTimeout(() => { hush(); mood('n'); }, ms);
  }
  const road = n => { hush(); $('#ksay').innerHTML = (TALK.road[n] || []).map(([w, t]) => `<p class="${w}">${t}</p>`).join(''); };
  const mood = f => { $('#lord').dataset.f = f; };                 // n 平常、l 得意、d 喝血、w 擔心

  const CHAP = z => `第${['一', '二', '三'][z]}章`;

  /* ===== 畫面更新 ===== */
  const bar = (el, v, m, txt) => { const p = Math.max(0, v / m); el.querySelector('s').style.transform = el.querySelector('u').style.transform = `scaleX(${p})`; el.querySelector('em').textContent = txt; el.classList.toggle('low', p <= .3); };
  const symCell = c => { const B = S.battle; if (!c) return `<div class="cell empty"></div>`; if (c === 'stone') return `<div class="cell stone">${ART.icon('stone')}<u>石化</u></div>`; const id = B.intent.rule === 'coin' && c.id === 'coin' ? 'skull' : c.id; return `<div class="cell ${SYM[id].kind}">${ART.icon(id)}<u>${SYM[id].name}</u></div>`; };
  function top() {
    const at = E.place(S.step), z = at.z;
    $('#path').innerHTML = `<b>${CHAP(z)}</b>` + E.PLAN.slice(at.a, at.a + at.n).map((p, i) => { const b = p.d[0][0] === 'b'; return `<i class="${i < at.i ? 'done' : i === at.i ? 'now' : ''} ${b ? 'boss' : ''}">${b ? '王' : i + 1}</i>`; }).join('');
    if ($('#stage').className !== 'z' + z) { $('#stage').className = 'z' + z; $('#wall').innerHTML = ART.scene(z); }
    $('#gold').innerHTML = ART.icon('coin') + S.gold; opts();
  }
  function opts() { $('#tSpd').textContent = `速度 ×${opt.spd}`; $('#tSnd').classList.toggle('off', !Snd.on); $('#tShk').classList.toggle('off', !opt.shake); }
  function side() {
    const B = S.battle, bag = B ? B.bag : S.pool, c = {}; bag.forEach(x => c[x.id] = (c[x.id] || 0) + 1);
    const stolen = {}; if (B) B.stolen.forEach(x => stolen[x.id] = (stolen[x.id] || 0) + 1);
    const ids = Object.keys(SYM).filter(k => c[k] || stolen[k]);
    $('#pn').textContent = bag.length;
    $('#pl').className = 'plist' + (ids.length > 12 ? ' many' : ''); $('#pl').innerHTML = ids.map(k => `<div class="pi ${c[k] ? '' : 'gone'}" data-tip="s:${k}">${ART.icon(k)}<i>×</i>${c[k] || 0}</div>`).join('');
    $('#rl').innerHTML = S.relics.map(r => `<div class="seal" data-tip="r:${r}">${ART.seal(r, RELIC[r].ch)}</div>`).join('') ;
    $('#od').innerHTML = [2, 3, 4, 5].map(n => `<tr data-n="${n}"><td>${n} 連</td><td>×${E.runMult(S, n)}</td></tr>`).join('');
  }
  function mine(s) { worn(s.hp, scene === 'battle');
    bar($('#me .bar'), s.hp, S.maxHp, `生命 ${s.hp} / ${S.maxHp}`); $('#gold').innerHTML = ART.icon('coin') + s.gold;
    $('#me .bdg').innerHTML = (s.block ? `<span class="b-block"><small>格擋</small>${s.block}</span>` : '') + (s.thorns ? `<span class="b-thorn"><small>反彈</small>${s.thorns}</span>` : '');
  }
  function vitals(s = E.snap(S)) {
    const e = S.battle.enemy; if (e) bar($('#ehp .bar'), s.ehp, e.max, `${s.ehp} / ${e.max}`);
    mine(s);
    $('#ehp .bdg').innerHTML = (s.eblock ? `<span class="b-block"><small>格擋</small>${s.eblock}</span>` : '') + (s.epoison ? `<span class="b-poison"><small>中毒</small>${s.epoison}</span>` : '') + (s.estr ? `<span class="b-str"><small>力量</small>+${s.estr}</span>` : '');
  }
  function evPanel(sc) {
    const ev = EVENT[S.battle.ev], t = sc ? sc.tier : -1;
    $('#intent').innerHTML = ''; $('#note').innerHTML = `<div class="ln" style="margin-bottom:5px">${ev.desc}</div>${ev.tiers.map((x, i) => `<div class="tier ${t === i + 1 ? 'on' : ''}"><b>${x.n} ${ev.unit}</b><span style="text-align:right">${x.lab}</span></div>`).join('')}<div class="tier bad ${t === 0 ? 'on' : ''}"><b>不到 ${ev.tiers[0].n}</b><span style="text-align:right">${ev.fail.lab}</span></div>`;
  }
  function intent(done = 0) {
    if (isEv()) return evPanel();
    const it = S.battle.intent, L = [];
    if (it.block) L.push(`獲得 ${it.block} 格擋`); if (it.str) L.push(`攻擊力永久 +${it.str}`);
    if (it.slime) L.push(`往盾裡塞 ${it.slime} 團黏液`); if (it.steal) L.push('偷走盾裡一件收藏（打贏歸還）'); if (it.jam) L.push(`把第 ${it.jamReel + 1} 格石化一回合`);
    if (it.heat) L.push('聖歌：這回合重丟少 1 次'); if (it.reflect) L.push('鏡反：3 連以上的傷害，一半彈回給她');
    const B = S.battle; if (B.trait) L.push(`${TRAIT[B.trait].name}：${TRAIT[B.trait].desc}`); if (B.turn > E.CFG.tired) L.push('拖太久了：牠每回合攻擊力 +1');
    const p = it.brk ? Math.min(1, done / it.brk) : 0;
    const main = it.atk ? `即將攻擊 <b>${it.atk}${it.n > 1 ? ` × ${it.n}` : ''}</b>` : L.shift() || '沒有動作';                // 頭頂只放最重要的一件事，其餘放右上說明
    $('#intent').innerHTML = `<span>${main}</span>${it.brk ? `<div id="brk" class="${p >= 1 ? 'ok' : ''}"><s style="transform:scaleX(${p})"></s><em>${p >= 1 ? '會打斷！' : `打斷 ${done} / ${it.brk}`}</em></div>` : ''}`;
    $('#note').innerHTML = `${L.map(x => `<div class="ln">${x}</div>`).join('')}${it.rule ? `<div class="rule"><b>${RULE[it.rule].name}</b>　${RULE[it.rule].desc}</div>` : ''}`;
  }
  const lit = n => document.querySelectorAll('#od tr').forEach(t => t.classList.toggle('on', +t.dataset.n === n));   // 倍率表亮出目前最長的連線
  function preview() {
    const B = S.battle, el = $('#pre'); $('#wires').innerHTML = ''; lit(0);
    if (B.phase !== 'choose') { el.innerHTML = ''; return; }
    const r = E.resolve(S, B.cells), out = [], open = [0, 1, 2, 3, 4].filter(i => !held[i] && i !== B.jam), can = open.length === 1 && (B.free > 0 || E.canOver(S));
    if (isEv()) {
      const ev = EVENT[B.ev], sc = E.evScore(S, B.cells), q = can && E.evReach(S, open[0]);
      el.innerHTML = `<span style="background:${sc.tier ? '#a9e6b3' : '#ffb9b0'}">${sc.v}<small>${ev.unit}</small></span>` + (q ? `<span class="hint">重丟第 ${open[0] + 1} 格，<b>${Math.round(q.p * 100)}%</b>${ev.tiers[q.tier - 1].lab}</span>` : '');
      if (B.ev === 'bridge') for (const g of r.groups) if (g.len >= 2) wire(g, true);
      return evPanel(sc);
    }
    lit(r.best);
    const add = (v, n, c) => { if (v) out.push(`<span style="background:${c}"><small>${n}</small>${v}</span>`); };
    add(r.dmg, '傷害', '#ffb9b0'); add(r.block, '格擋', '#bfe0ff'); add(r.heal, '回復', '#c9f0cf'); add(r.poison, '中毒', '#e2ccff'); add(r.gold, '金幣', '#ffe48f'); add(r.thorn, '反彈', '#cdf0cf'); add(r.respin, '下回合重丟', '#e6f7a8'); add(r.self, '自傷', '#d3d6e2');
    if (r.jug) out.push('<span class="hint">五格全不同　全部 ×2</span>');
    if (can) { const q = E.reach(S, open[0]); if (q) out.push(`<span class="hint">重丟第 ${open[0] + 1} 格，<b>${Math.round(q.p * 100)}%</b>湊成${SYM[q.id].name} ${q.len} 連</span>`); }
    el.innerHTML = out.join('');
    for (const g of r.groups) if (g.len >= 2) wire(g);
    intent(r.dmg);
  }
  function wire(g, plain) { const m = Math.max(...g.cells.map(c => c.m)); $('#wires').insertAdjacentHTML('beforeend', `<div class="wire" data-s="${g.start}" style="left:${14 + g.start * CW + 8}px;width:${g.len * CW - 25}px"><b>${g.len} 連${plain ? '' : ` ×${g.mult}`}</b></div>`); return m; }
  function controls() {
    const B = S.battle, ch = B.phase === 'choose' && !busy, rd = B.phase === 'ready' && !busy, sp = $('#bSpin');
    holds.forEach((h, i) => { h.disabled = !ch || i === B.jam; h.classList.toggle('on', held[i]); h.textContent = i === B.jam ? '石化' : held[i] ? `${i + 1} 已留` : `${i + 1} 留著`; reels[i].classList.toggle('held', held[i]); });
    const over = B.phase === 'choose' && B.free <= 0; sp.classList.toggle('over', over);
    const n = [0, 1, 2, 3, 4].filter(i => !held[i] && i !== B.jam).length;
    sp.innerHTML = B.phase === 'ready' || B.phase === 'busy' ? '丟出力量 <kbd>空白</kbd>' : over ? `餵血重丟　生命 −${E.overCost(S)} <kbd>R</kbd>` : `重丟 ${n} 格（剩 ${B.free} 次）<kbd>空白</kbd>`;
    sp.disabled = !(rd || ch && n && (B.free > 0 || E.canOver(S))); $('#bGo').disabled = !(ch || isEv() && rd);
    $('#bGo').innerHTML = isEv() ? (B.phase === 'ready' ? '繞過去 <kbd>Enter</kbd>' : '就這樣 <kbd>Enter</kbd>') : '出招 <kbd>Enter</kbd>';
  }
  function coach(t) { $('#coach').innerHTML = t || ''; }
  function teach() {
    const B = S.battle; let t = '';
    if (isEv()) return coach(B.phase === 'ready' ? '按<b>空白鍵</b>試試看，或按 <b>Enter</b> 繞過去，什麼都不會發生。' : B.free > 0 ? '可以留住幾格再重丟，只算最後的結果。' : '重丟用完了。按 <b>Enter</b> 決定，或按 <b>R</b> 餵血。');
    if (S.step === 0) {
      if (B.turn === 1) t = B.phase === 'ready' ? '按<b>空白鍵</b>，把你的力量丟給她。你也不知道會丟出什麼。' : B.pulls === 1 ? (held.some(Boolean) ? '留好了！再按<b>空白鍵</b>，只會重丟其他格子。' : '前兩格都是劍。按 <b>1</b>、<b>2</b> 把它們留著。') : '<b>相鄰</b>又一樣的會加倍，3 連就是 ×2。滿意了就按 <b>Enter</b>，讓她出招。';
      else if (B.turn === 2) t = '看敵人的預告：傷害湊到<b>打斷</b>的數字，這招就會取消。';
      else if (B.turn === 3) t = '它要重擊了。湊<b>盾</b>擋下來，或是搶先打倒它。';
    }
    if (!t && B.phase === 'choose' && B.free <= 0 && !B.over && !store.get('over')) t = '免費重丟用完了。可以出招，或按 <b>R</b> 餵血：扣她的生命再丟一次，每次更貴。';
    if (!t && B.jam >= 0 && B.phase === 'ready') t = `第 <b>${B.jam + 1}</b> 格被石化，這回合不能用。`;
    coach(t);
  }
  function battleAll() { top(); side(); vitals(); calm(); if (S.battle.phase !== 'choose') { intent(); $('#pre').innerHTML = ''; $('#wires').innerHTML = ''; } else preview(); controls(); teach(); }

  /* ===== 轉輪 ===== */
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  function setReel(i, c) { reels[i].classList.remove('spin'); const s = strip(i); s.style.transform = ''; s.innerHTML = symCell(c); }
  function startReel(i) { const a = [0, 1, 2, 3, 4].map(() => rnd(S.battle.bag)); a.push(a[0]); strip(i).innerHTML = a.map(symCell).join(''); strip(i).style.animationDuration = `${.24 / Math.min(3, opt.spd)}s`; reels[i].classList.add('spin'); }
  function stopReel(i, k) {
    const c = S.battle.cells[i]; reels[i].classList.remove('spin'); const s = strip(i);
    s.innerHTML = [rnd(S.battle.bag), c, rnd(S.battle.bag), rnd(S.battle.bag)].map(symCell).join(''); s.style.transform = `translateY(${-CH}px)`;
    anim(s, [{ transform: `translateY(${-CH * 3}px)` }, { transform: `translateY(${-CH + 20}px)`, offset: .55 }, { transform: `translateY(${-CH - 6}px)`, offset: .8 }, { transform: `translateY(${-CH}px)` }], { duration: 190, easing: 'ease-out' });
    Snd.stop(k); anim($('#mach'), [{ transform: 'translateY(4px)' }, { transform: 'none' }], { duration: 90 });
  }
  async function spin(idx) {
    const B = S.battle; $('#wires').innerHTML = ''; $('#pre').innerHTML = '';
    Snd.lever(); calm(); anim($('#lord .lf'), [{ transform: 'none' }, { transform: 'translateX(10px) rotate(8deg) scale(.95)', offset: .3 }, { transform: 'translateX(-16px) rotate(-10deg) scale(1.08)', offset: .55 }, { transform: 'none' }], { duration: 420 });
    if (B.jam >= 0) setReel(B.jam, 'stone');
    idx.forEach(startReel); await wait(330);
    for (let k = 0; k < idx.length; k++) {
      const i = idx[k];
      if (k === idx.length - 1) {                                // 最後一格：聽牌就放慢，連線越長拖越久
        const ev = isEv() && E.evReach(S, i); if (ev && (ev.tier > 1 || ev.p < .5)) { const ms = [0, 350, 600, 1100][ev.tier]; $('#pre').innerHTML = `<span class="tp">就差一格！${EVENT[B.ev].tiers[ev.tier - 1].lab}　${Math.round(ev.p * 100)}%</span>`; Snd.riser(ev.tier + 2, ms / 1000 / opt.spd); shake(ev.tier, ms); await wait(ms); Snd.stopRiser(); }
        const q = !isEv() && E.reach(S, i);
        if (q) { const ms = [0, 0, 0, 480, 850, 1250][q.len]; $('#pre').innerHTML = `<span class="tp">就差一格！${SYM[q.id].name} ${q.len} 連　${Math.round(q.p * 100)}%</span>`; Snd.riser(q.len, ms / 1000 / opt.spd); shake(q.len - 1, ms); await wait(ms); Snd.stopRiser(); }
      }
      stopReel(i, k + (5 - idx.length)); await wait(k === idx.length - 1 ? 210 : 105);
    }
    if (isEv()) { const t = E.evScore(S, B.cells).tier; if (t) { Snd.group(t + 1); face('f'); } return; }
    const r = E.resolve(S, B.cells); if (r.best >= 4) say(r.best === 5 ? TALK.run5 : TALK.run4, 'l'); else if (r.best <= 1 && B.free <= 0 && !B.over && Math.random() < .5) say(TALK.bust);
    if (r.best >= 3) { face('f'); Snd.group(r.best); shake(r.best * 1.5, 200); const g = r.groups.find(g => g.len === r.best); for (const c of g.cells) burst(cellX(c.i), CELLY, 5 + r.best, ['#fff', '#f2b632', '#ff5a4a'], 7); if (r.best >= 4) await banner(r.best === 5 ? '五連！！' : '四連！', 700); }
  }

  /* ===== 操作 ===== */
  async function guard(f) { if (busy) { skip = true; return; } busy = true; skip = false; const my = seq; controls(); try { await f(); } finally { if (my === seq) { busy = false; skip = false; if (scene === 'battle') battleAll(); } } }
  function doPull() { return guard(async () => { held = held.map(() => false); const idx = E.pull(S); coach(''); if (idx) await spin(idx); }); }
  function doSpin(over) {
    const B = S.battle; if (busy) { skip = true; return; }
    if (B.phase === 'ready') return doPull(); if (B.phase !== 'choose') return;
    if (B.free <= 0 && !over) { Snd.no(); anim($('#bGo'), [{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 160 }); return; }
    if (B.free > 0 && over) return doSpin(false);
    return guard(async () => {
      const o = E.respin(S, held, over); if (!o) { Snd.no(); return; }
      if (o.paid) { store.set('over', 1); Snd.over(); vitals(); face('o'); say(TALK.over, 'd'); fly(KN.x, KN.y - 60, `−${o.paid}`, '#ff8a7d', 40); burst(KN.x + 40, KN.y + 40, 14, ['#ff5a4a', '#ffc928', '#fff'], 8); shake(6); }
      else vitals();
      await spin(o.idx);
    });
  }
  function toggle(i) { const B = S.battle; if (busy || B.phase !== 'choose' || i === B.jam) return; held[i] = !held[i]; held[i] ? Snd.hold() : Snd.unhold(); anim(reels[i], [{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 110 }); preview(); controls(); teach(); }

  async function hitFoe(d) {
    const b = $('#body'), p = Math.min(1, d / 45); Snd.hit(d); b.classList.add('flash');
    burst(FOE.x + (Math.random() - .5) * 60, FOE.y + (Math.random() - .5) * 50, 6 + Math.round(p * 16), ['#fff', '#ffc928', '#ff5a4a'], 7 + p * 9); fly(FOE.x + (Math.random() - .5) * 90, FOE.y - 20 - Math.random() * 50, d, '#fff', 34 + p * 44);
    const a = 6 + p * 22; anim(b, [0, 1, 2, 3, 4, 5].map(i => ({ transform: `translateX(${a * (i % 2 ? -1 : 1) * (1 - i / 5)}px) scale(${1 + .1 * p * (1 - i / 5)},${1 - .1 * p * (1 - i / 5)})` })), { duration: 170 + p * 170 });
    shake(p * 13, 200); await wait(55 + p * 130); b.classList.remove('flash');              // 打擊停頓：傷害越大停越久
  }
  function doGo() {
    if (busy) { skip = true; return; } if (isEv()) return evGo(); if (S.battle.phase !== 'choose') return;
    return guard(async () => {
      const it = S.battle.intent, out = E.settle(S); held = held.map(() => false); $('#pre').innerHTML = ''; coach(''); let k = 0;
      const did = f => out.log.some(e => e.t === 'cell' && e.c[f]); if (did('dmg') || did('poison')) face('a'); else if (did('block')) face('g');   // 整段出招只換一次姿勢
      for (const ev of out.log) {
        const c = ev.c, x = c ? cellX(c.i) : 0;
        if (ev.t === 'jug') { Snd.group(5); await banner('五格全不同！全部 ×2', 600); }
        else if (ev.t === 'group') { Snd.group(ev.g.len); const w = document.querySelector(`.wire[data-s="${ev.g.start}"]`); anim(w, [{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 200 }); await wait(90); }
        else if (ev.t === 'cell') {
          if (!c.id || !(c.dmg || c.block || c.gold || c.heal || c.poison || c.respin)) continue;
          anim(reels[c.i], [{ transform: 'translateY(0)' }, { transform: 'translateY(-16px) scale(1.07)', offset: .35 }, { transform: 'none' }], { duration: 230 }); Snd.pop(k++);
          if (c.dmg) { shoot(c.src, c.dmg); await wait(135); vitals(ev.s); if (it.brk) intent(ev.s.brkDone); await hitFoe(c.dmg); }
          if (c.block) { Snd.block(); fly(x, CELLY - 30, `+${c.block}`, '#8cc8ff'); } if (c.gold) { Snd.coin(); fly(x, CELLY - 30, `+${c.gold}`, '#ffd23a'); burst(x, CELLY, 6, '#ffc928', 6); } if (c.heal) { Snd.heal(); fly(x, CELLY - 30, `+${c.heal}`, '#8df09a'); } if (c.poison) { Snd.poison(); shoot('poison', 8); fly(FOE.x, FOE.y, `毒 +${c.poison}`, '#d9b8ff'); } if (c.respin) fly(x, CELLY - 30, `重丟 +${c.respin}`, '#d6f55a', 26); if (c.self) { fly(KN.x, KN.y - 40, `−${c.self}`, '#ff8a7d'); }
          vitals(ev.s); await wait(c.dmg ? 60 : 130);
        }
        else if (ev.t === 'heal') { Snd.heal(); fly(KN.x, KN.y - 40, `+${ev.v}`, '#8df09a'); vitals(ev.s); await wait(200); }
        else if (ev.t === 'poison') { Snd.poison(); fly(FOE.x, FOE.y, ev.v, '#d9b8ff', 44); burst(FOE.x, FOE.y, 8, '#8f4bd8'); vitals(ev.s); await wait(330); }
        else if (ev.t === 'break') { Snd.brk(); shake(9); burst(1120, 150, 20, ['#fff', '#55c26a', '#ffc928'], 10); if (Math.random() < .6) say(TALK.brk, 'l'); await banner('打斷！', 720, '#7bea90'); }
        else if (ev.t === 'act') await wait(150);
        else if (ev.t === 'attack' || ev.t === 'reflect') {
          if (ev.t === 'reflect') await banner('鏡反', 420, '#6fe3ff');
          const real = ev.d - ev.b; anim($('#body'), [{ transform: 'none' }, { transform: 'translateX(26px) scale(1.06)', offset: .3 }, { transform: 'translateX(-104px) scale(1.1)', offset: .55 }, { transform: 'none' }], { duration: 330 }); await wait(170);
          vitals(ev.s); if (ev.b) { if (real <= 0) face('g'); Snd.block(); fly(KN.x + 90, KN.y + 50, `擋 ${ev.b}`, '#8cc8ff', 28); }
          if (real > 0) { if (ev.s.hp > 0 && ev.s.hp <= S.maxHp * .3 && !S.battle.saidLow) { S.battle.saidLow = 1; say(TALK.low, 'w'); } else if (real >= 9) say(TALK.hurt, 'w'); kHurt(real); Snd.hurt(); shake(6 + Math.min(18, real)); anim($('#red'), [{ opacity: Math.min(.55, .15 + real / 40) }, { opacity: 0 }], { duration: 260 }); fly(KN.x, KN.y - 50, `−${real}`, '#ff8a7d', 36 + Math.min(24, real)); }
          await wait(real > 0 ? 260 : 190);
        }
        else if (ev.t === 'thorns') { vitals(ev.s); await hitFoe(ev.v); }
        else if (ev.t === 'eblock') { Snd.block(); fly(FOE.x, FOE.y, `格擋 +${ev.v}`, '#8cc8ff', 30); vitals(ev.s); await wait(260); }
        else if (ev.t === 'estr') { Snd.warn(); fly(FOE.x, FOE.y, `力量 +${ev.v}`, '#ff8a7d', 30); vitals(ev.s); await wait(300); }
        else if (ev.t === 'slime') { Snd.poison(); fly(850, 660, `黏液 +${ev.v}`, '#c4ea84', 32); side(); await wait(380); }
        else if (ev.t === 'steal') { Snd.warn(); fly(850, 660, `${SYM[ev.id].name}被偷走`, '#ff8a7d', 30); side(); await wait(420); }
        else if (ev.t === 'jam') { Snd.warn(); setReel(ev.reel, 'stone'); shake(5); await wait(320); }
        else if (ev.t === 'angry') { Snd.warn(); shake(10); await banner(ev.text, 900, '#ff8a7d'); }
        else if (ev.t === 'win') { vitals(ev.s); say(TALK.win, 'l', 5000); const b = $('#body'); b.classList.add('flash'); Snd.hit(60); shake(20, 420); await wait(260); burst(FOE.x, FOE.y, 50, ['#fff', '#ffc928', '#ff5a4a', '#6fe3ff'], 17); Snd.win(); face('w'); anim(b, [{ transform: 'scale(1.1)', opacity: 1 }, { transform: 'scale(1.5,.05)', opacity: 0 }], { duration: 260, fill: 'forwards' }); await banner(S.battle.enemy.tier === 'b' ? `${S.battle.enemy.name}倒下了！` : '擊破！', 800); }
        else if (ev.t === 'lose') { Snd.lose(); hush(); mood('w'); face('d'); await wait(900); }
      }
      if (out.end) { scene = 'after'; setTimeout(() => out.end === 'win' ? won() : over(false), 0); return; }
      reels.forEach((r, i) => i === S.battle.jam ? setReel(i, 'stone') : anim(strip(i), [{ opacity: 1 }, { opacity: .55 }], { duration: 120 }));
    });
  }

  function evGo() {
    const B = S.battle; if (B.phase === 'ready') { Snd.click(); scene = 'after'; return next(); } if (B.phase !== 'choose') return;
    return guard(async () => {
      const key = B.ev, n0 = S.hp, g0 = S.gold, o = E.finishEvent(S); held = held.map(() => false); coach(''); let k = 0;
      const dh = S.hp - n0, dg = S.gold - g0, act = { chest: i => shoot(B.cells[i].id, 14), bridge: () => {}, traveler: () => {}, statue: () => anim($('#body'), [{ transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 120 }) }[key];
      face(key === 'traveler' ? 'g' : key === 'statue' ? 'f' : 'a');
      if (key === 'bridge') { anim($('#body'), [{ transform: 'none' }, { transform: 'scale(.94)', offset: .2 }, { transform: 'scale(1.3) translateY(-14px)', offset: .75 }, { transform: 'none' }], { duration: 760 }); Snd.over(); await wait(760); }
      else for (let i = 0; i < 5; i++) { if (key === 'chest' && !['atk', 'risk'].includes(SYM[B.cells[i].id].kind) || key === 'traveler' && !['shield', 'thorn', 'heart'].includes(B.cells[i].id)) continue; anim(reels[i], [{ transform: 'none' }, { transform: 'translateY(-14px)', offset: .4 }, { transform: 'none' }], { duration: 200 }); act(i); Snd.pop(k++); if (key === 'chest') { await wait(130); Snd.hit(12); anim($('#body'), [{ transform: 'translateX(8px)' }, { transform: 'translateX(-6px)' }, { transform: 'none' }], { duration: 120 }); burst(FOE.x, FOE.y + 20, 6, ['#c9824a', '#fff'], 7); } await wait(150); }
      if (o.tier) { shake(3 * o.tier); Snd.win(); face('w'); burst(FOE.x, FOE.y, 14 * o.tier, ['#fff', '#ffc928', '#7bea90'], 10 + o.tier * 2); await banner(['', '還不錯！', '漂亮！', '完美！！'][o.tier], 760); }
      else { Snd.warn(); if (dh < 0) { Snd.hurt(); kHurt(-dh); shake(12); } await banner('失敗……', 700, '#ff8a7d'); }
      if (dh) fly(KN.x, KN.y - 40, (dh > 0 ? '+' : '−') + Math.abs(dh), dh > 0 ? '#8df09a' : '#ff8a7d', 44); if (dg) { Snd.coin(); fly(FOE.x, FOE.y, (dg > 0 ? '+' : '−') + Math.abs(dg), '#ffd23a', 44); }
      vitals(); await wait(520); scene = 'after'; setTimeout(() => evResult(key, o), 0);
    });
  }
  function evResult(key, o) {
    scene = 'evdone'; top(); const g = o.get, rm = g.remove && E.canRemove(S);
    const copy = () => g.copy ? choose('複製哪一件？', id => { E.addSym(S, id); next(); }, next, '不要了') : next();
    const go = () => {
      if (o.relics.length) { ov(`<h2>選一個道具</h2><div class="row">${o.relics.map((x, i) => relCard(x, i)).join('')}</div>`); return onPick(id => { S.relics.push(id); next(); }); }
      if (o.syms.length) { ov(`<h2>選一件收藏放進盾裡</h2><div class="row">${o.syms.map((x, i) => symCard(x, i)).join('')}</div><button class="btn skip" style="color:var(--ink)">都不要 <kbd>Esc</kbd></button>`); onPick(id => { E.addSym(S, id); next(); }); return $('.skip').onclick = next; }
      if (rm) return choose('讓石像帶走哪一件？', id => { E.removeSym(S, id); copy(); }, copy, '不要了');
      copy();
    };
    const more = o.relics.length || o.syms.length || rm || g.copy;
    ov(`<div style="width:220px;height:202px">${ART.enemy(key)}</div><h2>${EVENT[key].name}</h2><p>${o.t}${g.remove && !rm ? `<br>（盾裡只剩 ${E.CFG.minPool} 件，不能再丟了。）` : ''}</p><button class="btn pick" style="height:56px;font-size:22px;color:var(--ink)">${more ? '看看有什麼' : '繼續前進'} <kbd>空白</kbd></button>`); onPick(go);
  }

  /* ===== 場景 ===== */
  const ov = (html, full) => { const o = $('#ov'); if (html && !full) { side(); mine({ hp: S.hp, gold: S.gold }); coach(''); } o.innerHTML = html; o.className = html ? 'on' + (full ? ' ' + full : '') : ''; hideTip(); document.querySelectorAll('.fly').forEach(e => e.remove()); };
  const symCard = (id, i, extra = '', cls = '') => `<button class="card pick ${cls}" data-v="${id}"><span class="num">${i + 1}</span><span class="tag r${SYM[id].rar}">${['', '普通', '少見', '稀有'][SYM[id].rar]}</span>${ART.icon(id)}<h4>${SYM[id].name}</h4><div class="d">${SYM[id].desc}</div>${extra}</button>`;
  const relCard = (id, i, extra = '', cls = '') => `<button class="card pick ${cls}" data-v="${id}"><span class="num">${i + 1}</span><span class="tag ${RELIC[id].boon ? 'r3' : ''}">${RELIC[id].boon ? '魔王之力' : '道具'}</span><div class="seal">${ART.seal(id, RELIC[id].ch)}</div><h4>${RELIC[id].name}</h4><div class="d">${RELIC[id].desc}</div>${extra}</button>`;
  const price = n => `<div class="price">${ART.icon('coin')}${n}</div>`;
  const onPick = f => document.querySelectorAll('#ov .pick').forEach((b, i) => b.onclick = () => { if (!b.disabled) { Snd.click(); f(b.dataset.v, i, b); } });

  function title() {
    const old = E.load(saved.get() || ''), at = old && E.place(old.step);
    scene = 'title'; $('#stage').className = ''; hush(); ov(`<div class="hero big" data-f="a">${ART.knight('t')}</div><div class="txt"><div class="tl">${ART.lord('l')}</div><h1>盾裡住著魔王</h1><p>見習騎士領到一面沒人要的舊盾，裡面封印著魔王。<br>魔王就是你。陪她走到聖都，把契約解掉。</p><button class="btn pick" style="height:62px;font-size:26px;padding:0 44px;color:var(--ink)">${old ? `繼續　${CHAP(at.z)}第 ${at.i + 1} 站` : '開始'} <kbd>空白</kbd></button>${old ? '<button class="btn" id="bNew" style="height:44px;font-size:18px;color:var(--ink)">從頭開始</button>' : ''}</div>`, 'full split');
    onPick(() => old ? resume(old) : start()); if (old) $('#bNew').onclick = () => { Snd.click(); start(); };
  }
  function resume(o) { seq++; busy = false; S = o; top(); doorsUI(); }
  function start() { seq++; busy = false; const first = !store.get('seen'); S = E.newRun(TEST ? 7 : (Date.now() ^ Math.random() * 1e9) >>> 0, { tutorial: first }); enter(E.doors(S)[0]); }
  function stand() { worn(S.hp); calm(); const b = $('#body'); b.className = 'idle'; b.getAnimations().forEach(a => a.cancel()); }
  function enter(d) { hush(); mood('n');
    if (d.type === 'event') { E.startEvent(S, d.key); held = held.map(() => false); scene = 'battle'; ov(''); $('#foe').className = 'ev'; stand(); $('#body').className = ''; $('#body').innerHTML = ART.enemy(d.key); $('#fname h2').textContent = EVENT[d.key].name; for (let i = 0; i < 5; i++) setReel(i, rnd(S.battle.bag)); return battleAll(); }
    if (d.type === 'shop') return shop(E.shop(S)); if (d.type === 'rest') return rest();
    E.startBattle(S, d.key, d.trait); held = held.map(() => false); scene = 'battle'; ov('');
    $('#foe').className = (['boss', 'knight', 'goblin', 'griffin'].includes(d.key) ? 'tall' : '') + (d.trait ? ' elite' : ''); stand(); const b = $('#body'); b.innerHTML = ART.enemy(d.key); $('#fname h2').textContent = S.battle.enemy.name;
    for (let i = 0; i < 5; i++) setReel(i, rnd(S.battle.bag)); battleAll(); { const L = TALK.start[d.key]; say(d.trait ? TALK.elite[d.trait] : [L[Math.min(S.met[d.key], L.length) - 1]], 0, 5200); }   // 第二次遇到才說「又是你」 anim(b, [{ transform: 'translateY(-260px)' }, { transform: 'none', offset: .6 }, { transform: 'scale(1.12,.86)', offset: .75 }, { transform: 'none' }], { duration: 420 });
  }
  function next() { S.battle = null; S.step++; saved.set(E.save(S)); top(); doorsUI(); }      // 每到一站就存檔，中途關掉會回到這一站的選路
  function doorsUI() {
    scene = 'doors'; calm(); mood('n'); road(S.step); const ds = E.doors(S);
    const info = { shop: ['商店', '買收藏和道具，或花錢移除收藏。'], rest: ['營火', '回血、移除或複製一件收藏。'] }, nm = d => d.type === 'event' ? [EVENT[d.key].name, EVENT[d.key].desc] : d.key ? [(d.elite ? TRAIT[d.trait].name : '') + ENEMY[d.key].name, d.elite ? `${TRAIT[d.trait].desc}<br>打贏可以選一個道具` : ENEMY[d.key].note] : info[d.type], tag = d => d.elite ? '精英' : d.boss ? '頭目' : '', at = E.place(S.step);
    ov(`<h2 class="dh">${CHAP(at.z)}　${E.ZONE[at.z]}　${at.i < at.n - 1 ? `第 ${at.i + 1} 站` : '最後一站'}</h2><div class="row doors">${ds.map((d, i) => `<button class="card pick" style="width:248px;min-height:330px"><span class="num">${i + 1}</span>${tag(d) ? `<span class="tag el">${tag(d)}</span>` : d.type === 'event' ? '<span class="tag r2">事件</span>' : ''}<div style="height:22px"></div>${ART.enemy(d.key || d.type)}<h4>${nm(d)[0]}</h4><div class="d">${nm(d)[1]}</div></button>`).join('')}</div><p class="sv">已自動存檔，關掉也能從這一站繼續</p>`);
    onPick((v, i) => enter(ds[i]));
  }
  function won() {
    store.set('seen', 1); if (S.step === E.PLAN.length - 1) return over(true); if (S.battle.enemy.tier === 'b') return cleared();
    const w = E.reward(S); top(); scene = 'reward';
    const syms = () => { ov(`<h2>獲得 ${w.gold} 金幣　選一件收藏放進盾裡</h2><div class="row">${w.syms.map((x, i) => symCard(x, i)).join('')}</div><button class="btn skip" style="color:var(--ink)">不拿，改領 ${E.CFG.skipGold} 金幣 <kbd>Esc</kbd></button>`); onPick(id => { E.addSym(S, id); next(); }); $('.skip').onclick = () => { S.gold += E.CFG.skipGold; Snd.coin(); next(); }; };
    if (w.relics.length) { ov(`<h2>打贏精英！選一個道具</h2><div class="row">${w.relics.map((x, i) => relCard(x, i)).join('')}</div>`); onPick(id => { S.relics.push(id); syms(); }); } else syms();
  }
  /* 章節過關：先看一眼劇情，再選一個魔王之力 */
  function cleared() {
    const z = E.PLAN[S.step].z, c = TALK.clear[S.battle.key], w = E.clear(S); hush(); mood('l'); top(); scene = 'clear'; face('w'); Snd.win();
    ov(`<div style="width:220px;height:202px">${ART.enemy(S.battle.key)}</div><h2>${CHAP(z)} 結束　${c.t}</h2><p>${c.p}</p><p class="sv">她好好睡了一覺：生命上限 +${E.CFG.clearMax}，回復 ${w.heal} 生命。獲得 ${w.gold} 金幣。</p><button class="btn pick" style="height:56px;font-size:22px;color:var(--ink)">封印鬆動了 <kbd>空白</kbd></button>`);
    onPick(() => { ov(`<h2>你想起了一種力量　選一個</h2><div class="row">${w.boons.map((x, i) => relCard(x, i)).join('')}</div>`); onPick(id => { S.relics.push(id); next(); }); });
  }
  function choose(titleTxt, ok, back, bt = '返回') {
    const c = {}; S.pool.forEach(x => c[x.id] = (c[x.id] || 0) + 1);
    ov(`<h2>${titleTxt}</h2><div class="row" style="max-width:800px;gap:12px">${Object.keys(SYM).filter(k => c[k]).map(k => `<button class="card mini pick" data-v="${k}" data-tip="s:${k}">${ART.icon(k)}<b>×${c[k]}</b></button>`).join('')}</div><button class="btn skip" style="color:var(--ink)">${bt} <kbd>Esc</kbd></button>`); onPick(ok); $('.skip').onclick = back;
  }
  function rest() {
    scene = 'rest'; const h = Math.min(S.maxHp - S.hp, Math.round(S.maxHp * E.CFG.restHeal)), cr = E.canRemove(S);
    ov(`<h2>營火　三選一</h2><div class="row"><button class="card pick" ${h ? '' : 'disabled'}><span class="num">1</span><div style="height:20px"></div>${ART.icon('heart')}<h4>睡一覺</h4><div class="d">回復 ${h} 生命。</div></button><button class="card pick" ${cr ? '' : 'disabled'}><span class="num">2</span><div style="height:20px"></div>${ART.icon('bomb')}<h4>丟掉</h4><div class="d">${cr ? '移除一件，其他收藏更容易出現。' : `盾裡最少要有 ${E.CFG.minPool} 件。`}</div></button><button class="card pick"><span class="num">3</span><div style="height:20px"></div>${ART.icon('mirror')}<h4>複製</h4><div class="d">挑一件收藏，多拿一件一樣的。</div></button></div>`);
    onPick((v, i) => { if (i === 0) { S.hp += h; Snd.heal(); next(); } if (i === 1) choose('移除哪一件？', id => { E.removeSym(S, id); next(); }, rest); if (i === 2) choose('複製哪一件？', id => { E.addSym(S, id); next(); }, rest); });
  }
  function shop(sh) {
    scene = 'shop'; top(); const C = E.CFG, rp = E.removePrice(S), it = [];
    sh.syms.forEach((x, i) => it.push({ html: symCard(x.id, i, price(x.price), 'sm'), off: x.sold || S.gold < x.price, buy: () => { S.gold -= x.price; x.sold = 1; E.addSym(S, x.id); } }));
    sh.relics.forEach((x, i) => it.push({ html: relCard(x.id, i + 4, price(x.price), 'sm'), off: x.sold || S.gold < x.price, buy: () => { S.gold -= x.price; x.sold = 1; S.relics.push(x.id); } }));
    const n = it.length, svc = (ic, h, d, p) => `<button class="card pick sm"><span class="num">${it.length + 1}</span>${ART.icon(ic)}<h4>${h}</h4><div class="d">${d}</div>${price(p)}</button>`;
    it.push({ html: svc('bomb', '移除收藏', '丟掉一件不要的，每間店一次。', rp), off: sh.removed || S.gold < rp || !E.canRemove(S), rm: 1 });
    it.push({ html: svc('heart', '喝杯熱的', `回復 ${C.healAmount} 生命，每間店一次。`, C.healPrice), off: sh.healed || S.gold < C.healPrice || S.hp >= S.maxHp, buy: () => { S.gold -= C.healPrice; S.hp = Math.min(S.maxHp, S.hp + C.healAmount); sh.healed = 1; } });
    ov(`<h2>商店　還有 ${S.gold} 金幣</h2><div class="row" style="gap:12px;max-width:820px">${it.slice(0, 4).map(x => x.html).join('')}</div><div class="row" style="gap:12px;max-width:820px">${it.slice(4).map(x => x.html).join('')}</div><button class="btn skip" style="color:var(--ink)">離開 <kbd>Esc</kbd></button>`);
    document.querySelectorAll('#ov .pick').forEach((b, i) => { b.disabled = !!it[i].off; });
    onPick((v, i) => { if (it[i].rm) return choose('移除哪一件？', id => { E.removeSym(S, id); S.gold -= rp; S.removed++; sh.removed = 1; shop(sh); }, () => shop(sh)); it[i].buy(); Snd.coin(); shop(sh); });
    $('.skip').onclick = next;
  }
  function over(win) {
    scene = 'over'; saved.set(''); hush(); const at = E.place(S.step), s = S.stats, k = S.battle.key;
    ov(`<div class="hero" data-f="${win ? 'w' : 'h'}" id="endk">${ART.knight(win ? 'e' : 'd')}</div><div class="txt"><h1 style="font-size:60px">${win ? '契約解開了' : '她倒下了'}</h1><p>${win ? '盾牌空了，輕得有點不習慣。<br>「……你怎麼還在？」「本王行李多，搬家要時間。」' : `倒在${CHAP(at.z)}第 ${at.i + 1} 站，${S.battle.enemy.name}面前。<br>「喂，起來。本王可沒說要換人。」`}</p><div class="stats"><div><b>${s.maxHit}</b>最高單次傷害</div><div><b>${s.bestRun} 連</b>最長連線</div><div><b>${s.breaks}</b>打斷次數</div><div><b>${s.overs}</b>餵血次數</div></div><div class="row" style="gap:6px;max-width:800px">${S.pool.map(c => `<span data-tip="s:${c.id}" class="chip">${ART.icon(c.id, 'ics')}</span>`).join('')}</div><button class="btn pick" style="height:58px;font-size:24px;color:var(--ink)">${win ? '再走一趟' : '再站起來'} <kbd>空白</kbd></button></div>`, 'full split'); onPick(start);
  }

  /* ===== 輸入 ===== */
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; Snd.init();
    if (k === ' ' || k === 'Enter') e.preventDefault(); if (e.repeat) return;
    if (k === 'm' || k === 'M') return $('#tSnd').click();
    if (scene === 'battle') { if (k === ' ') doSpin(false); else if (k === 'Enter') doGo(); else if (k === 'r' || k === 'R') doSpin(true); else if (k >= '1' && k <= '5') toggle(+k - 1); return; }
    if (k === 'Escape') { const b = $('#ov .skip'); if (b) b.click(); return; }
    const ps = [...document.querySelectorAll('#ov .pick')]; if ((k === ' ' || k === 'Enter') && ps.length === 1) return ps[0].click(); if (k >= '1' && k <= '9' && ps[+k - 1]) ps[+k - 1].click();
  });
  addEventListener('pointerdown', () => Snd.init(), true);
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });
  reels.forEach((r, i) => { r.onclick = () => scene === 'battle' && (busy ? skip = true : toggle(i)); }); holds.forEach((h, i) => h.onclick = () => toggle(i));
  $('#bSpin').onclick = () => doSpin(S.battle.free <= 0); $('#lord').onclick = () => scene === 'battle' && doSpin(false); $('#bGo').onclick = doGo;
  $('#tSnd').onclick = () => { Snd.on = !Snd.on; store.set('snd', Snd.on ? 1 : 0); opts(); }; $('#tShk').onclick = () => { opt.shake = !opt.shake; store.set('shake', opt.shake ? 1 : 0); opts(); }; $('#tSpd').onclick = () => { opt.spd = opt.spd === 1 ? 1.5 : opt.spd === 1.5 ? 2 : 1; store.set('spd', opt.spd); opts(); };
  const tip = $('#tip'); function hideTip() { tip.style.display = 'none'; }
  document.addEventListener('mouseover', e => {
    let t = e.target.closest('[data-tip]'), key = t && t.dataset.tip; const r = e.target.closest('.reel');
    if (r && scene === 'battle' && !busy && S.battle.phase === 'choose') { const c = S.battle.cells[+r.dataset.i]; if (c) { t = r; key = 's:' + c.id; } }
    if (!key) return hideTip(); const [a, id] = key.split(':'), d = a === 's' ? SYM[id] : RELIC[id]; tip.innerHTML = `<b>${d.name}</b>${d.desc}`; tip.style.display = 'block';
    const q = t.getBoundingClientRect(), z = $('#stage').getBoundingClientRect(), x = (q.left - z.left) / scale, y = (q.top - z.top) / scale;
    tip.style.left = Math.min(1280 - 262, Math.max(8, x)) + 'px'; tip.style.top = (y > 130 ? y - tip.offsetHeight - 8 : y + q.height / scale + 8) + 'px';
  });

  if (QUIET) window.T = { get S() { return S; }, get scene() { return scene; }, get busy() { return busy; }, get held() { return held; }, start, title, resume, cleared, mem, enter, over, won, shop, rest, doorsUI, battleAll, setS: s => S = s };
  title();
})();
