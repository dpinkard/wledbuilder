import { describe, it, expect } from 'vitest'
import { logicalPositionOf } from './ledPosition'

describe('logicalPositionOf', () => {
  it('with no map, logical and physical positions are the same', () => {
    expect(logicalPositionOf(null, 7)).toBe(7)
  })

  it('finds the slot that shows a physical LED', () => {
    const map = [3, 4, 5, 0, 1, 2, 6]
    expect(logicalPositionOf(map, 3)).toBe(0)
    expect(logicalPositionOf(map, 0)).toBe(3)
    expect(logicalPositionOf(map, 6)).toBe(6)
  })

  it('round-trips every entry of a map', () => {
    const map = [3, 4, 5, 0, 1, 2, 6]
    map.forEach((physical, i) => expect(logicalPositionOf(map, physical)).toBe(i))
  })

  it('returns null for an LED the map leaves out', () => {
    expect(logicalPositionOf([3, 4, 5, 0, 1, 2, 6], 99)).toBeNull()
    expect(logicalPositionOf([2, -1, 0], 1)).toBeNull()
  })
})
