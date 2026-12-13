/** Shared day-night driver. Worlds hand us their DAY LightEnv; we derive NIGHT and a 0..1 night factor per hour. */
type Env = Record<string, unknown>

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** 0 = full day, 1 = full night. Dawn 5-7h, dusk 17-20h. */
export function hourToNight(hour: number): number {
  const h = ((hour % 24) + 24) % 24
  if (h < 5) return 1
  if (h < 7) return 1 - smooth(5, 7, h)
  if (h < 17) return 0
  if (h < 20) return smooth(17, 20, h)
  return 1
}

/** Lamps and windows glow harder as the night comes: 0.35 by day, 1 at night. */
export const lampLevel = (night: number) => 0.35 + 0.65 * night

const NIGHT_TINT = [0.22, 0.28, 0.5]
const isRgb = (v: unknown): v is number[] => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number')

/** Deep copy of a LightEnv with every sky/ambient/fog colour pulled to cool dark blue and the sun dimmed.
 *  Keeps the SHAPE (shafts, well, fog start) so the frozen background light does not re-freeze (light.md §17). */
export function nightEnv(day: Env): Env {
  const out = structuredClone(day) as Record<string, any>
  for (const key of ['sky', 'ambient', 'fog']) {
    const block = out[key]
    if (!block || typeof block !== 'object') continue
    for (const k of Object.keys(block)) {
      if (isRgb(block[k])) block[k] = block[k].map((c: number, i: number) => c * NIGHT_TINT[i])
    }
  }
  if (out.sun && typeof out.sun.intensity === 'number') out.sun.intensity *= 0.12
  return out
}
