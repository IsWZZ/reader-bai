import { watch } from 'vue'
import { Languages } from 'lucide-vue-next'
import type {
  CapabilityRenderer,
  ShellActivity,
  ShellService,
  ShellView
} from '@renderer/shell/types'
import { onShellEvent } from '@renderer/shell/events'
import { useSettingsStore } from '@renderer/store/settings'
import { translationModuleManifest } from '../manifest'
import TranslationPanel from './components/TranslationPanel.vue'
import TranslationPanelActions from './components/TranslationPanelActions.vue'
import { t } from './lib/i18n'
import { useTranslationStore } from './store/translation'

const contribution = translationModuleManifest.contributes.views[0]

const view: ShellView = {
  id: contribution.id,
  slot: 'sidebar.right',
  label: () => t(contribution.panelLabelKey),
  title: () => t(contribution.titleKey),
  closeLabel: () => t(contribution.closeLabelKey),
  icon: Languages,
  actions: TranslationPanelActions,
  component: TranslationPanel,
  order: 30
}

const activity: ShellActivity = {
  id: 'translation',
  label: () => t(contribution.activityLabelKey),
  title: () => t(contribution.titleKey),
  icon: Languages,
  slot: 'sidebar.right',
  viewId: contribution.id,
  order: 20,
  activate: (shell: ShellService) => {
    const translation = useTranslationStore()
    if (shell.isViewActive('sidebar.right', contribution.id)) {
      shell.closeView('sidebar.right')
      return
    }
    // 点击活动栏即启动翻译进程；即使随后因为未配置跳转到设置，进程也保持常驻
    void translation.activate().catch(() => undefined)
    // 没有可用的 AI 配置时，先把用户带到设置页，而不是打开一个无法工作的面板
    if (!useSettingsStore().isAiConfigured) {
      shell.openSettings('ai')
      return
    }
    shell.openView('sidebar.right', contribution.id)
  }
}

/** 翻译能力：右侧面板 + 活动栏入口；选区和论文变化通过外壳事件驱动 */
export const translationCapability: CapabilityRenderer = {
  id: translationModuleManifest.id,
  views: [view],
  activities: [activity],
  install: (shell: ShellService) => {
    const translation = useTranslationStore()
    // 只订阅一次流式增量；原先由 Home 在 onMounted 里调用
    translation.initialize()
    const offSelection = onShellEvent('selection-changed', ({ text }) => {
      translation.handleSelection(text)
    })
    const offPaper = onShellEvent('paper-changed', () => {
      translation.resetTranslation()
    })
    // 面板打开后才自动翻译最近一次选区
    const stopWatch = watch(
      () => shell.isViewActive('sidebar.right', contribution.id),
      (open) => translation.setAutoTranslate(open),
      { immediate: true }
    )
    return () => {
      offSelection()
      offPaper()
      stopWatch()
    }
  }
}

export { useTranslationStore } from './store/translation'
