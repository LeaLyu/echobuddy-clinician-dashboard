export function formatISOShort(isoDate: string) {
  const [y, m, d] = isoDate.split('-').map((x) => Number(x))
  const dt = new Date(y, m - 1, d)
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: '2-digit' }).format(dt)
}

export function formatISOFull(isoDate: string) {
  const [y, m, d] = isoDate.split('-').map((x) => Number(x))
  const dt = new Date(y, m - 1, d)
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: '2-digit' }).format(dt)
}

export function formatPercent(ratio: number, digits = 0) {
  const pct = ratio * 100
  return `${pct.toFixed(digits)}%`
}

