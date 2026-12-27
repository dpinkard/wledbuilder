import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useFileIO } from './useFileIO'
import { useConnectionStore } from '@/stores/connection'
import { useProjectStore } from '@/stores/project'

// The download goes through a temporary <a download="...">; capture its name.
const downloads: string[] = []

beforeEach(() => {
  setActivePinia(createPinia())
  downloads.length = 0
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 27, 8, 38, 56))
  vi.stubGlobal('document', {
    createElement: () => ({ href: '', download: '', click(this: { download: string }) { downloads.push(this.download) } }),
  })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('downloadFile', () => {
  it('prefixes the controller address and timestamp, and returns the name used', () => {
    const conn = useConnectionStore()
    conn.host = '192.168.40.13'
    const name = useFileIO().downloadFile('ledmap1.json', '{}')
    expect(name).toBe('192.168.40.13_20261227-083856_ledmap1.json')
    expect(downloads).toEqual([name])
  })

  it('uses only the timestamp when no address is entered', () => {
    expect(useFileIO().downloadFile('segments.json', '{}')).toBe('20261227-083856_segments.json')
  })

  it('includes a port other than 80', () => {
    const conn = useConnectionStore()
    conn.host = 'wled.local'
    conn.port = 8080
    expect(useFileIO().downloadFile('preset.json', '{}')).toBe('wled.local-8080_20261227-083856_preset.json')
  })
})

describe('saveProject', () => {
  it('keeps the .wledbuilder.json ending so Load still recognizes the file', () => {
    const project = useProjectStore()
    project.initProject(4, 'Cane')
    useConnectionStore().host = '192.168.40.13'
    const name = useFileIO().saveProject()
    expect(name).toBe('192.168.40.13_20261227-083856_Cane.wledbuilder.json')
    expect(name.endsWith('.wledbuilder.json')).toBe(true)
    expect(project.isDirty).toBe(false)
  })
})
