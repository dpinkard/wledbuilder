/**
 * A segment's sequence: the physical LEDs of one segment, in the order they
 * appear in the ledmap. Pure functions only, so they run (and test) without
 * Vue or the DOM.
 *
 * Position i of a ledmap shows physical LED map[i], so the order of a
 * sequence is what an effect sees as "first", "next" and "last".
 */

export type Direction = 'up' | 'down'

type LedSet = Iterable<number>
const asSet = (leds: LedSet): Set<number> => (leds instanceof Set ? leds : new Set(leds))

/**
 * The direction the sequence runs at position i, read from the neighbor
 * after it, or the one before it if i is last. A lone member counts as 'up'.
 */
export function directionAt(seq: number[], i: number): Direction {
  if (i + 1 < seq.length) return seq[i + 1] > seq[i] ? 'up' : 'down'
  if (i > 0) return seq[i] > seq[i - 1] ? 'up' : 'down'
  return 'up'
}

/** Strictly ascending: the segment is in physical order. */
export function isPhysicalOrder(seq: number[]): boolean {
  return seq.every((v, i) => i === 0 || v > seq[i - 1])
}

function isDescending(seq: number[]): boolean {
  return seq.every((v, i) => i === 0 || v < seq[i - 1])
}

/**
 * Add one LED next to its anchor: the member with the next lowest physical
 * index, or the lowest member when every member is higher. It goes on the
 * side that continues the direction the sequence runs at the anchor.
 */
export function placeAdjacent(seq: number[], led: number): number[] {
  if (seq.length === 0) return [led]

  let anchorIndex = -1 // greatest member below led
  let lowestIndex = 0  // lowest member overall
  for (let i = 0; i < seq.length; i++) {
    const v = seq[i]
    if (v === led) return seq
    if (v < led && (anchorIndex === -1 || v > seq[anchorIndex])) anchorIndex = i
    if (v < seq[lowestIndex]) lowestIndex = i
  }
  const i = anchorIndex === -1 ? lowestIndex : anchorIndex
  const anchor = seq[i]
  const after = directionAt(seq, i) === 'up' ? led > anchor : led < anchor
  const at = after ? i + 1 : i
  return [...seq.slice(0, at), led, ...seq.slice(at)]
}

/**
 * Add several LEDs, one at a time in ascending physical order, each against
 * the sequence as it stands. A run therefore stays together.
 *
 * Fast path: the rule keeps an ascending or descending sequence ascending or
 * descending (an empty or single-member one becomes ascending), so the result
 * is simply the sorted union. Only a hand-shuffled sequence needs the rule.
 */
export function placeMany(seq: number[], leds: LedSet): number[] {
  const have = new Set(seq)
  const add = [...new Set(leds)].filter(l => !have.has(l)).sort((a, b) => a - b)
  if (add.length === 0) return seq
  if (seq.length <= 1 || isPhysicalOrder(seq)) return [...seq, ...add].sort((a, b) => a - b)
  if (isDescending(seq)) return [...seq, ...add].sort((a, b) => b - a)
  return add.reduce(placeAdjacent, seq)
}

/** Remove LEDs, keeping the rest in order. */
export function removeLeds(seq: number[], leds: LedSet): number[] {
  const gone = asSet(leds)
  return seq.filter(l => !gone.has(l))
}

/**
 * Make a stored sequence agree with the segment's real members: keep the
 * listed members in order, drop repeats and strangers, then place any missing
 * members by the placement rule. Idempotent.
 */
export function reconcile(seq: number[] | undefined, members: number[]): number[] {
  const memberSet = new Set(members)
  const seen = new Set<number>()
  const kept: number[] = []
  for (const l of seq ?? []) {
    if (memberSet.has(l) && !seen.has(l)) { seen.add(l); kept.push(l) }
  }
  const missing = members.filter(l => !seen.has(l))
  return missing.length ? placeMany(kept, missing) : kept
}

/**
 * Move the selected LEDs, as one block in their current relative order, so
 * the block starts at index `to` of the sequence with them removed.
 */
export function moveBlock(seq: number[], selected: LedSet, to: number): number[] {
  const sel = asSet(selected)
  const block = seq.filter(l => sel.has(l))
  if (block.length === 0) return seq
  const rest = seq.filter(l => !sel.has(l))
  const at = Math.max(0, Math.min(rest.length, to))
  return [...rest.slice(0, at), ...block, ...rest.slice(at)]
}

/**
 * Move each selected LED one step per unit of `delta`, later (positive) or
 * earlier (negative). An LED stops at the end, or behind a neighbor that
 * can't move. Gaps between selected LEDs are kept.
 */
export function nudge(seq: number[], selected: LedSet, delta: number): number[] {
  const sel = asSet(selected)
  const out = [...seq]
  const steps = Math.abs(Math.trunc(delta))
  for (let s = 0; s < steps; s++) {
    if (delta > 0) {
      for (let i = out.length - 2; i >= 0; i--) {
        if (sel.has(out[i]) && !sel.has(out[i + 1])) [out[i], out[i + 1]] = [out[i + 1], out[i]]
      }
    } else {
      for (let i = 1; i < out.length; i++) {
        if (sel.has(out[i]) && !sel.has(out[i - 1])) [out[i], out[i - 1]] = [out[i - 1], out[i]]
      }
    }
  }
  return out
}

/** The whole sequence, last to first. */
export function reverse(seq: number[]): number[] {
  return [...seq].reverse()
}

/**
 * Reverse just the selected LEDs, in place. They must form one contiguous run
 * in the sequence; otherwise (or with nothing selected) returns null.
 */
export function reverseRun(seq: number[], selected: LedSet): number[] | null {
  const sel = asSet(selected)
  const at = seq.flatMap((l, i) => (sel.has(l) ? [i] : []))
  if (at.length === 0) return null
  if (at[at.length - 1] - at[0] !== at.length - 1) return null
  return [...seq.slice(0, at[0]), ...seq.slice(at[0], at[at.length - 1] + 1).reverse(), ...seq.slice(at[at.length - 1] + 1)]
}

/** Physical order: ascending. */
export function sortPhysical(seq: number[]): number[] {
  return [...seq].sort((a, b) => a - b)
}

/**
 * The ledmap: each segment's sequence in segment order, then one -1
 * ("no pixel here") per unassigned LED.
 */
export function buildMap(segmentIds: string[], sequenceOf: (id: string) => number[], unassignedCount: number): number[] {
  const map: number[] = []
  for (const id of segmentIds) map.push(...sequenceOf(id))
  for (let i = 0; i < unassignedCount; i++) map.push(-1)
  return map
}
