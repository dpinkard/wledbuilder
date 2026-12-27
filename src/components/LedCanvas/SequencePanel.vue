<template>
  <section class="shrink-0 border-t border-gray-800 bg-gray-900 flex flex-col" aria-label="Segment sequence">
    <!-- Header -->
    <button
      class="flex items-center gap-2 px-3 py-1.5 text-left hover:bg-gray-800/60 transition-colors"
      :aria-expanded="open"
      @click="open = !open"
    >
      <span class="text-xs text-gray-500">{{ open ? '▾' : '▸' }}</span>
      <span class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Sequence</span>
      <template v-if="segment">
        <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: segment.color }" />
        <span class="text-sm text-gray-200 truncate">{{ segment.label }}</span>
        <span class="text-xs text-gray-500">{{ seq.length }} LED{{ seq.length === 1 ? '' : 's' }}</span>
        <span
          v-if="seq.length > 0"
          class="text-xs text-gray-500"
          :title="`In the ledmap this segment fills positions ${mapStart + 1} to ${mapStart + seq.length}. WLED segment start ${mapStart}, stop ${mapStart + seq.length}.`"
        >· map positions {{ mapStart + 1 }} to {{ mapStart + seq.length }}</span>
        <span
          v-if="seq.length > 1"
          class="text-xs px-1.5 py-0.5 rounded"
          :class="reordered ? 'bg-orange-900/60 text-orange-300' : 'bg-gray-800 text-gray-400'"
        >{{ reordered ? 'Reordered' : 'Physical order' }}</span>
      </template>
      <span v-else class="text-xs text-gray-600">no segment selected</span>
    </button>

    <div v-if="open" class="px-3 pb-2 space-y-2">
      <!-- Actions -->
      <div class="flex flex-wrap items-center gap-1.5">
        <button class="seq-btn" :disabled="!canMove" title="Move the selected LEDs one position earlier (Alt+Left)" @click="nudgeBy(-1)">◀ Earlier</button>
        <button class="seq-btn" :disabled="!canMove" title="Move the selected LEDs one position later (Alt+Right)" @click="nudgeBy(1)">Later ▶</button>
        <button class="seq-btn" :disabled="!canMove" title="Move the selected LEDs to the start (Alt+Home)" @click="toStart">⇤ Start</button>
        <button class="seq-btn" :disabled="!canMove" title="Move the selected LEDs to the end (Alt+End)" @click="toEnd">End ⇥</button>
        <div class="w-px h-4 bg-gray-700 mx-0.5" />
        <button class="seq-btn" :disabled="seq.length < 2" title="Reverse the whole segment" @click="reverseAll">Reverse</button>
        <button
          class="seq-btn"
          :disabled="!runOk"
          :title="selectedHere.length === 0 ? 'Select LEDs to reverse' : runOk ? 'Reverse only the selected LEDs' : 'The selected LEDs must be next to each other in the sequence'"
          @click="reverseSelected"
        >Reverse selection</button>
        <button class="seq-btn" :disabled="!reordered" title="Sort the segment back into ascending physical order" @click="restore">Restore physical order</button>
        <div class="w-px h-4 bg-gray-700 mx-0.5" />
        <button
          v-if="!sweep.running.value"
          class="seq-btn"
          :disabled="seq.length < 2 || !conn.isConnected()"
          :title="conn.isConnected() ? 'Sweep a lit block along this segment on the strip, in this order. The controller must be running this project\'s ledmap.' : 'Connect to a controller to test the order on the strip'"
          @click="segment && sweep.start(segment.id)"
        >Test order</button>
        <button v-else class="seq-btn !bg-orange-800 hover:!bg-orange-700" title="Stop the sweep" @click="sweep.stop()">Stop test</button>
      </div>

      <p v-if="!segment" class="text-xs text-gray-600 py-2">Select a segment in the left panel to see and change the order of its LEDs.</p>
      <p v-else-if="seq.length < 2" class="text-xs text-gray-600 py-2">
        This segment has {{ seq.length === 0 ? 'no LEDs' : 'one LED' }}, so there is nothing to reorder.
      </p>

      <!-- Sequence: only the rows in view are rendered, so 2,000 LEDs stay fast -->
      <div
        v-else
        ref="viewport"
        class="overflow-y-auto rounded bg-gray-950 outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        :style="{ height: `${viewportHeight}px` }"
        tabindex="0"
        role="listbox"
        aria-label="LEDs in ledmap order. Alt+Arrow keys move the selected LEDs."
        aria-multiselectable="true"
        :aria-activedescendant="activeId"
        @focus="onFocus"
        @blur="listFocused = false"
        @scroll.passive="onScroll"
        @keydown="onKey"
        @dragover.prevent
        @drop="commitDrop"
      >
        <div
          class="grid"
          :style="{
            gridTemplateColumns: `repeat(${cols}, ${TILE}px)`,
            gap: `${GAP}px`,
            padding: `${PAD}px`,
            paddingTop: `${PAD + firstRow * PITCH}px`,
            paddingBottom: `${PAD + (rows - 1 - lastRow) * PITCH}px`,
          }"
        >
          <SequenceTile
            v-for="(led, k) in visible"
            :key="led"
            :id="`seq-opt-${led}`"
            :led="led"
            :active="listFocused && led === activeLed"
            :position="firstRow * cols + k + 1"
            :set-size="seq.length"
            :color="segment!.color"
            :selected="selection.isSelected(led)"
            :faded="dragSet.has(led)"
            :mark-before="dropAt === firstRow * cols + k"
            :mark-after="dropAt === seq.length && firstRow * cols + k === seq.length - 1"
            :size="TILE"
            @pick="pick(firstRow * cols + k, $event)"
            @dragstart="onDragStart(firstRow * cols + k, $event)"
            @dragover="onDragOver(firstRow * cols + k, $event)"
            @drop.stop="commitDrop"
            @dragend="endDrag"
          />
        </div>
      </div>
      <p v-if="seq.length > 1" class="text-xs text-gray-600">
        Drag tiles to reorder, or select some and use the buttons or Alt+Arrow keys. Each tile shows its position, then the physical LED.
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useSelectionStore } from '@/stores/selection'
import { useConnectionStore } from '@/stores/connection'
import { useLedFlash } from '@/composables/useLedFlash'
import { useSequenceTest } from '@/composables/useSequenceTest'
import { reverseRun } from '@/utils/sequence'
import { moveFocus } from '@/utils/listNav'
import SequenceTile from './SequenceTile.vue'

const project = useProjectStore()
const selection = useSelectionStore()
const conn = useConnectionStore()
const { flashLed } = useLedFlash()
const sweep = useSequenceTest()

const open = ref(true)

// ── Windowing ────────────────────────────────────────────────
// Tiles are a fixed size on a fixed grid, so which ones are visible is arithmetic.
const TILE = 44
const GAP = 6
const PAD = 6
const PITCH = TILE + GAP
const MAX_HEIGHT = 176
const OVERSCAN = 2 // extra rows above and below, so scrolling never shows blanks

const viewport = ref<HTMLElement | null>(null)
const width = ref(800)
const scrollTop = ref(0)

const cols = computed(() => Math.max(1, Math.floor((width.value - 2 * PAD + GAP) / PITCH)))
const rows = computed(() => Math.max(1, Math.ceil(seq.value.length / cols.value)))
const viewportHeight = computed(() => Math.min(MAX_HEIGHT, rows.value * PITCH - GAP + 2 * PAD))
const firstRow = computed(() => Math.max(0, Math.floor((scrollTop.value - PAD) / PITCH) - OVERSCAN))
const lastRow = computed(() =>
  Math.min(rows.value - 1, Math.floor((scrollTop.value + viewportHeight.value) / PITCH) + OVERSCAN),
)
const visible = computed(() => seq.value.slice(firstRow.value * cols.value, (lastRow.value + 1) * cols.value))

let frame = 0
function onScroll() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    scrollTop.value = viewport.value?.scrollTop ?? 0
  })
}

const observer = typeof ResizeObserver === 'undefined'
  ? null
  : new ResizeObserver(entries => { width.value = entries[0].contentRect.width })
watch(viewport, (el, old) => {
  if (old) observer?.unobserve(old)
  if (el) { width.value = el.clientWidth; observer?.observe(el) }
})
onMounted(() => { if (viewport.value) observer?.observe(viewport.value) })
onBeforeUnmount(() => { observer?.disconnect(); if (frame) cancelAnimationFrame(frame); sweep.stop() })

const segment = computed(() => project.segments.find(s => s.id === selection.activeSegmentId) ?? null)
const seq = computed(() => (segment.value ? project.sequenceOf(segment.value.id) : []))
const mapStart = computed(() => (segment.value ? project.mapStartOf(segment.value.id) : 0))
const reordered = computed(() => (segment.value ? project.isReordered(segment.value.id) : false))

// The part of the selection that is in this segment; reorder actions act on it
// The LED keyboard navigation is on. Tracked by LED, not index, so it stays with
// its LED when the order changes.
const listFocused = ref(false)
const focusedLed = ref<number | null>(null)
const activeIndex = computed(() => {
  if (seq.value.length === 0) return -1
  const i = focusedLed.value === null ? -1 : seq.value.indexOf(focusedLed.value)
  return i === -1 ? 0 : i
})
const activeLed = computed(() => (activeIndex.value >= 0 ? seq.value[activeIndex.value] : null))
// aria-activedescendant must name an element that exists, and the list is windowed
const activeId = computed(() => {
  const i = activeIndex.value
  const inView = i >= firstRow.value * cols.value && i < (lastRow.value + 1) * cols.value
  return i >= 0 && inView ? `seq-opt-${seq.value[i]}` : undefined
})

watch(() => segment.value?.id, () => {
  scrollTop.value = 0
  focusedLed.value = null
  if (viewport.value) viewport.value.scrollTop = 0
})

const selectedHere = computed(() => seq.value.filter(l => selection.selectedIndices.has(l)))
const canMove = computed(() => selectedHere.value.length > 0 && seq.value.length > 1)
const runOk = computed(() => selectedHere.value.length > 0 && reverseRun(seq.value, selectedHere.value) !== null)

// ── Actions ──────────────────────────────────────────────────
function nudgeBy(delta: number) {
  if (segment.value) project.nudgeInSequence(segment.value.id, selectedHere.value, delta)
}
function toStart() {
  if (segment.value) project.moveInSequence(segment.value.id, selectedHere.value, 0)
}
function toEnd() {
  if (segment.value) project.moveInSequence(segment.value.id, selectedHere.value, Infinity)
}
function reverseAll() {
  if (segment.value) project.reverseSequence(segment.value.id)
}
function reverseSelected() {
  if (segment.value) project.reverseRunInSequence(segment.value.id, selectedHere.value)
}
function restore() {
  if (segment.value) project.restorePhysicalOrder(segment.value.id)
}

// ── Selection and flash ──────────────────────────────────────
/** Select the run from the anchor to position i, in sequence order, which is what the user sees here. */
function selectRangeTo(i: number) {
  const anchor = selection.anchorIndex
  const from = anchor === null ? -1 : seq.value.indexOf(anchor)
  if (anchor === null || from === -1) {
    selection.selectSingle(seq.value[i])
    return
  }
  selection.selectAll(seq.value.slice(Math.min(from, i), Math.max(from, i) + 1))
  selection.anchorIndex = anchor // selectAll clears it; a range keeps its anchor
}

function pick(i: number, e: MouseEvent) {
  const led = seq.value[i]
  if (e.shiftKey && selection.anchorIndex !== null) selectRangeTo(i)
  else if (e.ctrlKey || e.metaKey) selection.toggleIndex(led)
  else selection.selectSingle(led)
  focusedLed.value = led
  viewport.value?.focus({ preventScroll: true }) // so the keyboard carries on from here
  if (conn.flashOnClick && conn.isConnected()) flashLed(led)
}

// ── Keyboard ─────────────────────────────────────────────────
function onFocus() {
  listFocused.value = true
  // Start on the first selected LED, so tabbing in doesn't lose your place
  if (focusedLed.value === null || !seq.value.includes(focusedLed.value)) {
    focusedLed.value = selectedHere.value[0] ?? seq.value[0] ?? null
  }
}

/** Scroll the list just enough to show position i. */
function ensureVisible(i: number) {
  const el = viewport.value
  if (!el) return
  const top = PAD + Math.floor(i / cols.value) * PITCH
  const bottom = top + TILE
  if (top - PAD < el.scrollTop) el.scrollTop = Math.max(0, top - PAD)
  else if (bottom + PAD > el.scrollTop + el.clientHeight) el.scrollTop = bottom + PAD - el.clientHeight
  scrollTop.value = el.scrollTop // render the rows now, not on the next scroll event
}

/** Move the keyboard to position i. With extend, the selection grows to cover the move. */
function goTo(i: number, extend: boolean) {
  const led = seq.value[i]
  if (led === undefined) return
  if (extend) {
    const anchor = selection.anchorIndex
    if ((anchor === null || !seq.value.includes(anchor)) && activeLed.value !== null) {
      selection.selectSingle(activeLed.value) // the LED we were on becomes the anchor
    }
    selectRangeTo(i)
  }
  focusedLed.value = led
  ensureVisible(i)
}

function onKey(e: KeyboardEvent) {
  // Alt+Arrow/Home/End move the selected LEDs
  if (e.altKey) {
    if (!canMove.value) return
    if (e.key === 'ArrowLeft') nudgeBy(-1)
    else if (e.key === 'ArrowRight') nudgeBy(1)
    else if (e.key === 'Home') toStart()
    else if (e.key === 'End') toEnd()
    else return
    e.preventDefault()
    return
  }

  if (e.ctrlKey || e.metaKey) {
    if (e.key.toLowerCase() === 'a') {
      e.preventDefault()
      selection.selectAll(seq.value) // every LED in this segment
    }
    return
  }

  // Navigate. Shift extends the selection to the new position
  const pageRows = Math.max(1, Math.floor(viewportHeight.value / PITCH))
  const next = moveFocus(activeIndex.value, e.key, { length: seq.value.length, cols: cols.value, page: pageRows })
  if (next !== null) {
    e.preventDefault()
    goTo(next, e.shiftKey)
    return
  }

  const led = activeLed.value
  if (led === null) return
  if (e.key === ' ') {
    e.preventDefault()
    selection.toggleIndex(led) // add or remove just this one
  } else if (e.key === 'Enter') {
    e.preventDefault()
    selection.selectSingle(led) // select only this one, and flash it like a click
    if (conn.flashOnClick && conn.isConnected()) flashLed(led)
  }
}

// ── Drag and drop ────────────────────────────────────────────
const dragLeds = ref<number[]>([])
const dropAt = ref<number | null>(null) // index in the current sequence the block would land before
const dragSet = computed(() => new Set(dragLeds.value))

function onDragStart(i: number, e: DragEvent) {
  const led = seq.value[i]
  // Dragging a selected tile moves the whole selection; otherwise just that tile
  if (!selection.isSelected(led)) selection.selectSingle(led)
  dragLeds.value = selectedHere.value
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(led))
  }
}

function onDragOver(i: number, e: DragEvent) {
  if (dragLeds.value.length === 0) return
  e.preventDefault()
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
  dropAt.value = e.clientX < box.left + box.width / 2 ? i : i + 1
}

function commitDrop(e?: DragEvent) {
  e?.preventDefault()
  if (dropAt.value !== null && segment.value && dragLeds.value.length > 0) {
    const dragged = dragSet.value
    // The target is an index in the sequence with the dragged tiles removed
    const removedBefore = seq.value.slice(0, dropAt.value).filter(l => dragged.has(l)).length
    project.moveInSequence(segment.value.id, dragged, dropAt.value - removedBefore)
  }
  endDrag()
}

function endDrag() {
  dragLeds.value = []
  dropAt.value = null
}
</script>

<style scoped>
.seq-btn {
  @apply px-2 py-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs rounded font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed;
}
</style>
