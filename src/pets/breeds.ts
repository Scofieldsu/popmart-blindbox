import type { BreedId } from '../content/pets';

export type PatternKind = 'stripes' | 'points' | 'solid' | 'patches' | 'tabby' | 'tuxedo';
export type SpecialFx = 'stars' | 'feathers' | 'planets' | 'cards' | 'cakes' | 'leaves' | 'files';

export interface BreedLook {
  id: BreedId;
  base: string;
  belly: string;
  eye: string;
  innerEar: string;
  pattern: PatternKind;
  patternColor: string;
  patternColor2: string;
  /** 布偶：脸颊和尾巴加一圈蓬毛 */
  fluff: boolean;
  /** 10 级专属动作飘落的小东西 */
  special: SpecialFx;
}

export const BREEDS: Record<BreedId, BreedLook> = {
  orange: { id: 'orange', base: '#F4A25A', belly: '#FFF6EA', eye: '#E8A317', innerEar: '#F6B3BD', pattern: 'stripes', patternColor: '#D9783A', patternColor2: '#D9783A', fluff: false, special: 'stars' },
  ragdoll: { id: 'ragdoll', base: '#FFF6EE', belly: '#FFF6EE', eye: '#6BA3D6', innerEar: '#F6B3BD', pattern: 'points', patternColor: '#C4A484', patternColor2: '#C4A484', fluff: true, special: 'feathers' },
  british: { id: 'british', base: '#8E9AAB', belly: '#C5CED6', eye: '#E2B23A', innerEar: '#F3C2CB', pattern: 'solid', patternColor: '#8E9AAB', patternColor2: '#8E9AAB', fluff: false, special: 'planets' },
  siamese: { id: 'siamese', base: '#F3E6D0', belly: '#F3E6D0', eye: '#5B8DEF', innerEar: '#E7B8C0', pattern: 'points', patternColor: '#6B4A3A', patternColor2: '#6B4A3A', fluff: false, special: 'cards' },
  calico: { id: 'calico', base: '#FFFAF3', belly: '#FFFAF3', eye: '#5EA85A', innerEar: '#F6B3BD', pattern: 'patches', patternColor: '#F3A35C', patternColor2: '#3D3536', fluff: false, special: 'cakes' },
  lihua: { id: 'lihua', base: '#A89078', belly: '#FFF6EA', eye: '#5EA85A', innerEar: '#F0B8C2', pattern: 'tabby', patternColor: '#3A3330', patternColor2: '#3A3330', fluff: false, special: 'leaves' },
  tuxedo: { id: 'tuxedo', base: '#FFFAF3', belly: '#FFFAF3', eye: '#E2B23A', innerEar: '#F6B3BD', pattern: 'tuxedo', patternColor: '#2F2B2C', patternColor2: '#2F2B2C', fluff: false, special: 'files' },
};

export function breedLook(id: BreedId): BreedLook {
  return BREEDS[id];
}
