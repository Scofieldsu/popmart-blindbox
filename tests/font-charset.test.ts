import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { requiredCharacters } from '../scripts/lib/charset.ts';

describe('字体子集字符', () => {
  it('字符表和卡面会画的字一致，内容里新加的字必须重新子集化', () => {
    const required = requiredCharacters(process.cwd());
    const charset = readFileSync('public/assets/fonts/charset.txt', 'utf8').replace(/\n$/, '');
    expect(charset).toBe(required);
  });

  it('子集是 woff2，旁边带着 SIL OFL 许可', () => {
    for (const file of [
      'public/assets/fonts/lxgw-wenkai-regular.woff2',
      'public/assets/fonts/lxgw-wenkai-medium.woff2',
      'public/assets/fonts/ma-shan-zheng.woff2',
    ]) {
      expect(readFileSync(file).subarray(0, 4).toString('ascii'), file).toBe('wOF2');
    }
    for (const file of ['public/assets/fonts/OFL-LXGWWenKai.txt', 'public/assets/fonts/OFL-MaShanZheng.txt']) {
      expect(readFileSync(file, 'utf8'), file).toContain('SIL Open Font License');
    }
  });
});
