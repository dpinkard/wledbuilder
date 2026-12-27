/**
 * Where a physical LED shows up on the controller's remapped strip.
 *
 * A ledmap says logical position i shows physical LED map[i]. Segment
 * ranges and individual-LED commands use logical positions, so to light
 * physical LED p we need the i where map[i] === p. With no map, logical
 * and physical positions are the same.
 *
 * Returns null when the LED isn't in the map (it can't be lit).
 */
export function logicalPositionOf(map: number[] | null, physical: number): number | null {
  if (!map) return physical
  const i = map.indexOf(physical)
  return i === -1 ? null : i
}
