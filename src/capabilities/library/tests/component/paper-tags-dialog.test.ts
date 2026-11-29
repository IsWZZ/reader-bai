import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import PaperTagsDialog from '@capabilities/library/renderer/components/PaperTagsDialog.vue'
import type { Paper } from '@renderer/types'

const paper: Paper = {
  id: 'paper-1',
  title: 'Attention Is All You Need',
  path: '/tmp/paper.pdf',
  fileName: 'paper.pdf',
  spaceId: null,
  titleSource: 'user',
  createdAt: 1,
  tags: ['NLP']
}

// DialogContent 会 teleport 到 body，直接从 body 查询渲染结果
const mountDialog = async (
  overrides: {
    paper?: Paper | null
    availableTags?: string[]
    saving?: boolean
    saveError?: string | null
  } = {}
): Promise<VueWrapper> => {
  const wrapper = mount(PaperTagsDialog, {
    props: {
      paper: overrides.paper === undefined ? paper : overrides.paper,
      open: true,
      availableTags: overrides.availableTags ?? ['NLP', 'Vision'],
      saving: overrides.saving,
      saveError: overrides.saveError
    }
  })
  await flushPromises()
  return wrapper
}

const bodyText = (): string => document.body.textContent ?? ''

const bodyButton = (text: string): HTMLButtonElement | undefined =>
  [...document.body.querySelectorAll('button')].find((button) =>
    (button.textContent ?? '').includes(text)
  )

const tagButton = (tag: string): HTMLButtonElement => {
  const button = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => (item.textContent ?? '').trim() === tag
  )
  if (!button) throw new Error(`tag button "${tag}" not found`)
  return button
}

const tagInput = (): HTMLInputElement => {
  const input = document.body.querySelector<HTMLInputElement>('#paper-tags-input')
  if (!input) throw new Error('tags input not found')
  return input
}

const typeTag = async (value: string): Promise<void> => {
  const input = tagInput()
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

const pressEnter = async (isComposing = false): Promise<void> => {
  tagInput().dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', isComposing, bubbles: true })
  )
  await flushPromises()
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('PaperTagsDialog', () => {
  it('shows existing library tags and toggles the selected state', async () => {
    const wrapper = await mountDialog()

    expect(bodyText()).toContain('已有标签')
    expect(tagButton('NLP').getAttribute('aria-pressed')).toBe('true')
    expect(tagButton('Vision').getAttribute('aria-pressed')).toBe('false')

    tagButton('Vision').click()
    await flushPromises()
    expect(tagButton('Vision').getAttribute('aria-pressed')).toBe('true')

    // 再点一次取消选择
    tagButton('Vision').click()
    await flushPromises()
    expect(tagButton('Vision').getAttribute('aria-pressed')).toBe('false')

    // 取消论文当前标签
    tagButton('NLP').click()
    await flushPromises()
    expect(tagButton('NLP').getAttribute('aria-pressed')).toBe('false')

    wrapper.unmount()
  })

  it('adds trimmed, deduplicated tags on Enter', async () => {
    const wrapper = await mountDialog()

    await typeTag('  Vision  ')
    await pressEnter()
    // 大小写不敏感去重：已存在 NLP 时再输入 nlp 不会多一个标签
    await typeTag('nlp')
    await pressEnter()

    expect(tagButton('Vision').getAttribute('aria-pressed')).toBe('true')
    expect(
      [...document.body.querySelectorAll<HTMLButtonElement>('button')].filter(
        (button) => (button.textContent ?? '').trim() === 'NLP'
      )
    ).toHaveLength(1)
    expect(tagButton('NLP').getAttribute('aria-pressed')).toBe('true')
    // 加入后清空输入框，方便继续输入
    expect(tagInput().value).toBe('')

    wrapper.unmount()
  })

  it('ignores Enter that only confirms an IME candidate', async () => {
    const wrapper = await mountDialog({ paper: { ...paper, tags: [] }, availableTags: [] })

    await typeTag('NLP')
    await pressEnter(true)

    expect(bodyText()).toContain('还没有标签')
    // 组词中的回车只确认候选词，输入内容仍在，不能丢
    expect(tagInput().value).toBe('NLP')

    wrapper.unmount()
  })

  it('emits save with the current tag list', async () => {
    const wrapper = await mountDialog()

    tagButton('Vision').click()
    await flushPromises()
    await typeTag('Survey')
    await pressEnter()
    const save = bodyButton('保存')
    if (!save) throw new Error('save button not found')
    save.click()
    await flushPromises()

    expect(wrapper.emitted('save')?.[0]).toEqual([paper, ['NLP', 'Vision', 'Survey']])

    wrapper.unmount()
  })

  it('reports progress and errors and keeps the dialog open', async () => {
    const wrapper = await mountDialog({ saving: true, saveError: '保存标签失败' })

    expect(bodyText()).toContain('保存标签失败')
    expect(bodyButton('保存中')?.disabled).toBe(true)

    wrapper.unmount()
  })
})
