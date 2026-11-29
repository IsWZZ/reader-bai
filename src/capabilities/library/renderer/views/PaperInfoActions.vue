<template>
  <Button
    v-if="paper"
    variant="ghost"
    size="icon-sm"
    :aria-label="t('common.edit')"
    @click="editPaperMetadata"
  >
    <Pencil class="size-4" />
  </Button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Pencil } from 'lucide-vue-next'
import { Button } from '@renderer/components/ui/button'
import { t } from '@renderer/lib/i18n'
import { useReadingStore } from '../store/reading'
import { useLibraryUiStore } from '../store/ui'

const reading = useReadingStore()
const ui = useLibraryUiStore()
const paper = computed(() => reading.activePaper)

const editPaperMetadata = (): void => {
  if (paper.value) ui.requestMetadata(paper.value, true)
}
</script>
