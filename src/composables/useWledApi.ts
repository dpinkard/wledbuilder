import { useConnectionStore } from '@/stores/connection'
import type { WledSegmentConfig, WledStatePayload } from '@/types'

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

  /**
   * Replace the controller's whole segment list. WLED only updates the ids it
   * is sent, so ids beyond the new list are removed with {id, stop: 0}.
   */
  async function replaceSegments(
    segs: WledSegmentConfig[],
    extra: Omit<WledStatePayload, 'seg'> = {},
  ): Promise<void> {
    const current = (await get('/json/state')) as { seg?: { id: number }[] }
    const removals = (current.seg ?? [])
      .map(s => s.id)
      .filter(id => id >= segs.length)
      .sort((a, b) => b - a)
      .map(id => ({ id, stop: 0 }) as WledSegmentConfig)
    await post('/json/state', { ...extra, seg: [...segs, ...removals] })
  }

  /**
   * Save the controller's CURRENT state to a preset slot via `psave`
   * (POST /json/state). `sb` keeps segment start/stop and `ib` keeps
   * on/brightness; without them WLED drops those fields.
   */
  async function savePreset(slot: number, name: string, ledmap: number): Promise<void> {
    await post('/json/state', { psave: slot, n: name, ib: true, sb: true, ledmap })
  }

  /** Upload to the controller's filesystem as /ledmap<slot>.json via POST /upload */
  async function uploadLedmap(ledmapJson: string, slot: number): Promise<void> {
    const blob = new Blob([ledmapJson], { type: 'application/json' })
    const form = new FormData()
    form.append('data', blob, `/ledmap${slot}.json`)
    const res = await fetch(`${conn.baseUrl()}/upload`, {
      method: 'POST',
      body: form,
    })
    if (res.status === 403 && location.protocol === 'file:') {
      // WLED 16 rejects file uploads whose Origin is "null" (pages opened from disk).
      throw new Error(
        'Upload blocked (403): WLED rejects uploads from a page opened from disk. ' +
        'Serve the app over http (npm run dev) or download the ledmap and upload it at http://<controller>/edit.',
      )
    }
    if (!res.ok) throw new Error(`Upload failed ${res.status}: ${res.statusText}`)
  }

  return {
    testConnection,
    applyState,
    applySegments,
    replaceSegments,
    savePreset,
    uploadLedmap,
  }
}
