import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Languages, LibraryBig } from 'lucide-vue-next'
import ActivityBar from '@renderer/shell/ActivityBar.vue'
import { useShellStore } from '@renderer/shell/useShell'
import type { ShellActivity, ShellService } from '@renderer/shell/types'

const translationActivate = vi.fn((shell: ShellService) => {
  shell.openView('sidebar.right', 'translation')
})

const activities: ShellActivity[] = [
  {
    id: 'library',
    labelKey: 'activity.library',
    icon: LibraryBig,
    slot: 'sidebar.left',
    viewId: 'library',
    activate: (shell) => shell.toggleView('sidebar.left', 'library')
  },
  {
    id: 'translation',
    labelKey: 'activity.translation',
    titleKey: 'translation.title',
    icon: Languages,
    slot: 'sidebar.right',
    viewId: 'translation',
    activate: translationActivate
  }
]

const mountBar = (): ReturnType<typeof mount> => mount(ActivityBar, { props: { activities } })

describe('ActivityBar', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    translationActivate.mockClear()
  })

  it('toggles the library view and reflects the open state', async () => {
    const wrapper = mountBar()
    const button = wrapper.get('button[aria-label="论文库"]')
    expect(button.attributes('aria-pressed')).toBe('false')

    await button.trigger('click')

    expect(useShellStore().isViewActive('sidebar.left', 'library')).toBe(true)
    expect(wrapper.get('button[aria-label="论文库"]').attributes('aria-pressed')).toBe('true')
  })

  it('delegates the translation activity to the capability and reflects the open state', async () => {
    const wrapper = mountBar()
    const button = wrapper.get('button[aria-label="翻译"]')
    expect(button.attributes('aria-pressed')).toBe('false')

    await button.trigger('click')

    expect(translationActivate).toHaveBeenCalledTimes(1)
    expect(useShellStore().isViewActive('sidebar.right', 'translation')).toBe(true)
    expect(wrapper.get('button[aria-label="翻译"]').attributes('aria-pressed')).toBe('true')
  })

  it('opens settings and reflects the open state', async () => {
    const wrapper = mountBar()
    const button = wrapper.get('button[aria-label="设置"]')
    expect(button.attributes('aria-pressed')).toBe('false')

    await button.trigger('click')

    expect(useShellStore().settingsOpen).toBe(true)
    expect(useShellStore().settingsSection).toBe('basic')
    expect(wrapper.get('button[aria-label="设置"]').attributes('aria-pressed')).toBe('true')
  })
})
