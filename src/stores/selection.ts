import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useSelectionStore = defineStore('selection', () => {
  const selectedIndices = ref<Set<number>>(new Set())
  const anchorIndex = ref<number | null>(null)
  const activeSegmentId = ref<string | null>(null)

  const selectionCount = computed(() => selectedIndices.value.size)
  const hasSelection = computed(() => selectedIndices.value.size > 0)

  function selectSingle(index: number) {
    selectedIndices.value = new Set([index])
    anchorIndex.value = index
  }

  function selectRange(start: number, end: number) {
    const lo = Math.min(start, end)
    const hi = Math.max(start, end)
    const newSet = new Set<number>()
    for (let i = lo; i <= hi; i++) newSet.add(i)
    selectedIndices.value = newSet
  }

  function extendRangeTo(index: number) {
    if (anchorIndex.value === null) {
      selectSingle(index)
      return
    }
    selectRange(anchorIndex.value, index)
  }

  function toggleIndex(index: number) {
    const next = new Set(selectedIndices.value)
    if (next.has(index)) next.delete(index)
    else next.add(index)
    selectedIndices.value = next
    anchorIndex.value = index
  }

  function selectAll(indices: number[]) {
    selectedIndices.value = new Set(indices)
    anchorIndex.value = null
  }

  function invertSelection(allIndices: number[]) {
    const next = new Set<number>()
    allIndices.forEach(i => { if (!selectedIndices.value.has(i)) next.add(i) })
    selectedIndices.value = next
    anchorIndex.value = null
  }

  function clearSelection() {
    selectedIndices.value = new Set()
    anchorIndex.value = null
  }

  function setActiveSegment(id: string | null) {
    activeSegmentId.value = id
  }

  function isSelected(index: number): boolean {
    return selectedIndices.value.has(index)
  }

  return {
    selectedIndices,
    anchorIndex,
    activeSegmentId,
    selectionCount,
    hasSelection,
    selectSingle,
    selectRange,
    extendRangeTo,
    toggleIndex,
    selectAll,
    invertSelection,
    clearSelection,
    setActiveSegment,
    isSelected,
  }
})
