// 把 src/ 和圖片併成單檔網頁：node tools/build.cjs（index.html 是正式版，bet-classic.html 是更早的首頁，classic.html 是五格舊版）
const fs = require('fs'), path = require('path'), src = path.join(__dirname, '../src'), r = f => fs.readFileSync(path.join(src, f), 'utf8');
const pics = d => Object.fromEntries(fs.readdirSync(path.join(src, d)).sort().filter(f => f.endsWith('.webp')).map(f => [f.slice(0, -5), 'data:image/webp;base64,' + fs.readFileSync(path.join(src, d, f)).toString('base64')])), img = pics('img');
const page = (out, title, js, css, skip, more = {}, tail = '') => {
  const use = Object.fromEntries(Object.entries({ ...img, ...more }).filter(([k]) => !skip || !skip.test(k)));
  const html = `<!DOCTYPE html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${title}</title>\n<!-- 由 tools/build.cjs 產生，請改 src/ 再重新建置 -->\n<style>\n${css.map(r).join('')}</style>\n${tail}</head>\n<body>\n<div id="stage"></div>\n<script>\nconst IMG = ${JSON.stringify(use)};\n</script>\n${js.map(f => `<script>\n${typeof f === 'string' ? r(f) : f.code}</script>`).join('\n')}\n</body>\n</html>\n`;
  fs.writeFileSync(path.join(__dirname, '..', out), html); console.log(out, (html.length / 1024).toFixed(0) + ' KB，圖片 ' + Object.keys(use).length + ' 張');
};
const css = ['style.css', 'skin.css'];
page('classic.html', '盾裡住著魔王', ['engine.js', 'talk.js', 'art.js', 'audio.js', 'ui.js'], css, /^fx_/);   // 手繪特效只有下注版用
page('bet-classic.html', '盾裡住著魔王', ['bet/engine.js', 'talk.js', 'art.js', 'audio.js', 'bet/ui.js'], [...css, 'bet/style.css']);   // 上一版首頁，留著對照
/* 正式版：首頁三個入口（src/home）＋單人（src/deep，女騎士和盜賊）＋合作（src/team），合成一頁。
   兩套規則各自包起來，畫面等選好才啟動；合作專用的樣式平常關著，進合作才打開 */
const rules = d => `(() => {\n${r(d + '/engine.js')}\nreturn G; })()`, ui = d => `(G, BOOT) {\n${r(d + '/ui.js')}\n}`;
page('index.html', '盾裡住著魔王', ['talk.js', 'art.js', 'mix/audio.js', 'deep/cut.js', 'deep/tale.js', 'home/view.js', { code: `const RULES = { solo: ${rules('deep')}, team: ${rules('team')} };\nconst GAME = { solo${ui('deep')}, team${ui('team')} };\n` }, 'home/home.js'],
  [...css, 'bet/style.css', 'mix/style.css', 'deep/style.css', 'home/style.css', 'home/view.css'], null, pics('deep/img'), `<meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="盾裡住著魔王">
<meta name="theme-color" content="#1b1a30">
<link rel="manifest" href="app.webmanifest">
<link rel="icon" href="icon.png">
<link rel="apple-touch-icon" href="icon.png">
<style id="css-team" media="not all">\n${r('team/style.css')}</style>\n`);
for (const q of ['gem']) fs.writeFileSync(path.join(__dirname, '..', q + '.html'), `<!DOCTYPE html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n<title>盾裡住著魔王</title>\n<script>location.replace('index.html?${q}' + location.search.replace('?', '&') + location.hash)</script>\n</head>\n<body><a href="index.html?${q}">前往遊戲</a></body>\n</html>\n`);      // 首飾試玩的入口
// 以前的檔名留轉址，讓舊連結還能用
for (const [old, to] of [['bet.html', ''], ['mix.html', ''], ['trial.html', ''], ['map.html', ''], ['team.html', '#team']]) fs.writeFileSync(path.join(__dirname, '..', old), `<!DOCTYPE html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n<title>盾裡住著魔王</title>\n<script>location.replace('index.html' + location.search + ${to ? `'${to}'` : 'location.hash'})</script>\n</head>\n<body><a href="index.html${to}">前往遊戲</a></body>\n</html>\n`);
