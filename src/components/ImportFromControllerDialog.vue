<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="fixed inset-0 z-40 flex items-center justify-center bg-black/60"
      @click.self="emit('close')"
    >
      <div class="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-5 w-[28rem] max-w-[95vw] max-h-[90vh] overflow-y-auto space-y-4">
        <h2 class="text-base font-semibold text-gray-100">Import from controller</h2>

        <p v-if="loading" class="text-sm text-gray-400">Reading segments, presets and ledmaps…</p>
        <p v-else-if="error" class="text-sm text-red-400 break-words">{{ error }}</p>

        <template v-else-if="snap">
          <p class="text-xs text-gray-500">
            {{ snap.info.name }} · {{ snap.info.leds.count }} LEDs ·
            {{ snap.maps.length }} ledmap file{{ snap.maps.length === 1 ? '' : 's' }} ·
            {{ presets.length }} preset{{ presets.length === 1 ? '' : 's' }} with segments
          </p>

          <div>
            <label class="text-xs text-gray-400 block mb-1">Segments from</label>
            <select v-model="sourceKey" class="field w-full">
              <option v-for="s in sources" :key="s.key" :value="s.key">{{ s.label }}</option>
            </select>
          </div>

          <div>
            <label class="text-xs text-gray-400 block mb-1">Ledmap</label>
            <select v-model="mapChoice" class="field w-full">
              <option value="none">None (LEDs in physical order)</option>
              <option v-for="m in snap.maps" :key="m.slot" :value="String(m.slot)">
                {{ mapLabel(m) }}
              </option>
            </select>
            <p class="text-xs text-gray-600 mt-1">
              Segment ranges apply to the remapped strip, so pick the map the segments were made with.
            </p>
          </div>

          <div v-if="result" class="rounded-lg bg-gray-950 border border-gray-800 p-3 space-y-2">
            <p class="text-xs text-gray-300">
              <strong>{{ result.stats.segments }}</strong> segment{{ result.stats.segments === 1 ? '' : 's' }},
              <strong>{{ result.stats.assigned }}</strong> of {{ result.stats.ledCount }} LEDs assigned
              <span v-if="unassigned > 0" class="text-gray-500">({{ unassigned }} will be unassigned)</span>
            </p>
            <ul v-if="result.stats.segments > 0" class="max-h-32 overflow-y-auto space-y-0.5">
              <li v-for="row in rows" :key="row.id" class="flex items-center gap-2 text-xs text-gray-400">
                <span class="w-3 h-3 rounded-full shrink-0" :style="{ backgroundColor: row.color }" />
                <span class="flex-1 truncate">{{ row.label }}</span>
                <span class="text-gray-500">{{ row.count }}</span>
              </li>
            </ul>
            <p v-else class="text-xs text-yellow-400">No segments to import from this source.</p>
            <p v-if="result.stats.reordered > 0" class="text-xs text-gray-400">
              {{ result.stats.reordered }} segment{{ result.stats.reordered === 1 ? '' : 's' }}
              {{ result.stats.reordered === 1 ? 'is' : 'are' }} not in physical order. The order from the ledmap is kept.
            </p>
            <p v-if="result.stats.outOfRange > 0" class="text-xs text-yellow-400">
              {{ result.stats.outOfRange }} map entries point past the last LED and were ignored.
            </p>
            <p v-if="result.stats.skipped > 0" class="text-xs text-gray-600">
              {{ result.stats.skipped }} segment{{ result.stats.skipped === 1 ? '' : 's' }} skipped
              (empty, named "Unused", or fully overlapped).
            </p>
          </div>
        </template>

        <div class="flex gap-2 pt-1">
          <button
            class="flex-1 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm rounded font-medium"
            @click="emit('close')"
          >Cancel</button>
          <button
            :disabled="!result || result.stats.segments === 0"
            class="flex-1 py-1.5 bg-orange-700 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm rounded font-medium"
            @click="doImport"
          >Import</button>
        </div>
        <p v-if="project.ledCount > 0" class="text-xs text-gray-600 -mt-2">
          Replaces the current project.
        </p>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useSelectionStore } from '@/stores/selection'
import { useWledApi, type ControllerSnapshot } from '@/composables/useWledApi'
import { useFileIO } from '@/composables/useFileIO'
import { useToast } from '@/composables/useToast'
import { buildProjectFile, presetSources, type SegmentSource } from '@/utils/controllerImport'

const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const project = useProjectStore()
const selection = useSelectionStore()
const api = useWledApi()
const fileIO = useFileIO()
const toast = useToast()

const loading = ref(false)
const error = ref('')
const snap = ref<ControllerSnapshot | null>(null)
const sourceKey = ref('live')
const mapChoice = ref('none')

const presets = computed(() => presetSources(snap.value?.presets))

const sources = computed<SegmentSource[]>(() => {
  if (!snap.value) return []
  const live = (snap.value.state.seg ?? []).filter(s => typeof s.stop === 'number' && s.stop > (s.start ?? 0))
  return [
    { key: 'live', label: `Live segments on controller (${live.length})`, segments: live },
    ...presets.value.map(p => ({ ...p, label: `Preset ${p.label} (${p.segments.length})` })),
  ]
})

const source = computed(() => sources.value.find(s => s.key === sourceKey.value) ?? null)

/** Pick the most likely map for a source: its own, else the one active now. */
function defaultMapFor(s: SegmentSource | null): string {
  if (!snap.value) return 'none'
  const has = (slot: number | undefined) =>
    slot !== undefined && snap.value!.maps.some(m => m.slot === slot)
  if (has(s?.ledmap)) return String(s!.ledmap)
  if (has(snap.value.state.ledmap)) return String(snap.value.state.ledmap)
  return 'none'
}

watch(sourceKey, () => { mapChoice.value = defaultMapFor(source.value) })

function mapLabel(m: { slot: number; map: number[] }) {
  const active = snap.value?.state.ledmap === m.slot ? ' (active)' : ''
  const file = m.slot === 0 ? 'ledmap.json' : `ledmap${m.slot}.json`
  return `${file}: ${m.map.length} entries${active}`
}

const result = computed(() => {
  if (!snap.value || !source.value) return null
  const map = mapChoice.value === 'none'
    ? null
    : snap.value.maps.find(m => m.slot === Number(mapChoice.value))?.map ?? null
  return buildProjectFile({
    name: snap.value.info.name || 'WLED',
    ledCount: snap.value.info.leds.count,
    map,
    segments: source.value.segments,
  })
})

const unassigned = computed(() => result.value ? result.value.stats.ledCount - result.value.stats.assigned : 0)

const rows = computed(() => {
  if (!result.value) return []
  const counts = new Array(result.value.file.segments.length).fill(0)
  result.value.file.leds.forEach(i => { if (i !== null) counts[i]++ })
  return result.value.file.segments.map((s, i) => ({ id: s.id, label: s.label, color: s.color, count: counts[i] }))
})

async function load() {
  loading.value = true
  error.value = ''
  snap.value = null
  try {
    snap.value = await api.readController()
    sourceKey.value = 'live'
    mapChoice.value = defaultMapFor(sources.value[0] ?? null)
  } catch (e: unknown) {
    error.value = `Could not read the controller: ${e instanceof Error ? e.message : String(e)}`
  } finally {
    loading.value = false
  }
}

watch(() => props.visible, v => { if (v) load() })

function doImport() {
  if (!result.value) return
  if (project.isDirty && !confirm('You have unsaved changes. Replace the current project?')) return
  fileIO.loadProjectFromData(result.value.file)
  project.isDirty = true // not saved anywhere yet
  selection.clearSelection()
  selection.setActiveSegment(project.sortedSegments[0]?.id ?? null)
  toast.success(`Imported ${result.value.stats.segments} segments from ${snap.value?.info.name ?? 'controller'}`)
  emit('close')
}
</script>

<style scoped>
.field {
  @apply bg-gray-800 text-gray-100 text-sm rounded px-2 py-1.5 border border-gray-700 outline-none focus:border-orange-500;
}
</style>
