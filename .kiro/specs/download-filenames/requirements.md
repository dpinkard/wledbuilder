# Download File Names: Requirements

## Problem

Every download has a fixed name: `ledmap1.json`, `segments.json`, `preset.json`, `<project>.wledbuilder.json`. Downloads from different controllers, or from the same controller at different times, overwrite each other or pile up as `ledmap1 (3).json`, and nothing says which controller or moment a file came from.

## Requirements

1. Every download from the app is named `<host>_<timestamp>_<name>`, where `<name>` is today's name. This covers `ledmapN.json`, `segments.json`, `preset.json` and the project file (the Export panel buttons, the top bar **Save**, and Ctrl/Cmd+S).
2. `<host>` is the controller address in the connection panel, as the user typed it (an IP address or a hostname). A port other than 80 is included.
3. `<timestamp>` is local time when the file is downloaded, as `YYYYMMDD-HHMMSS`. It sorts in time order and two downloads a second apart get different names.
4. With no controller address entered, the name is `<timestamp>_<name>`.
5. The added prefix (the address and the timestamp) contains only letters, digits, `.` and `-`, with `_` between the parts. Any other character in the address (for example the port's `:`, or an IPv6 address) becomes `-`. Today's `<name>` part is kept exactly as it is, so it can contain other characters, such as the spaces in a project name like `Candy Cane.wledbuilder.json`.
6. Project files keep the `.wledbuilder.json` ending, so **Load** still recognizes them.
7. Nothing sent to the controller changes. **Upload ledmap** still writes `/ledmapN.json`.
8. The success message after a download shows the actual file name.
9. The README says that a downloaded ledmap must be renamed to `ledmapN.json` before uploading it by hand at `http://<controller>/edit`, because WLED only loads files with that name.

## Out of scope

- Letting the user choose the format or turn the prefix off.
- Cleaning up characters in the project name.
- File names on the controller.

## Open questions

1. **Address when not connected.** Assumed: use whatever is in the address field, connected or not, since it names the controller the export is for. The alternative is to use it only while connected.
2. **Controller name.** Assumed: the address only. The controller's own name (for example `WLED-Gledopto`) is often more readable, but it isn't what was asked for and isn't known until connected.
3. **Local time or UTC.** Assumed local time, which matches what users see in their file browser.
