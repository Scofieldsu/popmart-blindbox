/** DPR ≥ 2 时关掉 MSAA。像素比已经到上限，再开抗锯齿多占一块缓冲。截图测试是 DPR 1，仍然开着。 */
export function antialiasForDpr(dpr: number): boolean {
  return !(dpr >= 2);
}
