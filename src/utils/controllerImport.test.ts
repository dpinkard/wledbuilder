import { describe, it, expect } from 'vitest'
import { buildProjectFile, presetSources } from './controllerImport'
import type { ProjectFile } from '@/types'

const owners = (f: ProjectFile) => f.leds.map(i => (i === null ? null : f.segments[i].label))

describe('buildProjectFile', () => {
  it('without a map, logical and physical positions are the same', () => {
    const r = buildProjectFile({
      name: 'x', ledCount: 10, map: null,
      segments: [{ n: 'A', start: 0, stop: 3, col: [[255, 0, 0]] }, { n: 'B', start: 3, stop: 6 }],
    })
    expect(owners(r.file)).toEqual(['A', 'A', 'A', 'B', 'B', 'B', null, null, null, null])
    expect(r.file.segments[0].color).toBe('#ff0000')
  })

  it('resolves segment ranges through the map, and leaves "Unused" unassigned', () => {
    const r = buildProjectFile({
      name: 'x', ledCount: 10, map: [3, 4, 5, 0, 1, 2, 6, 7, 8, 9],
      segments: [{ n: 'A', start: 0, stop: 3 }, { n: 'B', start: 3, stop: 6 }, { n: 'Unused', start: 6, stop: 10 }],
    })
    expect(owners(r.file)).toEqual(['B', 'B', 'B', 'A', 'A', 'A', null, null, null, null])
    expect(r.stats.segments).toBe(2)
  })

  it('skips -1 slots and out-of-range entries, and clips a segment past the map end', () => {
    const r = buildProjectFile({ name: 'x', ledCount: 6, map: [2, -1, 99, 0], segments: [{ n: 'A', start: 0, stop: 10 }] })
    expect(owners(r.file)).toEqual(['A', null, 'A', null, null, null])
    expect(r.stats.outOfRange).toBe(1)
  })

  it('lets a later segment win on overlap and drops a fully overwritten one', () => {
    const r = buildProjectFile({
      name: 'x', ledCount: 4, map: null,
      segments: [{ n: 'A', start: 0, stop: 2 }, { n: 'B', start: 0, stop: 4 }],
    })
    expect(owners(r.file)).toEqual(['B', 'B', 'B', 'B'])
    expect(r.stats.segments).toBe(1)
    expect(r.stats.skipped).toBe(1)
  })

  it('names unnamed segments and ignores stop:0 placeholders', () => {
    const r = buildProjectFile({ name: 'x', ledCount: 4, map: null, segments: [{ id: 2, start: 0, stop: 2 }, { id: 3, stop: 0 }] })
    expect(r.file.segments[0].label).toBe('Segment 3')
    expect(r.stats.skipped).toBe(1)
  })
})

describe('presetSources', () => {
  it('lists only presets with real segments, and carries their ledmap', () => {
    const sources = presetSources({
      0: {},
      1: { n: 'Red', seg: [{ start: 0, stop: 5 }, { stop: 0 }] },
      2: { playlist: { ps: [1] } },
      3: { n: 'M', ledmap: 2, seg: [{ start: 0, stop: 1 }] },
      4: { seg: [{ stop: 0 }] },
    })
    expect(sources.map(p => [p.key, p.segments.length, p.ledmap])).toEqual([['1', 1, undefined], ['3', 1, 2]])
  })
})

// The app's export algorithm, written out so import can be checked against it.
// Unassigned LEDs are -1 entries, as in useExport.
function exportOf(assign: (number | null)[], order: string[]) {
  const map: number[] = []
  const segs: { n: string; start: number; stop: number }[] = []
  let cursor = 0
  order.forEach((label, k) => {
    const mine = assign.flatMap((a, p) => (a === k ? [p] : []))
    if (!mine.length) return
    map.push(...mine)
    segs.push({ n: label, start: cursor, stop: cursor + mine.length })
    cursor += mine.length
  })
  const rest = assign.filter(a => a === null).length
  map.push(...Array(rest).fill(-1))
  if (rest) segs.push({ n: 'Unused', start: cursor, stop: cursor + rest })
  return { map, segs }
}

describe('export then import', () => {
  it('gives back the same assignments (200 random projects)', () => {
    let seed = 7
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    const order = ['Red', 'White', 'Gold', 'Blue']
    for (let trial = 0; trial < 200; trial++) {
      const n = 1 + Math.floor(rnd() * 80)
      const assign = Array.from({ length: n }, () => { const v = Math.floor(rnd() * 5); return v === 4 ? null : v })
      const { map, segs } = exportOf(assign, order)
      const back = buildProjectFile({ name: 't', ledCount: n, map, segments: segs })
      expect(owners(back.file), `trial ${trial}`).toEqual(assign.map(a => (a === null ? null : order[a])))
    }
  })
})

describe('import keeps the order the map gives', () => {
  const seqOf = (f: ProjectFile, label: string) => f.sequences![f.segments.findIndex(s => s.label === label)]

  it('lists a segment in map order, not physical order', () => {
    const r = buildProjectFile({
      name: 'x', ledCount: 8, map: [5, 4, 3, 0, 1, 2, 6, 7],
      segments: [{ n: 'A', start: 0, stop: 3 }, { n: 'B', start: 3, stop: 6 }],
    })
    expect(seqOf(r.file, 'A')).toEqual([5, 4, 3])
    expect(seqOf(r.file, 'B')).toEqual([0, 1, 2])
    expect(r.stats.reordered).toBe(1) // A is reversed, B is in physical order
  })

  it('without a map the segment is in physical order', () => {
    const r = buildProjectFile({ name: 'x', ledCount: 6, map: null, segments: [{ n: 'A', start: 1, stop: 4 }] })
    expect(seqOf(r.file, 'A')).toEqual([1, 2, 3])
    expect(r.stats.reordered).toBe(0)
  })

  it('skips -1 slots, out-of-range entries and LEDs taken by a later segment', () => {
    const r = buildProjectFile({
      name: 'x', ledCount: 6, map: [4, -1, 99, 2, 1, 0],
      segments: [{ n: 'A', start: 0, stop: 6 }, { n: 'B', start: 4, stop: 6 }],
    })
    expect(seqOf(r.file, 'A')).toEqual([4, 2]) // 1 and 0 now belong to B
    expect(seqOf(r.file, 'B')).toEqual([1, 0])
  })

  it('lists an LED once even if the map repeats it', () => {
    const r = buildProjectFile({ name: 'x', ledCount: 4, map: [2, 2, 1, 2], segments: [{ n: 'A', start: 0, stop: 4 }] })
    expect(seqOf(r.file, 'A')).toEqual([2, 1])
  })

  it('writes a version 2 file with one sequence per segment', () => {
    const r = buildProjectFile({ name: 'x', ledCount: 6, map: null, segments: [{ n: 'A', start: 0, stop: 2 }, { n: 'B', start: 2, stop: 4 }] })
    expect(r.file.version).toBe(2)
    expect(r.file.sequences).toHaveLength(r.file.segments.length)
  })

  it('round-trips random assignments and sequences through export then import (200 runs)', () => {
    let seed = 41
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    const order = ['Red', 'White', 'Gold']
    for (let trial = 0; trial < 200; trial++) {
      const n = 2 + Math.floor(rnd() * 70)
      const assign = Array.from({ length: n }, () => { const v = Math.floor(rnd() * 4); return v === 3 ? null : v })
      // each segment gets a random order of its LEDs
      const seqs = order.map((_, k) => assign.flatMap((a, p) => (a === k ? [p] : [])).sort(() => rnd() - 0.5))
      const map = [...seqs.flat(), ...Array(assign.filter(a => a === null).length).fill(-1)]
      let cursor = 0
      const segs = seqs.flatMap((s, k) => {
        if (!s.length) return []
        const seg = { n: order[k], start: cursor, stop: cursor + s.length }
        cursor += s.length
        return [seg]
      })
      const back = buildProjectFile({ name: 't', ledCount: n, map, segments: segs })
      order.forEach((label, k) => {
        if (!seqs[k].length) return
        expect(seqOf(back.file, label), `trial ${trial} ${label}`).toEqual(seqs[k])
      })
    }
  })
})
