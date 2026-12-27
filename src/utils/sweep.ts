/**
 * Plan a sweep along a segment: a lit block that steps through map positions
 * [start, start + length) in order, so out-of-order or reversed runs show up.
 *
 * Short segments step one LED at a time. Long ones use a wider block so the
 * whole sweep takes at most `maxSteps` steps and stays under a few seconds.
 * The blocks cover every position exactly once, in order.
 */
export interface SweepStep {
  start: number // first map position lit
  stop: number  // one past the last
}

export function planSweep(start: number, length: number, maxSteps = 50): SweepStep[] {
  if (length <= 0) return []
  const block = Math.max(1, Math.ceil(length / Math.max(1, maxSteps)))
  const steps: SweepStep[] = []
  for (let at = 0; at < length; at += block) {
    steps.push({ start: start + at, stop: start + Math.min(length, at + block) })
  }
  return steps
}
