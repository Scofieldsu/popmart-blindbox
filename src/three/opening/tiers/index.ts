import type { BoxTier } from '../../../content/types';
import type { OpeningSeries } from '../types';
import { buildBasic } from './basic';
import type { TierDeps, TierModel } from './common';
import { buildDeluxe } from './deluxe';
import { buildPremium } from './premium';

export type { TierDeps, TierModel } from './common';
export { PEDESTAL_H, TIER_DIMS } from './pose';

const BUILDERS: Record<BoxTier, (series: OpeningSeries, deps: TierDeps) => TierModel> = {
  basic: buildBasic,
  premium: buildPremium,
  deluxe: buildDeluxe,
};

export function buildTier(tier: BoxTier, series: OpeningSeries, deps: TierDeps): TierModel {
  return BUILDERS[tier](series, deps);
}
