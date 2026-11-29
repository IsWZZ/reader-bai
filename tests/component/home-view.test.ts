// 外壳会间接 import 阅读器；jsdom 里没有 pdfjs 需要的 Worker
vi.mock('@capabilities/library/renderer/lib/pdf', () => ({
  pdfjsLib: {},
  readPdfTitle: vi.fn()
}))

import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AppShell from '@renderer/shell/AppShell.vue'
import SidebarFrame from '@renderer/shell/SidebarFrame.vue'
import LibraryPanel from '@capabilities/library/renderer/components/LibraryPanel.vue'
import PdfViewer from '@capabilities/library/renderer/components/PdfViewer.vue'
import PaperInfoPanel from '@capabilities/library/renderer/components/PaperInfoPanel.vue'
import PaperMetadataDialog from '@capabilities/library/renderer/components/PaperMetadataDialog.vue'
import PaperTabs from '@capabilities/library/renderer/components/PaperTabs.vue'
import SettingsDialog from '@renderer/components/settings/SettingsDialog.vue'
import TranslationPanel from '@capabilities/translation/renderer/components/TranslationPanel.vue'
import { useShellStore } from '@renderer/shell/useShell'
import { useSettingsStore } from '@renderer/store/settings'
import type { AiProfile, AppSettings, Paper, TranslationRequest } from '@renderer/types'

const PROFILE: AiProfile = {
  id: 'a',
  provider: 'openai',
  baseUrl: 'https://api.example.com/v1',
  hasApiKey: true,
  model: 'gpt-test',
  enabled: true
}

const SETTINGS: AppSettings = {
  theme: 'light',
  language: 'zh',
  ai: { profiles: [PROFILE], activeId: 'a' },
  library: { directory: '', autoAnalyze: true },
  keyStorage: 'encrypted'
}

const PAPER: Paper = {
  id: 'paper-1',
  title: 'Paper One',
  path: '/papers/paper-1.pdf',
  fileName: 'paper-1.pdf',
  spaceId: null,
  titleSource: 'file',
  createdAt: 1
}

const translate = vi.fn<(request: TranslationRequest) => Promise<string>>()

let wrappers: VueWrapper[] = []

// 阅读器依赖 pdfjs worker，组件测试里用 stub 代替，但仍可触发选区事件
const mountShell = (): VueWrapper => {
  const wrapper = mount(AppShell, { global: { stubs: { PdfViewer: true } } })
  wrappers.push(wrapper)
  return wrapper
}

const selectPaper = async (wrapper: VueWrapper, paper: Paper = PAPER): Promise<void> => {
  wrapper.findComponent(LibraryPanel).vm.$emit('select-paper', paper)
  await wrapper.vm.$nextTick()
}

const selectText = async (wrapper: VueWrapper, text: string): Promise<void> => {
  wrapper.findComponent(PdfViewer).vm.$emit('selection-change', { text, page: 1 })
  await wrapper.vm.$nextTick()
}

const openTranslation = async (wrapper: VueWrapper): Promise<void> => {
  await wrapper.get('button[aria-label="翻译"]').trigger('click')
}

afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount())
  wrappers = []
})

describe('Home shell wiring', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    window.api = {
      getSettings: vi.fn(async () => structuredClone(SETTINGS)),
      updateSettings: vi.fn(),
      listPapers: vi.fn(async () => ({ spaces: [], papers: [] })),
      activateTranslation: vi.fn(async () => undefined),
      onTranslationChunk: vi.fn(() => vi.fn())
    } as unknown as Api
    await useSettingsStore().initialize()
  })

  it('opens AI settings instead of the translation panel when no AI is configured', async () => {
    useSettingsStore().$patch({ settings: { ...SETTINGS, ai: { profiles: [], activeId: '' } } })
    const wrapper = mountShell()

    await openTranslation(wrapper)

    expect(wrapper.findComponent(TranslationPanel).exists()).toBe(false)
    const dialog = wrapper.findComponent(SettingsDialog)
    expect(dialog.props('open')).toBe(true)
    expect(dialog.props('initialSection')).toBe('ai')
  })

  it('opens the requested settings section from the shell', async () => {
    const wrapper = mountShell()

    await wrapper.get('button[aria-label="设置"]').trigger('click')

    const dialog = wrapper.findComponent(SettingsDialog)
    expect(dialog.props('open')).toBe(true)
    expect(dialog.props('initialSection')).toBe('basic')
  })

  it('drops the title bar strip in fullscreen', async () => {
    const offFullScreen = vi.fn()
    let onChange: ((value: boolean) => void) | undefined
    window.api = {
      ...(window.api as Api),
      isFullScreen: vi.fn(async () => false),
      onFullScreenChange: vi.fn((callback: (value: boolean) => void) => {
        onChange = callback
        return offFullScreen
      })
    } as unknown as Api

    const wrapper = mountShell()
    await flushPromises()
    expect(wrapper.classes()).toContain('pt-10')

    onChange?.(true)
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).toContain('pt-2')

    onChange?.(false)
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).toContain('pt-10')

    wrapper.unmount()
    expect(offFullScreen).toHaveBeenCalled()
  })

  it('keeps uniform outer spacing around the view area', () => {
    const wrapper = mountShell()
    expect(wrapper.classes()).toContain('p-2')
    expect(wrapper.classes().some((name) => name.startsWith('pb-'))).toBe(false)
  })

  it('opens AI settings when the library requests configuration', async () => {
    const wrapper = mountShell()

    wrapper.findComponent(LibraryPanel).vm.$emit('request-ai-settings')
    await wrapper.vm.$nextTick()

    const dialog = wrapper.findComponent(SettingsDialog)
    expect(dialog.props('open')).toBe(true)
    expect(dialog.props('initialSection')).toBe('ai')
  })

  it('shows paper info automatically after opening a paper, even without AI', async () => {
    useSettingsStore().$patch({ settings: { ...SETTINGS, ai: { profiles: [], activeId: '' } } })
    const wrapper = mountShell()
    await selectPaper(wrapper)

    const panel = wrapper.findComponent(PaperInfoPanel)
    expect(panel.exists()).toBe(true)
    expect(panel.props('paper')).toMatchObject({ id: PAPER.id })
    // 右侧栏宽度受限，窗口较窄时也要给阅读区留出更大空间
    expect(wrapper.findComponent(SidebarFrame).props('maxWidth')).toBe(
      'max(280px, calc(100% - 312px - 320px))'
    )
    // 没有 AI 配置也不会被带去设置页
    expect(wrapper.findComponent(SettingsDialog).props('open')).toBe(false)
  })

  it('reopens the paper info panel from the library', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)

    wrapper.findComponent(SidebarFrame).vm.$emit('close')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent(SidebarFrame).exists()).toBe(false)

    const second: Paper = { ...PAPER, id: 'paper-2', path: '/papers/paper-2.pdf' }
    wrapper.findComponent(LibraryPanel).vm.$emit('show-paper-info', second)
    await wrapper.vm.$nextTick()

    expect(wrapper.findComponent(PaperInfoPanel).props('paper')).toMatchObject({ id: 'paper-2' })
    expect(wrapper.findComponent(PaperTabs).props('activeId')).toBe('paper-2')
  })

  it('keeps the paper info panel closed after the user closes it', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)

    wrapper.findComponent(SidebarFrame).vm.$emit('close')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent(SidebarFrame).exists()).toBe(false)

    await selectPaper(wrapper, { ...PAPER, id: 'paper-2', path: '/papers/paper-2.pdf' })
    expect(wrapper.findComponent(SidebarFrame).exists()).toBe(false)

    // 从论文库菜单显式打开后，后续切换论文恢复自动展示
    wrapper.findComponent(LibraryPanel).vm.$emit('show-paper-info', PAPER)
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent(PaperInfoPanel).exists()).toBe(true)

    await selectPaper(wrapper, { ...PAPER, id: 'paper-3', path: '/papers/paper-3.pdf' })
    expect(wrapper.findComponent(PaperInfoPanel).props('paper')).toMatchObject({ id: 'paper-3' })
  })

  it('keeps the translation panel open instead of opening paper info automatically', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)
    await openTranslation(wrapper)
    expect(wrapper.findComponent(PaperInfoPanel).exists()).toBe(false)

    await selectPaper(wrapper, { ...PAPER, id: 'paper-2', path: '/papers/paper-2.pdf' })

    expect(wrapper.findComponent(TranslationPanel).exists()).toBe(true)
    expect(wrapper.findComponent(PaperInfoPanel).exists()).toBe(false)
  })

  it('opens the metadata editor from the paper info panel header', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)

    await wrapper.get('button[aria-label="编辑"]').trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(PaperMetadataDialog)
    expect(dialog.props('open')).toBe(true)
    expect(dialog.props('editing')).toBe(true)
    expect(dialog.props('paper')).toMatchObject({ id: PAPER.id })
  })

  it('syncs metadata updates into the open paper shown in the info panel', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)

    const updated: Paper = {
      ...PAPER,
      metadata: { authors: ['Ada Lovelace'], keywords: [], source: 'manual', analyzedAt: 1 }
    }
    wrapper.findComponent(LibraryPanel).vm.$emit('update-paper', updated)
    await wrapper.vm.$nextTick()

    expect(wrapper.findComponent(PaperInfoPanel).props('paper')?.metadata?.authors).toEqual([
      'Ada Lovelace'
    ])
    expect(wrapper.findComponent(PaperTabs).props('papers')[0]).toMatchObject({
      id: PAPER.id,
      metadata: updated.metadata
    })
  })
})

describe('Home reading area', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    window.api = {
      getSettings: vi.fn(async () => structuredClone(SETTINGS)),
      updateSettings: vi.fn(),
      listPapers: vi.fn(async () => ({ spaces: [], papers: [] })),
      activateTranslation: vi.fn(async () => undefined),
      onTranslationChunk: vi.fn(() => vi.fn())
    } as unknown as Api
    await useSettingsStore().initialize()
  })

  it('keeps the library expanded until a paper is opened', async () => {
    const wrapper = mountShell()
    await flushPromises()

    expect(wrapper.find('main').exists()).toBe(false)
    expect(wrapper.findComponent(PaperTabs).exists()).toBe(false)
    expect(wrapper.findComponent(LibraryPanel).props('expanded')).toBe(true)

    await selectPaper(wrapper)

    expect(wrapper.find('main').exists()).toBe(true)
    expect(wrapper.findComponent(PaperTabs).exists()).toBe(true)
    expect(wrapper.findComponent(LibraryPanel).props('expanded')).toBe(false)
  })

  it('expands the library again when the last tab is closed', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)

    wrapper.findComponent(PaperTabs).vm.$emit('close', PAPER.id)
    await wrapper.vm.$nextTick()

    expect(wrapper.findComponent(PaperTabs).exists()).toBe(false)
    expect(wrapper.find('main').exists()).toBe(false)
    expect(wrapper.findComponent(LibraryPanel).props('expanded')).toBe(true)
  })

  it('resizes the library and right sidebar within their limits', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)
    const shell = useShellStore()
    const dividers = wrapper.findAll('.cursor-col-resize')
    expect(dividers).toHaveLength(2)

    await dividers[0].trigger('mousedown', { clientX: 300 })
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 350 }))
    expect(shell.leftWidth).toBe(306)
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 1000 }))
    expect(shell.leftWidth).toBe(500)
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: -1000 }))
    expect(shell.leftWidth).toBe(200)
    document.dispatchEvent(new MouseEvent('mouseup'))

    await dividers[1].trigger('mousedown', { clientX: 500 })
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 450 }))
    expect(shell.rightWidth).toBe(390)
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 1000 }))
    expect(shell.rightWidth).toBe(280)
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: -1000 }))
    expect(shell.rightWidth).toBe(900)
    document.dispatchEvent(new MouseEvent('mouseup'))
  })
})

describe('Home selection wiring', () => {
  beforeEach(async () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    translate.mockReset()
    translate.mockResolvedValue('译文')
    window.api = {
      getSettings: vi.fn(async () => structuredClone(SETTINGS)),
      updateSettings: vi.fn(),
      activateTranslation: vi.fn(async () => undefined),
      translate,
      abortTranslation: vi.fn(),
      onTranslationChunk: vi.fn(() => vi.fn())
    } as unknown as Api
    await useSettingsStore().initialize()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not request a translation while the translation panel is closed', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)

    await selectText(wrapper, 'hello')
    await vi.advanceTimersByTimeAsync(250)

    expect(translate).not.toHaveBeenCalled()
  })

  it('translates the latest selection when the translation panel opens', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)

    await selectText(wrapper, 'first')
    await selectText(wrapper, 'hello')

    await openTranslation(wrapper)
    await vi.advanceTimersByTimeAsync(250)

    expect(translate).toHaveBeenCalledTimes(1)
    expect(translate.mock.calls[0][0].source).toBe('hello')
  })

  it('translates a selection right away while the panel is open', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)
    await openTranslation(wrapper)

    await selectText(wrapper, 'hello')
    await vi.advanceTimersByTimeAsync(250)

    expect(translate).toHaveBeenCalledTimes(1)
  })

  it('forgets the pending selection when the paper changes', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)
    await selectText(wrapper, 'hello')

    await selectPaper(wrapper, { ...PAPER, id: 'paper-2', path: '/papers/paper-2.pdf' })
    await openTranslation(wrapper)
    await vi.advanceTimersByTimeAsync(250)

    expect(translate).not.toHaveBeenCalled()
  })

  it('keeps opened papers as tabs and activates the latest one', async () => {
    const wrapper = mountShell()
    await selectPaper(wrapper)

    const second = { ...PAPER, id: 'paper-2', path: '/papers/paper-2.pdf', title: 'Paper Two' }
    await selectPaper(wrapper, second)

    const tabs = wrapper.findComponent(PaperTabs)
    expect(tabs.props('papers')).toHaveLength(2)
    expect(tabs.props('activeId')).toBe('paper-2')
    expect(wrapper.findAllComponents(PdfViewer)).toHaveLength(2)
  })
})
