<template>
  <div
    class="seq-tile relative flex flex-col items-center justify-center gap-0.5 rounded cursor-grab select-none shrink-0"
    :class="[
      selected ? 'ring-2 ring-white ring-offset-1 ring-offset-gray-950' : '',
      faded ? 'opacity-40' : '',
      active ? 'outline outline-2 outline-dashed outline-orange-400 outline-offset-2' : '',
      pinging ? 'led-ping' : '',
    ]"
    :style="{ width: `${size}px`, height: `${size}px`, backgroundColor: color }"
    :title="`Position ${position} in the segment. Physical LED ${led}.`"
    role="option"
    :aria-selected="selected"
    :aria-posinset="position"
    :aria-setsize="setSize"
    :aria-label="`Position ${position}, LED ${led}${selected ? ', selected' : ''}`"
    draggable="true"
    @animationend="pinging = false"
    @click="onClick"
  >
    <span class="text-[9px] leading-none font-mono opacity-70 pointer-events-none" :class="textClass">{{ position }}</span>
    <span class="text-xs leading-none font-mono font-semibold pointer-events-none" :class="textClass">{{ led }}</span>
    <span v-if="markBefore" class="absolute -left-[3px] top-0 bottom-0 w-[3px] rounded bg-orange-400 pointer-events-none" />
    <span v-if="markAfter" class="absolute -right-[3px] top-0 bottom-0 w-[3px] rounded bg-orange-400 pointer-events-none" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, nextTick } from 'vue'
import { contrastClass } from '@/utils/color'

const props = defineProps<{
  led: number          // physical LED
  position: number     // 1-based place in the segment's sequence
  setSize: number      // how many LEDs the sequence has (the list is windowed)
  color: string
  selected: boolean
  faded?: boolean      // being dragged
  active?: boolean     // the option keyboard navigation is on (only while the list has focus)
  markBefore?: boolean // drop marker on the left edge
  markAfter?: boolean  // drop marker on the right edge
  size: number
}>()

const emit = defineEmits<{ (e: 'pick', ev: MouseEvent): void }>()

const textClass = computed(() => contrastClass(props.color))

// Brief pulse so a click always gives feedback, as on the main grid.
const pinging = ref(false)
async function onClick(e: MouseEvent) {
  emit('pick', e) // selection first; the pulse must never delay it
  pinging.value = false
  await nextTick() // drop the class so a rapid second click restarts the pulse
  pinging.value = true
}
</script>
