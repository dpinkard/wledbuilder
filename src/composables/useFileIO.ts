import { useProjectStore } from '@/stores/project'
import { useConnectionStore } from '@/stores/connection'
import { downloadName } from '@/utils/downloadName'
import { useExport } from './useExport'
import type { ProjectFile, Segment } from '@/types'
import { checkProjectVersion, savedSequences } from '@/utils/projectFile'

export function useFileIO() {
  const project = useProjectStore()
  const conn = useConnectionStore()
  const { generateProjectFile } = useExport()

  /**
   * Download a file. The name gets the controller address and a timestamp in
   * front (see downloadName). Returns the name it was saved under.
   */
  function downloadFile(filename: string, content: string, mime = 'application/json'): string {
    const name = downloadName(filename, { host: conn.host, port: conn.port, now: new Date() })
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    URL.revokeObjectURL(url)
    return name
  }

  /** Download the project file. Returns the name it was saved under. */
  function saveProject(): string {
    const data = generateProjectFile()
    const name = downloadFile(`${project.name}.wledbuilder.json`, JSON.stringify(data, null, 2))
    project.isDirty = false
    return name
  }

  function loadProjectFromData(data: ProjectFile) {
    project.initProject(data.ledCount, data.name)

    const segs: Segment[] = data.segments.map((s, i) => ({
      id: s.id,
      label: s.label,
      color: s.color,
      order: i,
    }))
    project.segments = segs

    data.leds.forEach((segIdx, ledIndex) => {
      if (segIdx !== null && segs[segIdx]) {
        project.leds[ledIndex].segmentId = segs[segIdx].id
      }
    })
    // Version 1 files have no sequences, so every segment starts in physical order
    project.rebuildSequences(savedSequences(data))

    project.isDirty = false
  }

  async function loadProjectFile(file: File): Promise<void> {
    const text = await file.text()
    const data: ProjectFile = JSON.parse(text)
    checkProjectVersion(data?.version)
    loadProjectFromData(data)
  }

  async function importLedmap(file: File): Promise<void> {
    const text = await file.text()
    const parsed = JSON.parse(text)
    const arr: unknown = Array.isArray(parsed) ? parsed : parsed?.map
    if (!Array.isArray(arr)) throw new Error('Invalid ledmap: expected {"map":[...]}')
    project.initProject(arr.length)
  }

  function promptLoadFile(accept: string): Promise<File | null> {
    return new Promise(resolve => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = accept
      input.onchange = () => resolve(input.files?.[0] ?? null)
      input.click()
    })
  }

  return {
    downloadFile,
    saveProject,
    loadProjectFile,
    importLedmap,
    promptLoadFile,
    loadProjectFromData,
  }
}
