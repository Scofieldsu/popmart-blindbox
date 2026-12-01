import type { LoadResult } from '../../save/storage';

/** 一条说明，交给 store.ask 弹出来（和 store 的 Dialog 去掉 id 同形） */
export interface Notice {
  title: string;
  body: string;
  actions: { label: string; value: string; primary?: boolean }[];
}

const OK = [{ label: '知道了', value: 'ok', primary: true }];

/** 启动时要弹的说明（设计文档 §9）：存档从备份恢复、存档读不出来新开了局、WebView 太旧。新玩家不弹（开盒页有提示） */
export function bootNotices(loaded: Pick<LoadResult, 'source' | 'corrupted' | 'mainProblem'>, missing: readonly string[]): Notice[] {
  const out: Notice[] = [];
  if (loaded.source === 'backup' && loaded.corrupted) {
    out.push({ title: '存档已从备份恢复', body: '主存档读不出来，已经换用备份，最近一次操作可能没有保存上。', actions: OK });
  } else if (loaded.source === 'new' && loaded.corrupted) {
    out.push(
      loaded.mainProblem === 'future_version'
        ? { title: '存档版本太新', body: '这份存档来自更新版本的萌爪卡盒，当前版本读不了，已经新开一局。', actions: OK }
        : { title: '存档无法读取', body: '存档和备份都读不出来，已经新开一局。', actions: OK },
    );
  }
  if (missing.length > 0) {
    out.push({
      title: '请更新 Android System WebView',
      body: `手机里的 Android System WebView 版本太旧，部分卡面和效果显示不出来（缺少：${missing.join('、')}）。请到应用商店更新「Android System WebView」后再打开萌爪卡盒。`,
      actions: OK,
    });
  }
  return out;
}
