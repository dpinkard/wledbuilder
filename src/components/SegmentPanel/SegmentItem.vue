<template>
  <div
    class="flex items-center gap-2 px-3 py-2 cursor-pointer select-none rounded-md mx-1 transition-colors group"
    :class="isActive ? 'bg-gray-700 ring-1 ring-orange-500' : 'hover:bg-gray-800'"
    @click="emit('activate')"
  >
    <!-- Color swatch + hidden picker -->
    <div class="relative shrink-0 w-5 h-5">
      <div
        class="w-5 h-5 rounded-full border-2 border-gray-600"
        :style="{ backgroundColor: segment.color }"
        :title="'Click to change color'"
        @click.stop="colorInput?.click()"
      />
      <input
        ref="colorInput"
        type="color"
        :value="segment.color"
        class="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
        @input="onColorChange"
        @click.stop
      />
    </div>

    <!-- Label -->
    <div class="flex-1 min-w-0" @dblclick.stop="startEdit">
      <span v-if="!editing" class="text-sm text-gray-200 truncate block">{{ segment.label }}</span>
      <input
        v-else
        ref="labelInput"
        v-model="editValue"
        class="w-full bg-gray-900 text-gray-100 text-sm rounded px-1 border border-orange-500 outline-none"
        @blur="commitEdit"
        @keydown.enter="commitEdit"
        @keydown.escape="cancelEdit"
        @click.stop
      />
    </div>

    <!-- LED count -->
    <span class="text-xs text-gray-500 shrink-0">{{ ledCount }}</span>

    <!-- Delete -->
    <button
      class="shrink-0 text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity text-base leading-none"
      title="Delete segment"
      @click.stop="emit('delete')"
    >×</button>

    <!-- Active dot -->
    <div v-if="isActive" class="shrink-0 w-1.5 h-1.5 rounded-full bg-orange-400" />
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { useProjectStore } from '@/stores/project'
import type { Segment } from '@/types'

const props = defineProps<{
  segment: Segment
  isActive: boolean
  ledCount: number
}>()

const emit = defineEmits<{
  (e: 'activate'): void
  (e: 'delete'): void
}>()

const project = useProjectStore()
const editing = ref(false)
const editValue = ref('')
const labelInput = ref<HTMLInputElement | null>(null)
const colorInput = ref<HTMLInputElement | null>(null)

function onColorChange(e: Event) {
  project.updateSegmentColor(props.segment.id, (e.target as HTMLInputElement).value)
}

function startEdit() {
  editValue.value = props.segment.label
  editing.value = true
  nextTick(() => labelInput.value?.select())
}

function commitEdit() {
  if (editValue.value.trim()) {
    project.renameSegment(props.segment.id, editValue.value.trim())
  }
  editing.value = false
}

function cancelEdit() {
  editing.value = false
}
</script>
