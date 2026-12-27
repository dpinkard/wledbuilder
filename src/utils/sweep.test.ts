import { describe, it, expect } from 'vitest'
import { planSweep } from './sweep'

describe('planSweep', () => {
  it('steps one LED at a time through a short segment', () => {
    expect(planSweep(10, 3)).toEqual([
      { start: 10, stop: 11 }, { start: 11, stop: 12 }, { start: 12, stop: 13 },
    ])
  })

  it('uses wider blocks for a long segment and stays within the step limit', () => {
    const steps = planSweep(0, 2000)
    expect(steps.length).toBeLessThanOrEqual(50)
    expect(steps[0]).toEqual({ start: 0, stop: 40 })
  })

  it('clips the last block to the end of the segment', () => {
    const steps = planSweep(5, 51) // block of 2, last one is a single LED
    expect(steps[steps.length - 1]).toEqual({ start: 55, stop: 56 })
  })

  it('returns nothing for an empty segment', () => {
    expect(planSweep(0, 0)).toEqual([])
  })

  it('covers every position exactly once, in order, for any length', () => {
    for (let length = 1; length <= 400; length++) {
      const steps = planSweep(7, length)
      expect(steps.length).toBeLessThanOrEqual(50)
      let next = 7
      for (const s of steps) {
        expect(s.start).toBe(next) // no gap, no overlap
        expect(s.stop).toBeGreaterThan(s.start)
        next = s.stop
      }
      expect(next).toBe(7 + length)
    }
  })
})
