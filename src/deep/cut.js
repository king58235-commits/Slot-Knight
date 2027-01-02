/* 招式切入：只用左欄（x 0～428），敵人和盤面不遮。人從左邊衝進斜切直條、武器衝出框外，招式名固定在左側直書。
   who 放幾個人就切成幾塊（目前一人、兩人），名稱位置不變。trial 和 team 共用 */
const CUT = (() => {
  const PIC = { thief: 't_cut', knight: 'k_attack', priest: 'p_cut' }, KEY = { thief: '#e0442f', knight: '#2f86e0', priest: '#d9a93c' }; let id = 0;
  /* o：{ who: [...], name, sub, c: 代表色, ms: 總長, shake }。anim、rate 由畫面端傳進來，跟遊戲速度一致 */
  function show(el, o, anim, rate) {
    const me = ++id, n = o.who.length, T = o.ms, at = ms => Math.min(1, ms / T), rnd = (a, b) => a + Math.random() * (b - a);
    el.style.setProperty('--c', o.c); el.innerHTML = '<div class="bk"></div>' + o.who.map((w, i) => `<div class="pn n${n} p${i} ${w}" style="--k:${n > 1 ? KEY[w] : o.c}"><div class="st"><div class="in">${'<u></u>'.repeat(n > 1 ? 9 : 16)}</div></div><div class="wh">${'<img class="g">'.repeat(2)}<img class="me"></div></div>`).join('') + (n > 1 ? '<div class="seam"></div>' : '') + `<div class="nm">${o.sub ? `<small>${o.sub}</small>` : ''}<b>${[...o.name].map(t => `<span>${t}</span>`).join('')}</b></div>`;
    o.who.forEach((w, i) => el.querySelectorAll(`.p${i} img`).forEach(m => m.src = IMG[PIC[w]])); el.classList.add('on');
    const go = (e, kf, d, delay = 0, easing = 'linear') => anim(e, kf, { duration: d, delay: delay / rate(), easing, fill: 'both' }), IN = 'cubic-bezier(.08,.82,.2,1)', OUT = 'cubic-bezier(.6,0,1,.6)';
    go(el.querySelector('.bk'), [{ opacity: 0 }, { opacity: 1, offset: at(70) }, { opacity: 1, offset: 1 - at(110) }, { opacity: 0 }], T);
    el.querySelectorAll('.pn').forEach((p, i) => {
      const lag = i * 75, hit = at(lag + 150), end = 1 - at(135 - i * 30);
      /* 直條：一條細光炸開成整片，最後往敵人那側收掉 */
      go(p.querySelector('.st'), [{ transform: 'scaleX(0)', offset: 0 }, { transform: 'scaleX(.03)', offset: at(lag + 30), easing: IN }, { transform: 'scaleX(1.07)', offset: at(lag + 130) }, { transform: 'none', offset: at(lag + 200) }, { transform: 'none', offset: end, easing: OUT }, { transform: 'translateX(60%) scaleX(0)', offset: 1 }], T);
      go(p.querySelector('.in'), [{ filter: 'brightness(3.2)' }, { filter: 'brightness(3.2)', offset: hit }, { filter: 'brightness(1)', offset: Math.min(.9, hit + at(200)) }, { filter: 'brightness(1)' }], T);
      p.querySelectorAll('u').forEach(u => { const s = rnd(150, 420); u.style.cssText = `top:${rnd(-4, 100)}%;width:${s}px;height:${rnd(2, 9)}px;opacity:${rnd(.25, .8)}`; const a = anim(u, [{ transform: 'translateX(620px)' }, { transform: `translateX(${-s - 80}px)` }], { duration: rnd(150, 330), easing: 'linear', iterations: 12 }); if (a) a.currentTime = rnd(0, 300); });
      /* 人：拉長衝進來、衝過頭、慢慢往前壓，最後整個人撲向敵人 */
      const run = [{ transform: 'translate(-620px,70px) skewX(-20deg) scale(1.16,.94)', offset: 0 }, { transform: 'translate(-620px,70px) skewX(-20deg) scale(1.16,.94)', offset: at(lag + 20), easing: IN }, { transform: 'translate(34px,-6px) skewX(5deg) scale(1.03)', offset: hit }, { transform: 'translate(0,0) skewX(0deg) scale(1)', offset: at(lag + 235), easing: 'ease-out' }, { transform: 'translate(20px,-5px) skewX(0deg) scale(1.035)', offset: end, easing: OUT }, { transform: 'translate(560px,-50px) skewX(-24deg) scale(1.2,.95)', offset: 1 }];
      go(p.querySelector('.me'), run.map((k, j) => ({ ...k, opacity: j === 5 ? 0 : 1 })), T);
      p.querySelectorAll('.g').forEach((g, j) => go(g, [{ ...run[1], opacity: 0, offset: 0 }, { ...run[1], opacity: .55 - j * .2, offset: at(lag + 50 + j * 35) }, { transform: 'translate(-30px,0) skewX(-4deg) scale(1.02)', opacity: .4 - j * .15, offset: at(lag + 190 + j * 45) }, { transform: 'translate(-90px,0) skewX(-6deg)', opacity: 0, offset: at(lag + 330 + j * 50) }, { opacity: 0, transform: 'translate(20px,-5px)', offset: end }, { opacity: .5 - j * .2, transform: `translate(${300 - j * 120}px,-30px) skewX(-22deg)`, offset: 1 - at(30) }, { opacity: 0, transform: 'translate(430px,-40px) skewX(-22deg)' }], T));
    });
    const s = el.querySelector('.seam'); if (s) go(s, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(0)', offset: at(60), easing: IN }, { transform: 'scaleX(1)', offset: at(190) }, { transform: 'scaleX(1)', offset: 1 - at(120), easing: OUT }, { transform: 'scaleX(1) translateX(100%)', opacity: 0 }], T);
    /* 名稱：一個字一個字蓋章 */
    const t0 = 80 + (n - 1) * 60; el.querySelectorAll('.nm span').forEach((c, i) => go(c, [{ transform: 'scale(3.2) rotate(-9deg)', opacity: 0 }, { transform: 'scale(.86)', opacity: 1, offset: .62 }, { transform: 'scale(1.06)', offset: .82 }, { transform: 'none', opacity: 1 }], 130, t0 + i * 30, 'ease-in')); const sm = el.querySelector('.nm small'); if (sm) go(sm, [{ opacity: 0, transform: 'translateY(-40px)' }, { opacity: 1, transform: 'none' }], 140, t0 + 120, IN);
    go(el.querySelector('.nm'), [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'none', offset: 1 - at(95), easing: OUT }, { opacity: 0, transform: 'translate(-30px,0) scale(1.1)' }], T);
    if (o.shake) anim(el, [0, 1, 2, 3, 4, 5, 6].map(i => ({ transform: i < 6 && i ? `translate(${(i % 2 ? -1 : 1) * 11 * (1 - i / 6)}px,${(i % 3 - 1) * 9 * (1 - i / 6)}px)` : 'none' })), { duration: 210, delay: (140 + (n - 1) * 75) / rate() });
    setTimeout(() => { if (me === id) { el.classList.remove('on'); el.innerHTML = ''; } }, T / rate());
  }
  return { show };
})();
