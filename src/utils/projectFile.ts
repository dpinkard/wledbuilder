import type { ProjectFile } from '../types.ts'

/** The newest project file version this build writes and reads. */
export const PROJECT_FILE_VERSION = 2

/**
 * Throws a clear message for a file this build can't read correctly:
 * a missing or unknown version, or one saved by a newer version of the app.
 */
export function checkProjectVersion(version: unknown): void {
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new Error('Unsupported project file: it has no valid version.')
  }
  if (version > PROJECT_FILE_VERSION) {
    throw new Error(
      `This project was saved by a newer version of WLED Builder (file version ${version}, this build reads up to ${PROJECT_FILE_VERSION}).`,
    )
  }
}

/**
 * The saved sequence for each segment, keyed by segment id. Version 1 files
 * have none, so every segment starts in physical order. Entries that aren't
 * lists of numbers are ignored; the store repairs the rest.
 */
export function savedSequences(file: ProjectFile): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  if (!Array.isArray(file.sequences)) return out
  file.segments.forEach((seg, i) => {
    const seq = file.sequences![i]
    if (Array.isArray(seq) && seq.every(n => Number.isInteger(n))) out[seg.id] = seq
  })
  return out
}
