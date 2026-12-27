import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useProjectStore } from './project'

let p: ReturnType<typeof useProjectStore>
let red: string
let white: string

beforeEach(() => {
  vi.useFakeTimers() // assignLeds schedules a 3 s "recently moved" reset
  setActivePinia(createPinia())
  p = useProjectStore()
  p.initProject(20)
  red = p.addSegment('Red', '#ff0000').id
  white = p.addSegment('White', '#ffffff').id
})
afterEach(() => { vi.useRealTimers() })

describe('assigning places LEDs by the rule', () => {
  it('an empty segment gets its LEDs in ascending order', () => {
    p.assignLeds([5, 3, 4], red)
    expect(p.sequenceOf(red)).toEqual([3, 4, 5])
  })

  it('a new LED goes next to its next lowest member', () => {
    p.assignLeds([3, 4, 5], red)
    p.assignLeds([6], red)
    p.assignLeds([1], red)
    expect(p.sequenceOf(red)).toEqual([1, 3, 4, 5, 6])
  })

  it('a reordered segment keeps its order and new LEDs continue the direction', () => {
    p.assignLeds([5, 6, 7], red)
    p.reverseSequence(red) // [7, 6, 5]
    p.assignLeds([8, 4], red)
    expect(p.sequenceOf(red)).toEqual([8, 7, 6, 5, 4])
  })

  it('a physical-order segment stays in physical order', () => {
    p.assignLeds([2, 3, 4], red)
    p.assignLeds([10, 11], red)
    p.assignLeds([7], red)
    expect(p.sequenceOf(red)).toEqual([2, 3, 4, 7, 10, 11])
    expect(p.isReordered(red)).toBe(false)
  })

  it('assigning an LED already in the segment changes nothing', () => {
    p.assignLeds([3, 4, 5], red)
    p.moveInSequence(red, [5], 0) // [5, 3, 4]
    p.assignLeds([4], red)
    expect(p.sequenceOf(red)).toEqual([5, 3, 4])
  })
})

describe('unassigning and moving between segments', () => {
  it('unassigning removes the LED and keeps the others in order', () => {
    p.assignLeds([3, 4, 5, 6], red)
    p.reverseSequence(red) // [6, 5, 4, 3]
    p.unassignLeds([5])
    expect(p.sequenceOf(red)).toEqual([6, 4, 3])
  })

  it('an LED re-assigned after being unassigned is placed by the rule, not at its old spot', () => {
    p.assignLeds([3, 4, 5, 6], red)
    p.reverseSequence(red) // [6, 5, 4, 3]
    p.unassignLeds([5])
    p.assignLeds([5], red)
    expect(p.sequenceOf(red)).toEqual([6, 5, 4, 3]) // anchor 4, running down, 5 goes before it
  })

  it('moving an LED to another segment removes it from the first and places it in the second', () => {
    p.assignLeds([3, 4, 5], red)
    p.assignLeds([10, 12], white)
    p.assignLeds([4], white)
    expect(p.sequenceOf(red)).toEqual([3, 5])
    expect(p.sequenceOf(white)).toEqual([4, 10, 12])
  })

  it('deleting a segment discards its sequence and unassigns its LEDs', () => {
    p.assignLeds([3, 4], red)
    p.deleteSegment(red)
    expect(p.sequences[red]).toBeUndefined()
    expect(p.unassignedCount).toBe(20)
  })

  it('reordering segments does not change their sequences', () => {
    p.assignLeds([3, 4, 5], red)
    p.reverseSequence(red)
    p.reorderSegments([p.segments[1], p.segments[0]])
    expect(p.sequenceOf(red)).toEqual([5, 4, 3])
  })
})

describe('reordering', () => {
  beforeEach(() => { p.assignLeds([1, 2, 3, 4, 5], red) })

  it('reverses, moves, nudges and restores physical order', () => {
    p.reverseSequence(red)
    expect(p.sequenceOf(red)).toEqual([5, 4, 3, 2, 1])
    p.moveInSequence(red, [1], 0)
    expect(p.sequenceOf(red)).toEqual([1, 5, 4, 3, 2])
    p.nudgeInSequence(red, [2], -1)
    expect(p.sequenceOf(red)).toEqual([1, 5, 4, 2, 3])
    expect(p.isReordered(red)).toBe(true)
    p.restorePhysicalOrder(red)
    expect(p.sequenceOf(red)).toEqual([1, 2, 3, 4, 5])
    expect(p.isReordered(red)).toBe(false)
  })

  it('reverses a contiguous run, and refuses one that is not contiguous', () => {
    expect(p.reverseRunInSequence(red, [2, 3, 4])).toBe(true)
    expect(p.sequenceOf(red)).toEqual([1, 4, 3, 2, 5])
    expect(p.reverseRunInSequence(red, [1, 3])).toBe(false)
    expect(p.sequenceOf(red)).toEqual([1, 4, 3, 2, 5])
  })

  it('never changes membership', () => {
    p.reverseSequence(red)
    p.moveInSequence(red, [3], 4)
    expect(p.ledCountForSegment(red)).toBe(5)
    expect(p.membersOf(red)).toEqual([1, 2, 3, 4, 5])
  })

  it('each action is one undo step; undo and redo restore the order', () => {
    p.reverseSequence(red)
    p.moveInSequence(red, [1], 0)
    expect(p.sequenceOf(red)).toEqual([1, 5, 4, 3, 2])
    p.undo()
    expect(p.sequenceOf(red)).toEqual([5, 4, 3, 2, 1])
    p.undo()
    expect(p.sequenceOf(red)).toEqual([1, 2, 3, 4, 5])
    p.redo()
    expect(p.sequenceOf(red)).toEqual([5, 4, 3, 2, 1])
    p.redo()
    expect(p.sequenceOf(red)).toEqual([1, 5, 4, 3, 2])
  })

  it('an action that changes nothing is not an undo step and does not mark the project dirty', () => {
    p.isDirty = false
    const undoable = p.canUndo
    expect(p.restorePhysicalOrder(red)).toBe(false) // already in physical order
    expect(p.nudgeInSequence(red, [1], -1)).toBe(false) // already first
    expect(p.isDirty).toBe(false)
    p.undo()
    p.redo()
    expect(p.canUndo).toBe(undoable)
  })

  it('undoing an assignment also undoes where the LED was placed', () => {
    p.reverseSequence(red) // [5, 4, 3, 2, 1]
    p.assignLeds([6], red) // [6, 5, 4, 3, 2, 1]
    p.undo()
    expect(p.sequenceOf(red)).toEqual([5, 4, 3, 2, 1])
  })
})

describe('the ledmap', () => {
  it('lists each sequence in segment order, then -1 for unassigned LEDs', () => {
    p.initProject(8)
    red = p.addSegment('Red', '#f00').id
    white = p.addSegment('White', '#fff').id
    p.assignLeds([0, 1, 2], red)
    p.assignLeds([5, 6], white)
    p.reverseSequence(red)
    expect(p.ledmap()).toEqual([2, 1, 0, 5, 6, -1, -1, -1])
  })

  it('reports where each segment starts in the map', () => {
    p.assignLeds([0, 1, 2], red)
    p.assignLeds([5, 6], white)
    expect(p.mapStartOf(red)).toBe(0)
    expect(p.mapStartOf(white)).toBe(3)
  })
})

describe('consistency', () => {
  it('heals a stored sequence that disagrees with the members when read', () => {
    p.assignLeds([3, 4, 5], red)
    p.sequences[red] = [5, 99, 3, 3] // as if from a hand-edited file
    // 99 and the repeated 3 are dropped, leaving [5, 3], which runs downward.
    // 4 is missing: anchor 3, running down, so it goes before 3.
    expect(p.sequenceOf(red)).toEqual([5, 4, 3])
  })

  it('rebuildSequences keeps a saved order where it fits and defaults to physical order', () => {
    p.assignLeds([3, 4, 5], red)
    p.assignLeds([8, 9], white)
    p.rebuildSequences({ [red]: [5, 4, 3] })
    expect(p.sequenceOf(red)).toEqual([5, 4, 3])
    expect(p.sequenceOf(white)).toEqual([8, 9])
  })

  it('stored sequences always match membership through random edits, undo and redo', () => {
    let seed = 99
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]

    for (let run = 0; run < 25; run++) {
      p.initProject(30)
      const ids = ['A', 'B', 'C'].map(n => p.addSegment(n, '#abcdef').id)
      for (let step = 0; step < 60; step++) {
        const leds = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => Math.floor(rnd() * 30))
        const id = pick(ids)
        const r = rnd()
        if (r < 0.3) p.assignLeds(leds, id)
        else if (r < 0.4) p.unassignLeds(leds)
        else if (r < 0.5) p.reverseSequence(id)
        else if (r < 0.6) p.moveInSequence(id, leds, Math.floor(rnd() * 8))
        else if (r < 0.7) p.nudgeInSequence(id, leds, rnd() < 0.5 ? 1 : -1)
        else if (r < 0.75) p.reverseRunInSequence(id, leds)
        else if (r < 0.8) p.restorePhysicalOrder(id)
        else if (r < 0.9) p.undo()
        else p.redo()

        for (const sid of ids) {
          const stored = p.sequences[sid]
          const members = p.membersOf(sid)
          expect(stored, `run ${run} step ${step}`).toEqual(p.sequenceOf(sid)) // no drift to heal
          expect([...stored].sort((a, b) => a - b)).toEqual(members) // every member once, no strangers
        }
        // the map lists every assigned LED once and one -1 per unassigned LED
        const map = p.ledmap()
        expect(map).toHaveLength(30)
        const real = map.filter(v => v >= 0)
        expect(new Set(real).size).toBe(real.length)
        expect(real.length).toBe(p.assignedCount)
      }
    }
  })
})
