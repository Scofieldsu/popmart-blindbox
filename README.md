# 萌爪卡盒

原创动物卡片盲盒 Android 单机游戏：花爪爪币开盲盒，收集真实感萌猫卡片和 Q 版漫画卡片，把喜欢的卡摆上展示墙产出爪爪币；集齐一个系列就能领养一只 Q 版宠物，在家里养。

> **开发中。** 第 1～8 阶段（游戏逻辑、卡面渲染、3D 开盒动画、界面、3D 展示墙、宠物之家、内容图和字体、安卓打包）已完成，可以在电脑浏览器里玩（见「试玩」），也能打出安卓 APK（见「本地开发」；还没有在真机上测过帧率）。第一季 7 个系列的 70 张款式图、毛发图和花纹特写都是正式 WebP，`content-src/pending.json` 是 `[]`；图片加载失败时卡面显示系列色占位。「卡面画廊」和「开盒动画」两节是程序实际渲染的截图（桌面 Chrome 里的开发页面，不是 Android 真机截图）；「预览（设计稿）」里是设计阶段的效果图，图里的名称、价格和数字有的还是占位，以设计文档为准。卡片里的猫咪照片由 AI 生成。

## 试玩

第 6 阶段的成果：家不再是占位页。集齐一个系列的 9 款日常版就能领养对应的 Q 版宠物，在房间里摸摸、喂零食、玩玩具、换装；商店卖衣服、玩具和零食。宠物是 SVG，不使用 three.js，入口包里仍然没有 three。展示墙仍是 three.js 的 3D 墙面。运行 `npm run dev` 后打开 http://localhost:5173/dev/app.html ，用的是 `public/assets` 里的正式图片和一份玩了一阵的存档（1 万多爪爪币、展示墙上 6 张卡）；`?save=pets` 是三只宠物和几件玩具，`?save=adopt` 是可以领养团子的存档。存档只在内存里，刷新就回到开头。宠物画廊在 http://localhost:5173/dev/pets.html ，展示墙近景在 http://localhost:5173/dev/wall.html 。

地址后面可以加参数换存档和环境（多个参数用 `&` 连起来）：

- `?save=new` 新玩家（第一次打开），`?save=corrupt` 主存档和备份都坏了、`?save=backup` 主存档坏了但备份完好、`?save=future` 存档来自更新的版本
- `?kv=local` 用浏览器真正的 localStorage 存档，刷新后还在（这时忽略 `save`）
- `?route=dex`、`wall`、`home`、`tasks`、`settings`、`style:cat-orange-01`、`dress:cat-orange`、`shop:wear`（或 `shop:toy`、`shop:snack`）、`adopt:cat-sweets` 直接打开某一页
- `?gl=0` 开盒舞台用 2D 版本、展示墙用平面网格，`?seed=1` 固定开盒结果，`?now=fixed` 把时间固定在 2026-12-01 10:00

`npm run dev` 后直接打开 http://localhost:5173/ 是正式入口：存档在 localStorage 里。所有款式都显示正式 WebP。

## 卡面画廊（程序实际渲染，桌面 Chrome 里的开发画廊）

第 2 阶段的成果：卡面用 Canvas 画成静态图，再在上面叠反光、镭射、折射纹、金箔流光和毛发视差几层动态效果，跟着鼠标、陀螺仪或自动摆动倾斜。楷体用霞鹜文楷子集，签名用马善政毛笔子集。卡面用正式 WebP；画廊页固定把暹罗猫的图当成加载失败，用来演示缺图时的系列色占位（下图最后一张），正式入口和开发版 App 里暹罗猫照常显示。

![卡面画廊](docs/images/gallery.jpg)

运行 `npm run dev` 后打开 http://localhost:5173/dev/gallery.html ，能看到全部变体、卡背、锁定隐藏款、缺图占位和不同显示尺寸。

## 开盒动画（程序实际渲染，桌面 Chrome 里的开盒实验室）

第 3 阶段的成果：three.js 搭的开盒舞台，三档盒子各有自己的开法（纸盒弹盖、礼盒拆蝴蝶结、宝箱开锁掀盖），光的颜色预示稀有度，卡背朝前飞出后翻面揭晓。下图是豪华盒开出隐藏款的四个时刻。不支持 WebGL（或 WebGL 中途丢失）时自动换成 2D 版本，用同一条时间轴接着播完。

![开盒动画](docs/images/opening.jpg)

运行 `npm run dev` 后打开 http://localhost:5173/dev/opening.html ，可以选系列、盒子和稀有度，开盒、跳过（点舞台）、暂停、强制 2D、模拟 WebGL 上下文丢失，旁边记录每个触感时刻。

## 预览（设计稿）

### 三档盲盒

越贵的盒子越华丽：米白纸盒、薄荷色礼盒、宝石锁扣的皮面宝箱。盒子不带动物元素，以后的狗、小宠物系列共用。

![三档盲盒](docs/images/boxes.png)

开盒时盒盖打开、冒出光柱，卡背朝上升起，最后翻面揭晓。光的颜色是预兆：暖白光普通款，金光稀有款，彩虹光隐藏款。

![开盒瞬间](docs/images/boxes-opening.png)

### 卡框按稀有度分三档

普通款是拍立得，稀有款是系列色收藏闪卡，隐藏款是圆角全图加彩虹流光边；没开出的隐藏款在图鉴里只显示问号。

![稀有度卡框](docs/images/cards.jpg)

### 卡片版本：盒子越贵，版本越华丽

参考球星卡，同一款猫有三个版本，共用一张照片。普通盒开日常版，精品盒开闪耀版（银色折射，少数是带编号的金色限量），豪华盒开珍藏版（烫金厚卡，少数是毛毛卡、爪印签名卡，极少数是全游戏只有一张的至尊 1/1）。

![卡片版本](docs/images/editions.jpg)

### 主要页面

图鉴、款式详情、展示墙。

![主要页面](docs/images/screens.jpg)

### 宠物之家

宠物用代码画成矢量 Q 版形象，所有品种共用同一套动作模板，衣服按挂点穿上，换哪只、做什么动作都对得齐。下图是确认画法时的示意稿。

![宠物之家示意](docs/superpowers/specs/2026-12-01-mengzhua-pets-prototypes/pet-mockup.png)

## 玩法

- **开盒**：普通盒 100、精品盒 300、豪华盒 800 爪爪币，每盒开一张卡。新手送 600 爪爪币和 3 张普通盒券。
- **款式和概率**：每个系列 8 个常规款加 1 个隐藏款。普通款 80%、稀有款 17%、隐藏款 3%；同一系列连续 40 盒必出隐藏款。
- **图鉴**：集齐一个系列的日常版奖励 500 爪爪币和系列限定卡背；三个版本全部集齐奖励 5000 爪爪币。
- **展示墙**：起始 6 格，用爪爪币最多解锁到 12 格。墙上每张卡每小时产币（普通款 10、稀有款 30、隐藏款 80，再乘版本倍率 1～10 倍）；同系列 3 张加 10%、4 张加 20%，格子摆满再加 10%；离线最多累计 8 小时。
- **其他收入**：分解重复卡、7 天循环签到（第 7 天送精品盒券）、每日任务。
- **宠物之家**：集齐一个系列的日常版，就能领养这个系列的宠物，在家里摸摸、喂零食、玩玩具、换装来提升亲密度。亲密度只升不降，共 10 级，每级送爪爪币或免费盒券，满级解锁这只宠物的专属装扮。宠物商店卖衣服（头饰、颈饰、身体）、玩具和零食。
- **第一季**：橘猫、布偶猫、英短蓝猫、暹罗猫 4 个写实系列，加上喵喵甜品屋（日系软萌厚涂）、喵侠传（国风水墨）、喵喵上班族（美式卡通）3 个 Q 版漫画系列，共 7 个系列 63 款；狗和小宠物系列之后上。

## 开发进度

| 阶段 | 内容 | 状态 |
|---|---|---|
| 1 | 工程脚手架和全部游戏逻辑（抽卡、图鉴、展示墙经济、签到和任务、存档），122 个单测 | 已完成 |
| 2 | 卡面渲染：Canvas 绘制各版本卡面和卡背，反光、折射、金箔、毛发等效果层，开发画廊；新增 151 个单测（现共 273 个）、16 张卡面截图比对 + 2 项检查 | 已完成 |
| 3 | 3D 开盒：三档盒子的 three.js 场景（光柱、粒子、卡片翻面），不支持 WebGL 或上下文丢失时降级为 2D，开盒实验室；新增 173 个单测（现共 446 个）、43 张开盒截图比对 + 3 项检查 | 已完成 |
| 4 | 界面：Preact 外壳和五个入口，开盒（结果页、跳过、震动）、图鉴、款式详情、展示墙（先用 CSS 网格）、任务、设置、集齐庆祝弹窗，接上存档，浏览器里可玩；家是占位页；新增 135 个单测（现共 581 个）、18 张页面和卡面截图比对 + 40 项检查 | 已完成 |
| 5 | 3D 展示墙：暖色条纹墙纸、木质挂镜线、三列相框和小射灯；多于一屏时上下滑动；气泡和按钮仍是 DOM。没有 WebGL 或上下文丢失时退回 CSS 网格。展示墙进页面才建、离开就释放。新增 18 个单测（现共 603 个）；重拍展示墙页，另加新玩家、平面网格降级和 3 张实验室图，截图测试现共 133 个 | 已完成 |
| 6 | 宠物之家：3 套 Q 版系列数据（图片先用系列色占位）、存档第 2 版、领养和亲密度、商店、SVG 宠物和家 / 换装 / 领养页面；新增 55 个单测（现共 658 个）、15 个页面和画廊截图（截图测试现共 148 个） | 已完成 |
| 7 | 内容生产：图片管线、第一季 7 个系列 70 张正式 WebP（其中 58 张用 AI 新生成）、霞鹜文楷和马善政子集；新增 14 个单测（现共 672 个），截图测试仍是 148 个 | 已完成 |
| 8 | Android 打包：Capacitor 9 竖屏 APK，包名 com.mengzhua.kahe。调试包 9.7 MB，签名发布包 6.1 MB。单测 720 个，截图仍是 148 个 | 已完成 |

## 技术栈

- TypeScript + Vite，单测用 Vitest，卡面、开盒和页面截图测试用 Playwright（本机 Chrome）
- 界面 Preact（第 4 阶段），3D 场景 three.js（第 3 阶段开盒，第 5 阶段展示墙；开盒和展示墙按需加载，three 打进同一个共享包，不进入口包），宠物是 SVG + CSS 动画（第 6 阶段）
- Android 用 Capacitor 打包（第 8 阶段）

游戏逻辑是不依赖界面的纯函数：每个动作接收当前存档、参数和 `{ now, rng }`，返回新存档和事件，不修改传入的存档，所以时间和随机结果在测试里都能固定。所有数值集中在 `src/config/economy.ts`。

## 本地开发

开发环境是 Node 26、npm 11。

```bash
npm install
npm test                    # 单元测试
npm run typecheck           # 类型检查
npm run dev                 # 浏览器预览；开发版 App 在 /dev/app.html，卡面画廊在 /dev/gallery.html，开盒实验室在 /dev/opening.html，展示墙实验室在 /dev/wall.html，宠物画廊在 /dev/pets.html
npm run test:visual         # 卡面、开盒和页面截图测试（需要本机装有 Chrome）
npm run test:visual:update  # 有意改了卡面、开盒或页面后重拍基准图
npm run test:visual:preview # 同一套截图测试跑在生产包上：连开发页一起打包到 dist-dev/，再用 vite preview 起服务
npm run build               # 类型检查 + 构建到 dist/，最后检查 three 不在入口包里
npm run content:build       # 把 content-src 里的源图做成 public/assets 下的 WebP
npm run content:import -- --file <图片> --series <系列 id> --slot <01–08|sp|fur>
npm run fonts:subset        # 按卡面用字重新子集化字体（需要本机 fontTools，不进 package.json）
npm run android:sync        # 构建网页并同步进 android/
npm run android:debug       # 同步后打调试 APK（debug 签名）
npm run android:release     # 同步后打签名发布 APK
npm run android:check -- debug|release
                            # 包名、minSdk 26、targetSdk 37、竖屏、没有 INTERNET、图标还在、小于 60 MB
```

安卓打包需要 JDK 21 和 Android SDK（build-tools 37.0.0），脚本自己找，不改系统环境变量：`JAVA_HOME` 不是 21 就去找 `%LOCALAPPDATA%\Programs\Microsoft\jdk-21*`；SDK 先看 `android/local.properties` 的 `sdk.dir`，没有就用 `%LOCALAPPDATA%\Android\Sdk` 并写进这个不提交的文件。

发布包的密钥库在 `%USERPROFILE%\.mengzhua\`：`mengzhua.jks` 和写着密码的 `signing.properties`，第一次 `npm run android:release` 时生成，不在仓库里。把这个目录备份到仓库以外的地方；丢了就不能给已经安装的包升级。

`test:visual:update` 只重拍超过容差的图；改了样式想让基准图完全跟上时用 `npx playwright test --update-snapshots=all`，看过新图再提交。

本平台还没有基准图时（`tests/visual/__screenshots__/{平台}/`），`npm run test:visual` 第一次运行会写入基准图并报失败；看过图确认没问题后，再运行一次（或运行 `npm run test:visual:update`）。

截图测试默认在 5199 端口起 Vite，端口已经被占着时会直接复用那个服务器（可能是另一份检出；`test:visual:preview` 不复用，端口被占就报错）。同时开着别的开发服务器时换一个端口：PowerShell 里先 `$env:MZ_VISUAL_PORT = '5287'`，再运行上面的命令。Vite 8 同一个项目同时只能开一个开发服务器，跑截图测试前先关掉这份检出里自己开着的 `npm run dev`。

重新生成 README 里的画廊图 `docs/images/gallery.jpg`（PowerShell；先在 5288 端口起 Vite，等所有卡都画好再截图，拍完关掉服务）：

```powershell
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', '5288', '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest http://localhost:5288/dev/gallery.html -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --viewport-size "1240, 660" --wait-for-selector "[data-all-ready='true']" "http://localhost:5288/dev/gallery.html?view=readme" docs/images/gallery.jpg
taskkill /PID $server.Id /T /F
```

开盒动画图 `docs/images/opening.jpg` 同理（用 5288 端口，被占用时把 `$port` 换成别的）：

```powershell
$port = 5288
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', $port, '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest "http://localhost:$port/dev/opening.html" -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --viewport-size "1040, 430" --wait-for-selector "[data-all-ready='true']" "http://localhost:$port/dev/opening.html?view=readme" docs/images/opening.jpg
taskkill /PID $server.Id /T /F
```

## 内容图和字体

源图在 `content-src/<动物>/<系列>/<槽位>.jpg`，槽位是 `01`–`08`、`sp`、`fur`。导出在 `public/assets/content/.../*.webp`：款式图 768×1024，毛发和花纹 768×768，质量 0.8。换一张图：

```powershell
npm run content:import -- --file C:\path\to\new.png --series cat-ragdoll --slot 02
```

这会把图收成 JPEG（质量 0.92，长边不超过 1536）写进源图目录，重做这一张 WebP，并把它从 `content-src/pending.json` 里去掉。橘猫全套和布偶猫、英短蓝猫的 01 这 12 张源图是从设计稿按字节复制的，不要再用 import 压一遍。全部重做用 `npm run content:build`。

字体子集在 `public/assets/fonts/`。改了款式名、台词或签名之后跑 `npm run fonts:subset`。它会下载霞鹜文楷 v1.530 和马善政（校验 SHA256，缓存在不提交的 `.font-cache/`），按 `charset` 脚本算出的字符子集化。第一次在这台机器上需要：

```powershell
python -m pip install --user fonttools brotli
```

`tests/font-charset.test.ts` 会在内容里出现子集没有的字时失败。`tests/content-assets.test.ts` 会在缺图没写入待生成清单、或者清单里的图已经有了文件时失败。清单变成 `[]` 就表示 70 张齐了。

## 目录结构

```
src/
  cards/        卡面渲染：Canvas 画家、效果层、卡片组件
  content/      动物、系列、款式、宠物和商店商品（第一季 7 个猫系列）
  config/       economy.ts：价格、概率、产量、奖励等全部数值
  engine/       纯逻辑：抽卡、图鉴、展示墙、每日、宠物、商店、玩家动作
  pets/         矢量 Q 版宠物：动作模板、品种、衣服、房间和行为
  save/         存档校验、版本迁移、主存档 + 备份 + 恢复位读写
  three/        3D 场景：opening/ 是开盒舞台，wall/ 是展示墙；不支持 WebGL 时分别降级为 2D 翻卡和 CSS 网格
  ui/           界面：store（状态和存档队列）、model（页面数据的纯函数）、components、screens
  native/       震动、存储、前后台切换、返回键、状态栏和启动图的封装（真机走 Capacitor 插件，网页照旧）
dev/            开发版 App、开发画廊、开盒实验室、展示墙实验室和宠物画廊（npm run dev 下使用；只有 test:visual:preview 会把它们打包到 dist-dev/）
content-src/    内容图源文件（JPEG）和待生成清单 pending.json
public/assets/  导出的 WebP 和字体子集
scripts/        内容图转 WebP、字体子集化、生产包检查、安卓图标和安卓打包
android/        Capacitor 生成的安卓工程（竖屏，图标和启动图已放进去）
tests/          Vitest 单测
  visual/       Playwright 卡面、开盒和页面截图测试和基准图
docs/
  images/       README 用图
  superpowers/  设计文档、各阶段实现计划、设计稿源文件
```

## 文档

- [设计文档](docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md)：玩法、数值、卡面和盒子设计、技术架构、错误处理
- [宠物之家与 Q 版系列设计文档](docs/superpowers/specs/2026-12-01-mengzhua-pets-design.md)：Q 版系列、领养和亲密度、宠物商店、矢量宠物画法、存档第 2 版
- [实现计划](docs/superpowers/plans/)：每个阶段一份
- [设计稿源文件](docs/superpowers/specs/2026-11-30-mengzhua-prototypes/)：上面效果图的 HTML 和 AI 生成的猫咪照片
