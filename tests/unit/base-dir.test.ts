import { describe, expect, it } from 'vitest'
import { createUserDataPaths } from '../../src/core/main/settings/base-dir'

describe('createUserDataPaths', () => {
  it('keeps application files under userData/Userdata', () => {
    const paths = createUserDataPaths('/tmp/reader-bai')

    expect(paths).toEqual({
      dataRoot: '/tmp/reader-bai/Userdata',
      libraryFile: '/tmp/reader-bai/Userdata/library.json',
      annotationsFile: '/tmp/reader-bai/Userdata/annotations.json',
      settingsFile: '/tmp/reader-bai/Userdata/settings.json',
      papersDirectory: '/tmp/reader-bai/Userdata/papers'
    })
  })
})
