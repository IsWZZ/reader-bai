import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useShellService, useShellStore } from '@renderer/shell/useShell'

describe('shell store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('starts with every slot closed and settings hidden', () => {
    const shell = useShellStore()

    expect(shell.activeView('sidebar.left')).toBeNull()
    expect(shell.activeView('main')).toBeNull()
    expect(shell.activeView('sidebar.right')).toBeNull()
    expect(shell.settingsOpen).toBe(false)
    expect(shell.settingsSection).toBe('basic')
  })

  it('opens, toggles and closes views independently per slot', () => {
    const shell = useShellStore()

    shell.openView('sidebar.left', 'library')
    shell.openView('sidebar.right', 'paper-info')
    expect(shell.isViewActive('sidebar.left', 'library')).toBe(true)
    expect(shell.isViewActive('sidebar.right', 'paper-info')).toBe(true)
    expect(shell.activeView('main')).toBeNull()

    shell.toggleView('sidebar.right', 'paper-info')
    expect(shell.activeView('sidebar.right')).toBeNull()

    shell.toggleView('sidebar.right', 'translation')
    expect(shell.isViewActive('sidebar.right', 'translation')).toBe(true)

    shell.openView('main', 'reader')
    shell.closeView('main')
    expect(shell.activeView('main')).toBeNull()
    // 其他槽位不受影响
    expect(shell.isViewActive('sidebar.left', 'library')).toBe(true)
  })

  it('opens settings at a requested section and defaults to basic', () => {
    const shell = useShellStore()

    shell.openSettings()
    expect(shell.settingsOpen).toBe(true)
    expect(shell.settingsSection).toBe('basic')

    shell.openSettings('ai')
    expect(shell.settingsSection).toBe('ai')
  })

  it('resets views and settings', () => {
    const shell = useShellStore()
    shell.openView('sidebar.left', 'library')
    shell.openSettings('ai')

    shell.reset()

    expect(shell.activeView('sidebar.left')).toBeNull()
    expect(shell.settingsOpen).toBe(false)
    expect(shell.settingsSection).toBe('basic')
  })

  it('exposes the same operations through the capability-facing service', () => {
    const shell = useShellStore()
    const service = useShellService()

    service.openView('main', 'reader')
    expect(shell.isViewActive('main', 'reader')).toBe(true)
    expect(service.activeView('main')).toBe('reader')

    service.toggleView('main', 'reader')
    expect(shell.activeView('main')).toBeNull()

    service.openView('sidebar.right', 'translation')
    service.closeView('sidebar.right')
    expect(shell.activeView('sidebar.right')).toBeNull()

    service.openSettings('library')
    expect(shell.settingsOpen).toBe(true)
    expect(shell.settingsSection).toBe('library')
  })
})
