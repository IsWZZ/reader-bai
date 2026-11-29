import { effectScope } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { translationCapability } from '@capabilities/translation/renderer'
import { useTranslationStore } from '@capabilities/translation/renderer/store/translation'
import { emitShellEvent } from '@renderer/shell/events'
import type { ShellService } from '@renderer/shell/types'
import { useSettingsStore } from '@renderer/store/settings'
import type { AiProfile, AppSettings } from '@renderer/types'

const PROFILE: AiProfile = {
  id: 'p1',
  provider: 'openai',
  baseUrl: 'https://api.example.com/v1',
  model: 'gpt-test',
  hasApiKey: true,
  enabled: true
}

const BASE_SETTINGS: AppSettings = {
  theme: 'light',
  language: 'zh',
  ai: { profiles: [], activeId: '' },
  library: { directory: '', autoAnalyze: true },
  keyStorage: 'encrypted'
}

const createShell = (overrides: Partial<ShellService> = {}): ShellService => ({
  activeView: vi.fn(() => null),
  isViewActive: vi.fn(() => false),
  openView: vi.fn(),
  closeView: vi.fn(),
  toggleView: vi.fn(),
  openSettings: vi.fn(),
  ...overrides
})

const activity = (): NonNullable<typeof translationCapability.activities>[number] => {
  const item = translationCapability.activities?.[0]
  if (!item) throw new Error('translation activity is missing')
  return item
}

const patchSettings = (settings: AppSettings): void => {
  useSettingsStore().$patch({ settings })
}

describe('translation capability', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.api = {
      activateTranslation: vi.fn(async () => undefined),
      onTranslationChunk: vi.fn(() => vi.fn())
    } as unknown as Api
    patchSettings(BASE_SETTINGS)
  })

  it('contributes one right-side view and one activity', () => {
    expect(translationCapability.id).toBe('reader-bai.translation')
    expect(translationCapability.views).toHaveLength(1)
    expect(translationCapability.views[0]).toMatchObject({
      id: 'translation',
      slot: 'sidebar.right',
      actions: expect.anything(),
      component: expect.anything()
    })
    expect(translationCapability.activities).toHaveLength(1)
    expect(activity()).toMatchObject({
      id: 'translation',
      slot: 'sidebar.right',
      viewId: 'translation'
    })
    expect(typeof translationCapability.install).toBe('function')
  })

  it('closes the panel when its activity is clicked while open', async () => {
    const shell = createShell({ isViewActive: vi.fn(() => true) })

    await activity().activate(shell)

    expect(shell.closeView).toHaveBeenCalledWith('sidebar.right')
    expect(window.api?.activateTranslation).not.toHaveBeenCalled()
    expect(shell.openView).not.toHaveBeenCalled()
  })

  it('starts the host and opens AI settings when no profile is configured', async () => {
    const shell = createShell()

    await activity().activate(shell)

    expect(window.api?.activateTranslation).toHaveBeenCalledTimes(1)
    expect(shell.openSettings).toHaveBeenCalledWith('ai')
    expect(shell.openView).not.toHaveBeenCalled()
  })

  it('starts the host and opens the panel when AI is configured', async () => {
    patchSettings({ ...BASE_SETTINGS, ai: { profiles: [PROFILE], activeId: PROFILE.id } })
    const shell = createShell()

    await activity().activate(shell)

    expect(window.api?.activateTranslation).toHaveBeenCalledTimes(1)
    expect(shell.openView).toHaveBeenCalledWith('sidebar.right', 'translation')
    expect(shell.openSettings).not.toHaveBeenCalled()
  })

  it('subscribes to shell events and cleans up its listeners', () => {
    const translation = useTranslationStore()
    const initialize = vi.spyOn(translation, 'initialize')
    const handleSelection = vi.spyOn(translation, 'handleSelection')
    const resetTranslation = vi.spyOn(translation, 'resetTranslation')
    const setAutoTranslate = vi.spyOn(translation, 'setAutoTranslate')

    const scope = effectScope()
    const cleanup = scope.run(() => translationCapability.install?.(createShell())) as
      (() => void) | undefined

    expect(cleanup).toBeTypeOf('function')
    expect(initialize).toHaveBeenCalledTimes(1)
    expect(setAutoTranslate).toHaveBeenCalledWith(false)

    emitShellEvent('selection-changed', { text: 'attention', page: 2 })
    expect(handleSelection).toHaveBeenCalledWith('attention')

    emitShellEvent('paper-changed', 'paper-2')
    expect(resetTranslation).toHaveBeenCalled()

    cleanup?.()
    handleSelection.mockClear()
    resetTranslation.mockClear()
    emitShellEvent('selection-changed', { text: 'more', page: 3 })
    emitShellEvent('paper-changed', null)
    expect(handleSelection).not.toHaveBeenCalled()
    expect(resetTranslation).not.toHaveBeenCalled()

    scope.stop()
  })
})
