export type Quality = 'auto' | 'high' | 'med' | 'low'
export type Weather = 'clear' | 'rain' | 'snow' | 'mist'

export interface WorldMeta {
  id: string
  title: string
  theme: string
  defaultHour: number
  weather: Weather[]
}

export interface WorldOptions {
  hour?: number
  weather?: Weather
  quality?: Quality
}

/** What every world's `mount` returns (docs/ARCHITECTURE.md). */
export interface WorldHandle {
  size: [number, number]
  setTime(hour: number): void
  setWeather(w: Weather): void
  setQuality(q: Quality): void
  /** Optional ambient audio. Worlds start silent; the shell calls this on a user gesture (autoplay policy). */
  setMuted?(muted: boolean): void
  pause(on: boolean): void
  isPaused(): boolean
  destroy(): void
}

export interface WorldModule {
  mount(canvas: HTMLCanvasElement, opts?: WorldOptions): Promise<WorldHandle>
}
