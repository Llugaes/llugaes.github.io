# 内容与图像来源

首页沿用海湾阁楼的构图，横屏、方屏、竖屏各有日景和夜景。保留窗景、沙发和原有陈设，单独绘制可活动的蛋白。

海湾插画与墨镜头像使用图像生成工具制作。站名、手写文字、导航和交互由网页排版。游戏柜的三幅场景图随 [game-journal](https://github.com/Llugaes/game-journal) 发布。网页所用 Ma Shan Zheng、Fraunces、Noto Serif SC 与 Caveat 为子集字体，许可随文件保存在 `docs/loft/*-OFL.txt`。

蛋白的身体、手臂、手指和手柄来自原有的 `docs/assets/art-study/` 分层插画。墨镜头像沿用站主选择的脸型，额头保留三撮窄纹。站标和静态备用图取自同一套插画。SVG 分层动作由本站脚本控制。海湾的云、列车、飞鸟、渡船、星月、水面、灯光、杯口热气与浮尘由 Canvas 绘制。

小蛋白鼠标的跟随、动作预览、骨骼查看、滚轮翻滚方向和逐帧动作册交互参考了 [Cat Cursor](https://cat-cursor-xi.vercel.app/#sheet)。动作时长和帧数参考了公开演示。银灰虎斑造型、三维骨架、动画、备用图集、电视飞机和海湾车票由本站绘制和实现，未使用参考站的代码或图像文件。未核实到参考站公开的可复用源码或美术许可。游戏盒链接和车票目的地来自游戏柜的公开记录。

## 挂画

`docs/assets/art-study/sora2-official-portrait.jpg` 为 1440×2160 原生 2:3 竖版官方美术，来源：[PlayStation《空之轨迹 the 2nd》](https://store.playstation.com/ja-jp/concept/10017650)。版权属于 Falcom 与相关权利人。

## 游戏游记与封面

[Llugaes 游戏游记](https://llugaes.github.io/game-journal/) 及其公开 `journal-data.json`。首页的选片来自本人已公开的游戏截图，保留原图说及截图编号。近期活动与封面来自 [GitHub 主页的公开记录](https://github.com/Llugaes/Llugaes/blob/main/docs/ACTIVITY.md)。已有本地封面映射位于 `docs/assets/journal/manifest.json`。游戏图像版权属于各发行方和权利人；每个条目直接链接原游记。

## 双语工具

[Llugaes/bilingual-sora-2nd](https://github.com/Llugaes/bilingual-sora-2nd)。`docs/assets/bilingual-dialogue-zh-ja.jpg` 为已有的中日双语对话实机图。游戏图像版权属于 Falcom 与相关权利人；工具代码许可遵循原仓库。

## 电视与播放器

电视提供 21 个游戏频道。16 条 Steam 预告均直接读取独立视频轨。首台沿用 [Steam《空之轨迹 the 2nd》](https://store.steampowered.com/app/4225980/) 的官方预告，配置位于 `docs/art-study-video-config.js`。其余条目、商店链接与播放时间见 `docs/loft/programs.js`。本仓库不保存 Steam 视频流分片。

以下片段来自站主自己的游戏录屏和直播回放。`docs/loft/replays/` 仅保存无声的 960×540、30 帧每秒的剪辑和对应封面。游戏图像及商标归各自权利人所有。

| 片段 | 游戏 | 时长 |
| --- | --- | --- |
| blade | 影之刃零，直播回放中的花海与火场 | 32 秒 |
| silk | 空洞骑士：丝之歌 | 22 秒 |
| sora | 空之轨迹 the 1st 体验版 | 15.47 秒 |
| sword | 鬼武者：剑之道（试玩版） | 22 秒 |
| duel | 鬼武者：剑之道 | 18 秒 |

手动选择 [B 站直播间](https://live.bilibili.com/724418) 时按需使用 B 站官方嵌入播放器，默认静音。对应[站主空间](https://space.bilibili.com/585942)。直播状态由 B 站提供。

HLS.js 1.6.13 的代码与许可位于 `docs/assets/art-study/vendor/`，许可文件为 `HLS-LICENSE.txt`。

画内与 `#tv` 共用同一个播放器。悬停地上的游戏盒时，电视临时显示对应游戏的截图或封面，移开后接着播放。默认画面为本人公开截图 `docs/loft/frames/steam-3814504880.webp`。画框和书架从游戏柜按编号取图。缺少可用图片时保留 `television.js` 绘制的飞行动画。

本记录不声称取得额外的官方美术再授权，也不授予第三方素材的额外使用许可。
