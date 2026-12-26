<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="fixed inset-0 z-40 flex items-center justify-center bg-black/60"
      @click.self="emit('cancel')"
    >
      <div class="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-6 w-80 space-y-4">
        <h2 class="text-base font-semibold text-gray-100">New Project</h2>

        <div class="space-y-3">
          <div>
            <label class="text-xs text-gray-400 block mb-1">Project name</label>
            <input
              v-model="projectName"
              class="w-full bg-gray-800 text-gray-100 text-sm rounded px-3 py-1.5 border border-gray-700 outline-none focus:border-orange-500"
              placeholder="Untitled Project"
            />
          </div>
          <div>
            <label class="text-xs text-gray-400 block mb-1">LED count</label>
            <input
              ref="countInput"
              v-model.number="ledCount"
              type="number"
              min="1"
              max="99999"
              class="w-full bg-gray-800 text-gray-100 text-sm rounded px-3 py-1.5 border border-gray-700 outline-none focus:border-orange-500"
              placeholder="e.g. 500"
              @keydown.enter="confirm"
            />
          </div>
        </div>

        <div class="flex gap-2 pt-1">
          <button
            class="flex-1 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm rounded font-medium"
            @click="emit('cancel')"
          >Cancel</button>
          <button
            :disabled="!ledCount || ledCount < 1"
            class="flex-1 py-1.5 bg-orange-700 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm rounded font-medium"
            @click="confirm"
          >Create</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'

const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{
  (e: 'confirm', name: string, count: number): void
  (e: 'cancel'): void
}>()

const projectName = ref('Untitled Project')
const ledCount = ref<number | null>(null)
const countInput = ref<HTMLInputElement | null>(null)

watch(() => props.visible, v => {
  if (v) {
    projectName.value = 'Untitled Project'
    ledCount.value = null
    nextTick(() => countInput.value?.focus())
  }
})

function confirm() {
  if (!ledCount.value || ledCount.value < 1) return
  emit('confirm', projectName.value || 'Untitled Project', ledCount.value)
}
</script>
