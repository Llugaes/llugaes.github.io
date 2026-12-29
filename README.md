# 蛋白的游戏快乐屋

[首页](https://llugaes.github.io/)　[蛋白动作册](https://llugaes.github.io/player.html)　[游戏柜](https://llugaes.github.io/game-journal/)　[游历](https://llugaes.github.io/game-journal/#journey)　[相册](https://llugaes.github.io/game-journal/#album)

从[客厅看《影之刃零》直播回放](https://llugaes.github.io/?motion=on&play=steam-4115450)，或[从书架上抽出同一盒](https://llugaes.github.io/#shelf=steam-4115450)。电视、挂画、地毯上的盒子和蛋白的手柄会跟着换。点台灯切换昼夜，设置与游戏柜共用。

首页直接在房间里打开[游戏柜](https://llugaes.github.io/#shelf)、[游历](https://llugaes.github.io/#written)、[相册](https://llugaes.github.io/#frames)、[最近在玩](https://llugaes.github.io/#playing)、[小程序](https://llugaes.github.io/#calendar)和[公众号](https://llugaes.github.io/#about)。可以逐层返回，也可以直接回客厅。旧的 `/#room=games` 等链接继续有效。脚本不可用时，原有的文章、截图和外部链接仍可阅读。

[直接开启动画](https://llugaes.github.io/?motion=on)。如果系统开启了「减少动态效果」，第一次进首页会先显示静止画面。点右下角的「开启动画」，海湾、蛋白和电视就会一起动起来。浏览器允许保存网站数据时，下次打开普通首页也会记住选择。随时可以在同一位置暂停。

## 屋里有什么

- 蛋白戴着墨镜倚在蓝沙发上，左右爪随机按键。摸摸头，它会抬头蹭一下。按手柄，它会前倾连按。点台灯或右上角的月亮，夕阳渐渐落下，窗外亮起星光，蛋白还在玩。右下角可以暂停背景，离开首屏或切到后台时自动暂停。
- 点地上的盒子，或者把它拖给蛋白，直接打开[立体游戏盒](https://llugaes.github.io/#box=steam-4115450)。旋转封面、开合盒盖、抽出夹页，取出光盘或卡带后点「放进主机」。没有录屏或预告的游戏会放映对应截图或封面。
- 书架和电视下的主机都能打开柜子。桌面端六个盒脊分别对应六款游戏。点一盒拿到手里，再点一次打开。可以筛平台和内容、搜正文、抽一盒，也可以用滚轮或滑动翻架。咖啡杯打开游历，地毯上的一摞盒子打开最近在玩的记录。
- 点窗外的轨道，拿一张海湾慢车票。车票上印着一款写过评测的游戏。可以换一站，也可以直接去读。只有本地快照时打开相应的游戏盒。
- 在桌面浏览器里移动鼠标，小蛋白会朝八个方向走、跑、停下。左键拍爪，右键抬爪，中键双爪扑下，滚轮按方向翻身，滚到一半反向会沿当前姿势减速回滚。可点击的地方有一颗小星星标记落点。画里空白处按住 Shift 再点右键可打开浏览器菜单。
- 点书架上的日期可复制「蛋白单机日历」，在微信搜索。点电视下的一排游戏或上方的「相册」，翻看图说，把喜欢的截图挂到墙上。挂画后自动切成单片循环，想继续换片时把电视调回「自动连播」。
- [电视](https://llugaes.github.io/#tv)有 5 段本人实录和 16 条 Steam 预告，涵盖 20 款游戏。默认从《空之轨迹 the 2nd》开始。鼠标移到画面上可滚轮换台，触屏可横滑。点屏幕放大，支持暂停、拖进度和方向键换台。按 Esc 缩回客厅。只有点「B 站直播间」才会加载官方播放器，可以随时返回原来的片段。
- 画面右下角的猫头切换普通指针和蛋白鼠标。触屏保留原生手势。输入框、评测正文、立体展示和大图弹窗使用普通指针。开启首页动画时会保留你单独为鼠标做的选择。按 Tab 也能在页面上的交互点之间移动。

## 动画制作

横屏、方屏和竖屏共用 `docs/loft/window.js` 的动画时钟和 `compositions.js` 的投影坐标。墨镜蛋白是首页内的分层 SVG，`lounge.js` 复用 `art-study-room-motion.js` 的随机按键动作，分别驱动头部、双臂、手指、手柄和镜片反光。`habits.js` 协调昼夜、列车和摸头反应。`outdoors.js` 和 `tide.js` 绘制云、星月、水面、列车、飞鸟、渡船、蒸汽与浮尘。更换插画后，检查三种画幅下的手柄、墨镜、电视、挂画、灯和车票入口。

`trailer.js` 在画内与放大窗口共用一个静音视频元素。`programs.js` 按游戏编号关联选片、起播时间和手柄连按时刻。同一游戏有两种片源时，书架优先实录，电视保留选中的频道。默认预告从 32 秒起播。Steam 连接失败且开启连播时，客厅会尝试站内实录。省流量和背景暂停时可以手动点播。电视使用同一组四角坐标和植物遮罩，屏幕颜色同步映到墨镜和电视柜。

鼠标默认使用 `coat.js` 在 Canvas 中实时绘制三维关节和曲线，`tabby.js` 定义动作、骨架和翻滚轴线，`sprites.js` 负责模型与 WebP 备用路径，`player.js` 响应鼠标。动作册可以切方向、看骨骼、点击画格和逐帧检查。首页不依赖 WebGL。首包 `first.webp` 在切换鼠标前一次备好三键、走跑、翻滚和拖盒的关键帧，`roll-loop.webp` 保证断网降级时跨圈收身，后续图集加载时仍可操作。

安装 Playwright 后，执行 `node scripts/tabby/bake.mjs` 重新渲染备用图集。也可在命令末尾加动作名，如 `left right both`。可通过 `CHROMIUM_PATH` 指定浏览器路径。渲染器用 Canvas 对每帧检查轮廓是否越界，左右爪单独渲染八个朝向。

## 首页从哪儿取内容

- **最近在玩**　读取 [近 14 天摘要](https://raw.githubusercontent.com/Llugaes/Llugaes/main/docs/now.json)，和 [GitHub 主页](https://github.com/Llugaes) 的卡片共用统计时刻。按平台与编号找游戏盒。同名游戏分开处理。未入柜的 Steam 游戏去商店，其他平台去完整记录。
- **最近写的**　读取游戏柜的 [公开数据](https://llugaes.github.io/game-journal/journal-data.json)。按有正文的评测首次发表日、随笔日期倒排，每款游戏取最新的一篇。修改时间、截图日、最近游玩日不改变这个顺序。
- **相册**　精选画面和原图说在站内保存，链接带截图编号。点开后可以在游戏柜看大图、回到游戏或打开 Steam 原帖。
- **其他房间**　`docs/site-content.json` 维护影视、学习笔记、工具和日常。`docs/house.html` 保留旧地址的查询参数和书签，转回首页的对应内容。

网络异常时，首页保留上次保存的活动日期、文章和配图。首页优先用实时游历，失败时取较新的浏览器缓存或仓库快照。公开页面没有账号接口、投稿入口或微信发送功能。

## 本地预览与检验

在仓库根目录执行以下命令，用浏览器打开 <http://localhost:8000/>。测试和快照脚本使用 Node.js 24，无需额外依赖。

```sh
node --test scripts/*.test.mjs
python -m http.server 8000 --directory docs
```

安装 Playwright 及 Chromium 后，在本地预览运行时执行 `node scripts/check-motion.mjs`。脚本先沿用系统设置，再分别检查减少动态和正常播放。它会比较海面像素、手柄位置和视频解码帧。完整开盒需要在同一来源的 `/game-journal/` 下提供游戏柜构建产物。下面的命令检查公开部署，Python 脚本使用 Python 版 Playwright。可加 `--evidence 目录` 保存截图，`--tune-all` 需要能访问 Steam。

```sh
node scripts/check-motion.mjs https://llugaes.github.io/
python scripts/check-loft.py https://llugaes.github.io/ --tune-all
python scripts/cursor.browser.py --browser chromium
python scripts/cursor.browser.py --browser firefox
python scripts/cursor.browser.py --fallback
```

修改选片或更新静态后备内容时，在两个来源仓库完成构建后运行以下命令。两个参数分别指向游戏柜公开目录和 GitHub 主页仓库。生产站的实时读取独立于这步操作。

```sh
node scripts/snapshot.mjs ../game-journal/public ../Llugaes
node --test scripts/*.test.mjs
```

脚本只读取公开 JSON、指定封面和选片，更新首页静态内容、相关图片和精简快照。选图列表在脚本的 `selection`。变更后检查 `git diff` 和新增文件，移除不再公开的旧素材。脚本不会采集账号、更新其他仓库或推送。

## 发布

GitHub Pages 从 `main` 的 `/docs` 发布，`docs/.nojekyll` 保留原始静态文件。更新后从正式域名检查首页、房间旧链接、相册和游戏盒。恢复时从历史版本还原相关文件并创建新的恢复提交。

图像、字体与播放器来源见 [SOURCES.md](SOURCES.md)。
