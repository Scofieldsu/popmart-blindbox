import type { Tab } from '../store';

/** 爪爪币上的爪印（screens-v1.html 的 PAW） */
export function Paw() {
  return (
    <svg viewBox="0 0 100 100" fill="#8A4A10" aria-hidden="true">
      <path d="M50 48 C36 48 26 60 27 70 C28 80 38 82 50 79 C62 82 72 80 73 70 C74 60 64 48 50 48Z" />
      <ellipse cx="22" cy="40" rx="9" ry="11.5" transform="rotate(-24 22 40)" />
      <ellipse cx="38" cy="25" rx="9.5" ry="12.5" />
      <ellipse cx="62" cy="25" rx="9.5" ry="12.5" />
      <ellipse cx="78" cy="40" rx="9" ry="11.5" transform="rotate(24 78 40)" />
    </svg>
  );
}

const line = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;

/** 底部导航的图标；家的图标是新画的，其余照 screens-v1.html */
export function TabIcon({ tab }: { tab: Tab }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {tab === 'open' && <path d="M4 9 L12 5 L20 9 L20 18 L12 22 L4 18 Z M4 9 L12 13 L20 9 M12 13 L12 22" {...line} />}
      {tab === 'dex' && <path d="M5 4 H17 A2 2 0 0 1 19 6 V20 H7 A2 2 0 0 1 5 18 Z M5 18 A2 2 0 0 1 7 16 H19" {...line} />}
      {tab === 'wall' && (
        <>
          <rect x="3.5" y="5" width="7" height="9" rx="1" {...line} />
          <rect x="13.5" y="5" width="7" height="9" rx="1" {...line} />
          <path d="M3 19 H21" {...line} />
        </>
      )}
      {tab === 'home' && <path d="M3.5 11 L12 4 L20.5 11 M6 9.5 V20 H18 V9.5 M10 20 V15 A2 2 0 0 1 14 15 V20" {...line} />}
      {tab === 'tasks' && (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" {...line} />
          <path d="M8.5 10 L10.5 12 L15 8 M8.5 16 H15.5" {...line} />
        </>
      )}
    </svg>
  );
}

export function Gear() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" {...line} />
      <path
        d="M12 2.8 L13.6 2.8 L14.1 5.3 L16 6.1 L18.1 4.7 L19.3 5.9 L17.9 8 L18.7 9.9 L21.2 10.4 L21.2 13.6 L18.7 14.1 L17.9 16 L19.3 18.1 L18.1 19.3 L16 17.9 L14.1 18.7 L13.6 21.2 L10.4 21.2 L9.9 18.7 L8 17.9 L5.9 19.3 L4.7 18.1 L6.1 16 L5.3 14.1 L2.8 13.6 L2.8 10.4 L5.3 9.9 L6.1 8 L4.7 5.9 L5.9 4.7 L8 6.1 L9.9 5.3 L10.4 2.8 Z"
        {...line}
      />
    </svg>
  );
}

export function Back() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 5 L8 12 L15 19" {...line} stroke-width={2.4} />
    </svg>
  );
}

export function Lock() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" {...line} />
      <path d="M8 11 V8 A4 4 0 0 1 16 8 V11" {...line} />
    </svg>
  );
}
