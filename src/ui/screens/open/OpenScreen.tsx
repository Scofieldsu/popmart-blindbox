import { TopBar } from '../../components/TopBar';

/** 开盒页（任务 5 换成真的）。一直挂着，不在开盒页时藏起来 */
export function OpenScreen({ active }: { active: boolean }) {
  return (
    <section class="mz-screen mz-open" data-screen="open" hidden={!active}>
      <TopBar title="开盒" />
      <p class="mz-soon">开盒页还在做</p>
    </section>
  );
}
