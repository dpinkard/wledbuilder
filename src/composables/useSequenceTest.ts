import { ref } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useConnectionStore } from '@/stores/connection'
import { useWledApi } from './useWledApi'
import { useTempSegment } from './useTempSegment'
import { useToast } from './useToast'
import { planSweep } from '@/utils/sweep'

/**
 * Test a segment's order on the real strip: a bright block sweeps along the
 * segment in sequence order, so a reversed or out-of-order run is obvious.
 *
 * It lights map positions, so it only means anything if the controller is
 * running the same ledmap as this project. We check that first.
 */

const STEP_MS = 130 // about 8 steps a second
const FLASH_LOOK = { fx: 0 } // solid

const running = ref(false)
let cancelled = false

export function useSequenceTest() {
  const project = useProjectStore()
  const conn = useConnectionStore()
  const api = useWledApi()
  const temp = useTempSegment()
  const toast = useToast()

  async function start(segmentId: string): Promise<void> {
    if (running.value) return
    if (!conn.isConnected()) {
      toast.error('Connect to a controller first.')
      return
    }
    const length = project.sequenceOf(segmentId).length
    if (length < 2) return

    running.value = true
    cancelled = false
    temp.sweeping.value = true
    try {
      // The sweep lights map positions, so the controller must run this project's map
      const state = await api.readState()
      const onController = await api.activeLedmap(state.ledmap ?? 0)
      const mine = project.ledmap()
      const same = onController !== null && onController.length === mine.length && onController.every((v, i) => v === mine[i])
      if (!same) {
        toast.error(
          'The controller is not running this project\'s ledmap, so the sweep would light the wrong LEDs. ' +
          'Upload the ledmap and apply it first.',
        )
        return
      }

      for (const step of planSweep(project.mapStartOf(segmentId), length)) {
        if (cancelled) break
        const began = Date.now()
        if (!(await temp.show('sweep', step.start, step.stop, FLASH_LOOK))) {
          toast.error('No free segment slot on the controller to sweep with.')
          break
        }
        const wait = STEP_MS - (Date.now() - began)
        if (wait > 0) await new Promise(r => setTimeout(r, wait))
      }
    } catch (e: unknown) {
      toast.error(`Order test failed: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      await temp.remove('sweep')
      temp.sweeping.value = false
      running.value = false
    }
  }

  function stop() {
    cancelled = true
  }

  return { running, start, stop }
}
