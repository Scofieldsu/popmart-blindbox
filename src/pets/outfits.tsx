import { getItem } from '../content/shop';
import { BODY_PATH, STROKE, type Pose } from './poses';

export type WearLayer = 'behind' | 'body' | 'neck' | 'head';

/** 披风挂在脖子上，但画在身体后面；其余身体衣服贴着身体轮廓裁剪 */
export function wearLayer(itemId: string): WearLayer {
  if (itemId === 'cape') return 'behind';
  const item = getItem(itemId);
  if (!item || item.kind !== 'wear' || !item.slot) throw new Error(`不是衣服：${itemId}`);
  if (item.slot === 'body') return 'body';
  if (item.slot === 'neck') return 'neck';
  return 'head';
}

/** 每个动作都能画出这件衣服：标记里带上挂点，动作一变位置就变 */
export function wearMark(itemId: string, pose: Pose): string {
  const layer = wearLayer(itemId);
  const anchor = layer === 'head' ? pose.head : layer === 'behind' || layer === 'neck' ? pose.neck : pose.body;
  return `${itemId}:${layer}@${anchor.x},${anchor.y},${anchor.rot}`;
}

const FILL: Record<string, string> = {
  bow: '#E2525C', beret: '#C94A5A', 'strawberry-hat': '#E2525C', 'duck-hat': '#F2C14E', 'wizard-hat': '#5B4B8A',
  'bell-collar': '#C98A3A', scarf: '#E2525C', bowtie: '#E04A4A', pearls: '#F7F1E8',
  sweater: '#D4534A', raincoat: '#6AA6D8', overalls: '#4E7A45', cape: '#D23A3A',
  crown: '#E2B23A', halo: '#F2D56B', 'astro-helmet': '#D5DDE6', 'top-hat': '#2A2728',
  'chef-hat': '#FFFEFB', 'bamboo-hat': '#C6A15B', tie: '#2A3A6A',
  'maine-crown': '#A88246', 'explorer-hat': '#74956B', 'moon-hat': '#D9D1A1',
  'shiba-scarf': '#5D8B69', 'corgi-cap': '#6790B4', 'sun-hat': '#E2BA57', 'snow-hat': '#A4C9DB',
  'cloud-hat': '#F5F3E9', 'biscuit-hat': '#C99562', 'disc-hat': '#5D9FCE',
  'bamboo-crown': '#7DAA62', 'ice-crown': '#95C8DA', 'carrot-hat': '#DE8C49', 'seed-hat': '#B89159',
  yarn: '#E25B6A', wand: '#C98A3A', box: '#E0B070', laser: '#E23B3B', tower: '#C98A3A',
  fish: '#E0A060', stick: '#F2A3B5', 'freeze-dried': '#D8C3A5', can: '#E07A3A',
};

function swatch(itemId: string): string {
  return FILL[itemId] ?? '#E7C49C';
}

/** 画在挂点局部坐标里的小图形。身体衣服另走裁剪 */
function glyph(itemId: string) {
  const fill = swatch(itemId);
  switch (itemId) {
    case 'bow':
      return <path d="M0 -4 L-18 -16 L-16 10 Z M0 -4 L18 -16 L16 10 Z M-4 -6 H4 V6 H-4 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'beret':
      return <g><ellipse cx="0" cy="0" rx="28" ry="10" fill={fill} stroke={STROKE} stroke-width="2" /><circle cx="2" cy="-8" r="4" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'strawberry-hat':
      return <g><path d="M-16 4 Q0 -22 16 4 Z" fill={fill} stroke={STROKE} stroke-width="2" /><path d="M-6 -8 Q0 -16 6 -8" fill="#7DAA62" /></g>;
    case 'duck-hat':
      return <g><ellipse cx="0" cy="0" rx="18" ry="12" fill={fill} stroke={STROKE} stroke-width="2" /><path d="M8 0 L20 4 L8 8 Z" fill="#E07A3A" /></g>;
    case 'wizard-hat':
    case 'top-hat':
      return <path d="M-22 8 H22 L14 -2 H-14 Z M-10 -2 L0 -28 L10 -2 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'bell-collar':
      return <g><path d="M-20 0 H20" stroke={fill} stroke-width="6" stroke-linecap="round" /><circle cx="0" cy="8" r="5" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'scarf':
    case 'shiba-scarf':
      return <g><path d="M-26 -4 Q0 14 26 -4 L24 6 Q0 22 -24 6 Z" fill={fill} stroke={STROKE} stroke-width="2" /><path d="M10 6 L16 28 L6 26 Z" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'bowtie':
    case 'tie':
      return <path d="M0 0 L-16 -8 L-14 10 Z M0 0 L16 -8 L14 10 Z M-4 -4 H4 V6 H-4 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'pearls':
      return <g fill={fill} stroke={STROKE} stroke-width="1.4">{[-18, -9, 0, 9, 18].map(x => <circle cx={x} cy={x === 0 ? 4 : 0} r="4" />)}</g>;
    case 'crown':
    case 'maine-crown':
    case 'bamboo-crown':
    case 'ice-crown':
      return <path d="M-16 8 L-16 -2 L-8 6 L0 -10 L8 6 L16 -2 L16 8 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'explorer-hat':
    case 'corgi-cap':
    case 'sun-hat':
    case 'snow-hat':
    case 'cloud-hat':
    case 'biscuit-hat':
    case 'seed-hat':
      return <g><ellipse cx="0" cy="5" rx="25" ry="7" fill={fill} stroke={STROKE} stroke-width="2" /><path d="M-16 4 Q-13 -18 0 -18 Q13 -18 16 4 Z" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'moon-hat':
      return <path d="M7 -22 A14 14 0 1 0 17 -2 A12 12 0 1 1 7 -22 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'disc-hat':
      return <ellipse cx="0" cy="-4" rx="23" ry="8" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'carrot-hat':
      return <g><path d="M-7 -18 L7 -18 L0 7 Z" fill={fill} stroke={STROKE} stroke-width="2" /><path d="M0 -19 L-8 -25 M0 -19 L8 -25" stroke="#6F9B5C" stroke-width="3" /></g>;
    case 'halo':
      return <ellipse cx="0" cy="-6" rx="22" ry="7" fill="none" stroke={fill} stroke-width="4" />;
    case 'astro-helmet':
      return <ellipse cx="0" cy="6" rx="34" ry="30" fill={fill} opacity="0.45" stroke={STROKE} stroke-width="2" />;
    case 'chef-hat':
      return <g><rect x="-16" y="2" width="32" height="10" rx="2" fill={fill} stroke={STROKE} stroke-width="2" /><ellipse cx="0" cy="-4" rx="16" ry="12" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'bamboo-hat':
      return <path d="M-28 6 Q0 -16 28 6 Q0 12 -28 6 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'cape':
      return <path d="M-26 0 Q0 16 26 0 L18 64 L-18 64 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'yarn':
      return <circle r="14" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'wand':
      return <g><line x1="-16" y1="12" x2="12" y2="-14" stroke={fill} stroke-width="4" stroke-linecap="round" /><circle cx="14" cy="-16" r="5" fill="#F2C14E" stroke={STROKE} stroke-width="1.5" /></g>;
    case 'box':
      return <path d="M-14 0 L0 -10 L14 0 L14 16 L0 26 L-14 16 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'laser':
      return <g><rect x="-8" y="-4" width="16" height="10" rx="2" fill="#444" /><circle cx="12" cy="0" r="3" fill="#E23B3B" /></g>;
    case 'tower':
      return <path d="M-16 16 L-16 -2 L0 -14 L16 -2 L16 16 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'fish':
      return <path d="M-14 0 Q0 -8 10 0 Q0 8 -14 0 Z M10 -4 L16 0 L10 4 Z" fill={fill} stroke={STROKE} stroke-width="1.6" />;
    case 'stick':
      return <rect x="-12" y="-4" width="24" height="8" rx="4" fill={fill} stroke={STROKE} stroke-width="1.6" />;
    case 'freeze-dried':
      return <rect x="-8" y="-8" width="16" height="16" rx="3" fill={fill} stroke={STROKE} stroke-width="1.6" />;
    default:
      return <rect x="-8" y="-10" width="16" height="18" rx="2" fill={fill} stroke={STROKE} stroke-width="1.6" />;
  }
}

const BODY_COLOR: Record<string, string> = { sweater: '#D4534A', raincoat: '#6AA6D8', overalls: '#4E7A45' };

export function OutfitLayer({ itemId, pose, where, clipId }: { itemId: string | null | undefined; pose: Pose; where: WearLayer; clipId: string }) {
  if (!itemId || wearLayer(itemId) !== where) return null;
  if (where === 'body') {
    const fill = BODY_COLOR[itemId] ?? '#D4534A';
    return (
      <g clip-path={`url(#${clipId})`} data-wear={itemId}>
        <path d={BODY_PATH} fill={fill} opacity="0.92" />
        {itemId === 'sweater' && <path d="M-20 8 H20 M-20 16 H20" stroke="#F7E7C8" stroke-width="3" />}
        {itemId === 'overalls' && <path d="M-8 -20 V8 M8 -20 V8" stroke="#F2D48A" stroke-width="3" />}
      </g>
    );
  }
  const anchor = where === 'head' ? pose.head : pose.neck;
  const lift = where === 'head' ? 'translate(0 -52)' : '';
  return (
    <g data-wear={itemId} transform={`translate(${anchor.x} ${anchor.y}) rotate(${anchor.rot}) ${lift}`}>
      {glyph(itemId)}
    </g>
  );
}

/** 商店和换装格子上的小图标，画在展示台上 */
export function ItemIcon({ itemId }: { itemId: string }) {
  return (
    <svg class="mzp-icon" viewBox="0 0 64 64" data-item={itemId} aria-hidden="true">
      <ellipse cx="32" cy="54" rx="18" ry="5" fill="#E7C49C" />
      <g transform="translate(32 30) scale(0.9)">{glyph(itemId)}</g>
    </svg>
  );
}

export function iconMark(itemId: string): string {
  return `${itemId}:${swatch(itemId)}`;
}
