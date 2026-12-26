<template>
  <div class="px-3 py-2 bg-gray-900 border-t border-gray-800 text-xs text-gray-400 shrink-0">
    <div class="flex justify-between">
      <span>Assigned</span>
      <span class="text-gray-200 font-medium">{{ project.assignedCount }} / {{ project.ledCount }}</span>
    </div>
    <div class="mt-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
      <div
        class="h-full bg-orange-500 rounded-full transition-all duration-200"
        :style="{ width: `${pct}%` }"
      />
    </div>
    <div v-if="project.unassignedCount > 0" class="flex justify-between mt-1">
      <span>Unassigned</span>
      <span class="text-yellow-400 font-medium">{{ project.unassignedCount }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useProjectStore } from '@/stores/project'

const project = useProjectStore()
const pct = computed(() =>
  project.ledCount > 0 ? (project.assignedCount / project.ledCount) * 100 : 0
)
</script>
