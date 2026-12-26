<template>
  <div
    ref="containerRef"
    class="flex-1 overflow-auto p-3 bg-gray-950"
    @click.self="selection.clearSelection()"
  >
    <div v-if="project.ledCount === 0" class="flex items-center justify-center h-full">
      <div class="text-center text-gray-600 text-sm space-y-2">
        <div class="text-3xl">💡</div>
        <div>Create a new project or load a file to get started.</div>
        <div class="text-xs text-gray-700">Use <strong class="text-gray-500">+ New</strong> in the toolbar above.</div>
      </div>
    </div>

    <template v-else>
      <div
        v-for="(row, rowIdx) in rows"
        :key="rowIdx"
        class="flex gap-1 mb-1"
      >
        <LedTile
          v-for="led in row"
          :key="led.index"
          :led="led"
          :tile-size="tileSize"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useSelectionStore } from '@/stores/selection'
import LedTile from './LedTile.vue'
import type { Led } from '@/types'

const props = defineProps<{ filterSegmentId: string }>()

const project = useProjectStore()
const selection = useSelectionStore()

const containerRef = ref<HTMLElement | null>(null)
const containerWidth = ref(800)

const tileSize = computed(() => {
  if (containerWidth.value < 500) return 28
  if (containerWidth.value < 800) return 32
  return 36
})

const TILE_GAP = 4

const tilesPerRow = computed(() =>
  Math.max(1, Math.floor((containerWidth.value - 24) / (tileSize.value + TILE_GAP)))
)

const filteredLeds = computed((): Led[] => {
  if (!props.filterSegmentId) return project.leds
  if (props.filterSegmentId === '__unassigned__')
    return project.leds.filter(l => l.segmentId === null)
  return project.leds.filter(l => l.segmentId === props.filterSegmentId)
})

const rows = computed((): Led[][] => {
  const result: Led[][] = []
  const leds = filteredLeds.value
  const perRow = tilesPerRow.value
  for (let i = 0; i < leds.length; i += perRow) {
    result.push(leds.slice(i, i + perRow))
  }
  return result
})

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  if (containerRef.value) {
    containerWidth.value = containerRef.value.clientWidth
    resizeObserver = new ResizeObserver(entries => {
      containerWidth.value = entries[0].contentRect.width
    })
    resizeObserver.observe(containerRef.value)
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
})
</script>
