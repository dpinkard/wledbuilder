<template>
  <div class="rounded-lg bg-gray-900 border border-gray-800 p-3 space-y-3">
    <div class="text-xs font-semibold text-gray-500 uppercase tracking-wider">WLED Controller</div>

    <div class="flex gap-2">
      <input
        v-model="conn.host"
        placeholder="192.168.1.x"
        class="flex-1 bg-gray-800 text-gray-100 text-sm rounded px-2 py-1 border border-gray-700 outline-none focus:border-orange-500 placeholder-gray-600 min-w-0"
        @keydown.enter="connect"
      />
      <input
        v-model.number="conn.port"
        type="number"
        class="w-14 bg-gray-800 text-gray-100 text-xs rounded px-1 py-1 border border-gray-700 outline-none focus:border-orange-500 text-center"
        min="1"
        max="65535"
      />
    </div>

    <div class="flex items-center gap-2">
      <button
        class="flex-1 py-1.5 rounded text-xs font-medium transition-colors"
        :class="conn.status === 'connected' ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' : 'bg-orange-700 hover:bg-orange-600 text-white'"
        :disabled="conn.status === 'connecting'"
        @click="connect"
      >
        {{ statusLabel }}
      </button>
      <div
        class="w-2.5 h-2.5 rounded-full shrink-0"
        :class="{
          'bg-gray-600': conn.status === 'disconnected',
          'bg-yellow-400 animate-pulse': conn.status === 'connecting',
          'bg-green-400': conn.status === 'connected',
          'bg-red-500': conn.status === 'error',
        }"
      />
    </div>

    <p v-if="conn.status === 'error'" class="text-xs text-red-400 break-words">{{ conn.errorMessage }}</p>
    <p v-if="deviceInfo" class="text-xs text-gray-400">{{ deviceInfo }}</p>

    <button
      :disabled="conn.status !== 'connected'"
      class="w-full py-1.5 rounded text-xs font-medium bg-gray-800 hover:bg-gray-700 text-gray-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      title="Read segments, presets and ledmaps from the controller into a new project"
      @click="showImport = true"
    >
      ⬇ Import from controller…
    </button>
    <ImportFromControllerDialog :visible="showImport" @close="showImport = false" />

    <!-- Live preview toggle -->
    <div class="flex items-center justify-between">
      <span class="text-xs text-gray-400">Live Preview</span>
      <button
        :disabled="conn.status !== 'connected'"
        class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-30"
        :class="conn.livePreviewEnabled ? 'bg-orange-600' : 'bg-gray-700'"
        @click="conn.toggleLivePreview()"
      >
        <span
          class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
          :class="conn.livePreviewEnabled ? 'translate-x-4' : 'translate-x-1'"
        />
      </button>
    </div>

    <!-- Flash the clicked LED on the strip -->
    <div class="flex items-center justify-between">
      <span class="text-xs text-gray-400" title="Blink the LED you click on the real strip so you can find it">Flash LED on click</span>
      <button
        :disabled="conn.status !== 'connected'"
        class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-30"
        :class="conn.flashOnClick ? 'bg-orange-600' : 'bg-gray-700'"
        @click="conn.flashOnClick = !conn.flashOnClick"
      >
        <span
          class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
          :class="conn.flashOnClick ? 'translate-x-4' : 'translate-x-1'"
        />
      </button>
    </div>

    <details class="text-xs text-gray-600">
      <summary class="cursor-pointer hover:text-gray-400">Connection help</summary>
      <p class="mt-1 text-gray-500 leading-relaxed">
        Use the controller's IP address and make sure this computer is on the same network.
        WLED 16 already allows requests from web pages. If it still won't connect, check that
        the controller's responses include <code class="text-orange-400">Access-Control-Allow-Origin</code>,
        and note that a page served over https cannot call an http controller.
      </p>
    </details>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useConnectionStore } from '@/stores/connection'
import { useWledApi } from '@/composables/useWledApi'
import ImportFromControllerDialog from '@/components/ImportFromControllerDialog.vue'

const conn = useConnectionStore()
const api = useWledApi()
const deviceInfo = ref('')
const showImport = ref(false)

const statusLabel = computed(() => {
  if (conn.status === 'connecting') return 'Connecting…'
  if (conn.status === 'connected') return 'Disconnect'
  return 'Connect'
})

async function connect() {
  if (conn.status === 'connected') {
    conn.setStatus('disconnected')
    deviceInfo.value = ''
    return
  }
  if (!conn.host.trim()) return
  conn.setStatus('connecting')
  try {
    const info = await api.testConnection()
    conn.setStatus('connected')
    deviceInfo.value = `${info.name} · v${info.ver}`
  } catch (e: unknown) {
    conn.setStatus('error', e instanceof Error ? e.message : String(e))
  }
}
</script>
