/**
 * 卡面字体。第 7 阶段把霞鹜文楷、马善政的子集字体文件写进 FONT_FILES，
 * 这里是唯一要改的地方；字体栈已经把它们排在最前，没有时用系统字体。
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

/** 第 7 阶段的子集字体；现在为空，卡面用系统字体 */
export const FONT_FILES: readonly FontFile[] = [];

const PROBE: Record<FontRole, string> = { sans: '萌爪卡盒 No.01 ★', kai: '揣手面包', brush: '小国王' };

let ready: Promise<void> | null = null;

/** canvas 不会自己等字体：画字前等卡面字体可用。只执行一次，不会 reject；没有 document 时直接完成 */
export function waitForCardFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  ready ??= (async () => {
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
  })();
  return ready;
}
