import { useServices, useSnapshot } from '../hooks';

/** 一次显示排在最前面的对话框（store.ask）；不点按钮关不掉 */
export function DialogHost() {
  const { store } = useServices();
  const dialog = useSnapshot().dialogs[0];
  if (!dialog) return null;
  return (
    <div class="mz-veil" data-testid="dialog">
      <div class="mz-dialog" role="alertdialog" aria-modal="true" aria-labelledby={`mz-dlg-${dialog.id}`}>
        <h2 id={`mz-dlg-${dialog.id}`}>{dialog.title}</h2>
        <p>{dialog.body}</p>
        <div class="mz-btns">
          {dialog.actions.map(a => (
            <button key={a.value} class={`mz-btn${a.primary ? ' pri' : ''}`} onClick={() => store.answer(dialog.id, a.value)}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
