import { useConnectionStore } from '@/stores/connection'
import type { WledStatePayload } from '@/types'

export function useWledApi() {
  const conn = useConnectionStore()

  async function get(path: string): Promise<unknown> {
    const res = await fetch(`${conn.baseUrl()}${path}`)
    if (!res.ok) throw new Error(`WLED ${res.status}: ${res.statusText}`)
    return res.json()
  }

  async function post(path: string, body: unknown): Promise<unknown> {
    const res = await fetch(`${conn.baseUrl()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`WLED ${res.status}: ${res.statusText}`)
    return res.json()
  }

  async function testConnection(): Promise<{ name: string; ver: string }> {
    return await get('/json/info') as { name: string; ver: string }
  }

  async function applyState(state: WledStatePayload): Promise<void> {
    await post('/json/state', state)
  }

  async function applySegments(segConfig: WledStatePayload): Promise<void> {
    await post('/json/state', segConfig)
  }

  async function savePreset(presetJson: Record<string, unknown>): Promise<void> {
    await post('/json/presets', presetJson)
  }

  /** Upload to WLED's file editor as /ledmap<slot>.json */
  async function uploadLedmap(ledmapJson: string, slot: number): Promise<void> {
    const blob = new Blob([ledmapJson], { type: 'application/json' })
    const form = new FormData()
    form.append('data', blob, `/ledmap${slot}.json`)
    const res = await fetch(`${conn.baseUrl()}/edit`, {
      method: 'POST',
      body: form,
    })
    if (!res.ok) throw new Error(`Upload failed ${res.status}: ${res.statusText}`)
  }

  return {
    testConnection,
    applyState,
    applySegments,
    savePreset,
    uploadLedmap,
  }
}
