import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({
  exposeInMainWorld: vi.fn(),
  invoke: vi.fn(),
  send: vi.fn(),
  on: vi.fn(),
  removeListener: vi.fn()
}))

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: electron.exposeInMainWorld },
  ipcRenderer: {
    invoke: electron.invoke,
    send: electron.send,
    on: electron.on,
    removeListener: electron.removeListener
  }
}))

let api: Api

beforeAll(async () => {
  await import('../../src/core/preload/index')
  const [name, exposed] = electron.exposeInMainWorld.mock.calls[0] as unknown as [string, Api]
  expect(name).toBe('api')
  api = exposed
})

beforeEach(() => {
  electron.invoke.mockReset()
  electron.invoke.mockResolvedValue(undefined)
  electron.send.mockReset()
  electron.on.mockReset()
  electron.removeListener.mockReset()
})

describe('preload bridge', () => {
  it('exposes only the documented API surface', () => {
    expect(Object.keys(api).sort()).toEqual(
      [
        'abortTranslation',
        'activateTranslation',
        'addAnnotation',
        'analyzePaper',
        'chooseDirectory',
        'clearCache',
        'createSpace',
        'deleteSpace',
        'getSettings',
        'importPaper',
        'isFullScreen',
        'listAnnotations',
        'listPapers',
        'movePaper',
        'onFullScreenChange',
        'onTranslationChunk',
        'readPaper',
        'removeAnnotations',
        'removePaper',
        'renamePaper',
        'renameSpace',
        'setPaperFavorite',
        'setPaperTags',
        'translate',
        'uninstallApp',
        'updatePaperMetadata',
        'updateSettings'
      ].sort()
    )
    expect(api).not.toHaveProperty('ipcRenderer')
    expect(api).not.toHaveProperty('require')
  })

  it('forwards library and annotation calls to their channels', async () => {
    const annotation = {
      id: 'a1',
      type: 'highlight' as const,
      color: '#ffeb3b',
      page: 1,
      rects: [{ x: 0.1, y: 0.1, width: 0.2, height: 0.02 }],
      text: 'attention',
      createdAt: 1
    }

    await api.importPaper()
    expect(electron.invoke).toHaveBeenLastCalledWith('dialog:importPaper', null)

    await api.importPaper('space-1')
    expect(electron.invoke).toHaveBeenLastCalledWith('dialog:importPaper', 'space-1')

    await api.chooseDirectory()
    expect(electron.invoke).toHaveBeenLastCalledWith('dialog:chooseDirectory')

    await api.listPapers()
    expect(electron.invoke).toHaveBeenLastCalledWith('library:list')

    await api.createSpace('Reading')
    expect(electron.invoke).toHaveBeenLastCalledWith('library:createSpace', 'Reading')

    await api.renameSpace('s1', 'Papers')
    expect(electron.invoke).toHaveBeenLastCalledWith('library:renameSpace', 's1', 'Papers')

    await api.deleteSpace('s1')
    expect(electron.invoke).toHaveBeenLastCalledWith('library:deleteSpace', 's1')

    await api.renamePaper('p1', 'Title', 'user')
    expect(electron.invoke).toHaveBeenLastCalledWith('library:renamePaper', 'p1', 'Title', 'user')

    await api.movePaper('p1', null)
    expect(electron.invoke).toHaveBeenLastCalledWith('library:movePaper', 'p1', null)

    await api.setPaperFavorite('p1', true)
    expect(electron.invoke).toHaveBeenLastCalledWith('library:setFavorite', 'p1', true)

    await api.setPaperTags('p1', ['NLP', 'Survey'])
    expect(electron.invoke).toHaveBeenLastCalledWith('library:setPaperTags', 'p1', [
      'NLP',
      'Survey'
    ])

    await api.analyzePaper('p1', { useWeb: false })
    expect(electron.invoke).toHaveBeenLastCalledWith('library:analyzePaper', 'p1', {
      useWeb: false
    })

    await api.updatePaperMetadata('p1', { doi: '10.1234/manual' })
    expect(electron.invoke).toHaveBeenLastCalledWith('library:updatePaperMetadata', 'p1', {
      doi: '10.1234/manual'
    })

    await api.removePaper('p1')
    expect(electron.invoke).toHaveBeenLastCalledWith('library:removePaper', 'p1')

    await api.readPaper('/papers/a.pdf')
    expect(electron.invoke).toHaveBeenLastCalledWith('paper:read', '/papers/a.pdf')

    await api.listAnnotations('/papers/a.pdf')
    expect(electron.invoke).toHaveBeenLastCalledWith('annotations:list', '/papers/a.pdf')

    await api.addAnnotation('/papers/a.pdf', annotation)
    expect(electron.invoke).toHaveBeenLastCalledWith('annotations:add', '/papers/a.pdf', annotation)

    await api.removeAnnotations('/papers/a.pdf', ['a1'])
    expect(electron.invoke).toHaveBeenLastCalledWith('annotations:remove', '/papers/a.pdf', ['a1'])
  })

  it('forwards settings and translation calls', async () => {
    electron.invoke.mockResolvedValue('译文')

    const request = { requestId: 'r1', source: 'hi', profileId: 'profile-1' }
    await expect(api.translate(request)).resolves.toBe('译文')
    expect(electron.invoke).toHaveBeenLastCalledWith('translation:translate', request)

    await api.activateTranslation()
    expect(electron.invoke).toHaveBeenLastCalledWith('translation:activate')

    await api.getSettings()
    expect(electron.invoke).toHaveBeenLastCalledWith('settings:get')

    await api.updateSettings({ theme: 'dark' })
    expect(electron.invoke).toHaveBeenLastCalledWith('settings:update', { theme: 'dark' })

    await api.clearCache()
    expect(electron.invoke).toHaveBeenLastCalledWith('cache:clear')

    await api.uninstallApp()
    expect(electron.invoke).toHaveBeenLastCalledWith('app:uninstall')

    await api.isFullScreen()
    expect(electron.invoke).toHaveBeenLastCalledWith('window:isFullScreen')

    api.abortTranslation('r3')
    expect(electron.send).toHaveBeenCalledWith('translation:abort', 'r3')
  })

  it('subscribes and removes only its own translation listener', () => {
    const onChunk = vi.fn()
    const offChunk = api.onTranslationChunk(onChunk)

    expect(electron.on).toHaveBeenCalledWith('translation:chunk', expect.any(Function))
    const [, chunkListener] = electron.on.mock.calls[0] as unknown as [
      string,
      (event: unknown, payload: unknown) => void
    ]
    chunkListener({}, { requestId: 'r1', delta: '你' })
    expect(onChunk).toHaveBeenCalledWith({ requestId: 'r1', delta: '你' })

    offChunk()
    expect(electron.removeListener).toHaveBeenCalledWith('translation:chunk', chunkListener)
  })

  it('subscribes and removes only its own fullscreen listener', () => {
    const onFullScreen = vi.fn()
    const offFullScreen = api.onFullScreenChange(onFullScreen)

    expect(electron.on).toHaveBeenCalledWith('window:fullscreen-changed', expect.any(Function))
    const [, fullScreenListener] = electron.on.mock.calls[0] as unknown as [
      string,
      (event: unknown, fullScreen: unknown) => void
    ]
    fullScreenListener({}, true)
    expect(onFullScreen).toHaveBeenCalledWith(true)

    offFullScreen()
    expect(electron.removeListener).toHaveBeenCalledWith(
      'window:fullscreen-changed',
      fullScreenListener
    )
  })
})
