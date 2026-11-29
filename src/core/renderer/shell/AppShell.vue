<template>
  <div
    class="app-drag flex flex-col h-screen bg-background overflow-hidden p-2 gap-1"
    :class="isFullScreen ? 'pt-2' : 'pt-10'"
  >
    <div class="app-no-drag flex flex-1 overflow-hidden gap-0.5">
      <ActivityBar :activities="allActivities" />

      <SlotHost v-if="leftView" :view="leftView" />
      <!-- 拖拽分隔符 -->
      <div
        v-if="leftView && mainView"
        class="w-0.5 cursor-col-resize hover:bg-primary/50 transition-colors rounded-full"
        @mousedown="startLeftResize"
      />

      <!-- 没有打开的视图时，左侧栏撑满主区域 -->
      <main v-if="mainView" class="min-w-0 flex-1 overflow-hidden rounded-lg border bg-card">
        <SlotHost :view="mainView" />
      </main>

      <!-- 右侧栏是开放容器：同一时间只展示一个注册视图 -->
      <template v-if="rightView">
        <div
          class="w-0.5 cursor-col-resize hover:bg-primary/50 transition-colors rounded-full"
          @mousedown="startRightResize"
        />
        <SidebarFrame
          :width="shell.rightWidth"
          :max-width="rightSidebarMaxWidth"
          :label="rightView.label()"
          :title="rightView.title()"
          :icon="rightView.icon"
          :close-label="rightView.closeLabel?.()"
          @close="shell.closeView('sidebar.right')"
        >
          <template #actions>
            <component :is="rightView.actions" v-if="rightView.actions" />
          </template>
          <SlotHost :view="rightView" />
        </SidebarFrame>
      </template>
    </div>

    <AiSetupDialog />
    <SettingsDialog v-model:open="shell.settingsOpen" :initial-section="shell.settingsSection" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AiSetupDialog from '@renderer/components/settings/AiSetupDialog.vue'
import SettingsDialog from '@renderer/components/settings/SettingsDialog.vue'
import ActivityBar from './ActivityBar.vue'
import SidebarFrame from './SidebarFrame.vue'
import SlotHost from './SlotHost.vue'
import { allActivities, allViews, capabilities, findView } from './contributions'
import { useShellService, useShellStore } from './useShell'

const shell = useShellStore()
const service = useShellService()

const leftView = computed(() => findView('sidebar.left', shell.activeView('sidebar.left')))
const mainView = computed(() => findView('main', shell.activeView('main')))
const rightView = computed(() => findView('sidebar.right', shell.activeView('sidebar.right')))

// 能力在装配时订阅外壳事件；只在 setup 里安装，确保 watch 绑定到外壳生命周期
const installCleanups = capabilities
  .map((capability) => capability.install?.(service))
  .filter((cleanup): cleanup is () => void => typeof cleanup === 'function')

// 启动时打开标记了 defaultOpen 的视图
for (const view of allViews) {
  if (view.defaultOpen && shell.activeView(view.slot) === null) {
    shell.openView(view.slot, view.id)
  }
}

const isFullScreen = ref(false)
let stopFullScreenListener: (() => void) | undefined
const MIN_LEFT_WIDTH = 200
const MAX_LEFT_WIDTH = 500
const MIN_RIGHT_WIDTH = 280
const MAX_RIGHT_WIDTH = 900
const MIN_READING_WIDTH = 320

// 右侧栏可以拉得比较宽，但至少给阅读区留出 320px
const rightSidebarMaxWidth = computed(() => {
  const activityBar = 48
  const gaps = 8
  const reserved = activityBar + (leftView.value ? shell.leftWidth : 0) + gaps
  return `max(${MIN_RIGHT_WIDTH}px, calc(100% - ${reserved}px - ${MIN_READING_WIDTH}px))`
})

onMounted(() => {
  // 全屏时 macOS 会隐藏红绿灯，顶部只保留和四周一致的小留白
  stopFullScreenListener = window.api?.onFullScreenChange?.((value) => {
    isFullScreen.value = value
  })
  void window.api?.isFullScreen?.()?.then((value) => {
    isFullScreen.value = value
  })
})

onBeforeUnmount(() => {
  stopFullScreenListener?.()
  installCleanups.forEach((cleanup) => cleanup())
})

const startLeftResize = (event: MouseEvent): void => {
  const startX = event.clientX
  const startWidth = shell.leftWidth

  const onMouseMove = (moveEvent: MouseEvent): void => {
    const deltaX = moveEvent.clientX - startX
    shell.leftWidth = Math.min(Math.max(startWidth + deltaX, MIN_LEFT_WIDTH), MAX_LEFT_WIDTH)
  }

  const onMouseUp = (): void => {
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

// 右侧面板向左拖才变宽，所以取反 delta
const startRightResize = (event: MouseEvent): void => {
  const startX = event.clientX
  const startWidth = shell.rightWidth

  const onMouseMove = (moveEvent: MouseEvent): void => {
    const deltaX = moveEvent.clientX - startX
    shell.rightWidth = Math.min(Math.max(startWidth - deltaX, MIN_RIGHT_WIDTH), MAX_RIGHT_WIDTH)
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
