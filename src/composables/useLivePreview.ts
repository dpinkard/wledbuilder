import { watch } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useConnectionStore } from '@/stores/connection'
import { useExport } from './useExport'
import { useWledApi } from './useWledApi'

let debounceTimer: ReturnType<typeof setTimeout> | null = null

export function useLivePreview() {
  const project = useProjectStore()
  const conn = useConnectionStore()
  const exporter = useExport()
  const api = useWledApi()

  async function sendPreview() {
    if (!conn.livePreviewEnabled || conn.status !== 'connected') return

    const recentSegIds = new Set<string>()
    project.recentlyMovedIndices.forEach(idx => {
      const segId = project.leds[idx]?.segmentId
      if (segId) recentSegIds.add(segId)
    })

    const payload = exporter.generatePreviewState(recentSegIds)
    try {
      const { seg, ...rest } = payload
      await api.replaceSegments(seg ?? [], rest)
    } catch {
      // Live preview failures are silent
    }
  }

  function triggerPreview() {
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(sendPreview, 300)
  }

  watch(
    () => project.leds.map(l => l.segmentId).join(','),
    () => { if (conn.livePreviewEnabled) triggerPreview() }
  )

  // Resend when the "recently moved" highlight expires so the blink reverts
  watch(
    () => project.recentlyMovedIndices.size,
    () => { if (conn.livePreviewEnabled) triggerPreview() }
  )

  watch(
    () => conn.livePreviewEnabled,
    (enabled) => { if (enabled) triggerPreview() }
  )

  return { triggerPreview }
}
