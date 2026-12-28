# 内容与图像来源

小屋使用已批准的原画与分层图像。Illustration layers created from the owner’s supplied cat references. 旧版房屋、靠躺蛋白、手与手柄、屋顶和房间图层保留原有美术。

首页白天和夜间的横、竖插画以蛋白为原型，使用图像生成工具制作。站名、手写文字、导航和交互由网页排版。游戏柜的三幅场景图随 [game-journal](https://github.com/Llugaes/game-journal) 发布。网页所用 Ma Shan Zheng、Fraunces、Noto Serif SC 与 Caveat 为子集字体，许可随文件保存在 `docs/loft/*-OFL.txt`。

首页的动态蛋白以对应原画为参考，用 Canvas 的三维关节、曲线、渐变和独立动作绘制耳朵、眼睛、头、尾巴、爪子和手柄。窗外列车、飞机、云层、星星、月亮、灯光、水面、杯口热气和浮尘等也是程序绘制。关闭动画或加载失败时可以直接使用原始插画。

小蛋白鼠标的跟随、动作预览、骨骼查看、滚轮翻滚方向和逐帧动作册交互参考了 [Cat Cursor](https://cat-cursor-xi.vercel.app/#sheet)。动作时长和帧数参考了公开演示。银灰虎斑造型、三维骨架、动画、备用图集、电视飞机和海湾车票由本站绘制和实现，未使用参考站的代码或图像文件。未核实到参考站公开的可复用源码或美术许可。游戏盒链接和车票目的地来自游戏柜的公开记录。

## 挂画

`docs/assets/art-study/sora2-official-portrait.jpg` 为 1440×2160 原生 2:3 竖版官方美术，来源：[PlayStation《空之轨迹 the 2nd》](https://store.playstation.com/ja-jp/concept/10017650)。版权属于 Falcom 与相关权利人。

## 游戏游记与封面

[Llugaes 游戏游记](https://llugaes.github.io/game-journal/) 及其公开 `journal-data.json`。首页的选片来自本人已公开的游戏截图，保留原图说及截图编号。近期活动与封面来自 [GitHub 主页的公开记录](https://github.com/Llugaes/Llugaes/blob/main/docs/ACTIVITY.md)。已有本地封面映射位于 `docs/assets/journal/manifest.json`。游戏图像版权属于各发行方和权利人；每个条目直接链接原游记。

## 双语工具

[Llugaes/bilingual-sora-2nd](https://github.com/Llugaes/bilingual-sora-2nd)。`docs/assets/bilingual-dialogue-zh-ja.jpg` 为已有的中日双语对话实机图。游戏图像版权属于 Falcom 与相关权利人；工具代码许可遵循原仓库。

## 电视与播放器

电视使用 [Steam《空之轨迹 the 2nd》](https://store.steampowered.com/app/4225980/) 官方宣传片，由访客点播，静音播放。选片固定，与首页近期排行分开。配置位于 `docs/art-study-video-config.js`。本仓库不保存视频流分片。

HLS.js 1.6.13 的代码与许可位于 `docs/assets/art-study/vendor/`，许可文件为 `HLS-LICENSE.txt`。

首页阁楼电视的常态画面是 `television.js` 绘制的静音红色双引擎飞机。悬停地上的《空之轨迹 the 2nd》游戏盒时，电视临时显示站内保存的本人公开截图 `docs/loft/frames/steam-3814504880.webp`，离开后恢复飞机画面。`#tv` 弹层仍沿用访客点播的静音视频入口。

本记录不声称取得额外的官方美术再授权，也不授予第三方素材的额外使用许可。
