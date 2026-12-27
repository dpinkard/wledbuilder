<template>
  <div class="rounded-lg bg-gray-900 border border-gray-800 p-3 space-y-3">
    <div class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Export</div>

    <div class="space-y-1.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs text-gray-400" title="Saved on the controller as /ledmap&lt;N&gt;.json. Slot 0 is the default map applied at boot.">Ledmap slot</span>
        <input
          v-model.number="ledmapSlot"
          type="number"
          min="0"
          max="9"
          class="w-14 bg-gray-800 text-gray-100 text-xs rounded px-2 py-1 border border-gray-700 outline-none focus:border-orange-500 text-center"
        />
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs text-gray-400">Preset slot</span>
        <input
          v-model.number="presetSlot"
          type="number"
          min="1"
          max="250"
          class="w-14 bg-gray-800 text-gray-100 text-xs rounded px-2 py-1 border border-gray-700 outline-none focus:border-orange-500 text-center"
        />
      </div>
    </div>

    <div class="space-y-1">
      <p class="text-xs text-gray-600 font-medium">Download</p>
      <button class="export-btn" @click="downloadLedmap">⬇ ledmap{{ ledmapSlot }}.json</button>
      <button class="export-btn" @click="downloadSegments">⬇ segments.json</button>
      <button class="export-btn" @click="downloadPreset">⬇ preset.json</button>
      <button class="export-btn" @click="downloadProject">⬇ project file</button>
    </div>

    <div class="space-y-1">
      <p class="text-xs text-gray-600 font-medium">Push to WLED</p>
      <button class="export-btn-push" :disabled="!conn.isConnected()" @click="pushLedmap">↑ Upload ledmap{{ ledmapSlot }}.json</button>
      <button class="export-btn-push" :disabled="!conn.isConnected()" @click="applySegments">↑ Apply segments</button>
      <button class="export-btn-push" :disabled="!conn.isConnected()" @click="savePreset">↑ Save preset {{ presetSlot }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useConnectionStore } from '@/stores/connection'
import { useProjectStore } from '@/stores/project'
import { useExport } from '@/composables/useExport'
import { useFileIO } from '@/composables/useFileIO'
import { useWledApi } from '@/composables/useWledApi'
import { useToast } from '@/composables/useToast'

const conn = useConnectionStore()
const project = useProjectStore()
const exporter = useExport()
const fileIO = useFileIO()
const api = useWledApi()
const toast = useToast()

const presetSlot = ref(1)
const ledmapSlot = ref(1)

function downloadLedmap() {
  const name = fileIO.downloadFile(`ledmap${ledmapSlot.value}.json`, JSON.stringify(exporter.generateLedmapFile()))
  toast.success(`Downloaded ${name}`)
}

function downloadSegments() {
  const name = fileIO.downloadFile('segments.json', JSON.stringify({ seg: exporter.generateSegmentConfig() }, null, 2))
  toast.success(`Downloaded ${name}`)
}

function downloadPreset() {
  const name = fileIO.downloadFile('preset.json', JSON.stringify(exporter.generatePreset(presetSlot.value, ledmapSlot.value), null, 2))
  toast.success(`Downloaded ${name}`)
}

function downloadProject() {
  toast.success(`Saved ${fileIO.saveProject()}`)
}

async function pushLedmap() {
  // Unassigned LEDs are written as -1, so an empty project makes an all -1 map that turns the strip off.
  if (project.assignedCount === 0) {
    toast.error('Assign at least one LED first. A map with no assigned LEDs would turn the whole strip off.')
    return
  }
  try {
    await api.uploadLedmap(JSON.stringify(exporter.generateLedmapFile()), ledmapSlot.value)
    toast.success(`ledmap${ledmapSlot.value}.json uploaded to WLED`)
  } catch (e: unknown) {
    toast.error(`Upload failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

async function applySegments() {
  try {
    // Select the map first so segment ranges refer to the remapped strip
    await api.applySegments({ ledmap: ledmapSlot.value })
    await api.replaceSegments(exporter.generateSegmentConfig())
    toast.success(`Ledmap ${ledmapSlot.value} selected and segments applied`)
  } catch (e: unknown) {
    toast.error(`Apply failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

async function savePreset() {
  try {
    // WLED saves its current state, so apply the layout first
    await api.applySegments({ ledmap: ledmapSlot.value })
    await api.replaceSegments(exporter.generateSegmentConfig())
    await api.savePreset(presetSlot.value, project.name, ledmapSlot.value)
    toast.success(`Preset ${presetSlot.value} saved to WLED`)
  } catch (e: unknown) {
    toast.error(`Preset save failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}
</script>

<style scoped>
.export-btn {
  @apply block w-full text-left px-2 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs rounded font-medium transition-colors;
}
.export-btn-push {
  @apply block w-full text-left px-2 py-1.5 bg-orange-900 hover:bg-orange-800 disabled:opacity-30 disabled:cursor-not-allowed text-orange-100 text-xs rounded font-medium transition-colors;
}
</style>
