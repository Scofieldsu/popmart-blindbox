import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { topDailyProgress } from '../model/home';
import { seriesShortName } from '../model/format';

/** 家：第 6 阶段做宠物之前的占位页（宠物设计文档 §6.2 的空房间） */
export function HomeScreen() {
  const { store } = useServices();
  const { game } = useSnapshot();
  const rows = topDailyProgress(game);
  return (
    <section class="mz-screen" data-screen="home">
      <TopBar title="家" />
      <div class="mz-scroll">
        <div class="mz-room" aria-hidden="true">
          <div class="window" />
          <div class="floor" />
          <div class="rug" />
        </div>
        <div class="mz-home-card">
          <h2>宠物之家即将开放</h2>
          <p>集齐任意系列 9 款日常版，就能领养一只宠物</p>
          {rows.map(r => (
            <button
              key={r.seriesId}
              class="mz-progress-row"
              style={{ '--c': r.color }}
              onClick={() => {
                store.selectSeries(r.seriesId);
                store.go({ name: 'dex' });
              }}
            >
              <b>{seriesShortName(r)}</b>
              <div class="mz-bar">
                <i style={{ width: `${(r.daily / r.total) * 100}%` }} />
              </div>
              <span>
                {r.daily}/{r.total}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
