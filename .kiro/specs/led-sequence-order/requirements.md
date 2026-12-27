# LED Sequence Ordering: Requirements

## Problem

A segment's LEDs always appear in the ledmap in ascending physical order. That is fine when the strip is wired in the order you want the effect to run, but often it isn't. A candy cane stripe wound the other way, a segment whose LEDs were picked up in the wrong order, or a run that should start in the middle all end up in the wrong sequence. Effects such as Chase and Scanner then move the wrong way, or jump.

The ledmap already encodes order (position `i` shows physical LED `map[i]`). The app just never lets the user choose it. This feature lets the user set the order of LEDs **within each segment**, and carries that order into the exported ledmap, the saved project, undo, and import.

Today's behavior to change:
- `generateLedmap` sorts every segment's LEDs ascending by physical index.
- Importing a map from the controller discards the order inside each segment, so re-exporting silently re-sorts it.
- Undo snapshots and the project file store only which segment an LED belongs to.

## Terms

- **Sequence:** the ordered list of physical LEDs in one segment, as they appear in the ledmap. Position 1 is the segment's first LED.
- **Default order:** ascending by physical index. This is how every project behaves today.
- **Custom order:** any other order the user has set.

## Requirements

### 1. Viewing a sequence
- 1.1 The user can see the sequence of the active segment as an ordered row of tiles. Each tile shows its position in the segment and its physical LED number, and uses the segment's color.
- 1.2 The view shows one segment at a time (the active one) and states where that segment sits in the ledmap, for example "map positions 41 to 122", so the user can match it to the exported file.
- 1.3 A segment in default order is labeled as such. A segment in custom order is labeled **Custom order**.
- 1.4 Selecting a tile selects that physical LED, using the same selection as the main LED grid. Selection stays in sync between the two views.
- 1.5 With a controller connected and flash-on-click enabled, clicking a tile in the sequence view flashes that LED on the strip, as it does in the main grid.

### 2. Reordering
- 2.1 The user can drag a tile, or a selected group of tiles, to a new position in the sequence. A dragged group keeps its internal order.
- 2.2 The user can move the selected LEDs one position earlier or later, and to the start or end, using buttons and keyboard shortcuts (Alt+Left, Alt+Right).
- 2.3 The user can **reverse** the whole segment with one action. This is the most common fix, for a run that is wired the other way.
- 2.4 The user can reverse just the selected LEDs, when they form one contiguous run in the sequence. If they don't, the action is disabled and says why.
- 2.5 The user can **sort ascending** to return a segment to default order.
- 2.6 Reordering never changes which segment an LED belongs to, and never changes how many LEDs a segment has.
- 2.7 Every reorder action is one undoable step. Undo and redo restore the order, not just the assignments.

### 3. Interaction with assignment
- 3.1 A segment in default order stays in default order when LEDs are assigned or unassigned. It always lists its LEDs ascending, exactly as today.
- 3.2 LEDs assigned to a segment in custom order are added at the end of its sequence, in ascending order among themselves. Existing order is untouched.
- 3.3 Unassigning an LED removes it from its sequence. The remaining LEDs keep their relative order.
- 3.4 Moving an LED to a different segment removes it from the old sequence and adds it at the end of the new one.
- 3.5 Deleting a segment discards its sequence. Reordering segments (the existing drag in the segment list) doesn't change any segment's internal sequence.
- 3.6 Sequences stay consistent however the user edits: a sequence never lists an LED that isn't in the segment, never omits one that is, and never lists one twice.

### 4. Ledmap and segment export
- 4.1 The exported `ledmap<N>.json` lists each segment's LEDs in its sequence, in segment order. Unassigned LEDs remain `-1` entries at the end, as today.
- 4.2 Segment `start`/`stop` ranges are unchanged by reordering, because they depend only on how many LEDs each segment has.
- 4.3 A project with no custom orders exports a map identical to the current one, byte for byte.
- 4.4 The preset and **Apply segments** actions need no change in their requests. After **Upload ledmap**, the controller's strip runs in the new order.

### 5. Saving and loading
- 5.1 The project file stores each custom sequence. Loading it restores the exact order.
- 5.2 Project files saved by earlier versions (version 1) still load, with every segment in default order.
- 5.3 A project file with a newer version than the app understands is refused with a clear message, instead of being loaded wrongly.
- 5.4 A saved sequence that doesn't match its segment's LEDs (a hand-edited file) is repaired on load by keeping the listed LEDs that belong, then appending any missing ones ascending. Loading never fails or drops an LED because of it.

### 6. Import from the controller
- 6.1 Importing a segment with a ledmap preserves the order the map gives. The imported sequence is `map[start..stop)` in map order, minus entries that were overwritten by a later overlapping segment or that are `-1`.
- 6.2 A sequence that turns out to be ascending is stored as default order, not custom.
- 6.3 The import preview tells the user when imported segments have a custom order.
- 6.4 Import ignores a segment's WLED `rev` (reverse) flag. The order in the map is what is imported. Documented in the README.

### 7. Verification on the strip (should have)
- 7.1 The user can run **Test order** on a segment: a single bright LED sweeps along that segment on the controller in sequence order, so reversed or out-of-order runs are obvious. It uses a temporary segment, as flash-on-click does, and leaves the user's segments untouched.

### 8. Quality
- 8.1 Reorder operations are pure functions that can be run and tested without Vue or the DOM.
- 8.2 Round trip: for any set of assignments and sequences, exporting the ledmap and segments and then importing them gives back the same assignments and sequences.
- 8.3 Reordering a segment of 2,000 LEDs responds without a noticeable delay.
- 8.4 The sequence view is usable by keyboard alone.

## Out of scope
- Moving an LED between segments by dragging in the sequence view. Assignment keeps working through the main grid.
- Reordering unassigned LEDs. They are `-1` entries and have no order.
- Reordering across segments. Segment order already exists and is unchanged.
- Rotating or shifting a sequence by N positions, and interleaving two segments.
- 2D layouts and `width`/`height` maps.
- Per-segment `rev`, grouping and spacing on the controller.

## Open questions
1. **Where do new LEDs go in a custom segment?** Assumed: at the end (3.2). The alternative is to slot them in by physical index, which is less predictable once the order is customized.
2. **Should reordering be limited to one segment at a time?** Assumed yes: the sequence view shows the active segment only.
3. **Is a separate view the right place?** Assumed a panel below the LED grid that follows the active segment. A tab or a toggle on the grid would also work.
