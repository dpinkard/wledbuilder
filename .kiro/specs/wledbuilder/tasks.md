# WLED Builder: Tasks

- [x] 1. Scaffold: Vite, Vue 3, TypeScript, Tailwind, Pinia, three-panel layout, TopBar
- [x] 2. Stores: project (LEDs, segments, undo/redo), selection, connection
- [x] 3. Segment panel: add, rename, recolor, delete, drag reorder, assigned counter
- [x] 4. LED canvas: tiles, click/shift/ctrl selection, toolbar, `A` shortcut, blink on recent
- [x] 5. File I/O: new project dialog, ledmap import, save/load project file, unsaved guard
- [x] 6. Export: ledmap, segment config, preset generation and downloads
- [x] 7. WLED: connection card, upload/apply/save, live preview with blink revert
- [x] 8. Polish: toasts, empty states, contrast text, undo/redo keys, single-file build verified from `file://`
- [x] 9. Verified in browser against a fake WLED server (requests, bodies, order)
- [x] 10. Verify against a real WLED controller (WLED 16.1.0: upload, apply, preset save; upload needs an http origin)
- [x] 11. Import existing segments, presets and ledmaps from the connected controller
- [x] 12. Flash an LED on the strip when it is clicked (tested against a fake controller; not yet on hardware)
