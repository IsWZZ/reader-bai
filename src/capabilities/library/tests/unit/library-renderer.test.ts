// 视图会间接 import 阅读器；jsdom 里没有 pdfjs 需要的 Worker
vi.mock('@capabilities/library/renderer/lib/pdf', () => ({
  pdfjsLib: {},
  readPdfTitle: vi.fn()
}))

import { describe, expect, it, vi } from 'vitest'
import { libraryCapability } from '../../renderer'
import type { ShellService } from '@renderer/shell/types'

const createShell = (): ShellService => ({
  activeView: vi.fn(() => null),
  isViewActive: vi.fn(() => false),
  openView: vi.fn(),
  closeView: vi.fn(),
  toggleView: vi.fn(),
  openSettings: vi.fn()
})

describe('library capability renderer', () => {
  it('registers the library, reader and paper info views', () => {
    expect(libraryCapability.id).toBe('reader-bai.library')
    expect(libraryCapability.views).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'library', slot: 'sidebar.left', defaultOpen: true }),
        expect.objectContaining({ id: 'reader', slot: 'main' }),
        expect.objectContaining({ id: 'paper-info', slot: 'sidebar.right' })
      ])
    )
  })

  it('toggles the left sidebar from its activity', () => {
    const activity = libraryCapability.activities?.[0]
    if (!activity) throw new Error('library activity is missing')
    const shell = createShell()

    activity.activate(shell)

    expect(shell.toggleView).toHaveBeenCalledWith('sidebar.left', 'library')
  })
})
