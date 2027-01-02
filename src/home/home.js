/* 首頁：三個入口直接進遊戲。女騎士、盜賊各有自己的存檔，合作打一場頭目、不存檔。
   RULES、GAME 由 tools/build.cjs 組好；網址加 #knight、#thief、#team 可以直接進去 */
const SLOT = { knight: 'bet_run', thief: 'bet_run_thief' };      // 女騎士沿用舊的存檔位置，線上玩家的進度才接得上
const HOME = (() => {
  const $ = s => document.querySelector(s), QUIET = /[?&](test|quiet)\b/.test(location.search), read = k => { try { return localStorage.getItem('slot3mix_' + k) || ''; } catch (e) { return ''; } };
  const old = who => QUIET ? null : RULES.solo.load(read(SLOT[who])), at = S => { const p = RULES.solo.place(S.step); return `第${'一二三'[p.z]}章　第 ${p.i + 1} 站`; }, pic = n => `<img src="${IMG[n]}" alt="" draggable="false">`;
  const MODES = [
    { id: 'knight', name: '女騎士', tag: '穩紮穩打', art: pic('k_idle'), desc: '留住想要的欄，加注湊線。<br>第一次玩，從這裡開始。' },
    { id: 'thief', name: '盜賊', tag: '換手', art: pic('t_idle'), desc: '每場戰鬥一次，交換任意兩格。<br>敵人的血比較多。' },
    { id: 'team', name: '合作', tag: '合體技', art: pic('k_idle') + pic('t_idle'), desc: '兩人同場，打一場頭目。<br>連線跨過兩人，就能發動合體技。' },
  ];
  let gone = false;
  function enter(id, fresh) { if (gone) return; gone = true; removeEventListener('keydown', key); const team = id === 'team'; if (team) $('#css-team').media = 'all'; $('#stage').className = ''; GAME[team ? 'team' : 'solo'](RULES[team ? 'team' : 'solo'], { who: id, run: team || fresh ? null : old(id) }); }
  function key(e) { const k = +e.key; if (k >= 1 && k <= MODES.length && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { Snd.init(); Snd.click(); enter(MODES[k - 1].id); } }
  function show() {
    const fit = () => { $('#stage').style.transform = `scale(${Math.min(innerWidth / 1280, innerHeight / 720)}) translate(-50%,-50%)`; }; addEventListener('resize', fit); fit(); document.body.classList.add('pic');
    $('#stage').innerHTML = `<div id="home" style="background-image:linear-gradient(#17142e99,#17142ed9),url(${IMG.bg0})"><h1>盾裡住著魔王</h1><p>魔王要喝血才有力量。先決定餵多少，一樣的圖案連成線就能打。</p><div class="modes">${MODES.map((m, i) => { const s = m.id !== 'team' && old(m.id); return `<div class="mode ${m.id}"><button class="in" data-id="${m.id}"><i>${i + 1}</i><div class="art">${m.art}</div><h2>${m.name}　<em>${m.tag}</em></h2><div class="ds">${m.desc}</div><b>${s ? `繼續　${at(s)}` : '開始'}</b></button>${s ? `<button class="re" data-id="${m.id}">從頭開始</button>` : ''}</div>`; }).join('')}</div></div>`;
    $('#home').onclick = e => { const b = e.target.closest('button'); if (!b) return; Snd.init(); Snd.click(); enter(b.dataset.id, b.className === 're'); }; addEventListener('keydown', key);
    const h = location.hash.slice(1); if (MODES.some(m => m.id === h)) enter(h);
  }
  /* 回首頁：整頁重開最乾淨，闖關進度每一站都存過了 */
  function back() { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } location.reload(); }
  /* 遊戲裡的「選單」鈕。戰鬥中離開會回到這一站開頭，所以要按兩次 */
  function button(b, fighting) { let t = 0; b.onclick = () => { if (!fighting() || Date.now() - t < 2500) return back(); t = Date.now(); b.textContent = '再按一次離開'; setTimeout(() => b.textContent = '選單', 2500); }; }
  return { show, back, button };
})();
HOME.show();
