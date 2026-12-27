import { describe, it, expect } from 'vitest'
import {
  directionAt, isPhysicalOrder, placeAdjacent, placeMany, removeLeds, reconcile,
  moveBlock, nudge, reverse, reverseRun, sortPhysical, buildMap,
} from './sequence'

// Small deterministic random source so failures reproduce.
function rng(seed: number) {
  let s = seed
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
}
const isAsc = (s: number[]) => s.every((v, i) => i === 0 || v > s[i - 1])
const isDesc = (s: number[]) => s.every((v, i) => i === 0 || v < s[i - 1])

/** The placement rule written out literally, with no fast paths. */
function referencePlace(seq: number[], led: number): number[] {
  if (seq.includes(led)) return seq
  if (seq.length === 0) return [led]
  const lower = seq.filter(m => m < led)
  const anchor = lower.length ? Math.max(...lower) : Math.min(...seq)
  const i = seq.indexOf(anchor)
  const neighborUp = i + 1 < seq.length ? seq[i + 1] > anchor : i > 0 ? anchor > seq[i - 1] : true
  const after = neighborUp ? led > anchor : led < anchor
  const at = after ? i + 1 : i
  return [...seq.slice(0, at), led, ...seq.slice(at)]
}
const referenceMany = (seq: number[], leds: number[]) =>
  [...new Set(leds)].sort((a, b) => a - b).reduce(referencePlace, seq)

describe('placement rule: worked examples', () => {
  const rows: [string, number[], number[], number[]][] = [
    ['empty segment', [], [3, 4, 5], [3, 4, 5]],
    ['one member, higher goes after', [5], [7], [5, 7]],
    ['one member, run below', [5], [3, 4], [3, 4, 5]],
    ['after the next lowest', [3, 4, 5], [6], [3, 4, 5, 6]],
    ['lower than all: before the lowest', [3, 4, 5], [2], [2, 3, 4, 5]],
    ['between two members', [3, 5], [4], [3, 4, 5]],
    ['lower than all in a run', [5, 6, 7], [3], [3, 5, 6, 7]],
    ['a run added at once', [3, 4, 5], [6, 7, 8], [3, 4, 5, 6, 7, 8]],
    ['anchor wherever it sits', [9, 3, 6], [5], [9, 3, 5, 6]],
    ['reversed: higher goes before', [7, 6, 5], [8], [8, 7, 6, 5]],
    ['reversed: lower goes after', [7, 6, 5], [4], [7, 6, 5, 4]],
    ['reversed: between', [9, 7, 5], [6], [9, 7, 6, 5]],
    ['reversed: run above', [7, 6, 5], [8, 9], [9, 8, 7, 6, 5]],
    ['reversed: run below', [7, 6, 5], [3, 4], [7, 6, 5, 4, 3]],
  ]
  it.each(rows)('%s', (_name, seq, add, want) => {
    expect(placeMany(seq, add)).toEqual(want)
  })

  it('does nothing for an LED already in the sequence', () => {
    expect(placeAdjacent([3, 4, 5], 4)).toEqual([3, 4, 5])
  })
})

describe('placement rule: properties', () => {
  it('keeps ascending and descending sequences ascending and descending', () => {
    const rnd = rng(11)
    for (let t = 0; t < 1500; t++) {
      const have = Array.from({ length: 40 }, (_, i) => i).filter(() => rnd() < 0.25)
      const add = Array.from({ length: 40 }, (_, i) => i).filter(i => !have.includes(i) && rnd() < 0.4)
      if (have.length >= 2) {
        expect(isAsc(placeMany(have, add)), `asc ${have} + ${add}`).toBe(true)
        expect(isDesc(placeMany([...have].reverse(), add)), `desc ${have} + ${add}`).toBe(true)
      } else {
        expect(isAsc(placeMany(have, add)), `small ${have} + ${add}`).toBe(true)
      }
    }
  })

  it('never reorders existing members, and lists every LED exactly once, even when shuffled', () => {
    const rnd = rng(23)
    for (let t = 0; t < 1500; t++) {
      const pool = Array.from({ length: 30 }, (_, i) => i).filter(() => rnd() < 0.6)
      const have = pool.filter(() => rnd() < 0.5).sort(() => rnd() - 0.5)
      const add = pool.filter(l => !have.includes(l))
      const out = placeMany(have, add)
      expect(out.filter(l => have.includes(l))).toEqual(have)
      expect(new Set(out).size).toBe(out.length)
      expect([...out].sort((a, b) => a - b)).toEqual([...pool].sort((a, b) => a - b))
    }
  })

  it('the fast path gives the same result as applying the rule one LED at a time', () => {
    const rnd = rng(37)
    for (let t = 0; t < 1500; t++) {
      const pool = Array.from({ length: 30 }, (_, i) => i).filter(() => rnd() < 0.7)
      let have = pool.filter(() => rnd() < 0.4)
      const shape = rnd()
      have = shape < 0.3 ? have.sort((a, b) => a - b) : shape < 0.6 ? have.sort((a, b) => b - a) : have.sort(() => rnd() - 0.5)
      const add = pool.filter(l => !have.includes(l))
      expect(placeMany(have, add), `${have} + ${add}`).toEqual(referenceMany(have, add))
    }
  })

  it('placing a batch equals placing its LEDs one by one in ascending order', () => {
    const seq = [9, 3, 6]
    expect(placeMany(seq, [8, 2, 5])).toEqual([2, 5, 8].reduce(placeAdjacent, seq))
  })

  it('handles a large batch quickly', () => {
    const big = Array.from({ length: 50000 }, (_, i) => i)
    const t0 = performance.now()
    expect(placeMany([], big)).toHaveLength(50000)
    expect(performance.now() - t0).toBeLessThan(500)
  })
})

describe('directionAt', () => {
  it('reads the next neighbor, else the previous one, and treats a lone member as up', () => {
    expect(directionAt([3, 4, 5], 0)).toBe('up')
    expect(directionAt([7, 6, 5], 0)).toBe('down')
    expect(directionAt([7, 6, 5], 2)).toBe('down')
    expect(directionAt([3, 4, 5], 2)).toBe('up')
    expect(directionAt([5], 0)).toBe('up')
  })
})

describe('isPhysicalOrder / sortPhysical', () => {
  it('detects and restores ascending order', () => {
    expect(isPhysicalOrder([])).toBe(true)
    expect(isPhysicalOrder([1, 2, 5])).toBe(true)
    expect(isPhysicalOrder([2, 1])).toBe(false)
    expect(sortPhysical([5, 1, 3])).toEqual([1, 3, 5])
  })
})

describe('moveBlock', () => {
  it('moves one LED', () => {
    expect(moveBlock([1, 2, 3, 4, 5], new Set([4]), 0)).toEqual([4, 1, 2, 3, 5])
  })
  it('moves a group as a block, keeping its internal order', () => {
    expect(moveBlock([1, 2, 3, 4, 5, 6], new Set([5, 2]), 2)).toEqual([1, 3, 2, 5, 4, 6])
  })
  it('clamps the target and ignores selected LEDs that are not in the sequence', () => {
    expect(moveBlock([1, 2, 3], new Set([1]), 99)).toEqual([2, 3, 1])
    expect(moveBlock([1, 2, 3], new Set([1]), -5)).toEqual([1, 2, 3])
    expect(moveBlock([1, 2, 3], new Set([99]), 1)).toEqual([1, 2, 3])
  })
  it('keeps the same LEDs', () => {
    const rnd = rng(5)
    for (let t = 0; t < 300; t++) {
      const seq = Array.from({ length: 12 }, (_, i) => i).sort(() => rnd() - 0.5)
      const sel = new Set(seq.filter(() => rnd() < 0.3))
      const out = moveBlock(seq, sel, Math.floor(rnd() * 14))
      expect([...out].sort((a, b) => a - b)).toEqual([...seq].sort((a, b) => a - b))
      // unselected LEDs keep their relative order
      expect(out.filter(l => !sel.has(l))).toEqual(seq.filter(l => !sel.has(l)))
    }
  })
})

describe('nudge', () => {
  it('moves a selection one step later or earlier', () => {
    expect(nudge([1, 2, 3, 4], new Set([2]), 1)).toEqual([1, 3, 2, 4])
    expect(nudge([1, 2, 3, 4], new Set([3]), -1)).toEqual([1, 3, 2, 4])
  })
  it('moves a block together and stops at the ends', () => {
    expect(nudge([1, 2, 3, 4], new Set([2, 3]), 1)).toEqual([1, 4, 2, 3])
    expect(nudge([1, 2, 3, 4], new Set([3, 4]), 1)).toEqual([1, 2, 3, 4])
    expect(nudge([1, 2, 3, 4], new Set([1, 2]), -1)).toEqual([1, 2, 3, 4])
  })
  it('keeps gaps between selected LEDs', () => {
    expect(nudge([1, 2, 3, 4, 5], new Set([1, 4]), 1)).toEqual([2, 1, 3, 5, 4])
  })
  it('moves several steps', () => {
    expect(nudge([1, 2, 3, 4, 5], new Set([1]), 3)).toEqual([2, 3, 4, 1, 5])
  })
})

describe('reverse / reverseRun', () => {
  it('reverses the whole sequence; twice is the identity', () => {
    expect(reverse([1, 2, 3])).toEqual([3, 2, 1])
    expect(reverse(reverse([4, 9, 2]))).toEqual([4, 9, 2])
  })
  it('does not change the input', () => {
    const s = [1, 2, 3]
    reverse(s)
    expect(s).toEqual([1, 2, 3])
  })
  it('reverses a contiguous selected run in place', () => {
    expect(reverseRun([1, 2, 3, 4, 5], new Set([2, 3, 4]))).toEqual([1, 4, 3, 2, 5])
    expect(reverseRun([1, 2, 3], new Set([2]))).toEqual([1, 2, 3])
  })
  it('refuses a selection that is not one run, or empty', () => {
    expect(reverseRun([1, 2, 3, 4, 5], new Set([1, 3]))).toBeNull()
    expect(reverseRun([1, 2, 3], new Set())).toBeNull()
    expect(reverseRun([1, 2, 3], new Set([99]))).toBeNull()
  })
})

describe('removeLeds', () => {
  it('removes and keeps the rest in order', () => {
    expect(removeLeds([5, 3, 9, 1], new Set([3, 1]))).toEqual([5, 9])
  })
})

describe('reconcile', () => {
  it('keeps listed members in order, drops strangers and repeats, places missing ones by the rule', () => {
    // 99 is a stranger and the second 5 a repeat, so the kept order is 5, 3, 4.
    // 6 is missing: anchor 5, the sequence runs down at 5, so 6 goes before it.
    expect(reconcile([5, 3, 99, 5, 4], [3, 4, 5, 6])).toEqual([6, 5, 3, 4])
  })
  it('builds physical order from nothing', () => {
    expect(reconcile(undefined, [4, 2, 3])).toEqual([2, 3, 4])
  })
  it('is idempotent', () => {
    const rnd = rng(9)
    for (let t = 0; t < 300; t++) {
      const members = Array.from({ length: 15 }, (_, i) => i).filter(() => rnd() < 0.6)
      const messy = Array.from({ length: 20 }, () => Math.floor(rnd() * 25))
      const once = reconcile(messy, members)
      expect(reconcile(once, members)).toEqual(once)
    }
  })
  it('leaves an already consistent sequence alone', () => {
    expect(reconcile([7, 6, 5], [5, 6, 7])).toEqual([7, 6, 5])
  })
})

describe('buildMap', () => {
  const seqs: Record<string, number[]> = { a: [3, 4], b: [1, 0] }
  it('lists each sequence in segment order, then one -1 per unassigned LED', () => {
    expect(buildMap(['a', 'b'], id => seqs[id], 2)).toEqual([3, 4, 1, 0, -1, -1])
    expect(buildMap(['b', 'a'], id => seqs[id], 0)).toEqual([1, 0, 3, 4])
  })

  it('matches the previous export algorithm when every segment is in physical order', () => {
    const rnd = rng(3)
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 60)
      const assign = Array.from({ length: n }, () => { const v = Math.floor(rnd() * 4); return v === 3 ? null : v })
      // previous algorithm: each segment ascending by physical index, then -1s
      const legacy: number[] = []
      for (let k = 0; k < 3; k++) assign.forEach((a, p) => { if (a === k) legacy.push(p) })
      legacy.push(...Array(assign.filter(a => a === null).length).fill(-1))

      const ids = ['0', '1', '2']
      const sequenceOf = (id: string) => placeMany([], assign.flatMap((a, p) => (String(a) === id ? [p] : [])))
      expect(buildMap(ids, sequenceOf, assign.filter(a => a === null).length)).toEqual(legacy)
    }
  })
})
