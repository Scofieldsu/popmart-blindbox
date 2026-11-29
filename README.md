# 萌爪卡盒

原创动物卡片盲盒 Android 单机游戏（重做中）。

- 设计文档：`docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`
- 实现计划：`docs/superpowers/plans/`

## 开发

```bash
npm install
npm test            # 逻辑单测
npm run typecheck   # 类型检查
npm run dev         # 浏览器预览
```

## 旧版

旧网页版（泡泡马特盲盒模拟站）移到了 `legacy-web/`，新版功能覆盖后删除。

旧版测试（Node 26 下 `node --test tests/` 不能用，要在目录内直接运行）：

```bash
cd legacy-web; node --test
```
