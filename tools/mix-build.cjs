// 雙線招式試玩版：node tools/mix-build.cjs → mix.html。只寫 mix.html，不會動到 index.html
const fs = require('fs'), path = require('path'), src = path.join(__dirname, '../src'), r = f => fs.readFileSync(path.join(src, f), 'utf8'), dir = path.join(src, 'img');
const img = Object.fromEntries(fs.readdirSync(dir).sort().filter(f => f.endsWith('.webp')).map(f => [f.slice(0, -5), 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64')]));
const js = ['mix/engine.js', 'talk.js', 'art.js', 'mix/audio.js', 'mix/ui.js'], css = ['style.css', 'skin.css', 'bet/style.css', 'mix/style.css'];
const html = `<!DOCTYPE html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>盾裡住著魔王</title>\n<!-- 由 tools/mix-build.cjs 產生，請改 src/mix/ 再重新建置 -->\n<style>\n${css.map(r).join('')}</style>\n</head>\n<body>\n<div id="stage"></div>\n<script>\nconst IMG = ${JSON.stringify(img)};\n</script>\n${js.map(f => `<script>\n${r(f)}</script>`).join('\n')}\n</body>\n</html>\n`;
fs.writeFileSync(path.join(__dirname, '../mix.html'), html); console.log('mix.html', (html.length / 1024).toFixed(0) + ' KB');
