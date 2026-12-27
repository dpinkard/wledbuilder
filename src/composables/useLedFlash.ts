import { useWledApi } from './useWledApi'
import { useToast } from './useToast'
import { logicalPositionOf } from '@/utils/ledPosition'

/**
 * Flash one physical LED on the connected controller so you can find it on
 * the strip.
 *
 * WLED's per-LED control (`seg.i`) freezes the segment it touches, which
 * would change your real segments. Instead we add a temporary one-LED
 * segment with the Blink effect on top of everything, then remove it. Later
 * segment ids draw over earlier ones, and your own segments are never
 * modified.
 */

const FLASH_NAME = 'wledbuilder-flash'
const FLASH_MS = 1600

// Shared so a new click can move or replace the previous flash.
let tempId: number | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let latest = 0
let lastErrorAt = 0

export function useLedFlash() {
  const api = useWledApi()
  const toast = useToast()

  async function removeTemp() {
    if (timer) { clearTimeout(timer); timer = null }
    const id = tempId
    tempId = null
    if (id === null) return
    try {
      await api.applyState({ seg: [{ id, start: 0, stop: 0 }] })
    } catch {
      // Best effort: the next flash reuses a leftover segment by its name.
    }
  }

  async function flashLed(physical: number): Promise<void> {
    const mine = ++latest // a newer click supersedes this one
    try {
      const state = await api.readState()
      if (mine !== latest) return

      const map = await api.activeLedmap(state.ledmap ?? 0)
      if (mine !== latest) return

      const position = logicalPositionOf(map, physical)
      if (position === null) {
        toast.info(`LED ${physical} isn't in the controller's active ledmap (unassigned LEDs are written as -1), so it can't be lit.`)
        return
      }

      const segs = state.seg ?? []
      const leftover = segs.find(s => s.n === FLASH_NAME)
      const id = tempId ?? leftover?.id ?? Math.max(-1, ...segs.map(s => s.id)) + 1
      if (id >= api.maxSegmentCount()) {
        toast.error('No free segment slot on the controller to flash with.')
        return
      }

      await api.applyState({
        seg: [{
          id,
          n: FLASH_NAME,
          start: position,
          stop: position + 1,
          col: [[255, 255, 255], [0, 0, 0], [0, 0, 0]],
          fx: 1, // Blink
          sx: 230,
          ix: 128,
          on: true,
          bri: 255,
        }],
      })
      tempId = id
      if (timer) clearTimeout(timer)
      timer = setTimeout(removeTemp, FLASH_MS)
    } catch (e: unknown) {
      const now = Date.now()
      if (now - lastErrorAt > 5000) { // don't stack an error per click
        lastErrorAt = now
        toast.error(`Couldn't flash LED ${physical}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
  }

  return { flashLed, removeTemp }
}
