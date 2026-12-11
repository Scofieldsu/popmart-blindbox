import type { BreedId } from '../content/pets';

export type PatternKind = 'stripes' | 'points' | 'solid' | 'patches' | 'tabby' | 'tuxedo';
export type SpecialFx = 'stars' | 'feathers' | 'planets' | 'cards' | 'cakes' | 'leaves' | 'files';

export interface BreedLook {
  id: BreedId;
  species?: 'dog' | 'red-panda' | 'penguin' | 'rabbit' | 'hamster';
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
  maine: { id: 'maine', base: '#9B7455', belly: '#E8D8C2', eye: '#D3A34C', innerEar: '#D5A8A2', pattern: 'tabby', patternColor: '#69472F', patternColor2: '#69472F', fluff: true, special: 'leaves' },
  abyssinian: { id: 'abyssinian', base: '#B97947', belly: '#E6C49B', eye: '#D9AF55', innerEar: '#E0ABA0', pattern: 'solid', patternColor: '#8C5432', patternColor2: '#8C5432', fluff: false, special: 'stars' },
  devon: { id: 'devon', base: '#A98569', belly: '#D9C3A9', eye: '#6B9FC0', innerEar: '#D9AFAE', pattern: 'solid', patternColor: '#85654F', patternColor2: '#85654F', fluff: false, special: 'planets' },
  shiba: { id: 'shiba', species: 'dog', base: '#D58A4F', belly: '#FFF1D9', eye: '#583B29', innerEar: '#D4A29B', pattern: 'solid', patternColor: '#B8713B', patternColor2: '#B8713B', fluff: false, special: 'stars' },
  corgi: { id: 'corgi', species: 'dog', base: '#C9824D', belly: '#FFF1DB', eye: '#5E4130', innerEar: '#DCAEA0', pattern: 'patches', patternColor: '#E8A25F', patternColor2: '#E8A25F', fluff: false, special: 'leaves' },
  golden: { id: 'golden', species: 'dog', base: '#D9AA66', belly: '#F6E0B7', eye: '#594535', innerEar: '#D2A683', pattern: 'solid', patternColor: '#B68A4E', patternColor2: '#B68A4E', fluff: true, special: 'stars' },
  husky: { id: 'husky', species: 'dog', base: '#87939F', belly: '#F7F7F2', eye: '#76B3D6', innerEar: '#D4B8B8', pattern: 'patches', patternColor: '#505E6D', patternColor2: '#505E6D', fluff: false, special: 'feathers' },
  samoyed: { id: 'samoyed', species: 'dog', base: '#FFF9E9', belly: '#FFFFFF', eye: '#3D3933', innerEar: '#E8C3BB', pattern: 'solid', patternColor: '#E6DDC7', patternColor2: '#E6DDC7', fluff: true, special: 'feathers' },
  bichon: { id: 'bichon', species: 'dog', base: '#FFFAEB', belly: '#FFFFFF', eye: '#3C3630', innerEar: '#E8D2C4', pattern: 'solid', patternColor: '#E4D8C4', patternColor2: '#E4D8C4', fluff: true, special: 'cakes' },
  border: { id: 'border', species: 'dog', base: '#33363A', belly: '#FFFFFF', eye: '#7F6A4E', innerEar: '#C9A9A5', pattern: 'tuxedo', patternColor: '#25272B', patternColor2: '#25272B', fluff: true, special: 'files' },
  'red-panda': { id: 'red-panda', species: 'red-panda', base: '#B8693F', belly: '#3D302D', eye: '#45352D', innerEar: '#F4D9C5', pattern: 'patches', patternColor: '#F7E9D5', patternColor2: '#F7E9D5', fluff: true, special: 'leaves' },
  penguin: { id: 'penguin', species: 'penguin', base: '#344B5D', belly: '#F7F7F2', eye: '#252A2E', innerEar: '#344B5D', pattern: 'tuxedo', patternColor: '#293D4F', patternColor2: '#293D4F', fluff: false, special: 'feathers' },
  rabbit: { id: 'rabbit', species: 'rabbit', base: '#D3C5AC', belly: '#FAF4E9', eye: '#574439', innerEar: '#D4A9A6', pattern: 'solid', patternColor: '#B8A78C', patternColor2: '#B8A78C', fluff: false, special: 'leaves' },
  hamster: { id: 'hamster', species: 'hamster', base: '#D3A670', belly: '#FFF2DE', eye: '#3F352E', innerEar: '#D7AAA1', pattern: 'patches', patternColor: '#AE7B4C', patternColor2: '#AE7B4C', fluff: false, special: 'cakes' },
};

export function breedLook(id: BreedId): BreedLook {
  return BREEDS[id];
}
