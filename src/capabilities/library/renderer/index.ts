import { FileText, LibraryBig } from 'lucide-vue-next'
import type { CapabilityRenderer, ShellActivity, ShellView } from '@renderer/shell/types'
import LibrarySidebarView from './views/LibrarySidebarView.vue'
import PaperInfoActions from './views/PaperInfoActions.vue'
import PaperInfoView from './views/PaperInfoView.vue'
import ReaderView from './views/ReaderView.vue'

const views: ShellView[] = [
  {
    id: 'library',
    slot: 'sidebar.left',
    labelKey: 'library.title',
    titleKey: 'library.title',
    icon: LibraryBig,
    component: LibrarySidebarView,
    defaultOpen: true,
    order: 10
  },
  {
    id: 'reader',
    slot: 'main',
    labelKey: 'library.title',
    titleKey: 'library.title',
    component: ReaderView,
    order: 10
  },
  {
    id: 'paper-info',
    slot: 'sidebar.right',
    labelKey: 'paperInfo.title',
    titleKey: 'paperInfo.title',
    closeLabelKey: 'common.close',
    icon: FileText,
    actions: PaperInfoActions,
    component: PaperInfoView,
    order: 20
  }
]

const activities: ShellActivity[] = [
  {
    id: 'library',
    labelKey: 'activity.library',
    icon: LibraryBig,
    slot: 'sidebar.left',
    viewId: 'library',
    order: 10,
    activate: (shell) => shell.toggleView('sidebar.left', 'library')
  }
]

/** 必选能力：书库导航、阅读器和论文信息 */
export const libraryCapability: CapabilityRenderer = {
  id: 'reader-bai.library',
  views,
  activities
}

export { useLibraryUiStore } from './store/ui'
