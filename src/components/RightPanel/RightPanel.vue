<template>
  <aside class="flex flex-col bg-gray-950 border-l border-gray-800 w-60 shrink-0 overflow-y-auto p-3 gap-3">
    <ConnectionCard />
    <ExportCard />
  </aside>
</template>

<script setup lang="ts">
import ConnectionCard from './ConnectionCard.vue'
import ExportCard from './ExportCard.vue'
</script>
