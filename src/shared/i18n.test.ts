import { describe, expect, it } from 'vitest'
import { t, worldTitle } from './i18n'

describe('i18n', () => {
  it('has the same keys in both languages', () => {
    const keys = ['worlds', 'time', 'weather', 'quality', 'pause', 'play', 'full', 'loading', 'controls', 'close', 'language', 'clear', 'rain', 'snow', 'mist', 'auto', 'high', 'med', 'low', 'hint', 'rotate', 'failed', 'noworlds', 'sound', 'mute', 'reduced'] as const
    for (const k of keys) {
      expect(t('en', k)).toBeTruthy()
      expect(t('ja', k)).toBeTruthy()
    }
  })
  it('falls back to the English title for unknown worlds', () => {
    expect(worldTitle('ja', 'clocktower', 'Clocktower')).toBe('時計塔')
    expect(worldTitle('ja', 'new-world', 'New World')).toBe('New World')
    expect(worldTitle('en', 'clocktower', 'Clocktower')).toBe('Clocktower')
  })
})
