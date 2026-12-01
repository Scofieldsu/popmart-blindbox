import { TopBar } from '../components/TopBar';
import { useServices } from '../hooks';
import type { Tab } from '../store';

/** 款式详情（任务 8 换成真的） */
export function StyleScreen({ back }: { styleId: string; back: Tab }) {
  const { store } = useServices();
  return (
    <section class="mz-screen" data-screen="style">
      <TopBar title="款式详情" onBack={() => store.go({ name: back })} />
      <p class="mz-soon">款式详情还在做</p>
    </section>
  );
}
