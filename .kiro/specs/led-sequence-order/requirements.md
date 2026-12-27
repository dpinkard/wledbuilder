# LED Sequence Ordering: Requirements

## Purpose

A ledmap is a sequence. Position `i` in the file shows physical LED `map[i]`, so the order of the entries is the whole point of the file. It decides which LED an effect reaches first, which way a chase runs, and where a scanner turns around. Sequencing LEDs is the job a ledmap exists to do.

WLED Builder handles half of that today. The user chooses which segment each LED belongs to, but has no control over the order inside a segment. The export always writes each segment's LEDs in ascending physical order, and importing a map from a controller throws the order away. A segment wired the wrong way round, or assigned in the wrong order, can't be fixed in the app.

This feature makes the **sequence** a first-class part of the project: visible, editable, saved, undoable, exported into the ledmap, and read back from the controller.

## Terms

- **Sequence:** the ordered list of physical LEDs in one segment, as they appear in the ledmap. Position 1 is the segment's first LED. Every segment has one.
- **Physical order:** ascending by physical index. A new segment starts in it, and so does every project saved by an earlier version.
- **Map positions:** where a segment's sequence sits in the ledmap, such as positions 41 to 122.

## Requirements

### 1. Viewing a sequence
- 1.1 The user can see the sequence of the active segment as an ordered row of tiles. Each tile shows its position in the segment and its physical LED number, and uses the segment's color.
- 1.2 The view shows one segment at a time (the active one) and states its map positions, for example "map positions 41 to 122", so the user can match it to the exported file.
- 1.3 The view says whether the segment is in physical order or has been reordered. This is information only. It changes no behavior.
- 1.4 Selecting a tile selects that physical LED, using the same selection as the main LED grid. Selection stays in sync between the two views.
- 1.5 With a controller connected and flash-on-click enabled, clicking a tile in the sequence view flashes that LED on the strip, as it does in the main grid.

### 2. Reordering
- 2.1 The user can drag a tile, or a selected group of tiles, to a new position in the sequence. A dragged group keeps its internal order.
- 2.2 The user can move the selected LEDs one position earlier or later, and to the start or end, using buttons and keyboard shortcuts (Alt+Left, Alt+Right).
- 2.3 The user can **reverse** the whole segment with one action, for a run that is wired the other way.
- 2.4 The user can reverse just the selected LEDs, when they form one contiguous run in the sequence. If they don't, the action is disabled and says why.
- 2.5 The user can **restore physical order**, which sorts the segment ascending.
- 2.6 Reordering never changes which segment an LED belongs to, and never changes how many LEDs a segment has.
- 2.7 Every reorder action is one undoable step. Undo and redo restore the order, not just the assignments.

### 3. Adding and removing LEDs
- 3.1 **Placement rule.** When an LED is assigned to a segment that already has members, it is placed next to its **anchor**: the existing member with the next lowest physical index. The side it goes on follows the direction the sequence is running at the anchor (3.2).
- 3.2 **Direction.** The direction at the anchor is read from the anchor's neighbor in the sequence: the one after it, or the one before it if the anchor is last. If the sequence runs upward at the anchor (the neighbor has a higher index), a new LED with a higher index goes immediately after the anchor, and one with a lower index immediately before it. If it runs downward, those sides swap. This continues the existing run whichever way it was ordered. With only one member, the direction is upward.
- 3.3 If the new LED is lower than every existing member, the anchor is the member with the lowest physical index, and the direction rule in 3.2 chooses the side.
- 3.4 When several LEDs are assigned in one action, they are placed one at a time in ascending physical order. Each placement sees the sequence as it stands, including LEDs already placed. A contiguous run therefore stays together and continues in the direction of the sequence.
- 3.5 LEDs assigned to an empty segment form its sequence in ascending physical order.
- 3.6 Moving an LED from one segment to another removes it from the first sequence, leaving the others in their relative order, and places it in the second by the rule above.
- 3.7 Unassigning an LED removes it from its sequence. The remaining LEDs keep their relative order. Deleting a segment discards its sequence. Reordering segments (the existing drag in the segment list) doesn't change any segment's internal sequence.
- 3.8 A sequence never lists an LED that isn't in the segment, never omits one that is, and never lists one twice.
- 3.9 Consequence: a segment in physical order stays in physical order when LEDs are added, and a segment in reverse physical order stays reversed. This holds for any additions once the segment has two or more members. Projects that never reorder therefore behave exactly as they do today.

### 4. Ledmap and segment export
- 4.1 The exported `ledmap<N>.json` lists each segment's sequence in segment order. Unassigned LEDs remain `-1` entries at the end, as today.
- 4.2 Segment `start`/`stop` ranges are unchanged by reordering, because they depend only on how many LEDs each segment has.
- 4.3 A project whose segments are all in physical order exports a map identical to the current one, byte for byte.
- 4.4 The preset and **Apply segments** actions need no change in their requests. After **Upload ledmap**, the controller's strip runs in the new order.

### 5. Saving and loading
- 5.1 The project file stores every segment's sequence. Loading it restores the exact order.
- 5.2 Project files saved by earlier versions (version 1) still load, with every segment in physical order.
- 5.3 A project file with a newer version than the app understands is refused with a clear message, instead of being loaded wrongly.
- 5.4 A saved sequence that doesn't match its segment's LEDs (a hand-edited file) is repaired on load: listed LEDs that belong are kept in order, duplicates and strangers are dropped, and any missing LEDs are placed by the rule in section 3. Loading never fails or drops an LED because of it.

### 6. Import from the controller
- 6.1 Importing a segment with a ledmap preserves the order the map gives. The imported sequence is `map[start..stop)` in map order, minus entries that were overwritten by a later overlapping segment or that are `-1`.
- 6.2 Without a ledmap, an imported segment is in physical order.
- 6.3 The import preview tells the user how many imported segments are not in physical order.
- 6.4 Import ignores a segment's WLED `rev` (reverse) flag. The order in the map is what is imported. Documented in the README.

### 7. Verification on the strip (should have)
- 7.1 The user can run **Test order** on a segment: a single bright LED sweeps along that segment on the controller in sequence order, so reversed or out-of-order runs are obvious. It uses a temporary segment, as flash-on-click does, and leaves the user's segments untouched.

### 8. Quality
- 8.1 Reorder and placement operations are pure functions that can be run and tested without Vue or the DOM.
- 8.2 Round trip: for any assignments and sequences, exporting the ledmap and segments and then importing them gives back the same assignments and sequences.
- 8.3 Reordering a segment of 2,000 LEDs responds without a noticeable delay.
- 8.4 The sequence view is usable by keyboard alone.
- 8.5 The placement rule has tests for: a higher LED than all members, a lower LED than all, an LED between two members, a contiguous run added at once, adding to an empty segment, adding to a single-member segment, adding to a shuffled sequence, and each of these again on a reversed sequence. A property test checks that ascending and descending sequences of two or more members stay ascending or descending after any additions.
- 8.6 The tests live in the repository and run with `npm test`.

## Out of scope
- Moving an LED between segments by dragging in the sequence view. Assignment keeps working through the main grid.
- Reordering unassigned LEDs. They are `-1` entries and have no order.
- Reordering across segments. Segment order already exists and is unchanged.
- Rotating or shifting a sequence by N positions, and interleaving two segments.
- 2D layouts and `width`/`height` maps.
- Per-segment `rev`, grouping and spacing on the controller.

## Decided
- **Where a new LED goes** in an existing sequence: next to its next lowest existing member (3.1).
- **Direction aware:** the side follows the direction of the sequence at that member, so reversed runs stay reversed (3.2).
- **Lower than every member:** the anchor is the lowest member, and the same direction rule picks the side (3.3).
- **Tests:** added to the repository with Vitest (8.6).

## Open questions
1. **The panel.** Assumed a collapsible panel under the LED grid that follows the active segment. A tab or a toggle on the grid would also work.
2. **Direction in a shuffled sequence.** The direction is read from one neighbor of the anchor, so in a sequence that was shuffled by hand it can point either way depending on where the anchor sits. The result is always valid and easy to fix by dragging. Say if you want a different way to read the direction, for example the overall trend of the whole sequence.
