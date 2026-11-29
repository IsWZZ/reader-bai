<template>
  <LibraryPanel
    ref="panelRef"
    :width="shell.leftWidth"
    :expanded="!hasReadingArea"
    :current-paper-id="reading.activePaper?.id"
    @select-paper="onSelectPaper"
    @update-paper="reading.syncPaper"
    @show-paper-info="onShowPaperInfo"
    @request-ai-settings="shell.openSettings('ai')"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import LibraryPanel from '../components/LibraryPanel.vue'
import { useReadingStore } from '../store/reading'
import { useShellStore } from '@renderer/shell/useShell'
import type { Paper } from '@renderer/types'
import { useLibraryUiStore } from '../store/ui'

const shell = useShellStore()
const reading = useReadingStore()
const ui = useLibraryUiStore()
const panelRef = ref<InstanceType<typeof LibraryPanel> | null>(null)

const hasReadingArea = computed(() => shell.activeView('main') !== null)

// 论文信息面板的编辑按钮 → 复用书库里的详情弹窗
watch(
  () => ui.metadataRequest,
  (request) => {
    if (!request) return
    panelRef.value?.openMetadata?.(request.paper, request.editing)
    ui.consumeMetadataRequest()
  }
)

// 用户关闭右侧栏的论文信息后，记住这个选择
watch(
  () => shell.activeView('sidebar.right'),
  (current, previous) => {
    if (previous === 'paper-info' && current === null) ui.paperInfoDismissed = true
  }
)

const onSelectPaper = (paper: Paper): void => {
  reading.openPaper(paper)
  shell.openView('main', 'reader')
  // 右侧已有其他面板时不抢占；用户手动关闭过信息面板也不再自动弹出
  if (shell.activeView('sidebar.right') === null && !ui.paperInfoDismissed) {
    shell.openView('sidebar.right', 'paper-info')
  }
}

// 论文库菜单的「论文信息」：打开论文并恢复自动展示
const onShowPaperInfo = (paper: Paper): void => {
  reading.openPaper(paper)
  ui.paperInfoDismissed = false
  shell.openView('sidebar.right', 'paper-info')
}
</script>
