/* 手機和平板：一律橫向、全螢幕、長按看說明、選單。首頁、單人、合作共用。
   橫向分兩層：能鎖方向的（Android）進全螢幕後鎖橫向；不能鎖的（iPhone）直拿時把整個畫面轉 90 度。
   網址加 ?phone 可以在電腦上當成手機看 */
const VIEW = (() => {
  const ask = q => { try { return matchMedia(q).matches; } catch (e) { return false; } };
  const touch = /[?&]phone\b/.test(location.search) || ask('(hover:none) and (pointer:coarse)') || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/.test(navigator.userAgent));
  const root = document.documentElement, stage = () => document.querySelector('#stage'), W = 1280, H = 720; let scale = 1, turned = false;
  function fit() {
    const b = document.body.getBoundingClientRect(), w = b.width, h = b.height; turned = touch && h > w; scale = turned ? Math.min(h / W, w / H) : Math.min(w / W, h / H);
    stage().style.transform = `${turned ? 'rotate(90deg) ' : ''}scale(${scale}) translate(-50%,-50%)`; document.body.classList.toggle('touch', touch); document.body.classList.toggle('small', touch && scale < .8);
  }
  /* 元件在 1280×720 畫面裡的位置；畫面轉了 90 度也對得上 */
  function rect(el) {
    const q = el.getBoundingClientRect(), b = document.body.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    const [x, y, w, h] = turned ? [q.top - cy, cx - q.right, q.height, q.width] : [q.left - cx, q.top - cy, q.width, q.height]; return { x: x / scale + W / 2, y: y / scale + H / 2, w: w / scale, h: h / scale };
  }
  /* 手指或滑鼠的位置，換成 1280×720 畫面裡的座標 */
  function point(e) { const b = document.body.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2; return turned ? { x: dy / scale + W / 2, y: -dx / scale + H / 2 } : { x: dx / scale + W / 2, y: dy / scale + H / 2 }; }
  function place(tip, el) { const r = rect(el), w = tip.offsetWidth, h = tip.offsetHeight, up = r.y - h - 8; tip.style.left = Math.min(W - 8 - w, Math.max(8, r.x)) + 'px'; tip.style.top = Math.max(8, Math.min(H - 8 - h, up >= 50 ? up : r.y + r.h + 8)) + 'px'; }
  /* 說明框：滑鼠移過去就顯示；手指長按顯示（放開不算按下），不是按鈕的東西點一下也行 */
  function tips(show, hide) {
    let last = -1e4, timer = 0, held = false, from = null; const now = () => performance.now(), box = e => e.target.closest && e.target.closest('[data-tip]');
    document.addEventListener('mouseover', e => { if (now() - last > 1200) show(e.target); });
    addEventListener('pointerdown', e => { held = false; clearTimeout(timer); if (e.pointerType === 'mouse') return; last = now(); hide(); from = [e.clientX, e.clientY]; if (box(e)) timer = setTimeout(() => { held = true; show(e.target); }, 380); }, true);
    addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 12) clearTimeout(timer); }, true);
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { clearTimeout(timer); from = null; if (e.pointerType === 'mouse') return; last = now(); if (n === 'pointerup' && !held && box(e) && !e.target.closest('button,.reel')) show(e.target); }, true);
    addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  /* 全螢幕：要在手指按下的當下呼叫才有用 */
  const canFull = () => !!(root.requestFullscreen && document.fullscreenEnabled), isFull = () => !!document.fullscreenElement;
  async function full(on = true) { try { if (!on) return await document.exitFullscreen(); if (!isFull()) await root.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch (e) {} }
  const installed = () => navigator.standalone === true || ask('(display-mode:standalone)') || ask('(display-mode:fullscreen)') && !isFull();
  /* 教學裡的按鍵，在手機上換成螢幕上的按鈕 */
  const WORDS = [['按 <b>1～4</b> 選要押幾滴血，再按<b>空白鍵</b>', '先選要押幾滴血，再按<b>丟出力量</b>'], ['按 <b>1～5</b> 留住整欄，再按 <b>R</b> 加注重丟；或按 <b>Enter</b> 收手', '點一下<b>欄位</b>就能留住，再按<b>重丟</b>；或直接<b>收手</b>'], ['按 <b>Enter</b> 收手', '按<b>收手</b>'],
    ['還能按 <b>T</b> 反悔', '還能按右下角的<b>反悔</b>'], ['按 <b>T</b>，再點一格', '按右下角的<b>感化</b>，再點一格'], ['按 <b>T</b> 可以交換', '按右下角的<b>換兩格</b>，可以交換'], ['<b>T</b>：盜賊', '<b>換兩格</b>：盜賊'], ['按 <b>G</b>，或點欄位', '點欄位'], ['<b>G</b>：女騎士', '<b>守</b>：女騎士'], ['按 <b>1～5</b> 選要換掉的那一欄。再按一次 <b>F</b> 取消。', '點要換掉那一欄下面的「<b>換</b>」。'], ['按 <b>S</b> 決定', '按右下角的<b>換位</b>，決定'], [/按 <b>[QWE]<\/b> 喝藥水/, '點下面的<b>藥水</b>來喝']];
  const say = t => touch ? WORDS.reduce((s, [a, b]) => s.replace(a, b), t) : t;
  addEventListener('resize', fit); if (window.visualViewport) visualViewport.addEventListener('resize', fit); document.addEventListener('fullscreenchange', fit);
  if (touch) document.addEventListener('contextmenu', e => e.preventDefault());
  return { touch, fit, rect, point, place, tips, full, canFull, isFull, installed, say, get turned() { return turned; }, get scale() { return scale; } };
})();
