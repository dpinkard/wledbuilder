<template>
  <div class="flex flex-col flex-1 min-w-0 overflow-hidden">
    <LedToolbar v-model="filterSegmentId" />
    <VirtualLedGrid :filter-segment-id="filterSegmentId" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import LedToolbar from './LedToolbar.vue'
import VirtualLedGrid from './VirtualLedGrid.vue'

const filterSegmentId = ref('')
</script>
