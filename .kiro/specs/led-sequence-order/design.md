# LED Sequence Ordering: Design

## Approach

Keep `Led.segmentId` as the source of truth for **membership**, and add a separate, optional **sequence** per segment for **order**. A segment with no stored sequence is in default order (ascending), which is exactly today's behavior. That makes every existing project and every existing export unchanged.

```
membership:  leds[i].segmentId          (existing)
order:       sequences[segmentId]       (new, only for segments in custom order)
```

The sequence is always read through a function that reconciles it with the segment's current members, so it can never list a missing LED, omit a present one, or repeat one (requirement 3.6). Bad data from a hand-edited file or a missed code path is healed instead of crashing or losing an LED.

## Data model

```ts
// project store
sequences: Record<string /* segmentId */, number[]>   // custom orders only

// types.ts
interface ProjectFile {
  version: 1 | 2
  ...existing fields
  sequences?: (number[] | null)[]   // v2: aligned with segments[]; null = default order
}
```

`sequenceOf(segmentId)` returns the ordered physical indices for a segment:

```
members = LEDs whose segmentId matches, ascending
custom  = sequences[segmentId]
if no custom: return members
return [ ...custom.filter(p => p is in members), ...members not in custom ]
```

Stale entries are pruned whenever membership changes (`assignLeds`, `unassignLeds`, `deleteSegment`), by rewriting each custom list through the same reconcile. Without that, an LED unassigned and later reassigned would jump back to its old position instead of the end (requirement 3.2).

## Pure functions: `src/utils/sequence.ts`

No Vue, no DOM, `.ts` import specifiers, so they run directly under Node, like `controllerImport.ts`.

| Function | Purpose |
|---|---|
| `reconcile(custom, members)` | Heal a sequence against current members. Idempotent. |
| `isAscending(seq)` | A sequence equal to default order is stored as "none". |
| `moveBlock(seq, selected, to)` | Remove the selected LEDs (keeping their relative order) and insert them at index `to` of the remainder. Drag and Start/End use this. |
| `nudge(seq, selected, delta)` | Move the selected block earlier or later, clamped at the ends. Built on `moveBlock`. |
| `reverse(seq)` | Reverse the whole sequence. |
| `reverseRun(seq, selected)` | Reverse the selected LEDs in place. Returns `null` unless they are one contiguous run. |
| `buildMap(segmentsInOrder, sequenceOf, unassignedCount)` | The ledmap: each segment's sequence, then one `-1` per unassigned LED. |

`generateLedmap()` in `useExport.ts` becomes a thin call to `buildMap`. With no custom sequences it produces the same array as today (requirement 4.3).

## Store changes (`stores/project.ts`)

- Add `sequences` and `sequenceOf(id)`.
- Add actions, each wrapped in `pushUndo()` and setting `isDirty`: `moveInSequence(id, selected, to)`, `nudgeInSequence(id, selected, delta)`, `reverseSequence(id)`, `reverseRunInSequence(id, selected)`, `sortSequence(id)`. All route through a private `setSequence(id, seq)` that stores nothing when the result is ascending, so "Custom order" disappears by itself when the user puts things back.
- Undo/redo snapshots grow from `segmentId[]` to `{ assignments, sequences }`. Restoring replaces both. Snapshot size stays small: custom lists are numbers, and the existing per-LED id strings dominate.
- `initProject` and `loadProjectFromData` reset `sequences`.

## Project file (version 2)

```json
{ "version": 2, "name": "...", "ledCount": 150,
  "segments": [ ... ],
  "leds": [0, 0, 1, null],
  "sequences": [ [5, 4, 3, 2, 1, 0], null ] }
```

- `sequences[k]` belongs to `segments[k]`. `null` means default order.
- Writing: always version 2. Reading: version 1 loads with no sequences; version above 2 throws "This project was saved by a newer version of WLED Builder."
- Reading a sequence passes it through `reconcile` (requirement 5.4).
- Older builds of the app reject version 2 with their existing "Unsupported project file version" error. That is acceptable for a pre-1.0 project, and the README notes it.

## Import (`utils/controllerImport.ts`)

`buildProjectFile` already walks `map[start..stop)` for each segment. It currently records only the owner of each physical LED. It will also collect, per kept segment, the physical LEDs in the order the walk visits them, skipping `-1`, out-of-range entries, and LEDs a later overlapping segment took over. A segment whose list is ascending gets `null`. The result is returned as `file.sequences`, aligned with the final segment list (after empty segments are dropped and renumbered).

`ImportStats` gains `customOrder: number` (segments with a non-ascending sequence), shown in the import dialog (requirement 6.3).

WLED's per-segment `rev` flag is not read (requirement 6.4). It reverses how a segment is drawn, separate from the map, and mapping it into a sequence would change what the user sees in the app compared to the controller's own map.

## UI

New component `SequencePanel.vue`, a collapsible panel under the LED grid in `LedCanvas.vue`:

```
┌ LED grid (flex-1) ──────────────────────────────────────────┐
│ ...                                                         │
├ Sequence: Red · 82 LEDs · map positions 1-82 · Custom order [▾] ┤
│ [◀ Earlier][Later ▶][⇤ Start][End ⇥] [Reverse][Reverse sel.]│
│ [Sort ascending][Test order]                                │
│ ① 7  ② 6  ③ 5  ④ 4  ⑤ 3  ⑥ 2 ...  (tiles, position + LED #)│
└─────────────────────────────────────────────────────────────┘
```

- It follows `selection.activeSegmentId`. With no active segment, or a segment of fewer than 2 LEDs, it shows a short hint and the buttons are disabled.
- `SequenceTile.vue` shows position and physical number. It shares the existing selection store, so selection stays in sync with the grid (1.4), and calls `flashLed` on click (1.5).
- **Drag:** HTML5 drag, using the same approach as segment reordering in `SegmentPanel.vue`. If the dragged tile is selected, all selected tiles of this segment move as a block. Otherwise only that tile moves and becomes the selection. A drop marker shows the insertion point.
- **Keyboard:** the sequence row is focusable. Alt+Left and Alt+Right nudge the selection. Reverse and Sort are buttons reachable by Tab (8.4).
- Selection can include LEDs from other segments. Operations act on the part of the selection that is in this sequence. If that part is empty, selection-based buttons are disabled.
- 2,000 tiles render like the main grid does today (about 50 ms), so no virtualization is added (8.3). If a later measurement shows a problem, windowing is a contained change inside the panel.

## Test order (requirement 7.1)

New `composables/useSequenceTest.ts`.

1. **Check the map first.** Fetch the controller's active ledmap with `activeLedmap` and compare it to `generateLedmap()`. If it differs, tell the user to upload the ledmap first and stop. Otherwise the sweep would light the wrong LEDs.
2. **Sweep.** Reuse the temporary one-LED segment from flash-on-click (`wledbuilder-flash`, Blink off, solid white). Step its `start` through the segment's logical range `[segStart, segStop)`. The segment's start is the sum of earlier segments' LED counts, the same value `generateSegmentConfig` uses.
3. **Pace.** About 8 steps per second. For long segments, advance by a stride of `ceil(length / 50)` so a sweep never takes more than about 7 seconds.
4. **Stop and clean up.** A Stop button, leaving the page, or the end of the sweep removes the temporary segment. Starting a new sweep or a flash replaces the old one. The user's own segments are never modified.

This reuses the temporary-segment mechanism and the id selection that `useLedFlash.ts` already has. The shared part (find or pick a free id, post, remove) should be extracted into one helper rather than copied.

## Interactions with existing features

| Feature | Effect |
|---|---|
| Flash on click | Unchanged. It finds the LED through the map active on the controller, so it follows the new order once uploaded. |
| Live preview | Unchanged. It colors whole segments by range, which order does not affect. |
| Apply segments / preset | Unchanged. Ranges depend on LED counts only. |
| Download `ledmapN.json` / Upload ledmap | Written in sequence order. |
| Import from controller | Preserves order (above). |
| Undo / redo | Covers order (above). |

## Testing

All the logic worth testing is in pure functions, so the plan is Node-runnable tests, like the 200-run round trip used for import:

- **Operations:** `moveBlock`, `nudge`, `reverse`, `reverseRun` preserve the set of LEDs and the relative order of unmoved ones. `reverse` twice is the identity. `reverseRun` returns `null` for a non-contiguous selection.
- **Reconcile:** idempotent. Handles removed members, new members (appended ascending), and duplicates.
- **Export parity:** with no custom orders, `buildMap` equals the current algorithm on random assignments.
- **Round trip:** random assignments with random sequences go through map and segment export, then `buildProjectFile`, and come back with the same assignments and the same sequences (8.2). This includes `-1` entries and overlapping segments.
- **Project file:** version 1 loads as default order. Version 2 round-trips. A corrupt sequence is repaired. A version 3 file is refused.

Browser checks against the demo and fake controllers cover the drag, keyboard and Test order flows.

## Decision needed: where do the tests live?

The repository has no test framework, and the existing tests are throwaway scripts outside it. This feature is the first one where the logic is large enough that keeping tests only in `/tmp` is a real risk. Options:

1. **Add Vitest** (a dev dependency that uses the existing Vite config). Tests live in the repo and run with `npm test`. Recommended.
2. **Plain Node scripts** in `tests/`, run with `node --experimental-strip-types`. No dependency, but this needs Node 22.6+ while `engines` allows 20.19.
3. **Keep scratch scripts.** Cheapest, but nothing protects the feature from regressions.

The task list assumes option 1 and marks it as a separate first task, so it can be dropped without touching the rest.
