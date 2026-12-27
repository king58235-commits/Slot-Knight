// 把 src/ 和圖片併成單檔網頁：node tools/build.cjs（index.html 是下注版，classic.html 是五格舊版）
const fs = require('fs'), path = require('path'), src = path.join(__dirname, '../src'), r = f => fs.readFileSync(path.join(src, f), 'utf8');
const dir = path.join(src, 'img'), img = {};
if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.webp')) img[f.slice(0, -5)] = 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
const page = (out, title, js, css, skip) => {
  const use = Object.fromEntries(Object.entries(img).filter(([k]) => !skip || !skip.test(k)));
  const html = `<!DOCTYPE html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${title}</title>\n<!-- 由 tools/build.cjs 產生，請改 src/ 再重新建置 -->\n<style>\n${css.map(r).join('')}</style>\n</head>\n<body>\n<div id="stage"></div>\n<script>\nconst IMG = ${JSON.stringify(use)};\n</script>\n${js.map(f => `<script>\n${r(f)}</script>`).join('\n')}\n</body>\n</html>\n`;
  fs.writeFileSync(path.join(__dirname, '..', out), html); console.log(out, (html.length / 1024).toFixed(0) + ' KB，圖片 ' + Object.keys(use).length + ' 張');
};
const css = ['style.css', ...(Object.keys(img).length ? ['skin.css'] : [])];
page('classic.html', '盾裡住著魔王', ['engine.js', 'talk.js', 'art.js', 'audio.js', 'ui.js'], css, /^fx_/);   // 手繪特效只有下注版用
page('index.html', '盾裡住著魔王', ['bet/engine.js', 'talk.js', 'art.js', 'audio.js', 'bet/ui.js'], [...css, 'bet/style.css']);   // 公開網頁的首頁
// 下注版以前叫 bet.html，留轉址讓舊連結還能用
fs.writeFileSync(path.join(__dirname, '../bet.html'), `<!DOCTYPE html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n<title>盾裡住著魔王</title>\n<script>location.replace('index.html' + location.search + location.hash)</script>\n</head>\n<body><a href="index.html">前往遊戲</a></body>\n</html>\n`);
