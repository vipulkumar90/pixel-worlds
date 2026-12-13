import { useCallback, useEffect, useRef, useState } from 'react'
import { WorldHost } from './shell/WorldHost'
import { WorldPicker } from './shell/WorldPicker'
import { worlds } from './shell/registry'
import { detectLang, t, worldTitle, type Lang } from './shared/i18n'
import type { Quality, Weather, WorldHandle } from './shared/types'

const KEY = 'pw-settings'
interface Saved { world?: string; hour?: number; weather?: Weather; quality?: Quality; lang?: Lang; muted?: boolean }
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const load = (): Saved => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' ? (v as Saved) : {}
  } catch { return {} }
}
const hourOf = (v: unknown, fallback: number) => {
  const n = typeof v === 'string' ? parseFloat(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(24, Math.max(0, n)) : fallback
}
const QUALITIES: Quality[] = ['auto', 'high', 'med', 'low']
const params = new URLSearchParams(location.search)

export default function App() {
  const [saved] = useState(load)
  const [id, setId] = useState(worlds.find((w) => w.id === (params.get('world') ?? saved.world))?.id ?? worlds[0]?.id)
  const world = worlds.find((w) => w.id === id)
  const urlHour = params.get('hour')
  const [hour, setHour] = useState(hourOf(urlHour ?? saved.hour, world?.defaultHour ?? 12))
  const [weather, setWeather] = useState<Weather>((params.get('weather') ?? saved.weather ?? 'clear') as Weather)
  const [quality, setQuality] = useState<Quality>(QUALITIES.includes(saved.quality as Quality) ? (saved.quality as Quality) : 'auto')
  const [lang, setLang] = useState<Lang>(saved.lang === 'en' || saved.lang === 'ja' ? saved.lang : detectLang())
  const [muted, setMuted] = useState(saved.muted !== false)   // silent until the user turns sound on
  const [paused, setPaused] = useState(false)
  const [hud, setHud] = useState(true)
  const [picking, setPicking] = useState(params.get('world') === null && !saved.world)
  const [readyId, setReadyId] = useState<string>()
  const handle = useRef<WorldHandle>(null)
  const userPaused = useRef(false)
  const mutedRef = useRef(muted)
  useEffect(() => { mutedRef.current = muted }, [muted])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ world: id, hour, weather, quality, lang, muted })) } catch { /* private mode or full */ }
    handle.current?.setTime(hour)
    handle.current?.setWeather(world && (['clear', ...world.weather] as Weather[]).includes(weather) ? weather : 'clear')
    handle.current?.setQuality(quality)
    document.documentElement.lang = lang
    handle.current?.setMuted?.(muted)
  }, [id, hour, weather, quality, lang, world, muted])

  const onReady = useCallback((h: WorldHandle, worldId: string) => {
    handle.current = h
    h.setMuted?.(mutedRef.current)
    // reduced motion: start paused (one still frame is already drawn); the user can press play
    const still = reduceMotion()
    userPaused.current = still
    if (still) h.pause(true)
    setPaused(still)
    setReadyId(worldId)
  }, [])

  const togglePause = () => {
    userPaused.current = !paused
    handle.current?.pause(!paused)
    setPaused(!paused)
  }
  const fullscreen = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return
      if (e.key === 'h') setHud((v) => !v)
      if (e.key === 'f') fullscreen()
    }
    // a hidden tab burns battery for nothing: pause unless the user paused on purpose
    const onVis = () => {
      if (userPaused.current) return
      handle.current?.pause(document.hidden)
    }
    addEventListener('keydown', onKey)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  if (!world) return <p className="err">{t(lang, 'noworlds')}</p>
  const hh = String(Math.floor(hour)).padStart(2, '0')
  const mm = String(Math.round((hour % 1) * 60) % 60).padStart(2, '0')
  const weathers = ['clear', ...world.weather] as Weather[]
  // a stale or hand-typed weather the world does not offer falls back to clear
  const effWeather: Weather = weathers.includes(weather) ? weather : 'clear'
  const title = worldTitle(lang, world.id, world.title)

  return (
    <>
      <WorldHost world={world} opts={{ hour, weather: effWeather, quality }} lang={lang} onReady={onReady} />
      {readyId !== world.id && <div className="boot" role="status"><span>{t(lang, 'loading')} {title}…</span><small className="boot-slow">{t(lang, 'slowload')}</small></div>}
      {paused && reduceMotion() && <p className="note" role="status">{t(lang, 'reduced')}</p>}
      <p className="rotate" aria-hidden="true">{t(lang, 'rotate')}</p>
      <button className="hudtoggle" onClick={() => setHud((v) => !v)} aria-label={t(lang, 'controls')} aria-pressed={hud}>
        {hud ? '×' : '☰'}
      </button>
      {hud && (
        <div className="hud" role="group" aria-label={t(lang, 'controls')}>
          <button onClick={() => setPicking(true)}>{title} ▾</button>
          <label className="time">
            <span>{hh}:{mm}</span>
            <input type="range" min={0} max={24} step={0.1} value={hour}
              onChange={(e) => setHour(+e.target.value)} aria-label={t(lang, 'time')} />
          </label>
          <div className="chips" role="radiogroup" aria-label={t(lang, 'weather')}>
            {weathers.map((w) => (
              <button key={w} role="radio" aria-checked={effWeather === w} onClick={() => setWeather(w)}>{t(lang, w)}</button>
            ))}
          </div>
          <select value={quality} onChange={(e) => setQuality(e.target.value as Quality)} aria-label={t(lang, 'quality')}>
            {(['auto', 'high', 'med', 'low'] as const).map((q) => <option key={q} value={q}>{t(lang, q)}</option>)}
          </select>
          <button onClick={togglePause}>{t(lang, paused ? 'play' : 'pause')}</button>
          <button aria-pressed={!muted} onClick={() => setMuted((m) => !m)}>{muted ? '🔇' : '🔊'} {t(lang, 'sound')}</button>
          <button onClick={fullscreen}>{t(lang, 'full')}</button>
          <button onClick={() => setLang(lang === 'en' ? 'ja' : 'en')} aria-label={t(lang, 'language')}>{lang === 'en' ? '日本語' : 'EN'}</button>
        </div>
      )}
      {picking && (
        <WorldPicker worlds={worlds} current={world.id} lang={lang}
          onPick={(wid) => { setId(wid); setPicking(false) }} onClose={() => setPicking(false)} />
      )}
    </>
  )
}
