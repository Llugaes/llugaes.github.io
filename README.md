# 蛋白的游戏快乐屋

[首页](https://llugaes.github.io/)　[互动小屋](https://llugaes.github.io/house.html)　[游戏柜](https://llugaes.github.io/game-journal/)　[游历](https://llugaes.github.io/game-journal/#journey)　[相册](https://llugaes.github.io/game-journal/#album)

首页和游戏柜共用开关灯的偏好。进互动小屋可以翻房间、看最近三篇游历、点播预告片。原来的 `/#room=games` 等房间链接继续有效。微信小程序和公众号在 [关于](https://llugaes.github.io/#about) 里，支持复制名称后在微信搜索。

## 和蛋白玩

点右上角的月亮或画里的台灯，蛋白会抱着手柄睡觉。开灯时可以摸头，也可以按一下手柄。列车经过时，放开鼠标一会儿，它还会往窗边看。睡着时轻轻摸它，它会动动耳朵和尾巴。用 Tab 选中这些位置，按空格或回车也能玩。画面右下角可以暂停。此设置跟随浏览器，在首页、游戏柜、游历和相册之间保留。

开启系统的减弱动态效果后直接显示对应的静态插画。离开首屏或切到后台会暂停绘制。画面里的灯在部分宽度可能裁出屏幕，右上角的开关始终可用。脚本或画布不可用时保留原画和文字链接。

动画入口在 `docs/loft/window.js`。横版和竖版各用自己的画面坐标。`habits.js` 控制动作与切灯进度，`expression.js` 和 `danbai.js` 绘制蛋白，`seat.js` 和 `outdoors.js` 绘制座位与海湾。更换插画后须在两个方向检查眼睛、灯、手柄、列车和反光的位置。

移动鼠标会出现一只小蛋白，金色箭头尖端是实际点击位置。点右下角的猫头可以切回普通鼠标。在[动作册](https://llugaes.github.io/player.html)可以逐帧看它的动作和骨骼。用触屏、开启减少动态效果或强制颜色时保留系统指针。

点窗外的轨道可以拿到一张海湾慢车票，目的地是一篇游戏评测。点地上的游戏盒，或把它拖到蛋白手里，进入[接卡带](https://llugaes.github.io/#arcade)。用鼠标、触摸、方向键或 A 和 D 移动，空格暂停。奖品优先从公开游历抽取，只有本地快照时则去对应游戏盒。

用 `node --test scripts/*.test.mjs` 检查姿态、小游戏、抽取规则和站内链接。

## 首页从哪儿取内容

- **最近在玩**　读取 [近 14 天摘要](https://raw.githubusercontent.com/Llugaes/Llugaes/main/docs/now.json)，和 [GitHub 主页](https://github.com/Llugaes) 的卡片共用统计时刻。按平台与编号找游戏盒。同名游戏分开处理。未入柜的 Steam 游戏去商店，其他平台去完整记录。
- **最近写的**　读取游戏柜的 [公开数据](https://llugaes.github.io/game-journal/journal-data.json)。按有正文的评测首次发表日、随笔日期倒排，每款游戏取最新的一篇。修改时间、截图日、最近游玩日不改变这个顺序。
- **相册**　精选画面和原图说在站内保存，链接带截图编号。点开后可以在游戏柜看大图、回到游戏或打开 Steam 原帖。
- **其他房间**　`docs/site-content.json` 维护影视、学习笔记、工具和日常。`docs/house.html` 同时包含房间的静态内容。可在浏览器里关闭或暂停动作。

网络异常时，首页保留上次保存的活动日期、文章和配图。互动小屋和首页优先用实时游历，失败时取较新的浏览器缓存或仓库快照。公开页面没有账号接口、投稿入口或微信发送功能。

## 本地预览与检验

在仓库根目录执行以下命令，用浏览器打开 <http://localhost:8000/>。测试和快照脚本使用 Node.js 24，无需额外依赖。

```sh
node --test scripts/site.test.mjs
python -m http.server 8000 --directory docs
```

修改选片或更新静态后备内容时，在两个来源仓库完成构建后运行以下命令。两个参数分别指向游戏柜公开目录和 GitHub 主页仓库。生产站的实时读取独立于这步操作。

```sh
node scripts/snapshot.mjs ../game-journal/public ../Llugaes
node --test scripts/site.test.mjs
```

脚本只读取公开 JSON、指定封面和选片，更新首页静态内容、互动小屋的公告板与地上三盒、相关图片和精简快照。选图列表在脚本的 `selection`。变更后检查 `git diff` 和新增文件，移除不再公开的旧素材。脚本不会采集账号、更新其他仓库或推送。

## 发布

GitHub Pages 从 `main` 的 `/docs` 发布，`docs/.nojekyll` 保留原始静态文件。更新后从正式域名检查首页、房间旧链接、相册和游戏盒。恢复时从历史版本还原相关文件并创建新的恢复提交。

图像、字体与播放器来源见 [SOURCES.md](SOURCES.md)。
