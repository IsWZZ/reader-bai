<template>
  <PaperTabs
    :papers="reading.papers"
    :active-id="reading.activeId"
    @select="reading.activatePaper"
    @close="reading.closePaper"
  >
    <!-- force-mount 让每篇论文的阅读器保持挂载，切回时保留滚动位置和缩放；
         force-mount 不会自动隐藏非当前面板，需要用 data-state 显式隐藏 -->
    <TabsContent
      v-for="paper in reading.papers"
      :key="paper.id"
      :value="paper.id"
      force-mount
      class="min-h-0 px-4 pt-2 pb-4 data-[state=inactive]:hidden"
    >
      <PdfViewer :src="paper.path" class="h-full" @selection-change="onSelection" />
    </TabsContent>
  </PaperTabs>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import PaperTabs from '../components/PaperTabs.vue'
import PdfViewer from '../components/PdfViewer.vue'
import { TabsContent } from '@renderer/components/ui/tabs'
import { useReadingStore } from '../store/reading'
import { useShellStore } from '@renderer/shell/useShell'
import { emitShellEvent } from '@renderer/shell/events'

const reading = useReadingStore()
const shell = useShellStore()

// 当前论文变化时通知其他能力（翻译据此清空旧译文）
watch(
  () => reading.activePaper?.id ?? null,
  (id) => emitShellEvent('paper-changed', id)
)

// 最后一个标签关闭后收起主区域，论文库恢复撑满
watch(
  () => reading.papers.length,
  (count) => {
    if (count === 0) shell.closeView('main')
  }
)

const onSelection = (payload: { text: string; page: number }): void => {
  emitShellEvent('selection-changed', payload)
}
</script>
