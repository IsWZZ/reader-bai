<template>
  <div
    class="app-drag flex flex-col h-screen bg-background overflow-hidden p-2 gap-1"
    :class="isFullScreen ? 'pt-0' : 'pt-10'"
  >
    <div class="app-no-drag flex flex-1 overflow-hidden gap-0.5">
      <ActivityBar
        :is-library-open="isLibraryOpen"
        :is-translation-open="isTranslationOpen"
        :translation-view="translationView"
        :settings-open="settingsOpen"
        @toggle-library="toggleLibrary"
        @toggle-translation="toggleTranslation"
        @open-settings="openSettingsAt('basic')"
      />
      <LibraryPanel
        v-if="isLibraryOpen"
        ref="libraryPanelRef"
        v-model:width="libraryWidth"
        :expanded="!hasReadingArea"
        :current-paper-id="currentPaper?.id"
        @select-paper="handleSelectPaper"
        @update-paper="readingStore.syncPaper"
        @show-paper-info="showPaperInfo"
        @request-ai-settings="openAiSettings"
      />
      <!-- 拖拽分隔符 -->
      <div
        v-if="isLibraryOpen && hasReadingArea"
        class="w-0.5 cursor-col-resize hover:bg-primary/50 transition-colors rounded-full"
        @mousedown="startResize"
      />
      <!-- 没有打开的论文时，论文库撑满主区域 -->
      <main v-if="hasReadingArea" class="min-w-0 flex-1 overflow-hidden rounded-lg border bg-card">
        <PaperTabs
          :papers="readingStore.papers"
          :active-id="readingStore.activeId"
          @select="readingStore.activatePaper"
          @close="readingStore.closePaper"
        >
          <!-- force-mount 让每篇论文的阅读器保持挂载，切回时保留滚动位置和缩放；
               force-mount 不会自动隐藏非当前面板，需要用 data-state 显式隐藏 -->
          <TabsContent
            v-for="paper in readingStore.papers"
            :key="paper.id"
            :value="paper.id"
            force-mount
            class="min-h-0 px-4 pt-2 pb-4 data-[state=inactive]:hidden"
          >
            <PdfViewer :src="paper.path" class="h-full" @selection-change="handleSelection" />
          </TabsContent>
        </PaperTabs>
      </main>

      <!-- 右侧栏是开放的窗口：翻译和论文信息共用这个容器 -->
      <template v-if="rightView">
        <!-- 拖拽分隔符 -->
        <div
          class="w-0.5 cursor-col-resize hover:bg-primary/50 transition-colors rounded-full"
          @mousedown="startTranslationResize"
        />
        <RightSidebar
          :width="translationWidth"
          :max-width="rightSidebarMaxWidth"
          :label="rightViewLabel"
          :title="rightViewTitle"
          :icon="rightViewIcon"
          :close-label="rightViewCloseLabel"
          @close="closeRightView"
        >
          <template #actions>
            <Button
              v-if="rightView === 'paper-info' && currentPaper"
              variant="ghost"
              size="icon-sm"
              :aria-label="t('common.edit')"
              @click="editPaperMetadata(currentPaper)"
            >
              <Pencil class="size-4" />
            </Button>
          </template>

          <component :is="translationView.component" v-if="rightView === translationView.id" />
          <PaperInfoPanel v-else :paper="currentPaper" />
        </RightSidebar>
      </template>
    </div>

    <SettingsDialog v-model:open="settingsOpen" :initial-section="settingsSection" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ActivityBar from '@renderer/components/ActivityBar.vue'
import LibraryPanel from '@renderer/components/LibraryPanel.vue'
import PdfViewer from '@renderer/components/PdfViewer.vue'
import PaperInfoPanel from '@renderer/components/PaperInfoPanel.vue'
import PaperTabs from '@renderer/components/PaperTabs.vue'
import RightSidebar from '@renderer/components/RightSidebar.vue'
import SettingsDialog from '@renderer/components/SettingsDialog.vue'
import { TabsContent } from '@renderer/components/ui/tabs'
import { translationView, useTranslationStore } from '@modules/translation/renderer'
import { useReadingStore } from '@renderer/store/reading'
import { useSettingsStore } from '@renderer/store/settings'
import { t } from '@renderer/lib/i18n'
import { Button } from '@renderer/components/ui/button'
import { FileText, Pencil } from 'lucide-vue-next'
import type { Paper } from '@renderer/types'

const isLibraryOpen = ref(true)
const libraryWidth = ref(256)
const minWidth = 200
const maxWidth = 500
const readingStore = useReadingStore()
const currentPaper = computed(() => readingStore.activePaper)

const translationStore = useTranslationStore()
const settingsStore = useSettingsStore()
// 全屏时 macOS 会隐藏红绿灯，顶部不再保留标题区留白
const isFullScreen = ref(false)
let stopFullScreenListener: (() => void) | undefined
// 右侧栏同一时间只展示一个视图
type RightView = typeof translationView.id | 'paper-info'
const rightView = ref<RightView | null>(null)
// 用户手动关闭论文信息后，切换论文不再自动弹回；从论文库菜单显式打开时恢复
const paperInfoDismissed = ref(false)
const isTranslationOpen = computed(() => rightView.value === translationView.id)
const libraryPanelRef = ref<InstanceType<typeof LibraryPanel> | null>(null)
type SettingsSection = 'basic' | 'ai' | 'library' | 'uninstall'
const settingsOpen = ref(false)
const settingsSection = ref<SettingsSection>('basic')
const translationWidth = ref(340)
const minTranslationWidth = 280
const maxTranslationWidth = 900
const MIN_READING_WIDTH = 320

// 打开论文标签时才有独立的主区域
const hasReadingArea = computed(() => readingStore.papers.length > 0)

// 右侧窗口的标题、无障碍名称和图标跟随当前视图；翻译视图由模块描述提供
const rightViewLabel = computed(() =>
  rightView.value === translationView.id ? t(translationView.panelLabelKey) : t('paperInfo.title')
)
const rightViewTitle = computed(() =>
  rightView.value === translationView.id ? t(translationView.titleKey) : t('paperInfo.title')
)
const rightViewCloseLabel = computed(() =>
  rightView.value === translationView.id ? t(translationView.closeLabelKey) : t('common.close')
)
const rightViewIcon = computed(() =>
  rightView.value === translationView.id ? translationView.icon : FileText
)

// 右侧栏可以拉得比较宽，但至少给 PDF 阅读区留出 320px；
// 窗口足够宽时由拖拽上限 maxTranslationWidth 控制最终宽度。
const rightSidebarMaxWidth = computed(() => {
  const activityBar = 48
  const gaps = 8
  const reserved = activityBar + (isLibraryOpen.value ? libraryWidth.value : 0) + gaps
  return `max(${minTranslationWidth}px, calc(100% - ${reserved}px - ${MIN_READING_WIDTH}px))`
})

onMounted(() => {
  translationStore.initialize()
  stopFullScreenListener = window.api?.onFullScreenChange?.((value) => {
    isFullScreen.value = value
  })
  void window.api?.isFullScreen?.()?.then((value) => {
    isFullScreen.value = value
  })
})

onBeforeUnmount(() => {
  stopFullScreenListener?.()
})

// 面板关闭时只记录选区；打开后再翻译最近一次选区
watch(isTranslationOpen, (open) => translationStore.setAutoTranslate(open), { immediate: true })

// 切换论文时清空译文
watch(
  () => currentPaper.value?.id,
  () => translationStore.resetTranslation()
)

const toggleLibrary = (): void => {
  isLibraryOpen.value = !isLibraryOpen.value
}

const openSettingsAt = (section: SettingsSection): void => {
  settingsSection.value = section
  settingsOpen.value = true
}

const openAiSettings = (): void => openSettingsAt('ai')

const toggleTranslation = (): void => {
  if (isTranslationOpen.value) {
    rightView.value = null
    return
  }
  // 点击活动栏即启动翻译进程；即使随后因为未配置跳转到设置，进程也保持常驻
  void translationStore.activate().catch(() => undefined)
  // 没有可用的 AI 配置时，先把用户带到设置页，而不是打开一个无法工作的面板
  if (!settingsStore.isAiConfigured) {
    openAiSettings()
    return
  }
  rightView.value = translationView.id
}

const closeRightView = (): void => {
  if (rightView.value === 'paper-info') paperInfoDismissed.value = true
  rightView.value = null
}

const handleSelectPaper = (paper: Paper): void => {
  readingStore.openPaper(paper)
  // 阅读时默认在右侧展示论文信息；翻译面板占用右侧或用户手动关闭过时不抢位置
  if (rightView.value !== translationView.id && !paperInfoDismissed.value) {
    rightView.value = 'paper-info'
  }
}

// 论文库的「论文信息」：打开论文并唤起右侧信息面板，同时恢复自动展示
const showPaperInfo = (paper: Paper): void => {
  readingStore.openPaper(paper)
  paperInfoDismissed.value = false
  rightView.value = 'paper-info'
}

const editPaperMetadata = (paper: Paper): void => {
  // 复用论文库里的详情弹窗（编辑模式）
  libraryPanelRef.value?.openMetadata?.(paper, true)
}

const handleSelection = (payload: { text: string; page: number }): void => {
  translationStore.handleSelection(payload.text)
}

const startResize = (e: MouseEvent): void => {
  const startX = e.clientX
  const startWidth = libraryWidth.value

  const onMouseMove = (moveEvent: MouseEvent): void => {
    const deltaX = moveEvent.clientX - startX
    const newWidth = Math.min(Math.max(startWidth + deltaX, minWidth), maxWidth)
    libraryWidth.value = newWidth
  }

  const onMouseUp = (): void => {
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

// 右侧面板向左拖才变宽，所以取反 delta
const startTranslationResize = (e: MouseEvent): void => {
  const startX = e.clientX
  const startWidth = translationWidth.value

  const onMouseMove = (moveEvent: MouseEvent): void => {
    const deltaX = moveEvent.clientX - startX
    const newWidth = Math.min(
      Math.max(startWidth - deltaX, minTranslationWidth),
      maxTranslationWidth
    )
    translationWidth.value = newWidth
  }

  const onMouseUp = (): void => {
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}
</script>

<style scoped>
/* 顶部栏移除后，用外层留白保留窗口拖拽区域 */
.app-drag {
  -webkit-app-region: drag;
}

.app-no-drag {
  -webkit-app-region: no-drag;
}
</style>
