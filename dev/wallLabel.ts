const LOCK_PRICE = [2000, 5000, 10000, 20000, 40000, 80000];

/** 实验室锁格上的价格。索引对不上时留空，不要写成「解锁 0」 */
export function labLockText(index: number): string {
  const cost = LOCK_PRICE[index - 6];
  if (cost === undefined) return '';
  return `解锁\n${cost.toLocaleString('en-US')}`;
}
