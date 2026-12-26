export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const val = parseInt(clean, 16)
  return [(val >> 16) & 255, (val >> 8) & 255, val & 255]
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')
}

/** Returns a Tailwind text class for best contrast against a hex background */
export function contrastClass(hex: string): string {
  const [r, g, b] = hexToRgb(hex)
  const lum = 0.299 * r + 0.587 * g + 0.114 * b
  return lum > 140 ? 'text-gray-900' : 'text-white'
}

const PRESET_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
  '#f43f5e', '#06b6d4', '#a3e635', '#fb923c',
]

let colorCursor = 0
export function nextPresetColor(): string {
  return PRESET_COLORS[colorCursor++ % PRESET_COLORS.length]
}
