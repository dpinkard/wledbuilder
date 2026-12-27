import { v4 as uuidv4 } from 'uuid'
import type { ProjectFile, Segment } from '../types.ts'
import { rgbToHex, nextPresetColor } from './color.ts'
import { isPhysicalOrder } from './sequence.ts'
import { PROJECT_FILE_VERSION } from './projectFile.ts'

/** A segment as WLED reports it (state or preset). Only the fields we use. */
export interface RemoteSegment {
  id?: number
  n?: string
  start?: number
  stop?: number
  col?: number[][]
}

/** One place segments can be read from: the live state or a stored preset. */
export interface SegmentSource {
  key: string            // "live" or the preset id
  label: string
  segments: RemoteSegment[]
  ledmap?: number        // ledmap slot the preset applies, if it sets one
}

export interface ImportStats {
  segments: number       // segments in the resulting project
  assigned: number       // LEDs placed into a segment
  ledCount: number
  skipped: number        // segments ignored (empty, "Unused", or fully overwritten)
  outOfRange: number     // map entries that pointed outside the strip
  reordered: number      // segments whose LEDs are not in physical order
}

const isUsable = (s: RemoteSegment) =>
  typeof s.stop === 'number' && s.stop > (s.start ?? 0)

/** Preset id → sources that contain at least one real segment. */
export function presetSources(presets: Record<string, any> | null | undefined): SegmentSource[] {
  const out: SegmentSource[] = []
  for (const key of Object.keys(presets ?? {})) {
    const p = presets![key]
    if (!p || !Array.isArray(p.seg)) continue
    const segs = (p.seg as RemoteSegment[]).filter(isUsable)
    if (segs.length === 0) continue
    out.push({
      key,
      label: `${key}: ${p.n || '(unnamed)'}`,
      segments: segs,
      ledmap: typeof p.ledmap === 'number' ? p.ledmap : undefined,
    })
  }
  return out.sort((a, b) => Number(a.key) - Number(b.key))
}

function colorOf(s: RemoteSegment): string {
  const c = s.col?.[0]
  if (c && (c[0] || c[1] || c[2])) return rgbToHex(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0)
  return nextPresetColor()
}

/**
 * Rebuild a project from what the controller stores.
 *
 * WLED segments are ranges on the *logical* strip. A ledmap says logical
 * position i shows physical LED map[i] (-1 = unused slot). So a segment
 * [start, stop) owns physical LEDs map[start..stop). With no map, logical
 * and physical positions are the same.
 *
 * LEDs no segment covers stay unassigned, which round-trips with the
 * trailing "Unused" segment this app exports.
 *
 * The order the map gives is kept: each segment's sequence is its LEDs in
 * map order, minus -1 slots, out-of-range entries and LEDs a later
 * overlapping segment took over. Without a map that is physical order.
 */
export function buildProjectFile(opts: {
  name: string
  ledCount: number
  map: number[] | null
  segments: RemoteSegment[]
}): { file: ProjectFile; stats: ImportStats } {
  const { ledCount, map } = opts
  const logicalLength = map ? map.length : ledCount

  const usable = opts.segments
    .filter(isUsable)
    .filter(s => (s.n ?? '').trim() !== 'Unused')
    .map((s, i) => ({ s, i }))
    .sort((a, b) => (a.s.start ?? 0) - (b.s.start ?? 0) || a.i - b.i)
    .map(x => x.s)

  let skipped = opts.segments.length - usable.length
  let outOfRange = 0

  const owner: (number | null)[] = Array(ledCount).fill(null)
  usable.forEach((s, k) => {
    const from = Math.max(0, s.start ?? 0)
    const to = Math.min(logicalLength, s.stop as number)
    for (let i = from; i < to; i++) {
      const p = map ? map[i] : i
      if (p === undefined || p < 0) continue          // WLED's "no pixel here"
      if (p >= ledCount) { outOfRange++; continue }
      owner[p] = k                                    // later segment wins on overlap
    }
  })

  // Each segment's LEDs in the order the walk visits them (first visit wins)
  const walked: number[][] = usable.map(() => [])
  const placed = new Set<number>()
  usable.forEach((s, k) => {
    const from = Math.max(0, s.start ?? 0)
    const to = Math.min(logicalLength, s.stop as number)
    for (let i = from; i < to; i++) {
      const p = map ? map[i] : i
      if (p === undefined || p < 0 || p >= ledCount) continue
      if (owner[p] === k && !placed.has(p)) { placed.add(p); walked[k].push(p) }
    }
  })

  // Drop segments that ended up with no LEDs (fully overwritten), then renumber.
  const used = new Set<number>()
  owner.forEach(o => { if (o !== null) used.add(o) })
  const remap = new Map<number, number>()
  const segments: Segment[] = []
  const sequences: number[][] = []
  usable.forEach((s, k) => {
    if (!used.has(k)) { skipped++; return }
    remap.set(k, segments.length)
    sequences.push(walked[k])
    segments.push({
      id: uuidv4(),
      label: (s.n ?? '').trim() || `Segment ${(s.id ?? k) + 1}`,
      color: colorOf(s),
      order: segments.length,
    })
  })
  const leds = owner.map(o => (o === null ? null : remap.get(o) ?? null))

  return {
    file: { version: PROJECT_FILE_VERSION, name: opts.name, ledCount, segments, leds, sequences },
    stats: {
      segments: segments.length,
      assigned: leds.filter(l => l !== null).length,
      ledCount,
      skipped,
      outOfRange,
      reordered: sequences.filter(seq => !isPhysicalOrder(seq)).length,
    },
  }
}
