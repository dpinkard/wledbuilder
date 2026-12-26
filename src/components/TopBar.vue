<template>
  <header class="flex items-center gap-3 px-4 py-2 bg-gray-900 border-b border-gray-800 shrink-0 select-none">
    <div class="flex items-center gap-2 mr-2">
      <svg class="w-6 h-6" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="14" fill="#f97316"/>
        <circle cx="16" cy="16" r="6" fill="white"/>
      </svg>
      <span class="text-orange-400 font-bold tracking-wide text-sm">WLED Builder</span>
    </div>

    <!-- Project name -->
    <div v-if="!editingName" class="flex items-center gap-1 cursor-pointer group" @dblclick="startEditName">
      <span class="text-gray-200 font-medium text-sm">{{ project.name }}</span>
      <span v-if="project.isDirty" class="text-orange-400 text-xs ml-1" title="Unsaved changes">●</span>
    </div>
    <input
      v-else
      ref="nameInput"
      v-model="nameValue"
      class="bg-gray-800 text-gray-100 text-sm rounded px-2 py-0.5 border border-orange-500 outline-none"
      @blur="commitName"
      @keydown.enter="commitName"
      @keydown.escape="cancelName"
    />

    <div class="flex-1" />

    <div class="flex items-center gap-1">
      <button
        :disabled="!project.canUndo"
        title="Undo (Ctrl+Z)"
        class="topbar-btn"
        @click="project.undo()"
      >↩ Undo</button>
      <button
        :disabled="!project.canRedo"
        title="Redo (Ctrl+Shift+Z)"
        class="topbar-btn"
        @click="project.redo()"
      >↪ Redo</button>
      <div class="w-px h-5 bg-gray-700 mx-1" />
      <button class="topbar-btn" title="New project" @click="emit('new')">+ New</button>
      <button class="topbar-btn" title="Load project or import ledmap" @click="emit('load')">⬆ Load</button>
      <button class="topbar-btn-primary" title="Save project (Ctrl+S)" @click="emit('save')">⬇ Save</button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { useProjectStore } from '@/stores/project'

const emit = defineEmits<{
  (e: 'new'): void
  (e: 'load'): void
  (e: 'save'): void
}>()

const project = useProjectStore()
const editingName = ref(false)
const nameValue = ref('')
const nameInput = ref<HTMLInputElement | null>(null)

function startEditName() {
  nameValue.value = project.name
  editingName.value = true
  nextTick(() => nameInput.value?.select())
}

function commitName() {
  if (nameValue.value.trim()) {
    project.name = nameValue.value.trim()
    project.isDirty = true
  }
  editingName.value = false
}

function cancelName() {
  editingName.value = false
}
</script>

<style scoped>
.topbar-btn {
  @apply px-2 py-1 rounded text-xs font-medium bg-gray-800 hover:bg-gray-700 text-gray-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed;
}
.topbar-btn-primary {
  @apply px-2 py-1 rounded text-xs font-medium bg-orange-700 hover:bg-orange-600 text-white transition-colors;
}
</style>
