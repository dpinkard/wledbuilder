<template>
  <div class="flex flex-col h-full">
    <TopBar @new="onNew" @load="onLoad" @save="onSave" />

    <div class="flex flex-1 min-h-0">
      <SegmentPanel />
      <LedCanvas />
      <RightPanel />
    </div>

    <ToastContainer />

    <NewProjectDialog
      :visible="showNewDialog"
      @confirm="onNewConfirm"
      @cancel="showNewDialog = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useProjectStore } from '@/stores/project'
import { useSelectionStore } from '@/stores/selection'
import { useFileIO } from '@/composables/useFileIO'
import { useToast } from '@/composables/useToast'
import { useLivePreview } from '@/composables/useLivePreview'

import TopBar from '@/components/TopBar.vue'
import SegmentPanel from '@/components/SegmentPanel/SegmentPanel.vue'
import LedCanvas from '@/components/LedCanvas/LedCanvas.vue'
import RightPanel from '@/components/RightPanel/RightPanel.vue'
import ToastContainer from '@/components/ToastContainer.vue'
import NewProjectDialog from '@/components/NewProjectDialog.vue'

const project = useProjectStore()
const selection = useSelectionStore()
const fileIO = useFileIO()
const toast = useToast()

// Activate live preview watcher
useLivePreview()

const showNewDialog = ref(false)

// ── New project ──────────────────────────────────────────────
function onNew() {
  if (project.isDirty && !confirm('You have unsaved changes. Start a new project anyway?')) return
  showNewDialog.value = true
}

function onNewConfirm(name: string, count: number) {
  project.initProject(count, name)
  selection.clearSelection()
  selection.setActiveSegment(null)
  showNewDialog.value = false
  toast.success(`Created "${name}" with ${count} LEDs`)
}

// ── Load project ─────────────────────────────────────────────
async function onLoad() {
  if (project.isDirty && !confirm('You have unsaved changes. Load a project anyway?')) return
  const file = await fileIO.promptLoadFile('.wledbuilder.json,.json')
  if (!file) return
  try {
    if (file.name.endsWith('.wledbuilder.json')) {
      await fileIO.loadProjectFile(file)
      toast.success(`Loaded "${project.name}"`)
    } else {
      // Treat as ledmap.json import
      await fileIO.importLedmap(file)
      toast.success(`Imported ledmap with ${project.ledCount} LEDs`)
    }
    selection.clearSelection()
    selection.setActiveSegment(null)
  } catch (e: unknown) {
    toast.error(`Load failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

// ── Save project ─────────────────────────────────────────────
function onSave() {
  if (project.ledCount === 0) {
    toast.error('Nothing to save — create a project first')
    return
  }
  fileIO.saveProject()
  toast.success('Project saved')
}

// ── Keyboard shortcuts ────────────────────────────────────────
function onKeyDown(e: KeyboardEvent) {
  const target = e.target as HTMLElement
  // Don't fire when typing in an input
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return

  const ctrl = e.ctrlKey || e.metaKey

  if (ctrl && e.shiftKey && e.key === 'z') {
    e.preventDefault()
    project.redo()
    return
  }
  if (ctrl && e.key === 'z') {
    e.preventDefault()
    project.undo()
    return
  }
  if (ctrl && e.key === 's') {
    e.preventDefault()
    onSave()
    return
  }

  // A — assign selected to active segment
  if (e.key === 'a' || e.key === 'A') {
    if (!ctrl && selection.hasSelection && selection.activeSegmentId) {
      e.preventDefault()
      project.assignLeds([...selection.selectedIndices], selection.activeSegmentId)
      selection.clearSelection()
    }
  }

  // Escape — clear selection
  if (e.key === 'Escape') {
    selection.clearSelection()
  }
}

// ── Unsaved changes guard ─────────────────────────────────────
function onBeforeUnload(e: BeforeUnloadEvent) {
  if (project.isDirty) {
    e.preventDefault()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('beforeunload', onBeforeUnload)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('beforeunload', onBeforeUnload)
})
</script>
