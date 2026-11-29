import { describe, expect, it } from 'vitest'
import { isInsideDirectory } from '../../src/core/main/utils/paths'

describe('isInsideDirectory', () => {
  it('accepts files in the directory and its subdirectories', () => {
    expect(isInsideDirectory('/papers', '/papers/a.pdf')).toBe(true)
    expect(isInsideDirectory('/papers', '/papers/2026/a.pdf')).toBe(true)
  })

  it('rejects the directory itself, parents, siblings and unrelated paths', () => {
    expect(isInsideDirectory('/papers', '/papers')).toBe(false)
    expect(isInsideDirectory('/papers', '/papers/..')).toBe(false)
    expect(isInsideDirectory('/papers', '/papers/../other.pdf')).toBe(false)
    expect(isInsideDirectory('/papers', '/other/a.pdf')).toBe(false)
    expect(isInsideDirectory('/papers', '/papers-archive/a.pdf')).toBe(false)
  })
})
