import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { ConnectionStatus } from '@/types'

export const useConnectionStore = defineStore('connection', () => {
  const host = ref('')
  const port = ref(80)
  const status = ref<ConnectionStatus>('disconnected')
  const errorMessage = ref('')
  const livePreviewEnabled = ref(false)
  const flashOnClick = ref(true)

  function isConnected() { return status.value === 'connected' }

  function setHost(h: string) { host.value = h }
  function setPort(p: number) { port.value = p }

  function setStatus(s: ConnectionStatus, msg = '') {
    status.value = s
    errorMessage.value = msg
    if (s !== 'connected') livePreviewEnabled.value = false
  }

  function toggleLivePreview() {
    if (status.value !== 'connected') return
    livePreviewEnabled.value = !livePreviewEnabled.value
  }

  function baseUrl(): string {
    const h = host.value.trim()
    if (!h) return ''
    const p = port.value === 80 ? '' : `:${port.value}`
    return `http://${h}${p}`
  }

  return {
    host,
    port,
    status,
    errorMessage,
    livePreviewEnabled,
    flashOnClick,
    isConnected,
    setHost,
    setPort,
    setStatus,
    toggleLivePreview,
    baseUrl,
  }
})
