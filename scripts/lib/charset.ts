/**
 * 卡面楷体 / 毛笔要覆盖的字符。
 * 内容数据里的款式名、台词、签名，加上可打印 ASCII、省略号，
 * 以及画家里直接写死、用 kai / brush 画出来的字符串。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSeries } from './series.ts';

/** fitText 放不下时会在楷体名字或台词末尾加这个 */
export const ELLIPSIS = '…';

const LITERAL_RE = /draw(?:Gold)?Text\(\s*[^,]+,\s*'((?:\\'|[^'])*)'[\s\S]{0,500}?role:\s*'(kai|brush)'/g;
const PROBE_RE = /\b(?:kai|brush):\s*'((?:\\'|[^'])*)'/g;

export function printableAscii(): string {
  return Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
}

export function literalFontStrings(text: string): string[] {
  const out: string[] = [];
  for (const re of [LITERAL_RE, PROBE_RE]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const s = m[1];
      if (s) out.push(s.replace(/\\'/g, "'"));
    }
  }
  return out;
}

function sourceFiles(root: string): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name.endsWith('.ts') || ent.name.endsWith('.tsx')) files.push(p);
    }
  };
  walk(join(root, 'src'));
  return files;
}

/** 排序后的字符，不含换行。写成文件时另起一行。 */
export function requiredCharacters(root: string): string {
  const chunks: string[] = [printableAscii(), ELLIPSIS];
  for (const series of readSeries(root).values()) {
    for (const style of series.styles) chunks.push(style.name, style.quote, style.signName);
  }
  for (const file of sourceFiles(root)) chunks.push(...literalFontStrings(readFileSync(file, 'utf8')));
  const set = new Set(chunks.join(''));
  return [...set].sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0)).join('');
}
