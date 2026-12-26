<template>
  <aside class="flex flex-col bg-gray-950 border-r border-gray-800 w-56 shrink-0 overflow-hidden">
    <div class="px-3 py-2 border-b border-gray-800 text-xs font-semibold text-gray-500 uppercase tracking-wider shrink-0">
      Segments
    </div>

    <div class="flex-1 overflow-y-auto py-1" @dragover.prevent @drop="dragId = null">
      <div
        v-for="seg in project.sortedSegments"
        :key="seg.id"
        draggable="true"
        @dragstart="dragId = seg.id"
        @dragover.prevent="dragOverId = seg.id"
        @drop.stop="onDropOn(seg.id)"
      >
        <div
          v-if="dragOverId === seg.id && dragId !== seg.id"
          class="h-0.5 bg-orange-500 mx-3 rounded"
        />
        <SegmentItem
          :segment="seg"
          :is-active="selection.activeSegmentId === seg.id"
          :led-count="project.ledCountForSegment(seg.id)"
          @activate="activateSegment(seg.id)"
          @delete="confirmDelete(seg.id)"
        />
      </div>

      <div v-if="project.segments.length === 0" class="text-center text-gray-600 text-xs px-4 py-8 leading-relaxed">
        No segments yet.<br/>Add one below to start assigning LEDs.
      </div>
    </div>

    <!-- Add segment form -->
    <div class="shrink-0 px-3 py-2 border-t border-gray-800 space-y-2">
      <div class="flex gap-2 items-center">
        <div class="relative shrink-0 w-6 h-6">
          <div
            class="w-6 h-6 rounded cursor-pointer border border-gray-600"
            :style="{ backgroundColor: newColor }"
            @click="colorPickerRef?.click()"
          />
          <input
            ref="colorPickerRef"
            type="color"
            :value="newColor"
            class="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
            @input="newColor = ($event.target as HTMLInputElement).value"
          />
        </div>
        <input
          v-model="newLabel"
          placeholder="Segment name…"
          class="flex-1 bg-gray-800 text-gray-100 text-sm rounded px-2 py-1 border border-gray-700 outline-none focus:border-orange-500 placeholder-gray-600"
          @keydown.enter="addSegment"
        />
      </div>
      <button
        class="w-full bg-orange-700 hover:bg-orange-600 text-white text-xs font-medium py-1.5 rounded transition-colors"
        @click="addSegment"
      >
        + Add Segment
      </button>
    </div>

    <AssignedCounter />
  </aside>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useSelectionStore } from '@/stores/selection'
import { nextPresetColor } from '@/utils/color'
import SegmentItem from './SegmentItem.vue'
import AssignedCounter from './AssignedCounter.vue'

const project = useProjectStore()
const selection = useSelectionStore()

const newLabel = ref('')
const newColor = ref(nextPresetColor())
const colorPickerRef = ref<HTMLInputElement | null>(null)

function addSegment() {
  const label = newLabel.value.trim() || `Segment ${project.segments.length + 1}`
  const seg = project.addSegment(label, newColor.value)
  selection.setActiveSegment(seg.id)
  newLabel.value = ''
  newColor.value = nextPresetColor()
}

function activateSegment(id: string) {
  selection.setActiveSegment(id)
}

function confirmDelete(id: string) {
  const seg = project.segments.find(s => s.id === id)
  const label = seg?.label ?? 'this segment'
  if (confirm(`Delete "${label}"? All assigned LEDs will be unassigned.`)) {
    if (selection.activeSegmentId === id) selection.setActiveSegment(null)
    project.deleteSegment(id)
  }
}

const dragId = ref<string | null>(null)
const dragOverId = ref<string | null>(null)

function onDropOn(targetId: string) {
  if (!dragId.value || dragId.value === targetId) {
    dragId.value = null
    dragOverId.value = null
    return
  }
  const segs = [...project.sortedSegments]
  const fromIdx = segs.findIndex(s => s.id === dragId.value)
  const toIdx = segs.findIndex(s => s.id === targetId)
  if (fromIdx !== -1 && toIdx !== -1) {
    const [moved] = segs.splice(fromIdx, 1)
    segs.splice(toIdx, 0, moved)
    project.reorderSegments(segs)
  }
  dragId.value = null
  dragOverId.value = null
}
</script>
