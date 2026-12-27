"""把 assets/raw 的原圖轉成遊戲用的 src/img/*.webp：python tools/art.py [名稱...]
原圖是洋紅 #FF00FF 底（背景圖除外）。設定在 tools/art.json：
  knight 各姿勢共用同一個比例，腳底對齊，切換時才不會忽大忽小
  fit    去背、裁掉空白、縮到框內（怪物、事件、UI）
  bg     不去背，裁成 16:9
  sheet  已去背、對齊好的 3×3 特效分格圖，只縮小"""
import sys, pathlib, json
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).parent.parent
RAW, OUT = ROOT / 'assets/raw', ROOT / 'src/img'

def key(path, lo=28):                                                     # lo：紫色物件要調高，免得被當成背景
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    bg = np.median(np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3)]), axis=0)
    full = min(bg[0], bg[2]) - bg[1]
    if full < 150: raise SystemExit(f'{path.name}: 背景不是洋紅 {bg}')
    m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]                       # 洋紅程度
    al = 1 - np.clip((m - lo) / (full - lo - 25), 0, 1)
    rgb = np.clip((a - (1 - al[..., None]) * bg) / np.maximum(al[..., None], .05), 0, 255)  # 扣掉混進邊緣的背景色
    spill = np.where(al < .98, np.maximum(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0), 0)
    rgb[..., 0] -= spill; rgb[..., 2] -= spill
    al[al < .04] = 0
    return Image.fromarray(np.dstack([rgb, al * 255]).astype(np.uint8), 'RGBA')

def box(im):                                                                # 忽略零星雜點的外框
    a = np.asarray(im)[..., 3] > 60; x = np.flatnonzero(a.sum(0) > 3); y = np.flatnonzero(a.sum(1) > 3)
    return int(x[0]), int(y[0]), int(x[-1]) + 1, int(y[-1]) + 1

def main():
    cfg = json.loads((ROOT / 'tools/art.json').read_text(encoding='utf8')); only = sys.argv[1:]
    OUT.mkdir(parents=True, exist_ok=True); total = 0
    for name, c in cfg.items():
        if only and name not in only: continue
        f = RAW / c['file']
        if not f.exists(): print('缺圖', name); continue
        if c['type'] == 'bg':
            im = Image.open(f).convert('RGB'); h = round(im.width * 9 / 16); t = round((im.height - h) * c.get('top', .5))
            im = im.crop((0, max(t, 0), im.width, max(t, 0) + min(h, im.height))).resize((1280, 720), Image.LANCZOS); q = 80
        elif c['type'] == 'sheet':
            im = Image.open(f).convert('RGBa').resize(c['size'], Image.LANCZOS).convert('RGBA'); q = 88
        else:
            im = key(f, c.get('lo', 28)); bb = box(im); q = 88
            if c.get('flip'): im = im.transpose(Image.FLIP_LEFT_RIGHT); bb = box(im)
            if c['type'] == 'knight':                                            # x：身體重心在原圖的位置
                k, (W, H) = c['scale'], c.get('size', [640, 680])
                s = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
                cv = Image.new('RGBA', (W, H)); cv.paste(s, (round(W / 2 - c['x'] * k), round(H - 6 - bb[3] * k))); im = cv
            else:
                if 'row' in c:                                                   # 一張圖直排好幾個零件：取第 row 個
                    on = np.asarray(im)[..., 3].max(1) > 40; e = np.flatnonzero(np.diff(np.r_[0, on, 0])); rows = [r for r in zip(e[::2], e[1::2]) if r[1] - r[0] > 40]
                    im = im.crop((0, int(rows[c['row']][0]), im.width, int(rows[c['row']][1]))); bb = box(im)
                im = im.crop(bb)
                if 'plain' in c:                                                 # 把 plain 範圍（寬度比例）換成乾淨的直條，去掉中央徽章
                    a = np.asarray(im).copy(); w = a.shape[1]; l, r, ref = (int(w * v) for v in c['plain']); a[:, l:r] = a[:, ref:ref + 1]; im = Image.fromarray(a); im = im.crop(box(im))
                if 'tone' in c:                                                  # [飽和度, 亮度]
                    a = np.asarray(im).astype(np.float32); g = a[..., :3].mean(2, keepdims=True); m = (a[..., :3].max(2) - a[..., :3].min(2) > 90)[..., None] & (a[..., 0:1] < c.get('keep', 999))
                    a[..., :3] = np.where(m, np.clip(g + (a[..., :3] - g) * c['tone'][0] + c['tone'][1], 0, 255), a[..., :3]); im = Image.fromarray(a.astype(np.uint8))
                W, H = c['size']; k = min(W / im.width, H / im.height)
                im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        p = OUT / f'{name}.webp'; im.save(p, quality=q, method=6); total += p.stat().st_size
        print(f'{name:12}{im.size} {p.stat().st_size // 1024} KB')
    print('合計', total // 1024, 'KB')

if __name__ == '__main__': main()
