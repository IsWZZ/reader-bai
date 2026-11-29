import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_LOCALE, setLocale } from '@renderer/lib/i18n'
import { en } from '../../renderer/lib/locales/en'
import { zh } from '../../renderer/lib/locales/zh'
import { t } from '../../renderer/lib/i18n'

describe('library i18n', () => {
  afterEach(() => {
    setLocale(DEFAULT_LOCALE)
  })

  it('covers every Chinese key in the English locale', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort())
  })

  it('resolves domain and platform keys and follows the shared locale', () => {
    expect(t('library.title')).toBe('论文库')
    expect(t('common.cancel')).toBe('取消')

    setLocale('en')
    expect(t('library.title')).toBe('Library')
    expect(t('common.cancel')).toBe('Cancel')
  })

  it('interpolates domain placeholders', () => {
    expect(t('library.importTo', { name: 'Papers' })).toBe('导入到Papers')
  })
})
