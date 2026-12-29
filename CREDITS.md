# 用到的專案和資料

- **Based on poe2brain by lifan-builds (https://github.com/lifan-builds/poe2brain)**，GPL-3.0-only。`lookup/price.py` 呼叫它查行情、查官方交易網；本專案沒有附上它的程式，需要自己安裝。
- **[Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2)**，MIT。`lookup/zh.json.gz`、`lookup/tw-stats.json.gz` 的繁中名稱、詞綴對照整理自它的資料。
- **[流亡編年史 PoE2DB](https://poe2db.tw/tw/Economy)** 的台服經濟頁，內容採 CC BY-NC-SA 3.0。程式執行時才由使用者的電腦讀取，本專案沒有附上它的資料。
- **[Electron](https://www.electronjs.org/)**，MIT。
- **心動小鎮出沒資料**（`lookup/dex.json`）：由玩家公開整理的資料互相比對後重新整理，主要參考 [心動小鎮 BWIKI](https://wiki.biligame.com/heartopiatw/)、[LUDENS GUIDE](https://guide.ludens.com.tw/heartopia/)、[打寶夥伴](https://1p2pstart.tw/23229.html)、[OSLink](https://www.oslink.io/tw/blog/guide/heartopia-fishing-guide-and-fish-location.html)。「妙想經營季」限定、2026/12/24 新增的常駐種類和部分舊活動限定，整理自 [Tidebell](https://tidebell.com/zhHant/seasons)。
- **心動小鎮料理資料**（`lookup/heart-food.json`）：名稱和一星售價整理自 [LUDENS GUIDE](https://guide.ludens.com.tw/heartopia/food/)，材料再對照 [心動小鎮 BWIKI](https://wiki.biligame.com/heartopiatw/%E7%BE%8E%E9%A3%9F%E7%94%9F%E6%B4%BB)、[皮諾電玩](https://pinogamer.com/20434) 和玩家公開整理的各活動食譜。
- **心動小鎮每日位置和天氣**（`lookup/heart-days.json`）：整理自 [Tidebell](https://tidebell.com/calendar)、[Heartodex](https://www.heartodex.com/en/daily-location/)，再和 [The Hidden Gaming Lair](https://heartopia.th.gl/forecast) 逐日比對。
- **星布谷地的出沒、料理、友鄰資料**（`lookup/petit.json`、`lookup/petit-more.json`）：Data sourced from **Petit Planet DB**（[petitplanetdb.wiki](https://petitplanetdb.wiki/)，[petit-planet-open-data](https://github.com/kirahiye/petit-planet-open-data)），採 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。繁中名稱和友鄰喜好對照 [Starsea Log](https://starsealog.com/zh-tw)，部分條件和 [Ludens Media](https://www.ludens.com.tw/petit-planet-fish-list/) 比對。本專案改了格式和部分用字。

本專案是玩家自製，和 HoYoverse、心動網路、Grinding Gear Games 都沒有關係。

## Exiled Exchange 2 的授權聲明

```
MIT License

Copyright (c) 2020 Alexander Drozdov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```
