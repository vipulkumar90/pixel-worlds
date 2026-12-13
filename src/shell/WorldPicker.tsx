import { useEffect, useRef } from 'react'
import { t, worldTitle, type Lang } from '../shared/i18n'
import type { WorldEntry } from './registry'

interface Props { worlds: WorldEntry[]; current: string; lang: Lang; onPick: (id: string) => void; onClose: () => void }

export function WorldPicker({ worlds, current, lang, onPick, onClose }: Props) {
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label={t(lang, 'worlds')}>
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
