import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { SettingsSection, ShellService, ViewSlot } from './types'

const EMPTY_ACTIVE: Record<ViewSlot, string | null> = {
  'sidebar.left': null,
  main: null,
  'sidebar.right': null
}

/** 外壳状态：槽位里当前打开的视图、侧栏宽度和设置弹窗 */
export const useShellStore = defineStore('shell', () => {
  const active = ref<Record<ViewSlot, string | null>>({ ...EMPTY_ACTIVE })
  const leftWidth = ref(256)
  const rightWidth = ref(340)
  const settingsOpen = ref(false)
  const settingsSection = ref<SettingsSection>('basic')

  const activeView = (slot: ViewSlot): string | null => active.value[slot]

  const isViewActive = (slot: ViewSlot, viewId: string): boolean => active.value[slot] === viewId

  const openView = (slot: ViewSlot, viewId: string): void => {
    active.value[slot] = viewId
  }

  const closeView = (slot: ViewSlot): void => {
    active.value[slot] = null
  }

  const toggleView = (slot: ViewSlot, viewId: string): void => {
    active.value[slot] = active.value[slot] === viewId ? null : viewId
  }

  const openSettings = (section: SettingsSection = 'basic'): void => {
    settingsSection.value = section
    settingsOpen.value = true
  }

  const reset = (): void => {
    active.value = { ...EMPTY_ACTIVE }
    settingsOpen.value = false
    settingsSection.value = 'basic'
  }

  return {
    active,
    leftWidth,
    rightWidth,
    settingsOpen,
    settingsSection,
    activeView,
    isViewActive,
    openView,
    closeView,
    toggleView,
    openSettings,
    reset
  }
})

/** 能力拿到的最小外壳接口；不要把它换成直接操作 store */
export const useShellService = (): ShellService => {
  const store = useShellStore()
  return {
    activeView: (slot) => store.activeView(slot),
    isViewActive: (slot, viewId) => store.isViewActive(slot, viewId),
    openView: (slot, viewId) => store.openView(slot, viewId),
    closeView: (slot) => store.closeView(slot),
    toggleView: (slot, viewId) => store.toggleView(slot, viewId),
    openSettings: (section) => store.openSettings(section)
  }
}
