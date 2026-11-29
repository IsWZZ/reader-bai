// contributions 会间接 import 阅读器；jsdom 里没有 pdfjs 需要的 Worker
vi.mock('@capabilities/library/renderer/lib/pdf', () => ({
  pdfjsLib: {},
  readPdfTitle: vi.fn()
}))

import { describe, expect, it, vi } from 'vitest'
import { allActivities, allViews, capabilities, findView } from '@renderer/shell/contributions'

describe('renderer contributions', () => {
  it('registers the required library capability and the built-in translation capability', () => {
    expect(capabilities.map((capability) => capability.id).sort()).toEqual([
      'reader-bai.library',
      'reader-bai.translation'
    ])
  })

  it('registers the library views for the left, main and right slots', () => {
    expect(findView('sidebar.left', 'library')).toMatchObject({ slot: 'sidebar.left' })
    expect(findView('main', 'reader')).toMatchObject({ slot: 'main' })
    expect(findView('sidebar.right', 'paper-info')).toMatchObject({ slot: 'sidebar.right' })
  })

  it('registers translation in the right slot', () => {
    expect(findView('sidebar.right', 'translation')).toMatchObject({ slot: 'sidebar.right' })
  })

  it('returns null for an unknown view, a wrong slot or no id', () => {
    expect(findView('main', 'missing')).toBeNull()
    expect(findView('main', 'library')).toBeNull()
    expect(findView('sidebar.left', null)).toBeNull()
  })

  it('sorts activities by their declared order', () => {
    const orders = allActivities.map((activity) => activity.order ?? 0)
    expect(allActivities[0]).toMatchObject({ id: 'library' })
    expect(orders).toEqual([...orders].sort((a, b) => a - b))
    expect(allActivities.map((activity) => activity.id)).toEqual(
      expect.arrayContaining(['library', 'translation'])
    )
  })

  it('exposes a view component and activity target for every registration', () => {
    for (const view of allViews) {
      expect(view.component).toBeTruthy()
      expect(view.label()).toBeTruthy()
      expect(view.title()).toBeTruthy()
    }
    for (const activity of allActivities) {
      expect(activity.icon).toBeTruthy()
      expect(activity.slot).toBeTruthy()
      expect(activity.viewId).toBeTruthy()
      expect(activity.label()).toBeTruthy()
    }
  })

  it('lets capabilities resolve their own labels in the current language', () => {
    expect(findView('sidebar.left', 'library')?.title()).toBe('论文库')
    expect(allActivities.find((activity) => activity.id === 'translation')?.label()).toBe('翻译')
  })
})
