# WLED Builder: Design (as built)

## Stack
Vue 3 (Composition API, `<script setup>`), TypeScript, Vite, Pinia, Tailwind CSS 3, `uuid`. `vite-plugin-singlefile` inlines JS and CSS into one `dist/index.html` so the app opens from `file://`.

## State (Pinia)
- `project`: `name`, `ledCount`, `leds[{index, segmentId|null}]`, `segments[{id,label,color,order}]`, `isDirty`, `recentlyMovedIndices` (cleared after 3 s), undo/redo stacks (snapshots of LED assignments, max 50).
- `selection`: `selectedIndices`, `anchorIndex`, `activeSegmentId`.
- `connection`: `host`, `port`, `status`, `livePreviewEnabled`, `baseUrl()`.

## Composables
- `useExport`: `generateLedmap`, `generateLedmapFile`, `generateSegmentConfig`, `generatePreset(slot, ledmapSlot)`, `generateProjectFile`, `generatePreviewState`.
- `useWledApi`: `testConnection`, `applyState`, `applySegments`, `replaceSegments`, `savePreset(slot, name, ledmap)`, `uploadLedmap(json, slot)`.
- `useFileIO`: downloads, save/load project, ledmap import, file picker.
- `utils/controllerImport`: pure functions. `buildProjectFile({name, ledCount, map, segments})` turns remote segments plus an optional ledmap into a project file (logical position i shows physical LED `map[i]`; `-1` slots and out-of-range entries are skipped; later segments win on overlap; "Unused" is left unassigned). `presetSources(presets)` lists presets that contain real segments. It uses `.ts` import specifiers so Node can run it directly in tests.
- `useWledApi.readController`: reads `/json/info`, `/json/state`, `/presets.json`, the file list from `/edit?list=/` (falls back to probing slots 0-9), and each `ledmap*.json`. GET only.
- `useLedFlash` + `utils/ledPosition`: flash one physical LED. WLED's per-LED control (`seg.i`) freezes the segment it touches, so instead we add a temporary one-LED segment named `wledbuilder-flash` (Blink effect, highest free id, drawn on top) and remove it after about 1.6 s. The position is `map.indexOf(physical)` in the ledmap active on the controller (read from `/json/state` and the cached ledmap file), or the physical index when no map exists. A newer click moves the same segment. A leftover segment with that name is reused. The ledmap cache lives in `useWledApi` and is cleared on connect and after an upload.
- `useLivePreview`: debounced (300 ms) preview on LED changes, toggle, and expiry of the recently-moved highlight.
- `useToast`: shared toast list.

## Components
`App` (layout, shortcuts, dialogs, unsaved guard), `TopBar`, `SegmentPanel` (+ `SegmentItem`, `AssignedCounter`), `LedCanvas` (+ `LedToolbar`, `VirtualLedGrid`, `LedTile`), `RightPanel` (+ `ConnectionCard`, `ExportCard`), `NewProjectDialog`, `ImportFromControllerDialog` (opened from `ConnectionCard`), `ToastContainer`.

`VirtualLedGrid` renders all tiles in rows sized by a ResizeObserver. It is not virtualized; 2,000 tiles render in about 50 ms.

## Ledmap generation
```
result = []
for seg in segments (by order): result += the segment's sequence   // ascending unless reordered; see led-sequence-order
result += -1, once per unassigned LED   // WLED: "-1 in the map for gaps/blank/null LEDs"
file = {"map": result}
```
WLED reads the map as: logical position i shows physical LED `map[i]`. Segment ranges are then plain contiguous ranges over the logical strip.

## Segment config
Cursor starts at 0. Each non-empty segment gets `{id, start, stop, len, grp:1, spc:0, n}`. A final `Unused` segment covers the remainder.

## WLED API calls
| Action | Method | Endpoint | Body |
|---|---|---|---|
| Connect | GET | `/json/info` | none |
| Live preview | POST | `/json/state` | per-segment color, `fx:1` for recently moved |
| Upload ledmap | POST | `/upload` | multipart, field `data`, filename `/ledmap<N>.json`, `{"map":[...]}` |
| Select ledmap | POST | `/json/state` | `{"ledmap":N}` |
| Apply segments | GET + POST | `/json/state` | read current segments, then `{"seg":[...]}` plus `{id, stop:0}` for any extra ids, so the controller ends with exactly our list (after selecting ledmap) |
| Save preset | POST | `/json/state` | apply ledmap and segments first, then `{"psave":slot, "n":name, "ib":true, "sb":true, "ledmap":N}`; WLED saves its current state |

## Project file
```json
{ "version": 1, "name": "...", "ledCount": 500,
  "segments": [{"id":"..","label":"Red","color":"#ef4444","order":0}],
  "leds": [0, 1, null, 0] }
```
`leds[i]` is the index into `segments`, or `null` if unassigned.

## Known limits
- Live preview is segment-level (WLED's JSON API has no per-LED color setting) and needs the ledmap active.
- Ledmap import only sets the LED count.
- Tile grid is not virtualized.
