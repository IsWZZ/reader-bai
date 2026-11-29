import { flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '@renderer/store/settings'
import { useTranslationStore } from '../../renderer/store/translation'
import TranslationPanelActions from '../../renderer/components/TranslationPanelActions.vue'
import type { AiProfile, AppSettings } from '@renderer/types'

const PROFILES: AiProfile[] = [
  {
    id: 'a',
    provider: 'openai',
    baseUrl: 'https://a.example.com/v1',
    hasApiKey: true,
    model: 'model-a',
    enabled: true
  },
  {
    id: 'b',
    provider: 'openai',
    baseUrl: 'https://b.example.com/v1',
    hasApiKey: true,
    model: 'model-b',
    enabled: true
  },
  {
    id: 'c',
    provider: 'openai',
    baseUrl: 'https://c.example.com/v1',
    hasApiKey: true,
    model: 'model-c',
    enabled: false
  }
]

const SETTINGS: AppSettings = {
  theme: 'light',
  language: 'zh',
  ai: { profiles: PROFILES, activeId: 'a' },
  library: { directory: '', autoAnalyze: true },
  keyStorage: 'encrypted'
}

const getSettings = vi.fn<() => Promise<AppSettings>>()
const updateSettings = vi.fn(async (patch: unknown) => {
  void patch
  return structuredClone(SETTINGS)
})

const mountActions = async (settings: AppSettings = SETTINGS): Promise<VueWrapper> => {
  setActivePinia(createPinia())
  getSettings.mockResolvedValue(structuredClone(settings))
  window.api = {
    getSettings,
    updateSettings,
    activateTranslation: vi.fn(async () => undefined),
    translate: vi.fn(async () => '译文'),
    abortTranslation: vi.fn(),
    onTranslationChunk: vi.fn(() => vi.fn())
  } as unknown as Api
  await useSettingsStore().initialize()
  return mount(TranslationPanelActions)
}

const findTrigger = (wrapper: VueWrapper): Omit<DOMWrapper<Element>, 'exists'> =>
  wrapper.get('button[aria-label="更多操作"]')

beforeEach(() => {
  getSettings.mockReset()
  updateSettings.mockReset()
  updateSettings.mockImplementation(async (patch: unknown) => {
    void patch
    return structuredClone(SETTINGS)
  })
})

describe('TranslationPanelActions', () => {
  it('renders nothing when there is no enabled profile', async () => {
    const wrapper = await mountActions({
      ...SETTINGS,
      ai: { profiles: [], activeId: '' }
    })

    expect(wrapper.find('button[aria-label="更多操作"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('lists enabled models with the active one checked', async () => {
    const wrapper = await mountActions()

    await findTrigger(wrapper).trigger('click')
    await flushPromises()

    const items = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
    expect(items.map((item) => item.textContent?.trim())).toEqual(['model-a', 'model-b'])
    expect(items[0]?.getAttribute('aria-checked')).toBe('true')
    expect(items[1]?.getAttribute('aria-checked')).toBe('false')

    wrapper.unmount()
  })

  it('switches the active model when an item is selected', async () => {
    const wrapper = await mountActions()

    await findTrigger(wrapper).trigger('click')
    await flushPromises()

    const target = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.textContent?.includes('model-b')
    )
    if (!target) throw new Error('model-b menu item not found')
    target.click()
    await flushPromises()

    expect(updateSettings).toHaveBeenCalledWith({ ai: { activeId: 'b' } })
    wrapper.unmount()
  })

  it('disables the trigger while a translation is loading', async () => {
    const wrapper = await mountActions()

    useTranslationStore().translation = {
      source: 'Hello',
      text: '',
      loading: true,
      error: ''
    }
    await flushPromises()

    expect(findTrigger(wrapper).attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})
