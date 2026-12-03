import { BRITISH } from './cat/british';
import { OFFICE } from './cat/office';
import { ORANGE } from './cat/orange';
import { RAGDOLL } from './cat/ragdoll';
import { SIAMESE } from './cat/siamese';
import { SWEETS } from './cat/sweets';
import { WUXIA } from './cat/wuxia';
import type { Animal, Series, Style } from './types';

export * from './types';
export * from './pets';
export * from './shop';

export const ANIMALS: readonly Animal[] = [
  { id: 'cat', name: '猫', status: 'live' },
  { id: 'dog', name: '狗', status: 'coming' },
  { id: 'smallpet', name: '小宠', status: 'coming' },
];

/** 写实系列在前，Q 版系列排在后面（宠物设计文档 §3.1） */
export const SERIES: readonly Series[] = [ORANGE, RAGDOLL, BRITISH, SIAMESE, SWEETS, WUXIA, OFFICE];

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
