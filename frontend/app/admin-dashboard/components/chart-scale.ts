export function integerTicks(peak: number) {
  const step = Math.max(1, Math.ceil(peak / 4));
  const count = Math.max(1, Math.ceil(peak / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}
