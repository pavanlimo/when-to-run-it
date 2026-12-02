import { expect, test } from 'vitest'
import { aucklandIntervals, boundaryIndex, isLocalDate, tomorrow } from './calendar.ts'

test('builds elapsed Auckland blocks across midnight and the two DST transitions', () => {
  expect(aucklandIntervals('2026-01-15')).toHaveLength(48)
  const spring = aucklandIntervals('2026-09-27')
  expect(spring).toHaveLength(46)
  expect(spring[3]).toMatchObject({ start: '2026-09-27T01:30:00+12:00', end: '2026-09-27T03:00:00+13:00' })
  expect(boundaryIndex(spring, '02:30', 'latest')).toBe(4)
  const fall = aucklandIntervals('2026-04-05')
  expect(fall).toHaveLength(50)
  expect(boundaryIndex(fall, '02:30', 'earliest')).toBe(5)
  expect(boundaryIndex(fall, '02:30', 'latest')).toBe(7)
  expect(boundaryIndex(fall, '24:00', 'latest')).toBe(50)
  expect(fall.at(-1)?.end).toBe('2026-04-06T00:00:00+12:00')
})

test('validates local dates and selects tomorrow by Auckland midnight', () => {
  expect(isLocalDate('2026-02-30')).toBe(false)
  expect(isLocalDate('2028-02-29')).toBe(true)
  expect(tomorrow(Date.parse('2026-01-15T10:59:59Z'))).toBe('2026-01-16')
  expect(tomorrow(Date.parse('2026-01-15T11:00:00Z'))).toBe('2026-01-17')
})
