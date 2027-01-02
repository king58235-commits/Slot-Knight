/* 首頁：三個入口直接進遊戲。女騎士、盜賊各有自己的存檔，合作打一場頭目、不存檔。
   RULES、GAME 由 tools/build.cjs 組好；網址加 #knight、#thief、#team 可以直接進去 */
const GEMS = /[?&]gem\b/.test(location.search);      // 首飾試玩：網址加 ?gem（gem.html 會轉過來）
const SLOT = (k => ({ knight: k, thief: k + '_thief', priest: k + '_priest' }))('bet_run' + (GEMS ? '_gem' : ''));      // 試玩版的進度都另外存。女騎士沿用舊的存檔位置，線上玩家的進度才接得上
/* 大地圖還是試玩時，進度另外存在 _map。換成正式版後搬過來接著玩；原本那格有進度就留一份在 _old */
if (!/[?&](test|quiet)\b/.test(location.search)) try { for (const g of ['', '_gem']) for (const w of ['', '_thief', '_priest']) { const a = 'slot3mix_bet_run_map' + g + w, b = 'slot3mix_bet_run' + g + w, v = localStorage.getItem(a); if (v === null) continue; if (v) { const o = localStorage.getItem(b); if (o) localStorage.setItem(b + '_old', o); localStorage.setItem(b, v); } localStorage.removeItem(a); } } catch (e) {}
const HOME = (() => {
  const $ = s => document.querySelector(s), QUIET = /[?&](test|quiet)\b/.test(location.search), read = k => { try { return localStorage.getItem('slot3mix_' + k) || ''; } catch (e) { return ''; } };
  const old = who => { const S = QUIET ? null : RULES.solo.load(read(SLOT[who])); return S && RULES.solo.adopt(S); }, at = S => { const p = RULES.solo.place(S.step); return `第${'一二三'[p.z]}章　第 ${p.i + 1} 站`; }, pic = n => `<img src="${IMG[n]}" alt="" draggable="false">`;
  const MODES = [
    { id: 'knight', name: '女騎士', tag: '守欄', art: pic('k_idle'), desc: '每場戰鬥一次，讓一欄的連線加倍。<br>第一次玩，從這裡開始。' },
    { id: 'thief', name: '盜賊', tag: '換手', art: pic('t_idle'), desc: '每場戰鬥一次，交換任意兩格。<br>敵人的血比較多。' },
    ...(GEMS ? [{ id: 'priest', name: '女祭司', tag: '感化', art: pic('p_idle'), desc: '每場戰鬥一次，點一格，上下左右都變一樣。<br>敵人的血更多。' }] : []),
    { id: 'team', name: '合作', tag: '合體技', art: pic('k_idle') + pic('t_idle'), desc: '兩人同場，打一場頭目。<br>連線跨過兩人，就能發動合體技。' },
  ];
  let gone = false;
  function enter(id, fresh) { if (gone) return; gone = true; removeEventListener('keydown', key); const team = id === 'team'; if (team) $('#css-team').media = 'all'; $('#stage').className = ''; GAME[team ? 'team' : 'solo'](RULES[team ? 'team' : 'solo'], { who: id, run: team || fresh ? null : old(id) }); }
  function key(e) { const k = +e.key; if (k >= 1 && k <= MODES.length && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { Snd.init(); Snd.click(); enter(MODES[k - 1].id); } }
  function show() {
    VIEW.fit(); document.body.classList.add('pic');
    $('#stage').innerHTML = `<div id="home" style="background-image:linear-gradient(#17142e99,#17142ed9),url(${IMG.bg0})"><h1>盾裡住著魔王</h1><p>魔王要喝血才有力量。先決定餵多少，一樣的圖案連成線就能打。</p>${VIEW.touch && !VIEW.canFull() && !VIEW.installed() ? '<small>按瀏覽器的「分享」→「加入主畫面」，就能全螢幕玩（進度會分開存）</small>' : ''}<div class="modes n${MODES.length}">${MODES.map((m, i) => { const s = m.id !== 'team' && old(m.id); return `<div class="mode ${m.id}"><button class="in" data-id="${m.id}"><i>${i + 1}</i><div class="art">${m.art}</div><h2>${m.name}　<em>${m.tag}</em></h2><div class="ds">${m.desc}</div><b>${s ? `繼續　${at(s)}` : '開始'}</b></button>${s ? `<button class="re" data-id="${m.id}">從頭開始</button>` : ''}</div>`; }).join('')}</div></div>`;
    $('#home').onclick = e => { const b = e.target.closest('button'); if (!b) return; Snd.init(); Snd.click(); if (VIEW.touch && !QUIET) VIEW.full(); enter(b.dataset.id, b.className === 're'); }; addEventListener('keydown', key);
    const h = location.hash.slice(1); if (MODES.some(m => m.id === h)) enter(h);
  }
  /* 回首頁：整頁重開最乾淨，闖關進度每一站都存過了 */
  function back() { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } location.reload(); }
  /* 遊戲裡的「選單」鈕。戰鬥中離開會回到這一站開頭，所以要按兩次 */
  function button(b, fighting) { if (VIEW.touch) return b.onclick = () => menu(fighting); let t = 0; b.onclick = () => { if (!fighting() || Date.now() - t < 2500) return back(); t = Date.now(); b.textContent = '再按一次離開'; setTimeout(() => b.textContent = '選單', 2500); }; }
  /* 手機的選單：上面那排小按鈕手指按不準，全部收進來放大 */
  function menu(fighting) {
    let p = $('#pad'), sure = false; if (!p) { p = document.createElement('div'); p.id = 'pad'; $('#stage').append(p); } const on = id => $(id).classList.contains('off') ? '關' : '開';
    const draw = () => { p.innerHTML = `<div class="in"><h2>選單</h2><div class="gs"><button data-k="tSpd">速度<b>${$('#tSpd').textContent.replace('速度', '').trim()}</b></button><button data-k="tSnd">音效<b>${on('#tSnd')}</b></button><button data-k="tShk">畫面震動<b>${on('#tShk')}</b></button>${VIEW.canFull() ? `<button data-k="full">全螢幕<b>${VIEW.isFull() ? '開' : '關'}</b></button>` : ''}<button data-k="home" class="r">${sure ? '再按一次離開' : '回首頁'}</button><button data-k="close" class="${VIEW.canFull() ? '' : 'w'}">繼續玩</button></div><p>${sure ? '這場戰鬥會從頭打。' : '長按圖案、道具或寶物，可以看說明。'}</p></div>`; }; draw(); p.className = 'on';
    p.onclick = async e => { const b = e.target.closest('button'), k = b && b.dataset.k; if (e.target !== p && !k) return; if (!k || k === 'close') { p.className = ''; return; } if (k === 'home') { if (!fighting() || sure) return back(); sure = true; } else if (k === 'full') await VIEW.full(!VIEW.isFull()); else $('#' + k).click(); draw(); };
  }
  return { show, back, button };
})();
HOME.show();
