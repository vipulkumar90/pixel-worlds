import { useCallback, useEffect, useRef, useState } from 'react'
import { WorldHost } from './shell/WorldHost'
import { worlds } from './shell/registry'
import type { Quality, Weather, WorldHandle } from './shared/types'

const KEY = 'pw-settings'
interface Saved { world?: string; hour?: number; weather?: Weather; quality?: Quality }
const load = (): Saved => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
}

export default function App() {
  const [saved] = useState(load)
  const urlWorld = new URLSearchParams(location.search).get('world')
  const [id, setId] = useState(worlds.find((w) => w.id === (urlWorld ?? saved.world))?.id ?? worlds[0]?.id)
  const world = worlds.find((w) => w.id === id)
  const urlHour = new URLSearchParams(location.search).get('hour')
  const [hour, setHour] = useState(urlHour !== null ? +urlHour : (saved.hour ?? world?.defaultHour ?? 12))
  const urlWeather = new URLSearchParams(location.search).get('weather') as Weather | null
  const [weather, setWeather] = useState<Weather>(urlWeather ?? saved.weather ?? 'clear')
  const [quality, setQuality] = useState<Quality>(saved.quality ?? 'auto')
  const [paused, setPaused] = useState(false)
  const [hud, setHud] = useState(true)
  const handle = useRef<WorldHandle>(null)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify({ world: id, hour, weather, quality }))
    handle.current?.setTime(hour)
    handle.current?.setWeather(weather)
    handle.current?.setQuality(quality)
  }, [id, hour, weather, quality])

  const onReady = useCallback((h: WorldHandle) => {
    handle.current = h
    setPaused(false)
  }, [])

  const togglePause = () => {
    handle.current?.pause(!paused)
    setPaused(!paused)
  }
  const fullscreen = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'h') setHud((v) => !v)
      if (e.key === 'f') fullscreen()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  if (!world) return <p className="err">No worlds found in src/worlds.</p>
  const hh = String(Math.floor(hour)).padStart(2, '0')
  const mm = String(Math.round((hour % 1) * 60)).padStart(2, '0')

  return (
    <>
      <WorldHost world={world} opts={{ hour, weather, quality }} onReady={onReady} />
      <button className="hudtoggle" onClick={() => setHud((v) => !v)} aria-label="Toggle controls" aria-pressed={hud}>
        {hud ? '×' : '☰'}
      </button>
      {hud && (
        <div className="hud" role="group" aria-label="World controls">
          <select value={id} onChange={(e) => setId(e.target.value)} aria-label="World">
            {worlds.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
          </select>
          <label className="time">
            <span>{hh}:{mm}</span>
            <input type="range" min={0} max={24} step={0.1} value={hour}
              onChange={(e) => setHour(+e.target.value)} aria-label="Time of day" />
          </label>
          <div className="chips" role="radiogroup" aria-label="Weather">
            {(world.weather.length ? (['clear', ...world.weather] as Weather[]) : (['clear'] as Weather[])).map((w) => (
              <button key={w} role="radio" aria-checked={weather === w} onClick={() => setWeather(w)}>{w}</button>
            ))}
          </div>
          <select value={quality} onChange={(e) => setQuality(e.target.value as Quality)} aria-label="Quality">
            {['auto', 'high', 'med', 'low'].map((q) => <option key={q}>{q}</option>)}
          </select>
          <button onClick={togglePause}>{paused ? 'play' : 'pause'}</button>
          <button onClick={fullscreen}>full</button>
        </div>
      )}
    </>
  )
}
