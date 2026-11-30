// 开盒近景：竖屏手机 390×844、DPR 2 下拍翻面后（τ = 3.6）的卡片，量出卡片占多少设备像素，用来定卡面分辨率。
// 用法：先另开一个开发服务器 npx vite --port 5288 --strictPort，再
//   node dev/opening-closeup.mjs http://localhost:5288 <输出目录>
import { chromium } from '@playwright/test';

const [base = 'http://localhost:5288', out = '.'] = process.argv.slice(2);
/** 卡面画布宽度（cards/layout 的 CARD_W） */
const FACE_W = 600;
const DPR = 2;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DPR });
for (const shot of ['basic-n', 'deluxe-r']) {
  await page.goto(`${base}/dev/opening.html?shot=${shot}&tau=3.6`);
  await page.locator('#shot[data-ready="true"]').waitFor();
  const rect = await page.evaluate(() => window.__openingLab.stage.debugCardRect());
  await page.screenshot({ path: `${out}/mz-closeup-${shot}.png` });
  await page.screenshot({ path: `${out}/mz-closeup-${shot}-card.png`, clip: rect });
  const device = rect.width * DPR;
  console.log(`${shot}: 卡片 ${rect.width.toFixed(1)} × ${rect.height.toFixed(1)} CSS px = ${device.toFixed(0)} 设备像素宽；卡面 ${FACE_W} px → 每设备像素 ${(FACE_W / device).toFixed(2)} 个纹素`);
}
await browser.close();
