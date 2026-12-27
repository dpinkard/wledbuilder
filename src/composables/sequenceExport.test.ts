import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useProjectStore } from '@/stores/project'
import { useExport } from './useExport'
import { useFileIO } from './useFileIO'
import { checkProjectVersion, savedSequences, PROJECT_FILE_VERSION } from '@/utils/projectFile'
import type { ProjectFile } from '@/types'

let p: ReturnType<typeof useProjectStore>
let red: string
let white: string

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  p = useProjectStore()
  p.initProject(12, 'Cane')
  red = p.addSegment('Red', '#ff0000').id
  white = p.addSegment('White', '#ffffff').id
  p.assignLeds([0, 1, 2, 3], red)
  p.assignLeds([6, 7, 8], white)
})
afterEach(() => { vi.useRealTimers() })

describe('ledmap export', () => {
  it('writes each segment in its sequence, then -1 per unassigned LED', () => {
    p.reverseSequence(red)
    p.moveInSequence(white, [6], 2) // [7, 8, 6]
    const { generateLedmap, generateLedmapFile } = useExport()
    expect(generateLedmap()).toEqual([3, 2, 1, 0, 7, 8, 6, -1, -1, -1, -1, -1])
    expect(generateLedmapFile()).toEqual({ map: generateLedmap() })
  })

  it('is identical to the previous export for a project that never reorders', () => {
    expect(useExport().generateLedmap()).toEqual([0, 1, 2, 3, 6, 7, 8, -1, -1, -1, -1, -1])
  })

  it('leaves segment ranges and the preset unchanged by reordering', () => {
    const { generateSegmentConfig, generatePreset } = useExport()
    const before = JSON.stringify([generateSegmentConfig(), generatePreset(3, 1)])
    p.reverseSequence(red)
    p.moveInSequence(white, [8], 0)
    expect(JSON.stringify([generateSegmentConfig(), generatePreset(3, 1)])).toBe(before)
    expect(generateSegmentConfig().map(s => [s.n, s.start, s.stop])).toEqual([['Red', 0, 4], ['White', 4, 7], ['Unused', 7, 12]])
  })
})

describe('project file version 2', () => {
  it('saves every segment sequence and restores the exact order', () => {
    p.reverseSequence(red)
    p.moveInSequence(white, [6], 2)
    const file = useExport().generateProjectFile()
    expect(file.version).toBe(PROJECT_FILE_VERSION)
    expect(file.sequences).toEqual([[3, 2, 1, 0], [7, 8, 6]])

    const mapBefore = p.ledmap()
    const text = JSON.stringify(file) // through real JSON, as a saved file would be
    setActivePinia(createPinia())
    const fresh = useProjectStore()
    useFileIO().loadProjectFromData(JSON.parse(text))
    expect(fresh.ledmap()).toEqual(mapBefore)
    expect(fresh.isDirty).toBe(false)
    const [r, w] = fresh.sortedSegments
    expect(fresh.sequenceOf(r.id)).toEqual([3, 2, 1, 0])
    expect(fresh.sequenceOf(w.id)).toEqual([7, 8, 6])
  })

  it('loads a version 1 file with every segment in physical order', () => {
    const v1: ProjectFile = {
      version: 1, name: 'old', ledCount: 6,
      segments: [{ id: 'a', label: 'A', color: '#f00', order: 0 }],
      leds: [null, 0, 0, 0, null, null],
    }
    setActivePinia(createPinia())
    const fresh = useProjectStore()
    useFileIO().loadProjectFromData(v1)
    expect(fresh.sequenceOf('a')).toEqual([1, 2, 3])
    expect(fresh.isReordered('a')).toBe(false)
    expect(fresh.ledmap()).toEqual([1, 2, 3, -1, -1, -1])
  })

  it('repairs a sequence that does not match its segment instead of failing', () => {
    const file: ProjectFile = {
      version: 2, name: 'hand edited', ledCount: 6,
      segments: [{ id: 'a', label: 'A', color: '#f00', order: 0 }],
      leds: [null, 0, 0, 0, null, null],
      sequences: [[3, 99, 1, 1]], // a stranger, a repeat, and 2 missing
    }
    setActivePinia(createPinia())
    const fresh = useProjectStore()
    useFileIO().loadProjectFromData(file)
    const seq = fresh.sequenceOf('a')
    expect([...seq].sort((a, b) => a - b)).toEqual([1, 2, 3]) // every LED once, none dropped
    expect(seq.indexOf(3)).toBeLessThan(seq.indexOf(1)) // the saved order of what fit is kept
  })

  it('ignores malformed sequence entries', () => {
    const file = {
      version: 2, name: 'x', ledCount: 3,
      segments: [{ id: 'a', label: 'A', color: '#f00', order: 0 }, { id: 'b', label: 'B', color: '#0f0', order: 1 }],
      leds: [0, 0, 1],
      sequences: ['nope', [2.5]],
    } as unknown as ProjectFile
    expect(savedSequences(file)).toEqual({})
    setActivePinia(createPinia())
    const fresh = useProjectStore()
    useFileIO().loadProjectFromData(file)
    expect(fresh.sequenceOf('a')).toEqual([0, 1])
  })
})

describe('checkProjectVersion', () => {
  it('accepts versions 1 and 2', () => {
    expect(() => checkProjectVersion(1)).not.toThrow()
    expect(() => checkProjectVersion(2)).not.toThrow()
  })
  it('refuses a newer version with a clear message', () => {
    expect(() => checkProjectVersion(3)).toThrow(/newer version of WLED Builder/)
  })
  it('refuses a missing or invalid version', () => {
    for (const v of [undefined, null, 0, -1, 1.5, '2', NaN]) expect(() => checkProjectVersion(v)).toThrow(/no valid version/)
  })
})

describe('import round trip through the store', () => {
  it('a project exported as ledmap + segments imports back with the same order', async () => {
    const { buildProjectFile } = await import('@/utils/controllerImport')
    p.reverseSequence(red)
    p.moveInSequence(white, [6], 2) // [7, 8, 6]
    const { generateLedmap, generateSegmentConfig } = useExport()
    const map = generateLedmap()
    const segs = generateSegmentConfig()

    const { file } = buildProjectFile({ name: 'Cane', ledCount: 12, map, segments: segs })
    setActivePinia(createPinia())
    const fresh = useProjectStore()
    useFileIO().loadProjectFromData(file)
    expect(fresh.ledmap()).toEqual(map)
    expect(fresh.sortedSegments.map(s => fresh.sequenceOf(s.id))).toEqual([[3, 2, 1, 0], [7, 8, 6]])
  })
})
