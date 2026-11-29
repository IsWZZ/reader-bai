import { describe, expect, it } from 'vitest'
import { TAG_COLOR_CLASSES, tagColorClass } from '@capabilities/library/renderer/lib/tag-colors'

describe('tagColorClass', () => {
  it('always returns the same palette color for the same tag', () => {
    expect(tagColorClass('NLP')).toBe(tagColorClass('NLP'))
    expect(TAG_COLOR_CLASSES).toContain(tagColorClass('NLP'))
  })

  it('ignores case so the same tag always shares a color', () => {
    expect(tagColorClass('NLP')).toBe(tagColorClass('nlp'))
    expect(tagColorClass('机器学习')).toBe(tagColorClass('机器学习'))
  })

  it('spreads different tags across the palette', () => {
    const colors = new Set(['NLP', 'Vision', '机器学习', 'Survey'].map((tag) => tagColorClass(tag)))
    expect(colors.size).toBe(4)
  })

  it('handles non-ASCII tags', () => {
    expect(TAG_COLOR_CLASSES).toContain(tagColorClass('机器学习'))
    expect(TAG_COLOR_CLASSES).toContain(tagColorClass('🧪'))
  })

  it('uses unique color classes', () => {
    expect(new Set(TAG_COLOR_CLASSES).size).toBe(TAG_COLOR_CLASSES.length)
  })
})
