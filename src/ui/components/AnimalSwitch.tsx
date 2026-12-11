import { useEffect, useState } from 'preact/hooks';
import { createPortal } from 'preact';
import { ANIMALS, getSeries, seriesOfAnimal } from '../../content';
import { useServices, useSnapshot } from '../hooks';

/**
 * 顶栏标题旁的动物分类；选择分类时切到该分类的第一个系列。
 * 菜单和纱罩挂在 body 下：盖得住底部导航（顶栏自己的层级压不过导航），也不占着 h1
 */
export function AnimalSwitch({ inactive = false }: { inactive?: boolean }) {
  const { store } = useServices();
  const { seriesId } = useSnapshot();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (inactive) setOpen(false);
  }, [inactive]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const current = ANIMALS.find(a => a.id === getSeries(seriesId)?.animalId) ?? ANIMALS[0]!;
  return (
    <>
      <button class="mz-animal" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {current.name} ▾
      </button>
      {open &&
        createPortal(
          <>
            <div class="mz-menu-veil" onClick={() => setOpen(false)} />
            <div class="mz-menu" role="menu" aria-label="动物">
              {ANIMALS.map(a => (
                <button key={a.id} role="menuitem" disabled={a.status !== 'live'} onClick={() => {
                  const first = seriesOfAnimal(a.id)[0];
                  if (first) store.selectSeries(first.id);
                  setOpen(false);
                }}>
                  {a.name}
                  {a.id === current.id ? <span>✓</span> : a.status !== 'live' ? <small>即将推出</small> : null}
                </button>
              ))}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
