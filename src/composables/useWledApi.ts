import { useConnectionStore } from '@/stores/connection'
import type { WledSegmentConfig, WledStatePayload } from '@/types'
import type { RemoteSegment } from '@/utils/controllerImport'

/** What we read from a controller for the import dialog. */
export interface ControllerSnapshot {
  info: { name: string; ver: string; leds: { count: number } }
  state: { ledmap?: number; seg?: RemoteSegment[] }
  presets: Record<string, any>
  maps: { slot: number; map: number[] }[]
}

// Shared across callers: "<baseUrl>|<slot>" -> ledmap (null = no such file)
const ledmapCache = new Map<string, number[] | null>()
// Highest segment count each controller allows, from /json/info
const maxSegments = new Map<string, number>()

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
    const info = await get('/json/info') as { name: string; ver: string; leds?: { maxseg?: number } }
    // A fresh connection: forget anything cached about earlier files
    ledmapCache.clear()
    if (info.leds?.maxseg) maxSegments.set(conn.baseUrl(), info.leds.maxseg)
    return info
  }

  /** How many segments this controller allows (32 if it didn't say). */
  function maxSegmentCount(): number {
    return maxSegments.get(conn.baseUrl()) ?? 32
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
    ledmapCache.clear() // the file on the controller just changed
  }

  /** Live state fields the LED flash needs. */
  async function readState(): Promise<{ ledmap?: number; seg?: { id: number; n?: string }[] }> {
    return (await get('/json/state')) as { ledmap?: number; seg?: { id: number; n?: string }[] }
  }

  /**
   * The ledmap file for a slot, cached per controller so repeated flashes
   * don't re-download it. Missing files are cached too, which avoids a 404
   * on every click. The cache is cleared on connect and after an upload.
   */
  async function activeLedmap(slot: number): Promise<number[] | null> {
    const key = `${conn.baseUrl()}|${slot}`
    if (ledmapCache.has(key)) return ledmapCache.get(key) ?? null
    const map = await fetchLedmap(slot)
    ledmapCache.set(key, map)
    return map
  }

  /** Fetch one ledmap file; slot 0 is /ledmap.json (or /ledmap0.json). Null if absent. */
  async function fetchLedmap(slot: number): Promise<number[] | null> {
    const paths = slot === 0 ? ['/ledmap.json', '/ledmap0.json'] : [`/ledmap${slot}.json`]
    for (const path of paths) {
      try {
        const res = await fetch(`${conn.baseUrl()}${path}`)
        if (!res.ok) continue
        const json = await res.json()
        const map = Array.isArray(json) ? json : json?.map
        if (Array.isArray(map)) return map as number[]
      } catch {
        // missing file, or not JSON: treat as absent
      }
    }
    return null
  }

  /**
   * Ledmap slots that exist, from the controller's file listing. Null when the
   * listing is unavailable, so the caller can probe each slot instead.
   */
  async function listLedmapSlots(): Promise<number[] | null> {
    try {
      const files = (await get('/edit?list=/')) as { name: string }[]
      const slots = files
        .map(f => /^\/?ledmap(\d?)\.json$/.exec(f.name))
        .filter((m): m is RegExpExecArray => m !== null)
        .map(m => (m[1] === '' ? 0 : Number(m[1])))
      return [...new Set(slots)].sort((a, b) => a - b)
    } catch {
      return null
    }
  }

  /**
   * Read everything the importer needs: device info, live state, stored
   * presets and every ledmap file in slots 0-9.
   */
  async function readController(): Promise<ControllerSnapshot> {
    const [info, state] = await Promise.all([
      get('/json/info') as Promise<ControllerSnapshot['info']>,
      get('/json/state') as Promise<ControllerSnapshot['state']>,
    ])
    let presets: Record<string, any> = {}
    try {
      presets = (await get('/presets.json')) as Record<string, any>
    } catch {
      // presets are optional for the import
    }
    const slots = (await listLedmapSlots()) ?? Array.from({ length: 10 }, (_, i) => i)
    const found = await Promise.all(
      slots.map(async slot => ({ slot, map: await fetchLedmap(slot) })),
    )
    const maps = found.filter((m): m is { slot: number; map: number[] } => m.map !== null)
    return { info, state, presets, maps }
  }

  return {
    readController,
    readState,
    activeLedmap,
    maxSegmentCount,
    testConnection,
    applyState,
    applySegments,
    replaceSegments,
    savePreset,
    uploadLedmap,
  }
}
