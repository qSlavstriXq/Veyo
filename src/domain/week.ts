export function shift(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12)
}
export function weekday(date: Date) {
  return (date.getDay() + 6) % 7
}
export function week(date: Date) {
  return Array.from({ length: 7 }, (_, i) => shift(date, i - weekday(date)))
}
export function same(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}
