# 盾裡住著魔王（暫名）｜戰鬥肉鴿原型

墊底畢業的見習騎士領到一面沒人要的舊盾，裡面封印著魔王。**魔王就是玩家。** 陪她走到聖都，把契約解掉。

目前是驗證手感的原型。單檔 HTML，直接雙擊 `index.html` 就能玩。

## 玩法
魔王丟出五樣力量 → 留住想要的、重丟其他格 → 她出招 → 敵人行動。相鄰又相同的會連線加倍（2 連 ×1.5、3 連 ×2、4 連 ×3、5 連 ×5）。

- **餵血**：免費重丟用完後，可以扣她的生命繼續丟，一次比一次貴（程式裡叫 over）。
- **打斷**：敵人會預告下一招。寫著「打斷」的招式，只要這回合傷害達標就會整招取消。
- **事件**：寶箱、吊橋、旅人、石像。用同樣的五格判定，湊得越好獎勵越高；不想冒險可以繞過去。
- 一輪三章、共 24 站，約 12～15 場戰鬥。每章最後是頭目：鏡騎士學長、石像鬼、初代勇者。
- **精英**：一般敵人的強化版，帶一種特性（硬皮、暴躁、搶快），打贏可以選道具。
- **魔王之力**：打贏前兩章的頭目會回滿血，並從三種規則級的能力選一個。
- **自動存檔**：每到一站就存，關掉後從標題「繼續」回到同一站的選路；倒下或通關會清掉。戰鬥中不存。

| 按鍵 | 動作 |
|---|---|
| 空白 | 丟出力量／重丟（演出中按可加速） |
| 1–5 | 留住格子；選單中選第幾張 |
| Enter | 出招 |
| R | 餵血重丟 |
| M | 音效開關 |

## 檔案
- `src/engine.js`：規則和所有數值，平衡改最上面的 `CFG`、`SYM`、`RELIC`（`boon` = 魔王之力）、`ENEMY`、`TRAIT`（精英特性）、`PLAN`（路線）、`EVENT`（事件門檻與獎勵）
- `src/talk.js`：她和魔王的所有台詞，包含選路時的主線對話；改文字只要動這個檔
- `src/ui.js` 介面演出、`src/audio.js` 合成音效、`src/style.css` 版面、`src/skin.css` 立繪版外觀
- `src/art.js` 選圖：優先用 `src/img/`，缺圖時退回程式畫的向量圖
- `assets/raw/`：Codex 生的原圖（洋紅底）；`tools/art.json` 設定每張的比例與站位，`tools/art.py` 去背縮圖成 `src/img/*.webp`
- `index.html` 是產生出來的，請改 `src/` 再建置

```powershell
python tools/art.py         # 換了原圖才要跑；可只指定名稱，例如 k_idle
node tools/build.cjs        # 併成 index.html
node tools/test.cjs         # 規則測試
node tools/sim.cjs 60 smart 0   # 勝率模擬；局數、玩家類型、起始編號，可以換編號同時跑好幾份
```

版面：左 428px 固定給女騎士（`#kside`，不在會震動的 `#shake` 裡），右 852px 是敵人、五塊石板、小魔王（`#lord`）、按鈕、盾裡的收藏，中線對齊 x=800；選單只蓋右邊。位置都在 `src/style.css` 最後的「版面」段，演出座標在 `src/ui.js` 的 `FOE`、`KN`、`cellX`。

女騎士的姿勢：`k_idle` 待機、`k_focus` 盤面有好連線、`k_attack`、`k_guard`、`k_hurt`、`k_over` 餵血、`k_low` 殘血（輕度戰損，舊版 `k_low_intact.png`）、`k_win`、`k_down` 倒下（戰損版，提示詞 `assets/prompt_damage.txt`，參考圖用衣甲完整的舊版 `assets/raw/k_down_intact.png`）、`k_big` 標題、`k_end` 通關。重生任何一張時，用 `assets/raw/k_idle.png` 當參考圖才會是同一個人。`kw_*` 是血量三成以下時取代同姿勢的輕度戰損版（提示詞 `assets/prompt_damage_light.txt`）。提示詞照 `assets/prompt_pose.txt`，裡面的 ANATOMY 段不要省略。

小魔王的表情：`l_n` 平常、`l_l` 得意、`l_d` 喝血、`l_w` 擔心，提示詞底稿 `assets/prompt_lord.txt`，重生時附 `assets/raw/l_n.png`。文字人稱一律是「你＝魔王、她＝騎士」。上一版賭場主題的原圖留在 `assets/raw/old_casino/`，可玩的舊版在 `concept/舊版_拉到底.html`。

網址參數：`?test` 靜音＋跳過演出、`?quiet` 靜音＋正常演出，兩者都不會寫入設定，也不讀寫存檔。

## 刻意沒做
局外成長、多種起始配置、消耗品、格子背包、BGM、手把、手機版面。手感過關再加。
