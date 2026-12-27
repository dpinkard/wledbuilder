# LED Sequence Ordering: Tasks

Each task lists the requirements it satisfies. Work on a short-lived branch per task group and keep `main` building.

## 0. Test setup (8.6)
- [x] 0.1 Add Vitest as a dev dependency, with `npm test` (run once) and `npm run test:watch`. Vitest 5.1 lists Vite 8 as a supported peer, which matches this project. Confirm the `@/` alias resolves in tests and that `npm run build` still passes.
- [x] 0.2 Move the existing scratch checks into `src/utils/*.test.ts`: the import mapping (7 groups plus the 200-run export/import round trip) and the ledmap position lookup. These pass today, so they prove the setup works before new code lands.

## 1. Pure sequence logic (8.1, 8.5)
- [x] 1.1 Create `src/utils/sequence.ts`: `placeAdjacent`, `placeMany`, `directionAt`, `removeLeds`, `reconcile`, `isPhysicalOrder`, `moveBlock`, `nudge`, `reverse`, `reverseRun`, `sortPhysical`, `buildMap`.
- [x] 1.2 Tests for the placement rule: every row of the worked-examples table in design.md (including the reversed rows); the property tests for monotone sequences, single-member and empty sequences, shuffled sequences, and batch equals one-by-one ascending placement. (3.1 to 3.5, 3.9, 8.5)
- [x] 1.3 Tests for the operations: LED set preserved; relative order of unmoved LEDs preserved; `reverse` twice is identity; `reverseRun` returns null for a non-contiguous selection. (2.3, 2.4, 2.6)
- [x] 1.4 Tests for `reconcile`: idempotent; removed members, new members and duplicates handled. (3.8)
- [x] 1.5 Test: for random projects that never reorder, `buildMap` equals the current `generateLedmap` output. (4.3)

## 2. Store (2.7, 3.x)
- [x] 2.1 Add `sequences` and `sequenceOf(id)` to `stores/project.ts`; create an empty sequence in `addSegment`; reset in `initProject`.
- [x] 2.2 Make `assignLeds`, `unassignLeds` and `deleteSegment` update sequences in the same step as membership: remove from the old segment, `placeMany` into the new one. (3.1 to 3.7)
- [x] 2.3 Change undo/redo snapshots to cover assignments and sequences together.
- [x] 2.4 Add `moveInSequence`, `nudgeInSequence`, `reverseSequence`, `reverseRunInSequence`, `restorePhysicalOrder`; each is one undo step and sets `isDirty`. (2.1 to 2.5)
- [x] 2.5 Tests: assign, unassign, move to another segment, delete, undo and redo keep every sequence consistent with membership. (3.8)

## 3. Export (4.x)
- [x] 3.1 Make `generateLedmap` call `buildMap`. (4.1)
- [x] 3.2 Confirm segment ranges and the preset are unchanged by reordering. (4.2, 4.4)

## 4. Project file v2 (5.x)
- [x] 4.1 Widen `ProjectFile` to `version: 1 | 2` with optional `sequences`.
- [x] 4.2 Save version 2 with one sequence per segment; load version 1 (physical order) and 2 (reconciled); refuse versions above 2 with a clear message. (5.1 to 5.4)
- [x] 4.3 Tests: v1 file loads in physical order; v2 round-trips; a corrupt sequence is repaired; a v3 file is refused.

## 5. Import (6.x)
- [x] 5.1 In `buildProjectFile`, collect each kept segment's LEDs in map order, skipping `-1`, out-of-range and overwritten entries; physical order when there is no map; return `file.sequences`. (6.1, 6.2)
- [x] 5.2 Add `reordered` to `ImportStats` and show it in `ImportFromControllerDialog.vue`. (6.3)
- [x] 5.3 Test: random assignments with random sequences survive export, then import, with identical sequences (200 runs, including `-1` and overlaps). (8.2)

## 6. Sequence panel (1.x, 2.x, 8.3, 8.4)
- [x] 6.1 Add `SequenceTile.vue` and `SequencePanel.vue`; mount the panel under the grid in `LedCanvas.vue`, collapsible, following the active segment. Show map positions and the physical-order / reordered label. (1.1 to 1.3)
- [x] 6.2 Share selection with the main grid; clicking a tile flashes the LED when connected. (1.4, 1.5)
- [x] 6.3 Drag to reorder, moving a selected group as a block, with a drop marker. (2.1)
- [x] 6.4 Buttons and Alt+Arrow shortcuts for earlier, later, start, end; Reverse, Reverse selection (disabled with a reason when not contiguous), Restore physical order. (2.2 to 2.5)
- [x] 6.5 Keyboard-only pass: focus order, Alt+Arrow, button access. (8.4)
- [x] 6.6 Check a 2,000-LED segment for lag when dragging and reversing. (8.3)

## 7. Test order (7.1, should have)
- [x] 7.1 Extract the temporary-segment helper (pick a free id, post, remove) from `useLedFlash.ts` into a shared function.
- [x] 7.2 Add `useSequenceTest.ts`: compare the controller's active map to `generateLedmap()` and stop with a message if they differ; sweep the segment with a stride so it takes at most about 7 seconds; Stop button; clean up on finish and on leave.
- [x] 7.3 Add the **Test order** button to the panel.

## 8. Docs
- [x] 8.1 README: add to the features list; document the sequence panel, the placement rule and shortcuts in "Using the editor"; note the sequence in the ledmap export row; list the project file v2 change and that older builds can't open it; note that import ignores the controller's `rev` flag.
- [x] 8.2 Update `.kiro/specs/wledbuilder/requirements.md` 5.1 (a segment's order is its sequence, not always ascending) and `design.md` (ledmap generation).

## 9. Verification
- [x] 9.1 Browser run against fake controllers: reorder by drag, buttons and keyboard, add LEDs to a reordered segment, export, flash by position, Test order (mismatch refusal, full sweep, Stop, clean-up), undo and redo, a 2,000 LED segment. Save and reload of the project file is covered by unit tests, not driven through the file picker. Upload was not exercised, since the fake controller has no upload endpoint.
- [x] 9.2 Real controller (WLED 16.1.0, 185 LEDs), against its own layout imported with Import from controller: the app's export of it matched the controller's ledmap1.json exactly, including a hand-ordered segment. Reversed a segment, uploaded it to a spare slot (ledmap8) with Upload ledmap, and the stored file matched the project. With that map active: flash lit the right map positions and removed itself; Test order stepped through all 41 positions in order in 6.2 s, then cleaned up; Stop worked; with the original map active, Test order refused and sent nothing. Restored afterwards (segments, presets, ledmap1 and state unchanged). Not done on hardware: Apply segments and Save preset, which would replace the controller's segments. Verified by the controller's state, not by eye. The test file ledmap8.json could not be deleted through the API on this firmware.
