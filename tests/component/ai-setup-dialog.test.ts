import { DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AiSetupDialog from '@renderer/components/settings/AiSetupDialog.vue'
import { useSettingsStore } from '@renderer/store/settings'
import type { AiProfile, AppSettings, SettingsPatch } from '@renderer/types'

const PROFILE: AiProfile = {
  id: 'a',
  provider: 'openai',
  baseUrl: 'https://api.example.com/v1',
  hasApiKey: true,
  model: 'gpt-test',
  enabled: true
}

const makeSettings = (profiles: AiProfile[], activeId = ''): AppSettings => ({
  theme: 'light',
  language: 'zh',
  ai: { profiles, activeId },
  library: { directory: '/tmp/reader-bai-papers', autoAnalyze: true },
  keyStorage: 'encrypted'
})

let current: AppSettings

const getSettings = vi.fn<() => Promise<AppSettings>>()
const updateSettings = vi.fn<(patch: SettingsPatch) => Promise<AppSettings>>()

const installSettings = (settings: AppSettings): void => {
  current = structuredClone(settings)
  getSettings.mockResolvedValue(structuredClone(current))
}

// DialogContent 会 Teleport 到 body，因此直接查询真实 DOM
const findDialog = (): HTMLElement | null =>
  document.body.querySelector<HTMLElement>('[role="dialog"]')

const findButton = (label: string): DOMWrapper<HTMLButtonElement> => {
  const element = [...document.body.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === label
  )
  if (!element) throw new Error(`button "${label}" not found`)
  return new DOMWrapper(element)
}

const findInput = (selector: string): DOMWrapper<HTMLInputElement> => {
  const element = document.body.querySelector<HTMLInputElement>(selector)
  if (!element) throw new Error(`input "${selector}" not found`)
  return new DOMWrapper(element)
}

const mountDialog = async (): Promise<VueWrapper> => {
  const wrapper = mount(AiSetupDialog, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

const initStore = async (): Promise<void> => {
  setActivePinia(createPinia())
  await useSettingsStore().initialize()
}

describe('AiSetupDialog', () => {
  beforeEach(() => {
    getSettings.mockReset()
    updateSettings.mockReset()
    installSettings(makeSettings([]))
    updateSettings.mockImplementation(async (patch) => {
      const profiles: AiProfile[] = patch.ai?.profiles
        ? patch.ai.profiles.map((profile) => {
            const existing = current.ai.profiles.find((item) => item.id === profile.id)
            return {
              id: profile.id,
              provider: profile.provider ?? existing?.provider ?? 'openai',
              baseUrl: profile.baseUrl,
              model: profile.model,
              hasApiKey: Boolean(profile.apiKey) || (existing?.hasApiKey ?? false),
              enabled: profile.enabled
            }
          })
        : current.ai.profiles.map((profile) => ({ ...profile }))
      const requestedActiveId = patch.ai?.activeId ?? current.ai.activeId
      const active = profiles.find((profile) => profile.id === requestedActiveId && profile.enabled)
      current = {
        ...current,
        ai: {
          profiles,
          activeId: active?.id ?? profiles.find((profile) => profile.enabled)?.id ?? ''
        }
      }
      return structuredClone(current)
    })
    window.api = { getSettings, updateSettings } as unknown as Api
  })

  it('blocks the app when no profile is configured', async () => {
    await initStore()
    const wrapper = await mountDialog()

    const dialog = findDialog()
    expect(dialog).not.toBeNull()
    expect(dialog?.textContent).toContain('欢迎使用 reader-bai')
    expect(dialog?.textContent).toContain('保存后即可开始使用')
    // 首次配置弹窗不再重复显示「AI 服务」分区的标题和说明
    expect(dialog?.textContent).not.toContain('保存多份 AI 服务配置')
    expect(findButton('新增模型')).toBeDefined()

    // 提供 DeepSeek 开放平台入口，由主进程交给系统浏览器打开
    const link = dialog?.querySelector<HTMLAnchorElement>(
      'a[href="https://platform.deepseek.com/usage"]'
    )
    expect(link).not.toBeNull()
    expect(link?.target).toBe('_blank')
    expect(link?.getAttribute('aria-label')).toBe('打开 DeepSeek 开放平台')
    // 用官方小鲸鱼图标触发跳转，而不是直接展示网址
    expect(link?.querySelector('svg')).not.toBeNull()
    expect(link?.textContent?.trim()).toBe('')

    // 悬停/聚焦时显示 DeepSeek 提示
    link?.focus()
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flushPromises()
    expect(document.body.querySelector('[role="tooltip"]')?.textContent).toContain('DeepSeek')

    // 必须配置完成才能关闭
    expect(() => findButton('关闭')).toThrow()

    wrapper.unmount()
  })

  it('does not open when an enabled profile is complete', async () => {
    installSettings(makeSettings([PROFILE], PROFILE.id))
    await initStore()
    const wrapper = await mountDialog()

    expect(findDialog()).toBeNull()

    wrapper.unmount()
  })

  it('treats incomplete or disabled profiles as not configured', async () => {
    installSettings(makeSettings([{ ...PROFILE, hasApiKey: false }], PROFILE.id))
    await initStore()
    let wrapper = await mountDialog()

    expect(findDialog()).not.toBeNull()
    wrapper.unmount()

    installSettings(makeSettings([{ ...PROFILE, enabled: false }], PROFILE.id))
    await initStore()
    wrapper = await mountDialog()

    expect(findDialog()).not.toBeNull()
    wrapper.unmount()
  })

  it('closes after saving a usable profile and stays closed afterwards', async () => {
    await initStore()
    const wrapper = await mountDialog()

    await findButton('新增模型').trigger('click')
    await findInput('#ai-base-url').setValue('https://api.example.com/v1')
    await findInput('#ai-model').setValue('gpt-test')
    await findInput('#ai-api-key').setValue('sk-test')
    await findButton('保存').trigger('click')
    await flushPromises()

    expect(updateSettings).toHaveBeenCalledTimes(1)
    expect(useSettingsStore().isAiConfigured).toBe(true)
    expect(findDialog()).toBeNull()

    // 只在启动时检查：运行中再删除配置不会重新挡住界面
    useSettingsStore().$patch({ settings: makeSettings([]) })
    await flushPromises()
    expect(findDialog()).toBeNull()

    wrapper.unmount()
  })

  it('does not block when the renderer has no platform bridge', async () => {
    // 模拟 preload 未加载
    window.api = undefined
    await initStore()
    const wrapper = await mountDialog()

    expect(findDialog()).toBeNull()

    wrapper.unmount()
  })
})
