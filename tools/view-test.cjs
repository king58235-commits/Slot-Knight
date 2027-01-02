// 手機畫面測試：node tools/view-test.cjs。看轉向後的座標對不對、教學裡有沒有漏改的鍵盤按鍵
const fs = require('fs'), path = require('path'), A = require('assert'), r = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'); let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const load = (w, h, search = '?phone') => {
  const stage = { style: {} }, cls = new Set(), body = { getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }), classList: { toggle: (c, v) => v ? cls.add(c) : cls.delete(c) } };
  const V = new Function('location', 'matchMedia', 'navigator', 'document', 'window', 'addEventListener', 'screen', r('home/view.js') + '\nreturn VIEW;')({ search }, () => ({ matches: false }), { maxTouchPoints: 0, userAgent: 'Windows' }, { documentElement: {}, body, querySelector: () => stage, addEventListener() {} }, {}, () => {}, {});
  V.fit(); return { V, stage, cls };
};
t('直拿會轉 90 度、橫拿不轉，電腦永遠不轉', () => { const a = load(390, 844), b = load(844, 390), c = load(390, 844, ''); A(a.V.turned && a.stage.style.transform.startsWith('rotate(90deg)')); A(!b.V.turned && !/rotate/.test(b.stage.style.transform)); A(!c.V.turned && !c.cls.has('touch')); A(a.cls.has('small') && b.cls.has('small')); A(!load(1180, 820).cls.has('small')); });
t('畫面裡的座標，轉不轉算出來都一樣', () => {
  const want = { x: 100, y: 600, w: 120, h: 60 }; for (const [w, h] of [[390, 844], [390, 664], [844, 390], [667, 375]]) { const { V } = load(w, h), s = V.scale, L = (want.x - 640) * s, T = (want.y - 360) * s, W = want.w * s, H = want.h * s, box = V.turned ? { left: w / 2 - T - H, top: h / 2 + L, width: H, height: W } : { left: w / 2 + L, top: h / 2 + T, width: W, height: H }; box.right = box.left + box.width; const g = V.rect({ getBoundingClientRect: () => box }); for (const k in want) A(Math.abs(g[k] - want[k]) < 1e-6, k); }
});
t('手機上的教學不會叫人按鍵盤', () => { const { V } = load(844, 390), pc = load(1280, 720, '').V; let seen = 0; for (const d of ['deep', 'team']) for (let line of r(d + '/ui.js').split('\n').filter(l => /coach\(|t = B\.phase/.test(l))) { line = line.replace(/\$\{KEY\[[^}]*\}/g, 'Q'); const o = V.say(V.say(V.say(line))), bad = /<b>[A-Z]<\/b>|<b>1～|空白鍵|<b>Enter/; if (bad.test(line)) seen++; A(!bad.test(o), o); A.equal(pc.say(line), line); } A(seen >= 8, seen); });
console.log(`全部通過（${n} 項）`);
