import type { PricePoint, WeatherPoint } from '@when-to-run-it/shared'
import { mockPricePoint, mockWeatherPoint } from '@when-to-run-it/shared/fixtures'

interface ProviderInterval {
  index: number
  start: string
}

export interface PriceProvider {
  readonly source?: string
  getPrices(intervals: readonly ProviderInterval[]): Promise<PricePoint[]>
}

export interface WeatherProvider {
  readonly source?: string
  getWeather(intervals: readonly ProviderInterval[]): Promise<WeatherPoint[]>
}

export class MockPriceProvider implements PriceProvider {
  readonly source = 'mock'
  async getPrices(intervals: readonly ProviderInterval[]): Promise<PricePoint[]> {
    return intervals.map(({ index }) => mockPricePoint(index))
  }
}

export class EmiPriceProvider implements PriceProvider {
  async getPrices(): Promise<PricePoint[]> {
    throw new Error('EMI prices are not configured')
  }
}

interface HourlyForecast {
  time: number[]
  temperature_2m: (number | null)[]
  shortwave_radiation: (number | null)[]
}

function forecastHour(timestamp: string) {
  return Math.floor(Date.parse(timestamp) / 3_600_000) * 3600
}

function utcDate(epochSeconds: number) {
  return new Date(epochSeconds * 1000).toISOString().slice(0, 10)
}

export class MockWeatherProvider implements WeatherProvider {
  readonly source = 'mock'
  async getWeather(intervals: readonly ProviderInterval[]): Promise<WeatherPoint[]> {
    return intervals.map(({ index }) => mockWeatherPoint(index))
  }
}

export class OpenMeteoWeatherProvider implements WeatherProvider {
  readonly source = 'open-meteo'
  private readonly location: { latitude: number; longitude: number }
  private readonly fetchForecast: typeof fetch

  constructor(location: { latitude: number; longitude: number }, fetchForecast: typeof fetch = fetch) {
    this.location = location
    this.fetchForecast = fetchForecast
  }

  async getWeather(intervals: readonly ProviderInterval[]): Promise<WeatherPoint[]> {
    const first = intervals[0]
    const last = intervals.at(-1)
    if (!first || !last) return []

    const url = new URL('https://api.open-meteo.com/v1/forecast')
    url.search = new URLSearchParams({
      latitude: String(this.location.latitude),
      longitude: String(this.location.longitude),
      hourly: 'temperature_2m,shortwave_radiation',
      timezone: 'UTC',
      timeformat: 'unixtime',
      start_date: utcDate(forecastHour(first.start)),
      end_date: utcDate(forecastHour(last.start) + 3600),
    }).toString()

    const response = await this.fetchForecast(url, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error(`Open-Meteo returned HTTP ${response.status}`)
    const { hourly }: { hourly?: HourlyForecast } = await response.json()
    if (!Array.isArray(hourly?.time) || !Array.isArray(hourly.temperature_2m) ||
        !Array.isArray(hourly.shortwave_radiation)) {
      throw new Error('Open-Meteo returned an invalid hourly forecast')
    }

    const indexByHour = new Map(hourly.time.map((hour, index) => [hour, index]))
    const weatherPoints: WeatherPoint[] = []
    for (const interval of intervals) {
      const hour = forecastHour(interval.start)
      const temperatureIndex = indexByHour.get(hour)
      // Open-Meteo labels the preceding hour’s mean radiation at the hour end.
      const radiationIndex = indexByHour.get(hour + 3600)
      if (temperatureIndex === undefined || radiationIndex === undefined) continue
      const tempC = hourly.temperature_2m[temperatureIndex]
      const irradianceWm2 = hourly.shortwave_radiation[radiationIndex]
      if (typeof tempC === 'number' && typeof irradianceWm2 === 'number') {
        weatherPoints.push({ intervalIndex: interval.index, tempC, irradianceWm2 })
      }
    }
    return weatherPoints
  }
}
