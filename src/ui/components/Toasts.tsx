import { useEffect } from 'preact/hooks';
import { useServices, useSnapshot } from '../hooks';
import type { Toast } from '../store';

/** 提示条显示多久 */
export const TOAST_MS = 2400;

function ToastItem({ toast }: { toast: Toast }) {
  const { store } = useServices();
  useEffect(() => {
    const id = setTimeout(() => store.dismissToast(toast.id), TOAST_MS);
    return () => clearTimeout(id);
  }, [toast.id]);
  return <div class={`mz-toast ${toast.tone}`}>{toast.text}</div>;
}

export function Toasts() {
  const toasts = useSnapshot().toasts.slice(-3);
  return (
    <div class="mz-toasts" role="status" aria-live="polite">
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
