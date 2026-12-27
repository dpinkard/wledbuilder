# WLED Builder

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A browser app for building [WLED](https://kno.wled.ge/) **ledmaps** and **segments** by hand. You pick which physical LEDs belong to which named group, and it generates the ledmap, segment layout and preset, then pushes them to your controller.

It runs entirely in your browser. There is no server and no account. Open one HTML file.

![Assigning LEDs to Red and White segments on a candy cane strip](docs/screenshots/01-editor.png)

## Why this exists

WLED segments are start and stop ranges on a strip. That works when each group is a contiguous run of LEDs. It breaks down for something like a **candy cane**, where one strip alternates red and white stripes of uneven length. Adjacent LEDs belong to different groups, the pattern can't be computed, and a plain segment can't select "every red stripe."

The fix is a **ledmap**: a list that reorders the strip so all the red LEDs sit together, then all the white ones. After that, each group is an ordinary contiguous segment, and every WLED effect, color and playlist works on it. WLED Builder is the tool for making that map without editing JSON by hand.

## Features

- Start from an LED count (no upper limit) and assign LEDs to any number of named, colored segments.
- Select by clicking, shift-clicking a range, or ctrl/cmd-clicking to toggle. Filter the view by segment.
- Undo and redo, drag to reorder segments, and a counter showing how many LEDs are still unassigned.
- **Import from controller:** read the live segments, any preset, and any ledmap from a WLED device and rebuild the project from them.
- **Live preview:** light each segment on the real strip in its editor color. The segment you just edited blinks.
- **Flash on click:** click any LED in the editor and it blinks on the real strip, so you can find it.
- **Sequence editing:** set the order of the LEDs *inside* each segment (drag, move, reverse), which is the order they take in the ledmap. A **Test order** sweep shows that order on the real strip.
- Export `ledmapN.json`, a segment list, and a preset. Push them straight to the controller or download them.
- Save and reload your work as a `.wledbuilder.json` project file.
- Ships as a single self-contained `index.html`.

## Quick start

You need [Node.js](https://nodejs.org/) 22.12 or newer (an even-numbered release: 22, 24, 26 and so on). The test runner, Vitest, requires it.

```sh
git clone https://github.com/dpinkard/wledbuilder.git
cd wledbuilder
npm install
npm run dev
```

Open <http://localhost:5173>.

### Or build one file you can keep

```sh
npm run build
```

This produces `dist/index.html`, a single file with everything inlined. Open it by double-clicking, copy it to a USB stick, or host it anywhere static.

> **Note:** a page opened from disk (`file://`) can do everything except **upload a ledmap** to the controller. WLED 16 rejects uploads from `file://` pages. Use `npm run dev` or `npm run preview` for that step, or download the file, rename it to `ledmapN.json`, and upload it yourself. See [Connecting to a controller](#connecting-to-a-controller).

## Example: a candy cane

Say you have a 150-LED strip wound into a candy cane, with stripes of different lengths.

1. Click **+ New**, name it "Candy Cane", enter `150`.
2. Add two segments in the left panel: **Red** and **White**. Pick their colors.
3. With **Red** active, click LED `0`, shift-click LED `7`, and press **A** (or **Assign**). Those eight LEDs turn red.
4. Click **White**, select the next stripe (`8` to `13`), and assign it.
5. Repeat down the strip. The progress bar shows how many LEDs are still unassigned.
6. Connect to your controller (see below), turn on **Live Preview**, and check the real cane against the screen. Mistakes are easy to spot and undo.
7. Check the direction. Select **Red** and look at the **Sequence** panel under the grid. If a chase would run the wrong way down a stripe, use **Reverse** (or drag LEDs) to fix the order, then press **Test order** to watch a lit block run down the strip in that order. See [Sequences](#sequences-the-order-inside-a-segment).
8. **Upload ledmap**, then **Apply segments**, then **Save preset**.

Now `Red` and `White` are two ordinary segments, with their LEDs running in the order you chose. Give them different effects, run a chase, or put them in a playlist.

## Connecting to a controller

Enter the controller's IP address and click **Connect**.

**No CORS setup was needed on WLED 16.1.0.** The page talks to the controller directly from your browser, and that version already answers with permissive `Access-Control-Allow-Origin` headers, even to a page opened from disk. If connecting fails on an older version or a custom build, check that the controller's responses include that header, that the IP is right, and that you aren't serving the app over `https` (browsers block an `https` page from calling an `http` controller).

**Uploading a ledmap needs an `http://` page.** WLED 16.1.0 answers `403` to file uploads from a page opened from disk, while everything else works. If you run the single file from disk, the app tells you this when the upload fails. Run `npm run dev` or `npm run preview`, or download the ledmap, rename it to `ledmapN.json` (see [What it exports](#what-it-exports)), and upload it at `http://<controller>/edit`.

**Tested against WLED 16.1.0** on an ESP32. The JSON API calls used are long-standing, but older versions haven't been tested.

### What changes on the controller

Read this before pointing the app at a controller that runs something you care about.

| Action | Effect on the controller |
|---|---|
| Connect, Import from controller | Reads only. Nothing changes. |
| Live Preview | Replaces segment colors and effects while it's on. A running playlist keeps running and may overwrite it. |
| Test order | Adds the same temporary one-LED segment and steps it along the chosen segment for a few seconds, then removes it. Your own segments aren't modified. The controller must already be running this project's ledmap, and the app checks that first. |
| Flash on click | Adds a temporary one-LED segment named `wledbuilder-flash` for about 1.6 seconds, then removes it. Your own segments aren't modified. The strip must be on. |
| Upload ledmap | Writes `/ledmapN.json`. Overwrites that file if it exists. |
| Apply segments | Selects the ledmap, then **replaces the entire segment list**. Segments not in your project are removed. |
| Save preset | Applies the layout, then saves the controller's current state to the chosen preset slot. **Overwrites** that slot. |

Pick an unused preset slot. If you're unsure, run **Import from controller** first and **Save** the project file so you can see and keep what was there.

## Import from controller

![The import dialog showing live segments, a ledmap and a preview of the result](docs/screenshots/02-import-dialog.png)

Once connected, **Import from controller…** builds a project from what's on the device.

- **Segments from:** the live segments, or any stored preset that has segments.
- **Ledmap:** none, or any `ledmap*.json` on the controller. It defaults to the preset's own map, otherwise the one active now. Segment ranges apply to the *remapped* strip, so choose the map they were made with.
- A summary previews the segments and LED counts before anything is replaced.

A ledmap together with a segment list says exactly which physical LED sits in which segment, so the assignments are rebuilt precisely, and what this app exports imports back unchanged. LEDs no segment covers stay unassigned, and a segment named `Unused` is skipped. Segment color comes from the first color slot (black becomes a palette color). Segment grouping and spacing are ignored. The order the map gives is kept, so a segment that runs in a custom order on the controller keeps it here, and the dialog says how many segments aren't in physical order. The controller's per-segment **reverse** flag is not read: it reverses how a segment is drawn, separately from the map, and only the map's order is imported.

![The imported candy cane, ready to edit, with the controller connected](docs/screenshots/03-imported.png)

## Using the editor

| Action | How |
|---|---|
| Select one LED | Click it |
| Select a range | Click the first, shift-click the last |
| Add or remove one LED | Ctrl/Cmd-click |
| Assign selection to the active segment | **A**, or the **Assign** button |
| Clear the selection | **Esc** |
| Undo, redo | **Ctrl/Cmd+Z**, **Ctrl/Cmd+Shift+Z** |
| Save project | **Ctrl/Cmd+S** |
| Rename a segment or the project | Double-click its name |
| Recolor a segment | Click its color swatch |
| Reorder segments | Drag them in the left panel |
| Show one segment, or only unassigned LEDs | Use the filter dropdown in the toolbar |
| Find an LED on the strip | Click it while connected. It blinks on the controller. Turn this off with **Flash LED on click** in the connection panel. |
| Reorder LEDs inside a segment | Use the **Sequence** panel under the grid (see below) |

## Sequences: the order inside a segment

A ledmap is a list, and its order is what an effect sees as "first", "next" and "last". Besides choosing which LEDs belong to a segment, you choose the order they run in. The **Sequence** panel under the LED grid shows the active segment's LEDs in ledmap order. Each tile shows its position, then the physical LED number, and the header says which map positions the segment fills and whether it is in physical order or has been reordered.

| Action | How |
|---|---|
| Move around the list | Tab into it, then the arrow keys, **Home** / **End**, **Page Up** / **Page Down** |
| Select with the keyboard | **Space** adds or removes the LED, **Shift+arrows** extend the selection, **Enter** selects just that LED (and flashes it), **Ctrl+A** selects the whole segment |
| Move LEDs | Drag a tile, or a selected group (it moves as a block, keeping its order) |
| One step earlier or later | **◀ Earlier**, **Later ▶**, or **Alt+←** / **Alt+→** |
| To the start or end | **⇤ Start**, **End ⇥**, or **Alt+Home** / **Alt+End** |
| Reverse the whole segment | **Reverse**. The usual fix for a run that is wired the other way. |
| Reverse some LEDs | Select a contiguous run, then **Reverse selection** (disabled if they aren't next to each other) |
| Back to ascending | **Restore physical order** |
| See it on the strip | **Test order** sweeps a lit block along the segment, in this order |

Clicking a tile selects that LED in the main grid too, and flashes it when you're connected. Every change is one undo step.

**Adding LEDs to a segment.** A new LED is placed next to its *next lowest* member (the one with the nearest lower physical number), on the side that continues the direction the sequence runs. In a segment in physical order, new LEDs simply slot in by number. In a reversed segment they continue the reversed run: adding LED 8 to `[7, 6, 5]` gives `[8, 7, 6, 5]`, and adding 4 gives `[7, 6, 5, 4]`. If the segment has been shuffled by hand, the direction is read from just one neighbor, so drag the LED if it lands somewhere you don't want. Several LEDs added at once are placed one at a time from the lowest, so a run stays together.

**Segment order matters.** The ledmap lists segments in the order shown in the left panel. Dragging segments there changes where each one sits in the map, and doesn't change the order inside any of them.

**Unassigned LEDs are written as `-1`.** WLED treats `-1` in a map as "no pixel here", so one `-1` is added at the end of the map for each LED you never assigned. Those LEDs are never referenced, so they stay dark once the map is active (and the flash-on-click can't find them). The map keeps one slot per LED, and the trailing slots are covered by an automatic segment named `Unused`. Assign every LED you want to use. The app won't upload a map with nothing assigned, since that would turn the whole strip off.

## What it exports

Downloaded files are named `<controller>_<timestamp>_<file>`, for example `192.168.40.13_20261227-083856_ledmap1.json`. `<controller>` is the address in the connection panel (an IP address or hostname, with the port if it isn't 80) and is left out when no address is entered. `<timestamp>` is the local time of the download, as `YYYYMMDD-HHMMSS`, so downloads sort in time order and never overwrite each other.

**Rename a downloaded ledmap before uploading it by hand.** WLED only loads ledmaps named `ledmap.json` or `ledmapN.json`, so `192.168.40.13_20261227-083856_ledmap1.json` must become `ledmap1.json` before you upload it at `http://<controller>/edit`. The **Upload ledmap** button doesn't need this: it always writes the WLED name.

| File | Contents |
|---|---|
| `ledmapN.json` | `{"map":[...]}`. Position `i` is the logical index and the value is the physical LED shown there. Each segment lists its LEDs in its sequence. Unassigned LEDs are `-1` entries at the end. |
| `segments.json` | `{"seg":[...]}` with contiguous `start`, `stop`, `len` and `n` for each segment, plus `Unused`. |
| `preset.json` | A preset in the slot you choose, with `ledmap` and the segment list. |
| `<name>.wledbuilder.json` | Your project: LED count, segments, assignments, and each segment's sequence. Load it to resume editing. Files from earlier versions still load, with every segment in physical order. Files saved now can't be opened by older builds. |

`N` is the **ledmap slot** you set in the Export panel. Use slots 1 to 9 for maps you select yourself. Slot 0 is WLED's default map: WLED documents the unnumbered `ledmap.json` as the one applied at startup, and this app writes `ledmap0.json` for slot 0, so don't rely on slot 0 loading at boot.

## Development

```sh
npm install
npm run dev          # dev server with hot reload, http://localhost:5173
npm run build        # type-check (vue-tsc) then build dist/index.html
npm test             # run the tests once (Vitest)
npm run test:watch   # re-run tests on change
npm run preview      # serve the production build
npx vue-tsc -b       # type-check only
```

Stack: Vue 3 (`<script setup>`), TypeScript, Vite, Pinia, Tailwind CSS 3. The build uses [`vite-plugin-singlefile`](https://github.com/richardtallent/vite-plugin-singlefile) to inline everything into one HTML file.

### Layout

```
src/
  App.vue                  layout, keyboard shortcuts, unsaved-changes guard
  types.ts                 shared types
  stores/                  Pinia state
    project.ts               LEDs, segments, each segment's sequence, undo/redo, dirty flag
    selection.ts             selected LEDs, anchor, active segment
    connection.ts            controller host, port, status, live and flash toggles
  composables/             logic that talks to the outside world
    useExport.ts             ledmap, segment, preset and project-file generation
    useWledApi.ts            every request to the controller
    useLivePreview.ts        debounced live preview
    useLedFlash.ts           flash one LED on the strip
    useSequenceTest.ts       sweep a segment on the strip in sequence order
    useTempSegment.ts        the temporary segment both of those draw with
    useFileIO.ts             downloads, project save/load
    useToast.ts              notifications
  utils/
    sequence.ts              pure sequence logic: placement rule, move, reverse, build the map
    sweep.ts                 plan an order-test sweep
    controllerImport.ts      pure ledmap + segments → project mapping
    ledPosition.ts           which map position shows a physical LED
    projectFile.ts           project file version check and saved sequences
    color.ts                 color helpers
  components/              Vue components (segment panel, LED grid, sequence panel, right panel, dialogs)
*.test.ts                  tests, next to the code they check
.kiro/specs/wledbuilder/   requirements, design and task list
docs/screenshots/          images used in this README
```

### Where to change things

| To change… | Look at |
|---|---|
| What gets sent to WLED, or a new endpoint | `src/composables/useWledApi.ts` |
| The exported ledmap, segments or preset | `src/composables/useExport.ts` |
| How an existing controller layout is read | `src/utils/controllerImport.ts` |
| Selection or assignment behavior | `src/stores/selection.ts`, `src/stores/project.ts` |
| Where new LEDs land in a sequence, or any reorder operation | `src/utils/sequence.ts` |
| The sequence panel | `src/components/LedCanvas/SequencePanel.vue` |
| How an LED tile looks | `src/components/LedCanvas/LedTile.vue` |
| Keyboard shortcuts | `src/App.vue` |

Keep network calls inside `useWledApi.ts` and the ledmap and sequence logic in pure functions that don't touch Vue or the DOM. `sequence.ts`, `controllerImport.ts`, `sweep.ts` and `ledPosition.ts` are written that way, so they are easy to test. Tests run under [Vitest](https://vitest.dev/) and live next to the code (`*.test.ts`). Add a test with any change to that logic.

The design notes in [`.kiro/specs/wledbuilder/design.md`](.kiro/specs/wledbuilder/design.md) explain the ledmap and segment generation in detail.

## Contributing

Issues and pull requests are welcome.

- Work on a short-lived branch off `main`, keep changes small, and open a pull request. `main` is the trunk and should always build.
- Before opening a PR, run `npm test` and `npm run build`. Both must pass.
- If you change behavior that talks to a controller, say which WLED version you tested against.

## Known limitations

- Live preview colors whole segments. WLED's JSON API has no per-LED color setting. It also depends on the ledmap being uploaded and active, because it addresses segments by range.
- The editor renders every LED tile. It's fast at a couple of thousand LEDs. Tens of thousands haven't been tried.
- The sequence panel shows one segment at a time. You can't drag an LED from one segment to another in it; assign through the main grid.
- The placement rule reads the direction from one neighbor, so in a segment you have shuffled by hand a new LED can land somewhere unexpected. Drag it where you want it.
- **Test order** lights map positions, so it refuses to run unless the controller is already running this project's ledmap.
- Importing a ledmap *file* only sets the LED count, since a map alone doesn't record segments. To rebuild assignments, use **Import from controller** (map plus segments) or load a saved project file.
- Segment grouping and spacing aren't modeled.

## License

[MIT](LICENSE) © 2026 Dan Pinkard
