import { BRITISH } from './cat/british';
import { ORANGE } from './cat/orange';
import { RAGDOLL } from './cat/ragdoll';
import { SIAMESE } from './cat/siamese';
import type { Animal, Series, Style } from './types';

export * from './types';

export const ANIMALS: readonly Animal[] = [
  { id: 'cat', name: '猫', status: 'live' },
  { id: 'dog', name: '狗', status: 'coming' },
  { id: 'smallpet', name: '小宠', status: 'coming' },
];

export const SERIES: readonly Series[] = [ORANGE, RAGDOLL, BRITISH, SIAMESE];

const seriesById = new Map(SERIES.map(s => [s.id, s]));
const styleById = new Map<string, { series: Series; style: Style }>();
for (const series of SERIES) for (const style of series.styles) styleById.set(style.id, { series, style });

export function getSeries(id: string): Series | undefined {
  return seriesById.get(id);
}

export function getStyle(id: string): { series: Series; style: Style } | undefined {
  return styleById.get(id);
}

export function seriesOfAnimal(animalId: string): Series[] {
  return SERIES.filter(s => s.animalId === animalId);
}
