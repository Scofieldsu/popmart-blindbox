import { useState } from 'preact/hooks';
import type { BreedId } from '../content/pets';
import type { Slot } from '../content/shop';
import { breedLook } from './breeds';
import { OutfitLayer } from './outfits';
import { BODY_PATH, STROKE, VIEW_H, VIEW_W, getPose, type Anchor, type PoseId } from './poses';

let nextId = 0;

function place(a: Anchor, extra = ''): string {
  return `translate(${a.x} ${a.y}) rotate(${a.rot}) ${extra}`;
}

export function AnimalPetView({ breed, pose, outfit, facing, title }: {
  breed: BreedId; pose: PoseId; outfit?: Partial<Record<Slot, string | null>>;
  facing: 1 | -1; title?: string;
}) {
  const look = breedLook(breed);
  const kind = look.species;
  const p = getPose(pose);
  const [id] = useState(() => `animal-pet-${++nextId}`);
  const isDog = kind === 'dog';
  const isBird = kind === 'penguin';
  const floppy = breed === 'golden' || breed === 'bichon';
  const ears = isBird ? null : kind === 'rabbit' ? (
    <g stroke={STROKE} stroke-width="3">
      <ellipse cx="-33" cy="-65" rx="15" ry="49" transform="rotate(-12 -33 -65)" fill={look.base} />
      <ellipse cx="33" cy="-65" rx="15" ry="49" transform="rotate(12 33 -65)" fill={look.base} />
      <ellipse cx="-33" cy="-65" rx="7" ry="35" transform="rotate(-12 -33 -65)" fill={look.innerEar} stroke="none" />
      <ellipse cx="33" cy="-65" rx="7" ry="35" transform="rotate(12 33 -65)" fill={look.innerEar} stroke="none" />
    </g>
  ) : kind === 'hamster' || kind === 'red-panda' || breed === 'bichon' ? (
    <g stroke={STROKE} stroke-width="3"><circle cx="-48" cy="-38" r="18" fill={look.base} /><circle cx="48" cy="-38" r="18" fill={look.base} />
      <circle cx="-48" cy="-38" r="9" fill={look.innerEar} stroke="none" /><circle cx="48" cy="-38" r="9" fill={look.innerEar} stroke="none" /></g>
  ) : floppy ? (
    <g stroke={STROKE} stroke-width="3"><ellipse cx="-58" cy="-10" rx="19" ry="34" transform="rotate(-25 -58 -10)" fill={look.base} />
      <ellipse cx="58" cy="-10" rx="19" ry="34" transform="rotate(25 58 -10)" fill={look.base} /></g>
  ) : (
    <g stroke={STROKE} stroke-width="3"><path d="M-58 -12 L-54 -68 Q-43 -77 -22 -44 Z" fill={look.base} />
      <path d="M58 -12 L54 -68 Q43 -77 22 -44 Z" fill={look.base} />
      <path d="M-49 -26 L-48 -58 L-31 -42 Z M49 -26 L48 -58 L31 -42 Z" fill={look.innerEar} stroke="none" /></g>
  );
  const tail = isBird ? null : kind === 'hamster' || kind === 'rabbit' ? (
    <circle cx="151" cy="184" r="16" fill={look.belly} stroke={STROKE} stroke-width="3" />
  ) : (
    <g transform={place(p.tail)} class="mzp-wag">
      <path d={kind === 'red-panda' ? 'M0 0 C54 18 66 -15 44 -55' : 'M0 0 C42 4 50 -32 32 -48'} fill="none" stroke={STROKE} stroke-width={kind === 'red-panda' ? 26 : 19} stroke-linecap="round" />
      <path d={kind === 'red-panda' ? 'M0 0 C54 18 66 -15 44 -55' : 'M0 0 C42 4 50 -32 32 -48'} fill="none" stroke={look.base} stroke-width={kind === 'red-panda' ? 21 : 14} stroke-linecap="round" />
      {kind === 'red-panda' && <path d="M32 3 L38 -13 M48 -8 L56 -23" stroke={look.belly} stroke-width="8" />}
    </g>
  );
  return (
    <svg class={`mzp-pet${pose === 'special' ? ' mzp-hop' : ''}`} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={title ?? breed} data-breed={breed} data-pose={pose}>
      <defs><clipPath id={`${id}-body`}><path d={BODY_PATH} /></clipPath></defs>
      <g transform={facing < 0 ? `translate(${VIEW_W} 0) scale(-1 1)` : undefined}>
        {tail}
        <OutfitLayer itemId={outfit?.body} pose={p} where="behind" clipId={`${id}-body`} />
        <g transform={place(p.body, `scale(${p.body.sx} ${p.body.sy})`)}>
          <path d={BODY_PATH} fill={look.base} stroke={STROKE} stroke-width="3" />
          <g clip-path={`url(#${id}-body)`}><ellipse cx="0" cy="9" rx={isBird ? 31 : 23} ry="28" fill={look.belly} /></g>
          {isBird && <g fill={look.base} stroke={STROKE} stroke-width="3"><ellipse cx="-40" cy="-2" rx="12" ry="26" transform="rotate(-28 -40 -2)" /><ellipse cx="40" cy="-2" rx="12" ry="26" transform="rotate(28 40 -2)" /></g>}
          <OutfitLayer itemId={outfit?.body} pose={p} where="body" clipId={`${id}-body`} />
        </g>
        {p.paws.map((paw, i) => <ellipse key={i} cx={paw.x} cy={paw.y} rx={isBird ? 14 : 15} ry="9" fill={isBird ? '#E9A35B' : look.belly} stroke={STROKE} stroke-width="3" />)}
        <g transform={place(p.head)}>
          {ears}
          <ellipse cx="0" cy="0" rx={breed === 'bichon' ? 65 : 61} ry={breed === 'bichon' ? 61 : 53} fill={look.base} stroke={STROKE} stroke-width="3" />
          {kind === 'red-panda' && <g fill={look.belly}><ellipse cx="-35" cy="-9" rx="22" ry="17" /><ellipse cx="35" cy="-9" rx="22" ry="17" /></g>}
          {breed === 'border' && <path d="M-11 -45 Q0 -52 11 -45 L8 15 L-8 15 Z" fill="#FFFFFF" />}
          {breed === 'husky' && <path d="M-30 -25 Q-17 -43 0 -22 Q17 -43 30 -25 L22 -4 Q0 -15 -22 -4 Z" fill={look.patternColor} />}
          <g class="mzp-blink"><ellipse cx="-24" cy="0" rx="8" ry={10 * p.eyes} fill={look.eye} /><ellipse cx="24" cy="0" rx="8" ry={10 * p.eyes} fill={look.eye} />
            <circle cx="-21" cy="-3" r="2.8" fill="#fff" /><circle cx="27" cy="-3" r="2.8" fill="#fff" /></g>
          {isBird ? <path d="M-11 15 L11 15 L0 28 Z" fill="#E8A15B" stroke={STROKE} stroke-width="2" /> : (
            <g><ellipse cx="0" cy="24" rx={isDog ? 23 : 18} ry="16" fill={look.belly} />
              <ellipse cx="0" cy="16" rx="7" ry="5" fill={kind === 'rabbit' || kind === 'hamster' ? '#B9827A' : '#3F3630'} />
              <path d="M0 20 V27 M-10 27 Q-5 33 0 27 Q5 33 10 27" fill="none" stroke={STROKE} stroke-width="2.3" stroke-linecap="round" /></g>
          )}
          {pose === 'sleep' && <text x="60" y="-16" fill={STROKE} font-size="16">Zzz</text>}
        </g>
        <OutfitLayer itemId={outfit?.neck} pose={p} where="neck" clipId={`${id}-body`} />
        <OutfitLayer itemId={outfit?.head} pose={p} where="head" clipId={`${id}-body`} />
      </g>
    </svg>
  );
}
