/**
 * Keyboard navigation for a wrapped grid of options (the sequence panel).
 *
 * Returns the index to move the active option to, or null if the key is not
 * a navigation key. Left, right, up and down stay put at the edges instead of
 * jumping; down from a row above a shorter last row lands on the last option.
 * Page keys move by whole visible rows and clamp to the ends.
 */
export function moveFocus(
  index: number,
  key: string,
  grid: { length: number; cols: number; page: number },
): number | null {
  const { length, cols, page } = grid
  if (length <= 0) return null
  const last = length - 1
  const row = Math.floor(index / cols)
  const lastRow = Math.floor(last / cols)

  switch (key) {
    case 'ArrowLeft': return index > 0 ? index - 1 : index
    case 'ArrowRight': return index < last ? index + 1 : index
    case 'ArrowUp': return index - cols >= 0 ? index - cols : index
    case 'ArrowDown':
      if (index + cols <= last) return index + cols
      return row < lastRow ? last : index
    case 'Home': return 0
    case 'End': return last
    case 'PageUp': return Math.max(0, index - Math.max(1, page) * cols)
    case 'PageDown': return Math.min(last, index + Math.max(1, page) * cols)
    default: return null
  }
}
