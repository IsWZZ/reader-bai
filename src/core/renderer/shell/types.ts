import type { Component } from 'vue'

/** 外壳提供的固定槽位；能力只能往这些槽位里注册视图 */
export type ViewSlot = 'sidebar.left' | 'main' | 'sidebar.right'

/** 能力贡献给外壳的视图描述；外壳只消费这些展示信息，不关心能力内部实现 */
export interface ShellView {
  id: string
  slot: ViewSlot
  /** 侧栏或面板的无障碍名称；由能力用自己的语言包解析，外壳不持有文案键 */
  label: () => string
  title: () => string
  closeLabel?: () => string
  icon?: Component
  /** 侧栏头部的操作按钮，例如论文信息的「编辑」 */
  actions?: Component
  component: Component
  /** 启动时默认打开；同一槽位只认第一个 */
  defaultOpen?: boolean
  order?: number
}

/** 活动栏按钮；点击行为由能力自己决定 */
export interface ShellActivity {
  id: string
  label: () => string
  title?: () => string
  icon: Component
  slot: ViewSlot
  viewId: string
  order?: number
  activate: (shell: ShellService) => void | Promise<void>
}

/** 一个能力在渲染进程的完整贡献 */
export interface CapabilityRenderer {
  id: string
  views: ShellView[]
  activities?: ShellActivity[]
  /** 订阅外壳事件；返回清理函数，在外壳卸载时调用 */
  install?: (shell: ShellService) => (() => void) | void
}

export type SettingsSection = 'basic' | 'ai' | 'library' | 'uninstall'

/** 能力拿到的外壳能力面，不直接操作 store */
export interface ShellService {
  activeView: (slot: ViewSlot) => string | null
  isViewActive: (slot: ViewSlot, viewId: string) => boolean
  openView: (slot: ViewSlot, viewId: string) => void
  closeView: (slot: ViewSlot) => void
  toggleView: (slot: ViewSlot, viewId: string) => void
  openSettings: (section: SettingsSection) => void
}
