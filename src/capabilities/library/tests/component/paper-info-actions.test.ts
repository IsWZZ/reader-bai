import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import PaperInfoActions from '@capabilities/library/renderer/views/PaperInfoActions.vue'
import { useLibraryUiStore } from '@capabilities/library/renderer/store/ui'
import { useReadingStore } from '@capabilities/library/renderer/store/reading'
import type { Paper } from '@renderer/types'

const PAPER: Paper = {
  id: 'paper-1',
  title: 'Paper One',
  path: '/papers/paper-1.pdf',
  fileName: 'paper-1.pdf',
  spaceId: null,
  titleSource: 'file',
  createdAt: 1
}

describe('PaperInfoActions', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders nothing while no paper is active', () => {
    const wrapper = mount(PaperInfoActions)

    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('requests the metadata editor for the active paper', async () => {
    useReadingStore().openPaper(PAPER)
    const ui = useLibraryUiStore()
    const wrapper = mount(PaperInfoActions)

    await wrapper.get('button[aria-label="编辑"]').trigger('click')

    expect(ui.metadataRequest).toMatchObject({ paper: PAPER, editing: true })
  })
})
