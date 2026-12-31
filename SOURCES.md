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

电视有 21 个精选频道，游戏柜可以按游戏编号点播。当前 471 条收藏里有 457 条可放映。计入同一款游戏的实录和预告后共 458 个节目，包含 5 段本人实录、446 条 Steam 视频和 7 组发行方官网片段。不同平台和试玩版有时共用片源，节目数不等于独立作品数。

Steam 预告直接读取 `_video.m3u8` 独立视频轨。首台沿用 [Steam《空之轨迹 the 2nd》](https://store.steampowered.com/app/4225980/) 的官方预告，配置位于 `docs/art-study-video-config.js`。选片、起播时间和商店链接见 `docs/loft/programs.js` 与 `docs/loft/screenings.js`。目录由 `scripts/steam-films.py` 根据 Steam 公开商店资料和播放列表生成，编号对应表见 `scripts/film-sources.json`。体验版使用本篇、主机记录使用同款 Steam 版、合集、国际版和完全版片源时，在节目里标明。

PlayStation、Nintendo 和 Pokémon 官网的 12 段无声 MP4 由浏览器直接播放。原始地址见 `programs.js` 的 `originals`，其中《异度神剑：终极版》的 Switch 2 记录使用原 Switch 版官网片段。外部预告和官网片段不随本站分发。没有确认片源的收藏保留对应截图、封面和可用的来源链接。

以下片段来自站主自己的游戏录屏和直播回放。`docs/loft/replays/` 只保存无声的 960×540、30 帧每秒的剪辑、对应封面和按键时刻的小图。游戏图像及商标归各自权利人所有。

| 片段 | 游戏 | 时长 |
| --- | --- | --- |
| blade | 影之刃零，直播回放中的花海与火场 | 32 秒 |
| silk | 空洞骑士：丝之歌 | 22 秒 |
| sora | 空之轨迹 the 1st 体验版 | 15.47 秒 |
| sword | 鬼武者：剑之道（试玩版） | 22 秒 |
| duel | 鬼武者：剑之道 | 18 秒 |

手动选择 [B 站直播间](https://live.bilibili.com/724418) 时按需使用 B 站官方嵌入播放器，进入时传入客厅和电视的静音设置，实际播放由 B 站控制。对应[站主空间](https://space.bilibili.com/585942)。直播状态由 B 站提供。

HLS.js 1.6.13 的代码与许可位于 `docs/assets/art-study/vendor/`，许可文件为 `HLS-LICENSE.txt`。

实录明信片直接从以上五段剪辑取帧，GIF 在本机的网页工作线程中制作。编码器为 [gifenc 1.0.3](https://www.npmjs.com/package/gifenc/v/1.0.3)，使用发行包中的 `dist/gifenc.esm.js`，移除末尾的 source map 引用。代码和 MIT 许可见 `docs/assets/art-study/vendor/gifenc-1.0.3.mjs` 与 `GIFENC-LICENSE.txt`。静态明信片和动图共用 qrcode-generator 2.0.4，许可见 `QR-LICENSE.txt`。

画内与 `#tv` 共用同一个播放器。悬停地上的游戏盒时，电视临时显示对应游戏的截图或封面，移开后接着播放。《空之轨迹 the 2nd》预告的备用画面为本人公开截图 `docs/loft/frames/steam-3814504880.webp`。画框和书架从游戏柜按编号取图。缺少可用图片时保留 `television.js` 绘制的飞行动画。

海湾放映票使用客厅现有的日景、夜景和戴墨镜的蛋白插画，以及同一套手写字和字标。票面与背面的二维码都由上述 qrcode-generator 2.0.4 在浏览器中生成，编码内容是当前客厅的分享网址。盖章和导出 PNG 均在本机完成。

## 客厅声音

海湾、夜虫、雨窗、猫叫与呼噜、列车、手柄、光盘与盒扣、纸张、印章、杯子、水花、拍爪、振翅和流星等声音由 Sound 生成并剪辑混音。声音文件都在 `docs/loft/sound/`。`station.mp3` 里依次是站牌翻页、出票、撕票、到站铃和打孔声。胶片复用 `drive.mp3` 的滚轮与扣合声，以及 `trigger.mp3` 的拨杆声。小猫鼠标的脚步、拍爪和翻身使用 `paws.mp3` 和 `air.mp3`。

四段实录的声道从站主提供的录屏和直播回放中按相同的剪辑点取出，保留游戏音效、配乐和角色语音。`tv-blade.mp3`、`tv-silk.mp3`、`tv-sora.mp3`、`tv-sword.mp3` 分别对应同名画面。原始长视频不在站内。游戏中的声音归各自权利人所有。

《再战源义经》所选片段的原始音轨全程无声。`tv-duel.mp3` 使用 Sound 生成的拟音素材，按画面安排刀剑、击打和闪避声。外部片源只读取画面，另用 `tv-air.mp3` 和 `tv-cuts.mp3` 提供环境声及切镜拟音。跨域限制导致画面不能采样时只放环境声。没有抓取外部预告的音乐或音轨。网页通过 Web Audio 混音，缺少该接口时用浏览器的音频播放器播放电视和动作声。

本记录不声称取得额外的官方美术再授权，也不授予第三方素材的额外使用许可。
