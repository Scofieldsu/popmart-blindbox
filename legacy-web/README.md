# 泡泡马特盲盒模拟拆盒站

纯前端静态站：买盒囤架、点击拆盒（摇盒→开盖→弹出动画）、真实概率还原（隐藏款按系列配置）、图鉴收集、本地拆盒记录。零后端、零构建、零依赖，免费部署到 Cloudflare Pages，国内直连。

> ⚠️ 仅个人娱乐用途。角色图来自官方公开渠道，禁止商用。

## 本地运行

```bash
cd popmart-blindbox
python -m http.server 8000
```

浏览器打开 http://localhost:8000（注意：file:// 直接打开会因 CORS 无法加载数据，必须走本地服务器）。

## 拆盒玩法

1. 在「拆盒」页选一个系列，点「+1 盒」或「整端 12 盒」买盒，盒子会进入盒子架（买即开奖并计入图鉴/拆盒记录）。
2. 点架子上任意一个未拆的盒子，播放「摇盒→开盖→玩偶弹出」动画后揭晓内容；已拆的盒子留在架上展示。
3. 未拆盒最多囤 24 个（满了先拆盒）；已拆盒不占囤货位，拆一个腾一格。
4. 盒子架是纯内存状态：刷新页面架上的盒子会清空，但已计入的图鉴和拆盒记录保留。

## 运行测试

```bash
cd popmart-blindbox
node --test tests/          # 概率模拟 + 数据校验 + 各模块回归
```

## 数据与图片

- 系列数据：`data/series/*.json`（加新系列 = 复制一个 JSON + 在 `index.json` 注册 + 生成占位图）
- 占位图：`node scripts/gen-placeholders.mjs` 按 JSON 批量生成
- 替换官方图：把真实图片放到 `assets/img/<系列>/<款号>.jpg`（与 JSON `image` 字段同名），无需改代码

## 免费公网部署（国内直连）

### 方式一：GitHub + Cloudflare Pages（推荐）

1. 推仓库到 GitHub：
   ```bash
   cd popmart-blindbox
   git remote add origin https://github.com/<你的用户名>/popmart-blindbox.git
   git push -u origin main
   ```
2. 打开 https://dash.cloudflare.com → Workers & Pages → Create → Connect to Git → 选仓库 `popmart-blindbox`。
3. 构建配置：Framework preset 选 **None**（纯静态），Build command 留空，Build output directory 填 `.`（项目根目录）。
4. Save and Deploy，完成后得到免费域名 `<项目名>.pages.dev`，国内多数地区可直连。

### 方式二：wrangler 命令行直传（免 GitHub）

1. 安装：`npm i -g wrangler`（或 `npx wrangler`）
2. 登录：`wrangler login`
3. 上传：
   ```bash
   cd popmart-blindbox
   wrangler pages deploy . --project-name popmart-blindbox
   ```
4. 同样得到 `popmart-blindbox.pages.dev`。

### 后续可选

- 绑定自定义域名：域名 DNS 托管到 Cloudflare 后，Pages → Custom domains 免费绑定（国内访问无需备案，因为走境外节点）。
- 图片量大时：官方图包建议上传 Cloudflare R2（免费 10GB）再换图片 URL，当前随仓库走 Pages CDN 即可。
- 本地直接部署小贴士：`.gitignore` 中已预留官方 `.jpg` 不入库的写法，若图包体积大可改为 R2 外链。

## 目录结构

见 `docs/superpowers/plans/2026-08-30-popmart-blindbox.md` 的 File Structure 一节。
