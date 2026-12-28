# 蛋白的游戏快乐屋

[首页](https://llugaes.github.io/)　[蛋白动作册](https://llugaes.github.io/player.html)　[游戏柜](https://llugaes.github.io/game-journal/)　[游历](https://llugaes.github.io/game-journal/#journey)　[相册](https://llugaes.github.io/game-journal/#album)

首页的书架、列车、相框和主机都能点。画里的台灯与游戏柜共用开关灯设置。原来的 `/#room=games` 等房间链接继续有效。微信小程序和公众号在 [关于](https://llugaes.github.io/#about) 里，支持复制名称后在微信搜索。

## 屋里有什么

- 点台灯或右上角的月亮切换灯光。蛋白晚上继续打游戏。摸头、按手柄、停下来等列车经过，它的反应各不相同。右下角可以暂停背景，离开首屏或切到后台时自动暂停。
- 点地上的盒子，或者把它拖给蛋白，直接打开[立体游戏盒](https://llugaes.github.io/game-journal/#game=steam-4225980&inspect=open)。书架通往游戏柜。咖啡杯带你翻到最近写的游历。相框里有挂画，主机旁可以点播预告片。
- 点窗外的轨道，拿一张海湾慢车票。车票上印着一款写过评测的游戏。可以换一站，也可以直接去读。只有本地快照时打开相应的游戏盒。
- 在桌面浏览器里移动鼠标，小蛋白会朝八个方向走、跑、停下。左键拍爪，右键抬爪，中键双爪扑下，滚轮按方向翻身，滚到一半反向会沿当前姿势减速回滚。可点击的地方有一颗小星星标记落点。画里空白处按住 Shift 再点右键可打开浏览器菜单。
- 书架上新增了当天日期的蛋白单机日历。电视直接播放《空之轨迹 the 2nd》Steam 官方宣传片，地上的游戏盒和左侧清单都能进入对应的立体游戏盒。
- 画面右下角的猫头切换普通指针和蛋白鼠标。触屏保留原生手势。输入框、评测正文、立体展示和大图弹窗使用普通指针。系统开启减少动态时，背景静止，鼠标默认关闭，可以单独开启。按 Tab 也能在页面上的交互点之间移动。

## 动画制作

首页由 `docs/loft/live-house.js` 启动旧屋 SVG、`legacy-atmosphere.js` 启动昼夜光层，`art-study-room-motion.js` 协调房间细节和蛋白按手柄状态，`art-study-video.js` 连接电视里的 Steam 官方 HLS。`protein-player.png` 是根据主人提供的蛋白照片制作的透明角色图，呼吸、抬身、左右压力、控制器按键发光会跟随随机按压事件变化。云、星、月、灯光、列车线和反光都由 `legacy-atmosphere.js` 绘制。

横竖版的鼠标和动作册仍由 `docs/loft/window.js`、`coat.js`、`tabby.js`、`sprites.js` 和 `player.js` 负责。昼夜、电视和蛋白动作变更后，优先检查桌面、手机、夜间切换、电视四角和房间热区。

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

修改选片或更新静态后备内容时，在两个来源仓库完成构建后运行以下命令。两个参数分别指向游戏柜公开目录和 GitHub 主页仓库。生产站的实时读取独立于这步操作。

```sh
node scripts/snapshot.mjs ../game-journal/public ../Llugaes
node --test scripts/*.test.mjs
```

脚本只读取公开 JSON、指定封面和选片，更新首页静态内容、相关图片和精简快照。选图列表在脚本的 `selection`。变更后检查 `git diff` 和新增文件，移除不再公开的旧素材。脚本不会采集账号、更新其他仓库或推送。

## 发布

GitHub Pages 从 `main` 的 `/docs` 发布，`docs/.nojekyll` 保留原始静态文件。更新后从正式域名检查首页、房间旧链接、相册和游戏盒。恢复时从历史版本还原相关文件并创建新的恢复提交。

图像、字体与播放器来源见 [SOURCES.md](SOURCES.md)。
