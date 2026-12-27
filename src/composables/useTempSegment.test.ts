import { describe, it, expect, beforeEach, vi } from 'vitest'

// A controller we can inspect: the segments it has, and every state we send it.
const controller = vi.hoisted(() => ({
  seg: [] as { id: number; n?: string }[],
  sent: [] as { seg: { id: number; start: number; stop: number; n?: string }[] }[],
  maxSegments: 6,
}))

vi.mock('./useWledApi', () => ({
  useWledApi: () => ({
    readState: async () => ({ seg: controller.seg }),
    applyState: async (state: (typeof controller.sent)[number]) => { controller.sent.push(state) },
    maxSegmentCount: () => controller.maxSegments,
  }),
}))

const removals = () => controller.sent.filter(s => s.seg[0].stop === 0).map(s => s.seg[0].id)
const draws = () => controller.sent.filter(s => s.seg[0].stop !== 0)

// The module keeps shared state, so load a fresh copy for every test
async function load() {
  vi.resetModules()
  return (await import('./useTempSegment')).useTempSegment()
}

beforeEach(() => {
  controller.seg = [{ id: 0, n: 'Red' }, { id: 1, n: 'White' }]
  controller.sent = []
  controller.maxSegments = 6
})

describe('useTempSegment', () => {
  it('draws on the first free id, named so it can be found again, and reuses it', async () => {
    const temp = await load()
    expect(await temp.show('flash', 3, 4, { fx: 1 })).toBe(true)
    expect(draws()[0].seg[0]).toMatchObject({ id: 2, n: 'wledbuilder-flash', start: 3, stop: 4 })
    await temp.show('flash', 7, 8, { fx: 1 })
    expect(draws()[1].seg[0]).toMatchObject({ id: 2, start: 7, stop: 8 }) // moved, not duplicated
  })

  it('reuses a leftover segment from an interrupted session instead of adding another', async () => {
    controller.seg = [{ id: 0, n: 'Red' }, { id: 1, n: 'wledbuilder-flash' }, { id: 2, n: 'White' }]
    const temp = await load()
    await temp.show('flash', 0, 1, { fx: 1 })
    expect(draws()[0].seg[0].id).toBe(1)
  })

  it('reports when the controller has no free segment slot', async () => {
    controller.maxSegments = 2 // ids 0 and 1 are taken
    const temp = await load()
    expect(await temp.show('flash', 0, 1, { fx: 1 })).toBe(false)
    expect(controller.sent).toHaveLength(0)
  })

  it('removes the segment for its owner and then forgets it', async () => {
    const temp = await load()
    await temp.show('flash', 3, 4, { fx: 1 })
    await temp.remove('flash')
    expect(removals()).toEqual([2])
    await temp.remove('flash') // nothing left to remove
    expect(removals()).toEqual([2])
  })

  it('a flash timer that fires during a sweep does not delete the sweep\'s segment', async () => {
    const temp = await load()
    await temp.show('flash', 3, 4, { fx: 1 })  // click: a flash, with a removal timer pending
    await temp.show('sweep', 4, 5, { fx: 0 })  // Test order starts before that timer fires
    await temp.remove('flash')                 // ...and now the flash timer fires
    expect(removals()).toEqual([])             // the sweep's segment is still there
    await temp.show('sweep', 5, 6, { fx: 0 })
    expect(draws().at(-1)!.seg[0]).toMatchObject({ id: 2, start: 5, stop: 6 }) // same segment, no re-add
    await temp.remove('sweep')                 // the sweep ends and cleans up
    expect(removals()).toEqual([2])
  })

  it('a finished sweep does not delete a flash that came after it', async () => {
    const temp = await load()
    await temp.show('sweep', 4, 5, { fx: 0 })
    await temp.show('flash', 9, 10, { fx: 1 })
    await temp.remove('sweep')
    expect(removals()).toEqual([])
  })
})
