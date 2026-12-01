import { useState } from 'preact/hooks';
import { ANIMALS } from '../../content';

/** 顶栏标题旁的「猫 ▾」：现在只有猫，狗和小宠显示「即将推出」 */
export function AnimalSwitch() {
  const [open, setOpen] = useState(false);
  const current = ANIMALS.find(a => a.status === 'live') ?? ANIMALS[0]!;
  return (
    <>
      <button class="mz-animal" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {current.name} ▾
      </button>
      {open && (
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
        </>
      )}
    </>
  );
}
