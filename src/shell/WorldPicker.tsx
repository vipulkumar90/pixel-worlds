import { useEffect, useRef } from 'react'
import { t, worldTitle, type Lang } from '../shared/i18n'
import type { WorldEntry } from './registry'

interface Props { worlds: WorldEntry[]; current: string; lang: Lang; onPick: (id: string) => void; onClose: () => void }

export function WorldPicker({ worlds, current, lang, onPick, onClose }: Props) {
  const first = useRef<HTMLButtonElement>(null)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab' || !root.current) return
      const f = [...root.current.querySelectorAll<HTMLElement>('button')]
      const [a, z] = [f[0], f[f.length - 1]]
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
    }
    addEventListener('keydown', onKey)
    return () => { removeEventListener('keydown', onKey); opener?.focus?.() }
  }, [onClose])
  return (
    <div ref={root} className="picker" role="dialog" aria-modal="true" aria-label={t(lang, 'worlds')}>
      <div className="pickerhead">
        <h1>{t(lang, 'worlds')}</h1>
        <button onClick={onClose}>{t(lang, 'close')}</button>
      </div>
      <ul className="grid">
        {worlds.map((w, i) => (
          <li key={w.id}>
            <button ref={i === 0 ? first : undefined} className="card" aria-current={w.id === current} onClick={() => onPick(w.id)}>
              <img src={`/thumbs/${w.id}.png`} alt="" width={640} height={360} loading="lazy" />
              <span className="name">{worldTitle(lang, w.id, w.title)}</span>
              <span className="theme">{w.theme}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">{t(lang, 'hint')}</p>
    </div>
  )
}
