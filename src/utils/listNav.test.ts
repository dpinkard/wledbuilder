import { describe, it, expect } from 'vitest'
import { moveFocus } from './listNav'

// 10 options in rows of 4:   0 1 2 3
//                            4 5 6 7
//                            8 9
const grid = { length: 10, cols: 4, page: 2 }

describe('moveFocus', () => {
  it('moves one option left and right', () => {
    expect(moveFocus(5, 'ArrowLeft', grid)).toBe(4)
    expect(moveFocus(5, 'ArrowRight', grid)).toBe(6)
  })

  it('moves a whole row up and down', () => {
    expect(moveFocus(5, 'ArrowUp', grid)).toBe(1)
    expect(moveFocus(5, 'ArrowDown', grid)).toBe(9)
  })

  it('stays put at the edges instead of wrapping or jumping', () => {
    expect(moveFocus(0, 'ArrowLeft', grid)).toBe(0)
    expect(moveFocus(9, 'ArrowRight', grid)).toBe(9)
    expect(moveFocus(2, 'ArrowUp', grid)).toBe(2)
    expect(moveFocus(9, 'ArrowDown', grid)).toBe(9)
  })

  it('goes down to the last option when the last row is shorter', () => {
    expect(moveFocus(7, 'ArrowDown', grid)).toBe(9) // no option below 7, so the last one
    expect(moveFocus(6, 'ArrowDown', grid)).toBe(9)
  })

  it('jumps to the first and last option', () => {
    expect(moveFocus(6, 'Home', grid)).toBe(0)
    expect(moveFocus(2, 'End', grid)).toBe(9)
  })

  it('pages by whole rows and clamps to the ends', () => {
    expect(moveFocus(1, 'PageDown', { ...grid, page: 1 })).toBe(5)
    expect(moveFocus(1, 'PageDown', grid)).toBe(9) // two rows down would pass the end
    expect(moveFocus(9, 'PageUp', grid)).toBe(1)
    expect(moveFocus(2, 'PageUp', grid)).toBe(0)
  })

  it('treats a page of zero or less as one row', () => {
    expect(moveFocus(1, 'PageDown', { ...grid, page: 0 })).toBe(5)
  })

  it('ignores other keys and empty lists', () => {
    expect(moveFocus(3, 'a', grid)).toBeNull()
    expect(moveFocus(3, ' ', grid)).toBeNull()
    expect(moveFocus(3, 'Enter', grid)).toBeNull()
    expect(moveFocus(0, 'ArrowRight', { length: 0, cols: 4, page: 2 })).toBeNull()
  })

  it('always returns a valid index, from any start, for any navigation key', () => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']
    for (const length of [1, 2, 7, 10, 23]) {
      for (const cols of [1, 3, 4, 9]) {
        for (let i = 0; i < length; i++) {
          for (const key of keys) {
            const n = moveFocus(i, key, { length, cols, page: 3 })!
            expect(n, `${key} from ${i} (length ${length}, cols ${cols})`).toBeGreaterThanOrEqual(0)
            expect(n).toBeLessThan(length)
          }
        }
      }
    }
  })
})
