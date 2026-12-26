import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import type { Led, Segment } from '@/types'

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

  // Undo / redo
  const undoStack = ref<string[]>([])
  const redoStack = ref<string[]>([])

  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)

  function snapshotLeds(): string {
    return JSON.stringify(leds.value.map(l => l.segmentId))
  }

  function pushUndo() {
    undoStack.value.push(snapshotLeds())
    if (undoStack.value.length > MAX_UNDO) undoStack.value.shift()
    redoStack.value = []
  }

  function restoreSnapshot(snapshot: string) {
    const ids: (string | null)[] = JSON.parse(snapshot)
    ids.forEach((id, i) => {
      if (leds.value[i]) leds.value[i].segmentId = id
    })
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
    const moved = new Set<number>()
    indices.forEach(i => {
      if (leds.value[i] !== undefined) {
        leds.value[i].segmentId = segmentId
        moved.add(i)
      }
    })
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

  return {
    name,
    ledCount,
    leds,
    segments,
    isDirty,
    recentlyMovedIndices,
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
    undo,
    redo,
  }
})
