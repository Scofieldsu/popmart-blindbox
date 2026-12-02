import { ALL_BONUS_ID } from '../../engine/daily';
import { Coin } from '../components/CoinPill';
import { TopBar } from '../components/TopBar';
import { useNow, useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import { TASK_GOTO, checkinButton, checkinDays, taskRows, type TaskRow } from '../model/tasks';
import './tasks.css';

function Row({ t, onClaim, onGo }: { t: TaskRow; onClaim(): void; onGo(): void }) {
  const go = TASK_GOTO[t.id];
  return (
    <div class={`mz-task${t.id === ALL_BONUS_ID ? ' all' : ''}`} data-task={t.id}>
      <div class="main">
        <b>{t.label}</b>
        <div class="mz-bar">
          <i style={{ width: `${(t.progress / t.target) * 100}%` }} />
        </div>
      </div>
      <span class="count">
        {t.progress}/{t.target}
      </span>
      <span class="reward">
        <Coin />+{fmt(t.reward)}
      </span>
      {t.claimed ? (
        <button class="mz-task-btn" disabled>
          已领
        </button>
      ) : t.done ? (
        <button class="mz-task-btn pri" onClick={onClaim}>
          领取
        </button>
      ) : go ? (
        <button class="mz-task-btn" onClick={onGo}>
          {go.label}
        </button>
      ) : (
        <button class="mz-task-btn" disabled>
          领取
        </button>
      )}
    </div>
  );
}

/** 任务：7 天签到和每日任务（设计文档 §7.4），奖励手动领取 */
export function TasksScreen() {
  const { store } = useServices();
  const { game } = useSnapshot();
  const now = useNow(60_000);
  const button = checkinButton(game, now);
  const claim = (id: string) =>
    void store.dispatch(id === ALL_BONUS_ID ? { type: 'claimDailyAllBonus' } : { type: 'claimDailyTask', taskId: id });
  return (
    <section class="mz-screen" data-screen="tasks">
      <TopBar title="任务" />
      <div class="mz-scroll">
        <div class="mz-checkin" data-testid="checkin">
          <h2>
            7 天签到<small>漏签不重置，第 7 天后从头再来</small>
          </h2>
          <div class="mz-days">
            {checkinDays(game, now).map(d => (
              <div key={d.day} class={`mz-day ${d.state}`} data-day={d.day}>
                <span>第 {d.day} 天</span>
                {'coins' in d.reward ? (
                  <b>
                    <Coin />
                    {fmt(d.reward.coins)}
                  </b>
                ) : (
                  <b class="ticket">精品券</b>
                )}
                {d.state === 'done' && <i>✓</i>}
              </div>
            ))}
          </div>
          <button class="mz-btn pri" disabled={!button.enabled} onClick={() => void store.dispatch({ type: 'checkin' })}>
            {button.label}
          </button>
        </div>
        <h3 class="mz-section-title">每日任务（零点重置）</h3>
        <div class="mz-tasks">
          {taskRows(game, now).map(t => (
            <Row key={t.id} t={t} onClaim={() => claim(t.id)} onGo={() => TASK_GOTO[t.id] && store.go({ name: TASK_GOTO[t.id]!.tab })} />
          ))}
        </div>
      </div>
    </section>
  );
}
