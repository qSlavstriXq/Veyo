export function quiet(now: Date, start?: string, end?: string) {
  if (!start || !end || start === end) return false
  const time =
    String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
  return start < end ? time >= start && time < end : time >= start || time < end
}
export function reminderDue(now: Date, time?: string, minutes?: number, wake?: string) {
  if (minutes !== undefined) return !!wake && now.getTime() >= Date.parse(wake) + minutes * 60000
  if (!time) return false
  const [h, m] = time.split(':').map(Number)
  return now.getTime() >= new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m).getTime()
}
