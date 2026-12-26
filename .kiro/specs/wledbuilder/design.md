# WLED Builder: Design (as built)

## Stack
Vue 3 (Composition API, `<script setup>`), TypeScript, Vite, Pinia, Tailwind CSS 3, `uuid`. `vite-plugin-singlefile` inlines JS and CSS into one `dist/index.html` so the app opens from `file://`.

## State (Pinia)
- `project`: `name`, `ledCount`, `leds[{index, segmentId|null}]`, `segments[{id,label,color,order}]`, `isDirty`, `recentlyMovedIndices` (cleared after 3 s), undo/redo stacks (snapshots of LED assignments, max 50).
- `selection`: `selectedIndices`, `anchorIndex`, `activeSegmentId`.
- `connection`: `host`, `port`, `status`, `livePreviewEnabled`, `baseUrl()`.

## Composables
- `useExport`: `generateLedmap`, `generateLedmapFile`, `generateSegmentConfig`, `generatePreset(slot, ledmapSlot)`, `generateProjectFile`, `generatePreviewState`.
- `useWledApi`: `testConnection`, `applyState`, `applySegments`, `savePreset`, `uploadLedmap(json, slot)`.
- `useFileIO`: downloads, save/load project, ledmap import, file picker.
- `useLivePreview`: debounced (300 ms) preview on LED changes, toggle, and expiry of the recently-moved highlight.
- `useToast`: shared toast list.

## Components
`App` (layout, shortcuts, dialogs, unsaved guard), `TopBar`, `SegmentPanel` (+ `SegmentItem`, `AssignedCounter`), `LedCanvas` (+ `LedToolbar`, `VirtualLedGrid`, `LedTile`), `RightPanel` (+ `ConnectionCard`, `ExportCard`), `NewProjectDialog`, `ToastContainer`.

`VirtualLedGrid` renders all tiles in rows sized by a ResizeObserver. It is not virtualized; 2,000 tiles render in about 50 ms.

## Ledmap generation
```
result = []
for seg in segments (by order): result += physical indices of its LEDs, ascending
result += physical indices of unassigned LEDs, ascending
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
| Upload ledmap | POST | `/edit` | multipart, field `data`, filename `/ledmap<N>.json`, `{"map":[...]}` |
| Select ledmap | POST | `/json/state` | `{"ledmap":N}` |
| Apply segments | POST | `/json/state` | `{"seg":[...]}` (after selecting ledmap) |
| Save preset | POST | `/json/presets` | `{"<slot>": {n, on, bri, ledmap, seg}}` |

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
