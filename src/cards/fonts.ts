/**
 * 卡面字体。楷体 400 用霞鹜文楷 Regular，楷体 700 用 Medium（文楷没有 Bold，合成粗体会糊）。
 * 马善政只有一个字重，同一份文件登记成 400 和 700，签名不会被合成加粗。
 * 字体栈已经把它们排在最前，文件加载失败时用系统字体。
 */
export type FontRole = 'sans' | 'kai' | 'brush';

export const FONT_STACK: Record<FontRole, string> = {
  sans: 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  kai: '"LXGW WenKai", KaiTi, STKaiti, "Kaiti SC", serif',
  brush: '"Ma Shan Zheng", "LXGW WenKai", KaiTi, STKaiti, "Kaiti SC", serif',
};

/** canvas 的 ctx.font 字符串；字号保留一位小数 */
export function canvasFont(role: FontRole, size: number, weight = 400, italic = false): string {
  return `${italic ? 'italic ' : ''}${weight} ${+size.toFixed(1)}px ${FONT_STACK[role]}`;
}

export interface FontFile {
  family: string;
  /** 相对 BASE_URL 的路径，如 assets/fonts/lxgw-wenkai-subset.woff2 */
  url: string;
  weight?: string;
}

/** 子集字体。路径相对 BASE_URL */
export const FONT_FILES: readonly FontFile[] = [
  { family: 'LXGW WenKai', url: 'assets/fonts/lxgw-wenkai-regular.woff2', weight: '400' },
  { family: 'LXGW WenKai', url: 'assets/fonts/lxgw-wenkai-medium.woff2', weight: '700' },
  { family: 'Ma Shan Zheng', url: 'assets/fonts/ma-shan-zheng.woff2', weight: '400' },
  { family: 'Ma Shan Zheng', url: 'assets/fonts/ma-shan-zheng.woff2', weight: '700' },
];

/** 等字体的最长时间。文件下不来或浏览器一直不回调时，用字体栈里的后备字体继续画 */
export const CARD_FONT_TIMEOUT_MS = 4000;

const PROBE: Record<FontRole, string> = { sans: '萌爪卡盒 No.01 ★', kai: '揣手面包', brush: '小国王' };

let ready: Promise<void> | null = null;

function withTimeout(p: Promise<void>, ms: number): Promise<void> {
  return new Promise(resolve => {
    const timer = setTimeout(resolve, ms);
    p.then(() => {
      clearTimeout(timer);
      resolve();
    }, () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function loadCardFonts(): Promise<void> {
  for (const f of FONT_FILES) {
    try {
      const face = new FontFace(f.family, `url(${import.meta.env.BASE_URL}${f.url})`, { weight: f.weight ?? '400', display: 'swap' });
      document.fonts.add(await face.load());
    } catch {
      // 字体文件加载失败就用字体栈里的后备字体
    }
  }
  const roles = Object.keys(FONT_STACK) as FontRole[];
  await Promise.all(roles.map(role => document.fonts.load(canvasFont(role, 40, role === 'sans' ? 400 : 700), PROBE[role]).catch(() => [])));
}

/** canvas 不会自己等字体：画字前等卡面字体可用。只执行一次，不会 reject；没有 document 时直接完成。最多等 CARD_FONT_TIMEOUT_MS */
export function waitForCardFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  ready ??= loadCardFonts();
  return withTimeout(ready, CARD_FONT_TIMEOUT_MS);
}
