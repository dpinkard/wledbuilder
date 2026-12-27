# WLED Builder: Requirements

## Overview

WLED Builder is a local browser app (no backend) for assigning physical LEDs to named segments, then exporting or pushing the resulting ledmap, segment config and preset to a WLED controller. It targets decorations such as candy canes, where adjacent LEDs belong to different visual groups (red or white) that cannot be computed and must be assigned by hand.

Scope: no physical layout or 2D positioning. LEDs are a flat numbered list. A segment is a start/stop range on the remapped strip. LEDs not assigned to any segment go into a trailing "Unused" segment.

## Requirements

### 1. Project management
- 1.1 Start a project from an LED count (flat list 0..N-1, all unassigned). No upper limit.
- 1.2 Import a `ledmap.json` (`{"map":[...]}` or a bare array) to initialise the LED count. Assignments are not reconstructed, since a map does not record segment membership.
- 1.3 Save the session to a `.wledbuilder.json` project file (LED assignments, segments, order).
- 1.4 Load a saved project file to resume editing.
- 1.5 Warn before discarding unsaved changes (new, load, close tab).
- 1.6 With a controller connected, import its existing layout into a new project. The user picks the segment source (the live segments, or any stored preset that has segments) and a ledmap (none, or any `ledmap*.json` on the controller). Segment ranges are resolved through the map to physical LEDs, so assignments are reconstructed exactly. A summary previews the result before anything is replaced. Segments named "Unused" are left unassigned, so exports round-trip. Segment color comes from the first color slot; grouping and spacing are ignored.

### 2. Segments
- 2.1 Create any number of segments with a label and display color.
- 2.2 Rename, recolor, delete. Deleting unassigns its LEDs.
- 2.3 Sidebar lists label, color, LED count. Drag to reorder; order determines position on the remapped strip.
- 2.4 One segment is active; assignment targets it.

### 3. LED assignment
- 3.1 LEDs shown as numbered tiles colored by segment (gray if unassigned).
- 3.2 Click selects one; shift-click selects a range; ctrl/cmd-click toggles.
- 3.3 Toolbar: assign, unassign, select all, invert, clear, select unassigned, filter by segment. `A` assigns, `Esc` clears.
- 3.4 Undo/redo (at least 20 steps) with Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z.
- 3.5 Handles 2,000+ LEDs without noticeable lag.

### 4. Live preview
- 4.1 Connect to a controller by host and port via the HTTP JSON API.
- 4.2 When enabled, color each segment on the controller with its editor color; unassigned LEDs dim.
- 4.3 Recently moved LEDs' segment blinks at full brightness for about 3 seconds, then reverts to static.
- 4.4 Preview updates within about 1 second of a change (300 ms debounce). Toggleable.
- 4.5 Preview colors by range, so the ledmap must already be uploaded and active on the controller.
- 4.6 With a controller connected, clicking an LED blinks that physical LED on the strip for about 1.6 seconds (toggleable, on by default). The LED is located through the ledmap that is active on the controller, whatever the current project says. An LED the map doesn't include can't be lit, and the user is told. Existing segments must not be modified. The clicked tile also pulses on screen.

### 5. Export and upload
- 5.1 `ledmap<N>.json` = `{"map":[...]}`: segments in user order, each segment's LEDs in its sequence (ascending by physical index unless the user reordered it; see the led-sequence-order spec), then one `-1` entry per unassigned LED at the end (WLED's "no pixel" value). The map keeps one entry per LED. Array position is the logical index; value is the physical LED, so unassigned LEDs are never referenced and are never lit. Uploading a map with no assigned LEDs is blocked, since an all `-1` map would turn the strip off.
- 5.2 Segment config `{"seg":[...]}` with contiguous `start`/`stop`/`len`/`n`, plus a final "Unused" segment when LEDs are unassigned.
- 5.3 Preset JSON containing `ledmap: N` and the segment array, in a user-chosen preset slot.
- 5.4 Download each of the above, plus the project file.
- 5.5 Push to the controller: upload `/ledmap<N>.json` via `POST /upload`; apply via `POST /json/state` (`{"ledmap":N}`, then the segment list, removing any leftover segments on the controller); save preset by applying the layout and then sending `psave` via `POST /json/state`.
- 5.6 Show a success or error toast after each action.

### 6. Usability and delivery
- 6.1 Runs entirely in the browser. Ships as one self-contained `dist/index.html` that opens from `file://` or any static host.
- 6.2 Three regions: segments (left), LED canvas (center), connection and export (right).
- 6.3 Assigned versus total count visible; unassigned LEDs are allowed.
- 6.4 Desktop browsers, latest versions. Mobile not targeted.

### 7. WLED compatibility
- 7.1 Targets current stable WLED (0.15.x) JSON API.
- 7.2 The controller must send CORS headers permitting browser access. WLED 16.1.0 does by default (no setting exists), including to `file://` pages (origin `null`) for the JSON API. Uploads from `file://` are rejected with 403.

## Out of scope
Physical or 2D layout, multiple controllers, effect configuration, mobile UI, cloud sync.
