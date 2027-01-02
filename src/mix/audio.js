/* 正式版的聲音：從 src/audio.js 複製出來，再加停輪、聽牌、預兆、碎裂。一律用低頻、金屬、風切，不用旋律 */
/* 合成音效：起音重、尾音短。沒有音檔、沒有 BGM。網址加 ?test 或 ?quiet 時完全不出聲 */
const Snd = (() => {
  let ac = null, out = null, noise = null, on = true, rise = null;
  const silent = /[?&](test|quiet)\b/.test(location.search);
  function init() {
    if (silent || ac) { if (ac && ac.state !== 'running') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6;
      out = ac.createGain(); out.gain.value = 0.42; out.connect(comp); comp.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });      // 手機切到別的程式時不要繼續出聲
  const ok = () => ac && on;
  /* 左右方位：停輪從左排到右，pan 為 −1～1，只影響接下來這一個音效 */
  let pan = 0; const dest = () => { if (!pan || !ac.createStereoPanner) return out; const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(out); return p; };
  function tone(f, { t = 0, d = .12, v = .3, type = 'triangle', to = 0, a = .003 } = {}) {
    if (!ok()) return; const n = ac.currentTime + t, os = ac.createOscillator(), g = ac.createGain();
    os.type = type; os.frequency.setValueAtTime(f, n); if (to) os.frequency.exponentialRampToValueAtTime(to, n + d);
    g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(0.0001, n + d);
    os.connect(g); g.connect(dest()); os.start(n); os.stop(n + d + .02);
  }
  function hiss({ t = 0, d = .08, v = .3, f = 1800, q = 1, type = 'bandpass', to = 0 } = {}) {
    if (!ok()) return; const n = ac.currentTime + t, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; fl.type = type; fl.frequency.setValueAtTime(f, n); if (to) fl.frequency.exponentialRampToValueAtTime(to, n + d); fl.Q.value = q;
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.0001, n + d);
    s.connect(fl); fl.connect(g); g.connect(dest()); s.start(n, Math.random() * .5); s.stop(n + d + .02);
  }
  const PENTA = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047];
  const X = {
    click: () => tone(520, { d: .05, v: .15, type: 'square' }),
    hold: () => { tone(300, { d: .05, v: .25, type: 'square' }); hiss({ d: .03, f: 3500, v: .2 }); },
    unhold: () => tone(220, { d: .06, v: .2, type: 'square' }),
    lever: () => { hiss({ d: .1, f: 900, v: .35, to: 300 }); tone(150, { d: .1, v: .35, to: 80 }); tone(240, { t: .09, d: .06, v: .25, type: 'square' }); },
    stop: k => { tone(120, { d: .09, v: .6, to: 60 }); hiss({ d: .04, f: 2400, v: .3 }); tone(PENTA[Math.min(k, 10)], { d: .1, v: .16 }); },
    tick: () => hiss({ d: .02, f: 2600, v: .1, q: 4 }),
    group: n => { for (let i = 0; i < n + 1; i++) tone(PENTA[Math.min(10, i * 2 + n - 2)] * 1.5, { t: i * .045, d: .14, v: .2, type: 'square' }); },
    pop: k => tone(PENTA[Math.min(k, 10)] * 1.5, { d: .1, v: .22 }),
    hit: p => { const s = Math.min(1, p / 40); tone(170 - s * 50, { d: .12 + s * .16, v: .55 + s * .35, to: 45 }); hiss({ d: .07 + s * .12, f: 1500 - s * 700, v: .45 + s * .3, q: .6 }); },
    block: () => { tone(740, { d: .09, v: .2, type: 'square' }); tone(1110, { d: .13, v: .13 }); },
    coin: () => { tone(1175, { d: .06, v: .18, type: 'square' }); tone(1568, { t: .05, d: .16, v: .18, type: 'square' }); },
    heal: () => { tone(523, { d: .12, v: .2, type: 'sine' }); tone(784, { t: .07, d: .2, v: .2, type: 'sine' }); },
    poison: () => { tone(210, { d: .2, v: .25, type: 'sawtooth', to: 90 }); tone(420, { t: .05, d: .12, v: .1, to: 170 }); },
    hurt: () => { tone(110, { d: .24, v: .8, type: 'sawtooth', to: 40 }); hiss({ d: .16, f: 600, v: .6, q: .5 }); },
    warn: () => { tone(330, { d: .1, v: .2, type: 'square' }); tone(247, { t: .1, d: .16, v: .2, type: 'square' }); },
    brk: () => { hiss({ d: .22, f: 3000, v: .5, to: 500 }); [523, 659, 880].forEach((f, i) => tone(f, { t: i * .05, d: .16, v: .25, type: 'square' })); },
    over: () => { tone(90, { d: .3, v: .5, type: 'sawtooth', to: 260 }); hiss({ d: .25, f: 500, v: .3, to: 3000 }); },
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { t: i * .08, d: .3, v: .24, type: 'square' })),
    lose: () => [392, 330, 262, 165].forEach((f, i) => tone(f, { t: i * .13, d: .3, v: .28, type: 'triangle' })),
    /* 下注版的戰鬥音：施法、斬擊、爆炸、詛咒……不用旋律，避免像拉霸機 */
    set: () => { tone(110, { d: .08, v: .5, to: 55 }); hiss({ d: .04, f: 1500, v: .25 }); },
    link: n => { const f = [0, 0, 0, 294, 233, 175][n], d = [0, 0, 0, .35, .55, 1][n]; [[1, .15], [2.76, .06], [5.4, .02]].forEach(([m, v]) => tone(f * m, { d: d / Math.sqrt(m), v, type: 'sine', a: .012 })); tone(70, { d: .1 + n * .04, v: .2 + n * .06, to: 42, type: 'sine' }); },
    cast: n => { hiss({ d: .24 + n * .03, f: 400, v: .12 + n * .02, to: 3600, q: 1.2 }); tone(65 + n * 4, { d: .26 + n * .03, v: .28, to: 140, type: 'sine', a: .06 }); },
    slash: () => { hiss({ d: .13, f: 6500, v: .5, to: 900, q: .9 }); tone(2100, { d: .16, v: .05, to: 1500, type: 'sine' }); },
    stab: () => hiss({ d: .06, f: 7500, v: .42, to: 2500, q: 1.4 }),
    boom: (q = 1) => { hiss({ d: .5 * q, f: 900, v: .8 * q, to: 90, q: .4, type: 'lowpass' }); tone(95, { d: .42 * q, v: .8 * q, to: 28, type: 'sine' }); },
    curse: (q = 1) => { [92, 97, 138].forEach(f => tone(f, { d: .42 * q, v: .16, type: 'sawtooth', to: f * .55, a: .03 * q })); hiss({ d: .4 * q, f: 300, v: .25, to: 1100, q: 3 }); },
    crystal: () => { [1480, 2217, 3136, 3951].forEach((f, i) => tone(f, { t: i * .022, d: .22, v: .07, type: 'sine' })); hiss({ d: .1, f: 7000, v: .3, type: 'highpass' }); tone(160, { d: .1, v: .4, to: 70 }); },
    /* 最後一擊：先吸一口氣，再一記重的。起音最重，尾巴在定格裡收完 */
    charge: d => { hiss({ d, f: 5000, v: .16, to: 500, q: 1.6 }); tone(70, { d: d + .04, v: .3, to: 150, type: 'sine', a: d * .8 }); },
    heavy: p => { tone(150, { d: .16 + p * .2, v: .8, to: 34, type: 'sine' }); tone(62, { d: .2 + p * .26, v: .5 + p * .4, to: 26, type: 'triangle' }); hiss({ d: .035, f: 4200, v: .7, q: .5 }); hiss({ d: .12 + p * .16, f: 1300, v: .5 + p * .35, to: 160, q: .5, type: 'lowpass' }); },
    blow: p => { hiss({ d: .18 + p * .3, f: 700 + p * 500, v: .3 + p * .45, to: 70, q: .4, type: 'lowpass' }); tone(78, { d: .16 + p * .26, v: .25 + p * .5, to: 24, type: 'sine' }); hiss({ t: .02, d: .1 + p * .12, f: 3200, v: .1 + p * .16, to: 900, q: .8 }); },
    ward: () => { [220, 330, 441].forEach(f => tone(f, { d: .5, v: .11, type: 'sine', a: .03 })); tone(90, { d: .14, v: .4, to: 60 }); },
    cure: () => [392, 494, 587].forEach((f, i) => tone(f, { t: i * .06, d: .55, v: .09, type: 'sine', a: .05 })),
    /* 停輪：ht 0～4，盤面越熱，落下來越重 */
    thunk: (ht, c = 2) => { pan = (c - 2) * .3; tone(150 - ht * 8 + (c - 2) * 5, { d: .1 + ht * .02, v: .6 + ht * .07, to: 40, type: 'sine' }); hiss({ d: .04, f: 1900, v: .3 + ht * .04 }); if (ht > 1) { hiss({ d: .1 + ht * .03, f: 420, v: .16 * ht, to: 90, q: .5, type: 'lowpass' }); tone(233, { d: .2 + ht * .05, v: .03 * ht, type: 'sine' }); } pan = 0; },
    /* 倍率一項項加上去：金屬敲擊，越後面越重，不用音階 */
    stack: (i, big) => { tone(120 + (i % 2) * 14, { d: .09 + i * .012, v: .42 + Math.min(.3, i * .07), to: 46, type: 'sine' }); hiss({ d: .05, f: 3000 - i * 220, v: .22 + Math.min(.2, i * .05), q: 1.6 }); if (big) tone(262, { d: .22, v: .05, type: 'sine' }); },
    total: k => { tone(130, { d: .2 + k * .12, v: .85, to: 32, type: 'sine' }); hiss({ d: .05, f: 3800, v: .5, q: .5 }); hiss({ d: .14 + k * .14, f: 1000, v: .4 + k * .2, to: 120, q: .4, type: 'lowpass' }); },
    beat: v => { tone(74, { d: .16, v, to: 38, type: 'sine' }); tone(62, { t: .15, d: .18, v: v * .7, to: 34, type: 'sine' }); },
    tense: () => { [73, 110, 116].forEach(f => tone(f, { d: .5, v: .1, type: 'sawtooth', a: .02 })); hiss({ d: .32, f: 5200, v: .2, to: 900 }); },
    slam: k => { tone(140, { d: .22 + k * .05, v: .95, to: 30, type: 'sine' }); hiss({ d: .05, f: 3600, v: .6, q: .5 }); hiss({ d: .2 + k * .05, f: 900, v: .55, to: 110, q: .4, type: 'lowpass' }); [311, 466].forEach(f => tone(f, { d: .35, v: .05, type: 'sine' })); },
    slip: () => { tone(230, { d: .2, v: .16, to: 80 }); hiss({ d: .14, f: 1200, v: .2, to: 300 }); },
    crack: () => { for (let i = 0; i < 6; i++) hiss({ t: i * .03 * Math.random() * 2, d: .05, f: 2200 + Math.random() * 4500, v: .32, q: 2 }); tone(120, { d: .16, v: .4, to: 50 }); },
    wake: () => { tone(46, { d: .5, v: .6, to: 92, type: 'sawtooth', a: .2 }); hiss({ d: .42, f: 300, v: .3, to: 4200, q: 1.1 }); hiss({ t: .4, d: .4, f: 1400, v: .7, to: 70, q: .4, type: 'lowpass' }); tone(95, { t: .4, d: .45, v: .9, to: 28, type: 'sine' }); },
    crumble: i => { hiss({ d: .05, f: 2600 + (i * 977 % 2400), v: .3, q: 2.2 }); tone(170 - i * 4, { d: .06, v: .2, to: 70 }); },
    gulp: i => { tone(120 + i * 12, { d: .09, v: .22, to: 210, type: 'sine' }); },
    rip: () => { hiss({ d: .34, f: 9500, v: .65, to: 900, q: 1.2 }); tone(2600, { d: .5, v: .05, to: 1900, type: 'sine' }); hiss({ t: .1, d: .45, f: 700, v: .6, to: 60, q: .4, type: 'lowpass' }); },
    no: () => tone(140, { d: .1, v: .25, type: 'square' }),
  };
  function riser(len, dur) {
    if (!ok()) return; stopRiser(); const n = ac.currentTime, os = ac.createOscillator(), g = ac.createGain();
    os.type = 'sawtooth'; os.frequency.setValueAtTime(180, n); os.frequency.exponentialRampToValueAtTime(180 * (1.6 + len * .3), n + dur);
    g.gain.setValueAtTime(.0001, n); g.gain.linearRampToValueAtTime(.09, n + dur); os.connect(g); g.connect(out); os.start(n); os.stop(n + dur + .3); rise = { os, g };
  }
  function stopRiser() { if (rise) { try { rise.g.gain.cancelScheduledValues(0); rise.g.gain.value = 0; rise.os.stop(); } catch (e) {} rise = null; } }
  const api = { init, riser, stopRiser, set on(v) { on = v; }, get on() { return on; } };
  for (const k in X) api[k] = (...a) => { if (ok()) X[k](...a); };
  return api;
})();
