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
- Export `ledmapN.json`, a segment list, and a preset. Push them straight to the controller or download them.
- Save and reload your work as a `.wledbuilder.json` project file.
- Ships as a single self-contained `index.html`.

## Quick start

You need [Node.js](https://nodejs.org/) 20.19 or newer (or 22.12+).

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

> **Note:** a page opened from disk (`file://`) can do everything except **upload a ledmap** to the controller. WLED 16 rejects uploads from `file://` pages. Use `npm run dev` or `npm run preview` for that step, or download the file and upload it yourself. See [Connecting to a controller](#connecting-to-a-controller).

## Example: a candy cane

Say you have a 150-LED strip wound into a candy cane, with stripes of different lengths.

1. Click **+ New**, name it "Candy Cane", enter `150`.
2. Add two segments in the left panel: **Red** and **White**. Pick their colors.
3. With **Red** active, click LED `0`, shift-click LED `7`, and press **A** (or **Assign**). Those eight LEDs turn red.
4. Click **White**, select the next stripe (`8` to `13`), and assign it.
5. Repeat down the strip. The progress bar shows how many LEDs are still unassigned.
6. Connect to your controller (see below), turn on **Live Preview**, and check the real cane against the screen. Mistakes are easy to spot and undo.
7. **Upload ledmap**, then **Apply segments**, then **Save preset**.

Now `Red` and `White` are two ordinary segments. Give them different effects, run a chase, or put them in a playlist.

## Connecting to a controller

Enter the controller's IP address and click **Connect**.

**No CORS setup was needed on WLED 16.1.0.** The page talks to the controller directly from your browser, and that version already answers with permissive `Access-Control-Allow-Origin` headers, even to a page opened from disk. If connecting fails on an older version or a custom build, check that the controller's responses include that header, that the IP is right, and that you aren't serving the app over `https` (browsers block an `https` page from calling an `http` controller).

**Uploading a ledmap needs an `http://` page.** WLED 16.1.0 answers `403` to file uploads from a page opened from disk, while everything else works. If you run the single file from disk, the app tells you this when the upload fails. Run `npm run dev` or `npm run preview`, or download `ledmapN.json` and upload it at `http://<controller>/edit`.

**Tested against WLED 16.1.0** on an ESP32. The JSON API calls used are long-standing, but older versions haven't been tested.

### What changes on the controller

Read this before pointing the app at a controller that runs something you care about.

| Action | Effect on the controller |
|---|---|
| Connect, Import from controller | Reads only. Nothing changes. |
| Live Preview | Replaces segment colors and effects while it's on. A running playlist keeps running and may overwrite it. |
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

A ledmap together with a segment list says exactly which physical LED sits in which segment, so the assignments are rebuilt precisely, and what this app exports imports back unchanged. LEDs no segment covers stay unassigned, and a segment named `Unused` is skipped. Segment color comes from the first color slot (black becomes a palette color). Segment grouping and spacing are ignored.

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

**Segment order matters.** The ledmap lists segments in the order shown in the left panel, and LEDs inside a segment keep their physical order.

**Unassigned LEDs are written as `-1`.** WLED treats `-1` in a map as "no pixel here", so one `-1` is added at the end of the map for each LED you never assigned. Those LEDs are never referenced, so they stay dark once the map is active (and the flash-on-click can't find them). The map keeps one slot per LED, and the trailing slots are covered by an automatic segment named `Unused`. Assign every LED you want to use. The app won't upload a map with nothing assigned, since that would turn the whole strip off.

## What it exports

| File | Contents |
|---|---|
| `ledmapN.json` | `{"map":[...]}`. Position `i` is the logical (segment-order) index and the value is the physical LED shown there. Unassigned LEDs are `-1` entries at the end. |
| `segments.json` | `{"seg":[...]}` with contiguous `start`, `stop`, `len` and `n` for each segment, plus `Unused`. |
| `preset.json` | A preset in the slot you choose, with `ledmap` and the segment list. |
| `<name>.wledbuilder.json` | Your project: LED count, segments, assignments and order. Load it to resume editing. |

`N` is the **ledmap slot** you set in the Export panel. Use slots 1 to 9 for maps you select yourself. Slot 0 is WLED's default map: WLED documents the unnumbered `ledmap.json` as the one applied at startup, and this app writes `ledmap0.json` for slot 0, so don't rely on slot 0 loading at boot.

## Development

```sh
npm install
npm run dev          # dev server with hot reload, http://localhost:5173
npm run build        # type-check (vue-tsc) then build dist/index.html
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
    project.ts               LEDs, segments, undo/redo, dirty flag
    selection.ts             selected LEDs, anchor, active segment
    connection.ts            controller host, port, status, live preview toggle
  composables/             logic that talks to the outside world
    useExport.ts             ledmap, segment, preset and project-file generation
    useWledApi.ts            every request to the controller
    useLivePreview.ts        debounced live preview
    useFileIO.ts             downloads, project save/load
    useToast.ts              notifications
  utils/
    controllerImport.ts      pure ledmap + segments → project mapping
    color.ts                 color helpers
  components/              Vue components (segment panel, LED grid, right panel, dialogs)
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
| How an LED tile looks | `src/components/LedCanvas/LedTile.vue` |
| Keyboard shortcuts | `src/App.vue` |

Keep network calls inside `useWledApi.ts` and the ledmap logic in pure functions that don't touch Vue or the DOM. `controllerImport.ts` is written that way so it can be run directly under Node. There is no test framework set up yet; if you add one, that file and the export logic are the best places to start.

The design notes in [`.kiro/specs/wledbuilder/design.md`](.kiro/specs/wledbuilder/design.md) explain the ledmap and segment generation in detail.

## Contributing

Issues and pull requests are welcome.

- Work on a short-lived branch off `main`, keep changes small, and open a pull request. `main` is the trunk and should always build.
- Before opening a PR, run `npm run build`. It must pass.
- If you change behavior that talks to a controller, say which WLED version you tested against.

## Known limitations

- Live preview colors whole segments. WLED's JSON API has no per-LED color setting. It also depends on the ledmap being uploaded and active, because it addresses segments by range.
- The editor renders every LED tile. It's fast at a couple of thousand LEDs. Tens of thousands haven't been tried.
- Importing a ledmap *file* only sets the LED count, since a map alone doesn't record segments. To rebuild assignments, use **Import from controller** (map plus segments) or load a saved project file.
- Segment grouping and spacing aren't modeled.

## License

[MIT](LICENSE) © 2026 Dan Pinkard
