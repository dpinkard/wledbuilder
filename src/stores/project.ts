import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import type { Led, Segment } from '@/types'
import {
  placeMany, removeLeds, reconcile, isPhysicalOrder, moveBlock, nudge, reverse, reverseRun, sortPhysical, buildMap,
} from '@/utils/sequence'

const MAX_UNDO = 50

function makeLeds(count: number): Led[] {
  return Array.from({ length: count }, (_, i) => ({ index: i, segmentId: null }))
}

export const useProjectStore = defineStore('project', () => {
  const name = ref('Untitled Project')
  const ledCount = ref(0)
  const leds = ref<Led[]>([])
  const segments = ref<Segment[]>([])
  const isDirty = ref(false)
  const recentlyMovedIndices = ref<Set<number>>(new Set())
  // One ordered list of physical LEDs per segment: the order they take in the ledmap.
  // Membership is still leds[i].segmentId; this adds the order.
  const sequences = ref<Record<string, number[]>>({})

  // Undo / redo
  const undoStack = ref<string[]>([])
  const redoStack = ref<string[]>([])

  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)

  function snapshotLeds(): string {
    return JSON.stringify({ a: leds.value.map(l => l.segmentId), s: sequences.value })
  }

  function pushUndo() {
    undoStack.value.push(snapshotLeds())
    if (undoStack.value.length > MAX_UNDO) undoStack.value.shift()
    redoStack.value = []
  }

  function restoreSnapshot(snapshot: string) {
    const snap: { a: (string | null)[]; s: Record<string, number[]> } = JSON.parse(snapshot)
    snap.a.forEach((id, i) => {
      if (leds.value[i]) leds.value[i].segmentId = id
    })
    const known = new Set(segments.value.map(s => s.id))
    sequences.value = Object.fromEntries(Object.entries(snap.s).filter(([id]) => known.has(id)))
  }

  function undo() {
    if (!canUndo.value) return
    redoStack.value.push(snapshotLeds())
    const snap = undoStack.value.pop()!
    restoreSnapshot(snap)
    recentlyMovedIndices.value = new Set()
    isDirty.value = true
  }

  function redo() {
    if (!canRedo.value) return
    undoStack.value.push(snapshotLeds())
    const snap = redoStack.value.pop()!
    restoreSnapshot(snap)
    recentlyMovedIndices.value = new Set()
    isDirty.value = true
  }

  function initProject(count: number, projectName = 'Untitled Project') {
    name.value = projectName
    ledCount.value = count
    leds.value = makeLeds(count)
    segments.value = []
    sequences.value = {}
    undoStack.value = []
    redoStack.value = []
    recentlyMovedIndices.value = new Set()
    isDirty.value = false
  }

  function addSegment(label: string, color: string): Segment {
    const seg: Segment = {
      id: uuidv4(),
      label,
      color,
      order: segments.value.length,
    }
    segments.value.push(seg)
    sequences.value[seg.id] = []
    isDirty.value = true
    return seg
  }

  function renameSegment(id: string, label: string) {
    const seg = segments.value.find(s => s.id === id)
    if (seg) { seg.label = label; isDirty.value = true }
  }

  function updateSegmentColor(id: string, color: string) {
    const seg = segments.value.find(s => s.id === id)
    if (seg) { seg.color = color; isDirty.value = true }
  }

  function deleteSegment(id: string) {
    leds.value.forEach(l => { if (l.segmentId === id) l.segmentId = null })
    delete sequences.value[id]
    segments.value = segments.value.filter(s => s.id !== id)
    segments.value.forEach((s, i) => { s.order = i })
    isDirty.value = true
  }

  function reorderSegments(newOrder: Segment[]) {
    newOrder.forEach((s, i) => { s.order = i })
    segments.value = newOrder
    isDirty.value = true
  }

  function assignLeds(indices: number[], segmentId: string | null) {
    pushUndo()
    const wanted = [...new Set(indices)].filter(i => leds.value[i] !== undefined)

    // Sequences before the change, for every segment this touches
    const touched = new Set<string>()
    if (segmentId) touched.add(segmentId)
    wanted.forEach(i => { const old = leds.value[i].segmentId; if (old) touched.add(old) })
    const before = new Map([...touched].map(id => [id, sequenceOf(id)]))

    const leaving = new Map<string, number[]>() // old segment -> LEDs leaving it
    const arriving: number[] = []                // LEDs new to the target
    const moved = new Set<number>()
    wanted.forEach(i => {
      const led = leds.value[i]
      moved.add(i)
      if (led.segmentId === segmentId) return
      if (led.segmentId) {
        const list = leaving.get(led.segmentId) ?? []
        list.push(i)
        leaving.set(led.segmentId, list)
      }
      led.segmentId = segmentId
      if (segmentId) arriving.push(i)
    })

    // Leavers drop out of their sequence; arrivals are placed next to their anchor
    leaving.forEach((list, id) => { sequences.value[id] = removeLeds(before.get(id)!, list) })
    if (segmentId) sequences.value[segmentId] = placeMany(before.get(segmentId)!, arriving)
    recentlyMovedIndices.value = moved
    isDirty.value = true

    setTimeout(() => {
      recentlyMovedIndices.value = new Set()
    }, 3000)
  }

  function unassignLeds(indices: number[]) {
    assignLeds(indices, null)
  }

  const sortedSegments = computed(() =>
    [...segments.value].sort((a, b) => a.order - b.order)
  )

  const assignedCount = computed(() =>
    leds.value.filter(l => l.segmentId !== null).length
  )

  const unassignedCount = computed(() =>
    leds.value.filter(l => l.segmentId === null).length
  )

  function ledCountForSegment(segmentId: string): number {
    return leds.value.filter(l => l.segmentId === segmentId).length
  }

  /** Physical LEDs of a segment, ascending. */
  function membersOf(segmentId: string): number[] {
    return leds.value.filter(l => l.segmentId === segmentId).map(l => l.index)
  }

  /** A segment's LEDs in ledmap order, always consistent with its real members. */
  function sequenceOf(segmentId: string): number[] {
    return reconcile(sequences.value[segmentId], membersOf(segmentId))
  }

  /** True when the segment is not in ascending physical order. */
  function isReordered(segmentId: string): boolean {
    return !isPhysicalOrder(sequenceOf(segmentId))
  }

  /** Where a segment starts in the ledmap: the LEDs of the segments before it. */
  function mapStartOf(segmentId: string): number {
    let start = 0
    for (const s of sortedSegments.value) {
      if (s.id === segmentId) return start
      start += ledCountForSegment(s.id)
    }
    return start
  }

  /** The ledmap: every segment's sequence in order, then -1 for each unassigned LED. */
  function ledmap(): number[] {
    return buildMap(sortedSegments.value.map(s => s.id), sequenceOf, unassignedCount.value)
  }

  /**
   * Make every segment's sequence match its members. A saved sequence is kept
   * where it fits; a segment without one starts in physical order.
   * Used after loading a project or importing from a controller.
   */
  function rebuildSequences(saved: Record<string, number[]> = {}) {
    const next: Record<string, number[]> = {}
    segments.value.forEach(s => { next[s.id] = reconcile(saved[s.id], membersOf(s.id)) })
    sequences.value = next
  }

  /** Store a new sequence as one undoable step. Does nothing if it is unchanged. */
  function commitSequence(segmentId: string, next: number[]) {
    const current = sequenceOf(segmentId)
    if (next.length === current.length && next.every((v, i) => v === current[i])) return false
    pushUndo()
    sequences.value[segmentId] = next
    isDirty.value = true
    return true
  }

  function moveInSequence(segmentId: string, selected: Iterable<number>, to: number) {
    return commitSequence(segmentId, moveBlock(sequenceOf(segmentId), selected, to))
  }

  function nudgeInSequence(segmentId: string, selected: Iterable<number>, delta: number) {
    return commitSequence(segmentId, nudge(sequenceOf(segmentId), selected, delta))
  }

  function reverseSequence(segmentId: string) {
    return commitSequence(segmentId, reverse(sequenceOf(segmentId)))
  }

  /** Reverse only the selected LEDs. Returns false if they are not one contiguous run. */
  function reverseRunInSequence(segmentId: string, selected: Iterable<number>) {
    const next = reverseRun(sequenceOf(segmentId), selected)
    return next === null ? false : commitSequence(segmentId, next)
  }

  function restorePhysicalOrder(segmentId: string) {
    return commitSequence(segmentId, sortPhysical(sequenceOf(segmentId)))
  }

  return {
    name,
    ledCount,
    leds,
    segments,
    isDirty,
    recentlyMovedIndices,
    sequences,
    canUndo,
    canRedo,
    sortedSegments,
    assignedCount,
    unassignedCount,
    initProject,
    addSegment,
    renameSegment,
    updateSegmentColor,
    deleteSegment,
    reorderSegments,
    assignLeds,
    unassignLeds,
    ledCountForSegment,
    membersOf,
    sequenceOf,
    isReordered,
    mapStartOf,
    ledmap,
    rebuildSequences,
    moveInSequence,
    nudgeInSequence,
    reverseSequence,
    reverseRunInSequence,
    restorePhysicalOrder,
    undo,
    redo,
  }
})
