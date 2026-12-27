<template>
  <div
    class="led-tile flex items-center justify-center rounded cursor-pointer select-none transition-transform hover:scale-110 shrink-0"
    :class="[
      isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-gray-950' : '',
      isRecent ? 'led-blink' : '',
      pinging ? 'led-ping' : '',
    ]"
    :style="{
      width: `${tileSize}px`,
      height: `${tileSize}px`,
      backgroundColor: bgColor,
      fontSize: `${Math.max(7, tileSize * 0.28)}px`,
    }"
    :title="`LED ${led.index}${segLabel ? ' — ' + segLabel : ' — unassigned'}`"
    @click="onClick"
    @animationend="pinging = false"
  >
    <span :class="textClass" class="font-mono leading-none pointer-events-none">
      {{ led.index }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, nextTick } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useSelectionStore } from '@/stores/selection'
import { useConnectionStore } from '@/stores/connection'
import { useLedFlash } from '@/composables/useLedFlash'
import { contrastClass } from '@/utils/color'
import type { Led } from '@/types'

const props = defineProps<{
  led: Led
  tileSize: number
}>()

const project = useProjectStore()
const selection = useSelectionStore()
const conn = useConnectionStore()
const { flashLed } = useLedFlash()

// Brief pulse on the tile itself, so a click always gives feedback.
const pinging = ref(false)
async function ping() {
  pinging.value = false
  await nextTick() // drop the class first so a rapid second click restarts it
  pinging.value = true
}

const segment = computed(() =>
  props.led.segmentId ? project.segments.find(s => s.id === props.led.segmentId) ?? null : null
)

const bgColor = computed(() => segment.value?.color ?? '#374151')
const textClass = computed(() => segment.value ? contrastClass(segment.value.color) : 'text-gray-400')
const segLabel = computed(() => segment.value?.label ?? null)
const isSelected = computed(() => selection.isSelected(props.led.index))
const isRecent = computed(() => project.recentlyMovedIndices.has(props.led.index))

function onClick(e: MouseEvent) {
  const idx = props.led.index
  ping()
  if (conn.flashOnClick && conn.isConnected()) flashLed(idx)
  if (e.shiftKey) {
    selection.extendRangeTo(idx)
  } else if (e.ctrlKey || e.metaKey) {
    selection.toggleIndex(idx)
  } else {
    selection.selectSingle(idx)
  }
}
</script>
