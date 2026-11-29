<template>
  <PaperInfoPanel :paper="reading.activePaper" />
</template>

<script setup lang="ts">
import PaperInfoPanel from '../components/PaperInfoPanel.vue'
import { useReadingStore } from '../store/reading'

const reading = useReadingStore()
</script>
