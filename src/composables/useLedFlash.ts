import { useWledApi } from './useWledApi'
import { useTempSegment } from './useTempSegment'
import { useToast } from './useToast'
import { logicalPositionOf } from '@/utils/ledPosition'

/**
 * Flash one physical LED on the connected controller so you can find it on
 * the strip: a temporary one-LED segment with the Blink effect (see
 * useTempSegment), removed after a moment.
 */

const FLASH_MS = 1600

// Shared so a new click can move or replace the previous flash.
let timer: ReturnType<typeof setTimeout> | null = null
let latest = 0
let lastErrorAt = 0

export function useLedFlash() {
  const api = useWledApi()
  const temp = useTempSegment()
  const toast = useToast()

  async function removeTemp() {
    if (timer) { clearTimeout(timer); timer = null }
    await temp.remove('flash')
  }

  async function flashLed(physical: number): Promise<void> {
    if (temp.sweeping.value) return // the order test is using the segment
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

      const shown = await temp.show('flash', position, position + 1, { fx: 1, sx: 230, ix: 128 }, state) // Blink
      if (!shown) {
        toast.error('No free segment slot on the controller to flash with.')
        return
      }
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
