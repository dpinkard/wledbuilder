import { useProjectStore } from '@/stores/project'
import type { WledSegmentConfig, WledStatePayload, ProjectFile } from '@/types'

export function useExport() {
  const project = useProjectStore()

  function generateLedmap(): number[] {
    const result: number[] = []
    for (const seg of project.sortedSegments) {
      project.leds
        .filter(l => l.segmentId === seg.id)
        .sort((a, b) => a.index - b.index)
        .forEach(l => result.push(l.index))
    }
    // Unassigned LEDs become -1, WLED's "no pixel here" entry. They go last, one per
    // unassigned LED, so the map keeps one slot per LED and segments stay contiguous.
    // Those LEDs are never referenced, so they are never lit.
    for (let i = 0; i < project.unassignedCount; i++) result.push(-1)
    return result
  }

  /** WLED ledmap file contents: {"map":[...]} */
  function generateLedmapFile(): { map: number[] } {
    return { map: generateLedmap() }
  }

  function generateSegmentConfig(): WledSegmentConfig[] {
    const segs: WledSegmentConfig[] = []
    let cursor = 0
    let id = 0

    for (const seg of project.sortedSegments) {
      const count = project.ledCountForSegment(seg.id)
      if (count === 0) continue
      segs.push({
        id: id++,
        start: cursor,
        stop: cursor + count,
        len: count,
        grp: 1,
        spc: 0,
        n: seg.label,
      })
      cursor += count
    }

    const unassigned = project.unassignedCount
    if (unassigned > 0) {
      segs.push({
        id: id++,
        start: cursor,
        stop: cursor + unassigned,
        len: unassigned,
        grp: 1,
        spc: 0,
        n: 'Unused',
      })
    }

    return segs
  }

  function generatePreset(slot = 1, ledmapSlot = 1): Record<string, unknown> {
    return {
      [slot]: {
        n: project.name,
        on: true,
        bri: 128,
        ledmap: ledmapSlot,
        seg: generateSegmentConfig(),
      },
    }
  }

  function generateProjectFile(): ProjectFile {
    const segIndexMap = new Map<string, number>()
    project.sortedSegments.forEach((s, i) => segIndexMap.set(s.id, i))

    const compactLeds = project.leds.map(l =>
      l.segmentId !== null ? (segIndexMap.get(l.segmentId) ?? null) : null
    )

    return {
      version: 1,
      name: project.name,
      ledCount: project.ledCount,
      segments: [...project.sortedSegments],
      leds: compactLeds,
    }
  }

  function generatePreviewState(recentSegmentIds: Set<string>): WledStatePayload {
    const seg: WledSegmentConfig[] = []
    let cursor = 0
    let id = 0

    for (const s of project.sortedSegments) {
      const count = project.ledCountForSegment(s.id)
      if (count === 0) continue
      const hex = s.color.replace('#', '')
      const r = parseInt(hex.substring(0, 2), 16)
      const g = parseInt(hex.substring(2, 4), 16)
      const b = parseInt(hex.substring(4, 6), 16)
      const isRecent = recentSegmentIds.has(s.id)
      seg.push({
        id: id++,
        start: cursor,
        stop: cursor + count,
        n: s.label,
        col: [[r, g, b], [0, 0, 0], [0, 0, 0]],
        fx: isRecent ? 1 : 0,
        on: true,
        bri: isRecent ? 255 : 200,
      })
      cursor += count
    }

    const unassigned = project.unassignedCount
    if (unassigned > 0) {
      seg.push({
        id: id++,
        start: cursor,
        stop: cursor + unassigned,
        n: 'Unused',
        col: [[20, 20, 20], [0, 0, 0], [0, 0, 0]],
        fx: 0,
        on: true,
        bri: 50,
      })
    }

    return { on: true, bri: 200, seg }
  }

  return {
    generateLedmap,
    generateLedmapFile,
    generateSegmentConfig,
    generatePreset,
    generateProjectFile,
    generatePreviewState,
  }
}
