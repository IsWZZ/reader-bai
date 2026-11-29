import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AiRequester } from '@core/main/ai/request'
import type { SettingsStore } from '@core/main/settings/settings-store'

const mocks = vi.hoisted(() => ({
  createLibraryStore: vi.fn(),
  createAnnotationStore: vi.fn(),
  registerLibraryIpc: vi.fn(),
  registerAnnotationsIpc: vi.fn(),
  createPaperAnalyzer: vi.fn(),
  lookupCrossref: vi.fn(),
  readPdfIntroText: vi.fn()
}))

vi.mock('../../main/store', () => ({ createLibraryStore: mocks.createLibraryStore }))
vi.mock('../../main/annotations', () => ({
  createAnnotationStore: mocks.createAnnotationStore
}))
vi.mock('../../main/ipc', () => ({ registerLibraryIpc: mocks.registerLibraryIpc }))
vi.mock('../../main/annotations-ipc', () => ({
  registerAnnotationsIpc: mocks.registerAnnotationsIpc
}))
vi.mock('../../main/analysis', () => ({
  createPaperAnalyzer: mocks.createPaperAnalyzer
}))
vi.mock('../../main/crossref', () => ({ lookupCrossref: mocks.lookupCrossref }))
vi.mock('../../main/pdf-text', () => ({ readPdfIntroText: mocks.readPdfIntroText }))

import { createLibraryCapability, type LibraryCapability } from '../../main'

interface FakePaper {
  path: string
}

const libraryStore = {
  read: vi.fn(async (): Promise<{ spaces: unknown[]; papers: FakePaper[] }> => ({
    spaces: [],
    papers: [{ path: '/papers/a.pdf' }, { path: '/papers/b.pdf' }]
  }))
}
const annotationStore = {}
const analyzer = { analyze: vi.fn() }
const libraryDirectory = vi.fn(async () => '/papers')
const settings = {
  read: vi.fn(),
  decodeApiKey: vi.fn(),
  libraryDirectory
} as unknown as SettingsStore
const requester = { chat: vi.fn(), resolveProfile: vi.fn() } as unknown as Pick<
  AiRequester,
  'chat' | 'resolveProfile'
>
const createCapability = (): LibraryCapability =>
  createLibraryCapability({
    paths: { libraryFile: '/data/library.json', annotationsFile: '/data/annotations.json' },
    settings,
    requester
  })

describe('createLibraryCapability', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createLibraryStore.mockReturnValue(libraryStore)
    mocks.createAnnotationStore.mockReturnValue(annotationStore)
    mocks.createPaperAnalyzer.mockReturnValue(analyzer)
    mocks.readPdfIntroText.mockResolvedValue({ text: 'intro text', pageCount: 1, pagesRead: 1 })
    libraryStore.read.mockResolvedValue({
      spaces: [],
      papers: [{ path: '/papers/a.pdf' }, { path: '/papers/b.pdf' }]
    })
    libraryDirectory.mockResolvedValue('/papers')
  })

  it('creates the stores from the injected paths', () => {
    createCapability()

    expect(mocks.createLibraryStore).toHaveBeenCalledWith('/data/library.json')
    expect(mocks.createAnnotationStore).toHaveBeenCalledWith('/data/annotations.json')
  })

  it('wires the analyzer to the requester and the local PDF reader', async () => {
    createCapability()

    const deps = mocks.createPaperAnalyzer.mock.calls[0][0] as {
      requester: unknown
      readIntroText: (path: string) => Promise<string>
      lookup: (input: { doi?: string; title?: string }) => Promise<unknown>
    }
    // 能力只拿到平台注入的请求器，不直接读设置或 Key
    expect(deps.requester).toBe(requester)

    // PDF 文本提取属于书库能力自身，按路径读取并只把文本交给解析器
    await expect(deps.readIntroText('/papers/a.pdf')).resolves.toBe('intro text')
    expect(mocks.readPdfIntroText).toHaveBeenCalledWith('/papers/a.pdf')

    await deps.lookup({ doi: '10.1234/example' })
    expect(mocks.lookupCrossref).toHaveBeenCalledWith({ doi: '10.1234/example' })
  })

  it('registers library and annotation IPC with the same stores', () => {
    const capability = createCapability()

    capability.registerIpc()

    expect(mocks.registerLibraryIpc).toHaveBeenCalledWith(
      libraryStore,
      annotationStore,
      settings,
      analyzer
    )
    expect(mocks.registerAnnotationsIpc).toHaveBeenCalledWith(annotationStore, libraryStore)
  })

  it('reports the library directory and managed paper paths for uninstall', async () => {
    const capability = createCapability()

    await expect(capability.getUninstallData()).resolves.toEqual({
      libraryDirectory: '/papers',
      paperPaths: ['/papers/a.pdf', '/papers/b.pdf']
    })
    expect(libraryDirectory).toHaveBeenCalledTimes(1)
  })

  it('propagates library read failures instead of reporting empty cleanup data', async () => {
    libraryStore.read.mockRejectedValueOnce(new Error('library unreadable'))
    const capability = createCapability()

    await expect(capability.getUninstallData()).rejects.toThrow('library unreadable')
  })
})
