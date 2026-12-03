import type { ArtStyle, Rarity, Series, Style } from './types';

/** [编号或 'sp', 名字, 台词, 稀有度, 签名名字] */
export type StyleSpec = [no: number | 'sp', name: string, quote: string, rarity: Rarity, signName: string];

export interface SeriesBase {
  id: string;
  animalId: string;
  name: string;
  color: string;
  colorDark: string;
  tape: [string, string];
  art: ArtStyle;
  /** 图片目录，如 assets/content/cat/orange */
  dir: string;
}

export function defineSeries(base: SeriesBase, specs: StyleSpec[]): Series {
  const { dir, ...rest } = base;
  const styles: Style[] = specs.map(([no, name, quote, rarity, signName]) => {
    const key = no === 'sp' ? 'sp' : String(no).padStart(2, '0');
    return { id: `${base.id}-${key}`, no: no === 'sp' ? 9 : no, name, quote, rarity, signName, image: `${dir}/${key}.webp` };
  });
  return { ...rest, furImage: `${dir}/fur.webp`, styles };
}
