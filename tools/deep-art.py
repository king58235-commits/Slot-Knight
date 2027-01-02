"""選角試玩版的盜賊立繪：python tools/deep-art.py [名稱...]
assets/raw/t_*.png（洋紅底）→ src/deep/img/t_*.webp。畫布和女騎士一樣 960×1020。x：身體重心在原圖的位置；foot：腳底對齊的高度（女騎士約 1014）。t_cut 是切入演出用的半身大圖，底邊貼齊畫布底"""
import sys, json
import numpy as np
from PIL import Image
import art
CFG = json.loads((art.ROOT / 'tools/deep-art.json').read_text(encoding='utf8'))
OUT = art.ROOT / 'src/deep/img'; OUT.mkdir(parents=True, exist_ok=True)
for n, c in CFG.items():
    f = art.RAW / f'{n}.png'
    if sys.argv[1:] and n not in sys.argv[1:] or not f.exists(): continue
    if 'bg' in c:      # 背景：裁成 16:9，不去背
        im = Image.open(f).convert('RGB'); h = round(im.width * 9 / 16); im = im.crop((0, (im.height - h) // 2, im.width, (im.height - h) // 2 + h)) if h <= im.height else im; im.resize((1280, 720), Image.LANCZOS).save(OUT / f'{n}.webp', quality=80); print(n, im.size); continue
    if 'fit' in c:      # 圖示：裁掉空白，縮進正方形
        im = art.key(f); im = im.crop(c.get('crop') or art.box(im)); im.thumbnail((c['fit'], c['fit']), Image.LANCZOS); cv = Image.new('RGBA', (c['fit'], c['fit'])); cv.paste(im, ((c['fit'] - im.width) // 2, (c['fit'] - im.height) // 2)); cv.save(OUT / f'{n}.webp', quality=88); print(n, im.size); continue
    im = art.key(f); k = c['scale']; s = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    cv = Image.new('RGBA', (960, 1020)); cv.paste(s, (round(480 - c['x'] * k), c['foot'] - art.box(s)[3] if 'foot' in c else 1020 - s.height + c.get('y', 0))); cv.save(OUT / f'{n}.webp', quality=88); print(n, im.size, art.box(cv), (OUT / f'{n}.webp').stat().st_size // 1024, 'KB')
