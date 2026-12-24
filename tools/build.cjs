// 把 src/ 和圖片併成單檔 index.html：node tools/build.cjs
const fs = require('fs'), path = require('path'), src = path.join(__dirname, '../src'), r = f => fs.readFileSync(path.join(src, f), 'utf8');
const dir = path.join(src, 'img'), img = {};
if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.webp')) img[f.slice(0, -5)] = 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
const js = `<script>\nconst IMG = ${JSON.stringify(img)};\n</script>\n` + ['engine.js', 'talk.js', 'art.js', 'audio.js', 'ui.js'].map(f => `<script>\n${r(f)}</script>`).join('\n');
const html = `<!DOCTYPE html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>盾裡住著魔王｜戰鬥原型</title>\n<!-- 由 tools/build.cjs 產生，請改 src/ 再重新建置 -->\n<style>\n${r('style.css') + (Object.keys(img).length ? r('skin.css') : '')}</style>\n</head>\n<body>\n<div id="stage"></div>\n${js}\n</body>\n</html>\n`;
fs.writeFileSync(path.join(__dirname, '../index.html'), html); console.log('index.html', (html.length / 1024).toFixed(0) + ' KB，圖片 ' + Object.keys(img).length + ' 張');
