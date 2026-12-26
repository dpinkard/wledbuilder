<template>
  <div class="flex items-center gap-1.5 px-3 py-2 bg-gray-900 border-b border-gray-800 shrink-0 flex-wrap">
    <button
      :disabled="!selection.hasSelection || !selection.activeSegmentId"
      class="btn-primary"
      title="Assign selected to active segment (A)"
      @click="assign"
    >
      Assign →
    </button>
    <button
      :disabled="!selection.hasSelection"
      class="btn-secondary"
      title="Unassign selected LEDs"
      @click="unassign"
    >
      Unassign
    </button>

    <div class="w-px h-4 bg-gray-700 mx-0.5" />

    <button class="btn-secondary" @click="selectAll">All</button>
    <button class="btn-secondary" @click="invert">Invert</button>
    <button class="btn-secondary" @click="selection.clearSelection()">Clear</button>
    <button class="btn-secondary" @click="selectUnassigned">Unassigned</button>

    <div class="w-px h-4 bg-gray-700 mx-0.5" />

    <select
      v-model="filterValue"
      class="bg-gray-800 text-gray-200 text-xs rounded px-2 py-1 border border-gray-700 outline-none focus:border-orange-500"
    >
      <option value="">All LEDs</option>
      <option v-for="seg in project.sortedSegments" :key="seg.id" :value="seg.id">
        {{ seg.label }}
      </option>
      <option value="__unassigned__">Unassigned only</option>
    </select>

    <div class="flex-1" />

    <span v-if="selection.selectionCount > 0" class="text-xs text-gray-500">
      {{ selection.selectionCount }} selected
    </span>
    <span v-if="activeSegment" class="text-xs font-medium px-2 py-0.5 rounded" :style="{ backgroundColor: activeSegment.color + '33', color: activeSegment.color }">
      {{ activeSegment.label }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useSelectionStore } from '@/stores/selection'

const filterValue = defineModel<string>({ default: '' })

const project = useProjectStore()
const selection = useSelectionStore()

const activeSegment = computed(() =>
  selection.activeSegmentId
    ? project.segments.find(s => s.id === selection.activeSegmentId) ?? null
    : null
)

function assign() {
  if (!selection.activeSegmentId || !selection.hasSelection) return
  project.assignLeds([...selection.selectedIndices], selection.activeSegmentId)
  selection.clearSelection()
}

function unassign() {
  if (!selection.hasSelection) return
  project.unassignLeds([...selection.selectedIndices])
  selection.clearSelection()
}

function selectAll() {
  selection.selectAll(project.leds.map(l => l.index))
}

function invert() {
  selection.invertSelection(project.leds.map(l => l.index))
}

function selectUnassigned() {
  selection.selectAll(project.leds.filter(l => l.segmentId === null).map(l => l.index))
}
</script>

<style scoped>
.btn-primary {
  @apply px-2 py-1 bg-orange-700 hover:bg-orange-600 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs rounded font-medium transition-colors;
}
.btn-secondary {
  @apply px-2 py-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs rounded font-medium transition-colors;
}
</style>
