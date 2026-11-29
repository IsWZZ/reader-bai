import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnnotationMap, AnnotationStore } from '../../main/annotations'
import type {
  LibraryState,
  LibraryStore,
  PaperInfo,
  PaperMetadata,
  SpaceInfo
} from '../../main/store'
import type { PaperAnalyzer } from '../../main/analysis'
import type { SettingsStore } from '@core/main/settings/settings-store'

const hoisted = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  showOpenDialog: vi.fn(),
  readFile: vi.fn(),
  copyIntoLibraryDirectory: vi.fn()
}))

vi.mock('electron', () => ({
  dialog: { showOpenDialog: hoisted.showOpenDialog },
  ipcMain: {
    handle: (channel: string, handler: (...args: unknown[]) => unknown) => {
      hoisted.handlers.set(channel, handler)
    }
  }
}))
vi.mock('fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs/promises')>()
  return { ...actual, readFile: hoisted.readFile }
})
vi.mock('../../main/store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../main/store')>()
  return { ...actual, copyIntoLibraryDirectory: hoisted.copyIntoLibraryDirectory }
})

let registerLibraryIpc: typeof import('../../main/ipc').registerLibraryIpc

beforeAll(async () => {
  ;({ registerLibraryIpc } = await import('../../main/ipc'))
})

beforeEach(() => {
  hoisted.showOpenDialog.mockReset()
  hoisted.readFile.mockReset()
  hoisted.copyIntoLibraryDirectory.mockReset()
  hoisted.showOpenDialog.mockResolvedValue({ canceled: true, filePaths: [] })
})

const paper: PaperInfo = {
  id: 'paper-1',
  title: 'Paper A',
  path: '/papers/a.pdf',
  sourcePath: '/imports/a.pdf',
  fileName: 'a.pdf',
  spaceId: null,
  titleSource: 'user',
  createdAt: 1
}

interface FakeLibrary {
  store: LibraryStore
  snapshot: () => LibraryState
}

const createLibrary = (papers: PaperInfo[], spaces: SpaceInfo[] = []): FakeLibrary => {
  let state: LibraryState = {
    spaces: spaces.map((item) => ({ ...item })),
    papers: papers.map((item) => ({ ...item }))
  }
  return {
    store: {
      read: async () => structuredClone(state),
      write: async (next) => {
        state = structuredClone(next)
      },
      hasPaperPath: async (filePath) => state.papers.some((item) => item.path === filePath),
      mutate: async (fn) => {
        const next = structuredClone(state)
        const result = await fn(next)
        state = structuredClone(next)
        return result
      }
    },
    snapshot: () => structuredClone(state)
  }
}

interface FakeAnnotations {
  store: AnnotationStore
  removePaper: ReturnType<typeof vi.fn>
  snapshot: () => AnnotationMap
}

const createAnnotations = (initial: AnnotationMap): FakeAnnotations => {
  let data = structuredClone(initial)
  const removePaper = vi.fn(async (filePath: string) => {
    delete data[filePath]
  })
  return {
    store: {
      read: async () => structuredClone(data),
      write: async (next) => {
        data = structuredClone(next)
      },
      removePaper
    },
    removePaper,
    snapshot: () => structuredClone(data)
  }
}

// removePaper 不读取设置，只校验它没有参与这条路径
const settings = { libraryDirectory: async () => '/papers' } as unknown as SettingsStore

type RemovePaperHandler = (event: unknown, id: string) => Promise<LibraryState>

const removePaperHandler = (): RemovePaperHandler =>
  hoisted.handlers.get('library:removePaper') as RemovePaperHandler

describe('library:removePaper', () => {
  it('clears the annotations of the removed paper and keeps the others', async () => {
    const library = createLibrary([paper])
    const annotations = createAnnotations({
      '/papers/a.pdf': [],
      '/papers/b.pdf': []
    })
    registerLibraryIpc(library.store, annotations.store, settings)

    const state = await removePaperHandler()({}, 'paper-1')

    expect(state.papers).toEqual([])
    expect(library.snapshot().papers).toEqual([])
    expect(annotations.removePaper).toHaveBeenCalledWith('/papers/a.pdf')
    expect(annotations.snapshot()).toEqual({ '/papers/b.pdf': [] })
  })

  it('leaves annotations untouched when the paper is not in the library', async () => {
    const library = createLibrary([paper])
    const annotations = createAnnotations({ '/papers/a.pdf': [] })
    registerLibraryIpc(library.store, annotations.store, settings)

    const state = await removePaperHandler()({}, 'missing-paper')

    expect(state.papers).toEqual([paper])
    expect(annotations.removePaper).not.toHaveBeenCalled()
    expect(annotations.snapshot()).toEqual({ '/papers/a.pdf': [] })
  })
})

type SetFavoriteHandler = (event: unknown, id: unknown, favorite: unknown) => Promise<LibraryState>

const setFavoriteHandler = (): SetFavoriteHandler =>
  hoisted.handlers.get('library:setFavorite') as SetFavoriteHandler

describe('library:setFavorite', () => {
  const register = (papers: PaperInfo[]): FakeLibrary => {
    const library = createLibrary(papers)
    const annotations = createAnnotations({})
    registerLibraryIpc(library.store, annotations.store, settings)
    return library
  }

  it('sets and clears the favorite flag', async () => {
    const library = register([paper])

    const pinned = await setFavoriteHandler()({}, 'paper-1', true)
    expect(pinned.papers[0].favorite).toBe(true)
    expect(library.snapshot().papers[0].favorite).toBe(true)

    const cleared = await setFavoriteHandler()({}, 'paper-1', false)
    expect(cleared.papers[0].favorite).toBe(false)
  })

  it('rejects non-boolean values, invalid ids and missing papers', async () => {
    register([paper])

    await expect(setFavoriteHandler()({}, 'paper-1', 'yes')).rejects.toThrow('收藏状态无效')
    await expect(setFavoriteHandler()({}, 42, true)).rejects.toThrow('论文不存在')
    await expect(setFavoriteHandler()({}, 'missing', true)).rejects.toThrow('论文不存在')
  })
})

type SetPaperTagsHandler = (event: unknown, id: unknown, tags: unknown) => Promise<PaperInfo>

const setPaperTagsHandler = (): SetPaperTagsHandler =>
  hoisted.handlers.get('library:setPaperTags') as SetPaperTagsHandler

describe('library:setPaperTags', () => {
  const register = (papers: PaperInfo[]): FakeLibrary => {
    const library = createLibrary(papers)
    const annotations = createAnnotations({})
    registerLibraryIpc(library.store, annotations.store, settings)
    return library
  }

  it('saves cleaned tags and clears them with an empty list', async () => {
    const library = register([paper])

    const tagged = await setPaperTagsHandler()({}, 'paper-1', [' NLP ', 'nlp', 'Survey'])
    expect(tagged.tags).toEqual(['NLP', 'Survey'])
    expect(library.snapshot().papers[0].tags).toEqual(['NLP', 'Survey'])

    const cleared = await setPaperTagsHandler()({}, 'paper-1', [])
    expect(cleared.tags).toBeUndefined()
    expect(library.snapshot().papers[0].tags).toBeUndefined()
  })

  it('rejects non-array values, invalid ids and missing papers', async () => {
    register([paper])

    await expect(setPaperTagsHandler()({}, 'paper-1', 'nlp')).rejects.toThrow('标签列表无效')
    await expect(setPaperTagsHandler()({}, 42, [])).rejects.toThrow('论文不存在')
    await expect(setPaperTagsHandler()({}, 'missing', [])).rejects.toThrow('论文不存在')
  })
})

const metadata: PaperMetadata = {
  title: 'Attention Is All You Need',
  authors: ['Ashish Vaswani'],
  venue: 'NeurIPS',
  year: 2017,
  doi: '10.5555/ABC.123',
  keywords: [],
  source: 'mixed',
  analyzedAt: 123
}

type AnalyzePaperHandler = (event: unknown, id: unknown, options?: unknown) => Promise<PaperInfo>

const analyzePaperHandler = (): AnalyzePaperHandler =>
  hoisted.handlers.get('library:analyzePaper') as AnalyzePaperHandler

const registerAnalyze = (
  papers: PaperInfo[]
): {
  library: FakeLibrary
  analyzer: PaperAnalyzer
  analyze: ReturnType<typeof vi.fn>
} => {
  const library = createLibrary(papers)
  const analyze = vi.fn(async () => metadata)
  const analyzer: PaperAnalyzer = { analyze }
  registerLibraryIpc(library.store, createAnnotations({}).store, settings, analyzer)
  return { library, analyzer, analyze }
}

describe('library:analyzePaper', () => {
  it('stores metadata and keeps a user title', async () => {
    const { library, analyze } = registerAnalyze([paper])

    const updated = await analyzePaperHandler()({}, 'paper-1', { useWeb: false })

    expect(analyze).toHaveBeenCalledWith(
      { id: 'paper-1', path: '/papers/a.pdf', title: undefined },
      { useWeb: false }
    )
    expect(updated.metadata).toEqual(metadata)
    expect(updated.title).toBe('Paper A')
    expect(updated.titleSource).toBe('user')
    expect(library.snapshot().papers[0].metadata).toEqual(metadata)
  })

  it('applies the parsed title when it does not come from the user', async () => {
    const filePaper: PaperInfo = { ...paper, title: 'a', titleSource: 'file' }
    const { analyze } = registerAnalyze([filePaper])

    const updated = await analyzePaperHandler()({}, 'paper-1')

    expect(analyze).toHaveBeenCalledWith(
      { id: 'paper-1', path: '/papers/a.pdf', title: 'a' },
      { useWeb: true }
    )
    expect(updated.title).toBe('Attention Is All You Need')
    expect(updated.titleSource).toBe('metadata')
  })

  it('rejects invalid ids, missing papers, and an unavailable analyzer', async () => {
    const { library } = registerAnalyze([paper])
    const handler = analyzePaperHandler()

    await expect(handler({}, 42)).rejects.toThrow('论文不存在')
    await expect(handler({}, 'missing')).rejects.toThrow('论文不存在')

    registerLibraryIpc(library.store, createAnnotations({}).store, settings)
    await expect(analyzePaperHandler()({}, 'paper-1')).rejects.toThrow('当前环境不支持 AI 解析')
  })

  it('keeps fields the user set manually', async () => {
    const manualPaper: PaperInfo = {
      ...paper,
      metadata: {
        ...metadata,
        doi: '10.9999/manual',
        source: 'manual',
        manualFields: ['doi']
      }
    }
    const { library } = registerAnalyze([manualPaper])

    const updated = await analyzePaperHandler()({}, 'paper-1')

    expect(updated.metadata?.doi).toBe('10.9999/manual')
    expect(updated.metadata?.title).toBe(metadata.title)
    expect(updated.metadata?.source).toBe('mixed')
    expect(updated.metadata?.manualFields).toEqual(['doi'])
    expect(library.snapshot().papers[0].metadata?.doi).toBe('10.9999/manual')
  })
})

type UpdateMetadataHandler = (event: unknown, id: unknown, input?: unknown) => Promise<PaperInfo>

const updateMetadataHandler = (): UpdateMetadataHandler =>
  hoisted.handlers.get('library:updatePaperMetadata') as UpdateMetadataHandler

const registerUpdateMetadata = (papers: PaperInfo[]): FakeLibrary => {
  const library = createLibrary(papers)
  registerLibraryIpc(library.store, createAnnotations({}).store, settings)
  return library
}

describe('library:updatePaperMetadata', () => {
  it('stores manual metadata and syncs the displayed title', async () => {
    const library = registerUpdateMetadata([paper])

    const updated = await updateMetadataHandler()({}, 'paper-1', {
      title: 'Manually Titled',
      authors: ['Ada Lovelace'],
      doi: 'https://doi.org/10.1000/MANUAL',
      keywords: ['nlp']
    })

    expect(updated.metadata).toMatchObject({
      title: 'Manually Titled',
      authors: ['Ada Lovelace'],
      doi: '10.1000/MANUAL',
      keywords: ['nlp'],
      source: 'manual'
    })
    expect(updated.title).toBe('Manually Titled')
    expect(updated.titleSource).toBe('user')
    expect(library.snapshot().papers[0].metadata?.title).toBe('Manually Titled')
  })

  it('leaves the displayed title alone when only other fields are filled', async () => {
    const library = registerUpdateMetadata([{ ...paper, title: 'a', titleSource: 'file' }])

    const updated = await updateMetadataHandler()({}, 'paper-1', { doi: '10.1000/manual' })

    expect(updated.metadata?.doi).toBe('10.1000/manual')
    expect(updated.title).toBe('a')
    expect(updated.titleSource).toBe('file')
    expect(library.snapshot().papers[0].metadata?.manualFields).toEqual(['doi'])
  })

  it('rejects invalid ids, missing papers, and invalid values', async () => {
    registerUpdateMetadata([paper])
    const handler = updateMetadataHandler()

    await expect(handler({}, 42, { doi: '10.1000/a' })).rejects.toThrow('论文不存在')
    await expect(handler({}, 'missing', { doi: '10.1000/a' })).rejects.toThrow('论文不存在')
    await expect(handler({}, 'paper-1', { doi: 'bad-doi' })).rejects.toThrow('DOI 格式不正确')
    await expect(handler({}, 'paper-1', { year: 1200 })).rejects.toThrow('年份不正确')
    await expect(handler({}, 'paper-1', {})).rejects.toThrow('请至少填写一项论文信息')
  })
})

type AnyHandler = (event: unknown, ...args: unknown[]) => Promise<unknown>

const handler = (channel: string): AnyHandler => {
  const found = hoisted.handlers.get(channel)
  if (!found) throw new Error(`${channel} was not registered`)
  return found as AnyHandler
}

const space: SpaceInfo = { id: 'space-1', name: 'Reading', createdAt: 1 }

const register = (
  papers: PaperInfo[] = [],
  spaces: SpaceInfo[] = []
): { library: FakeLibrary; annotations: FakeAnnotations } => {
  const library = createLibrary(papers, spaces)
  const annotations = createAnnotations({})
  registerLibraryIpc(library.store, annotations.store, settings)
  return { library, annotations }
}

describe('library:list', () => {
  it('returns the stored library state', async () => {
    const { library } = register([paper], [space])

    await expect(handler('library:list')({})).resolves.toEqual(library.snapshot())
  })
})

describe('library:createSpace', () => {
  it('creates a trimmed space', async () => {
    const { library } = register()

    const state = (await handler('library:createSpace')({}, '  Reading  ')) as LibraryState

    expect(state.spaces).toHaveLength(1)
    expect(state.spaces[0].name).toBe('Reading')
    expect(state.spaces[0].id).toBeTruthy()
    expect(library.snapshot().spaces[0].name).toBe('Reading')
  })

  it('bounds long names and rejects empty ones', async () => {
    register()

    const state = (await handler('library:createSpace')({}, 'x'.repeat(100))) as LibraryState
    expect(state.spaces[0].name).toHaveLength(60)

    await expect(handler('library:createSpace')({}, '   ')).rejects.toThrow('空间名称不能为空')
  })
})

describe('library:renameSpace', () => {
  it('renames an existing space', async () => {
    const { library } = register([], [space])

    const state = (await handler('library:renameSpace')(
      {},
      'space-1',
      '  Papers  '
    )) as LibraryState

    expect(state.spaces[0].name).toBe('Papers')
    expect(library.snapshot().spaces[0].name).toBe('Papers')
  })

  it('rejects empty names and unknown spaces', async () => {
    register([], [space])

    await expect(handler('library:renameSpace')({}, 'space-1', ' ')).rejects.toThrow(
      '空间名称不能为空'
    )
    await expect(handler('library:renameSpace')({}, 'missing', 'Papers')).rejects.toThrow(
      '空间不存在'
    )
  })
})

describe('library:deleteSpace', () => {
  it('removes the space and moves its papers to uncategorized', async () => {
    const { library } = register([{ ...paper, spaceId: 'space-1' }], [space])

    const state = (await handler('library:deleteSpace')({}, 'space-1')) as LibraryState

    expect(state.spaces).toEqual([])
    expect(state.papers[0].spaceId).toBeNull()
    expect(library.snapshot().papers[0].spaceId).toBeNull()
  })

  it('leaves the library unchanged for an unknown space', async () => {
    const { library } = register([paper], [space])

    const state = (await handler('library:deleteSpace')({}, 'missing')) as LibraryState

    expect(state).toEqual(library.snapshot())
    expect(state.spaces).toHaveLength(1)
  })
})

describe('library:renamePaper', () => {
  it('renames a paper and marks the title as user-provided by default', async () => {
    const filePaper: PaperInfo = { ...paper, title: 'a', titleSource: 'file' }
    const { library } = register([filePaper])

    const state = (await handler('library:renamePaper')(
      {},
      'paper-1',
      '  New Title  '
    )) as LibraryState

    expect(state.papers[0]).toMatchObject({ title: 'New Title', titleSource: 'user' })
    expect(library.snapshot().papers[0].title).toBe('New Title')
  })

  it('does not overwrite a user title with a metadata title', async () => {
    register([paper])

    const state = (await handler('library:renamePaper')(
      {},
      'paper-1',
      'Metadata Title',
      'metadata'
    )) as LibraryState

    expect(state.papers[0]).toMatchObject({ title: 'Paper A', titleSource: 'user' })
  })

  it('applies a metadata title when the current source is not user', async () => {
    register([{ ...paper, title: 'a', titleSource: 'file' }])

    const state = (await handler('library:renamePaper')(
      {},
      'paper-1',
      'Metadata Title',
      'metadata'
    )) as LibraryState

    expect(state.papers[0]).toMatchObject({ title: 'Metadata Title', titleSource: 'metadata' })
  })

  it('rejects empty titles and missing papers', async () => {
    register([paper])

    await expect(handler('library:renamePaper')({}, 'paper-1', ' ')).rejects.toThrow(
      '论文名称不能为空'
    )
    await expect(handler('library:renamePaper')({}, 'missing', 'Title')).rejects.toThrow(
      '论文不存在'
    )
  })
})

describe('library:movePaper', () => {
  it('moves a paper into a space and back to uncategorized', async () => {
    const { library } = register([paper], [space])

    let state = (await handler('library:movePaper')({}, 'paper-1', 'space-1')) as LibraryState
    expect(state.papers[0].spaceId).toBe('space-1')

    state = (await handler('library:movePaper')({}, 'paper-1', null)) as LibraryState
    expect(state.papers[0].spaceId).toBeNull()
    expect(library.snapshot().papers[0].spaceId).toBeNull()
  })

  it('rejects unknown spaces and missing papers', async () => {
    register([paper], [space])

    await expect(handler('library:movePaper')({}, 'paper-1', 'missing')).rejects.toThrow(
      '空间不存在'
    )
    await expect(handler('library:movePaper')({}, 'missing', null)).rejects.toThrow('论文不存在')
  })
})

describe('paper:read', () => {
  it('reads a file that belongs to the library', async () => {
    hoisted.readFile.mockResolvedValue(Buffer.from('pdf-bytes'))
    register([paper])

    await expect(handler('paper:read')({}, '/papers/a.pdf')).resolves.toEqual(
      Buffer.from('pdf-bytes')
    )
    expect(hoisted.readFile).toHaveBeenCalledWith('/papers/a.pdf')
  })

  it('rejects paths outside the library without touching disk', async () => {
    register([paper])

    await expect(handler('paper:read')({}, '/other.pdf')).rejects.toThrow(
      'Paper not found in library'
    )
    expect(hoisted.readFile).not.toHaveBeenCalled()
  })
})

describe('dialog:chooseDirectory', () => {
  it('returns null when the dialog is cancelled', async () => {
    register()
    hoisted.showOpenDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] })

    await expect(handler('dialog:chooseDirectory')({})).resolves.toBeNull()
  })

  it('returns the chosen directory', async () => {
    register()
    hoisted.showOpenDialog.mockResolvedValueOnce({ canceled: false, filePaths: ['/chosen'] })

    await expect(handler('dialog:chooseDirectory')({})).resolves.toBe('/chosen')
    expect(hoisted.showOpenDialog).toHaveBeenCalledWith(
      expect.objectContaining({ properties: ['openDirectory', 'createDirectory'] })
    )
  })
})

describe('dialog:importPaper', () => {
  it('returns null when the dialog is cancelled', async () => {
    register()
    hoisted.showOpenDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] })

    await expect(handler('dialog:importPaper')({})).resolves.toBeNull()
    expect(hoisted.copyIntoLibraryDirectory).not.toHaveBeenCalled()
  })

  it('returns the existing paper and moves it into the requested space', async () => {
    const { library } = register([paper], [space])
    hoisted.showOpenDialog.mockResolvedValueOnce({ canceled: false, filePaths: ['/imports/a.pdf'] })

    const result = (await handler('dialog:importPaper')({}, 'space-1')) as PaperInfo

    expect(result).toMatchObject({ id: 'paper-1', spaceId: 'space-1' })
    expect(library.snapshot().papers[0].spaceId).toBe('space-1')
    expect(hoisted.copyIntoLibraryDirectory).not.toHaveBeenCalled()
  })

  it('copies a new file into the library and records its metadata', async () => {
    hoisted.copyIntoLibraryDirectory.mockResolvedValue('/papers/new.pdf')
    hoisted.showOpenDialog.mockResolvedValueOnce({
      canceled: false,
      filePaths: ['/imports/new.pdf']
    })
    const { library } = register()

    const result = (await handler('dialog:importPaper')({}, 'missing-space')) as PaperInfo

    expect(result).toMatchObject({
      title: 'new',
      path: '/papers/new.pdf',
      sourcePath: '/imports/new.pdf',
      fileName: 'new.pdf',
      spaceId: null,
      titleSource: 'file'
    })
    expect(result.id).toBeTruthy()
    expect(hoisted.copyIntoLibraryDirectory).toHaveBeenCalledWith('/imports/new.pdf', '/papers')
    expect(library.snapshot().papers).toHaveLength(1)
  })

  it('rejects when copying fails and leaves the library unchanged', async () => {
    hoisted.copyIntoLibraryDirectory.mockRejectedValue(new Error('disk full'))
    hoisted.showOpenDialog.mockResolvedValueOnce({
      canceled: false,
      filePaths: ['/imports/new.pdf']
    })
    const { library } = register()

    await expect(handler('dialog:importPaper')({})).rejects.toThrow(
      '无法把论文复制到论文库目录：disk full'
    )
    expect(library.snapshot().papers).toHaveLength(0)
  })

  it('detects duplicates by the copied path as well as the source path', async () => {
    const { library } = register([paper])
    hoisted.showOpenDialog.mockResolvedValueOnce({ canceled: false, filePaths: ['/papers/a.pdf'] })

    const result = (await handler('dialog:importPaper')({})) as PaperInfo

    expect(result.id).toBe('paper-1')
    expect(library.snapshot().papers).toHaveLength(1)
  })
})
