# LED Sequence Ordering: Design

## Approach

Every segment owns an explicit, ordered **sequence** of physical LEDs, stored in the project next to the assignments. That sequence is what gets written into the ledmap. `Led.segmentId` still says which segment an LED belongs to (membership); the sequence says where it sits (order). The two are updated together, in the same undo step.

```
membership:  leds[i].segmentId          (existing)
order:       sequences[segmentId]       (new: one ordered list per segment, always present)
```

Because new LEDs are placed by the rule "immediately after the existing member with the next lowest physical index", a segment in physical order stays in physical order as LEDs are added. Existing projects and exports are therefore unchanged, with no "custom order" special case anywhere in the code.

## Placement rule

`placeAdjacent(sequence, led)`:

1. If `led` is already in the sequence, return it unchanged.
2. If the sequence is empty, return `[led]`.
3. Let `below` be the member with the greatest physical index that is less than `led`. If one exists, insert `led` immediately after it.
4. Otherwise `led` is lower than every member. Insert it immediately before the member with the lowest physical index.

`placeMany(sequence, leds)` applies `placeAdjacent` to the LEDs in ascending physical order, each against the sequence as it stands.

Worked examples:

| Sequence | Add | Result | Why |
|---|---|---|---|
| `[]` | `3, 4, 5` | `[3, 4, 5]` | Empty segment, ascending |
| `[3, 4, 5]` | `6` | `[3, 4, 5, 6]` | After its next lowest, 5 |
| `[3, 5]` | `4` | `[3, 4, 5]` | After 3 |
| `[5, 6, 7]` | `3` | `[3, 5, 6, 7]` | Lower than all: before 5 |
| `[3, 4, 5]` | `6, 7, 8` | `[3, 4, 5, 6, 7, 8]` | 6 after 5, then 7 after 6, then 8 after 7 |
| `[9, 3, 6]` | `5` | `[9, 3, 5, 6]` | After 3 (next lowest), wherever 3 is |
| `[7, 6, 5]` (reversed) | `8` | `[7, 8, 6, 5]` | After 7. Literal rule; see open question 1 |
| `[7, 6, 5]` (reversed) | `4` | `[7, 6, 4, 5]` | Before 5. Literal rule; see open question 1 |

The last two rows are the known weak spot. The user can fix them by dragging, and the requirement keeps the rule the user gave. Open question 1 in the requirements asks whether to add a direction-aware variant. If yes, only `placeAdjacent` changes.

## Data model

```ts
// project store
sequences: Record<string /* segmentId */, number[]>   // one entry per segment, always

// types.ts
interface ProjectFile {
  version: 1 | 2
  ...existing fields
  sequences?: number[][]   // v2: aligned with segments[], the LEDs of each in order
}
```

`sequenceOf(segmentId)` reads `sequences[segmentId]` through `reconcile` as a safety net, so a bad sequence from a hand-edited file or a missed code path is healed instead of crashing or losing an LED (requirements 3.7, 5.4):

```
reconcile(sequence, members):
  kept    = sequence, keeping only members, dropping repeats
  missing = members not in kept, ascending
  return placeMany(kept, missing)
```

The store's own actions keep sequences consistent as they go, so `reconcile` normally changes nothing.

## Pure functions: `src/utils/sequence.ts`

No Vue, no DOM, and `.ts` import specifiers so they run directly under Node, like `controllerImport.ts`.

| Function | Purpose |
|---|---|
| `placeAdjacent(seq, led)`, `placeMany(seq, leds)` | The placement rule above. |
| `removeLeds(seq, leds)` | Remove LEDs, keeping the rest in order. |
| `reconcile(seq, members)` | Heal a sequence against its members. Idempotent. |
| `isPhysicalOrder(seq)` | Drives the informational label (1.3). |
| `moveBlock(seq, selected, to)` | Remove the selected LEDs (keeping their relative order) and insert them at index `to` of the remainder. Drag and the Start/End buttons use this. |
| `nudge(seq, selected, delta)` | Move the selected block earlier or later, clamped at the ends. Built on `moveBlock`. |
| `reverse(seq)` | Reverse the whole sequence. |
| `reverseRun(seq, selected)` | Reverse the selected LEDs in place. Returns `null` unless they are one contiguous run. |
| `sortPhysical(seq)` | Ascending. Backs "Restore physical order". |
| `buildMap(segmentsInOrder, sequenceOf, unassignedCount)` | The ledmap: each segment's sequence, then one `-1` per unassigned LED. |

`generateLedmap()` in `useExport.ts` becomes a thin call to `buildMap`.

## Store changes (`stores/project.ts`)

- Add `sequences` and `sequenceOf(id)`. `addSegment` creates an empty sequence. `initProject` and `loadProjectFromData` reset them.
- `assignLeds(indices, segmentId)`: for each LED, remove it from the sequence of its old segment (if any), then `placeMany` the batch into the target. Unassigning removes only. `deleteSegment` drops the segment's sequence. All of it happens inside the existing single `pushUndo()` for the action.
- New actions, each one undo step that sets `isDirty`: `moveInSequence(id, selected, to)`, `nudgeInSequence(id, selected, delta)`, `reverseSequence(id)`, `reverseRunInSequence(id, selected)`, `restorePhysicalOrder(id)`. They share a private `setSequence(id, seq)`.
- Undo/redo snapshots grow from `segmentId[]` to `{ assignments, sequences }`, and restoring replaces both. Snapshot size stays small: the sequences are numbers, and the existing per-LED id strings dominate.

## Project file (version 2)

```json
{ "version": 2, "name": "...", "ledCount": 150,
  "segments": [ ... ],
  "leds": [0, 0, 1, null],
  "sequences": [ [1, 0], [2] ] }
```

- `sequences[k]` belongs to `segments[k]` and lists that segment's physical LEDs in order.
- Writing: always version 2. Reading: version 1 builds each sequence in physical order from `leds`. Version 2 reads `sequences` and passes each through `reconcile`. A version above 2 throws "This project was saved by a newer version of WLED Builder."
- Older builds of the app reject version 2 with their existing "Unsupported project file version" error. That is acceptable for a pre-1.0 project, and the README notes it.

## Import (`utils/controllerImport.ts`)

`buildProjectFile` already walks `map[start..stop)` for each segment, recording only the owner of each physical LED. It will also collect, per kept segment, the LEDs in the order the walk visits them, skipping `-1`, out-of-range entries, and LEDs a later overlapping segment took over. Without a map the walk is `start..stop`, which is physical order. The lists are returned as `file.sequences`, aligned with the final segment list (after empty segments are dropped and renumbered).

`ImportStats` gains `reordered: number`, the count of segments not in physical order, shown in the import dialog (requirement 6.3).

WLED's per-segment `rev` flag is not read (requirement 6.4). It reverses how a segment is drawn, separately from the map, and folding it into a sequence would make the app disagree with the controller's own map.

## UI

New component `SequencePanel.vue`, a collapsible panel under the LED grid in `LedCanvas.vue`:

```
┌ LED grid (flex-1) ──────────────────────────────────────────┐
│ ...                                                         │
├ Sequence: Red · 82 LEDs · map positions 1-82 · Reordered [▾]┤
│ [◀ Earlier][Later ▶][⇤ Start][End ⇥] [Reverse][Reverse sel.]│
│ [Restore physical order][Test order]                        │
│ ① 7  ② 6  ③ 5  ④ 4  ⑤ 3  ⑥ 2 ...  (tiles, position + LED #)│
└─────────────────────────────────────────────────────────────┘
```

- It follows `selection.activeSegmentId`. With no active segment, or a segment of fewer than 2 LEDs, it shows a short hint and the buttons are disabled.
- `SequenceTile.vue` shows position and physical number. It shares the existing selection store, so selection stays in sync with the grid (1.4), and calls `flashLed` on click (1.5).
- **Drag:** HTML5 drag, using the same approach as segment reordering in `SegmentPanel.vue`. If the dragged tile is selected, all selected tiles of this segment move as a block. Otherwise only that tile moves and becomes the selection. A drop marker shows the insertion point.
- **Keyboard:** the sequence row is focusable. Alt+Left and Alt+Right nudge the selection. Reverse and Restore are buttons reachable by Tab (8.4).
- Selection can include LEDs from other segments. Operations act on the part of the selection that is in this sequence. If that part is empty, selection-based buttons are disabled.
- 2,000 tiles render like the main grid does today (about 50 ms), so no virtualization is added (8.3). If a later measurement shows a problem, windowing is a contained change inside the panel.

## Test order (requirement 7.1)

New `composables/useSequenceTest.ts`.

1. **Check the map first.** Fetch the controller's active ledmap with `activeLedmap` and compare it to `generateLedmap()`. If it differs, tell the user to upload the ledmap first and stop. Otherwise the sweep would light the wrong LEDs.
2. **Sweep.** Reuse the temporary one-LED segment from flash-on-click (`wledbuilder-flash`, solid white). Step its `start` through the segment's logical range `[segStart, segStop)`. The segment's start is the sum of earlier segments' LED counts, the same value `generateSegmentConfig` uses.
3. **Pace.** About 8 steps per second. For long segments, advance by a stride of `ceil(length / 50)` so a sweep never takes more than about 7 seconds.
4. **Stop and clean up.** A Stop button, leaving the page, or the end of the sweep removes the temporary segment. Starting a new sweep or a flash replaces the old one. The user's own segments are never modified.

The shared part of this and `useLedFlash.ts` (find or pick a free id, post, remove) should be extracted into one helper rather than copied.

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

- **Placement:** every row of the worked-examples table, plus: placing a batch gives the same result as placing its LEDs one by one in ascending order; placing never removes or reorders existing LEDs; a segment in physical order stays in physical order after any additions (3.8, 8.5).
- **Operations:** `moveBlock`, `nudge`, `reverse`, `reverseRun` preserve the LED set and the relative order of unmoved ones. `reverse` twice is the identity. `reverseRun` returns `null` for a non-contiguous selection.
- **Reconcile:** idempotent. Handles removed members, new members, and duplicates.
- **Export parity:** for random projects that never reorder, `buildMap` equals the current algorithm (4.3).
- **Round trip:** random assignments with random sequences go through map and segment export, then `buildProjectFile`, and come back with the same assignments and sequences (8.2). This includes `-1` entries and overlapping segments.
- **Project file:** version 1 loads in physical order. Version 2 round-trips. A corrupt sequence is repaired. A version 3 file is refused.

Browser checks against the demo and fake controllers cover the drag, keyboard and Test order flows.

## Decision needed: where do the tests live?

The repository has no test framework, and the existing tests are throwaway scripts outside it. This feature is the first one where the logic is large enough that keeping tests only in `/tmp` is a real risk. Options:

1. **Add Vitest** (a dev dependency that uses the existing Vite config). Tests live in the repo and run with `npm test`. Recommended.
2. **Plain Node scripts** in `tests/`, run with `node --experimental-strip-types`. No dependency, but this needs Node 22.6+ while `engines` allows 20.19.
3. **Keep scratch scripts.** Cheapest, but nothing protects the feature from regressions.

The task list assumes option 1 and marks it as a separate first task, so it can be dropped without touching the rest.
