import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_LOCALE, setLocale } from '@renderer/lib/i18n'
import { en } from '../../renderer/lib/locales/en'
import { zh } from '../../renderer/lib/locales/zh'
import { t } from '../../renderer/lib/i18n'

describe('translation i18n', () => {
  afterEach(() => {
    setLocale(DEFAULT_LOCALE)
  })

  it('covers every Chinese key in the English locale', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort())
  })

  it('resolves domain and platform keys and follows the shared locale', () => {
    expect(t('activity.translation')).toBe('翻译')
    expect(t('common.untitledProfile')).toBe('未命名配置')

    setLocale('en')
    expect(t('activity.translation')).toBe('Translation')
    expect(t('common.untitledProfile')).toBe('Untitled profile')
  })

  it('interpolates domain placeholders', () => {
    expect(t('translation.error.tooLong', { max: 4000 })).toContain('4000')
  })
})
