import { useEffect, useRef, useState } from 'react'
import { t, type Lang } from '../shared/i18n'
import type { WorldHandle, WorldOptions } from '../shared/types'
import type { WorldEntry } from './registry'

interface Props {
  world: WorldEntry
  opts: WorldOptions
  lang: Lang
  onReady: (h: WorldHandle, worldId: string) => void
}

/** Owns one canvas per mounted world; a fresh canvas per mount avoids reusing a dead GL context. */
export function WorldHost({ world, opts, lang, onReady }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState<{ id: string; msg: string } | null>(null)
  const optsRef = useRef(opts)
  useEffect(() => { optsRef.current = opts })

  useEffect(() => {
    let handle: WorldHandle | undefined
    let dead = false
    const canvas = document.createElement('canvas')
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', `${world.title} world`)
    wrap.current?.replaceChildren(canvas)
    world
      .load()
      .then((m) => m.mount(canvas, optsRef.current))
      .then((h) => {
        if (dead) return h.destroy()
        handle = h
        // time/weather/quality may have changed while the world was baking
        const o = optsRef.current
        if (o.hour !== undefined) h.setTime(o.hour)
        if (o.weather) h.setWeather(o.weather)
        if (o.quality) h.setQuality(o.quality)
        onReady(h, world.id)
      })
      .catch((e: unknown) => !dead && setFailed({ id: world.id, msg: String(e instanceof Error ? e.message : e) }))
    return () => {
      dead = true
      handle?.destroy()
      // free the GPU context now: browsers cap live WebGL contexts
      try { canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* already gone */ }
      canvas.remove()
    }
  }, [world, onReady])

  return (
    <div ref={wrap} className="host">
      {failed?.id === world.id && <p className="err">{t(lang, 'failed')}: {failed.msg}</p>}
    </div>
  )
}
