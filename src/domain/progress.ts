export function progress(total: number) {
  let level = 1,
    remaining = total,
    target = 100
  while (remaining >= target) {
    remaining -= target
    level++
    target += 25
  }
  return { level, remaining, target, total }
}
