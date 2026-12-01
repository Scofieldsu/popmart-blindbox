import { SERIES } from '../../content';
import { seriesProgress } from '../../engine/collection';
import type { SaveState } from '../../engine/state';

export interface SeriesDailyProgress {
  seriesId: string;
  name: string;
  color: string;
  daily: number;
  total: number;
}

/** 日常版进度最高的几个系列（宠物设计文档 §6.2 的空房间提示）；进度一样时按系列顺序 */
export function topDailyProgress(state: SaveState, count = 3): SeriesDailyProgress[] {
  return SERIES.map((s, i) => {
    const p = seriesProgress(state, s.id);
    return { i, row: { seriesId: s.id, name: s.name, color: s.color, daily: p.daily, total: p.dailyTotal } };
  })
    .sort((a, b) => b.row.daily - a.row.daily || a.i - b.i)
    .slice(0, count)
    .map(x => x.row);
}
