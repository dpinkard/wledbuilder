/**
 * The name a download is saved under: `<host>_<timestamp>_<base>`, or
 * `<timestamp>_<base>` when no controller address is entered.
 *
 * `host` is the address as typed (IP or hostname), with the port when it
 * isn't 80. Characters other than letters, digits, `.` and `-` become `-`,
 * so `_` only ever separates the parts. The timestamp is local time as
 * YYYYMMDD-HHMMSS, which sorts in time order. `base` is kept as it is, so a
 * project file still ends in `.wledbuilder.json`.
 */
export function downloadName(base: string, opts: { host: string; port: number; now: Date }): string {
  let host = opts.host.trim()
  if (host) {
    if (opts.port !== 80) host += `:${opts.port}`
    host = host
      .replace(/[^A-Za-z0-9.-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
  }
  return [host, timestamp(opts.now), base].filter(Boolean).join('_')
}

function timestamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
