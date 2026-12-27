import { ref } from 'vue'
import { useWledApi } from './useWledApi'
import type { WledSegmentConfig } from '@/types'

/**
 * A temporary segment on the controller, drawn on top of the user's own,
 * for pointing at LEDs: the flash on click and the order test both use it.
 *
 * WLED's per-LED control (`seg.i`) freezes the segment it touches, which
 * would change the user's real segments. A separate segment with the highest
 * id leaves them alone, and later ids draw over earlier ones.
 *
 * It is found again by name, so a leftover from an interrupted session is
 * reused instead of piling up.
 *
 * There is only one such segment, so each use names itself as the owner. A
 * delayed removal (the flash's timer) can then fire after a different use (a
 * sweep) has taken over, and it must not delete the sweep's segment: removal
 * only happens for the current owner.
 */

export const TEMP_SEGMENT_NAME = 'wledbuilder-flash'

export type TempOwner = 'flash' | 'sweep'

// Shared, so the flash and the order test never use two segments at once
let tempId: number | null = null
let owner: TempOwner | null = null // who last drew it; only they may remove it
const sweeping = ref(false) // an order test is running; clicks must not move the segment

type State = { ledmap?: number; seg?: { id: number; n?: string }[] }
export type TempLook = Pick<WledSegmentConfig, 'fx' | 'sx' | 'ix'>

export function useTempSegment() {
  const api = useWledApi()

  /**
   * Draw the segment over [start, stop) and take ownership of it. Pass a state
   * you just read to save a request. Returns false when the controller has no
   * free segment slot.
   */
  async function show(as: TempOwner, start: number, stop: number, look: TempLook, state?: State): Promise<boolean> {
    const segs = (state ?? (await api.readState())).seg ?? []
    const leftover = segs.find(s => s.n === TEMP_SEGMENT_NAME)
    const id = tempId ?? leftover?.id ?? Math.max(-1, ...segs.map(s => s.id)) + 1
    if (id >= api.maxSegmentCount()) return false
    await api.applyState({
      seg: [{
        id,
        n: TEMP_SEGMENT_NAME,
        start,
        stop,
        col: [[255, 255, 255], [0, 0, 0], [0, 0, 0]],
        on: true,
        bri: 255,
        ...look,
      }],
    })
    tempId = id
    owner = as
    return true
  }

  /**
   * Remove the segment, but only if `as` still owns it. If another use has
   * drawn it since, this does nothing. Best effort: the next use finds a
   * leftover by name.
   */
  async function remove(as: TempOwner): Promise<void> {
    if (owner !== as) return
    const id = tempId
    tempId = null
    owner = null
    if (id === null) return
    try {
      await api.applyState({ seg: [{ id, start: 0, stop: 0 }] })
    } catch {
      // ignore
    }
  }

  return { show, remove, sweeping }
}
