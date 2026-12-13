import { describe, expect, it } from 'vitest'
import { hourToNight, lampLevel, nightEnv } from './daynight'

describe('hourToNight', () => {
  it('is day at noon and night at midnight', () => {
    expect(hourToNight(12)).toBe(0)
    expect(hourToNight(0)).toBe(1)
    expect(hourToNight(23.5)).toBe(1)
  })
  it('ramps through dusk and dawn, monotonic', () => {
    expect(hourToNight(18.5)).toBeGreaterThan(0)
    expect(hourToNight(18.5)).toBeLessThan(1)
    expect(hourToNight(19)).toBeGreaterThan(hourToNight(18))
    expect(hourToNight(6)).toBeLessThan(hourToNight(5.5))
  })
  it('wraps hours', () => {
    expect(hourToNight(36)).toBe(hourToNight(12))
    expect(hourToNight(-1)).toBe(hourToNight(23))
  })
})

describe('lampLevel', () => {
  it('rises with night', () => {
    expect(lampLevel(0)).toBeCloseTo(0.35)
    expect(lampLevel(1)).toBeCloseTo(1)
  })
})

describe('nightEnv', () => {
  const day = { sky: { top: [1, 1, 1], gain: 2 }, sun: { intensity: 1, dir: [0.3, 0.9] }, palette: 'p' }
  it('darkens colours and sun, keeps shape and does not mutate the day env', () => {
    const n = nightEnv(day) as typeof day
    expect(n.sky.top[0]).toBeLessThan(1)
    expect(n.sky.gain).toBe(2)
    expect(n.sun.intensity).toBeCloseTo(0.12)
    expect(n.sun.dir).toEqual([0.3, 0.9])
    expect(n.palette).toBe('p')
    expect(day.sky.top).toEqual([1, 1, 1])
  })
})
