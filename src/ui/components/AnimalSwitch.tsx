import { useEffect, useState } from 'preact/hooks';
import { createPortal } from 'preact';
import { ANIMALS } from '../../content';

/**
 * 顶栏标题旁的「猫 ▾」：现在只有猫，狗和小宠显示「即将推出」。
 * 菜单和纱罩挂在 body 下：盖得住底部导航（顶栏自己的层级压不过导航），也不占着 h1
 */
export function AnimalSwitch({ inactive = false }: { inactive?: boolean }) {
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
  const current = ANIMALS.find(a => a.status === 'live') ?? ANIMALS[0]!;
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
                <button key={a.id} role="menuitem" disabled={a.status !== 'live'} onClick={() => setOpen(false)}>
                  {a.name}
                  {a.status === 'live' ? <span>✓</span> : <small>即将推出</small>}
                </button>
              ))}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
