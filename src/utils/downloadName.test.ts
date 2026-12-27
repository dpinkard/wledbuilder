import { describe, it, expect } from 'vitest'
import { downloadName } from './downloadName'

const now = new Date(2026, 11, 27, 8, 38, 56) // local time

describe('downloadName', () => {
  it.each([
    ['192.168.40.13', 80, '192.168.40.13_20261227-083856_ledmap1.json'],
    ['wled-kitchen.local', 80, 'wled-kitchen.local_20261227-083856_ledmap1.json'],
    ['192.168.40.13', 8080, '192.168.40.13-8080_20261227-083856_ledmap1.json'],
    ['fe80::1', 80, 'fe80-1_20261227-083856_ledmap1.json'],
    ['', 80, '20261227-083856_ledmap1.json'],
  ])('%s port %i', (host, port, want) => {
    expect(downloadName('ledmap1.json', { host, port, now })).toBe(want)
  })

  it('zero-pads month, day, hour, minute and second', () => {
    expect(downloadName('x.json', { host: '', port: 80, now: new Date(2026, 0, 5, 3, 4, 5) })).toBe('20260105-030405_x.json')
  })

  it('trims whitespace around the address', () => {
    expect(downloadName('x.json', { host: '  10.0.0.2 ', port: 80, now })).toBe('10.0.0.2_20261227-083856_x.json')
  })

  it('leaves out the host part when the address has no usable characters', () => {
    expect(downloadName('x.json', { host: ' :: ', port: 80, now })).toBe('20261227-083856_x.json')
  })

  it('keeps the base name as it is, including the project file ending', () => {
    const name = downloadName('Candy Cane.wledbuilder.json', { host: 'wled.local', port: 80, now })
    expect(name).toBe('wled.local_20261227-083856_Candy Cane.wledbuilder.json')
    expect(name.endsWith('.wledbuilder.json')).toBe(true)
  })

  it('makes names that sort in time order', () => {
    const at = (s: number) => downloadName('x.json', { host: 'h', port: 80, now: new Date(2026, 11, 27, 8, 38, s) })
    expect(at(9) < at(10)).toBe(true)
    expect(at(55) < downloadName('x.json', { host: 'h', port: 80, now: new Date(2026, 11, 27, 8, 39, 0) })).toBe(true)
  })

  it('only uses safe characters in the host and timestamp, for any address', () => {
    let seed = 5
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    const chars = 'ab.Z9-_:/\\ ?*"<>|[]%#@!~é'
    for (let t = 0; t < 500; t++) {
      const host = Array.from({ length: Math.floor(rnd() * 20) }, () => chars[Math.floor(rnd() * chars.length)]).join('')
      const port = rnd() < 0.5 ? 80 : 1 + Math.floor(rnd() * 65535)
      const name = downloadName('base.json', { host, port, now })
      expect(name.endsWith('_base.json'), name).toBe(true)
      const prefix = name.slice(0, -'_base.json'.length)
      expect(prefix, JSON.stringify(host)).toMatch(/^([A-Za-z0-9.]([A-Za-z0-9.-]*[A-Za-z0-9.])?_)?\d{8}-\d{6}$/)
    }
  })
})
