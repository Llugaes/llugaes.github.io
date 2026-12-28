# 内容与图像来源

小屋使用已批准的原画与分层图像。Illustration layers created from the owner’s supplied cat references. 旧版房屋、靠躺蛋白、手与手柄、屋顶和房间图层保留原有美术。首页新增的蛋白挂画取自主人提供的本地正脸照片，`protein-player.png` 是以同一组正脸、侧身和打游戏姿势为参考生成的透明角色图。

首页白天和夜间的横、竖插画以蛋白为原型，使用图像生成工具制作。站名、手写文字、导航和交互由网页排版。游戏柜的三幅场景图随 [game-journal](https://github.com/Llugaes/game-journal) 发布。网页所用 Ma Shan Zheng、Fraunces、Noto Serif SC 与 Caveat 为子集字体，许可随文件保存在 `docs/loft/*-OFL.txt`。

首页的动态鼠标以对应原画为参考，用 Canvas 的三维关节、曲线、渐变和独立动作绘制耳朵、眼睛、头、尾巴、爪子和手柄。首页小屋的蛋白角色使用透明图叠加呼吸、抬身、按键发光和左右压力动画。昼夜光层由 Canvas 绘制云层、星星、月亮、灯光、列车线和反光。关闭动画或加载失败时可以直接使用原始插画。

小蛋白鼠标的跟随、动作预览、骨骼查看、滚轮翻滚方向和逐帧动作册交互参考了 [Cat Cursor](https://cat-cursor-xi.vercel.app/#sheet)。动作时长和帧数参考了公开演示。银灰虎斑造型、三维骨架、动画、备用图集、电视飞机和海湾车票由本站绘制和实现，未使用参考站的代码或图像文件。未核实到参考站公开的可复用源码或美术许可。游戏盒链接和车票目的地来自游戏柜的公开记录。

## 挂画

`docs/assets/art-study/protein-portrait.jpg` 是主人提供的蛋白正脸照片，作为首页墙上的真实挂画使用。`sora2-official-portrait.jpg` 仍保留为电视无法连接时的静态后备画面，来源是 [PlayStation《空之轨迹 the 2nd》](https://store.playstation.com/ja-jp/concept/10017650)。版权属于 Falcom 与相关权利人。

## 游戏游记与封面

[Llugaes 游戏游记](https://llugaes.github.io/game-journal/) 及其公开 `journal-data.json`。首页的选片来自本人已公开的游戏截图，保留原图说及截图编号。近期活动与封面来自 [GitHub 主页的公开记录](https://github.com/Llugaes/Llugaes/blob/main/docs/ACTIVITY.md)。已有本地封面映射位于 `docs/assets/journal/manifest.json`。游戏图像版权属于各发行方和权利人；每个条目直接链接原游记。

## 双语工具

[Llugaes/bilingual-sora-2nd](https://github.com/Llugaes/bilingual-sora-2nd)。`docs/assets/bilingual-dialogue-zh-ja.jpg` 为已有的中日双语对话实机图。游戏图像版权属于 Falcom 与相关权利人；工具代码许可遵循原仓库。

## 电视与播放器

电视使用 [Steam《空之轨迹 the 2nd》](https://store.steampowered.com/app/4225980/) 官方宣传片，首页默认从有内容的片段开始静音播放。选片固定，与首页近期排行分开。配置位于 `docs/art-study-video-config.js`。本仓库不保存视频流分片，HLS 失败时显示静态后备画面和扫描线。

HLS.js 1.6.13 的代码与许可位于 `docs/assets/art-study/vendor/`，许可文件为 `HLS-LICENSE.txt`。

旧阁楼入口仍保留 `#tv` 弹层和相关访问路径。首页首屏电视直接嵌在游戏房间的 SVG 屏幕四角内，访客可以通过电视控件暂停或恢复播放。

本记录不声称取得额外的官方美术再授权，也不授予第三方素材的额外使用许可。
