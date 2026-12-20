/** "24 h 10 m", "40 m", "0 h". */
export function hoursText(seconds: number): string {
  const m = Math.round(seconds / 60)
  if (m === 0) return '0 h'
  return m < 60 ? `${m} m` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`
}
