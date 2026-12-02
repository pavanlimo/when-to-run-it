export interface Interval {
  index: number
  start: string
  end: string
}

const dayMillis = 86_400_000
const halfHour = 1_800_000
const formatter = new Intl.DateTimeFormat('en-NZ', {
  timeZone: 'Pacific/Auckland',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23', timeZoneName: 'longOffset',
})

export function aucklandTimestamp(instant: number): string {
  const parts = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, value]))
  const date = `${parts.year?.padStart(4, '0')}-${parts.month}-${parts.day}`
  return `${date}T${parts.hour}:${parts.minute}:${parts.second}${parts.timeZoneName?.slice(3)}`
}

export function isLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const instant = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(instant) && new Date(instant).toISOString().slice(0, 10) === value
}

function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + dayMillis).toISOString().split('T')[0]!
}

export function tomorrow(instant: number): string {
  return nextDate(aucklandTimestamp(instant).slice(0, 10))
}

function midnight(date: string): number {
  const offset = aucklandTimestamp(Date.parse(`${date}T00:00:00Z`) - 12 * 3_600_000).slice(19)
  return Date.parse(`${date}T00:00:00${offset}`)
}

export function aucklandIntervals(date: string): Interval[] {
  if (!isLocalDate(date)) throw new RangeError('Invalid Auckland date')
  const start = midnight(date)
  const end = midnight(nextDate(date))
  return Array.from({ length: (end - start) / halfHour }, (_, index) => ({
    index,
    start: aucklandTimestamp(start + index * halfHour),
    end: aucklandTimestamp(start + (index + 1) * halfHour),
  }))
}

export function boundaryIndex(intervals: readonly Interval[], time: string, kind: 'earliest' | 'latest'): number {
  if (time === '24:00') return intervals.length
  const wallTime = ({ start }: Interval) => start.slice(11, 16)
  const exact = kind === 'earliest'
    ? intervals.findIndex((interval) => wallTime(interval) === time)
    : intervals.findLastIndex((interval) => wallTime(interval) === time)
  if (exact >= 0) return exact
  const afterGap = intervals.findIndex((interval) => wallTime(interval) > time)
  return afterGap >= 0 ? afterGap : intervals.length
}

export function normalizeAucklandTimestamp(value: string): string | undefined {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(\+1[23]:00)$/.exec(value)
  if (!match || !isLocalDate(value.slice(0, 10))) return undefined
  const [, clock, fraction, offset] = match
  const whole = `${clock}${offset}`
  const instant = Date.parse(whole)
  if (!Number.isFinite(instant) || aucklandTimestamp(instant) !== whole) return undefined
  const digits = fraction?.replace(/0+$/, '')
  return digits ? `${clock}.${digits}${offset}` : whole
}

export function compareAucklandInstants(a: string, b: string): number {
  const whole = (value: string) => Date.parse(value.slice(0, 19) + value.slice(-6))
  const difference = whole(a) - whole(b)
  if (difference) return difference
  const fraction = (value: string) => value.slice(19, -6)
  const left = fraction(a)
  const right = fraction(b)
  return left === right ? 0 : left < right ? -1 : 1
}
