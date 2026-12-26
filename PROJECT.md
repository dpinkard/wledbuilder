# WLED Builder

A local browser app for building a WLED `ledmap` from a flat strip of LEDs. You assign each physical LED to a named segment (for example the red and white stripes of a candy cane), and the app generates the ledmap, segment config and preset, and can push them to a controller.

## Run

```
npm install
npm run dev        # development at http://localhost:5173
npm run build      # produces dist/index.html
```

`dist/index.html` is a single self-contained file. Open it directly from disk or host it anywhere.

## Use

1. **+ New**, enter the LED count.
2. Add segments in the left panel (name and color). Drag to reorder: the order is the order on the remapped strip.
3. Select LEDs: click, shift-click for a range, ctrl/cmd-click to toggle. Then press `A` (or **Assign**) to put them in the active segment. `Esc` clears the selection, Ctrl/Cmd+Z undoes.
4. Unassigned LEDs end up in a trailing "Unused" segment.
5. Save your work with **Save** (`.wledbuilder.json`). **Load** resumes it.

## Connect to a controller

1. In WLED: **Config > WiFi Setup**, enable the CORS option and allow your origin (or `*`). Browsers block requests without it, and a page opened from disk has origin `null`.
2. Enter the controller IP and port, click **Connect**.

## Import from the controller

Once connected, **Import from controller…** reads what is already on the device and builds a project from it:

- **Segments from**: the live segments, or any stored preset that has segments.
- **Ledmap**: none, or any `ledmap*.json` on the controller. It defaults to the preset's own map, else the one currently active. Segment ranges apply to the remapped strip, so choose the map they were made with. Because a map plus a segment list says which physical LED is in which segment, the assignments are rebuilt exactly.
- A summary shows the segment list and LED counts before you confirm. Importing replaces the current project.
- LEDs no segment covers stay unassigned, and a segment named "Unused" is skipped, so what this app exports imports back unchanged. Segment color comes from the first color slot (black becomes a palette color). Grouping and spacing are ignored.
- Reading is read-only: nothing on the controller changes.

## Export and push

- Set the **ledmap slot** (saved as `/ledmap<N>.json`; slot 0 is applied at boot) and **preset slot**.
- Downloads: `ledmap<N>.json`, `segments.json`, `preset.json`, project file.
- Push: **Upload ledmap** (to `/upload`), **Apply segments** (selects the ledmap, then sets segments), **Save preset**.
- **Uploading the ledmap needs an `http://` origin.** Tested on WLED 16.1.0: it answers 403 to uploads from a page opened from disk (`file://`), while the JSON API (connect, apply segments, save preset) works from either. To use **Upload ledmap**, run `npm run dev` (or any static server). From `file://`, download the ledmap and upload it at `http://<controller>/edit`.
- Upload the ledmap before using **Live Preview**. Preview colors segments by range, so it only lands on the right LEDs once the map is active. Moved LEDs' segment blinks for about 3 seconds.

## Notes

- Ledmap import only reads the LED count; assignments cannot be recovered from a map.
- The grid renders every tile. 2,000 LEDs is fast; tens of thousands are untested.
- Not yet tested against a real controller.

Spec: `.kiro/specs/wledbuilder/`.
