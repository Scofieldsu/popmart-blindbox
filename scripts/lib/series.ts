import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLE_RE = /\[\s*(\d+|'sp')\s*,\s*'((?:\\'|[^'])*)'\s*,\s*'((?:\\'|[^'])*)'\s*,\s*'(n|r|sp)'\s*,\s*'((?:\\'|[^'])*)'\s*\]/g;

export interface SeriesStyle {
  slot: string;
  name: string;
  quote: string;
  rarity: string;
  signName: string;
}

export interface SeriesRow {
  id: string;
  name: string;
  dir: string;
  art: string;
  styles: SeriesStyle[];
  slots: string[];
}

function unescapeQuotes(s: string): string {
  return s.replace(/\\'/g, "'");
}

function group(m: { [i: number]: string | undefined }, i: number): string {
  const v = m[i];
  if (v === undefined) throw new Error('款式行解析失败');
  return v;
}

/** 从一份系列源码抽出 id、目录和每个槽位的名字、台词、签名、稀有度 */
export function parseSeriesSource(text: string, file: string): SeriesRow | null {
  const id = text.match(/\bid:\s*'([^']+)'/);
  const dir = text.match(/\bdir:\s*'([^']+)'/);
  const art = text.match(/\bart:\s*'([^']+)'/);
  const name = text.match(/\bname:\s*'([^']+)'/);
  if (!id || !dir) return null;
  const styles: SeriesStyle[] = [];
  STYLE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = STYLE_RE.exec(text))) {
    const rawNo = group(m, 1);
    const no = rawNo === "'sp'" ? 'sp' : rawNo.padStart(2, '0');
    styles.push({
      slot: no,
      name: unescapeQuotes(group(m, 2)),
      quote: unescapeQuotes(group(m, 3)),
      rarity: group(m, 4),
      signName: unescapeQuotes(group(m, 5)),
    });
  }
  if (styles.length === 0) throw new Error(`${file} 有 dir 但没有款式`);
  return {
    id: group(id, 1),
    name: name ? group(name, 1) : group(id, 1),
    dir: group(dir, 1),
    art: art ? group(art, 1) : 'photo',
    styles,
    slots: [...styles.map(s => s.slot), 'fur'],
  };
}

/** 读 src/content 下所有系列。宠物和商店文件没有 dir，会跳过 */
export function readSeries(root: string): Map<string, SeriesRow> {
  const dir = join(root, 'src', 'content');
  const files: string[] = [];
  const walk = (d: string): void => {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name.endsWith('.ts')) files.push(p);
    }
  };
  walk(dir);
  const table = new Map<string, SeriesRow>();
  for (const file of files.sort()) {
    const series = parseSeriesSource(readFileSync(file, 'utf8'), file);
    if (!series) continue;
    if (table.has(series.id)) throw new Error(`系列 id 重复：${series.id}`);
    table.set(series.id, series);
  }
  const v2 = JSON.parse(readFileSync(join(dir, 'v2-series.json'), 'utf8')) as {
    id: string; name: string; dir: string; art: string; names: string[]
  }[];
  const quotes = ['今天遇见你啦', '跟我一起玩吧', '这个位置真舒服', '风里有新发现', '再靠近一点点', '好奇心停不下来', '休息一下就出发', '明天也要见面', '这片天地归我啦'];
  for (const row of v2) {
    if (table.has(row.id)) throw new Error(`系列 id 重复：${row.id}`);
    const styles = row.names.map((name, i) => ({
      slot: i === 8 ? 'sp' : String(i + 1).padStart(2, '0'), name, quote: quotes[i]!,
      rarity: i === 8 ? 'sp' : [2, 5, 7].includes(i) ? 'r' : 'n',
      signName: [...name].slice(0, 3).join(''),
    }));
    table.set(row.id, { id: row.id, name: row.name, dir: row.dir, art: row.art, styles, slots: [...styles.map(s => s.slot), 'fur'] });
  }
  return table;
}

/** assets/content/cat/orange → content-src/cat/orange */
export function sourceDir(series: SeriesRow): string {
  const prefix = 'assets/content/';
  if (!series.dir.startsWith(prefix)) throw new Error(`目录不是内容图：${series.dir}`);
  return `content-src/${series.dir.slice(prefix.length)}`;
}

export function publicFile(series: SeriesRow, slot: string): string {
  return `public/${series.dir}/${slot}.webp`;
}

export function contentPath(series: SeriesRow, slot: string): string {
  return `${series.dir}/${slot}.webp`;
}
