import type { CardFace } from '../src/cards/face';
import { SERIES } from '../src/content';
import { BOX_TIERS, type BoxTier, type Rarity, type Variant } from '../src/content/types';

export const LAB_RARITIES: readonly Rarity[] = ['n', 'r', 'sp'];

/** 每档盒子开出的版本：普通盒日常版；精品盒闪耀版（稀有款是金色限量）；豪华盒珍藏版 */
export const LAB_VARIANT: Record<BoxTier, Record<Rarity, Variant>> = {
  basic: { n: 'daily', r: 'daily', sp: 'daily' },
  premium: { n: 'shine_silver', r: 'shine_gold', sp: 'shine_silver' },
  deluxe: { n: 'tr_base', r: 'tr_auto', sp: 'tr_one' },
};

/** 限量版本的固定编号 */
const LAB_SERIAL: Partial<Record<Variant, number>> = { shine_gold: 23, tr_auto: 8, tr_one: 1 };

/** 开出的卡：这个系列里该稀有度的第一款（橘猫：普通 01、稀有 03、隐藏 sp） */
export function labFace(seriesId: string, tier: BoxTier, rarity: Rarity): CardFace & { kind: 'card' } {
  const series = SERIES.find(s => s.id === seriesId) ?? SERIES[0]!;
  const style = series.styles.find(s => s.rarity === rarity)!;
  const variant = LAB_VARIANT[tier][rarity];
  return { kind: 'card', styleId: style.id, variant, serial: LAB_SERIAL[variant] };
}

/** 结果标题（第 4 阶段的开盒页会自己拼，这里照原型写） */
const RARITY_TITLE: Record<Rarity, string> = { n: '★ 普通款', r: '★★ 稀有款', sp: '✦ 隐藏款 ✦' };

export function labTitle(seriesId: string, rarity: Rarity): string {
  const series = SERIES.find(s => s.id === seriesId) ?? SERIES[0]!;
  return `${RARITY_TITLE[rarity]}  ${series.styles.find(s => s.rarity === rarity)!.name}`;
}

/** 2D 降级截图每种稀有度用哪一档盒子 */
export const FALLBACK_TIER: Record<Rarity, BoxTier> = { n: 'basic', r: 'premium', sp: 'deluxe' };

export interface ShotSpec {
  tier: BoxTier;
  rarity: Rarity | null;
  tau: number | null;
  fallback: boolean;
}

/** ?shot=idle-<档> | <档>-<稀有度>&tau=<秒> | fallback-<稀有度>&tau=<秒> */
export function parseShot(shot: string, tau: string | null): ShotSpec | null {
  const idle = /^idle-(basic|premium|deluxe)$/.exec(shot);
  if (idle) return { tier: idle[1] as BoxTier, rarity: null, tau: null, fallback: false };
  const t = tau === null || tau === '' ? NaN : Number(tau);
  if (!Number.isFinite(t) || t < 0) return null;
  const run = /^(basic|premium|deluxe)-(n|r|sp)$/.exec(shot);
  if (run) return { tier: run[1] as BoxTier, rarity: run[2] as Rarity, tau: t, fallback: false };
  const fb = /^fallback-(n|r|sp)$/.exec(shot);
  if (fb) return { tier: FALLBACK_TIER[fb[1] as Rarity], rarity: fb[1] as Rarity, tau: t, fallback: true };
  return null;
}

export interface OpeningShot {
  /** 截图文件名（不带 .png） */
  name: string;
  /** dev/opening.html 的查询串 */
  query: string;
}

/** 开盒截图的 τ：摇晃发光、开盖光柱、卡片升起、翻面后 */
export const OPENING_TAUS: readonly number[] = [0.6, 1.2, 1.9, 3.6];

/** 截图测试的 43 张：三档待机、三档 × 三种稀有度 × 四个时刻、四张 2D 降级 */
export const OPENING_SHOTS: readonly OpeningShot[] = [
  ...BOX_TIERS.map(tier => ({ name: `idle-${tier}`, query: `shot=idle-${tier}` })),
  ...BOX_TIERS.flatMap(tier => LAB_RARITIES.flatMap(r => OPENING_TAUS.map(tau => ({ name: `${tier}-${r}-${tau}`, query: `shot=${tier}-${r}&tau=${tau}` })))),
  ...([['n', 0.6], ['r', 1.2], ['sp', 1.9], ['sp', 3.6]] as const).map(([r, tau]) => ({ name: `fallback-${r}-${tau}`, query: `shot=fallback-${r}&tau=${tau}` })),
];
