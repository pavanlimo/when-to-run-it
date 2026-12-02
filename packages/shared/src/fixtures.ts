import type { PricePoint, WeatherPoint } from './index.ts'

export function mockPricePoint(intervalIndex: number): PricePoint {
  const peak = intervalIndex >= 34 && intervalIndex < 42
  const offPeak = intervalIndex < 12 || intervalIndex >= 44
  return { intervalIndex, priceCentsPerKwh: peak ? 45 : offPeak ? 18 : 27 }
}

export function mockWeatherPoint(intervalIndex: number): WeatherPoint {
  return {
    intervalIndex,
    tempC: 15 + Math.max(0, 8 - Math.abs(intervalIndex - 27)),
    irradianceWm2: Math.max(0, 700 - 60 * Math.abs(intervalIndex - 26)),
  }
}
