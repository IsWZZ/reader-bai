import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserDataPaths } from '../../src/core/main/settings/base-dir'

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  quit: vi.fn(),
  clearStorageData: vi.fn(async () => undefined)
}))

const mocks = vi.hoisted(() => ({
  clearAppData: vi.fn(async () => 0),
  clearElectronCaches: vi.fn(async () => undefined)
}))

vi.mock('electron', () => ({
  app: { quit: electron.quit },
  ipcMain: {
    handle: (channel: string, handler: (...args: unknown[]) => unknown) => {
      electron.handlers.set(channel, handler)
    }
  },
  session: { defaultSession: { clearStorageData: electron.clearStorageData } }
}))
vi.mock('../../src/core/main/settings/app-uninstall', () => ({ clearAppData: mocks.clearAppData }))
vi.mock('../../src/core/main/utils/cache', () => ({ clearElectronCaches: mocks.clearElectronCaches }))

import { registerAppIpc } from '../../src/core/main/ipc/app'

const PATHS: UserDataPaths = {
  dataRoot: '/userdata',
  libraryFile: '/userdata/library.json',
  annotationsFile: '/userdata/annotations.json',
  settingsFile: '/userdata/settings.json',
  papersDirectory: '/userdata/papers'
}

const uninstallHandler = (): ((...args: unknown[]) => unknown) => {
  const handler = electron.handlers.get('app:uninstall')
  if (!handler) throw new Error('app:uninstall handler was not registered')
  return handler
}

describe('app IPC', () => {
  beforeEach(() => {
    electron.handlers.clear()
    electron.quit.mockReset()
    electron.clearStorageData.mockClear()
    mocks.clearAppData.mockReset()
    mocks.clearAppData.mockResolvedValue(0)
    mocks.clearElectronCaches.mockReset()
    mocks.clearElectronCaches.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('clears managed papers, caches and then quits', async () => {
    vi.useFakeTimers()
    registerAppIpc({
      paths: PATHS,
      getUninstallData: async () => ({
        libraryDirectory: '/papers',
        paperPaths: ['/papers/a.pdf']
      })
    })

    await uninstallHandler()()

    expect(mocks.clearAppData).toHaveBeenCalledWith({
      dataRoot: '/userdata',
      libraryDirectory: '/papers',
      paperPaths: ['/papers/a.pdf']
    })
    expect(mocks.clearElectronCaches).toHaveBeenCalled()
    expect(electron.clearStorageData).toHaveBeenCalled()
    expect(electron.quit).not.toHaveBeenCalled()

    vi.advanceTimersByTime(200)
    expect(electron.quit).toHaveBeenCalledTimes(1)
  })

  it('does not clear data when the capability cannot report its files', async () => {
    registerAppIpc({
      paths: PATHS,
      getUninstallData: async () => {
        throw new Error('library unreadable')
      }
    })

    await expect(uninstallHandler()()).rejects.toThrow('library unreadable')
    expect(mocks.clearAppData).not.toHaveBeenCalled()
    expect(electron.quit).not.toHaveBeenCalled()
  })
})
