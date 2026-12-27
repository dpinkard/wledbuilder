# Download File Names: Design

## Naming function

A pure function in `src/utils/downloadName.ts`, so it can be tested without Vue or a real clock:

```ts
downloadName(base: string, opts: { host: string; port: number; now: Date }): string
```

1. `host`: trim it. If empty, there is no host part. Otherwise append `:<port>` when the port isn't 80, then replace every character outside `[A-Za-z0-9.-]` with `-`, collapse repeated `-`, and trim `-` from the ends.
2. `timestamp`: `now` in local time, as `YYYYMMDD-HHMMSS`, zero-padded.
3. Join the non-empty parts with `_`: `[host, timestamp, base]`.

| Address | Port | Result for `ledmap1.json` at 2026-12-27 08:38:56 |
|---|---|---|
| `192.168.40.13` | 80 | `192.168.40.13_20261227-083856_ledmap1.json` |
| `wled-kitchen.local` | 80 | `wled-kitchen.local_20261227-083856_ledmap1.json` |
| `192.168.40.13` | 8080 | `192.168.40.13-8080_20261227-083856_ledmap1.json` |
| `fe80::1` | 80 | `fe80-1_20261227-083856_ledmap1.json` |
| (empty) | 80 | `20261227-083856_ledmap1.json` |

`_` separates the parts because hostnames and IP addresses never contain it, so the three parts stay readable.

## Wiring

`useFileIO.downloadFile(filename, …)` is the single place every download goes through. It builds the final name with `downloadName(filename, { host, port, now: new Date() })` from the connection store and returns it, so callers can show it in their toast. Callers keep passing today's names, so the four downloads change in one place. `saveProject` returns the name `downloadFile` gave it, so all three ways of saving a project (the Export panel's **project file** button, the top bar **Save**, and Ctrl/Cmd+S) can show it. Those, and the three other Export panel downloads, use the returned name in their success messages.

Load is unaffected: it checks the `.wledbuilder.json` ending, which the base name keeps. Uploads to the controller don't go through `downloadFile`, so `/ledmapN.json` is unchanged.

## Testing

Unit tests for `downloadName`: every row of the table above, a single-digit month and hour (zero padding), whitespace around the address, an address made only of invalid characters (no host part), and, for random addresses, that the host and timestamp parts contain only `[A-Za-z0-9.-]` and the result ends with `base` unchanged. One test through `useFileIO` that a download with an address set produces the prefixed name and returns it.
