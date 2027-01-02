/* 正式版合作的畫面：從 src/deep/ui.js 複製出來再加兩人同場、守欄、換位和合體技。規則一律問 G，這裡不算數值 */
(() => {
  const TEST = /[?&]test\b/.test(location.search), QUIET = TEST || /[?&]quiet\b/.test(location.search);
  const $ = s => document.querySelector(s), { SYM, ENEMY, PACK, CFG, ITEM, RELIC, TRAIT, RULE, EVENT, CORE, TWIST, MOVE: MIX } = G;
  const store = { get: k => { try { return localStorage.getItem('slot3mix_' + k); } catch (e) { return null; } }, set: (k, v) => { if (!QUIET) try { localStorage.setItem('slot3mix_' + k, v); } catch (e) {} } };
  const opt = { spd: +(store.get('spd') || 1), shake: store.get('shake') !== '0' }; Snd.on = store.get('snd') !== '0';
  let S = null, held = [false, false, false, false, false], pick = 1, busy = false, skip = false, scene = 'title', seq = 0, redraw = null;
  const mem = { run: '' }, saved = { get: () => QUIET ? mem.run : store.get('bet_run'), set: () => {} }, CHAP = z => `第${['一', '二', '三'][z]}章`;
  const rate = () => TEST ? 1e6 : opt.spd * (skip ? 5 : 1);
  const wait = ms => new Promise(r => TEST ? queueMicrotask(r) : setTimeout(r, ms / rate()));
  const MOVE = { sword: '魔王斬', dagger: '千刃', bomb: '隕火', skull: '亡者行軍', diamond: '千晶', shield: '不落之城', heart: '生命之泉' };       // 只有 5 連才有招式名
  const anim = (el, kf, o) => { if (TEST || !el) return null; return el.animate(kf, { ...o, duration: Math.max(1, o.duration / rate()) }); };
  const COLS = [0, 1, 2, 3, 4], H = 86, STEP = 132.2, cellX = c => 460 + 14 + c * STEP + 61.6, cellY = r => 332 + r * H + H / 2, FOE = { x: 800, y: 180 }, KN = { x: 222, y: 350 };

  /* ===== 台詞：[她, 魔王] ===== */
  const SAYK = {
    all:   [['等、等一下，全部！？', '相信本王。'], ['我只剩一滴了耶！', '一滴就夠了。'], ['你認真的嗎……', '本王從不開玩笑。']],
    big:   [['這也太多了吧！', '要打贏，就要多喝一點。'], ['嘶……你最好會中。', '看著。']],
    raise: [['還要喝！？', '就差一點。'], ['上一次你也說就差一點。', '這次是真的。'], ['我可以說不要嗎？', '不行。'], ['再一次就好喔！', '嗯嗯。']],
    miss:  [['……我的血呢？', '咳，去了更好的地方。'], ['就這樣？', '下一把會中。'], ['你欠我一頓肉！', '記帳。']],
    good:  [['有了！', '還可以更大。'], ['這盤不錯耶！', '要收手，還是再拚？']],
    jack:  [['中、中了！？', '看到沒！這才叫魔王！'], ['哇啊啊啊！', '哈哈哈哈！']],
    low:   [['腳有點軟……', '現在打得最痛。'], ['快、快不行了……', '撐住，小騎士。']],
    win:   [['贏了！血還我！', '還妳還妳。'], ['剛剛心臟差點停掉！', '很刺激吧？']],
    hurt:  [['好痛！', '等一下加倍打回去。'], ['擋、擋不住！', '下次湊盾。']],
    drink: [['好苦！這是什麼味道！', '等一下就變本王的了。'], ['嗯……活過來了。', '好，可以繼續押了。']],
    item:  [['看我的！', '喔？有準備嘛。'], ['還好有帶！', '妳那個包包裡到底裝了什麼。']],
  };

  /* 盜賊的台詞：魔王住在她的袋子裡 */
  const SAYT = {
    all:   [['全押？你瘋了喔。', '妳不也常這樣。'], ['輸了我就把你賣掉。', '賣不出去的。']],
    big:   [['這一把很貴欸。', '捨不得就別玩。'], ['嘶……中了要分我。', '先中再說。']],
    raise: [['還要？', '就差一點。'], ['再一次，最後一次。', '妳剛剛也說最後一次。'], ['算了，都付了。', '懂事。']],
    miss:  [['我的血呢？', '喝掉了。'], ['我偷來的東西這麼沒用？', '是妳沒挑好。'], ['這把不算，重來。', '算。']],
    good:  [['喔，這個可以。', '要收手，還是再拚？'], ['看起來能賣。', '先打再賣。']],
    jack:  [['五個都一樣欸！', '這下牠慘了。'], ['整排都是！', '看到沒！']],
    guard: [['這一欄，我守住了！', '有模有樣嘛。'], ['這邊交給我！', '好，趁現在打回去。']],
    low:   [['欸，我快沒血了。', '那就趁現在押大。'], ['等一下，頭好暈……', '先別倒，東西還沒拿。']],
    win:   [['贏了，東西歸我。', '血還妳。'], ['下一個。', '先翻牠口袋。']],
    hurt:  [['很痛欸！', '誰叫妳不躲。'], ['我記住你了。', '牠不在乎。']],
    drink: [['這什麼鬼味道。', '喝就對了。'], ['好多了。', '那繼續押。']],
    item:  [['剛好有帶。', '從誰那裡拿的？'], ['這個我用了。', '本王還沒吃耶。']],
    swap:  [['換好了，用完讓它們休息。', '喔。'], ['手腳快吧？', '還可以啦。']],
    undo:  [['還是換回來好了。', '妳很善變耶。']],
    rob:   [['先讓它們休息。', '本王不會偷吃。'], ['等等要還我喔。', '……好啦。']],
  };
  const TALKT = {
    start: {
      slime: [['踩起來好噁。', '別把牠裝進來。'], ['又是你。', '牠好像認得妳。']], goblin: [['同行喔？', '比妳專業。'], ['手給我放下。', '兩個小偷互看，真好笑。']],
      griffin: [['教會養的？羽毛應該很值錢。', '先想怎麼活著離開。'], ['又是這隻，有夠吵。', '那就打到牠安靜。']], mimic: [['這箱子沒上鎖，有問題。', '妳倒是很懂。'], ['被咬過一次，不上當了。', '那妳手在幹嘛？']],
      bats: [['哇，好多！', '慢慢打，本王幫妳數。'], ['走開走開！', '七隻。……八隻。']], gargoyle: [['石頭做的，偷不走。', '那就敲碎。']], knight: [['那面盾看起來很貴。', '先打贏再估價。']], boss: [['這扇門看起來很值錢。', '先打贏再拆。']],
    },
    elite: { hard: [['皮這麼厚，刀子都鈍了。', '那就大力一點。']], mad: [['我又沒偷牠東西，氣什麼？', '拖越久越氣，快點打。']], quick: [['比我還快？', '沒時間慢慢挑了。']] },
    clear: { knight: { t: '鏡盾到手了', p: '「裂成這樣，賣不了多少。」<br>「是妳打裂的。」' }, gargoyle: { t: '石像後面有一扇暗門', p: '「我就說這裡有東西。」<br>「妳剛剛明明說是死路。」' } },
    road: {},
  };
  let SAY = SAYK, TK = TALK; const isT = () => true, own = t => t.replace(/盾裡/g, '兩人');
  const POSET = { n: 'idle', f: 'idle', l: 'idle', o: 'idle', g: 'idle', t: 'idle', a: 'attack', h: 'hurt', w: 'win', e: 'win', d: 'down' }, heroPic = (f, who = S && S.who) => who === 'thief' ? `<img class="en kn" src="${IMG['t_' + POSET[f]]}" alt="" draggable="false">` : ART.knight(f);
  function setHero() { SAY = SAYT; TK = TALKT; $('#knight').innerHTML = `<div class="mem m1">${ART.knight()}</div><div class="mem m0">${[...'nflaghwod'].map(p => `<img class="en kn kp-${p}" src="${IMG['t_' + POSET[p]]}" alt="" draggable="false">`).join('')}</div>`; }
  const NAME = G.TEAM.map(m => m.name);
  /* ===== 骨架 ===== */
  $('#stage').innerHTML = `<div id="shake"><div id="wall"></div>
    <div id="foe"><div id="fname"><h2></h2></div><div id="ehp"><div class="bar"><u></u><s></s><div class="gts"></div><em></em></div><div class="bdg"></div></div><div id="body" class="idle"></div><div id="intent"></div><div id="note"></div></div>
    <table id="pay"></table><div id="pre"></div><div id="tally"></div>
    <div id="mach"><div id="reels">${COLS.map(i => `<div class="reel" data-i="${i}"><div class="win"><div class="strip"></div></div></div>`).join('')}</div><div id="seals"></div><svg id="wires" viewBox="0 0 680 312"></svg><div id="grid"></div><div id="side"></div><div id="posts"></div>
      <div class="holds">${COLS.map(i => `<button class="hold" data-i="${i}">${i + 1} 留著</button>`).join('')}</div></div>
    <div id="hand"><p></p><button class="btn" id="bHand"></button><div id="loot" data-tip="g:loot"></div></div><div id="lord" data-f="n"><div class="lf">${ART.lord()}</div><i>魔王（你）</i><div id="pot"></div><div id="rage" data-tip="g:grudge"><s></s><b>不甘心</b></div><div id="lsay"></div></div><div id="act"></div></div>
    <div id="kside"><div class="rl" id="rl"></div><div id="sidebar"><div id="moves"></div><div id="muls"></div></div><div id="knight" class="idle" data-f="n"></div><div id="ouch"></div><div id="khud"><div id="ksay"></div><div id="coach"></div><div id="bag"></div><div id="me"><div class="bdg"></div><div class="bar"><u></u><s></s><em></em></div></div></div></div>
    <div id="top"><b>盾裡住著魔王</b><div id="path"></div><div id="pow"></div><div id="gold"></div><button class="tbtn" id="tSpd"></button><button class="tbtn" id="tShk">震動</button><button class="tbtn" id="tSnd">音效</button><button class="tbtn" id="tHome">選單</button></div>
    <div id="ov"></div><div id="heat"></div><div id="red"></div><div id="flash"></div><div id="cut"></div><div id="big"></div><div id="ban"></div><canvas id="fx" width="1280" height="720"></canvas><div id="tip"></div>`;
  const reels = [...document.querySelectorAll('.reel')], holds = [...document.querySelectorAll('.hold')], strip = i => reels[i].querySelector('.strip');
  setHero(); document.body.classList.add('pic'); for (const k in IMG) if (/^(u_|bg)/.test(k)) document.documentElement.style.setProperty('--' + k.replace('bg', 'pz'), `url(${IMG[k]})`);
  VIEW.fit();

  /* ===== 粒子、震動、飛字（和三章版相同） ===== */
  const cx = $('#fx').getContext('2d'); let P = [], A = [], raf = 0, last = 0;
  /* 上限：視窗被遮住時瀏覽器幾乎不畫，特效會一直排隊，回來時一次全畫會當掉 */
  const MAXFX = 90, MAXP = 420, stalled = () => !window.FORCE && (document.hidden || performance.now() - beatAt > 400); let beatAt = performance.now(); { const tick = () => { beatAt = performance.now(); requestAnimationFrame(tick); }; if (!TEST) requestAnimationFrame(tick); }
  function burst(x, y, n, col, sp = 9) { if (TEST || stalled() || P.length > MAXP) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (.4 + Math.random()); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, r: 4 + Math.random() * 8, l: 1, c: col[i % col.length] }); } if (!raf) raf = requestAnimationFrame(tickFx); }
  function tickFx(t) {
    const dt = last ? Math.min(250, Math.max(0, t - last)) : 16.7, k = Math.min(3, dt / 16.7); last = t; cx.clearRect(0, 0, 1280, 720); A = A.filter(o => (o.t += dt) < o.dur); for (const o of A) if (o.t >= 0) { cx.save(); cx.beginPath(); cx.rect(0, 50, 1280, 670); cx.clip(); o.f(o.t / o.dur); cx.restore(); } P = P.filter(p => (p.l -= .03 * k) > 0);
    for (const p of P) { p.x += p.vx * k; p.y += p.vy * k; p.vy += .5 * k; const w = p.r * .55 * Math.min(1, p.l * 1.6); cx.lineCap = 'round'; for (const [c, q] of [['#17142e88', w + 3], [p.c, w]]) { cx.strokeStyle = c; cx.lineWidth = q; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * 1.8, p.y - p.vy * 1.8); cx.stroke(); } }
    if (P.length || A.length) raf = requestAnimationFrame(tickFx); else { raf = 0; last = 0; }
  }
  /* ===== 法術特效：畫在 canvas 上。f(e)：e 從 0 到 1 ===== */
  const out3 = e => 1 - (1 - Math.min(1, Math.max(0, e))) ** 3, fade = (e, a = .15, b = .65) => e < a ? e / a : e > b ? (1 - e) / (1 - b) : 1;
  function fx(dur, f, delay = 0) { if (TEST || stalled() || A.length > MAXFX) return; const q = Math.min(3, rate()); A.push({ t: -delay / q, dur: dur / q, f }); if (!raf) raf = requestAnimationFrame(tickFx); }
  const glow = (w, c, path, b = 14) => { cx.shadowColor = c; cx.shadowBlur = b; cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); path(); cx.stroke(); cx.shadowBlur = 0; cx.strokeStyle = '#fff'; cx.globalAlpha *= .75; cx.lineWidth = w * .38; cx.stroke(); cx.globalAlpha /= .75; };      // 發光的線：外光＋白芯
  function cut(x, y, R, ang, c, delay = 0, thin = 1) {                    // 斬擊：月牙形刀光
    fx(300, e => {
      const s = out3(e / .4), th = R * .3 * thin * (1 - Math.max(0, (e - .25) / .75)), x1 = -R + 2 * R * s, x0 = -R + 2 * R * Math.max(0, (e - .35) / .65) ** 1.5; cx.translate(x, y); cx.rotate(ang); cx.globalAlpha = e > .7 ? (1 - e) / .3 : 1;
      for (const [col, q, g] of [['#17142ecc', 1.12, 4], [c, 1, 0], ['#fff', .55, 0]]) { cx.fillStyle = col; cx.shadowColor = c; cx.shadowBlur = g ? 0 : 16; cx.beginPath(); cx.moveTo(x0 - g, 0); cx.quadraticCurveTo((x0 + x1) / 2, -R * .5 - th * q / 2, x1 + g, 0); cx.quadraticCurveTo((x0 + x1) / 2, -R * .5 + th * q, x0 - g, 0); cx.fill(); }
    }, delay);
  }
  const pics = {}, img = k => { if (!pics[k] && IMG[k]) { pics[k] = new Image(); pics[k].src = IMG[k]; } return pics[k]; }; ['i_skull', 'fx_boom', 'fx_hurt', ...Object.keys(SYM).map(k => 'i_' + k)].forEach(k => { const p = img(k); if (p && !TEST) p.decode().then(() => { cx.save(); cx.globalAlpha = .01; for (const v of k.startsWith('fx_') ? cel(k.slice(3)) || [] : [p]) cx.drawImage(v, 0, 0, 1, 1); cx.restore(); }, () => {}); });
  /* 手繪特效：一張圖 3×3 共九格。ms：每格停多久，hot：前幾格是亮的（外光用 c[0]，之後用 c[1]），drift：後段飄走的方向 */
  const SHEET = {
    boom: { ms: [35, 40, 50, 85, 90, 100, 105, 95, 80], hot: 5, c: ['#ff4a12', '#b01e5a'], drift: [0, -2] },
    hurt: { ms: [25, 35, 65, 60, 65, 60, 55, 45, 40], hot: 4, c: ['#ff1f4e', '#7a2496'], drift: [-3, 3] },
  };
  /* 九格連同外光先畫好存起來，播放時只貼圖（每格現算外光會掉幀） */
  const PAD = 40, cels = {};
  function cel(id) {
    if (cels[id]) return cels[id]; const p = img('fx_' + id), { hot, c } = SHEET[id]; if (!p || !p.complete || !p.naturalWidth) return null; const w = p.naturalWidth / 3;
    return cels[id] = Array.from({ length: 9 }, (_, i) => { const v = document.createElement('canvas'), g = v.getContext('2d'), put = () => g.drawImage(p, i % 3 * w, Math.floor(i / 3) * w, w, w, PAD, PAD, w, w); v.width = v.height = w + PAD * 2; g.shadowColor = c[i < hot ? 0 : 1]; g.shadowBlur = i < hot ? 20 : 9; put(); g.shadowBlur = i < hot ? 6 : 0; put(); return v; });
  }
  function sheet(id, x, y, size, rot = 0, flip = 1) {
    const { ms, hot, drift } = SHEET[id], sum = ms.reduce((a, b) => a + b);
    fx(sum, e => {
      const a = cel(id); if (!a) return; let t = e * sum, i = 0; while (i < 8 && t >= ms[i]) t -= ms[i++];
      const q = t / ms[i], v = a[i], z = size * (.98 + .04 * q) * v.width / (v.width - PAD * 2), k = Math.max(0, i - hot + q);
      cx.translate(x + drift[0] * k, y + drift[1] * k); cx.rotate(rot); cx.scale(flip, 1); if (i === 8) cx.globalAlpha = 1 - q * .8; cx.drawImage(v, -z / 2, -z / 2, z, z);
    });
  }
  const blast = (x, y, R) => sheet('boom', x, y, R * 2.5, (Math.random() - .5) * .7, Math.random() < .5 ? -1 : 1);   // 爆炸：每次轉一點、左右隨機翻，免得看膩
  /* 她挨打：斬擊從怪物那側劈向左下，傷害越高越大。比扣血早 PRE 毫秒開始，白光先到。只紅左欄邊緣，臉和血條要看得清楚 */
  const PRE = 60, slam = d => sheet('hurt', KN.x, KN.y + 10, 440 + Math.min(d, 25) * 5, (Math.random() - .5) * .3);
  function ouch(d) { anim($('#ouch'), [{ opacity: .75 }, { opacity: 0 }], { duration: 420 }); fly(KN.x + 72, KN.y + 128, `−${d}`, '#fff', 60 + Math.min(d, 25) * 1.1, 'ouch'); }
  function vortex(x, y, R) {                                             // 詛咒：暗霧往內收，骷髏浮上來
    fx(600, e => {
      cx.globalAlpha = fade(e, .12, .72); cx.translate(x, y); const g = cx.createRadialGradient(0, 0, 0, 0, 0, R * 1.15); g.addColorStop(0, '#0b0616f5'); g.addColorStop(.55, '#33105ccc'); g.addColorStop(1, '#3b146600'); cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, R * 1.15, 0, 6.3); cx.fill(); cx.lineCap = 'round';
      cx.save(); cx.rotate(e * 4.5); for (let i = 0; i < 12; i++) { const a0 = i * .5236, q0 = R * (1 - e * .7) * (.75 + (i * 7 % 5) / 14); glow(2 + i % 3, i % 3 ? '#a855f7' : '#7ef0a0', () => cx.arc(0, 0, q0, a0, a0 + .55 + (i % 4) * .12)); } cx.restore();
      const p = img('i_skull'), s = R * (.7 + e * .55); if (p && p.complete) { cx.globalAlpha *= .92; cx.shadowColor = '#a855f7'; cx.shadowBlur = 26; cx.drawImage(p, -s / 2, -s / 2 - e * 14, s, s); }
    });
  }
  function shards(x, y, R, n) {                                          // 水晶：從腳下一根根刺出來
    for (let i = 0; i < n; i++) { const q = n < 2 ? 0 : i / (n - 1) * 2 - 1, h = R * (1.5 - Math.abs(q) * .7) * (.85 + (i * 37 % 10) / 33), w = R * .17; fx(520, e => {
      const g = out3(e / .22) * h; cx.globalAlpha = e > .65 ? (1 - e) / .35 : 1; cx.translate(x + q * R * .95, y); cx.rotate(q * .45); cx.lineJoin = 'round'; const body = () => { cx.moveTo(-w, 0); cx.lineTo(-w * .8, -g * .72); cx.lineTo(0, -g); cx.lineTo(w * .8, -g * .72); cx.lineTo(w, 0); cx.closePath(); };
      cx.strokeStyle = '#1c3f7a'; cx.lineWidth = 3; cx.beginPath(); body(); cx.stroke(); const f = cx.createLinearGradient(0, 0, 0, -g); f.addColorStop(0, '#2f7fd6'); f.addColorStop(1, '#a8ecff'); cx.shadowColor = '#7fe0ff'; cx.shadowBlur = 12; cx.fillStyle = f; cx.fill(); cx.shadowBlur = 0; cx.fillStyle = '#ffffffc8'; cx.beginPath(); cx.moveTo(-w * .75, 0); cx.lineTo(-w * .6, -g * .7); cx.lineTo(0, -g); cx.lineTo(-w * .05, 0); cx.fill();
    }, Math.abs(q) * 70); }
  }
  function barrier(x, y, R) {                                            // 結界：六角光壁
    const hex = (a, b, r) => { for (let i = 0; i < 7; i++) cx[i ? 'lineTo' : 'moveTo'](a + Math.cos(i * 1.0472) * r, b + Math.sin(i * 1.0472) * r); };
    fx(620, e => { cx.globalAlpha = fade(e, .12, .55) * .9; cx.translate(x, y); const q = R / 2.65, s = out3(e * 4); cx.scale(.8 + .2 * s, .8 + .2 * s); for (let i = 0; i < 7; i++) { const a = i * 1.0472 + .5236, d = i < 6 ? q * 1.78 : 0, u = Math.cos(a) * d, v = Math.sin(a) * d; cx.fillStyle = i < 6 ? '#3f86dc50' : '#7fc0ff66'; cx.beginPath(); hex(u, v, q); cx.fill(); glow(3, '#6fbaff', () => hex(u, v, q * .95), 16); } });
  }
  function light(x, y, n) {                                              // 治癒：光柱和往上飄的光點
    const m = Array.from({ length: n * 2 }, () => [x + (Math.random() - .5) * 250, y + 60 + Math.random() * 220, 2 + Math.random() * 5, 150 + Math.random() * 220, Math.random() * .3]);
    fx(900, e => { cx.globalAlpha = fade(e, .2, .5) * .5; const g = cx.createLinearGradient(x - 130, 0, x + 130, 0); g.addColorStop(0, '#b8ffc800'); g.addColorStop(.5, '#e9ffd8'); g.addColorStop(1, '#b8ffc800'); cx.fillStyle = g; cx.fillRect(x - 130, 50, 260, 670); cx.shadowColor = '#6dff9a'; cx.shadowBlur = 12; for (const [a, b, r, v, s] of m) { const q = (e - s) / .7; if (q <= 0 || q >= 1) continue; cx.globalAlpha = Math.sin(q * 3.14); cx.fillStyle = '#f2ffe2'; cx.beginPath(); cx.arc(a + Math.sin(q * 5 + a) * 8, b - q * v, r, 0, 6.3); cx.fill(); } });
  }
  let quakes = []; function shake(a, d = 260) { if (!opt.shake || a < 1 || TEST || stalled()) return; quakes = quakes.filter(q => q.playState === 'running'); while (quakes.length > 2) quakes.shift().cancel(); const kf = [{ transform: 'none' }]; for (let i = 0; i < 7; i++) { const m = a * (1 - i / 7) * (i % 2 ? -1 : 1); kf.push({ transform: `translate(${m}px,${(Math.random() - .5) * a * (1 - i / 7)}px)` }); } kf.push({ transform: 'none' }); quakes.push(anim($('#shake'), kf, { duration: d, composite: 'add' })); }
  /* 切入演出在左欄；這時左欄跳的數字（回血、格擋）改到底下、血條上方，不壓到招式名 */
  function fly(x, y, txt, col, size = 34, cls = '') { if (TEST || stalled()) return; const low = x < 430 && $('#cut').classList.contains('on'); if (low) x = 285, y = 618; const e = document.createElement('div'); e.className = 'fly ' + cls; e.textContent = e.dataset.t = txt; e.style.cssText = `left:${x}px;top:${y}px;color:${col};font-size:${size}px${low ? ';z-index:47' : ''}`; $('#stage').append(e); const a = e.animate([{ transform: 'translate(-50%,-50%) scale(1.7)' }, { transform: 'translate(-50%,-50%) scale(1)', offset: .15 }, { transform: 'translate(-50%,-90%) scale(1)', offset: .65 }, { transform: 'translate(-50%,-150%) scale(.9)', opacity: 0 }], { duration: 950 / Math.min(3, rate()) }); a.onfinish = () => e.remove(); return e; }
  async function banner(txt, ms = 620, col = 'var(--mus)') { const b = $('#ban'); b.textContent = txt; b.style.color = col; anim(b, [{ opacity: 1, transform: 'scale(2)' }, { opacity: 1, transform: 'scale(1)', offset: .18 }, { opacity: 1, transform: 'scale(1)', offset: .8 }, { opacity: 0, transform: 'scale(1)' }], { duration: ms }); await wait(ms * .7); }
  /* 血滴在她和魔王之間飛；back = 贏回來 */
  function blood(n, back) { if (TEST) return; const c = Math.min(16, 3 + Math.round(n / 2)); for (let i = 0; i < c; i++) { const e = document.createElement('div'); e.className = 'drop'; $('#stage').append(e); const a = [KN.x + 40 + Math.random() * 60, KN.y - 40 + Math.random() * 120], b = [1206, 440], [p, q] = back ? [b, a] : [a, b]; e.animate([{ transform: `translate(${p[0]}px,${p[1]}px) scale(.6)`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${(p[0] + q[0]) / 2}px,${Math.min(p[1], q[1]) - 90 - Math.random() * 80}px) scale(1.2)`, offset: .5 }, { transform: `translate(${q[0]}px,${q[1]}px) scale(.7)` }], { duration: (380 + i * 22) / rate(), easing: 'ease-in' }).onfinish = () => e.remove(); } }

  /* ===== 人物與對話 ===== */
  const face = f => { $('#knight').dataset.f = f; }, mood = f => { $('#lord').dataset.f = f; };
  const worn = hp => { const c = $('#knight').classList; c.toggle('low', hp <= S.maxHp * CFG.danger || scene === 'battle' && c.contains('low')); };
  const calm = () => { const B = S.B; face(B && B.phase === 'choose' && G.resolve(S).top >= 4 ? 'f' : B && B.raises ? 'o' : $('#knight').classList.contains('low') ? 'l' : 'n'); };
  let sayT = 0, lastSay = null; const hush = () => { clearTimeout(sayT); $('#ksay').innerHTML = ''; $('#lsay').textContent = ''; };
  function say(set, lord = 'n', ms = 3200) { const c = set.length > 1 ? set.filter(x => x !== lastSay) : set, [k, m] = lastSay = c[Math.floor(Math.random() * c.length)]; hush(); $('#ksay').innerHTML = `<p>${k}</p>`; $('#lsay').textContent = m; mood(lord); sayT = setTimeout(() => { hush(); mood('n'); }, ms); }
  function shoot(id, d) { if (TEST) return; const e = document.createElement('div'), z = 80 + Math.min(1, d / (S.B.max * .45)) * 130, y = KN.y - 40; e.className = 'shot'; e.innerHTML = ART.icon(id); e.style.cssText = `width:${z}px;height:${z}px;left:${-z / 2}px;top:${-z / 2}px`; $('#stage').append(e); e.animate([{ transform: `translate(380px,${y}px) scale(.5) rotate(-60deg)`, opacity: .4 }, { transform: `translate(${FOE.x}px,${FOE.y}px) rotate(30deg)`, opacity: 1, offset: .75 }, { transform: `translate(${FOE.x + 26}px,${FOE.y}px) scale(1.25) rotate(40deg)`, opacity: 0 }], { duration: 190 / rate(), easing: 'ease-in' }).onfinish = () => e.remove(); }

  /* ===== 畫面更新 ===== */
  const bar = (el, v, m, txt) => { const p = Math.max(0, v / m); el.querySelector('s').style.transform = el.querySelector('u').style.transform = `scaleX(${p})`; el.querySelector('em').textContent = txt; el.classList.toggle('low', p <= CFG.danger); };
  const cell = c => c && c.id === 'holy' ? '<div class="cell empty"></div>' : c === 'jam' ? `<div class="cell stone">${ART.icon('stone')}</div>` : c ? `<div class="cell ${{ dmg: 'atk', block: 'def', heal: 'res', wild: 'sup', junk: 'junk' }[SYM[c.id].t]}" data-tip="${c.id}">${ART.icon(c.id)}</div>` : '<div class="cell empty"></div>';
  const x = n => `×${+n.toFixed(2)}`; const plus = m => `+${Math.round((m - 1) * 100)}%`;
  function mine(hp = S.hp) {
    worn(hp); bar($('#me .bar'), hp, S.maxHp, `血 ${hp} / ${S.maxHp}`); const B = scene === 'battle' && S.B, g = [];
    if (B && B.guard) g.push(`<span class="b-block">格擋 ${B.guard}</span>`); if (B && B.calm && S.relics.includes('calm')) g.push(`<span class="b-str">深呼吸　倍率 ${plus(G.WAY.calm)}</span>`); if (B && B.mirror) g.push('<span class="b-block">鏡子</span>'); if (B && B.freeUp) g.push('<span class="b-thorn">下次加注免費</span>'); if (hp + (B && B.all ? B.paid : 0) <= S.maxHp * CFG.danger) g.push(`<span class="b-str">殘血　倍率 ${plus(CFG.dangerMul)}</span>`); $('#me .bdg').innerHTML = g.join('');
  }
  function foe(hp = S.B.hp, g = S.B.gates) { bar($('#ehp .bar'), hp, S.B.max, `${hp} / ${S.B.max}`); $('#ehp .gts').innerHTML = g.map(v => `<i style="left:${v / S.B.max * 100}%"></i>`).join(''); $('#ehp .bdg').innerHTML = (g.length ? `<span class="b-gate">還有 ${g.length + 1} 段血</span>` : '') + (S.B.armor ? `<span class="b-block">護甲 ${S.B.armor}</span>` : ''); }
  /* 背包：Q W E */
  const KEY = ['Q', 'W', 'E'];
  function bag() {
    $('#bag').innerHTML = Array.from({ length: CFG.slots }, (_, i) => { const id = S.items[i]; if (!id) return `<button class="slot none" disabled><kbd>${KEY[i]}</kbd>空</button>`; const no = busy ? '1' : G.cantUse(S, i); return `<button class="slot ${no ? 'no' : ''}" data-tip="i:${id}" data-i="${i}"><kbd>${KEY[i]}</kbd>${ART.icon(ITEM[id].ic)}<i>${ITEM[id].name}</i></button>`; }).join('');
    document.querySelectorAll('#bag .slot[data-i]').forEach(b => b.onclick = () => useItem(+b.dataset.i)); $('#rl').innerHTML = S.relics.map(r => `<div class="seal" data-tip="r:${r}">${ART.seal(r, RELIC[r].ch)}</div>`).join('');
  }
  function pay(on = []) {
    const ids = Object.keys(SYM).filter(k => k !== 'wild' && k !== 'slime' && G.count(S, k)), w = G.count(S, 'wild');
    $('#pay').className = ids.length > 6 ? 'many' : ''; $('#pay').innerHTML = `<tr><th><s>盜</s><u>騎</u></th><th>3 連</th><th>4 連</th><th>5 連</th></tr>` + ids.map(k => `<tr data-tip="${k}"><td>${ART.icon(k)}<s>${G.cnt(S, 0, k)}</s><u>${G.cnt(S, 1, k)}</u></td>${[3, 4, 5].map(n => `<td class="${on.some(l => l.id === k && l.len === n) ? 'on' : ''}">${x(G.odds(S, k, n))}</td>`).join('')}</tr>`).join('') + (w ? `<tr data-tip="wild"><td>${ART.icon('wild')}<s>${G.cnt(S, 0, 'wild')}</s><u>${G.cnt(S, 1, 'wild')}</u></td><td colspan="3" class="w">什麼都能湊</td></tr>` : '');
  }
  /* 招式：同時中兩種線就發動。湊到的那一半會亮，兩半都亮整列變金色；沒湊到的顯示要哪種線 */
  function moves(ls = []) {
    const n = G.need(ls), hint = { counter: ['sword', 'shield'], duo: ['sword', 'dagger'], drain: ['skull', 'heart'] };
    $('#moves').innerHTML = '<h5>同時中兩種線</h5>' + Object.keys(MIX).map(k => { const [a, b] = n[k], half = (v, i) => `<i class="${v ? 'got' : ''}">${ART.icon(v || (i && k === 'duo' && a === 'dagger' ? 'sword' : hint[k][i]))}</i>`; return `<div class="mv ${a && b ? 'on' : a || b ? 'half' : ''}" data-tip="m:${k}"><b>${MIX[k].name}</b><span>${half(a, 0)}<u>＋</u>${half(b, 1)}</span></div>`; }).join(''); mulList();
  }
  /* 帶了幾種武器：倍率一直有效，所以獨立一列 */
  /* 傷害怎麼來的：一行一項，只在滑鼠移過去時顯示 */
  function calcTip() {
    const B = S.B, r = B && B.phase === 'choose' ? G.resolve(S) : null; if (!r) return ''; const row = (a, b) => `<div class="cr"><span>${a}</span><b>${b}</b></div>`, out = [], weak = B.intent.weak, guard = B.intent.guard;
    if (r.lines.length) { out.push(...r.lines.map(l => row(`${SYM[l.id].name} ${l.len} 連${l.at.some(i => [B.post, B.keep].includes(Math.floor(i / 3))) ? `（守欄 ×${CFG.guard}）` : ''}`, x(l.odds)))); if (r.m.length) out.push(...r.m.map(m => row(mulName(m[0]), plus(m[1])))); out.push(`<div class="ce">押 ${B.bet} × 連線 ${num2(r.odds / r.all)} × 倍率 ${num2(r.all)}</div>`); }
    if (r.more) out.push(row(`追擊（較弱的線 × ${G.MOVE.duo.more}）`, `+${Math.round(r.more / (weak ? 2 : guard ? .5 : 1))}`)); if (r.chip) out.push(row(`擦傷 ${r.loose.length} 件 × ${r.each}`, `+${r.chip}`)); if (weak) out.push(row('破綻', '傷害 ×2')); if (guard) out.push(row('防備', '傷害減半')); if (B.armor) out.push(row('護甲', `−${B.armor}`)); return out.join('');
  }
  const mulTip = () => { const m = mulNow(); return (m.length ? m.map(v => `<div class="cr"><span>${mulName(v[0])}</span><b>${plus(v[1])}</b></div>`).join('') + '<div class="ce"></div>' : '') + kindTip(); };
  const kindTip = () => { const has = Object.keys(SYM).filter(k => SYM[k].t === 'dmg' && G.count(S, k)); return `同一種武器帶 ${CFG.kindNeed} 件以上才算一種，每多一種，整盤倍率 +${Math.round(CFG.kindAdd * 100)}%。<br>${has.map(k => `${SYM[k].name} ${Math.min(G.count(S, k), CFG.kindNeed)}/${CFG.kindNeed}`).join('　')}`; };
/* 整盤倍率清單：現在有哪些加成、加起來多少。還沒丟之前先列已經確定的 */
  const SURE_NOW = ['武器種類', '殘血', '深呼吸', '先聲奪人'];
  function mulNow() { const B = scene === 'battle' || scene === 'after' ? S.B : null; if (!B) { const k = G.kindMul(G.kinds(S)); return k > 1 ? [['武器種類', k]] : []; } return B.phase === 'bet' ? G.mults(S, [], []).filter(m => SURE_NOW.includes(m[0])) : G.resolve(S).m; }
  const mulName = n => n === '武器種類' ? `武器 ${G.kinds(S)} 種` : n;
  function mulList() { const sum = 1 + mulNow().reduce((a, v) => a + v[1] - 1, 0); $('#muls').innerHTML = `<div class="mh ${sum > 1 ? 'got' : ''}" data-tip="k:kinds"><span>整盤倍率</span><b>${x(sum)}</b></div>`; }
  /* 聖光封印：蓋在盤面上的一層，轉輪時不會動。新的落下來，被衝破的碎開，回合過了就淡掉 */
  function seals() {
    const B = S.B, now = B && B.seal || {}, box = $('#seals'); let drop = 0;
    for (const e of [...box.children]) if (!e.gone && (!now[e.dataset.i] || e.dataset.u !== String(now[e.dataset.i].u))) { const i = +e.dataset.i; e.gone = 1; if (B && B.sure && !TEST) { burst(cellX(Math.floor(i / 3)), cellY(i % 3), 12, ['#fff3c4', '#fff', '#ff4f7a'], 11); const a = anim(e, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.5) rotate(12deg)', opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }); a ? a.onfinish = () => e.remove() : e.remove(); } else { const a = anim(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); a ? a.onfinish = () => e.remove() : e.remove(); } }
    for (const k of Object.keys(now)) { if ([...box.children].some(e => !e.gone && e.dataset.i === k)) continue; const c = Math.floor(k / 3), r = k % 3, e = document.createElement('i'); e.dataset.i = k; e.dataset.u = now[k].u; e.style.cssText = `left:${14 + c * STEP + 61.6}px;top:${10 + r * H + H / 2}px`; box.append(e); const d = drop++ * 70; anim(e, [{ transform: 'translateY(-46px) scale(1.5)', opacity: 0 }, { transform: 'translateY(4px) scale(.94)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: d, easing: 'ease-in', fill: 'backwards' });
      fx(340, q => { const x = cellX(c), y = cellY(r), g = cx.createLinearGradient(0, 50, 0, y + 40); g.addColorStop(0, '#fff3c400'); g.addColorStop(1, '#fff3c4'); cx.globalAlpha = .55 * (1 - q); cx.fillStyle = g; cx.fillRect(x - 32 * (1 - q * .6), 50, 64 * (1 - q * .6), y - 10); }, d); }
    if (drop && !TEST) { Snd.ward(); setTimeout(() => shake(5, 180), 200 / rate()); }
  }
  function intent() {
    const B = S.B, it = B.intent, atk = G.foeAtk(S), n = []; $('#intent').innerHTML = `<span>${B.mirror ? '攻擊會彈回去' : '即將攻擊'} <b>${atk}</b></span>${it.over ? '<i class="ov">越拖越兇</i>' : ''}${it.weak ? '<i class="wk">破綻　傷害 ×2</i>' : it.guard ? '<i class="gd">防備　傷害減半</i>' : ''}`;
    if (it.rule) n.push(`<b>${RULE[it.rule].name}</b>：${RULE[it.rule].desc}`); if (it.sip) n.push('<b>貪喝</b>：沒連線的話，你押的血會變成牠的血'); if (it.goo) n.push(`<b>黏液</b>：這回合會塞 ${it.goo} 坨黏液進盾裡`); if (it.cap) n.push(`<b>聖歌</b>：這回合最多加注 ${it.cap} 次`);
    if (it.grab) n.push(`<b>咬住不放</b>：每加注一次，攻擊 +${it.grab}`); if (it.drain) n.push('<b>吸血</b>：打掉多少血，牠就回多少'); if (it.reflect) n.push(`<b>鏡盾</b>：受到的傷害彈回 ${Math.round(it.reflect * 100)}%（最多 12）`); if (it.holy) n.push(Object.keys(B.seal).length ? `<b>聖光封印</b>：這回合封住 ${Object.keys(B.seal).length} 格` : '<b>聖光封印</b>：被魔王衝破了'); if (it.jam) n.push('<b>石化</b>：最旁邊那一欄不能用'); if (B.gates.length && B.turn === 1) n.push(`<b>${B.gates.length + 1} 段血</b>：一次最多打掉一段，打破會拿回押掉的 ${Math.round(CFG.refund * 10)} 成`); if (B.trait && B.turn === 1) n.push(`<b>${TRAIT[B.trait].name}</b>：${TRAIT[B.trait].desc}`);
    $('#note').innerHTML = n.map(t => `<div class="ln">${t}</div>`).join('');
  }
  function wires(ls, only = -1, all = ls) {
    const n = G.need(all), pair = new Set(G.active(all).flatMap(k => n[k]));
    const pt = i => [14 + Math.floor(i / 3) * STEP + 61.6, 10 + (i % 3) * H + H / 2];
    $('#wires').innerHTML = ls.map((l, i) => only >= 0 && i !== only ? '' : `<polyline points="${l.at.map(k => pt(k).join()).join(' ')}" stroke="#17142e" stroke-width="11"/><polyline points="${l.at.map(k => pt(k).join()).join(' ')}" stroke="${G.cross(S, l) ? l.len > 3 ? '#ff5f9e' : '#ff9ec4' : pair.has(l.id) ? '#ffd45a' : '#d3a8ff'}" stroke-width="${G.cross(S, l) && l.len > 3 ? 8 : 5}"/>`).join('');
    const on = new Set(ls.filter((l, i) => only < 0 || i === only).flatMap(l => l.at)); reels.forEach((r, c) => [...strip(c).children].slice(0, 3).forEach((e, k) => e.classList.toggle('hit', on.has(c * 3 + k))));
  }
  /* 魔力沿著所有連線同時流過：越長的連線越粗 */
  function slash(ls, ms) {
    if (TEST) return; const pt = i => [14 + Math.floor(i / 3) * STEP + 61.6, 10 + (i % 3) * H + H / 2].join(), svg = $('#wires');
    svg.insertAdjacentHTML('beforeend', ls.map(l => `<polyline class="sl" pathLength="1" points="${l.at.map(pt).join(' ')}" stroke="#fff" stroke-width="${6 + (l.len - 2) * 5}" stroke-dasharray=".45 2"/>`).join(''));
    svg.querySelectorAll('.sl').forEach(e => { e.animate([{ strokeDashoffset: .45, opacity: 1 }, { strokeDashoffset: -.6, opacity: 1, offset: .8 }, { strokeDashoffset: -1, opacity: 0 }], { duration: ms / rate(), easing: 'ease-in-out' }).onfinish = () => e.remove(); });
  }
  /* 正在起作用的寶物會發亮 */
  function lit(r) {
    const on = new Set((r ? r.m : []).map(m => m[0])), B = S.B, is = k => !!r && (on.has(RELIC[k].name) || k === 'core' && r.lines.some(l => l.at.includes(7)) || k === 'ember' && r.heal > 0 || k === 'edge' && r.block > 0) || k === 'chain' && B.phase === 'choose' && !B.raises || k === 'calm' && B.calm || k === 'ladder' && B.phase === 'bet' && B.last > 0 && stakes()[pick].n > B.last;
    [...$('#rl').children].forEach((e, i) => e.classList.toggle('lit', is(S.relics[i])));
  }
  function preview() {
    lit(S.B.phase === 'choose' ? G.resolve(S) : null); const B = S.B, el = $('#pre'); grid(); if (B.phase !== 'choose') { el.innerHTML = ''; wires([]); pay(); moves(); return; }
    const r = G.resolve(S), out = [], add = (v, n, c, k = '') => { if (v) out.push(`<span class="${k} ask" data-tip="k:calc" style="background:${c}"><small>${n}</small><i>${v}</i></span>`); }; wires(r.lines); pay(r.lines); moves(r.lines);
    { const q = r.m.find(m => m[0] === '合體技' || m[0] === '聯手'); if (q) out.push(`<span class="duo ${q[0] === '合體技' ? 'big' : ''}">${q[0]} ${plus(q[1])}</span>`); }
    if (!r.lines.length) out.push(`<span class="hint">沒有連線${r.chip ? '，只有擦傷' : '，押的血會白流'}</span>`);
    add(r.net, r.kill ? '打倒！傷害' : r.stop ? '打破一段！傷害' : '傷害', r.kill || r.stop ? '#ffd45a' : '#ffb9b0', 'dm'); add(r.block, '格擋', '#bfe0ff'); add(r.kill ? 0 : r.back, '反擊', '#ffe08a'); add(r.heal, r.suck ? '回血（含吸血）' : '回血', '#c9f0cf'); add(r.hurt, '反噬', '#d3d6e2');
    const open = COLS.filter(i => !held[i] && i !== B.jam); if (open.length === 1 && G.canRaise(S)) { const q = G.reach(S, B.cells, held, open[0], 600); if (q) out.push(`<span class="hint re">重丟第 ${open[0] + 1} 欄，<b>${pc(q.move ? q.move.p : q.p)}</b>${q.move ? `發動${MIX[q.move.id].name}` : `${SYM[q.id].name} ${q.len} 連`}</span>`); }
    el.innerHTML = out.join('');
  }
  const num2 = v => v >= 100 ? Math.round(v) : +v.toFixed(v >= 10 ? 1 : 2);
  const pc = p => p < .01 ? '不到 1%' : `${Math.round(p * 100)}%`;
  const allHeld = () => held.every((h, i) => h || i === S.B.jam);
  /* 可以選的押法：三種固定，加上全押。錢不夠的會變灰 */
  /* 全押超過最大固定押法的部分，打倒敵人也不退血 */
  const sunk = () => G.allIn(S) > G.bets(S)[2] && !S.relics.includes('greed');
  const stakes = () => [...G.bets(S).map(n => ({ n, ok: G.canBet(S, n) })), { n: G.allIn(S), all: 1, ok: S.hp > 1 }];
  function controls() {
    const B = S.B, a = $('#act'), ch = B.phase === 'choose' && !busy; hand();
    holds.forEach((h, i) => { h.disabled = !ch || i === B.jam; h.classList.toggle('on', held[i]); h.textContent = i === B.jam ? '石化' : (VIEW.touch ? '' : `${i + 1} `) + (held[i] ? '已留' : '留著'); reels[i].classList.toggle('held', held[i]); });
    $('#pot').innerHTML = B.spent ? `這場押了 <b>${B.spent}</b>` : ''; $('#stage').classList.toggle('allin', S.hp <= 1 && B.phase === 'choose');
    if (B.phase === 'choose') {
      const c = G.raiseCost(S), why = B.raises >= G.maxRaise(S) ? '這回合不能再加注' : c && !B.paid ? '免費的一把不能加注' : c && S.hp <= c ? '血不夠加注' : allHeld() ? '至少要重丟一欄' : '';
      a.innerHTML = `<button class="btn over" id="bUp" ${busy || why ? 'disabled' : ''}>${why || `${c ? `再押 ${c} 重丟` : '免費重丟'}　倍率 ${plus(G.raiseMul(S, B.raises + 1) + (S.relics.includes('nail') ? G.kept(S, held) * G.WAY.nail : 0))} <kbd>R</kbd>`}</button><button class="btn" id="bGo" ${busy ? 'disabled' : ''}>收手，出招 <kbd>Enter</kbd></button>`;
      $('#bUp').onclick = up; $('#bGo').onclick = go; return;
    }
    if (S.hp <= 1) { a.innerHTML = `<button class="btn over" id="bSpin" ${busy ? 'disabled' : ''}>最後一滴，這把免費（算押 ${G.bets(S)[0]}）<kbd>空白</kbd></button>`; $('#bSpin').onclick = spinBet; return; }
    const st = stakes(); if (!st[pick].ok) { pick = 2; while (pick > 0 && !st[pick].ok) pick--; if (!st[pick].ok) pick = 3; }
    a.innerHTML = st.map((s, i) => `<button class="stake ${i === pick ? 'on' : ''} ${s.all ? 'all' : ''}" ${s.ok && !busy ? '' : 'disabled'}><kbd>${i + 1}</kbd>${s.all ? '全押' : '押'}${s.all && sunk() ? '<i>不退血</i>' : ''}${S.relics.includes('ladder') && B.last && s.n > B.last ? '<i>貪杯</i>' : ''} <b>${s.n}</b></button>`).join('') + `<button class="btn" id="bSpin" ${busy ? 'disabled' : ''}>丟出力量 <kbd>空白</kbd></button>`;
    a.querySelectorAll('.stake').forEach((b, i) => b.onclick = () => choose(i)); $('#bSpin').onclick = spinBet;
  }
  function coach(t) { $('#coach').innerHTML = VIEW.say(own(t || '')); }
  function teach() {
    const B = S.B; let t = ''; if (mode) return coach(mode.a < 0 ? '先點<b>第一格</b>。發亮的格子，換了會更好。' : '再點要<b>交換的另一格</b>。數字是換完後的結果。');
    if (B.phase === 'bet' && pick === 3 && S.hp > 1 && sunk()) return coach(`<b>全押</b>會把血押到剩 1 滴。打倒敵人時，超過 ${G.bets(S)[2]} 滴的部分<b>不退血</b>，擦傷也不會更重。`);
    if (B.phase === 'choose' && G.toll(S).length) return coach(`出招後，<b>${names(G.toll(S).map(i => B.cells[i].id))}</b> 會休息 ${CFG.thiefBack} 回合再回來。${B.swap.lock ? '' : '現在還能按 <b>T</b> 反悔。'}`);
    if (B.phase === 'bet' && B.turn === 1) return coach('左邊幾欄用<b>盜賊</b>的收藏，右邊用<b>女騎士</b>的。連線<b>跨過兩個人</b>就是聯手，<b>4 連以上</b>是合體技。按 <b>S</b> 決定誰多管一欄。');
    if (B.phase === 'choose' && B.post >= 0) return coach(G.resolve(S).lines.some(l => l.at.some(i => Math.floor(i / 3) === B.post)) ? `守住了！穿過這一欄的線，賠率 ×<b>${CFG.guard}</b>。這一欄<b>下回合也不動</b>，再加倍一次。` : '這回合<b>沒有線穿過</b>這一欄，要到下回合才有用。想馬上加倍，就換亮著的「守」。');
    if (B.phase === 'choose' && B.turn === 1 && !B.raises) return coach('<b>T</b>：盜賊交換任意兩格，一場 ' + CFG.teamSwap + ' 次。<b>G</b>：女騎士守住一欄，賠率馬上 ×' + CFG.guard + '，一場一次。');
    if (B.phase === 'bet' && B.keep >= 0 && B.turn < 4) return coach(`守住的那欄還在。這回合穿過它的線，賠率 ×<b>${CFG.guard}</b>；重丟它就沒了。`);
    if (S.hp < S.maxHp * .4 && S.items.includes('potion') && !store.get('bet_drunk')) return coach(`血不夠押了？按 <b>${KEY[S.items.indexOf('potion')]}</b> 喝藥水，不花回合。`); if (B.phase === 'bet' && Object.keys(B.seal).length) return coach(S.grudge >= 100 ? '<b>不甘心</b>滿了，這一把會<b>衝破聖光</b>，必中大的。要押多少？' : '牠用<b>聖光</b>封住了幾格，這回合比較難中。看清楚位置再決定押多少。'); if (B.phase === 'bet' && S.grudge >= 100) return coach('<b>不甘心</b>滿了，這一把<b>必中合體技</b>。要押多少？'); if (S.step || store.get('bet_seen')) { if (B.intent.weak && B.phase === 'bet' && B.turn < 4) t = '牠露出<b>破綻</b>，現在正是押大的時候。'; return coach(t); }
    if (B.phase === 'bet' && S.grudge >= 100) return coach('魔王<b>不甘心</b>滿了，這一把<b>必中合體技</b>。要押多少？');
    if (B.turn === 1) t = B.phase === 'bet' ? '按 <b>1～4</b> 選要押幾滴血，再按<b>空白鍵</b>。傷害＝押的血 × 賠率。' : B.raises ? '覺得夠了就按 <b>Enter</b> 收手。沒連線的武器只會擦傷，打不痛。' : '橫的或斜的連 3 個就中。按 <b>1～5</b> 留住整欄，再按 <b>R</b> 加注重丟；或按 <b>Enter</b> 收手。';
    else if (B.phase === 'choose' && G.resolve(S).lines.length && !G.resolve(S).moves.length && G.canRaise(S) && B.turn < 5) t = '中一種線了。留住它再加注，湊到<b>第二種線</b>就會發動招式。';
    else if (B.turn === 2 && B.phase === 'bet') t = '牠露出<b>破綻</b>，這回合傷害加倍。想押大就趁現在。';
    else if (B.turn === 3 && B.phase === 'bet') t = '牠在<b>防備</b>，傷害減半。可以先押小的。';
    coach(t);
  }
  function top() {
    const at = G.place(S.step), z = at.z, tc = $('#stage').classList; $('#path').innerHTML = '<b>中央大門</b>';
    if (!tc.contains('z' + z)) { tc.remove('z0', 'z1', 'z2'); tc.add('z' + z); $('#wall').innerHTML = ART.scene(z); }
    $('#pow').innerHTML = `魔力 <b>${x(G.power(S))}</b>`; $('#gold').innerHTML = ART.icon('coin') + S.gold; bag(); moves(); opts();
  }
  function opts() { $('#tSpd').textContent = `速度 ×${opt.spd}`; $('#tSnd').classList.toggle('off', !Snd.on); $('#tShk').classList.toggle('off', !opt.shake); }
  function all() { redraw = null; rage(); if (S.B.phase === 'bet') heat(-1); top(); mine(); foe(); seals(); intent(); preview(); controls(); calm(); teach(); $('#reels').classList.toggle('dim', S.B.phase === 'bet'); }

  /* ===== 盜賊的換手：按 T → 點兩格 → 出招後最長那條線休息幾回合再回來 ===== */
  let bonds = 0, mode = null;                            // mode：{ a: 已選的第一格（-1 還沒選）, map: 換完的結果 }
  const names = ids => { const n = {}; ids.forEach(k => n[k] = (n[k] || 0) + 1); return Object.entries(n).map(([k, v]) => `${SYM[k].name} ×${v}`).join('、'); };
  /* 休息中的東西：滑鼠移上去看還要幾回合 */
  const resting = () => { const n = S.B.away.length; $('#loot').innerHTML = n ? `休息中 <b>${n}</b> 件` : ''; };
  const cellEl = i => strip(Math.floor(i / 3)).children[i % 3];
  function hand() {
    const B = S.B, on = scene === 'battle' && B; $('#hand').classList.toggle('on', !!on); side(); if (!on) return; const b = $('#bHand'), note = $('#hand p');
    if (B.phase === 'bet') { note.textContent = '誰多管一欄'; b.disabled = busy; b.className = 'btn'; resting(); b.innerHTML = '換位 <kbd>S</kbd>'; b.onclick = swapSide; return; }
    const why = G.thiefNo(S), back = !busy && B.swap && !B.swap.lock, left = CFG.teamSwap - S.swaps - (B.swap ? 1 : 0); resting(); note.textContent = `${VIEW.touch ? '' : '盜賊　'}還能換 ${Math.max(0, left)} 次`; b.onclick = swapMode;
    b.disabled = busy || !!why && !back; b.classList.toggle('go', !!mode); b.innerHTML = back ? '反悔 <kbd>T</kbd>' : mode ? '不換了 <kbd>T</kbd>' : B.swap ? '換過了' : why && B.phase === 'choose' ? '次數用完' : '換兩格 <kbd>T</kbd>';
  }
  /* 每欄是誰的；守住的欄 */
  function side() {
    const B = S.B, c = S.cut, w = n => `${n * STEP - 9}px`, x = n => `${14 + n * STEP}px`; $('#side').innerHTML = `<i class="o0" style="left:${x(0)};width:${w(c)}">盜賊</i><i class="o1" style="left:${x(c)};width:${w(5 - c)}">女騎士</i>` + (B && B.keep >= 0 ? `<em style="left:${x(B.keep)}">守住　賠率 ×${CFG.guard}</em>` : '') + (B && B.post >= 0 ? `<em style="left:${x(B.post)}">守住　賠率 ×${CFG.guard}</em>` : '');
    reels.forEach((r, i) => { r.classList.toggle('o0', i < c); r.classList.toggle('o1', i >= c); r.classList.toggle('kept', !!B && (B.keep === i || B.post === i)); }); const ok = scene === 'battle' && B && B.phase === 'choose' && !busy && !mode;
    const pm = ok && !G.guardNo(S) ? G.postMap(S) : null, top = pm && Math.max(...pm.map(m => m && m.up ? m.v : 0));
    $('#posts').innerHTML = pm ? COLS.filter(i => pm[i]).map(i => `<button data-c="${i}" class="${B.post === i ? 'on' : pm[i].up ? 'up' : ''}${B.post < 0 && top && pm[i].v === top ? ' top' : ''}" style="left:${14 + i * STEP + 89}px" aria-label="守住第 ${i + 1} 欄">守</button>`).join('') : ''; $('#posts').querySelectorAll('button').forEach(b => b.onclick = () => guardCol(+b.dataset.c));
  }
  function guardCol(i) {
    if (busy || mode || scene !== 'battle' || S.B.phase !== 'choose') return Snd.no(); const r0 = G.resolve(S); if (!G.post(S, i)) return Snd.no(); const on = S.B.post === i, r1 = G.resolve(S); hand(); preview(); teach(); if (!on) return Snd.unhold();
    Snd.block(); store.set('guard', 1); wall(i); if (r1.net > r0.net) grow(r0.net, r1.net); if (r1.lines.some(l => l.at.some(k => Math.floor(k / 3) === i))) { fly(cellX(i), 430, `×${CFG.guard}`, '#ffd45a', 60); say(SAY.guard, 'n', 2200); }
  }
  /* 守下去的當下：那一欄由上往下亮起一道盾光，傷害數字往上跳（和單人一樣） */
  function wall(i) { if (TEST) return; anim(reels[i], [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.07)', filter: 'brightness(1.9)', offset: .3 }, { transform: 'none', filter: 'none' }], { duration: 340, easing: 'ease-out' }); const px = cellX(i); fx(360, e => { const y = 332 + 258 * out3(e * 1.6), g = cx.createLinearGradient(0, 332, 0, y); g.addColorStop(0, '#7fc0ff00'); g.addColorStop(1, '#ffe9a8'); cx.globalAlpha = .6 * (1 - e); cx.fillStyle = g; cx.fillRect(px - 56, 332, 112, y - 332); }); burst(px, 332, 14, ['#ffd45a', '#a9d4ff', '#fff'], 9); shake(4, 140); }
  function grow(a, b) { const e = $('#pre .dm i'); if (TEST || !e) return; const t0 = performance.now(), ms = 320 / rate(), step = t => { if (!e.isConnected) return; const q = Math.min(1, (t - t0) / ms); e.textContent = Math.round(a + (b - a) * out3(q)); if (q < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); anim($('#pre .dm'), [{ transform: 'scale(1)' }, { transform: 'scale(1.45)', offset: .35 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); }
  function nextGuard() { const B = S.B; if (busy || G.guardNo(S)) return Snd.no(); const a = G.postMap(S).filter(Boolean).sort((x, y) => y.v - x.v || x.c - y.c).map(m => m.c), k = a.indexOf(B.post); k === a.length - 1 ? guardCol(B.post) : guardCol(a[k + 1]); }      // G 鍵：先守最有用的一欄，再按換下一欄，最後一欄再按就取消
  function swapSide() { if (busy || scene !== 'battle' || !G.shift(S)) return; Snd.slip(); Snd.thunk(2, 2); all(); }
  /* 合體技：兩人上下斜切，一前一後衝進左欄。5 連時大字寫招式名，合體技改成旁邊的小字 */
  async function bond(c, name) {
    if (TEST) return; Snd.slash(); CUT.show($('#cut'), { who: ['thief', 'knight'], name: name || '合體技', sub: name ? '合體技' : '', c, ms: 900, shake: opt.shake }, anim, rate);
    await wait(190); Snd.slam(3); flash(.35, 180, c); shake(14, 260); await wait(710);
  }
  function grid() {
    const el = $('#grid'), B = S.B; el.className = mode ? 'pick' : ''; if (busy || B.phase !== 'choose') { el.innerHTML = ''; return; } const pos = i => `left:${14 + Math.floor(i / 3) * STEP}px;top:${10 + i % 3 * H}px`;
    if (!mode) { el.innerHTML = G.toll(S).map(i => `<i class="mine" style="${pos(i)}"><b>休息</b></i>`).join(''); return; }
    const now = G.resolve(S), best = mode.a < 0 ? 0 : Math.max(0, ...mode.map.map(o => o && o.up ? o.v : 0)); el.innerHTML = B.cells.map((c, i) => {
      const o = mode.map[i], me = i === mode.a, can = me || (mode.a < 0 ? G.canSwapCell(S, i) : !!o); let t = '';
      if (me) t = '<b>選這格</b>'; else if (mode.a >= 0 && o) { const r = o.r, d = []; d.push(r.kill ? '打倒' : r.stop ? '打破一段' : `傷害 ${r.net}`); if (r.block > now.block) d.push(`格擋 ${r.block}`); if (r.heal > now.heal) d.push(`回血 ${r.heal}`); t = d.map((x, k) => k ? `<em>${x}</em>` : `<b>${x}</b>`).join(''); }
      return `<button data-c="${i}" class="${me ? 'me' : ''} ${o && o.up ? 'up' : ''} ${best && o && o.v === best ? 'top' : ''}" style="${pos(i)}" ${can ? '' : 'disabled'} aria-label="第 ${Math.floor(i / 3) + 1} 欄第 ${i % 3 + 1} 格">${t}</button>`; }).join('');
    el.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); pickCell(+b.dataset.c); });
  }
  function refresh() { preview(); controls(); calm(); teach(); }
  function swapMode() {
    if (busy || scene !== 'battle' || !isT()) return; const B = S.B; hideTip();
    if (B.swap && !B.swap.lock) { const { a, b } = B.swap; G.unswap(S); trade(a, b); say(SAY.undo, 'n'); return refresh(); }
    if (mode) { mode = null; Snd.unhold(); return refresh(); } if (G.thiefNo(S)) return Snd.no();
    mode = { a: -1, map: G.swapMap(S) }; Snd.hold(); refresh();
  }
  function pickCell(i) {
    if (!mode || busy) return; if (mode.a < 0) { if (!G.canSwapCell(S, i)) return Snd.no(); mode = { a: i, map: G.swapMap(S, i) }; Snd.hold(); teach(); return grid(); }
    if (i === mode.a) { mode = { a: -1, map: G.swapMap(S) }; Snd.unhold(); teach(); return grid(); }
    const a = mode.a; if (!G.swap(S, a, i)) return Snd.no(); mode = null; store.set('thief', 1); trade(a, i); say(SAY.swap, 'l'); refresh();
  }
  /* 兩格互換的動作：各自從對方的位置滑過來 */
  function trade(a, b) {
    Snd.slip(); setTimeout(() => Snd.thunk(2, 2), TEST ? 0 : 150); setReel(Math.floor(a / 3)); setReel(Math.floor(b / 3)); const at = i => [Math.floor(i / 3) * STEP, i % 3 * H];
    for (const [i, j] of [[a, b], [b, a]]) { const [x0, y0] = at(j), [x1, y1] = at(i), r = reels[Math.floor(i / 3)]; r.style.zIndex = 5; const q = anim(cellEl(i), [{ transform: `translate(${x0 - x1}px,${y0 - y1}px) scale(1.2)` }, { transform: 'scale(1.12)', offset: .8 }, { transform: 'none' }], { duration: 240, easing: 'ease-out' }); if (q) q.onfinish = q.oncancel = () => r.style.zIndex = ''; else r.style.zIndex = ''; }
  }
  /* 出招後：那條線上的東西一件件飛走 */
  async function rob(out) {
    if (!out.robbed || !out.robbed.length) return; resting(); pay(); if (TEST) return; if (!out.end) say(SAY.rob, 'n', 2600);
    const ids = out.robbed; out.robAt.forEach((i, k) => setTimeout(() => { const c = cellEl(i); if (!c || stalled()) return; const ic = document.createElement('div'); ic.className = 'loot'; ic.innerHTML = ART.icon(ids[k]); $('#stage').append(ic); c.style.visibility = 'hidden'; Snd.gulp(k); const x = cellX(Math.floor(i / 3)) - 36, y = cellY(i % 3) - 36; const q = anim(ic, [{ transform: `translate(${x}px,${y}px) scale(1.15)` }, { transform: `translate(${(x + 1150) / 2}px,${y - 60}px) scale(1)`, offset: .5 }, { transform: 'translate(1170px,640px) scale(.3)', opacity: .6 }], { duration: 430, easing: 'ease-in', fill: 'forwards' }); if (q) q.onfinish = q.oncancel = () => ic.remove(); else ic.remove(); }, k * 110 / rate()));
    await wait(430 + ids.length * 110); fly(1040, 600, `${names(ids)}　休息 ${CFG.thiefBack} 回合`, '#ffb37a', 24); anim($('#loot'), [{ transform: 'none' }, { transform: 'translateY(-8px)', offset: .4 }, { transform: 'none' }], { duration: 260 }); await wait(520);
  }

  /* ===== 轉輪 ===== */
  const any = c => { const b = S.B.bag.filter(x => x.o === G.own(S, c)); return b[Math.floor(Math.random() * b.length)] || null; };
  const setReel = c => { reels[c].classList.remove('spin'); strip(c).innerHTML = [0, 1, 2].map(r => cell(c === S.B.jam ? 'jam' : S.B.cells[c * 3 + r])).join(''); };
  function startReel(c) { const a = COLS.map(() => any(c)); strip(c).innerHTML = [...a, ...a.slice(0, 3)].map(cell).join(''); strip(c).style.animationDuration = `${.26 / Math.min(3, opt.spd)}s`; reels[c].classList.add('spin'); }
  function stopReel(c, k) { setReel(c); strip(c).insertAdjacentHTML('beforeend', [0, 1, 2].map(() => cell(any(c))).join('')); anim(strip(c), [{ transform: `translateY(${-H * 3}px)` }, { transform: 'translateY(12px)', offset: .6 }, { transform: 'translateY(-5px)', offset: .82 }, { transform: 'none' }], { duration: 210, easing: 'ease-out' }); Snd.set(); anim($('#mach'), [{ transform: 'translateY(5px)' }, { transform: 'none' }], { duration: 90 }); }
/* 節奏都在這裡，單位毫秒。gap：每欄停下的間隔，end：全停好後看盤面的時間，turn：出招後每個段落之間的停頓倍率（打擊動作本身不變慢）。
     常出現的 3 連一定要短，長的聽牌只留給 5 連；一把最多聽牌一次 */
  const FEEL = { up: 520, gap: 185, end: 190, turn: 1.4, crawl: { 3: 260, 4: 420, 5: 1300, mv: 450 }, hang: { 3: 40, 4: 80, 5: 260, mv: 80 }, fall: .3,
    odds: { 3: .3, 4: .15, 5: .04, mv: .15 }, skip3: .55 };      // odds：湊成的機會低於這個就不聽牌，直接停；skip3：3 連再隨機略過這麼多次。聽牌太常出現就只剩卡      // fall：大的有多少機會改成「先裝沒中，中間那欄再掉一格」
  /* 預兆：先看這把的真實結果，再照機率挑強弱，所以不會騙人。索引 0～3 = 無、裂光、雷擊、魔王睜眼；睜眼只給 4 連以上或發動招式 */
  const OMEN = { none: [.92, .07, .01, 0], small: [.84, .13, .03, 0], big: [.5, .28, .16, .06], max: [.15, .2, .3, .35] };
  const HEAT = ['#8fa4ff', '#a98bff', '#d06bff', '#ff4f7a', '#ffd45a'], isBig = r => r.top >= 4 || r.moves.length > 0;
  const pickOmen = (r, sure) => { if (sure) return 3; const p = OMEN[r.top === 5 ? 'max' : isBig(r) ? 'big' : r.top ? 'small' : 'none']; let q = Math.random(), i = 0; while (i < 3 && q >= p[i]) q -= p[i++]; return i; };
  const heat = n => { const e = $('#heat'); e.style.setProperty('--h', HEAT[Math.max(0, n)]); e.style.opacity = n < 0 ? 0 : .12 + n * .1; };
  const flash = (o, ms = 220, c = '#fff') => { const e = $('#flash'); e.style.background = c; anim(e, [{ opacity: opt.shake ? o : o * .3 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }); };      // 關掉震動時，閃光也跟著變弱
  const zoom = (k, x, ms) => { if (opt.shake) { const m = $('#mach'); m.style.transformOrigin = `${x}px 60%`; const a = anim(m, [{ transform: 'none' }, { transform: `scale(${k})` }], { duration: ms, easing: 'cubic-bezier(.3,0,.5,1)', fill: 'forwards' }); return () => { if (a) { a.cancel(); anim(m, [{ transform: `scale(${k})` }, { transform: 'none' }], { duration: 170, easing: 'ease-out' }); } }; } return () => {}; };
  const LORD = { x: 1206, y: 420 };
  /* 閃電：從盤面上方打到某一欄 */
  function bolt2(x, y0, y1, c, ms = 260) { const p = Array.from({ length: 9 }, (_, i) => [x + (i && i < 8 ? (Math.random() - .5) * 90 : 0), y0 + (y1 - y0) * i / 8]); fx(ms, e => { cx.globalAlpha = 1 - e * e; cx.lineJoin = 'round'; glow(9 * (1 - e) + 1, c, () => p.forEach(([a, b], i) => cx[i ? 'lineTo' : 'moveTo'](a, b)), 20); }); }
  async function omen(o) {
    if (!o || TEST) return;
    if (o === 1) { Snd.crack(); mood('l'); for (let i = 0; i < 5; i++) { const a = i * 1.26 + Math.random(), r = 60 + Math.random() * 50; fx(300, e => { cx.translate(LORD.x, LORD.y - 30); cx.globalAlpha = 1 - e; glow(5 * (1 - e) + 1, HEAT[1], () => { cx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); cx.lineTo(Math.cos(a + .25) * r * .6, Math.sin(a + .25) * r * .6); cx.lineTo(Math.cos(a) * r * (1 + e * .4), Math.sin(a) * r * (1 + e * .4)); }); }); } heat(1); await wait(190); }
    if (o === 2) { mood('l'); heat(3); for (let i = 0; i < 3; i++) { const c = [1, 3, 2][i]; Snd.crack(); bolt2(cellX(c), 40, 620, HEAT[3]); burst(cellX(c), 360, 9, [HEAT[3], '#fff'], 9); shake(7, 130); if (!i) flash(.28, 200, HEAT[3]); await wait(105); } }
    if (o === 3) {      // 魔王睜眼：四周的光被吸進去，再一口氣噴出來。全程都在動
      mood('l'); Snd.wake(); const X = LORD.x, Y = LORD.y - 30; anim($('#lord .lf'), [{ transform: 'none' }, { transform: 'scale(.86) rotate(-6deg)', offset: .4 }, { transform: 'scale(1.5) rotate(4deg)', offset: .62 }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' });
      fx(400, e => { cx.translate(X, Y); cx.lineCap = 'round'; cx.strokeStyle = HEAT[2]; for (let i = 0; i < 34; i++) { const t = i * 2.4, r = 620 * (1 - (e * 1.5 + i / 34) % 1); cx.globalAlpha = .75 * Math.min(1, e * 3); cx.lineWidth = 2 + i % 3; cx.beginPath(); cx.moveTo(Math.cos(t) * r, Math.sin(t) * r * .7); cx.lineTo(Math.cos(t) * (r + 60), Math.sin(t) * (r + 60) * .7); cx.stroke(); } });
      await wait(400); heat(4); flash(.34, 260, '#e6ccff'); shake(16, 320); ring(X, Y, 520, HEAT[2], 18); burst(X, Y, 34, [HEAT[2], HEAT[3], '#fff'], 17); await wait(230);
    }
  }
  /* 停下來那一下：越熱越重 */
  function drop1(c, ht, big = 0) {
    setReel(c); const s = strip(c); s.insertAdjacentHTML('beforeend', [0, 1, 2].map(() => cell(any(c))).join('')); const k = 10 + ht * 3 + big * 10;
    anim(s, [{ transform: `translateY(${big ? -H * .5 : -H * 3}px)` }, { transform: `translateY(${k}px)`, offset: big ? .4 : .6 }, { transform: `translateY(${-k * .4}px)`, offset: .8 }, { transform: 'none' }], { duration: big ? 170 : 200, easing: 'ease-out' });
    anim($('#mach'), [{ transform: `translateY(${4 + ht * 2 + big * 7}px)` }, { transform: 'none' }], { duration: 100 + ht * 12 + big * 60, easing: 'ease-out' }); big ? Snd.slam(ht) : Snd.thunk(ht, c);
    if (!TEST && (ht || big)) { const x = cellX(c), col = HEAT[Math.min(4, ht)]; burst(x, 588, 3 + ht * 3 + big * 12, [col, '#fff'], 5 + ht * 1.5 + big * 6); fx(200, e => { cx.globalAlpha = (1 - e) * (.22 + big * .3); cx.fillStyle = col; cx.fillRect(x - 58, 332, 116, H * 3); }); }
  }
  /* 聽牌：最後一欄慢慢爬，到定位前發抖，再砸進來（中）或滑過去（沒中） */
  async function crawl(c, lv, txt, hit, ht) {
    if (lv === 5) return rush5(c, txt, hit, ht); const ms = FEEL.crawl[lv], hang = FEEL.hang[lv], n = lv === 3 ? 4 : 5, s = strip(c), big = lv !== 3; $('#pre').innerHTML = `<span class="tp">${txt}</span>`; reels[c].classList.add('hot'); $('#reels').classList.add('tense'); heat(lv === 5 ? 4 : big ? 3 : 2);
    if (big) Snd.tense(); Snd.riser(lv === 'mv' ? 4 : lv, (ms + hang) / 1000 / rate()); const back = zoom(lv === 5 ? 1.09 : big ? 1.05 : 1.025, cellX(c) - 460, ms);
    reels[c].classList.remove('spin'); s.innerHTML = S.B.cells.slice(c * 3, c * 3 + 3).map(cell).join('') + Array.from({ length: n + 3 }, () => cell(any(c))).join(''); const a = anim(s, [{ transform: `translateY(${-H * (n + .5)}px)` }, { transform: `translateY(${-H * .5}px)` }], { duration: ms, easing: 'cubic-bezier(.2,.6,.45,1)', fill: 'forwards' });
    const step = ms / (n + 1); for (let i = 0; i <= n; i++) { Snd.tick(); if (big && i % 2 === 0) Snd.beat(.35 + i / n * .4); if (lv === 5 && i % 2) shake(2 + i * .6, 90); await wait(step * (.6 + .8 * i / n)); }
    const j = anim(s, Array.from({ length: 9 }, (_, i) => ({ transform: `translateY(${-H * .5 + (i % 2 ? 5 : -5)}px)` })), { duration: hang, fill: 'forwards' }); await wait(hang); Snd.stopRiser(); if (a) a.cancel(); if (j) j.cancel(); back(); reels[c].classList.remove('hot'); $('#reels').classList.remove('tense'); $('#pre').innerHTML = '';
    if (hit) { drop1(c, ht + 1, 1); flash(lv === 5 ? .6 : big ? .32 : .14, 220); if (big) { ring(cellX(c), 460, lv === 5 ? 420 : 260, HEAT[lv === 5 ? 4 : 3], 10); shake(lv === 5 ? 18 : 10, 220); } } else { setReel(c); Snd.slip(); anim(s, [{ transform: `translateY(${-H * .5}px)` }, { transform: 'translateY(9px)', offset: .75 }, { transform: 'none' }], { duration: lv === 5 ? 280 : 150, easing: 'ease-in-out' }); await wait(lv === 5 ? 200 : 100); }
  }
  /* 5 連的聽牌：從原速加到兩倍，再平順地慢到每秒 7 格，最後半格邊滑邊砸進來。全程不停，停住會像當掉 */
  async function rush5(c, txt, hit, ht) {
    const ms = FEEL.crawl[5], V0 = 19, V1 = 36, V2 = 7, up = .28, v = t => t < up ? V0 + (V1 - V0) * t / up : V2 + (V1 - V2) * (1 - (t - up) / (1 - up)) ** 1.7, N2 = 60, at = [0]; for (let i = 1; i <= N2; i++) at.push(at[i - 1] + v((i - .5) / N2) * ms / 1000 / N2); const L = at[N2], n = Math.ceil(L), s = strip(c), mark = `<span class="tp">${txt}</span>`;
    $('#pre').innerHTML = mark; reels[c].classList.add('hot'); $('#reels').classList.add('tense'); heat(4); Snd.tense(); Snd.riser(5, ms / 1000 / rate()); const back = zoom(1.1, cellX(c) - 460, ms); reels[c].classList.remove('spin');
    s.innerHTML = S.B.cells.slice(c * 3, c * 3 + 3).map(cell).join('') + Array.from({ length: n + 3 }, () => cell(any(c))).join(''); const a = anim(s, at.map((d, i) => ({ transform: `translateY(${-H * (L - d + .5)}px)`, offset: i / N2 })), { duration: ms, fill: 'forwards' });
    for (let t = 0, i = 0; t < ms; i++) { const q = t / ms, gap = Math.max(48, 1000 / v(q)); Snd.tick(); if (i % 3 === 0) Snd.beat(.4 + q * .45); if (q > .4 && i % 2) shake(2 + q * 5, 80); const d = Math.min(gap, ms - t); await wait(d); t += d; }
    Snd.stopRiser(); if (a) a.cancel(); back(); reels[c].classList.remove('hot'); $('#reels').classList.remove('tense'); $('#pre').innerHTML = '';
    if (hit) { drop1(c, ht + 1, 1); flash(.6, 240); ring(cellX(c), 460, 420, HEAT[4], 12); shake(18, 260); } else { setReel(c); Snd.slip(); anim(s, [{ transform: `translateY(${-H * .5}px)` }, { transform: 'translateY(10px)', offset: .7 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); await wait(200); }
  }
  /* 不甘心：沒發動招式的時候，押掉的血飛進魔王的槽裡 */
  function rage(v = S.grudge) { const e = $('#rage'); e.querySelector('s').style.transform = `scaleX(${v / 100})`; e.classList.toggle('full', v >= 100); e.querySelector('b').textContent = v >= 100 ? '下一把必中大的' : '不甘心'; $('#lord').classList.toggle('mad', v >= 100); }
  function sulk() {
    const B = S.B, v = S.grudge, add = B.sulk; if (!add) return rage(); if (TEST) return rage(); rage(v - add); const n = add >= CFG.grudge ? 9 : 3; let got = 0;      // 有中線只是沒招式：少少幾滴就好
    for (let i = 0; i < n; i++) { const c = i % 5, r = i * 2 % 3, x = cellX(c), y = cellY(r), bx = (x + LORD.x) / 2 - 60, by = y - 120 + Math.random() * 200; fx(430, e => { for (let k = 0; k < 5; k++) { const q = Math.max(0, e * e * (3 - 2 * e) - k * .04), u = 1 - q; cx.globalAlpha = .9 - k * .17; cx.fillStyle = k ? '#e8344a' : '#ffd0d6'; cx.shadowColor = '#ff2f55'; cx.shadowBlur = 12; cx.beginPath(); cx.arc(u * u * x + 2 * u * q * bx + q * q * LORD.x, u * u * y + 2 * u * q * by + q * q * 500, 7 - k, 0, 6.3); cx.fill(); } }, i * 26); }
    const my = seq, m = n > 3 ? 3 : 1; for (let i = 0; i < m; i++) setTimeout(() => { if (my !== seq || !S || scene !== 'battle') return; got++; Snd.gulp(got); rage(v - add + add * got / m); anim($('#rage'), [{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 130 }); if (got === m && v >= 100) { Snd.crack(); mood('l'); ring(LORD.x, 500, 200, HEAT[3], 10); flash(.18, 240, HEAT[3]); } }, (430 + i * 90) / rate());
  }
  /* 收手卻沒中：盤面一路碎過去 */
  async function crumble() {
    if (TEST) return; for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) { const v = S.B && lastCells[c * 3 + r] && lastCells[c * 3 + r].id !== 'holy' && lastCells[c * 3 + r], e = strip(c).children[r]; if (!v || !e) continue; Snd.crumble(c * 3 + r); burst(cellX(c), cellY(r), 4, [TINT[v.id] || '#b9c1dd', '#fff'], 6); anim(e.firstElementChild, [{ transform: 'none', opacity: 1 }, { transform: `scale(1.35) rotate(${c % 2 ? 9 : -9}deg)`, opacity: 0 }], { duration: 230, easing: 'ease-out', fill: 'forwards' }); await wait(25); }
    shake(5, 160); await wait(110);
  }
  let lastCells = [];
  /* 5 連：整個畫面被切開 */
  function rip(c) { if (TEST) return; Snd.rip(); flash(.36, 200); for (const [w, col, d] of [[60, c, 0], [22, '#fff', 0], [8, c, 70]]) fx(420, e => { const q = out3(e / .28), k = e < .3 ? 1 : 1 - (e - .3) / .7; cx.globalAlpha = k; cx.strokeStyle = col; cx.shadowColor = c; cx.shadowBlur = 26; cx.lineWidth = w * k * k + 1; cx.beginPath(); cx.rect(428, 50, 852, 670); cx.clip(); cx.beginPath(); cx.moveTo(400, 610); cx.lineTo(400 + 900 * q, 610 - 520 * q); cx.stroke(); }, d); if (opt.shake) anim($('#shake'), [{ transform: 'none' }, { transform: 'translate(-14px,10px) rotate(-.5deg)', offset: .15 }, { transform: 'translate(10px,-7px) rotate(.35deg)', offset: .45 }, { transform: 'none' }], { duration: 330 }); }
  async function spin(cols) {
    const B = S.B, R = G.resolve(S), jam = B.jam, last = cols[cols.length - 1]; $('#pre').innerHTML = ''; wires([]); moves(); $('#reels').classList.remove('dim'); calm(); heat(-1); if (B.sure) rage(0); await omen(pickOmen(R, B.sure)); seals();
    Snd.lever(); anim($('#mach'), [{ transform: 'translateY(9px)' }, { transform: 'translateY(-3px)', offset: .5 }, { transform: 'none' }], { duration: 240 }); anim($('#lord .lf'), [{ transform: 'none' }, { transform: 'translateX(-16px) rotate(-10deg) scale(1.12)', offset: .5 }, { transform: 'none' }], { duration: 420 });
    /* 逆轉：把中間那欄先往上錯開一格，看起來沒中；全部停好後再掉回來 */
    let fake = null; if (!TEST && isBig(R) && cols.length === 5 && jam < 0 && Math.random() < FEEL.fall) { const f = B.cells.slice(), x = any(2); [f[6], f[7], f[8]] = [B.cells[7], B.cells[8], x && B.cells.some(q => q && q.u === x.u) ? null : x]; if (!G.lines(S, f).length) fake = f; }
    const seen = fake || B.cells, done = COLS.map(c => !cols.includes(c)); if (jam >= 0) setReel(jam); cols.forEach(startReel); let best = 0, on = 0; await wait(FEEL.up);
    const look = () => { const show = seen.map((v, i) => done[Math.floor(i / 3)] ? v : null), ls = G.lines(S, show), t = Math.max(0, ...ls.map(l => l.len)), now = G.active(ls).length, up = t > best || now > on; if (up) { best = Math.max(best, t); wires(ls); slash(ls, now > on ? 300 : 180 + t * 25); Snd.link(now > on ? Math.max(4, t) : t); if (t >= 4 || now > on) shake(4 + t, 200); on = Math.max(on, now); heat(Math.min(4, t - 2 + now)); } moves(ls); return up; };
    { const ls = G.lines(S, seen.map((v, i) => done[Math.floor(i / 3)] ? v : null)); best = Math.max(0, ...ls.map(l => l.len)); on = G.active(ls).length; if (ls.length) { wires(ls); moves(ls); } }
    for (const c of cols) {
      const q = c === last && !fake && done.filter(Boolean).length >= 2 ? G.reach(S, B.cells, done, c) : null, mv = q && q.move && q.move.p < .97 && q.len < 5 ? q.move : null, lv = !q ? 0 : q.len === 5 && q.p > FEEL.odds[5] && q.p < .97 ? 5 : mv && mv.p > FEEL.odds.mv ? 'mv' : q.len === 4 && q.p > FEEL.odds[4] && q.p < .97 ? 4 : q.len === 3 && !best && q.p > FEEL.odds[3] && q.p < .97 && Math.random() > FEEL.skip3 ? 3 : 0;
      if (lv) { const hit = lv === 'mv' ? R.moves.includes(mv.id) : R.top >= lv; await crawl(c, lv, `就差這一欄！${lv === 'mv' ? `發動${MIX[mv.id].name}　${pc(mv.p)}` : `${SYM[q.id].name} ${lv} 連　${pc(q.p)}`}`, hit, Math.min(3, Math.max(0, best - 2) + on)); }
      else drop1(c, Math.min(4, Math.max(0, best - 2) + on));
      done[c] = true; if (fake && c === 2) strip(2).innerHTML = seen.slice(6, 9).map(cell).join('');
      if (look() && best === 5) await wait(200); await wait(c === last ? FEEL.end : FEEL.gap);
    }
    if (fake) {      // 裝作沒中的那一瞬間，魔王在使力，畫面不停
      mood('w'); Snd.slip(); heat(-1); const s = strip(2); s.innerHTML = [...B.cells.slice(6, 9), fake[8]].map(v => cell(v)).join(''); const w = anim($('#lord .lf'), Array.from({ length: 11 }, (_, i) => ({ transform: `translateX(${i % 2 ? -7 : 5}px) rotate(${i % 2 ? -5 : 3}deg) scale(${1 + i * .025})` })), { duration: 380 }), up = anim(s, Array.from({ length: 12 }, (_, i) => ({ transform: `translateY(${-H + (i % 2 ? i * .9 : -i * .5)}px)` })), { duration: 380, fill: 'forwards' }); Snd.beat(.7); await wait(380); if (up) up.cancel(); mood('l');
      anim(s, [{ transform: `translateY(${-H}px)` }, { transform: 'translateY(16px)', offset: .5 }, { transform: 'translateY(-6px)', offset: .75 }, { transform: 'none' }], { duration: 190, easing: 'ease-in' }); await wait(95); Snd.slam(3); flash(.45, 260, '#e6ccff'); shake(16, 300); burst(cellX(2), 460, 24, [HEAT[2], HEAT[4], '#fff'], 14); ring(cellX(2), 460, 330, HEAT[2], 12); done.fill(true); setReel(2);
      const ls = R.lines; wires(ls); slash(ls, 300); Snd.link(Math.max(4, R.top)); moves(ls); heat(4); await wait(240);
    }
    if (R.top === 5) say(SAY.jack, 'l'); else if (isBig(R)) say(SAY.good, 'l'); else if (!R.lines.length) { Snd.no(); mood('w'); heat(-1); } sulk();
  }

  /* ===== 操作 ===== */
  async function guard(f) { if (busy) { skip = true; return; } busy = true; skip = false; mode = null; $('#grid').innerHTML = ''; $('#grid').className = ''; const my = seq; controls(); try { await f(); } finally { if (my === seq) { busy = false; skip = false; if (scene === 'battle') all(); } } }
  function choose(i) { if (busy || S.B.phase !== 'bet' || S.hp <= 1 || !stakes()[i].ok) return; pick = i; i === 3 ? Snd.warn() : Snd.click(); controls(); lit(null); teach(); }
  function paid(n, bet) { Snd.over(); mine(); blood(n); mood('d'); fly(KN.x, KN.y - 60, `−${n}`, '#ff8a7d', 34 + Math.min(30, n)); anim($('#red'), [{ opacity: Math.min(.5, n / 40) }, { opacity: 0 }], { duration: 300 }); shake(Math.min(14, 2 + n / 3)); face('o'); }
  function spinBet() {
    if (busy) { skip = true; return; } if (S.B.phase !== 'bet') return;
    return guard(async () => {
      const s = stakes()[pick], n = S.hp <= 1 ? 0 : s.n; held = held.map(() => false); if (!G.bet(S, n)) return Snd.no(); coach('');
      if (n) { paid(n); if (s.all) { controls(); pick = 1; say(SAY.all, 'd'); await banner('全押', 900, '#ff6a5a'); } else { if (n >= 10) say(SAY.big, 'd'); await wait(260); } }
      { const k = S.B.keep; if (k >= 0) { setReel(k); held[k] = true; } await spin(COLS.filter(c => c !== S.B.jam && c !== k)); }
    });
  }
  function up() {
    if (busy) { skip = true; return; } if (!G.canRaise(S) || allHeld()) return Snd.no();
    return guard(async () => { const cols = COLS.filter(i => !held[i] && i !== S.B.jam), c = G.raiseCost(S); if (!G.raise(S, held)) return; coach(''); c ? paid(c) : mine(); intent(); bag(); say(SAY.raise, 'd'); fly(800, 300, `倍率 ${plus(G.raiseMul(S, S.B.raises) + (S.relics.includes('nail') ? S.B.kept * G.WAY.nail : 0))}`, '#ffd45a', 40); await wait(260); await spin(cols); });
  }
  function toggle(i) { if (busy || mode || S.B.phase !== 'choose' || i === S.B.jam) return; held[i] = !held[i]; held[i] ? Snd.hold() : Snd.unhold(); anim(reels[i], [{ transform: 'scale(.96)' }, { transform: 'none' }], { duration: 110 }); preview(); controls(); }

  /* 連線上的東西從盤面飛出去打敵人。at：哪幾格，(tx,ty)：打在哪，ms：飛多久，z：大小 */
  const TINT = { sword: '#a9d4ff', dagger: '#ffd9a0', bomb: '#ff8a3a', skull: '#b066ff', diamond: '#7fe0ff', heart: '#ff7a96', shield: '#7fc0ff' };
  function bolt(id, at, tx, ty, ms, z = 60) {
    const from = at.length ? at.map(i => [cellX(Math.floor(i / 3)), cellY(i % 3)]) : [[KN.x + 90, KN.y]], c = TINT[id], p = img('i_' + id), m = (from.length - 1) / 2;
    from.forEach(([x0, y0], i) => { const bx = (i - m) * 46, pos = q => { const u = q * q, v = 1 - u; return [v * v * x0 + 2 * v * u * (x0 + tx + bx * 3) / 2 + u * u * tx, v * v * y0 + 2 * v * u * (y0 - 70) + u * u * ty]; };
      fx(ms, e => { const [x, y] = pos(e), [a, b] = pos(Math.max(0, e - .3)), ang = Math.atan2(y - b, x - a); cx.lineCap = 'round'; const g = cx.createLinearGradient(a, b, x, y); g.addColorStop(0, c + '00'); g.addColorStop(1, c); for (const [col, w, o] of [[g, z * .8, .35], [g, z * .42, 1], ['#ffffff', z * .12, .7]]) { cx.globalAlpha = o; cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath(); cx.moveTo(a, b); cx.lineTo(x, y); cx.stroke(); }
        cx.globalAlpha = 1; if (p && p.complete && p.naturalWidth) { cx.translate(x, y); cx.rotate(id === 'sword' || id === 'dagger' ? ang + Math.PI / 4 : e * 5); cx.drawImage(p, -z / 2, -z / 2, z, z); } }); });
    at.forEach(i => { const e = strip(Math.floor(i / 3)).children[i % 3]; anim(e && e.firstElementChild, [{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 240, easing: 'ease-out' }); });
  }
  /* 大招：線上的東西先飛到盤面上方聚成一束、對準敵人，往後一縮再砸過去。全程都在動 */
  const COIL = .34;
  function volley(id, at, tx, ty, ms, z, hold = COIL) {
    const from = at.length ? at.map(i => [cellX(Math.floor(i / 3)), cellY(i % 3)]) : [[KN.x + 90, KN.y]], c = TINT[id], p = img('i_' + id), m = (from.length - 1) / 2, blade = id === 'sword' || id === 'dagger';
    from.forEach(([x0, y0], i) => { const gx = tx + (i - m) * 74, gy = ty + 172 + Math.abs(i - m) * 16, pos = e => { if (e < hold) { const u = out3(e / hold); return [x0 + (gx - x0) * u, y0 + (gy - y0) * u]; } const t = (e - hold) / (1 - hold), u = t * t * (4.4 * t - 3.4); return [gx + (tx - gx) * u, gy + (ty - gy) * u]; };
      fx(ms, e => { const [x, y] = pos(e), [a, b] = pos(Math.max(0, e - .1)), s = z * (1 + .4 * Math.min(1, e / hold)), g = cx.createLinearGradient(a, b, x, y); g.addColorStop(0, c + '00'); g.addColorStop(1, c); cx.lineCap = 'round';
        if (Math.hypot(x - a, y - b) > 20) for (const [col, w, o] of [[g, s * .9, .4], [g, s * .5, 1], ['#ffffff', s * .14, .8]]) { cx.globalAlpha = o; cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath(); cx.moveTo(a, b); cx.lineTo(x, y); cx.stroke(); }
        cx.globalAlpha = 1; if (p && p.complete && p.naturalWidth) { cx.translate(x, y); cx.rotate(blade ? Math.atan2(ty - y - 1, tx - x) + Math.PI / 4 : (i % 2 ? -1 : 1) * e * 6); cx.drawImage(p, -s / 2, -s / 2, s, s); } }); });
    at.forEach(i => { const e = strip(Math.floor(i / 3)).children[i % 3]; anim(e && e.firstElementChild, [{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 240, easing: 'ease-out' }); });
  }
  /* 集中線：從畫面四周射向敵人，每格都換位置。只畫在右邊，不蓋到她 */
  function rush(x, y, ms) {
    fx(ms, e => { cx.beginPath(); cx.rect(430, 50, 850, 670); cx.clip(); cx.translate(x, y); cx.fillStyle = '#fff'; cx.globalAlpha = .75 * (1 - e * .5); for (let i = 0; i < 30; i++) { const t = i / 30 * 6.28 + Math.random() * .2, r = 175 + Math.random() * 130, w = .008 + Math.random() * .016; cx.beginPath(); cx.moveTo(Math.cos(t) * r, Math.sin(t) * r * .75); cx.lineTo(Math.cos(t - w) * 900, Math.sin(t - w) * 900); cx.lineTo(Math.cos(t + w) * 900, Math.sin(t + w) * 900); cx.fill(); } });
  }
  /* 衝擊波：一圈往外擴的光環＋放射線 */
  function ring(x, y, R, c, n = 14) {
    const a = Array.from({ length: n }, (_, i) => [i / n * 6.28 + Math.random() * .3, .55 + Math.random() * .6, 3 + Math.random() * 6]);
    fx(360, e => { const q = out3(e), k = 1 - e; cx.translate(x, y); cx.beginPath(); cx.ellipse(0, 0, R * q, R * q * .72, 0, 0, 6.3); for (const [col, w, o] of [[c, 40, .3], ['#fff', 15, 1]]) { cx.globalAlpha = k * o; cx.strokeStyle = col; cx.lineWidth = w * k * k + 1; cx.stroke(); } cx.globalAlpha = k; cx.fillStyle = '#fff'; for (const [t, l, w] of a) { cx.save(); cx.rotate(t); cx.beginPath(); cx.moveTo(R * (.25 + q * .5), -w * k); cx.lineTo(R * (.5 + q * l * 1.3), 0); cx.lineTo(R * (.25 + q * .5), w * k); cx.fill(); cx.restore(); } });
  }
  /* 蓄力：光往線的中間收 */
  function gather(at, c, ms) {
    if (!at.length) return; const x = at.reduce((a, i) => a + cellX(Math.floor(i / 3)), 0) / at.length, y = at.reduce((a, i) => a + cellY(i % 3), 0) / at.length, a = Array.from({ length: 18 }, () => [Math.random() * 6.28, 150 + Math.random() * 190, 2 + Math.random() * 4]);
    fx(ms, e => { cx.translate(x, y); cx.lineCap = 'round'; cx.strokeStyle = c; cx.globalAlpha = Math.min(1, e * 2); for (const [t, d, w] of a) { const r = d * (1 - e * e); cx.lineWidth = w; cx.beginPath(); cx.moveTo(Math.cos(t) * r, Math.sin(t) * r * .6); cx.lineTo(Math.cos(t) * (r + 46), Math.sin(t) * (r + 46) * .6); cx.stroke(); } });
  }
  /* 小下：敵人被打歪、停一瞬間，還沒站穩就吃到下一下。dir：往哪邊歪 */
  function jolt(dir, p) {
    const b = $('#body'), a = 16 + p * 18, x = `translate(${dir * a}px,${-3 - p * 6}px) rotate(${dir * (4 + p * 5)}deg) scale(${1.07 + p * .06},${.93 - p * .06})`; b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 45 / rate());
    anim(b, [{ transform: x }, { transform: `translate(${dir * (a - 5)}px,-2px) rotate(${dir * 4}deg) scale(1.06,.94)`, offset: .12 }, { transform: x, offset: .24 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  }
  /* 最後一擊。p：0～1 的力道。打中：背景閃白＋敵人黑影一瞬間 → 敵人全白狂抖、鏡頭一路推近、集中線（停的只有敵人的位置，畫面不停） → 炸開、打飛、彈回來 */
  async function finish(v, p, c, big) {
    const b = $('#body'), st = $('#stage').classList, X = FOE.x, Y = FOE.y, a = 8 + p * 15, stop = big ? 70 + p * 75 : 30 + p * 40, z = big ? p * .07 : 0, sq = k => `scale(${1 + .12 * k + p * .1},${1 - .1 * k - p * .08})`; Snd.heavy(p); b.classList.add('flash');
    if (big) { st.add('imp'); setTimeout(() => st.remove('imp'), 38 / rate()); rush(X, Y, stop + 40); if (opt.shake) anim($('#shake'), [{ transform: 'none' }, { transform: `scale(${1 + z})` }], { duration: stop + 16, easing: 'cubic-bezier(.2,.8,.4,1)', composite: 'add' }); }
    const n = Math.max(3, Math.round(stop / 16)); anim(b, Array.from({ length: n + 1 }, (_, i) => ({ transform: `translate(${(i % 2 ? -1 : 1) * a * (1 - i / n * .5)}px,${(i % 3 - 1) * p * 5}px) ${sq(1 - i / n * .4)}` })), { duration: stop + 16 }); await wait(stop); b.classList.remove('flash'); st.remove('fin', 'imp');
    Snd.blow(p); const num = fly(X, Y - 4, v, '#fff', 58 + p * 62, 'dmg'); if (num) anim(num, [{ scale: 1.15 }, { scale: .9, offset: .5 }, { scale: 1.06, offset: .75 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
    ring(X, Y, 130 + p * 190, c); if (big) setTimeout(() => ring(X, Y + 10, 210 + p * 240, '#fff', 8), 70 / rate()); burst(X, Y, 10 + Math.round(p * 34), ['#fff', c, '#ff5a4a'], 10 + p * 17); if (big) burst(X, Y + 40, Math.round(p * 18), [c, '#fff'], 7 + p * 9);
    anim(b, [{ transform: sq(1) }, { transform: `translate(${18 + p * 74}px,${-10 - p * 46}px) rotate(${5 + p * 17}deg) scale(.97,1.05)`, offset: .2, easing: 'cubic-bezier(.4,0,.9,.6)' }, { transform: `translate(${10 + p * 34}px,0) rotate(${2 + p * 4}deg) scale(1.1,.86)`, offset: .52, easing: 'ease-out' }, { transform: `translate(${4 + p * 12}px,${-3 - p * 9}px) scale(.99,1.03)`, offset: .7 }, { transform: 'none' }], { duration: 340 + p * 300 });
    const q = 6 + p * 25; if (opt.shake) anim($('#shake'), [{ transform: `scale(${1 + z})` }, ...[1, 2, 3, 4, 5, 6, 7].map(i => ({ transform: `translate(${q * (i % 2 ? -1 : 1) * (1 - i / 8)}px,${(i % 3 - 1) * q * .7 * (1 - i / 8)}px) scale(${1 + z * (1 - i / 7) * .7})` })), { transform: 'none' }], { duration: 240 + p * 220, composite: 'add' }); await wait(110 + p * 130);
  }
  /* 打中先停一下（停多久看打掉牠幾成血），再震開 */
  async function hitFoe(d, f = d) {
    const b = $('#body'), p = Math.min(1, f / (S.B.max * .45)), stop = 30 + p * 130; Snd.hit(d ? 6 + p * 34 : 0); b.classList.add('flash'); fly(FOE.x, FOE.y - 10, d, '#fff', 44 + p * 66); await wait(stop); b.classList.remove('flash');
    burst(FOE.x, FOE.y, 6 + Math.round(p * 34), ['#fff', '#ffc928', '#ff5a4a'], 8 + p * 14); const a = 8 + p * 26; anim(b, [0, 1, 2, 3, 4, 5].map(i => ({ transform: `translateX(${a * (i % 2 ? -1 : 1) * (1 - i / 5)}px) scale(${1 + .14 * p * (1 - i / 5)},${1 - .14 * p * (1 - i / 5)})` })), { duration: 200 + p * 220 }); shake(4 + p * 20, 260); await wait(60 + p * 140);
  }
  /* 出招：所有連線先一起亮，接著盾、補血、攻擊各演各的 */
  async function cast(r) { wires(r.lines); slash(r.lines, 300); Snd.cast(r.top); await wait(230); }
  /* 只有 5 連才喊招式名，輪到那條線時才喊：出招的人切進左欄。攻擊的 5 連一定跨兩人，走合體技的切入，這裡只剩盾和紅心 */
  async function shout(id, ms = 720) {
    Snd.link(5); if (TEST) return; document.querySelectorAll('#stage > .fly').forEach(e => e.offsetLeft < 430 && e.remove());
    CUT.show($('#cut'), { who: ['knight'], name: MOVE[id], c: TINT[id], ms, shake: opt.shake }, anim, rate); await wait(230);
  }
  /* 連續出招：每條線打一下，由小到大、越打越快，最大的留到最後給足停頓和震動。前面幾下加起來不超過 LEAD 毫秒，線再多也不拖 */
  const LEAD = 940, SPOT = [[-118, -58], [128, 34], [-116, 50], [126, -46], [-52, -92], [72, 74], [-132, -4], [146, -8]];
  async function combo(r, hits, e0, e1, g0, total, five, cells) {
    const chip = hits.find(h => !h.id), hs = hits.filter(h => h.id), n = hs.length - 1; let hp = e0, sum = 0; const pill = $('#pre .dm'), num = pill && pill.querySelector('i'), pop = (k, ms) => anim(pill, [{ transform: `scale(${k})` }, { transform: 'none' }], { duration: ms, easing: 'ease-out' }); if (num && hs.length > 1) num.textContent = 0;
    const drop = v => { sum = Math.min(total, sum + v); if (num) num.textContent = sum; if (hs.length > 1) pop(sum < total ? 1.12 : 1.5, sum < total ? 110 : 420); hp = Math.max(e1, hp - v); foe(hp, hp > e1 ? g0 : undefined); }, pw = v => Math.min(1, v / (S.B.max * .45));
    if (!hs.length) { shoot(r.loose.length ? cells[r.loose[0]].id : 'shield', total); await wait(145); drop(total); return hitFoe(total); }
    if (chip && chip.v) { drop(chip.v); fly(FOE.x + 70, FOE.y + 46, chip.v, '#ffe9b0', 28, 'dmg'); }
    /* 每一下 = 飛過去（最多 FLY 毫秒）＋打中後停一下，後面的越來越短 */
    const FLY = 145, gap = i => Math.max(105, Math.min(300, LEAD / n * 1.25) * (1 - .4 * (n > 1 ? i / (n - 1) : 0)));
    for (let i = 0; i < n; i++) {
      const h = hs[i], p = pw(h.v), [dx, dy] = SPOT[i % SPOT.length], tx = FOE.x + dx * .55, ty = FOE.y + dy * .5; if (h === five) await shout(h.id);
      const ms = i ? Math.min(FLY, gap(i) * .6) : FLY; wires(hs.length > 1 && !r.lines.some(l => l.at === h.at) ? r.lines : [h]); bolt(h.id, h.at, tx, ty, ms + 12, 46 + p * 16); await wait(ms);
      weapon(h.id, h.len, p * .5, tx, ty, .62); drop(h.v); Snd.hit(5 + p * 14); jolt(dx < 0 ? 1 : -1, p); fly(FOE.x + dx, FOE.y + dy, h.v || '擋住', h.v ? '#fff' : '#8cc8ff', 32 + p * 20, 'dmg'); burst(tx, ty, 7, ['#fff', TINT[h.id]], 8); shake(3 + p * 6, 120); await wait(gap(i) * .4);
    }
    /* 最大的一條。力道看打掉幾成血，但連得長、打破一段、打倒都保底夠重 */
    const h = hs[n], c = TINT[h.id], p = Math.max(pw(total), h.len > 4 ? .95 : h.len > 3 ? .55 : 0, r.kill || r.stop ? .7 : 0, n ? .35 : 0), slow = n || h.len > 3 || p > .4, ms = slow ? 250 : 130; wires([h]); if (h === five) { await shout(h.id); rip(c); await wait(230); }
    if (slow) { $('#stage').classList.add('fin'); gather(h.at, c, ms * .5); Snd.charge(ms / 1000 / opt.spd); volley(h.id, h.at, FOE.x, FOE.y, ms + 8, 62 + p * 26); } else { slash([h], 160); bolt(h.id, h.at, FOE.x, FOE.y, ms + 8, 60 + p * 30); }
    await wait(ms); drop(1e9); weapon(h.id, h.len, p, FOE.x, FOE.y, 1.15); await finish(h.v, p, c, slow); wires(r.lines);
  }
  /* ===== RPG 招式式（節奏和結構照技能 slot-feel 樣張的 rpg）=====
     圖示離開盤面打敵人，每一下跳數字，中央的總傷害一路往上衝。整盤倍率是相加的，所以每一項倍率本身就是一擊，打出它貢獻的那份。
     mul：每項倍率間隔；coil：聚起來多久；hits／gap：最後一擊前的連打；hold：總傷害停留。3 連常出現，一定要短 */
  const RPG = { 3: { icon: 135, rest: 210, mul: 330, size: 74, hold: 0 }, 4: { icon: 110, rest: 240, mul: 430, size: 104, coil: 420, hits: 4, gap: 88, hold: 260 }, 5: { icon: 100, rest: 250, mul: 540, size: 140, coil: 900, hits: 8, gap: 104, hold: 420 } };
  let camK = 1, camA = null; const cam = (k, ms, ease = 'cubic-bezier(.3,0,.4,1)') => { if (!opt.shake || TEST) return; const a = anim($('#shake'), [{ transform: `scale(${camK})` }, { transform: `scale(${k})` }], { duration: ms, easing: ease, fill: 'forwards' }); if (camA) { const o = camA; setTimeout(() => o.cancel(), 0); } camA = a; camK = k; };
  const cineOff = () => { $('#stage').classList.remove('cine', 'void'); if (camK !== 1) { const k = camK; if (camA) camA.cancel(); camA = null; camK = 1; anim($('#shake'), [{ transform: `scale(${k})` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' }); } };
  /* 中央的總傷害。v 變大時跳上去，t：0～1 越後面越大越紅 */
  const TONE = ['#ffffff', '#ffe9a8', '#ffc24a', '#ff7a5a', '#ff4f9a'];
  function bigNum(v, t, lv, slam = 0) { const e = $('#big'), z = 46 + (RPG[lv].size - 46) * t; e.textContent = v.toLocaleString('en-US'); e.style.fontSize = `${z}px`; e.style.color = TONE[Math.min(4, Math.floor(t * 4.99))]; e.style.opacity = 1; anim(e, [{ transform: `translate(-50%,-50%) scale(${1.35 + t * .3 + slam}) rotate(${(Math.random() - .5) * 5}deg)` }, { transform: 'translate(-50%,-50%) scale(.95)', offset: .55 }, { transform: 'translate(-50%,-50%)' }], { duration: 210 + slam * 160, easing: 'ease-out' }); }
  /* 倍率的名牌：從左欄飛向敵人，撞上去留在旁邊 */
  function tag(txt, pct, side, c, ms) { if (stalled()) return; const e = document.createElement('div'); e.className = 'mtag'; e.innerHTML = `<span>${txt}</span><b>${pct}</b>`; e.style.setProperty('--c', c); $('#stage').append(e); const X = FOE.x + side * 250, Y = 150 + Math.random() * 60; e.animate([{ transform: 'translate(300px,262px) translate(-50%,-50%) scale(.5)', opacity: 0 }, { transform: `translate(${(300 + X) / 2}px,${Y - 46}px) translate(-50%,-50%) scale(1.05)`, opacity: 1, offset: .22 }, { transform: `translate(${X}px,${Y}px) translate(-50%,-50%) scale(1.28)`, opacity: 1, offset: .36 }, { transform: `translate(${X}px,${Y}px) translate(-50%,-50%)`, opacity: 1, offset: .48 }, { transform: `translate(${X + side * 12}px,${Y - 6}px) translate(-50%,-50%)`, opacity: 1, offset: .8 }, { transform: `translate(${X + side * 30}px,${Y - 22}px) translate(-50%,-50%)`, opacity: 0 }], { duration: (ms * 1.9 + 260) / rate(), easing: 'ease-out' }).onfinish = () => e.remove(); }
  /* 聚力：光往中間收 */
  const draw = (X, Y, ms, c) => fx(ms, e => { cx.translate(X, Y); cx.lineCap = 'round'; cx.strokeStyle = c; cx.lineWidth = 3; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 520 * (1 - (e * 2 + i / 40) % 1); cx.globalAlpha = .7 * e; cx.beginPath(); cx.moveTo(Math.cos(a) * r, Math.sin(a) * r * .7); cx.lineTo(Math.cos(a) * (r + 58), Math.sin(a) * (r + 58) * .7); cx.stroke(); } });
  /* 整個畫面裂成兩半：背景和敵人畫成一張圖，切兩半往外推再合起來。不要複製整個場景，帶濾鏡的格子會把記憶體撐爆 */
  async function split(c) {
    if (!opt.shake || TEST || stalled()) { flash(.3, 200); return wait(200); } const W = 852, Hh = 670, v = document.createElement('div'), tall = $('#foe').classList.contains('tall'), bg = img('bg' + S.B.z), en = img('m_' + S.B.key); v.id = 'rift'; v.style.setProperty('--c', c);
    const half = poly => { const k = document.createElement('canvas'); k.width = W; k.height = Hh; const g = k.getContext('2d'); g.fillStyle = '#0d0a1e'; g.fillRect(0, 0, W, Hh); if (bg && bg.complete && bg.naturalWidth) { const z = Math.max(W / bg.naturalWidth, Hh / bg.naturalHeight); g.globalAlpha = .38; g.drawImage(bg, (W - bg.naturalWidth * z) / 2, 0, bg.naturalWidth * z, bg.naturalHeight * z); g.globalAlpha = 1; } if (en && en.complete && en.naturalWidth) { const h = tall ? 250 : 200, w = h * en.naturalWidth / en.naturalHeight; g.drawImage(en, 372 - w / 2, 205 - h, w, h); } k.style.clipPath = poly; v.append(k); return k; };
    const a = half('polygon(0 0,852px 0,852px 90px,0 590px)'), b = half('polygon(852px 90px,852px 670px,0 670px,0 590px)'); $('#shake').after(v);
    const mv = (e, k) => anim(e, [{ transform: 'none' }, { transform: `translate(${-34 * k}px,${-56 * k}px)`, offset: .6, easing: 'ease-in' }, { transform: `translate(${-38 * k}px,${-61 * k}px)`, offset: .84 }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.1,.9,.2,1)' }); mv(a, 1); mv(b, -1); try { await wait(590); } finally { v.remove(); }
  }
  async function rpg(r, cells, e0, e1, g0) {
    const B = S.B, total = r.net, ls = r.lines.filter(l => SYM[l.id].t === 'dmg').sort((a, b) => a.len - b.len || a.odds - b.odds), top = ls[ls.length - 1], lv = top.len > 3 ? top.len : r.moves.length ? 4 : 3, F = RPG[lv], duo = r.moves.includes('duo'), heavy = lv > 3, weak = r.foe === 2, f = r.foe === .5 ? .5 : 1, bl = l => l.odds * r.bet * f, sumB = ls.reduce((a, l) => a + bl(l), 0), Q = [];
    /* 先把這次傷害拆成一下一下，加起來剛好等於實際傷害 */
    if (r.chip) Q.push({ t: 'chip', v: r.chip * f }); for (const l of ls) if (!heavy || duo && lv === 4 || l !== top) Q.push({ t: 'line', l, v: bl(l) }); for (const m of r.m) Q.push({ t: 'mul', n: mulName(m[0]), p: plus(m[1]), v: sumB * (m[1] - 1) });
    if (duo && lv === 5) Q.push({ t: 'duo', v: r.more / r.foe * f }); if (weak) Q.push({ t: 'weak', v: Q.reduce((a, q) => a + q.v, 0) }); if (heavy) Q.push(duo && lv === 4 ? { t: 'end', at: [...new Set(ls.flatMap(l => l.at))], v: r.more / r.foe * f * (weak ? 2 : 1) } : { t: 'end', at: top.at, v: bl(top) * (weak ? 2 : 1) });
    { let arm = Math.max(0, r.dmg - r.net), sum = 0, raw = 0; for (const q of Q) { raw += q.v; const u = Math.min(r.dmg, Math.round(raw)) - sum; sum += u; q.v = u; } Q[Q.length - 1].v += r.dmg - sum; for (const q of Q) { const c = Math.min(arm, q.v); q.v -= c; arm -= c; } }
    let hp = e0, got = 0, n = 0; const steps = Q.length + (heavy ? F.hits : 0), prog = () => Math.min(1, n / steps), lineC = TINT[top.id], X = FOE.x, Y = FOE.y;
    const land = (v, k, id, o = {}) => { n++; got += v; hp = Math.max(e1, hp - v); foe(hp, hp > e1 ? g0 : undefined); const [dx, dy] = SPOT[n % SPOT.length], x0 = X + dx * .5, y0 = Y + dy * .45, c = o.c || TINT[id]; weapon(id, 3, k * .6, x0, y0, .6 + k * .32); ring(x0, y0, 70 + k * 130, c, 8); burst(x0, y0, 8 + Math.round(k * 22), ['#fff', c], 8 + k * 9); Snd.hit(8 + k * 30); jolt(dx < 0 ? 1 : -1, .25 + k * .6); shake(4 + k * 11, 150); if (v && !o.quiet) fly(X + dx * 1.25, Y + dy, v.toLocaleString('en-US'), '#fff', 32 + k * 26, 'dmg'); bigNum(got, prog(), lv); if (k > .45) flash(.08 + k * .12, 140, c); };
    const st = $('#stage').classList; st.add('cine'); wires(r.lines); Snd.cast(r.top); cam(heavy ? 1.05 : 1.025, 260); await wait(heavy ? 240 : 170);
    for (const [qi, q] of Q.entries()) {
      const late = qi / Math.max(1, Q.length - 1);
      if (q.t === 'chip') { const id = cells[r.loose[0]].id; r.loose.slice(0, 7).forEach((i, k) => bolt(cells[i].id, [i], X + (k % 3 - 1) * 50, Y + 20, 150 + k * 12, 34)); await wait(150); land(q.v, .1, id); await wait(heavy ? 90 : 60); }
      else if (q.t === 'line') {      // 圖示一個個飛出去，各打一下
        const l = q.l, each = Math.floor(q.v / l.len); wires([l]); Snd.link(3); for (let i = 0; i < l.len; i++) { bolt(l.id, [l.at[i]], X + (i - 1) * 34, Y + (i % 2 ? 16 : -14), F.icon + 40, 58 + i * 8); await wait(F.icon + 30); land(i === l.len - 1 ? q.v - each * (l.len - 1) : each, .16 + i * .15, l.id); await wait(Math.max(20, 62 - i * 16)); } await wait(heavy ? 90 : 40); }
      else if (q.t === 'mul' || q.t === 'weak' || q.t === 'duo') {      // 倍率：名牌飛過去撞上敵人，越後面越重
        const k = .3 + late * .5, c = HEAT[Math.min(4, 1 + Math.round(late * 3))], ms = F.mul * (q.t === 'mul' ? 1 : 1.15); wires(r.lines); tag(q.t === 'weak' ? '破綻' : q.t === 'duo' ? '追擊' : q.n, q.t === 'weak' ? '×2' : q.t === 'duo' ? '再補一擊' : q.p, qi % 2 ? 1 : -1, c, ms); Snd.charge(ms * .34 / 1000 / opt.spd); cam(Math.min(1.16, camK + .018), ms * .5); heat(Math.min(4, 1 + Math.round(late * 3))); await wait(ms * .34); Snd.stack(qi, heavy); land(q.v, k, top.id, { c }); await wait(ms * .66); }
      else {      // 收尾：全部聚起來、後縮、砸過去
        const lines5 = lv === 5; st.add('void'); wires(duo && !lines5 ? ls : [top]); if (lines5 && !(top.len > 3 && G.cross(S, top))) await shout(top.id, 1000); Snd.riser(lv, F.coil / 1000 / rate()); draw(X, Y + 130, F.coil * .8, lineC); volley(top.id, q.at, X, Y, F.coil, lines5 ? 86 : 72, .74); cam(lines5 ? 1.2 : 1.12, F.coil); await wait(F.coil); Snd.stopRiser(); flash(lines5 ? .5 : .28, 180, lineC); rush(X, Y, 180);
        const cut0 = Math.floor(q.v * (lines5 ? .3 : .5) / F.hits); for (let i = 0; i < F.hits; i++) { land(cut0, .35 + i / F.hits * .45, duo && !lines5 ? ls[i % ls.length].id : top.id, { c: i % 2 ? HEAT[4] : lineC }); await wait(F.gap - i * (lines5 ? 5 : 2)); }
        const left = q.v - cut0 * F.hits; if (lines5) { st.add('black'); cam(1.32, 380); rip(lineC); await wait(330); st.remove('black'); Snd.slash(); await split(lineC); } else { cam(camK + .04, 120); Snd.slash(); cut(X, Y + 20, 330, -.6, '#ffffff'); cut(X, Y + 20, 330, Math.PI + .6, lineC, 50); await wait(150); }
        got += left; hp = e1; foe(hp); weapon(top.id, lv, 1, X, Y, 1.3);
      }
    }
    /* 總傷害砸出來 */
    hp = e1; foe(hp); const P2 = lv === 5 ? 1 : lv === 4 ? .6 : Math.min(.45, .15 + total / (B.max * 1.4) * .3); st.remove('void'); bigNum(total, 1, lv, heavy ? .9 : .35); Snd.total(P2); if (heavy) { await finish('', P2, lineC, true); } else { jolt(1, .9); burst(X, Y, 20, ['#fff', lineC], 13); ring(X, Y, 200, lineC); shake(9, 200); await wait(150); }
    if (lv === 5) { cam(1.1, 400); for (let i = 0; i < 6; i++) { const x0 = X + (Math.random() - .5) * 560, y0 = 90 + Math.random() * 380; blast(x0, y0, 90 + Math.random() * 60); ring(x0, y0, 190, i % 2 ? HEAT[4] : lineC, 10); burst(x0, y0, 14, [lineC, HEAT[4], '#fff'], 14); shake(7, 130); i % 2 || Snd.boom(.45); if (i % 3 === 0) bigNum(total, 1, 5, .1); await wait(128); } }
    if (F.hold) await wait(F.hold); cineOff(); const e = $('#big'); anim(e, [{ opacity: 1, transform: 'translate(-50%,-50%)' }, { opacity: 0, transform: 'translate(-50%,-90%) scale(.9)' }], { duration: 300, easing: 'ease-in' }); e.style.opacity = 0; heat(-1); wires(r.lines);
  }
  /* 各種武器的打擊特效。k：圖案，len：幾連，p：0～1 的力道 */
  async function weapon(k, len, p, X = FOE.x, Y = FOE.y, m = 1) {
    const R = (95 + len * 12 + p * 50) * m, lite = m < 1, d = Math.random() < .5;
    if (k === 'sword') { Snd.slash(); cut(X, Y + 24 * m, R, lite && d ? .65 + Math.PI : -.65, '#a9d4ff'); if (len > 3) { cut(X, Y + 24 * m, R, Math.PI + .65, '#a9d4ff', 60); setTimeout(Snd.slash, 60 / rate()); } if (len > 4) cut(X, Y + 40 * m, R * 1.35, .05, '#c79bff', 120); }
    else if (k === 'dagger') { const n = lite ? 3 : len * 2 - 2; for (let i = 0; i < n; i++) { Snd.stab(); cut(X + ((i * 47 % 90) - 45) * m, Y + ((i * 31 % 70) - 25) * m, R * .75, [-.5, .6, -1.1, .15, 1.2][i % 5] + (i % 2 ? Math.PI : 0), '#ffd9a0', 0, .4); await wait(lite ? 22 : 34); } }
    else if (k === 'bomb') { Snd.boom(lite ? .5 : 1); blast(X, Y, R * .85); }
    else if (k === 'skull') { Snd.curse(lite ? .5 : 1); vortex(X, Y, R * 1.1); }
    else if (k === 'diamond') { Snd.crystal(); shards(X, FOE.y + 78, R * .85, lite ? 3 : len * 2 - 1); }
    else { Snd.slash(); cut(X, Y + 24 * m, R, -.65, TINT[k]); }
  }
  function go() {
    if (busy) { skip = true; return; } if (S.B.phase !== 'choose') return;
    return guard(async () => {
      const B = S.B, cells = B.cells, e0 = B.hp, g0 = B.gates.slice(), bet0 = B.bet, foe0 = B.intent.weak ? 2 : B.intent.guard ? .5 : 1, out = G.strike(S), { r, hits } = out, five = r.lines.filter(l => l.len === 5).sort((a, b) => b.odds - a.odds)[0], name5 = async t => { const ls = r.lines.filter(l => SYM[l.id].t === t); if (ls.length) wires(ls); if (five && ls.includes(five)) await shout(five.id); }; held = held.map(() => false); $('#pre .re')?.remove(); coach(''); $('#stage').classList.remove('allin');
      const big = r.top === 5 || r.net >= B.max * .6; const war = r.lines.some(l => SYM[l.id].t === 'dmg'); r.bet = bet0; r.foe = foe0; if (r.lines.length && !war) await cast(r);
      if (r.chip && !war) { r.loose.forEach(i => fly(cellX(Math.floor(i / 3)), cellY(i % 3), r.each, '#ffe9b0', 34)); Snd.pop(0); await wait(190); }
      face(r.dmg ? 'a' : r.block ? 'g' : 'n');
      { const a = out.log, i = a.findIndex(e => e.t === 'block'), j = a.findIndex(e => e.t === 'hurt' || e.t === 'heal'); if (j >= 0 && i > j) a.splice(j, 0, a.splice(i, 1)[0]); }      // 先盾、再補血、最後攻擊
      for (const ev of out.log) {
        if (ev.t === 'miss') { mood('w'); lastCells = cells; await crumble(); banner(r.chip ? '只有擦傷……' : '沒中……', 640, '#b9c1dd'); say(SAY.miss, 'w'); await wait(110); }
        else if (ev.t === 'hurt') { mine(ev.hp); fly(KN.x, KN.y - 40, `−${ev.v}`, '#ff8a7d'); await wait(120 * FEEL.turn); }
        else if (ev.t === 'heal') { await name5('heal'); Snd.cure(); light(KN.x, KN.y, 14 + r.top * 4); mine(ev.hp); fly(KN.x, KN.y - 40, `+${ev.v}`, '#8df09a', 44); await wait(260 * FEEL.turn); }
        else if (ev.t === 'block') { await name5('block'); Snd.ward(); barrier(KN.x + 96, KN.y + 30, 110 + r.top * 8); fly(KN.x + 80, KN.y + 40, `格擋 ${ev.v}`, '#8cc8ff', 36); await wait(200 * FEEL.turn); }
        else if (ev.t === 'hit') { if (ev.armor) fly(FOE.x + 130, FOE.y + 40, `護甲擋 ${ev.armor}`, '#8cc8ff', 28); if (!ev.v) { Snd.block(); await wait(260 * FEEL.turn); continue; } if (war && !TEST) { const X = r.lines.filter(l => l.len > 3 && G.cross(S, l)).sort((a, b) => b.len - a.len)[0]; if (X) { wires([X]); await bond(TINT[X.id], X.len > 4 && MOVE[X.id]); bonds++; } await rpg(r, cells, e0, ev.ehp, g0); if (big) say(SAY.jack, 'l'); continue; } const many = hits.filter(h => h.id).length > 1; await combo(r, hits, e0, ev.ehp, g0, ev.v, five && SYM[five.id].t === 'dmg' ? hits.findLast(h => h.id === five.id && h.len === 5) : null, cells); if (big) say(SAY.jack, 'l'); if (big && ev.ehp) { document.querySelectorAll('.fly.dmg').forEach(e => e.remove()); await banner(many ? `會心一擊 ${ev.v}` : '會心一擊！', 560, '#e6ccff'); } await wait(180 * FEEL.turn); }
        else if (ev.t === 'sip') { Snd.poison(); foe(ev.ehp); fly(FOE.x, FOE.y, `${ev.drain ? '吸血' : '喝掉'} ${ev.v}`, '#ff8a7d', 38); await wait(420 * FEEL.turn); }
        else if (ev.t === 'back' && ev.foe) { face('g'); Snd.block(); shoot('shield', ev.v); await wait(170 * FEEL.turn); foe(ev.ehp); await hitFoe(ev.v); await wait(140 * FEEL.turn); }
        else if (ev.t === 'back') { Snd.heal(); blood(ev.v, 1); mine(ev.hp); fly(KN.x, KN.y - 40, `拿回 ${ev.v}`, '#8df09a', 40); await wait(300 * FEEL.turn); }
        else if (ev.t === 'reflect') { Snd.hurt(); mine(ev.hp); face('h'); shake(8); fly(KN.x, KN.y - 40, `彈回 ${ev.v}`, '#ff8a7d', 38); await wait(360 * FEEL.turn); }
        else if (ev.t === 'goo') { Snd.poison(); fly(800, 420, `黏液 ×${ev.v}`, '#c5e58a', 38); await wait(360 * FEEL.turn); }
        else if (ev.t === 'mirror') { Snd.block(); foe(ev.ehp); fly(FOE.x, FOE.y - 40, '彈回去！', '#8cc8ff', 40); await hitFoe(ev.v); await wait(160 * FEEL.turn); }
        else if (ev.t === 'gate') { Snd.block(); shake(12, 260); burst(FOE.x, FOE.y, 22, ['#fff', '#ffd45a', '#ff8a7d'], 12); fly(FOE.x, FOE.y + 50, `打破一段！還有 ${ev.left} 段`, '#ffd45a', 40); if (ev.got) { blood(ev.got, 1); await wait(260 * FEEL.turn); mine(ev.hp); fly(KN.x, KN.y - 60, `拿回 ${ev.got}`, '#8df09a', 42); } await wait(420 * FEEL.turn); }
        else if (ev.t === 'angry') { Snd.warn(); shake(14, 420); await banner(ev.text, 1000, '#ff6a5a'); }
        else if (ev.t === 'attack') {
          anim($('#body'), [{ transform: 'none' }, { transform: 'translateX(26px) scale(1.06)', offset: .3 }, { transform: 'translateX(-104px) scale(1.1)', offset: .55 }, { transform: 'none' }], { duration: 330 }); await wait(170 - PRE); if (ev.d) slam(ev.d); await wait(PRE); mine(ev.hp);
          if (ev.b) { if (!ev.d) face('g'); Snd.block(); fly(KN.x + 90, KN.y + 50, `擋 ${ev.b}`, '#8cc8ff', 28); }
          if (ev.d) { if (ev.hp > 0) say(ev.hp <= S.maxHp * CFG.danger ? SAY.low : SAY.hurt, 'w'); face('h'); $('#knight').classList.add('flash'); setTimeout(() => $('#knight').classList.remove('flash'), 80); Snd.hurt(); shake(6 + ev.d); ouch(ev.d); }
          await wait(300 * FEEL.turn);
        }
        else if (ev.t === 'win') { const b = $('#body'); b.classList.add('flash'); Snd.hit(60); shake(20, 420); await wait(260 * FEEL.turn); burst(FOE.x, FOE.y, 50, ['#fff', '#ffc928', '#ff5a4a', '#6fe3ff'], 17); Snd.win(); face('w'); anim(b, [{ transform: 'scale(1.1)', opacity: 1 }, { transform: 'scale(1.5,.05)', opacity: 0 }], { duration: 260, fill: 'forwards' }); await banner('打倒了！', 700); if (ev.got) { say(SAY.win, 'l', 5000); blood(ev.got, 1); await wait(420 * FEEL.turn); mine(ev.hp); Snd.heal(); fly(KN.x, KN.y - 60, `贏回 ${ev.got}`, '#8df09a', 50); await wait(620 * FEEL.turn); } out.win = ev; }
        else if (ev.t === 'lose') { Snd.lose(); hush(); mood('w'); face('d'); await wait(900 * FEEL.turn); }
      }
      await rob(out);
      if (out.end) { scene = 'after'; setTimeout(() => out.end === 'win' ? won(out.win) : over(false), 0); }
    });
  }

  /* ===== 背包 ===== */
  async function useItem(i) {
    if (busy || !S || !['battle', 'doors', 'shop', 'rest', 'event', 'reward'].includes(scene) || !S.items[i]) return; const no = G.cantUse(S, i); if (no) { Snd.no(); return fly(KN.x, 560, no, '#ffd45a', 26); }
    mode = null; const o = G.use(S, i), n = ITEM[o.id].name; hideTip(); Snd.pop(3);
    if (o.id === 'potion') { store.set('bet_drunk', 1); Snd.heal(); fly(KN.x, KN.y - 40, `+${o.v}`, '#8df09a', 50); burst(KN.x, KN.y, 18, ['#8df09a', '#fff', '#c79bff'], 9); say(SAY.drink, 'l'); } else { fly(KN.x, KN.y - 60, n, '#ffd45a', 40); say(SAY.item, 'l'); }
    if (o.id === 'mirror' || o.id === 'thorn') { face('g'); Snd.block(); } if (o.id === 'stone') { fly(FOE.x, FOE.y, '露出破綻！', '#ffd45a', 44); shake(6); burst(FOE.x, FOE.y, 24, ['#b8bdcc', '#fff'], 9); }
    if (o.id === 'magnet') { setReel(Math.floor(o.at / 3)); burst(cellX(Math.floor(o.at / 3)), cellY(o.at % 3), 20, ['#8df09a', '#fff'], 9); Snd.group(3); }
    if (scene === 'battle') { const f = $('#knight').dataset.f; all(); if (f === 'g') face('g'); } else { mine(); bag(); if (redraw) redraw(); }
  }
  /* 拿道具：背包滿了就問要換掉哪一個 */
  function take(id, then) {
    if (!G.full(S)) { S.items.push(id); bag(); return then(); } scene = 'swap'; redraw = null;
    ov(`<h2>背包滿了，要換掉哪一個？</h2><p>新的：<b class="gold">${ITEM[id].name}</b>　${G.itemDesc(id, G.zone(S))}</p><div class="row">${S.items.map((k, i) => itemCard(k, i)).join('')}</div>${skipBtn('不拿新的')}`); onPick(i => { G.drop(S, i); S.items.push(id); bag(); then(); }); $('.skip').onclick = then;
  }

  /* ===== 場景 ===== */
  const hideTip = () => { $('#tip').style.display = 'none'; };
  const ov = (html, full) => { $('#hand').classList.remove('on'); html = own(html); const o = $('#ov'); $('#ban').getAnimations().forEach(a => a.cancel()); o.innerHTML = html; o.className = html ? 'on' + (full ? ' full split' : '') : ''; hideTip(); document.querySelectorAll('.fly,.drop').forEach(e => e.remove()); };
  const onPick = f => document.querySelectorAll('#ov .pick').forEach((b, i) => b.onclick = () => { if (!b.disabled) { Snd.click(); f(i); } });
  const skipBtn = t => `<button class="btn skip">${t} <kbd>Esc</kbd></button>`, goBtn = t => `<button class="btn pick" style="height:56px;font-size:22px">${t} <kbd>空白</kbd></button>`;
  const num = i => `<span class="num">${i + 1}</span>`, price = n => `<div class="price">${ART.icon('coin')}${n}</div>`, icons = add => Object.entries(add).map(([k, v]) => `<div>${ART.icon(k)}<b>＋${v}</b></div>`).join('');
  /* 一組戰利品：拿了之後，連線機率和 3 連賠率各變成多少（變好綠色、變差紅色） */
  const pct = v => `${Math.round(v * 100)}%`, diff = (t, a, b, f) => `<div><span>${t}</span><span>${a === null ? '' : `${f(a)} → `}<b class="${a === null ? '' : b > a ? 'dfu' : b < a ? 'dn' : ''}">${f(b)}</b></span></div>`;
  const packCard = (id, i, extra = '', cls = 'mid') => {
    const p = { ...PACK[id], add: G.packAdd(S, id) }, k = Object.keys(p.add)[0], got = G.gain(S, p.add), top8 = G.room2(S, k) <= p.add[k], k0 = G.kinds(S), k1 = G.kinds(S, got), w = k === 'wild', n = G.count(S, k), lack = CFG.kindNeed - n - (got[k] || 0), key = w ? '' : k, old = w || n;
    return `<button class="card pick ${cls}">${num(i)}<div class="pk">${got[k] ? icons(got) : ART.icon(k)}</div><h4>${p.name}</h4><div class="d">${SYM[k].desc}${got[k] && top8 ? `<p class="cap">拿了就帶滿 ${G.most(k)} ${w ? '片' : '件'}</p>` : got[k] ? '' : '<p class="cap">已經帶滿了</p>'}${k1 > k0 ? `<p class="cap kn">湊成 ${k1} 種武器，整盤倍率 ${plus(G.kindMul(k1))}</p>` : SYM[k].t === 'dmg' && lack > 0 ? `<p class="cap">再 ${lack} 件就算一種武器</p>` : ''}</div><div class="df">${diff(w ? '任何連線' : '連線機率', old ? G.rate(S, key) : null, G.rate(S, key, got), pct)}${w ? '' : diff('3 連賠率', n ? G.odds(S, k, 3, n) : null, G.odds(S, k, 3, n + (got[k] || 0)), x)}</div>${extra}</button>`;
  };
  const dfNote = `<p class="dfn"><b>連線機率</b>：丟一次就中的機會　<b>賠率</b>：押 1 滴血換幾點效果<br>同一種帶越多，越容易中，但賠得越少。最多 ${CFG.most} 件，幸運草 ${CFG.mostWild} 片<br><b>武器種類</b>：同一種帶 ${CFG.kindNeed} 件才算，每多一種，整盤倍率 +${Math.round(CFG.kindAdd * 100)}%</p>`;
  const itemCard = (id, i, extra = '', cls = 'mid') => `<button class="card pick ${cls}">${num(i)}<span class="tag r2">道具</span>${ART.icon(ITEM[id].ic)}<h4>${ITEM[id].name}</h4><div class="d">${G.itemDesc(id, G.zone(S))}</div>${extra}</button>`;
  const relCard = (id, i, extra = '', cls = '') => `<button class="card pick ${cls}">${num(i)}<span class="tag r3">${RELIC[id].boon ? '魔王之力' : '寶物'}</span><div class="seal">${ART.seal(id, RELIC[id].ch)}</div><h4>${RELIC[id].name}</h4><div class="d">${RELIC[id].desc}</div>${extra}</button>`;
  function title() {
    scene = 'title'; S = G.newTeam(1); opts(); hush(); const ic = b => Object.entries(b).map(([k, n]) => `<span>${ART.icon(k)}${n}</span>`).join(''), card = (o, t, d) => `<div class="card"><div class="wp ${G.TEAM[o].who}">${heroPic('n', G.TEAM[o].who)}</div><h4>${NAME[o]}　<em>${t}</em></h4><div class="d"><p>${d}</p><div class="rec">${ic(G.TEAM[o].bag)}</div></div></div>`;
    ov(`<h2>兩個人，一起上</h2><div class="row who">${card(0, '換手', `交換任意兩格，一場 ${CFG.teamSwap} 次。用過的線休息 ${CFG.thiefBack} 回合。`)}${card(1, '守欄', `守住一欄，一場一次。穿過它的線賠率 ×${CFG.guard}，下回合還在。`)}</div><button class="btn pick" style="height:54px;font-size:22px;padding:0 44px">推開中央大門 <kbd>空白</kbd></button>`, 1); $('#ov').classList.add('whos'); onPick(begin);
  }
  function begin() { seq++; busy = false; mode = null; bonds = 0; S = G.newTeam(TEST && !window.SEED ? 7 : window.SEED || (Date.now() ^ Math.random() * 1e9) >>> 0); hush(); face('n'); $('#knight').classList.remove('low'); enter({ type: 'fight', key: 'boss' }); }
  function startUI(st) {
    scene = 'start'; redraw = null; top(); mine(); coach((isT() ? '袋裡本來就有<b>劍、飛刀、盾、紅心各 3</b>，還有 2 片幸運草。' : '盾裡本來就有<b>劍、盾、紅心各 3</b>，還有 1 片幸運草。') + '同一種帶越多，越容易連線，但<b>賠率越低</b>，最多帶 10 件。<b>同時中兩種線</b>會發動招式。');
    ov(`<h2>出發前，選一組行囊</h2><div class="row">${st.map(({ core, twist }, i) => `<button class="card pick wide">${num(i)}<div class="pk">${icons(CORE[core].add)}</div><h4>${CORE[core].name}</h4><div class="tw"><b>＋ ${TWIST[twist].name}</b>${TWIST[twist].desc}</div></button>`).join('')}</div>${againBtn()}`);
    onPick(i => { G.begin(S, st[i]); coach(''); enter(G.doors(S)[0]); }); again(() => startUI(G.starts(S)));
  }
  /* 花血重抽 */
  const againBtn = () => `<button class="btn again" ${G.canAgain(S) ? '' : 'disabled'}>餵 ${CFG.again} 滴血，重抽一次 <kbd>R</kbd></button>`;
  const again = f => { $('.again').onclick = () => { if (!G.canAgain(S)) return Snd.no(); S.hp -= CFG.again; Snd.over(); mine(); f(); fly(KN.x, KN.y - 60, `−${CFG.again}`, '#ff8a7d', 38); }; };
  function enter(d) {
    hush(); mood('n'); redraw = null; if (d.type === 'event') return event(d.key); if (d.type === 'shop') return shop(G.shop(S)); if (d.type === 'rest') return rest();
    G.startFight(S, d.key, d.trait); scene = 'battle'; pick = Math.min(pick, 1); ov(''); $('#foe').className = (['boss', 'knight', 'goblin', 'griffin'].includes(d.key) ? 'tall' : '') + (d.trait ? ' elite' : ''); const b = $('#body'); b.getAnimations().forEach(a => a.cancel()); b.className = 'idle'; b.innerHTML = ART.enemy(d.key); heat(-1); cineOff(); $('#big').style.opacity = 0; $('#seals').innerHTML = ''; $('#fname h2').textContent = S.B.name;
    img('m_' + d.key); img('bg' + S.B.z); held = held.map(() => false); COLS.forEach(c => { strip(c).innerHTML = [0, 1, 2].map(() => cell(c === S.B.jam ? 'jam' : any(c))).join(''); }); $('#knight').classList.remove('low'); all(); const L = TK.start[d.key]; say(d.trait ? TK.elite[d.trait] : [L[Math.min(S.met[d.key], L.length) - 1]], 'n', 4800);
    anim(b, [{ transform: 'translateY(-260px)' }, { transform: 'none', offset: .6 }, { transform: 'scale(1.12,.86)', offset: .75 }, { transform: 'none' }], { duration: 420 });
  }
  function next() { S.B = null; S.step++; saved.set(G.save(S)); doorsUI(); }      // 每到一站就存檔
  function doorsUI() {
    scene = 'doors'; redraw = null; $('#knight').classList.remove('low'); top(); mine(); face(S.hp <= S.maxHp * CFG.danger ? 'l' : 'n'); mood('n'); coach(''); hush(); $('#ksay').innerHTML = (TK.road[S.step] || []).map(([w, t]) => `<p class="${w}">${t}</p>`).join('');
    const ds = G.doors(S), at = G.place(S.step), info = { shop: ['商店', '金幣很少，挑最需要的買。'], rest: ['營火', '回血、丟掉或複製一件收藏。'] }, nm = d => d.type === 'event' ? [EVENT[d.key].name, EVENT[d.key].desc] : d.key ? [(d.elite ? TRAIT[d.trait].name : '') + ENEMY[d.key].name, `${ENEMY[d.key].note}${d.elite ? `<br>${TRAIT[d.trait].desc}<br><b class="gold">寶物三選一，${CFG.gold.e} 金幣</b>` : ''}`] : info[d.type], tag = d => d.elite ? '精英' : d.boss ? '頭目' : '';
    ov(`<h2 class="dh">${CHAP(at.z)}　${G.ZONE[at.z]}　${at.i < at.n - 1 ? `第 ${at.i + 1} 站` : '最後一站'}</h2><div class="row doors">${ds.map((d, i) => `<button class="card pick" style="width:256px;min-height:340px">${num(i)}${tag(d) ? `<span class="tag el">${tag(d)}</span>` : d.type === 'event' ? '<span class="tag r2">事件</span>' : ''}<div style="height:14px"></div>${ART.enemy(d.key || d.type)}<h4>${nm(d)[0]}</h4><div class="d">${nm(d)[1]}</div></button>`).join('')}</div><p class="sv">已自動存檔。血不夠的話，現在也可以喝藥水。</p>`); onPick(i => enter(ds[i]));
  }
  /* 打贏：（頭目先看劇情）→ 寶物或魔王之力 → 三組收藏＋一件道具選一 */
  function won() { return over(true);
    store.set('bet_seen', 1); if (S.step === G.PLAN.length - 1) return over(true); const boss = ENEMY[S.B.key].boss, key = S.B.key, z = S.B.z, w = G.reward(S); scene = 'reward'; hush(); top(); mine(); coach('');
    const offer = o => { scene = 'reward'; redraw = null; top(); ov(`<h2>選一樣帶走</h2><p class="up">獲得 ${w.gold} 金幣${w.heal ? `，休息回了 ${w.heal} 滴血` : ''}</p><div class="row tight">${o.packs.map((k, i) => packCard(k, i)).join('')}${itemCard(o.item, o.packs.length)}</div>${dfNote}<div class="row">${againBtn()}${skipBtn('都不拿')}</div>`); onPick(i => { if (i === o.packs.length) return take(o.item, next); G.add(S, G.packAdd(S, o.packs[i])); next(); }); $('.skip').onclick = next; again(() => offer(G.offer(S))); };
    const treasure = (list, t) => list.length ? (ov(`<h2>${t}</h2><div class="row">${list.map((k, i) => relCard(k, i)).join('')}</div>`), onPick(i => { S.relics.push(list[i]); offer(w); })) : offer(w);
    if (!boss) return treasure(w.relics, '打贏精英！選一個寶物'); const c = TK.clear[key]; mood('l'); face('w'); Snd.win(); $('#knight').classList.remove('low');
    ov(`<div style="width:220px;height:202px">${ART.enemy(key)}</div><h2>${CHAP(z)} 結束　${c.t}</h2><p>${c.p}</p><p class="sv">她好好睡了一覺：生命上限 +${CFG.clearMax}，血補滿了。下一章可以押更多血。</p>${goBtn('封印鬆動了')}`); onPick(() => treasure(w.boons, '你想起了一種力量　選一個'));
  }
  function pickSym(t, ok, back, bt = '返回', more = false) {      // more：要多拿一件，帶滿的不能選
    const ks = Object.keys(SYM).filter(k => G.count(S, k)); redraw = null; ov(`<h2>${t}</h2><div class="row" style="max-width:800px;gap:12px">${ks.map(k => `<button class="card mini pick" data-tip="${k}" ${more && !G.room2(S, k) ? 'disabled' : ''}>${ART.icon(k)}<b>×${G.count(S, k)}${more && !G.room2(S, k) ? ' 滿' : ''}</b></button>`).join('')}</div>${skipBtn(bt)}`); onPick(i => ok(ks[i])); $('.skip').onclick = back;
  }
  function rest() {
    scene = 'rest'; redraw = rest; const h = Math.min(S.maxHp - S.hp, Math.round(S.maxHp * CFG.campHeal)), cr = G.canRemove(S), c = (i, ic, t, d, off) => `<button class="card pick" ${off ? 'disabled' : ''}>${num(i)}<div style="height:20px"></div>${ART.icon(ic)}<h4>${t}</h4><div class="d">${d}</div></button>`;
    ov(`<h2>營火　三選一</h2><div class="row">${c(0, 'heart', '睡一覺', `回復 ${h} 滴血。`, !h)}${c(1, 'bomb', '丟掉', cr ? '移除一件，其他收藏更容易連線，賠率也會變高。' : `盾裡最少要有 ${CFG.minPool} 件。`, !cr)}${c(2, 'mirror', '複製', '挑一件收藏，多拿一件一樣的。')}</div>${skipBtn('直接上路')}`);
    onPick(i => { if (i === 0) { S.hp += h; Snd.heal(); next(); } if (i === 1) pickSym('移除哪一件？', k => { G.removeSym(S, k); next(); }, rest); if (i === 2) pickSym('複製哪一件？', k => { G.add(S, { [k]: 1 }); next(); }, rest, '返回', true); }); $('.skip').onclick = next;
  }
  function shop(sh) {
    scene = 'shop'; redraw = () => shop(sh); top(); mine(); const P = CFG.price, rp = G.removePrice(S), it = [], h = Math.round(S.maxHp * CFG.shopHeal), pay = (n, f) => () => { S.gold -= n; Snd.coin(); f(); }, back = () => shop(sh);
    sh.packs.forEach(o => it.push({ h: i => packCard(o.id, i, price(P.pack), 'sm'), off: o.sold || S.gold < P.pack || !Object.keys(G.gain(S, G.packAdd(S, o.id))).length, buy: pay(P.pack, () => { o.sold = 1; G.add(S, G.packAdd(S, o.id)); back(); }) }));
    sh.items.forEach(o => it.push({ h: i => itemCard(o.id, i, price(P.item), 'sm'), off: o.sold || S.gold < P.item, buy: () => { const had = S.items.join(); take(o.id, () => { if (S.items.join() !== had) { S.gold -= P.item; o.sold = 1; Snd.coin(); } back(); }); } }));
    if (sh.relic) it.push({ h: i => relCard(sh.relic.id, i, price(P.relic), 'sm'), off: sh.relic.sold || S.gold < P.relic, buy: pay(P.relic, () => { sh.relic.sold = 1; S.relics.push(sh.relic.id); back(); }) });
    const svc = (ic, t, d, p) => i => `<button class="card pick sm">${num(i)}${ART.icon(ic)}<h4>${t}</h4><div class="d">${d}</div>${price(p)}</button>`;
    it.push({ h: svc('bomb', '移除收藏', '丟掉一件不要的，每間店一次。', rp), off: sh.removed || S.gold < rp || !G.canRemove(S), buy: () => pickSym('移除哪一件？', k => { G.removeSym(S, k); S.gold -= rp; S.removed++; sh.removed = 1; Snd.coin(); back(); }, back) });
    it.push({ h: svc('heart', '喝杯熱的', `回復 ${h} 滴血，每間店一次。`, P.heal), off: sh.healed || S.gold < P.heal || S.hp >= S.maxHp, buy: pay(P.heal, () => { sh.healed = 1; S.hp = Math.min(S.maxHp, S.hp + h); Snd.heal(); back(); }) });
    const row = (a, k) => `<div class="row" style="gap:12px;max-width:832px">${a.map((o, i) => o.h(i + k)).join('')}</div>`; ov(`<h2>商店　還有 ${S.gold} 金幣</h2>${row(it.slice(0, 4), 0)}${row(it.slice(4), 4)}${skipBtn('離開')}`); $('#ov').classList.add('shop'); document.querySelectorAll('#ov .pick').forEach((b, i) => { b.disabled = !!it[i].off; }); onPick(i => it[i].buy()); $('.skip').onclick = next;
  }
  /* 事件：每個選項先付血，再照寫出來的機率開獎 */
  const gets = g => [g.gold && `${g.gold} 金幣`, g.hp && `${g.hp > 0 ? '回' : '扣'} ${G.evHp(S, Math.abs(g.hp))} 滴血`, g.max && `生命上限 +${g.max}`, g.item && '道具三選一', g.relic && '寶物三選一', g.remove && '移除一件收藏', g.copy && '複製一件收藏', g.add && Object.keys(g.add).map(k => `${SYM[k].name} ＋${g.add[k]}`).join('')].filter(Boolean).join('、');
  function event(key) {
    scene = 'event'; redraw = () => event(key); top(); mine(); const ev = EVENT[key];
    ov(`<div class="evp">${ART.enemy(key)}</div><h2>${ev.name}</h2><p>${ev.desc}</p><div class="row">${ev.opt.map((o, i) => { const c = G.evHp(S, o.hp); return `<button class="card pick evc" ${S.hp > c ? '' : 'disabled'}>${num(i)}<h4>${o.t}</h4><div class="cost ${c ? '' : 'free'}">${c ? `先付 ${c} 滴血` : '不用付血'}</div><div class="d">${o.out.map(([p, g]) => `<p>${p < 1 ? `<b>${Math.round(p * 100)}%</b>` : ''}${gets(g)}</p>`).join('')}</div></button>`; }).join('')}</div>`);
    onPick(async i => {
      if (busy) return; const hp0 = S.hp, risky = ev.opt[i].out.length > 1, o = G.choose(S, key, i); if (!o) return Snd.no(); busy = true; const my = seq; document.querySelectorAll('#ov .pick').forEach((b, k) => { b.disabled = true; b.classList.toggle('chosen', k === i); });
      if (o.cost) { mine(hp0 - o.cost); Snd.over(); fly(KN.x, KN.y - 60, `−${o.cost}`, '#ff8a7d', 40); face('o'); await wait(300); } if (risky) { Snd.riser(4, .9 / opt.spd); anim($('.evp'), Array.from({ length: 9 }, (_, k) => ({ transform: `rotate(${k % 2 ? 2 + k / 2 : -2 - k / 2}deg)` })), { duration: 900 }); await wait(900); Snd.stopRiser(); }
      if (my !== seq) return; busy = false; if (o.good) { Snd.win(); face('w'); mood('l'); } else { Snd.lose(); face('h'); mood('w'); shake(10); } evDone(key, o, risky);
    });
  }
  function evDone(key, o, risky) {
    scene = 'evdone'; redraw = null; top(); mine(); const g = o.get, rm = g.remove && G.canRemove(S), more = o.relics.length || o.items.length || rm || g.copy; if (o.dhp) fly(KN.x, KN.y - 40, (o.dhp > 0 ? '+' : '−') + Math.abs(o.dhp), o.dhp > 0 ? '#8df09a' : '#ff8a7d', 44);
    ov(`<div class="evp">${ART.enemy(key)}</div><h2>${risky ? o.good ? '賭贏了！' : '賭輸了……' : EVENT[key].name}</h2><p>${o.t}</p><p class="up">${gets(g)}${g.remove && !rm ? `<br>但盾裡只剩 ${CFG.minPool} 件，不能再丟了。` : ''}</p>${goBtn(more ? '看看有什麼' : '繼續前進')}`);
    onPick(() => {
      if (o.relics.length) { ov(`<h2>選一個寶物</h2><div class="row">${o.relics.map((k, i) => relCard(k, i)).join('')}</div>`); return onPick(i => { S.relics.push(o.relics[i]); next(); }); }
      if (o.items.length) { ov(`<h2>選一件道具</h2><div class="row">${o.items.map((k, i) => itemCard(k, i)).join('')}</div>${skipBtn('都不拿')}`); onPick(i => take(o.items[i], next)); return $('.skip').onclick = next; }
      if (rm) return pickSym('讓石像帶走哪一件？', k => { G.removeSym(S, k); next(); }, next, '不要了'); if (g.copy) return pickSym('複製哪一件？', k => { G.add(S, { [k]: 1 }); next(); }, next, '不要了', true); next();
    });
  }
  /* 輸了：最後三回合的帳，加一句建議 */
  const recap = () => `<div class="rc"><h3>最後 ${S.hist.length} 回合</h3><table><tr><th>回合</th><th>付出的血</th><th>連線</th><th>傷害</th><th>被打</th><th>剩下</th></tr>${S.hist.map(h => `<tr><td>${h.name === S.B.name ? '' : `<small>${h.name}</small>`}第 ${h.turn}</td><td class="r">${h.paid || '免費'}${h.paid > h.bet ? `<small>加注 ${h.paid - h.bet}</small>` : h.all ? '<small>全押</small>' : ''}</td><td>${h.top ? `${h.top} 連` : '沒連線'}</td><td>${h.dmg}</td><td class="r">${h.lost || '－'}</td><td>${h.hp}</td></tr>`).join('')}</table><p class="tip">${G.advice(S)}</p><p class="sum">整趟的血：押掉 <b>${S.stats.bet}</b>（加注占 ${S.stats.up}）　被打掉 <b>${S.stats.took}</b>　賺回 <b class="g">${S.stats.back}</b></p></div>`;
  function over(win) {
    scene = 'over'; redraw = null; hush(); P = []; A = []; const s = S.stats, f = win ? 'e' : 'd'; ov(`<div class="hero tf" data-f="${win ? 'w' : 'h'}" id="endk">${heroPic(f, 'thief')}</div><div class="hero tk">${heroPic(win ? 'w' : 'h', 'knight')}</div><div class="txt"><h1 style="font-size:60px">${win ? '大門開了' : '血輸光了'}</h1><p>${win ? `用了 ${s.turns} 回合，剩 ${S.hp} 滴血。` : `守衛還剩 ${S.B.hp} 滴血，${S.B.gates.length + 1} 段。`}</p><div class="stats"><div><b>${bonds}</b>合體技</div><div><b>${s.hit.toLocaleString('en-US')}</b>最大一擊</div><div><b>${s.jack}</b>五連次數</div><div><b>${s.all}</b>全押次數</div></div>${win ? '' : recap()}${goBtn('再打一次')}<button class="btn" id="bHome" style="height:40px;font-size:17px">換人玩</button></div>`, 1); onPick(begin); $('#bHome').onclick = HOME.back;
  }

  /* ===== 輸入 ===== */
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; Snd.init(); if (k === ' ' || k === 'Enter') e.preventDefault(); if (e.repeat) return;
    if (k === 'm' || k === 'M') return $('#tSnd').click(); { const q = 'qwe'.indexOf(k.toLowerCase()); if (q >= 0 && k.length === 1) return useItem(q); }
    if (scene === 'battle') {
      if (busy) { if (k === ' ' || k === 'Enter') skip = true; return; }
      if (k === 't' || k === 'T') return swapMode(); if (!mode && (k === 's' || k === 'S')) return swapSide(); if (!mode && (k === 'g' || k === 'G')) return nextGuard(); if (mode) { if (k === 'Escape') swapMode(); return; }
      if (S.B.phase === 'bet') { if (k === ' ') spinBet(); else if (k >= '1' && k <= '4') choose(+k - 1); }
      else if (k === 'Enter') go(); else if (k === 'r' || k === 'R') up(); else if (k >= '1' && k <= '5') toggle(+k - 1); else if (k === ' ') anim($('#act'), [{ transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 160 });   // 空白鍵不加注，免得連按誤花血
      return;
    }
    if (k === 'r' || k === 'R') { const b = $('#ov .again'); if (b) b.click(); return; }
    if (k === 'Escape') { const b = $('#ov .skip'); if (b) b.click(); return; }
    const ps = [...document.querySelectorAll('#ov .pick')]; if ((k === ' ' || k === 'Enter') && ps.length === 1) return ps[0].click(); if (k >= '1' && k <= '9' && ps[+k - 1]) ps[+k - 1].click();
  });
  addEventListener('pointerdown', () => Snd.init(), true); document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });
 reels.forEach((r, i) => r.onclick = () => scene === 'battle' && (busy ? skip = true : toggle(i))); holds.forEach((h, i) => h.onclick = () => toggle(i));
  HOME.button($('#tHome'), () => scene === 'battle'); $('#tSnd').onclick = () => { Snd.on = !Snd.on; store.set('snd', Snd.on ? 1 : 0); opts(); }; $('#tShk').onclick = () => { opt.shake = !opt.shake; store.set('shake', opt.shake ? 1 : 0); opts(); }; $('#tSpd').onclick = () => { opt.spd = opt.spd === 1 ? 1.5 : opt.spd === 1.5 ? 2 : 1; store.set('spd', opt.spd); opts(); };
  VIEW.tips(el => {
    const t = el.closest('[data-tip]'), tip = $('#tip'); if (!t || busy && t.closest('#mach')) return hideTip(); const [a, b] = t.dataset.tip.split(':'), d = b ? a === 'k' ? b === 'calc' ? { name: '傷害怎麼算', desc: calcTip() } : { name: '整盤倍率', desc: mulTip() } : b === 'loot' ? { name: '休息中', desc: S.B.away.map(x => x.t).filter((t, i, a) => a.indexOf(t) === i).map(t => `${names(S.B.away.filter(x => x.t === t).map(x => x.c.id))}<br>再等 ${Math.max(1, t - S.B.turn + 1)} 回合`).join('<br>') } : a === 'g' ? { name: '不甘心', desc: '沒發動招式就會累積，完全沒中加得更多，重丟也算。滿了之後，下一次下注必中合體技。' } : (a === 'i' ? ITEM : a === 'r' ? RELIC : a === 'm' ? MIX : SYM)[b] : SYM[a]; tip.innerHTML = `<b>${d.name}</b>${a === 'i' ? G.itemDesc(b, S ? G.zone(S) : 0) : a === 'm' ? d.desc() : d.desc}`; tip.style.display = 'block';
    VIEW.place(tip, t);
  }, hideTip);
  if (QUIET) window.G = G, window.T = { guardCol, nextGuard, swapSide, bond, get bonds() { return bonds; }, swapMode, pickCell, get mode() { return mode; }, get S() { return S; }, get scene() { return scene; }, get busy() { return busy; }, get held() { return held; }, all, begin, enter, doorsUI, over, won, useItem, spinBet, up, go, title, shop, rest, event, mem, setS: v => S = v };
  title();
})();
