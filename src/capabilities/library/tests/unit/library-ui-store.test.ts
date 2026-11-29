import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useLibraryUiStore } from '@capabilities/library/renderer/store/ui'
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

describe('library UI store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('records a metadata request and consumes it once', () => {
    const ui = useLibraryUiStore()

    ui.requestMetadata(PAPER)
    expect(ui.metadataRequest).toEqual({ paper: PAPER, editing: false })

    expect(ui.consumeMetadataRequest()).toEqual({ paper: PAPER, editing: false })
    expect(ui.metadataRequest).toBeNull()
    expect(ui.consumeMetadataRequest()).toBeNull()
  })

  it('records the editing flag for the paper info edit action', () => {
    const ui = useLibraryUiStore()

    ui.requestMetadata(PAPER, true)

    expect(ui.metadataRequest).toMatchObject({ paper: PAPER, editing: true })
  })

  it('keeps the dismissed state until a paper info view reopens', () => {
    const ui = useLibraryUiStore()

    expect(ui.paperInfoDismissed).toBe(false)
    ui.paperInfoDismissed = true
    expect(ui.paperInfoDismissed).toBe(true)

    ui.reset()
    expect(ui.paperInfoDismissed).toBe(false)
    expect(ui.metadataRequest).toBeNull()
  })
})
