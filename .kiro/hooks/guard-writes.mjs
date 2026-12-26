// PreToolUse guard: block file writes outside the workspace or scratch dirs.
// Reads the hook event JSON on stdin. Exit 2 blocks the tool call.
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'

const workspace = path.resolve(import.meta.dirname, '..', '..')
const allowed = [workspace, '/tmp', '/private/tmp', os.tmpdir()].map(p => safeReal(p))

function safeReal(p) {
  try { return fs.realpathSync(p) } catch { return path.resolve(p) }
}

// Resolve symlinks on the deepest existing ancestor so links can't escape.
function resolveTarget(p) {
  const abs = path.resolve(workspace, p.replace(/^~(?=$|\/)/, os.homedir()))
  let dir = abs
  const rest = []
  while (!fs.existsSync(dir) && dir !== path.dirname(dir)) {
    rest.unshift(path.basename(dir))
    dir = path.dirname(dir)
  }
  return path.join(safeReal(dir), ...rest)
}

let raw = ''
for await (const chunk of process.stdin) raw += chunk
let event = {}
try { event = JSON.parse(raw) } catch { process.exit(0) }

const input = event.tool_input ?? event.toolInput ?? event.input ?? {}
const target = input.path ?? input.targetFile ?? input.file_path
if (typeof target !== 'string' || !target) process.exit(0)

const resolved = resolveTarget(target)
const ok = allowed.some(dir => resolved === dir || resolved.startsWith(dir + path.sep))
if (!ok) {
  console.error(`Blocked: ${resolved} is outside the workspace (${workspace}) and scratch directories (/tmp).`)
  process.exit(2)
}
process.exit(0)
